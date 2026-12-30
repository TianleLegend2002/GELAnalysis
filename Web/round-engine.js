'use strict'
// Self-contained to run in a dedicated worker, in WebKit, Chromium and Node tests.
function createRoundEngine(chem){
 const DNA='TCAG',aa='FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'
 const standard=Object.create(null)
 let idx=0
 for(const i of DNA)for(const j of DNA)for(const k of DNA)standard[i+j+k]=aa[idx++]
 const names='Ala Arg Asn Asp Cys Gln Glu Gly His Ile Leu Lys Met Phe Pro Ser Thr Trp Tyr Val Sec Pyl'.split(' ')
 const residues=Object.fromEntries(names.map((x,i)=>[x.toUpperCase(),'ARNDCQEGHILKMFPSTWYVUO'[i]]))
 const english='alanine arginine asparagine aspartate cysteine glutamine glutamate glycine histidine isoleucine leucine lysine methionine phenylalanine proline serine threonine tryptophan tyrosine valine'.split(' ')
 const chinese='丙氨酸 精氨酸 天冬酰胺 天冬氨酸 半胱氨酸 谷氨酰胺 谷氨酸 甘氨酸 组氨酸 异亮氨酸 亮氨酸 赖氨酸 甲硫氨酸 苯丙氨酸 脯氨酸 丝氨酸 苏氨酸 色氨酸 酪氨酸 缬氨酸'.split(' ')
 english.forEach((x,i)=>{residues[x.toUpperCase()]=residues[chinese[i]]=residues[names[i].toUpperCase()]})
 residues['蛋氨酸']='M';residues['STOP']='*';residues['终止']='*'
 const bad=(c,e)=>{throw Error(c+'。 / '+e)}
 const byName=(x,y)=>x<y?-1:x>y?1:0
 const byCount=(a,b)=>b.count-a.count||byName(a.id,b.id)
 function residue(text){
  let s=String(text||'').trim(),upper=s.toUpperCase()
  if(residues[upper])return residues[upper]
  if(/^[ACDEFGHIKLMNPQRSTVWYUOX*]$/.test(upper))return upper
  s=s.replace(/^\[(.+)\]$/,'$1')
  if(!/^[a-zA-Z0-9_.+\-α-ω一-龥]{1,40}$/.test(s))bad('无效的氨基酸标记 '+s,'Invalid residue label '+s)
  return '['+s+']'
 }
 function recoding(text){
  const code={...standard},used=new Set()
  for(const row of (text||'').split(/[\r\n;,，；]+/)){
   if(!row.trim())continue
   const m=row.trim().match(/^([acgtu]{3})[\s:=→]+(.+?)$/i)
   if(!m)bad('请按每行一个密码子和残基填写','Use CODON=Residue on each line.')
   const codon=m[1].toUpperCase().replaceAll('U','T')
   if(used.has(codon))bad('密码子重复 '+codon,'Repeated codon '+codon)
   code[codon]=residue(m[2]);used.add(codon)
  }
  return code
 }
 function translate(seq,spec,code){
  let result='',i=spec.frame||0
  if(seq.length<i+3)return {error:'short'}
  if(spec.incomplete==='reject'&&(seq.length-i)%3)return {error:'frame'}
  for(;i+2<seq.length;i+=3){
   const a=code[seq.slice(i,i+3)]
   if(!a)return {error:'unknown'}
   if(a==='*'){
    if(spec.stop==='truncate'||(spec.stop==='terminal'&&i+6>seq.length))break
    if(spec.stop!=='keep')return {error:'stop'}
   }
   result+=a
  }
  return result?{id:result}:{error:'short'}
 }
 // Mapping entries are reviewed by the user before this stage. A cycle may be omitted
 // only when a single alphabet can be used to parse a stream of prefix-free tags.
 function dictionary(spec){
  let list
  try{list=JSON.parse(spec.mapping)}catch{bad('无法读取映射表','Cannot read mapping table.')}
  if(!Array.isArray(list)||!list.length)bad('请添加 DNA 映射','Add a DNA mapping.')
  const tables=new Map(),isSmall=spec.kind==='small'
  for(const [n,r] of list.entries()){
   const cycle=Number(r.cycle||0),tag=String(r.dna||'').toUpperCase().replaceAll('U','T')
   const val=String(r.value||'').trim()
   if(!Number.isInteger(cycle)||cycle<0||cycle>128||!/^[ACGT]{1,512}$/.test(tag)||!val)
    bad('第 '+(n+1)+' 行循环编号、DNA 或映射值无效','Invalid cycle, DNA or value at row '+(n+1))
   if(!tables.has(cycle))tables.set(cycle,new Map())
   const table=tables.get(cycle)
   if(table.has(tag))bad('同一循环有重复 DNA '+tag,'Duplicate DNA label in a cycle '+tag)
   if(isSmall){
    try{table.set(tag,chem.canonical(val,['link','double','parts'].includes(spec.join)))}
    catch{bad('第 '+(n+1)+' 行 SMILES 或连接点无效','Invalid SMILES or attachment at row '+(n+1))}
   }else table.set(tag,residue(val))
  }
  const universal=tables.has(0)
  if(universal&&tables.size>1)bad('请全部填写循环编号，或全部留空','Specify all cycle numbers or leave all blank.')
  const ordered=[]
  for(let i=0;i<tables.size;i++){
   const tab=tables.get(universal?0:i+1)
   if(!tab)bad('编码循环须从 1 开始且连续','Cycle numbers must be consecutive starting at 1.')
   const tags=[...tab.keys()].sort()
   const lookup=isSmall&&spec.join==='lookup'
   if(lookup&&tables.size!==1)bad('整码查表只支持一个编码表','Whole-tag lookup uses one dictionary.')
   if(!lookup&&tags.some((t,j)=>j>0&&t.startsWith(tags[j-1])))bad('编码前缀冲突，请分循环或采用等长编码','Ambiguous tag prefixes. Use cycle labels or fixed widths.')
   ordered.push({tab,widths:[...new Set(tags.map(t=>t.length))]})
  }
  const productCache=new Map()
  return seq=>{
   let pos=0,parts=[],tags=[]
   if(isSmall&&spec.join==='lookup'){
    const id=ordered[0].tab.get(seq)
    return id?{id,parts:[id],tags:[seq]}:{error:'unmapped'}
   }
   while(pos<seq.length&&parts.length<128){
    const layer=ordered[universal?0:parts.length]
    if(!layer)return {error:'unmapped'}
    let value='',tag
    for(const w of layer.widths){
     if(pos+w>seq.length)continue
     tag=seq.slice(pos,pos+w);value=layer.tab.get(tag)
     if(value)break
    }
    if(!value)return {error:'unmapped'}
    parts.push(value);tags.push(tag);pos+=tag.length
   }
   if(pos!==seq.length||!parts.length||(!universal&&parts.length!==ordered.length))return {error:'unmapped'}
   if(!isSmall)return {id:parts.join(''),tags}
   const key=parts.join('\t')
   if(productCache.has(key))return {...productCache.get(key),tags}
   let result
   try{result={id:chem.product(parts,spec.join),parts}}
   catch{result={id:parts.join(' · '),parts,unresolved:true}}
   productCache.set(key,result)
   return {...result,tags}
  }
 }
 const split=s=>s.includes('[')?s.match(/\[[^\]]+\]|./gu):s
 function hamming(a,b,d=Infinity){
  if(a.length!==b.length)return Infinity
  let n=0
  for(let i=0;i<a.length;i++)if(a[i]!==b[i]&&++n>d)return n
  return n
 }
 function edit(a,b){
  if(a.length<b.length)return edit(b,a)
  let start=0,endA=a.length,endB=b.length
  while(start<endB&&a[start]===b[start])start++
  while(endB>start&&a[endA-1]===b[endB-1]){endA--;endB--}
  if(endB===start)return endA-start
  const n=endB-start+1,col=new Int32Array(n)
  for(let j=0;j<n;j++)col[j]=j
  for(let i=start;i<endA;i++){
   let prev=col[0];col[0]=i-start+1
   for(let j=1;j<n;j++){
    const old=col[j];col[j]=Math.min(col[j-1]+1,old+1,prev+(a[i]===b[start+j-1]?0:1));prev=old
   }
  }
  return col[n-1]
 }
 function cluster(rows,spec,notify=()=>{}){
  const mode=spec.cluster||'hamming',d=spec.distance??1,n=rows.length
  const parent=Int32Array.from(rows,(_,i)=>i),seqs=rows.map(r=>split(r.id))
  function find(i){while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}return i}
  function union(a,b){a=find(a);b=find(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b)}
  const pulse=i=>{if(i%1024===0)notify(i/n)}
  if(d===1&&n>1&&mode==='hamming'){
   // Within a length, all strings equal after masking the same position form
   // one component. Keep just one representative per mask, one position at a time.
   const lengths=new Map(),dense=[],sparse=[]
   for(let i=0;i<n;i++){
    const l=seqs[i].length
    if(!lengths.has(l))lengths.set(l,[])
    lengths.get(l).push(i)
   }
   for(const [len,ids] of lengths){
    if(ids.length>1)(len<=64&&ids.length>len?dense:sparse).push([len,ids])
   }
   let processed=0
   for(const [len,ids] of dense){
    for(let k=0;k<len;k++){
     const groups=new Map()
     for(const i of ids){
      const s=seqs[i],key=typeof s==='string'?s.slice(0,k)+s.slice(k+1):s.slice(0,k).join('')+s.slice(k+1).join('')
      const first=groups.get(key)
      if(first===undefined)groups.set(key,i)
      else union(i,first)
     }
     notify((processed+(k+1)*ids.length/len)/n)
    }
    processed+=ids.length
   }
   // Sparse or long sequences are cheaper to screen using disjoint halves.
   for(const [len,ids] of sparse){
    const mid=len>>1,groups=[new Map(),new Map()]
    for(const i of ids){
     pulse(processed++)
     for(let k=0;k<2;k++){
      const s=seqs[i],half=k?s.slice(mid):s.slice(0,mid),key=typeof half==='string'?half:half.join('')
      let list=groups[k].get(key)
      if(!list)groups[k].set(key,list=[])
      for(const j of list)if(find(i)!==find(j)&&hamming(s,seqs[j],1)<=1)union(i,j)
      list.push(i)
     }
    }
   }
  }else if(d>0&&n>1&&(mode==='hamming'||mode==='leader')){
   // A pair with <=d substitutions shares at least one of d+1 disjoint segments.
   const index=new Map()
   for(let i=0;i<n;i++){
    pulse(i)
    const a=seqs[i],l=a.length,keys=[]
    for(let k=0;k<=d;k++){
     const p=a.slice(Math.floor(k*l/(d+1)),Math.floor((k+1)*l/(d+1)))
     keys.push(l+'-'+k+':'+(typeof p==='string'?p:p.join('')))
    }
    let selected=i
    for(const key of keys){
     const candidates=index.get(key)
     if(!candidates)continue
     for(const j of candidates){
      if(mode==='leader'&&j>=selected)break
      if(find(i)!==find(j)&&hamming(a,seqs[j],d)<=d){
       if(mode==='leader'){selected=j;break}
       union(i,j)
      }
     }
    }
    if(mode==='leader'&&selected!==i){parent[i]=selected;continue}
    for(const key of keys){
     if(!index.has(key))index.set(key,[])
     const group=index.get(key)
     if(l>d||!group.length)group.push(i)
    }
   }
  }else if(d>0&&n>1&&mode==='edit'){
   // BK tree with exact integer Levenshtein distance. Every node within the radius joins the component.
   const nodes=[]
   for(let i=0;i<n;i++){
    pulse(i)
    if(i){
     const stack=[0]
     while(stack.length){
      const j=stack.pop(),dist=edit(seqs[i],seqs[j])
      if(dist<=d)union(i,j)
      for(const [k,child] of nodes[j])if(Math.abs(k-dist)<=d)stack.push(child)
     }
     let j=0
     while(true){
      const k=edit(seqs[i],seqs[j]),next=nodes[j].get(k)
      if(next===undefined){nodes[j].set(k,i);break}
      j=next
     }
    }
    nodes.push(new Map())
   }
  }else if(mode==='kmer'&&n>1){
   const buckets=new Map(),grams=[],cutoff=Math.max(.1,1-d/10)
   for(let i=0;i<n;i++){
    pulse(i)
    const a=seqs[i],k=Math.min(spec.kmer||3,a.length),g=new Set(),touched=new Map()
    for(let j=0;j<=a.length-k;j++){let sub=a.slice(j,j+k);g.add(typeof sub==='string'?sub:sub.join(''))}
    for(const word of g){
     const list=buckets.get(word)||[]
     for(const j of list)if(grams[j]>=g.size*cutoff&&g.size>=grams[j]*cutoff)touched.set(j,(touched.get(j)||0)+1)
     list.push(i);buckets.set(word,list)
    }
    grams.push(g.size)
    for(const [j,both] of touched)if(both/(grams[i]+grams[j]-both)+1e-10>=cutoff)union(i,j)
   }
  }
  const clusters=new Map()
  for(let i=0;i<n;i++){
   const root=find(i)
   if(!clusters.has(root))clusters.set(root,{id:rows[root].id,count:0,members:[]})
   const g=clusters.get(root)
   g.members.push(i);g.count+=rows[i].count
  }
  const a=[...clusters.values()].sort(byCount),total=rows.reduce((s,r)=>s+r.count,0)
  a.forEach((g,i)=>{
   g.rank=i+1;g.key='C'+String(i+1).padStart(3,'0');g.pct=100*g.count/total;g.size=g.members.length
   g.members.forEach((idx,j)=>{const r=rows[idx];r.cluster=g.key;r.localRank=j+1;r.localPct=100*r.count/g.count})
  })
  return a
 }

 function analyze(tallies,spec,notify=()=>{},skipCluster=false){
  const isSmall=spec.kind==='small'
  let decode
  if(spec.kind==='nucleotide')decode=seq=>({id:seq})
  else if(spec.kind==='peptide'){const code=recoding(spec.recode);decode=seq=>translate(seq,spec,code)}
  else decode=dictionary(spec)
  const counts=new Map(),excluded={short:0,frame:0,unknown:0,stop:0,unmapped:0},modules=new Map(),combinations=new Map()
  let input=0,total=0,unresolved=0,decodedReads=0,done=0,scanned=0
  const unique=spec.weight==='unique',seen=unique?new Set():null
  const bytes=tallies.reduce((n,str)=>n+str.length,0)
  for(const text of tallies){
   for(let pos=0;pos<text.length;){
    const sep=text.indexOf('\t',pos),end=text.indexOf('\n',sep)
    if(sep<=pos||end<sep)bad('项目序列计数不完整','Invalid stored sequence tally.')
    const seq=text.slice(pos,sep).replaceAll('U','T'),reads=Number(text.slice(sep+1,end))
    if(!Number.isSafeInteger(reads)||reads<1)bad('项目计数无效','Invalid stored count.')
    if(scanned++%1024===0)notify(.45*(done+pos)/bytes)
    pos=end+1
    input+=reads
    const part=decode(seq)
    if(part.error){excluded[part.error]+=reads;continue}
    decodedReads+=reads
    const label=part.id,entry=counts.get(label)||{id:label,count:0,reads:0,representativeDNA:seq}
    if(seq<entry.representativeDNA)entry.representativeDNA=seq
    counts.set(label,entry);entry.reads+=reads
    if(unique&&seen.has(seq))continue
    if(unique)seen.add(seq)
    const weight=unique?1:reads
    total+=weight;entry.count+=weight
    if(isSmall){
     const status=part.unresolved?'ambiguous':spec.join==='parts'?'modules':spec.join==='lookup'||part.parts.length===1?'supplied':'proposed'
     if(seq===entry.representativeDNA){entry.parts=part.parts;entry.status=status}
     if(part.unresolved)unresolved+=weight
     if(part.parts.length>1){
      const key=part.parts.join('\t')
      if(!combinations.has(key))combinations.set(key,{parts:part.parts,id:label,count:0,status})
      combinations.get(key).count+=weight
     }
     part.parts.forEach((smiles,i)=>{
      const key=i+'\t'+smiles
      const e=modules.get(key)||{cycle:i+1,id:smiles,count:0}
      e.count+=weight;modules.set(key,e)
     })
    }
   }
   done+=text.length
  }
  const rows=[...counts.values()].sort(byCount)
  rows.forEach((e,i)=>{e.rank=i+1;e.pct=100*e.count/total;e.readPct=100*e.reads/input})
  notify(.45)
  const clusters=isSmall||skipCluster?[]:cluster(rows,spec,p=>notify(.45+.54*p))
  const blocks=[...modules.values()].sort((a,b)=>a.cycle-b.cycle||byCount(a,b))
  for(const b of blocks)b.pct=100*b.count/total
  notify(1)
  return {rows,clusters,blocks,combinations:[...combinations.values()].sort((a,b)=>byCount(a,b)||byName(a.parts.join('\t'),b.parts.join('\t'))),input,total,decodedReads,unresolved,excluded,spec}
 }
 function pairTable(r,a,b){
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<1||a===b)bad('请选择两个不同的循环','Choose two distinct cycles.')
  let matched=0
  const counts=new Map(),left=new Map(),right=new Map()
  for(const q of r.combinations||[]){
   const x=q.parts[a-1],y=q.parts[b-1]
   if(!x||!y)continue
   matched+=q.count
   const key=x+'\t'+y
   if(!counts.has(key))counts.set(key,{x,y,count:0,id:key})
   counts.get(key).count+=q.count
   left.set(x,(left.get(x)||0)+q.count)
   right.set(y,(right.get(y)||0)+q.count)
  }
  const list=[...counts.values()].sort(byCount)
  list.forEach((p,i)=>{p.rank=i+1;p.pct=100*p.count/r.total})
  const order=m=>[...m].sort((a,b)=>b[1]-a[1]||byName(a[0],b[0])).map(x=>x[0])
  return {list,a,b,left:order(left),right:order(right),matched,total:r.total}
 }
 function compare(rounds,config){
  if(rounds.length<2)bad('至少需要两轮数据','Choose at least two rounds.')
  const kind=s=>s.kind==='small'?(s.join==='parts'?'parts':'small'):s.kind==='nucleotide'?'nt':'peptide'
  if(new Set(rounds.map(r=>kind(r.spec))).size>1||new Set(rounds.map(r=>r.spec.weight||'reads')).size>1)
   bad('请选择相同分子类型和计数口径的轮次','Choose rounds with the same molecule type and counting unit.')
  if(rounds.some(r=>!r.total))bad('有轮次没有可用计数，不能计算占比','A selected round has zero usable observations.')
  const last=rounds.at(-1)
  const index=rounds.map(r=>new Map(r.rows.map(x=>[x.id,x])))
  let keys
  if(config.mode==='custom'){
   keys=config.ids.map(s=>s.trim()).filter(Boolean)
   if(kind(last.spec)==='small')keys=keys.map(s=>{if(index.some(i=>i.has(s)))return s;try{return chem.canonical(s)}catch{return s}})
   if(kind(last.spec)==='peptide'||kind(last.spec)==='nt')keys=keys.map(s=>s.replace(/\[[^\]]+\]|[a-z]+/g,x=>x[0]==='['?x:x.toUpperCase()))
  }else if(config.mode==='union')keys=rounds.flatMap(r=>r.rows.slice(0,config.top).map(x=>x.id))
  else if(config.mode==='all')keys=rounds.flatMap(r=>r.rows.map(x=>x.id))
  else keys=last.rows.slice(0,config.top).map(x=>x.id)
  if(!keys.length)bad('没有可比较的分子','No molecules selected for comparison.')
  const rows=[...new Set(keys)].map((id,i)=>{
   const points=rounds.map((r,j)=>{
    const item=index[j].get(id)
    return {count:item?.count??0,pct:item?.pct??0,rank:item?.rank??null}
   })
   const a=points[0].pct,b=points.at(-1).pct
   return {id,rank:i+1,points,delta:b-a,ratio:a>0?b/a:null,log2:a>0&&b>0?Math.log2(b/a):null,seen:points.some(p=>p.count>0)}
  })
  return {rows,labels:rounds.map(r=>r.label),totals:rounds.map(r=>r.total),kind:kind(last.spec)}
 }
 function frequencies(rows,weight='count'){
  const groups=new Map()
  for(const row of rows){
   const a=split(row.id),n=a.length
   if(!groups.has(n))groups.set(n,{length:n,total:0,positions:Array.from({length:n},()=>Object.create(null))})
   const group=groups.get(n),w=weight==='unique'?1:row.count
   group.total+=w
   for(let i=0;i<n;i++)group.positions[i][a[i]]=(group.positions[i][a[i]]||0)+w
  }
  return [...groups.values()].sort((a,b)=>b.total-a.total||a.length-b.length)
 }
 return {analyze,compare,pairTable,cluster,frequencies,standard,recoding,residue,dictionary,translate,edit,hamming,split}
}
if(typeof module!=='undefined'&&module.exports)module.exports=createRoundEngine
