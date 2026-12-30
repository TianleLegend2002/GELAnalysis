'use strict'
const studio={generation:0,job:null,seq:0,result:null,error:'',key:'',tab:'abundance',filter:'',cluster:'',zoom:0,
 orders:[],imports:new Map(),simulation:'peptide',compare:null,compareMode:'line',comparePage:0,selection:null,
 logoLength:'',logoWeight:'count',logoBits:false,logoOffset:0,tablePage:{},topOnly:true,overrides:null,plotKind:'rank',seriesSource:null}
const notifyError=e=>!e?.fieldShown&&toast(localError(String(e?.message||e)),true)
const projectKey=()=>P.id+'|'+focus+'|'+(P.demo?studio.simulation:'')
const isNewRound=p=>!!p?.plan?.analysis&&!!p.entries?.some(e=>e.tally)
function refreshPage(top=false){
 const old=$('.scroll')?.scrollTop||0
 render()
 const el=$('.scroll')
 if(el)el.scrollTop=top?0:old
}
function testRound(kind='peptide',i=2){
 const multi=kind==='parts',small=kind==='small'||multi
 const id='toy-'+kind+'-'+i
 const label='R'+(i+1),spec={kind,label,top:10,weight:'reads',cluster:small?'exact':'hamming',distance:1,frame:0,stop:'terminal',recode:'',incomplete:'reject',join:'lookup',mapping:'',qc:false,preset:'example'}
 // Fixed, synthetic unit-test observations. No biological, activity or affinity labels.
 const codes=['GCT','GGT','CCT','ACT','CTG','TCT','AAG','GAA','GTT','CAA','GAC','TAC']
 const smiles=['CCO','CCCO','CC(C)O','CC(C)CO','CC(=O)O','CCC(=O)O','CCOC','CCOCC','CCCC','CC(=O)N','CCNC','C1CCCCC1']
 const data=[],dict=[]
 for(let j=0;j<(small?12:48);j++){
  const k=Math.floor(j/4),a=j%4
  let seq=small?codes[j]:[k,(k+7)%12,(2*k+1)%12,a,(k+4)%12,(k*k+3)%12].map(b=>codes[b]).join('')
  let n=10+(j*61+11*i)%49+Math.round((1+Math.cos(j*.77+i))*(i+1)*280/(j*.31+1))
  if((j+i*3)%14===11)continue
  data.push(seq+'\t'+n+'\n');if(small)dict.push({dna:seq,value:smiles[j]})
 }
 if(multi){
  spec.kind='small';spec.join='parts';data.length=0;dict.length=0
  for(let j=0;j<9;j++)dict.push({dna:codes[j],value:smiles[j]})
  for(let k=0;k<9;k++)for(let j=0;j<9;j++){
   if((k+j)%7===0)continue
   const seq=codes[k]+codes[j]+codes[(k*3+j*7)%9]
   const n=(k*23+j*17+7)%53+(k===j?29:0)
   if(n)data.push(seq+'\t'+n+'\n')
  }
 }
 if(small)spec.mapping=JSON.stringify(dict)
 return {id,name:t('模拟数据','Synthetic data')+' · '+label,demo:true,plan:{analysis:spec},entries:[{sample:label,tally:data.join(''),file:'Synthetic',tech:small?'DEL':'Demo'}],flows:[]}
}
function currentSource(){
 if(isNewRound(P))return P
 return P.demo?testRound(studio.simulation):null
}
function sourceTallies(p,scope=-1){
 const items=p.entries.filter(e=>e.tally)
 if(scope>=0&&p.entries[scope]){
  let e=p.entries[scope]
  if(!e.tally&&e.splitID)e=items.find(x=>x.splitID?.replace(/_R[12]$/,'')===e.splitID.replace(/_R[12]$/,''))
  return e?.tally?[e.tally]:[]
 }
 return items.map(x=>x.tally)
}
function stopComputation(){
 const j=studio.job
 studio.job=null
 if(j){j.worker?.terminate();URL.revokeObjectURL(j.url);j.reject(Object.assign(Error('Cancelled'),{name:'AbortError'}))}
 $('#compute').innerHTML=''
}
function computeRound(input,spec,noClusters=false){
 if(studio.job)stopComputation()
 return new Promise((resolve,reject)=>{
  const chem=spec.kind==='small'
  const source=`'use strict';const make=${createRoundEngine.toString()};const chem=${chem?'('+createChemistry.toString()+')(('+loadOCL.toString()+')())':'null'};
  onmessage=e=>{try{let time=0;const value=make(chem).analyze(e.data.input,e.data.spec,p=>{if(Date.now()-time>90){time=Date.now();postMessage({p})}},e.data.noClusters);postMessage({value})}catch(err){postMessage({error:String(err.message||err)})}}`
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
  const job=studio.job={url,reject}
  $('#compute').innerHTML=`<div class="computeLine"><span id="computeStatus" role="status">${t('正在统计分子…','Counting molecules…')}</span><progress aria-labelledby="computeStatus" max="1" value="0"></progress>${btn('abortWork','',t('取消','Cancel'),'textbtn')}</div>`
  function finish(result,error){
   if(studio.job!==job)return
   studio.job=null;job.worker?.terminate();URL.revokeObjectURL(url);$('#compute').innerHTML=''
   error?reject(Error(error)):resolve(result)
  }
  function onProgress(p){
   if(!$('#computeStatus'))return
   $('#computeStatus').textContent=p>.44?t('正在聚类…','Clustering…'):t('正在解码…','Decoding…')
   $('#compute progress').value=p
  }
  function fallback(){
   if(studio.job!==job||job.failed)return
   job.failed=true;job.worker?.terminate()
   setTimeout(()=>{if(studio.job!==job)return;try{finish(engineFor(spec.kind).analyze(input,spec,onProgress,noClusters))}catch(e){finish(null,e.message)}},15)
  }
  try{
   const worker=job.worker=new Worker(url)
   worker.onmessage=e=>{if('p' in e.data)onProgress(e.data.p);else finish(e.data.value,e.data.error)}
   worker.onerror=e=>{e.preventDefault();fallback()}
   worker.postMessage({input,spec,noClusters})
  }catch{fallback()}
 })
}
function resetStudio(){
 cancelComparison()
 studio.seriesSource?.cancel()
 restoreComparison(false)
 stopComputation()
 studio.generation++
 studio.roundTicket=(studio.roundTicket||0)+1
 studio.compare=null
 studio.ordersInitialized=false
 studio.orders=studio.orders.filter(o=>!o.demo&&(o.imported||recents.some(r=>r.id===o.id)))
 if(!studio.orders.length)studio.selection=null
 Object.assign(studio,{result:null,error:'',key:'',tab:'abundance',cluster:'',filter:'',logoLength:'',logoOffset:0,topOnly:true,tablePage:{},overrides:null,simulation:P.id==='counts'?'small':'peptide'})
}
async function refreshRound(){
 const key=projectKey(),src=currentSource()
 if(!src||studio.key===key)return
 const ticket=studio.roundTicket=(studio.roundTicket||0)+1
 studio.key=key;studio.error='';studio.result=null;studio.tablePage={};studio.cluster='';studio.filter=''
 studio.logoOffset=0;studio.logoGroup='';studio.logoLength=''
 const input=sourceTallies(src,src.demo?-1:focus)
 if(!input.length){studio.error=t('此读端没有用于统计的区间。请选择全部数据。','This entry has no counted region. Select all data.');if(page==='round')render();return}
 try{
  const spec={...src.plan.analysis,...studio.overrides}
  const r=await computeRound(input,spec)
  if(key!==projectKey()||ticket!==studio.roundTicket)return
  r.name=src.name;r.sourceId=src.id;r.demo=!!src.demo
  r.tech=(src.demo||focus===-1?src.entries.find(e=>e.tech):src.entries[focus])?.tech||''
  studio.result=r;studio.cycles=[1,2];studio.cluster=r.clusters[0]?.key||''
 }catch(e){
  if(key!==projectKey()||ticket!==studio.roundTicket)return
  studio.error=e.name==='AbortError'?t('已取消分子统计，本机计数仍保留。','Calculation canceled. Local counts were kept.'):localError(e.message)
 }
 if(page==='round')refreshPage(true)
}
function roundTabs(list,active,go){
 return `<div class="roundtabs">${list.map(([id,label])=>btn(go,'',label,id===active?'selected':'',id)).join('')}</div>`
}
function roundStats(items){
 return `<div class="statsline">${items.map(([label,val])=>`<div><span>${esc(label)}</span><strong>${esc(val)}</strong></div>`).join('')}</div>`
}
function pageTable(key,header,entries,rowFn,count=30,title=''){
 const p=Math.max(0,Math.min(Math.ceil(entries.length/count)-1,studio.tablePage[key]||0)),a=p*count,b=Math.min(a+count,entries.length)
 const rows=entries.slice(a,b).map((row,i)=>rowFn(row,a+i))
 return `<section class="data-block">${title?`<h2>${esc(title)}</h2>`:''}${rows.length?table(header,rows):`<div class="empty">${t('无匹配条目','No matching rows')}</div>`}
 ${entries.length>count?`<div class="table-foot"><span>${num(a+1)}–${num(b)} / ${num(entries.length)}</span>
 <div class="actions">${p?btn('tablePage','left',t('上一页','Prev'),'textbtn',key+'|'+(p-1)):''}${b<entries.length?btn('tablePage','right',t('下一页','Next'),'textbtn',key+'|'+(p+1)):''}</div></div>`:''}</section>`
}
function fractionCell(p,color=0){return `<td class="tabnum"><span class="thinBar"><i style="width:${Math.max(.4,Math.min(100,p))}%;background:${figureColor(color)}"></i></span>${showPct(p)}</td>`}
const molStatus=status=>({ambiguous:t('连接不唯一','Unresolved'),supplied:t('表中结构','Supplied'),proposed:t('推测结构','Proposed'),modules:t('模块组合','Components')})[status]||''
function moleculeTable(r,members=null){
 const small=r.spec.kind==='small',limit=studio.topOnly&&!members?r.spec.top:r.rows.length
 let rows=members?members.members.map(i=>r.rows[i]):r.rows.slice(0,limit)
 if(studio.filter&&!members)rows=r.rows.filter(e=>e.id.toLowerCase().includes(studio.filter.toLowerCase())||e.representativeDNA?.includes(studio.filter.toUpperCase()))
 const header=[t('全局排名','Overall rank'),...(small?[t('结构','Structure')]:[]),small?'SMILES / '+t('模块','Modules'):t('序列','Sequence'),t('丰度','Count'),t('总占比','Overall %'),...(small?[t('来源','Source')]:[t('簇','Cluster'),t('簇内排名','Within rank'),t('簇内占比','Within %')])]
 return pageTable(members?'members':'mols',header,rows,e=>{
  const formula=small?`<td>${e.status==='ambiguous'||e.status==='modules'?e.parts.slice(0,4).map(x=>chemicalImage(x,104,58)).join(''):chemicalImage(e.id,165,98)}</td>`:''
  return `<tr data-go="molecule" data-val="${e.rank-1}" tabindex="0"><td class="tabnum">${num(e.rank)}</td>${formula}<td class="idcell">${esc(e.id)}</td><td class="tabnum">${num(e.count)}</td>${fractionCell(e.pct)}
  ${small?`<td>${molStatus(e.status)}</td>`:`<td>${btn('chooseCluster','',e.cluster,'textbtn',e.cluster)}</td><td class="tabnum">${num(e.localRank)}</td>${fractionCell(e.localPct,2)}`}</tr>`
 },small?12:40)
}
function clusterView(r){
 const g=r.clusters.find(c=>c.key===studio.cluster)||r.clusters[0]
 const clusterList=pageTable('groups',[t('排名','Rank'),t('簇','Cluster'),t('代表序列','Representative'),t('分子种数','Members'),t('簇丰度','Count'),t('总占比','Overall %')],r.clusters,c=>
 `<tr class="${g===c?'chosen':''}" data-go="chooseCluster" data-val="${c.key}" tabindex="0"><td>${c.rank}</td><td>${c.key}</td><td class="idcell">${esc(c.id)}</td><td>${num(c.size)}</td><td>${num(c.count)}</td>${fractionCell(c.pct,2)}</tr>`,9)
 const bubble=studio.clusterPlot!=='bars'
 return `${figBox(bubble?bubbleFigure(r.clusters):rankFigure(r.clusters.slice(0,r.spec.top),true),btn('clusterPlot','',bubble?t('柱形','Bars'):t('气泡','Bubbles'),'textbtn'))}
 ${clusterList}
 <div id="members" class="between wrap"><h2>${g.key}</h2><div class="actions">${btn('logoGroup','',t('查看簇内序列标志','Cluster logo'),'btn compact',g.key)}</div></div>
 ${g.size>1?figBox(membershipGraph(r,g)):''}
 ${moleculeTable(r,g)}`
}
function sequenceView(r){
 const g=r.clusters.find(c=>c.key===studio.logoGroup)
 const data=g?g.members.map(i=>r.rows[i]):r.rows
 const groups=basicEngine.frequencies(data,studio.logoWeight)
 const group=groups.find(y=>y.length===Number(studio.logoLength))||groups[0]
 const start=Math.min(studio.logoOffset,Math.floor((group.length-1)/32)*32)
 return `<div class="between wrap"><h2>${g?g.key:t('全部分子','All molecules')}</h2><div class="actions">
 ${g?btn('logoGroup','',t('显示全部','All'),'textbtn',''):''}
 ${selector('logoLen',groups.map(y=>[y.length,'L = '+y.length]),group.length)}
 ${selector('logoWeight',[['count',t('按丰度加权','Abundance')],['unique',t('每种一次','One per molecule')]],studio.logoWeight)}
 ${selector('logoBits',[['freq',t('频率','Frequency')],['bits',t('信息量','Information')]],studio.logoBits?'bits':'freq')}</div></div>
 ${figBox(logoFigure(group,studio.logoBits,start),
 (start?btn('logoShift','left','32','textbtn',start-32):'')+(start+32<group.length?btn('logoShift','right','32','textbtn',start+32):''))}
 ${pageTable('position',[t('位置','Position'),t('出现最多的残基','Most frequent symbol'),t('占比','Share'),t('所有符号与计数','Symbols and counts')],group.positions,(x,i)=>{const a=Object.entries(x).sort((a,b)=>b[1]-a[1]);return `<tr><td>${i+1}</td><td>${esc(a[0][0])}</td><td>${showPct(100*a[0][1]/group.total)}</td><td class="idcell">${esc(a.map(([c,n])=>c+' '+n).join('  ·  '))}</td></tr>`})}`
}

