'use strict';
// Deterministic anonymous example strings. No project directories or network services are used.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const O=vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../Web/ocl.js'),'utf8')+'\nloadOCL()')
const chem=require('../Web/chemistry.js')(O)
const engine=require('../Web/round-engine.js')(chem)
let state=10913
function next(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state*n/4294967296)}
const standard={kind:'peptide',incomplete:'reject',frame:0,stop:'terminal',distance:1,cluster:'hamming',weight:'reads',top:2}
const run=(t,extra={},skip=false)=>engine.analyze(Array.isArray(t)?t:[t],{...standard,...extra},()=>{},skip)
assert.equal(Object.keys(engine.standard).length,64)
assert.deepEqual([engine.standard.TAT,engine.standard.CGA,engine.standard.GCG,engine.standard.TGA,engine.standard.ATG],['Y','R','A','*','M'])
assert.equal(run('GCTTGATT\t4\n',{incomplete:'trim'}).rows[0].id,'A')
assert.equal(run('GCTTGATTTT\t3\n',{incomplete:'trim'}).excluded.stop,3)
const data=['GCT\t9\nGCG\t3\nGGGTGA\t11\nGACTGT\t6\n','GCT\t7\nGCTNTA\t2\nTAGTTT\t3\nTTTT\t4\nA\t5\n']
const r=run(data)
assert.deepEqual([r.input,r.total,r.decodedReads,r.rows.length,r.rows[0].id,r.rows[0].count,r.rows[1].id,r.rows[1].count],[50,36,36,3,'A',19,'G',11])
assert.deepEqual(r.excluded,{short:5,frame:4,stop:3,unknown:2,unmapped:0})
assert.deepEqual(r.clusters.map(c=>[c.rank,c.size,c.count]),[[1,2,30],[2,1,6]])
assert.equal(r.rows[1].localRank,2);assert.equal(r.rows[1].localPct,100*11/30)
const unique=run(data,{weight:'unique'})
assert.equal(unique.total,4);assert.equal(unique.rows[0].count,2);assert.equal(unique.rows[0].reads,19)
assert.equal(run('GCTTGA\t1\n',{stop:'keep'}).rows[0].id,'A*')
assert.equal(run('GCTTGATTT\t1\n',{stop:'truncate'}).rows[0].id,'A')
assert.equal(run('AGCTTT\t1\n',{frame:1,incomplete:'trim'}).rows[0].id,'A')
assert.equal(run('GCTTGATTT\t1\n',{recode:'UGA=[X1]'}).rows[0].id,'A[X1]F')
assert.throws(()=>engine.recoding('UGA=[X1]\nTGA=[X2]'))
assert.throws(()=>run('GCT\t1\nGCG\t0\n'))
const tagSpec=(kind,list,join='lookup')=>({kind,mapping:JSON.stringify(list.map(([dna,value,cycle])=>({dna,value,cycle}))),join})
const dict=tagSpec('delPeptide',[['AA','Ala',1],['TG','甘氨酸',2],['CA','[C-2]',2]])
const code=run('AATG\t4\nAACA\t3\nAA\t2\nAACT\t1\n',dict)
assert.deepEqual(code.rows.map(e=>e.id),['AG','A[C-2]']);assert.equal(code.clusters.length,1);assert.equal(code.excluded.unmapped,3)
assert.throws(()=>engine.dictionary(tagSpec('delPeptide',[['A','Ala'],['AT','Thr']])))
assert.throws(()=>engine.dictionary(tagSpec('delPeptide',[['A','Ala',2]])))
assert.throws(()=>engine.dictionary(tagSpec('small',[['A','CCO',1],['A','C',1]])))
assert.throws(()=>engine.dictionary(tagSpec('small',[['A','not a SMILES']])))
const cp=tagSpec('small',[['GC','CC(=O)O',1],['GA','OC(=O)CC(=O)O',1],['TA','CCN',2]],'amide')
const product=run('GCTA\t5\nGATA\t3\nCCCT\t7\n',cp)
assert.deepEqual(product.rows.map(e=>e.status),['proposed','ambiguous'])
assert.equal(product.rows[0].id,chem.canonical('CC(=O)NCC'))
assert.equal(product.unresolved,3);assert.equal(product.excluded.unmapped,7)
assert.equal(product.blocks.length,3)
assert.equal(engine.pairTable(product,1,2).matched,8)
assert.equal(engine.pairTable(product,1,2).list.length,2)
assert.throws(()=>engine.pairTable(product,1,1))
assert.equal(chem.product(['CC(=O)O','CCO'],'ester'),chem.canonical('CC(=O)OCC'))
assert.equal(chem.product(['C[*:2]','[*:1]C[*:2]','[*:1]O'],'link'),chem.canonical('CCO'))
assert.equal(chem.product(['C[*:2]','[*:1]C'],'double'),chem.canonical('C=C'))
assert.throws(()=>chem.product(['C[*:2]','[*:1]C[*:2]'],'link'))
assert.notEqual(chem.canonical('C[C@@H](N)CO'),chem.canonical('C[C@H](N)CO'))
for(const id of ['CCO','C','C[C@H](CO)N','C1CCCCC1','[Na+].[Cl-]']){
 const svg=chem.picture(id,'figure',510,270)
 assert(svg.includes('width="510" height="270"'))
 const [x,y,w,h]=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
 assert(w>=70&&w<240&&h>=55&&h<200&&!svg.includes('class="event"'))
 for(const m of svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"/g))assert(+m[1]>=x&&+m[1]<x+w&&+m[2]>=y&&+m[2]<y+h)
}
const lookup=run('GCT\t4\nTTA\t2\n',tagSpec('small',[['GCT','OCC'],['TTA','CCO']]))
assert.equal(lookup.rows.length,1);assert.equal(lookup.rows[0].count,6)
assert.equal(lookup.rows[0].status,'supplied')
console.log('PASS translation, exclusions, frames, nonstandard residues, dictionary ambiguity, stereochemistry and graph joins')
function lev(x,y){
 const a=Array.from({length:x.length+1},(_,i)=>Array.from({length:y.length+1},(_,j)=>i+j))
 for(let i=1;i<=x.length;i++)for(let j=1;j<=y.length;j++)a[i][j]=Math.min(a[i-1][j]+1,a[i][j-1]+1,a[i-1][j-1]+(x[i-1]!==y[j-1]))
 return a[x.length][y.length]
}
const groupSignature=g=>g.map(c=>(c.members||c).join(',')).sort().join('|')
function reference(items,alg,d,k){
 const n=items.length,a=items.map(e=>Array.from(engine.split(e.id)))
 function adjacent(i,j){
  const x=a[i],y=a[j]
  if(alg==='edit')return lev(x,y)<=d
  if(alg==='exact')return items[i].id===items[j].id
  if(alg==='kmer'){
   function grams(s){return new Set(Array.from({length:Math.max(1,s.length-k+1)},(_,j)=>s.slice(j,j+k).join('')))}
   const l=grams(x),r=grams(y)
   return [...l].filter(s=>r.has(s)).length/(new Set([...l,...r]).size)>=1-d/10-1e-10
  }
  return x.length===y.length&&x.filter((e,m)=>e!==y[m]).length<=d
 }
 const taken=new Set(),groups=[]
 for(let i=0;i<n;i++)if(!taken.has(i)){
  const group=[i];taken.add(i)
  for(let k=0;k<group.length;k++){
   for(let j=0;j<n;j++)if(!taken.has(j)&&adjacent(group[k],j)){taken.add(j);group.push(j)}
   if(alg==='leader')break
  }
  groups.push(group.sort((a,b)=>a-b))
 }
 return groupSignature(groups)
}
let checked=0
for(let trial=0;trial<45;trial++){
 const alphabet=['A','G','C','T','[Alt]'].slice(0,3+next(3))
 const ids=[...new Set(Array.from({length:48},()=>Array.from({length:next(9)+1},()=>alphabet[next(alphabet.length)]).join('')))]
 for(const alg of ['hamming','leader','edit','kmer','exact']){
  const items=ids.map((id,i)=>({rank:i+1,id,count:ids.length-i}))
  const d=next(alg==='kmer'?10:5),k=1+next(4)
  const result=engine.cluster(items,{cluster:alg,distance:d,kmer:k})
  assert.equal(groupSignature(result),reference(items,alg,d,k),alg+' '+trial)
  assert.equal(result.reduce((s,c)=>s+c.size,0),ids.length)
  assert(Math.abs(result.reduce((s,c)=>s+c.pct,0)-100)<1e-8)
  for(const g of result){
   assert(Math.abs(g.members.reduce((s,i)=>s+items[i].localPct,0)-100)<1e-8)
   assert.equal(g.id,items[g.members[0]].id)
  }
  checked++
 }
}
for(const length of [1,2,3,5,12,62,65,180]){
 const symbols=['A','C','T','G','[Abc]','[A]']
 const ids=new Set()
 for(let j=0;j<34;j++){
  const base=Array.from({length},()=>symbols[next(symbols.length)])
  ids.add(base.join(''))
  for(let p=0;p<6;p++){let copy=base.slice();copy[next(length)]=symbols[next(symbols.length)];ids.add(copy.join(''))}
 }
 const items=[...ids].map((id,i)=>({id,rank:i+1,count:ids.size-i}))
 assert.equal(groupSignature(engine.cluster(items,{cluster:'hamming',distance:1})),reference(items,'hamming',1,3),'masked Hamming '+length)
 checked++
}
console.log('PASS',checked,'cluster partitions vs independent exhaustive grouping')
const x=run('GCT\t10\nGTT\t990\n'),y=run('GCT\t12\nGGT\t588\n')
const c=engine.compare([{...x,label:'R1'},{...y,label:'R2'}],{mode:'custom',ids:['a','G','V','X']})
assert.equal(c.rows[0].delta,1);assert.equal(c.rows[0].ratio,2);assert.equal(c.rows[0].log2,1)
assert.equal(c.rows[1].ratio,null);assert.equal(c.rows[1].log2,null);assert.equal(c.rows[2].ratio,0)
assert.equal(c.rows[2].log2,null);assert.equal(c.rows[3].seen,false)
assert.equal(engine.compare([x,y],{mode:'last',top:1}).rows[0].id,'G')
assert.deepEqual(engine.compare([x,y],{mode:'union',top:1}).rows.map(e=>e.id),['V','G'])
assert.throws(()=>engine.compare([x,lookup],{mode:'all'}));assert.throws(()=>engine.compare([x,unique],{mode:'all'}))
const freq=engine.frequencies(code.rows)
assert.equal(freq.length,1);assert.equal(freq[0].positions[1]['[C-2]'],3)
console.log('PASS percentages, zero denominators, cross-round membership, counting-unit safety and position tables')
