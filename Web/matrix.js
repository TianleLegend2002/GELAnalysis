/* Value-only matrices. Never infer aligned biological identities from row numbers.
   A column is an entire listed counting scope. Coordinates, sequences and names are unnecessary. */
;(function(root){
'use strict'
const Reader=typeof module!=='undefined'&&module.exports?require('./reader.js'):root.GELReader
const fail=(s,j)=>{throw Error(s+(j?' #'+j:''))}
const ok=(x,s='MATRIX',n=0)=>{if(!x)fail(s,n)}
function* lines(text){
 let at=0,j=0
 while(at<text.length){
    let z=text.indexOf('\n',at)
    if(z<0)z=text.length
    let row=text.slice(at,z)
    if(row.endsWith('\r'))row=row.slice(0,-1)
    j++
    if(!row&&/^[\r\n]*$/.test(text.slice(at)))return
    ok(row.length&&row.length<5000&&!/["\r]/.test(row),'MATROW',j)
    yield [j,row]
    at=z+1
 }
}
function* scan(text,used={rows:0,cells:0,bins:0}){
 ok(typeof text==='string'&&text.length>0&&text.length<=134217728,'SIZE')
 const seq=lines(text.replace(/^\uFEFF/,'')),head=seq.next().value
 ok(head,'MATRIX')
 const sep=head[1].includes('\t')?'\t':','
 const names=head[1].split(sep)
 const key=['row','frequency'].includes(names[0])?names.shift():''
 const freq=key==='frequency',width=names.length
 ok(width>0&&width<=64&&new Set(names).size===width&&
   names.every(k=>/^[A-Z][A-Z0-9_-]{1,19}$/.test(k)&&/[0-9]/.test(k)),'MATRIX')
 const maps=names.map(()=>new Map())
 const whole=(v,j)=>{
   if(!/^(?:0|[1-9]\d{0,15})$/.test(v)||!Number.isSafeInteger(+v))fail('MATINT',j)
   return +v
 }
 let prev=0,expected=null,rows=0,bins=0,lastYield=0
 for(const [j,row]of seq){
   const a=row.split(sep)
   ok(a.length===width+Number(!!key),'MATROW',j)
   if(key&&j===2&&a[0]==='total'){
      expected=a.slice(1).map(v=>whole(v,j))
      ok(expected.every(v=>v>0),'MATINT',j)
      continue
   }
   if(key){
      const ix=whole(a.shift(),j)
      ok(ix>prev,'MATORDER',j)
      prev=ix
   }
   rows++
   ok(used.cells+rows*width<=12000000&&used.rows+rows<=5000000,'MATLIMIT')
   for(let c=0;c<width;c++){
      const v=whole(a[c],j)
      if(!v)continue
      const n=freq?prev:v,m=maps[c]
      if(!m.has(n)){bins++;ok(used.bins+bins<=500000,'MATLIMIT')}
      m.set(n,(m.get(n)||0)+(freq?v:1))
   }
   if((rows-lastYield)*width>=50000){lastYield=rows;yield rows}
 }
 ok(rows>0,'MATRIX')
 const result=[]
 for(let i=0;i<width;i++){
    const h=maps[i];let total=0,richness=0
    for(const [v,n]of h){
       total+=v*n
       richness+=n
       ok(Number.isSafeInteger(total),'MATINT')
    }
    ok(total>0,'MATZERO')
    ok(expected===null||expected[i]===total,'MATBAL')
    const frequencies=Array.from(h.entries()).sort((a,b)=>a[0]-b[0])
    const packet={format:'GELAnalysis.histogram.1',input:total,total,richness,excluded:0,complete:true,frequencies}
    const view=Reader.profile(packet)
    // Coverage is always a statement about the submitted table only.
    // This parser has no knowledge of pre-QC input volume or excluded reads.
    Object.assign(view.report,{source:'Matrix',scope:expected?'checked':'listed',input:null,excluded:null})
    result.push({name:names[i],view})
 }
 return {columns:result,rows,bins,format:freq?'frequencies':'counts',checked:expected!==null}
}
function parse(text){
 const it=scan(text)
 for(;;){const p=it.next();if(p.done)return p.value}
}
async function load(text,pause=()=>new Promise(resolve=>setTimeout(resolve,0)),used=undefined){
 const it=scan(text,used)
 for(;;){const p=it.next();if(p.done)return p.value;await pause()}
}
const api={parse,load}
if(typeof module!=='undefined'&&module.exports)module.exports=api
else root.GELMatrix=api
})(globalThis);