const excludeLabels=()=>({short:t('无完整残基','Too short'),frame:t('阅读框余数','Partial codon'),unknown:t('未知密码子','Unknown codon'),stop:t('终止密码子','Stop codon'),unmapped:t('未映射编码','Unmapped DNA')})
function qcRows(p,r){
 const a=p.flows||[],out=[]
 if(a.length){
  const count=key=>a.reduce((s,f)=>s+(f[key]||0),0)
  const n=count('records'),un=count('unknown'),filtered=count('filtered'),missing=count('missing'),amb=count('ambiguous')
  out.push([t('输入记录','Input records'),n],[t('未匹配条码','Unassigned barcodes'),un],[t('质控剔除','QC failures'),filtered])
  reasonLabels().forEach((l,i)=>out.push(['  └ '+l,a.reduce((s,f)=>s+(f.reasons?.[i]||0),0)]))
  out.push([t('无有效边界','No region'),missing],[t('多个可能区间','Ambiguous'),amb],[t('保留记录','Retained records'),n-un-filtered-missing-amb])
 }
 if(r){
  out.push([t('当前范围 · 解码前','Scope · before decoding'),r.input])
  for(const [key,n] of Object.entries(r.excluded))out.push(['  └ '+excludeLabels()[key],n])
  out.push([t('成功解码记录','Decoded records'),r.decodedReads],[t('用于排名的总计数','Ranking denominator'),r.total],[t('不同分子 / 组合','Distinct molecules / combinations'),r.rows.length])
  if(r.spec.kind==='small')out.push([t('连接不明确的计数','Unresolved joins'),r.unresolved])
 }
 return out
}
function auditResult(r){
 const p=r.demo?{flows:[]}:scopedProject(),log=qcRows(p,r)
 return table([t('处理阶段','Stage'),t('数量','Count')],log.map(([k,n])=>`<tr><td>${esc(k)}</td><td>${num(n)}</td></tr>`))
}
function roundPage(){
 const src=currentSource()
 const title=t('单轮分析','Single round')
 if(!src)return heading(title,btn('new','plus',t('新建分析','New analysis'),'btn primary'))
 if(studio.key!==projectKey()){studio.result=null;queueMicrotask(refreshRound)}
 const r=studio.result
 if(!r){
  const actions=studio.error?`<div class="actions">${btn('adjustRound','gear',t('统计选项','Options'),'btn compact')}${btn('retryRound','',t('重新统计','Retry'),'btn compact')}</div>`:''
  return heading(title,actions)+(studio.error?note(esc(studio.error),true):`<div class="flex" role="status"><i class="spinner"></i>${t('正在整理计数…','Processing…')}</div>`)
 }
 const small=r.spec.kind==='small',s=r.spec
 const tab=studio.tab
 const header=heading(title,
 `<div class="actions">${src.demo?btn('simType','',small?t('多肽示例','Peptide demo'):t('小分子示例','DEL demo'),'btn compact'):''}${btn('adjustRound','gear',t('统计选项','Options'),'btn compact')}${btn('compareCurrent','swap',t('轮间比较','Compare'),'btn compact')}</div>`)
 const sections=[['abundance',t('分子丰度','Abundance')],...(small?[['modules',t('模块分布','Modules')]]:[['clusters',t('聚类','Clusters')],['logo',t('位置分布','Positions')]]),['audit',t('过滤明细','Processing')]]
 let details=''
 if(!r.total&&tab!=='audit')details=note(t('无解码记录','No decoded records'),true)
 else if(tab==='audit')details=auditResult(r)
 else if(tab==='clusters'&&!small)details=clusterView(r)
 else if(tab==='logo'&&!small)details=sequenceView(r)
 else if(tab==='modules'&&small){
  details=moduleView(r)+figBox(moduleFigure(r.blocks))+pageTable('modules',[t('循环','Cycle'),t('结构','Structure'),'SMILES',t('丰度','Count'),t('总占比','Overall %')],r.blocks,b=>`<tr><td>${b.cycle}</td><td>${chemicalImage(b.id,132,85)}</td><td class="idcell">${esc(b.id)}</td><td>${num(b.count)}</td>${fractionCell(b.pct)}</tr>`,15)
 }else{
  const rank=studio.plotKind==='rank'
  details=figBox(rank?rankFigure(r.rows.slice(0,s.top)):concentrationFigure(r.rows),
  btn('rankPlot','',rank?t('看集中度','Concentration'):t('看排名','Rank plot'),'textbtn'))
  details+=`<div class="between wrap"><h2>${t('分子明细','Molecules')}</h2><div class="actions">${btn('topOnly','',studio.topOnly?t('查看全部','View all'):'Top '+s.top,'textbtn')}
  ${input('molFilter',t('搜索','Search'),studio.filter,'search','style="width:200px"')}${btn('molSearch','search',t('查找','Find'),'btn compact')}</div></div>${moleculeTable(r)}`
 }
 return header+
 roundStats([[t('解码成功','Decoded'),num(r.decodedReads)],[t('分子种数','Distinct'),num(r.rows.length)],small?[t('待核对','Unresolved'),num(r.unresolved)]:[t('簇数','Clusters'),num(r.clusters.length)],[`Top ${s.top}`,r.total?showPct(100*r.rows.slice(0,s.top).reduce((n,e)=>n+e.count,0)/r.total):'—']])+roundTabs(sections,tab,'roundTab')+details
}
function moleculeDetail(i){
 const r=studio.result,e=r.rows[i],small=r.spec.kind==='small'
 const data=[[t('全局排名','Overall rank'),e.rank],[t('计数','Count'),num(e.count)],[t('总占比','Overall share'),showPct(e.pct)],[t('读段占解码前记录','Share before decoding'),showPct(e.readPct)],[t('代表 DNA 编码','One DNA encoding'),e.representativeDNA]]
 if(!small)data.push([t('簇','Cluster'),e.cluster],[t('簇内排名','Within rank'),e.localRank],[t('簇内占比','Within share'),showPct(e.localPct)])
 const structures=small?`<div class="structures">${['ambiguous','modules'].includes(e.status)?e.parts.map(s=>chemicalImage(s)).join(''):chemicalImage(e.id,392,208)}</div><b>${molStatus(e.status)}</b>`:''
 overlay(t('分子详情','Molecule details'),`<div class="stack">${structures}<p class="mono wraptext">${esc(e.id)}</p><div class="details">${data.map(([k,v])=>`<div>${k}</div><b class="wraptext">${esc(v)}</b>`).join('')}</div></div>`,
 btn('endOverlay','',t('关闭','Close'))+(small&&!['ambiguous','modules'].includes(e.status)?btn('molSVG','down','SVG','btn',i):''),'narrow')
}
function adjustRound(){
 const s=studio.result?.spec||{...currentSource().plan.analysis,...studio.overrides}
 overlay(t('统计选项','Analysis options'),`<div class="stack">
 <div class="twin">${field('Top N',numeric('adjustTop',s.top,1,1e6))}${field(t('计数依据','Counting unit'),selector('adjustWeight',[['reads',t('保留记录','Observations')],['unique',t('不同 DNA 编码','Distinct DNA')]],s.weight))}</div>
 ${s.kind==='small'?'':`${field(t('聚类','Clustering'),selector('clusterMethod',clusterOptions(),s.cluster))}<div id="distanceBox"></div>`}
 </div>`,
 btn('endOverlay','',t('取消','Cancel'))+btn('applyRound','check',t('重新计算','Recalculate'),'btn primary'),'narrow')
 if(s.kind!=='small'){updateAlgorithm();if($('#distance'))$('#distance').value=s.distance;if($('#similar')){$('#similar').value=(1-s.distance/10).toFixed(1);$('#kmer').value=s.kmer||3}}
}

