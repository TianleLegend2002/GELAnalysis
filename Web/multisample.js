/* Local multi-sample analysis. Operates on sample frequency distributions only.
   Sample codes are validated before they can reach the report, CSV, or DOM. */
;(function(root){
'use strict'
const server=typeof module!=='undefined'&&module.exports
const Matrix=server?require('./matrix.js'):root.GELMatrix
const Reader=server?require('./reader.js'):root.GELReader
const fail=(k)=>{throw Error(k)}
const requireOK=(p,k)=>{if(!p)fail(k)}
const header='sample,library,target,series,round,stage,span,total,sha256'
const id=k=>/^[A-Z][0-9]{1,5}$/.test(k)
const positive=k=>/^[1-9]\d{0,15}$/.test(k)&&Number.isSafeInteger(+k)
const groupKey=r=>[r.library,r.target,r.series,r.stage].join('|')
const tags=r=>[r.sample,r.library,r.target,r.series,r.round,r.stage,r.span??'']
const toCsv=(rows)=>rows.map(a=>a.join(',')+'\n').join('')
function registry(s){
  requireOK(typeof s==='string'&&s.length>0&&s.length<=131072,'PHEADER')
  const lines=s.replace(/^\uFEFF/,'').replace(/(?:\r?\n)+$/,'').split(/\r?\n/)
  const first=lines.shift(),d=first.includes('\t')?'\t':','
  requireOK(first.split(d).join(',')===header&&lines.length>0&&lines.length<=512,'PHEADER')
  const map=new Map(),occupied=new Set(),spans=new Map(),checks=new Set()
  for(const line of lines){
     const a=line.split(d)
     requireOK(a.length===9,'PROW')
     const [sample,library,target,series,round,stage,span,total,sha256]=a
     requireOK(/^[A-Z][A-Z0-9_-]{1,19}$/.test(sample)&&/[0-9]/.test(sample)&&
       [target,library,series,stage].every(id)&&/^(0|[1-9]\d{0,2})$/.test(round)&&
       (!span||(positive(span)&&+span<1e9))&&positive(total)&&(!sha256||/^[0-9a-f]{64}$/.test(sha256)),'PROW')
     const data={sample,library,target,series,round:+round,stage,span:span?+span:null,total:+total,sha256}
     const group=groupKey(data),key=group+'|'+round
     requireOK(!map.has(sample)&&!occupied.has(key),'PCELL')
     if(spans.has(group))requireOK(spans.get(group)===data.span,'PSPAN')
     spans.set(group,data.span);occupied.add(key);map.set(sample,data);checks.add(Boolean(sha256))
  }
  requireOK(checks.size===1,'PCHECK')
  return map
}
async function digest(meta,entry,hist){
  if(!root.crypto?.subtle)return ''
  const text=['GELAnalysis.sample.1',...tags(meta),entry.total,entry.richness,hist].join('\n')
  const value=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return [...new Uint8Array(value)].map(x=>x.toString(16).padStart(2,'0')).join('')
}
const pause=()=>new Promise(r=>setTimeout(r,0))
function bands(h,total){
   let ends=[1,9,90,900,Infinity],b=[0,0,0,0,0],i=0
   for(const [v,n]of h){
      let count=n
      while(count>0){
         if(!ends[i])i++
         const take=Math.min(ends[i],count)
         ends[i]-=take;b[i]+=take*v;count-=take
      }
   }
   requireOK(b.reduce((a,x)=>a+x,0)===total,'PBAND')
   return b.map(x=>x/total)
}
// Same expectation as the 4,096-entry reader calculation. Yield while processing large inputs.
async function expected(entries,n,m,active){
   if(n===m)return entries.reduce((a,v)=>a+v[1],0)
   let width=0,y=0,correction=0
   for(const [k,count]of entries){
      let add=count
      if(n-k>=m){
         let log=0
         const terms=Math.min(m,k),remove=Math.max(m,k)
         for(let i=0;i<terms;i++)log+=Math.log1p(-remove/(n-i))
         add*=-Math.expm1(log);width+=terms
      }
      const w=add-correction,next=y+w
      correction=(next-y)-w;y=next
      if(width>500000){width=0;requireOK(active(),'STALE');await pause()}
   }
   return y
}
async function summarize(matrixText,metaText='',active=()=>true){
   return summarizeMany([matrixText],metaText,active)
}
// Files are column batches, never row fragments. Limit cumulative work and retain
// only per-column summaries and anonymous histograms after each pass.
async function summarizeMany(files,metaText='',active=()=>true){
   const meta=metaText?registry(metaText):null
   requireOK(Array.isArray(files)&&files.length>=1&&files.length<=8,'PBATCH')
   const stage={columns:[],rows:0,bins:0,cells:0},seen=new Set()
   let chars=0
   for(const [index,file]of files.entries()){
      requireOK(active(),'STALE')
      const s=typeof file==='function'?await file():file
      requireOK(active(),'STALE')
      requireOK(typeof s==='string'&&s.length>0,'MATRIX')
      chars+=s.length
      requireOK(chars<=134217728,'PBIG')
      const part=await Matrix.load(s,async()=>{requireOK(active(),'STALE');await pause()},stage)
      if(index===0){stage.format=part.format;stage.checked=part.checked}
      requireOK(stage.format===part.format&&stage.checked===part.checked,'PKIND')
      for(const c of part.columns){
         requireOK(!seen.has(c.name),'PCROSS')
         seen.add(c.name);stage.columns.push(c)
      }
      stage.rows+=part.rows;stage.bins+=part.bins;stage.cells+=part.rows*part.columns.length
      if(files.length>1)await pause()
   }
   requireOK(active(),'STALE')
   if(meta&&files.length>1)stage.columns.sort((x,y)=>x.name<y.name?-1:x.name>y.name?1:0)
   const views=stage.columns.map(col=>col.view)
   if(meta)requireOK(meta.size===views.length&&stage.columns.every(c=>meta.has(c.name)),'PCOLS')
   const depth=Math.min(4096,...views.map(v=>v.report.total))
   const duplicate=Reader.repetitions(views)
   const parallel=stage.columns.map((k,i)=>duplicate.size[i]===1?'':stage.columns[duplicate.first[i]-1].name)
   const checked=Boolean(meta&&[...meta.values()][0].sha256)
   const out=[],groups=new Map()
   for(const [i,c]of stage.columns.entries()){
       requireOK(active(),'STALE')
       const r=c.view.report,raw=Reader.histogram(c.view)
       const a=meta?meta.get(c.name):{sample:c.name,library:'',target:'',series:'',round:'',stage:'',span:null,total:r.total}
       requireOK(a.total===r.total,'PTOTAL')
       const sha=meta?await digest(a,r,raw):''
       if(checked)requireOK(sha&&sha===a.sha256,'PDIGEST')
       const h=raw.split('|').map(q=>q.split(':').map(Number)).reverse()
       const mass=bands(h,r.total)
       const rare=await expected(h,r.total,depth,active)
       const singleton=h.at(-1)[0]===1?h.at(-1)[1]:0
       const entry={...a,sha256:sha,richness:r.richness,entropy:r.entropy,distinct:r.distinct,
          collision:r.total>1?r.collision:null,effective:c.view.effectiveEntries,top10:r.top10,mass,
          singleton,readSingleton:singleton/r.total,depth,rare,repeatOf:parallel[i],ceiling:r.richness<=10}
       requireOK(Math.abs(mass[0]+mass[1]-entry.top10)<1e-12,'PBAND')
       Object.defineProperty(entry,'view',{value:c.view,enumerable:false})
       if(meta){
          const k=groupKey(a)
          if(!groups.has(k))groups.set(k,[])
          groups.get(k).push(entry)
       }
       out.push(entry)
   }
   requireOK(active(),'STALE')
   for(const rows of groups.values())rows.sort((a,b)=>a.round-b.round)
   const firstByGroup=[...groups.values()].sort((a,b)=>groupKey(a[0]).localeCompare(groupKey(b[0]),'en'))
   return {format:'GELAnalysis.panel.1',depth,mapped:Boolean(meta),checked,declared:stage.checked,rows:stage.rows,
      duplicateGroups:duplicate.groups.length,kind:stage.format,files:files.length,cells:stage.cells,
      entries:meta?firstByGroup.flat():out,series:firstByGroup}
}
function summary(x){
  const fields=header.split(',').slice(0,8)
  return toCsv([[...fields,'entries','top10_share','entropy_bits','effective_entries','distinct_fraction',
    'collision','singletons','singleton_count_fraction','depth','expected_entries','rank1','rank2_10',
    'rank11_100','rank101_1000','rank1001_plus','same_histogram_group','ceiling','digest_verified'],
    ...x.entries.map(r=>[...tags(r),r.total,r.richness,r.top10,r.entropy,r.effective,r.distinct,
       r.collision??'',r.singleton,r.readSingleton,r.depth,r.rare,...r.mass,r.repeatOf,Number(r.ceiling),Number(x.checked)])])
}
function ledger(x){
    return toCsv([header.split(','),...x.entries.map(r=>[...tags(r),r.total,r.sha256])])
}

const api={registry,summarize,summarizeMany,summary,ledger}
if(server)module.exports=api
else root.GELMulti=api
})(globalThis);
