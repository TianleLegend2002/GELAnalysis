'use strict'
function scopeChoices(p){
 return [[-1,t('全部数据','All data')],...p.entries.flatMap((e,i)=>e.tally?[[i,fileLabel(e,i)]]:[])]
}
function availableRounds(){
 const available=recents.filter(r=>r.kind).slice().reverse().map(r=>({...r,label:r.round||r.name,scope:-1}))
 if(isNewRound(P)&&!available.some(r=>r.id===P.id)){
  const s=P.plan.analysis
  available.push({id:P.id,kind:s.kind,weight:s.weight,name:P.name,label:s.label||P.name,scope:-1})
 }
 for(const [id,r] of studio.imports)available.push({id,kind:r.spec.kind,weight:r.spec.weight||'reads',name:r.name,label:r.spec.label||r.name,scope:-1,imported:true,synthetic:r.demo===true,scopeName:r.scopeName})
 return available
}
// Compare only sources chosen by the user. Never merge an unrelated recent project.
function includeCurrentRound(){
 const item=availableRounds().find(r=>r.id===P.id)
 if(!item)return
 const spec=studio.result?.spec||P.plan.analysis
 const current=studio.orders.find(x=>x.id===item.id)
 const choice={...item,scopes:scopeChoices(P),scope:P.entries[focus]?.tally?focus:-1,weight:spec.weight,override:studio.overrides?{...studio.overrides}:null}
 if(current)Object.assign(current,choice,{label:current.label||choice.label})
 else studio.orders.push(choice)
}
function compareCurrent(){
 if(P.demo){
  page='series';shell()
  return demoComparison(studio.simulation)
 }
 restoreComparison(false)
 studio.orders=studio.orders.filter(o=>!o.demo)
 includeCurrentRound()
 studio.ordersInitialized=true
 studio.selection??={mode:'last',top:studio.result?.spec.top||20,custom:''}
 studio.compare=null
 page='series';shell()
}
function savedSettings(s){
 const clean={kind:s.kind,weight:s.weight==='unique'?'unique':'reads',join:['lookup','parts','amide','ester','link','double'].includes(s.join)?s.join:'lookup'}
 for(const k of ['frame','recode','mapping','incomplete','stop','qc','minMean','maxLow','maxN','minLen','maxLen','maxEE','preset']){
  if(['boolean','number','string'].includes(typeof s[k]))clean[k]=s[k]
 }
 return clean
}
function importRound(payload,name){
 const r=payload?.gelseqRound||payload?.roundResult
 if(!r||!['small','peptide','nucleotide','delPeptide'].includes(r.spec?.kind)||!Array.isArray(r.rows)||!r.rows.length||r.rows.length>1e6)throw Error(t('请选择 GELAnalysis 单轮结果页导出的 JSON。','Select JSON exported from Single round.'))
 let total=0
 const keys=new Set()
 const rows=r.rows.map(e=>{
  if(!e||typeof e.id!=='string'||!e.id.length||e.id.length>6000||!Number.isSafeInteger(e.count)||e.count<1||keys.has(e.id))throw Error(t('结果表包含无效计数或重复分子。','Invalid count or duplicate molecule.'))
  keys.add(e.id);total+=e.count
  return {id:e.id,count:e.count}
 }).sort((a,b)=>b.count-a.count||Number(a.id>b.id)-Number(b.id>a.id))
 if(!Number.isSafeInteger(total)||total!==r.total)throw Error(t('计数总和与结果不符。','The reported total does not match the data.'))
 rows.forEach((e,i)=>{e.rank=i+1;e.pct=100*e.count/total})
 const id='import-'+(++studio.seq)
 keepComparisonForm()
 restoreComparison(false)
 studio.imports.set(id,{id,name:String(r.name||name).slice(0,110),demo:!!r.demo,scopeName:String(payload.scope||'').slice(0,128),spec:{...savedSettings(r.spec),label:String(r.spec.label||name).slice(0,60)},total,rows})
 studio.orders=studio.orders.filter(s=>!s.demo)
 studio.orders.push(availableRounds().find(s=>s.id===id))
 studio.ordersInitialized=true
 render()
}
function setupComparison(){
 const live=new Set(availableRounds().map(r=>r.id))
 studio.orders=studio.orders.filter(r=>r.demo||live.has(r.id))
 if(!studio.ordersInitialized){
  studio.ordersInitialized=true
  if(isNewRound(P))includeCurrentRound()
 }
 if(!studio.selection)studio.selection={mode:'last',top:studio.result?.spec.top||20,custom:''}
}
function restoreComparison(redraw=true){
 const saved=studio.beforeDemo
 if(!saved)return
 cancelComparison()
 studio.beforeDemo=null
 studio.orders=saved.orders
 studio.selection=saved.selection
 studio.compare=null
 studio.ordersInitialized=true
 if(redraw)refreshPage(true)
}
function restoreControl(){
 return studio.beforeDemo?btn('restoreComparison','left',t('返回我的比较','Back to my setup'),'btn compact'):''
}
function demoComparison(kind){
 if(studio.comparing)return
 keepComparisonForm()
 if(studio.orders.some(o=>!o.demo)){
  studio.beforeDemo={orders:studio.orders,selection:studio.selection}
 }
 studio.ordersInitialized=true
 studio.orders=[0,1,2].map(i=>({id:'toy-'+kind+'-'+i,name:t('模拟数据','Synthetic data'),label:'R'+(i+1),kind,demo:true,index:i,scope:-1}))
 studio.selection={mode:'last',top:10,custom:''};studio.compare=null;render()
 return compareNow()
}
function keepComparisonForm(){
 if(!$('#trackMode'))return
 studio.selection={mode:value('trackMode'),top:value('trackTop'),custom:value('chosenIds')}
 $$('.sourceName').forEach((el,i)=>{if(studio.orders[i])studio.orders[i].label=el.value.trim()})
 $$('.sourceScope').forEach(el=>{const s=studio.orders[+el.dataset.src];if(s)s.scope=+el.value})
}
function seriesSetup(){
 setupComparison()
 const chosen=studio.orders,config=studio.selection
 const remaining=availableRounds().filter(e=>!chosen.some(y=>y.id===e.id))
 const controls=`<div class="actions compareButtons">${restoreControl()}${btn('aux','up',t('导入单轮 JSON','Import round JSON'),'btn compact','project')}${btn('new','plus',t('新建单轮','New round'),'btn compact')}</div>`
 const content=chosen.map((r,i)=>`<div class="source-row">
 <span class="srcnum">${String(i+1).padStart(2,'0')}</span><div class="src-title"><b class="ell">${esc(r.demo?t('示例','Demo'):r.name)}</b></div>
 ${input('src'+i,t('轮次名称','Label'),r.label,'text','maxlength="60" class="sourceName" aria-label="'+t('轮次名称','Round label')+' '+(i+1)+'"')}
 ${r.demo||r.imported?'<span></span>':r.scopes?`<select data-src="${i}" aria-label="${t('样本','Sample')} ${i+1}" class="sourceScope">${options(r.scopes,r.scope)}</select>`:btn('sampleScope','filter',t('选择样本','Choose sample'),'textbtn',i)}
 <div class="actions">${i?ib('moveUp','earlier',t('前移','Earlier'),i):''}${i<chosen.length-1?ib('moveDown','later',t('后移','Later'),i):''}${ib('unpick','close',t('移除','Remove'),i)}</div></div>`).join('')
 return heading(t('轮间比较','Compare rounds'),controls)+
 `<div class="compareForm">
 <section><div class="between wrap"><h2>${t('选择轮次','Rounds')}</h2><div class="actions">
 ${remaining.length?selector('addSource',remaining.map(a=>[a.id,a.name+' · '+kindName(a.kind)]),remaining[0].id)+btn('addSource','plus',t('添加','Add'),'btn compact'):''}</div></div>
 <div class="sourceList">${content||`<p class="quiet">${t('暂无轮次','No rounds')}</p>`}</div></section>
 <section><h2>${t('跟踪分子','Molecules to track')}</h2>
 <div class="twin">${field(t('筛选范围','Selection'),selector('trackMode',[['last',t('最后一轮前 N 位','Top N in the last round')],['custom',t('自定义列表','Custom list')],['union',t('各轮前 N 位并集','Union of each top N')],['all',t('全部已观测分子','All observed molecules')]],config.mode))}
 <div id="trackTopBox">${field('Top N',numeric('trackTop',config.top,1,1000000))}</div></div>
 <div id="trackCustom" class="stack away"><div class="between"><label for="chosenIds">${t('序列或 SMILES','Sequences or SMILES')}</label>
 ${btn('aux','up',t('导入首列','Import first column'),'textbtn','selection')}</div><textarea id="chosenIds" class="mono" rows="5">${esc(config.custom)}</textarea></div>
 </section>
 <div class="between wrap"><div class="flex">${btn('demoCompare','',t('多肽示例','Peptide demo'),'textbtn','peptide')}${btn('demoCompare','',t('DEL 示例','DEL demo'),'textbtn','small')}</div>
 ${btn('compareNow','play',t('开始比较','Compare'),'btn primary')}</div></div>`
}
function updateTrack(){
 if(!$('#trackMode'))return
 for(const container of $$('.compareForm,.compareButtons'))container.inert=!!studio.comparing
 const run=$('[data-go=compareNow]')
 if(run){
  run.disabled=studio.orders.length<2||studio.orders.length>40||!!studio.comparing
  run.title=run.disabled&&!studio.comparing?t('请选择 2–40 轮','Choose 2–40 rounds'):''
 }
 visible('#trackTopBox',['last','union'].includes(value('trackMode')))
 visible('#trackCustom',value('trackMode')==='custom')
}
let sourceSequence=0,comparisonSequence=0
function getSource(id){
 if(id===P.id)return Promise.resolve(P)
 if(studio.seriesSource)throw Error(t('正在读取其他轮次。','Another round is loading.'))
 return new Promise((resolve,reject)=>{
  const token=String(++sourceSequence)
  const clear=()=>{clearTimeout(timer);if(studio.seriesSource===pending)studio.seriesSource=null}
  const timer=setTimeout(()=>{clear();reject(Error(t('读取轮次超时。','Round load timed out.')))},36000)
  const pending=studio.seriesSource={
   cancel(){clear();reject(Object.assign(Error('Cancelled'),{name:'AbortError'}))},
   receive(data){
    if(data?.token!==token)return
    clear()
    try{const p=JSON.parse(data.raw);if(p.id!==id||!isNewRound(p))throw Error();resolve(p)}
    catch{reject(Error(t('本机没有此轮次的数据。','Round unavailable on this device.')))}
   }
  }
  try{bridge('roundSource',id,{token})}catch(error){clear();reject(error)}
 })
}
function cancelComparison(){
 if(!studio.comparing)return
 comparisonSequence++
 studio.comparing=false
 studio.seriesSource?.cancel()
 stopComputation()
 updateTrack()
}
function loadingRound(n,total){
 const label=t('正在读取轮次','Loading round')+' '+n+' / '+total
 $('#compute').innerHTML=`<div class="computeLine"><span id="computeStatus" role="status">${label}</span><progress aria-labelledby="computeStatus" max="${total}" value="${n-1}"></progress>${btn('abortWork','',t('取消','Cancel'),'textbtn')}</div>`
}
async function compareNow(){
 if(studio.comparing)return
 const request=studio.generation
 keepComparisonForm()
 const config={...studio.selection},chosen=studio.orders.map(a=>({...a}))
 if(chosen.length<2||chosen.length>40)throw Error(t('请选择 2–40 轮。','Choose 2–40 rounds.'))
 if(['last','union'].includes(config.mode))config.top=numberField('trackTop')
 const names=new Set()
 chosen.forEach((r,i)=>{
  if(!r.label||names.has(r.label))fieldProblem('src'+i,t('请为各轮填写不重复的名称。','Use a distinct name for each round.'))
  names.add(r.label)
 })
 if(config.mode==='custom'&&!config.custom.trim())fieldProblem('chosenIds',t('请输入要跟踪的序列或 SMILES。','Enter sequences or SMILES to track.'))
 const rounds=[],ticket=++comparisonSequence
 const stale=()=>ticket!==comparisonSequence||request!==studio.generation
 studio.seriesSource?.cancel()
 if(studio.job)stopComputation()
 studio.comparing=true;updateTrack()
 try{
  for(const choice of chosen){
   let r
   if(choice.imported)r=studio.imports.get(choice.id)
   else{
    if(!choice.demo&&choice.id!==P.id)loadingRound(rounds.length+1,chosen.length)
    const p=choice.demo?testRound(choice.kind,choice.index):await getSource(choice.id)
    if(stale())return
    const spec={...p.plan.analysis,...choice.override}
    r=await computeRound(sourceTallies(p,choice.scope),spec,true)
   }
   if(stale())return
   rounds.push({...r,label:choice.label})
  }
  const options={...config,ids:config.custom.split(/\r?\n/)}
  const result=engineFor(chosen[0].kind).compare(rounds,options)
  result.sources=chosen.map((s,i)=>({project:s.name,label:s.label,sample:s.scopeName||s.scopes?.find(([k])=>Number(k)===s.scope)?.[1]||t('全部','All'),total:rounds[i].total,settings:rounds[i].spec}))
  const first=savedSettings(rounds[0].spec)
  result.diff=rounds.slice(1).some(r=>{
   const next=savedSettings(r.spec)
   return [...new Set([...Object.keys(first),...Object.keys(next)])].some(k=>k!=='preset'&&first[k]!==next[k])
  })
  result.demo=chosen.some(s=>s.demo||s.synthetic);result.mixed=result.demo&&chosen.some(s=>!s.demo&&!s.synthetic);result.config=config
  studio.compare=result;studio.seriesMetric='pct';studio.comparePage=0;studio.tablePage.comparison=0;studio.compareMode='line'
  if(page==='series')refreshPage(true)
 }finally{
  if(!stale()){
   studio.comparing=false
   if(!studio.job)$('#compute').innerHTML=''
   updateTrack()
  }
 }
}
function seriesSources(){
 const c=studio.compare
 if(!c)return
 const head=[t('轮次','Round'),t('项目','Project'),t('样本','Sample'),t('分母','Denominator')]
 const rows=c.sources.map(r=>`<tr><td>${esc(r.label)}</td><td>${esc(r.project)}</td><td>${esc(r.sample)}</td><td class="tabnum">${num(r.total)}</td></tr>`)
 overlay(t('轮次来源','Sources'),table(head,rows),'','sourceDetails')
}
function seriesPage(){
 const c=studio.compare
 if(!c){queueMicrotask(updateTrack);return seriesSetup()}
 const mode=studio.compareMode,step=['line','bars'].includes(mode)?12:20,o=studio.comparePage*step
 const header=heading(t('轮间比较','Compare rounds'),`<div class="actions">${restoreControl()}${btn('seriesSources','stack',t('轮次来源','Sources'),'btn compact')}${btn('editSeries','gear',t('编辑比较','Edit comparison'),'btn compact')}</div>`)
 const tabs=roundTabs([['line',t('折线','Lines')],['bars',t('分组柱形','Bars')],['heat',t('热图','Heatmap')],['change',t('首末轮变化','Change')]],mode,'seriesChart')
 const plot=mode==='heat'?heatFigure(c,o):mode==='change'?changeFigure(c,o):trendFigure(c,mode,o)
 const nav=(o?ib('plotTurn','left',t('前一组','Previous'),-1):'')+(o+step<c.rows.length?ib('plotTurn','right',t('后一组','Next'),1):'')
 const metric=studio.seriesMetric||'pct'
 const measures=[['pct',t('占比','Share')],['count',t('计数','Count')],['rank',t('排名','Rank')]]
 const selectorRow=`<div class="between wrap"><h2>${t('轮次明细','Round details')}</h2><div class="choice">${measures.map(([id,title])=>btn('seriesMetric','',title,id===metric?'on':'',id)).join('')}</div></div>`
 const small=['small','parts'].includes(c.kind),missing=c.rows.filter(r=>!r.seen).length
 const out=pageTable('comparison',['#',...(small?[t('结构','Structure')]:[]),small?'SMILES / '+t('模块','Modules'):t('序列 / 标识','Sequence / ID'),...c.labels.map(esc),t('变化 (百分点)','Δ pp'),t('倍数','Fold'),'log₂ FC'],c.rows,row=>{
  const fields=row.points.map(x=>`<td class="tabnum">${metric==='pct'?showPct(x.pct):metric==='count'?num(x.count):x.rank?'#'+num(x.rank):'—'}</td>`).join('')
  return `<tr><td>${row.rank}</td>${small?`<td>${row.id.includes(' · ')?row.id.split(' · ').slice(0,4).map(s=>chemicalImage(s,100,60)).join(''):chemicalImage(row.id,135,80)}</td>`:''}<td class="idcell">${esc(row.id)}</td>${fields}<td>${row.delta>0?'+':''}${fmt(row.delta,4)}</td><td>${fmt(row.ratio,3)}</td><td>${fmt(row.log2,3)}</td></tr>`
 },small?10:35)
 return header+(c.mixed?note(t('混合数据来源 · 模拟与本地','Mixed data · synthetic and local'),true):'')+
  (c.diff?note(t('轮间质控或解码参数不一致','QC or decoding settings differ across rounds'),true):'')+
  (missing?note(num(missing)+' '+t('个自定义分子在所有轮次均未检出。','custom molecules were absent from every round.'),true):'')+
  tabs+figBox(plot,nav)+selectorRow+out
}