async function studioCommand(go,v,el){
 const rerun=()=>{studio.key='';studio.tab='abundance';refreshPage(true)}
 switch(go){
  case 'jumpForm':jumpForm(v);break
  case 'retryRound':rerun();break
  case 'abortWork':if(studio.comparing)cancelComparison();else stopComputation();break
  case 'simModules':studio.simulation=studio.simulation==='parts'?'small':'parts';studio.tab='modules';studio.key='';studio.overrides=null;refreshPage(true);break
  case 'simType':studio.simulation=studio.simulation==='peptide'?'small':'peptide';studio.overrides=null;rerun();break
  case 'roundTab':studio.tab=v;studio.logoOffset=0;studio.logoGroup='';refreshPage(true);break
  case 'clusterPlot':studio.clusterPlot=studio.clusterPlot==='bars'?'bubble':'bars';refreshPage();break
  case 'rankPlot':studio.plotKind=studio.plotKind==='rank'?'curve':'rank';refreshPage();break
  case 'tablePage':{const [key,n]=v.split('|');studio.tablePage[key]=+n;refreshPage();break}
  case 'molSearch':studio.filter=value('molFilter');studio.tablePage.mols=0;refreshPage();break
  case 'topOnly':studio.topOnly=!studio.topOnly;studio.filter='';studio.tablePage.mols=0;refreshPage();break
  case 'molecule':moleculeDetail(+v);break
  case 'molSVG':bridge('save',chemicalSVG(studio.result.rows[+v].id,600,400),{format:'svg'});break
  case 'logoGroup':studio.tab='logo';studio.logoGroup=v;studio.logoLength='';studio.logoOffset=0;studio.tablePage.position=0;refreshPage(true);break
  case 'logoShift':studio.logoOffset=Number(v);refreshPage();break
  case 'chooseCluster':
   studio.tab='clusters';studio.cluster=v;studio.tablePage.members=0
   studio.tablePage.groups=Math.floor((Number(v.slice(1))-1)/9)
   refreshPage();$('#members')?.scrollIntoView({block:'start'});break
  case 'style':stylePanel();break
  case 'scheme':swatches[v].forEach((c,i)=>$('#color'+i).value=c);break
  case 'eyedrop':await sampleColor();break
  case 'resetStyle':applyStyle(true);break
  case 'applyStyle':applyStyle();break
  case 'theme':switchInterface('theme',v);break
  case 'toggleTheme':switchInterface('theme');break
  case 'figSave':exportFigure(el);break
  case 'figExpand':enlargeFigure(el);break
  case 'adjustRound':adjustRound();break
  case 'applyRound':{
   const cluster=value('clusterMethod')||'exact'
   studio.overrides={top:numberField('adjustTop'),weight:value('adjustWeight'),cluster,
     distance:cluster==='exact'?0:cluster==='kmer'?Math.round((1-numberField('similar',false))*10):numberField('distance'),
     kmer:cluster==='kmer'?numberField('kmer'):3}
   closeOverlay();rerun();break
  }
  case 'compareCurrent':await compareCurrent();break
  case 'demoCompare':await demoComparison(v);break
  case 'restoreComparison':restoreComparison();break
  case 'editSeries':studio.compare=null;refreshPage(true);break
  case 'compareNow':await compareNow();break
  case 'seriesSources':seriesSources();break
  case 'seriesMetric':studio.seriesMetric=v;refreshPage();break
  case 'seriesChart':studio.compareMode=v;studio.comparePage=0;refreshPage();break
  case 'plotTurn':studio.comparePage=Math.max(0,studio.comparePage+Number(v));refreshPage();break
  case 'addSource':case 'unpick':case 'moveUp':case 'moveDown':case 'sampleScope':{
   keepComparisonForm()
   const orders=studio.orders
   if(go==='addSource'){
    const a=availableRounds().find(a=>a.id===value('addSource'))
    if(a){
     restoreComparison(false)
     studio.orders=studio.orders.filter(o=>!o.demo)
     if(!studio.orders.some(o=>o.id===a.id))studio.orders.push(a)
    }
   }else if(go==='unpick')orders.splice(+v,1)
   else if(go==='sampleScope'){
    const r=orders[+v],p=await getSource(r.id)
    if(page!=='series'||studio.comparing||studio.orders!==orders||!orders.includes(r))return
    keepComparisonForm()
    r.scopes=scopeChoices(p)
   }else{
    const at=+v+(go==='moveUp'?-1:1)
    if(at>=0&&at<orders.length)orders.splice(at,0,...orders.splice(+v,1))
   }
   refreshPage();break
  }
  case 'guideHelp':case 'guideAction':case 'manualTopic':case 'manualZoom':case 'manualBack':case 'guideSearch':case 'guideClear':case 'guideStep':case 'paperDOI':return guideCommand(go,v,el)
  default:await mappingCommand(go,v)
 }
}
document.addEventListener('change',e=>{
 const id=e.target.id
 if(['logoLen','logoWeight','logoBits'].includes(id)){
  studio.logoLength=value('logoLen');studio.logoBits=value('logoBits')==='bits';studio.logoWeight=value('logoWeight')
  studio.logoOffset=0;studio.tablePage.position=0;refreshPage()
 }
 if(['pairLeft','pairRight'].includes(id)){
  const old=studio.cycles||[1,2],k=id==='pairLeft'?0:1
  const cycles=[+value('pairLeft'),+value('pairRight')]
  if(cycles[0]===cycles[1])cycles[1-k]=old[k]
  studio.cycles=cycles;studio.tablePage.pairs=0;refreshPage()
 }
 if(id==='trackMode')updateTrack()
 if(e.target.closest('.compareForm'))keepComparisonForm()
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('#overlay').hasChildNodes()){e.preventDefault();e.stopImmediatePropagation();leaveOverlay()}
},true)
function viewSettings(){
 const name=theme==='system'?t('跟随系统','System'):theme==='dark'?t('深色','Dark'):t('浅色','Light')
 return `<div class="between"><b>${t('外观','Appearance')}</b><div class="choice">${[['light',t('浅色','Light')],['dark',t('深色','Dark')],['system',t('跟随系统','System')]].map(([k,l])=>btn('theme','',l,theme===k?'on':'',k)).join('')}</div></div>`
}
function visibleScope(){
 if(page==='batch')return ''
 if(page==='series'||page==='round'&&!isNewRound(P))return ''
 const items=P.entries.flatMap((e,i)=>page==='round'&&!e.tally?[]:[[i,fileLabel(e,i)]])
 const selected=items.some(([i])=>i===focus)?focus:-1
 return `<select id="scope" style="max-width:190px" aria-label="${t('样本','Sample')}">${options([[-1,t('全部数据','All data')],...items],selected)}</select>`
}
function showReportTitle(){
 if(page==='batch')return CountSpace.title()
 if(page==='series')return studio.compare?.demo?t('轮间比较示例','Comparison demo'):t('轮间比较','Compare rounds')
 if(page==='round'&&P.demo&&!isNewRound(P))return t('单轮分析示例','Single-round demo')
 if(P.demo&&P.id==='demo')return t('多肽文库示例','Peptide library demo')
 return getTitle(P)
}
