'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
let lang="en",P=null,recents=[],page='overview',focus=-1,serial=0,model='',hasKey=false,localAI=false,modal='',working=false,pendingFiles=[],metric='reads',query='',aiText='',answer='',analyzingAI=false,alertTimer,chatRequest=''
const appCopyright='© 2026 GELAnalysis'
const t=(c,e)=>lang==='zh'?c:e
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const bridge=(cmd,text='',props={})=>window.webkit.messageHandlers.desktop.postMessage({cmd,text:String(text),...props})
const getTitle=p=>p.demo?p.id==='counts'?t('小分子计数示例','Molecule counts demo'):t('多肽文库测序','Peptide library sequencing'):p.name
const current=()=>focus===-1?P.entries:[P.entries[focus]]
// Whole-project records cannot be attributed to one selected series. Keep the
// entry's own file and barcode, but never copy the project-wide assignment list.
function scopedProject(){
 if(focus===-1)return P
 const e=P.entries[focus]
 if(!e)throw Error(t('请重新选择样本。','Select the sample again.'))
 return {id:P.id,name:P.name,created:P.created,version:P.version,demo:P.demo,
  entries:[e],notices:e.warning?[e.warning]:[],flows:[],metadata:[],plan:{...P.plan,barcodes:''}}
}
let scopeRevision=0
function changeFocus(n,force=false){
 if(!Number.isInteger(n)||n< -1||n>=P.entries.length||!force&&focus===n)return
 if(analyzingAI)bridge('cancelSummary')
 if(studio.job&&!studio.comparing){
  studio.roundTicket=(studio.roundTicket||0)+1
  studio.key=''
  stopComputation()
 }
 focus=n;scopeRevision++
 answer='';aiText='';chatRequest=''
}
const fileLabel=(e,i)=>`${label(e)} · ${i+1}`
const when=date=>new Date(date*1000).toLocaleDateString(t('zh-CN','en-GB'),{year:'numeric',month:'short',day:'numeric'})
function btn(go,ic,title,cls='btn',val=''){return `<button data-go="${go}" data-val="${esc(val)}" class="${cls}">${ic?icon(ic,cls.includes('compact')?14:16):''}${title}</button>`}
function ib(go,ic,title='',v=''){return `<button class="iconbtn" aria-label="${esc(title)}" title="${esc(title)}" data-go="${go}" data-val="${esc(v)}">${icon(ic,16)}</button>`}
function badge(text,cls=''){return `<span class="badge ${cls}">${esc(text)}</span>`}
function note(text,warn=false){return `<div class="noteBox noticeLine ${warn?'warn':''}">${icon(warn?'warn':'info',16)}<div>${text}</div></div>`}
function options(choices,selected){return choices.map(a=>{const [v,k]=Array.isArray(a)?a:[a,a];return `<option value="${esc(v)}" ${selected==v?'selected':''}>${esc(k)}</option>`}).join('')}
function toast(text,err=false){clearTimeout(alertTimer);let n=$('#notify');n.className=err?'err':'';n.textContent=text;alertTimer=setTimeout(()=>n.textContent='',err?12000:3000)}
function dialog(title,body,foot='',size=''){
 openingLayer('#modal')
 $('#modal').innerHTML=`<div class="shade"><section class="dialog ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialogheader"><h2>${title}</h2>${ib('close','close',t('关闭','Close'))}</div><div class="dialogbody">${body}</div>${foot?`<div class="dialogfooter">${foot}</div>`:''}</section></div>`
 describeControls($('#modal'));syncLayers('#modal')
}
function closeDialog(){modal='';$('#modal').innerHTML='';syncLayers('#modal');$('#tooltip').style.display='none'}
function links(){return [
 ['overview','home',t('项目概览','Overview')],['round','list',t('单轮分析','Single round')],['series','swap',t('轮间比较','Compare rounds')],['qc','pulse',t('质量控制','Quality control')],['library','stack',t('文库分布','Libraries')],['compare','bars',t('样本比较','Compare samples')],['report','file',t('分析助手','Assistant')],['batch','matrix',t('多样本分析','Count matrices')]]}
// One pair of controls for the workspace and its modal tutorial. All actions
// point to the destination language or appearance, never the current one.
function appearanceControls(tour=false){
 const dark=document.documentElement.dataset.mode==='dark'
 const label=t('切换为英文','Switch to Chinese'),mode=dark?t('切换为浅色','Switch to light mode'):t('切换为深色','Switch to dark mode')
 const hook=(key)=>tour?'data-tour="'+key+'"':'data-go="'+(key==='theme'?'toggleTheme':key)+'"'
 return `<div class="quick-appearance" role="group" aria-label="${t('语言与外观','Language and appearance')}">
  <button type="button" class="quick-language" ${hook('lang')} title="${label}" aria-label="${label}">${icon('globe',15)}<span lang="${t('en','zh-Hans')}">${t('EN','中文')}</span></button>
  <button type="button" class="quick-theme" ${hook('theme')} title="${mode}" aria-label="${mode}">${icon(dark?'sun':'moon',16)}</button>
 </div>`
}
function shell(){
 if(!P)return
 document.documentElement.lang=t('zh-Hans','en')
 $('#root').innerHTML=`<aside class="side"><div class="brand"><img src="brand.png" alt="">GELAnalysis</div>
 ${btn('new','plus',t('新建分析','New analysis')+'<kbd>⌘N</kbd>','btn primary new')}
 <div class="workspace" role="navigation" aria-label="${t('工作区','Workspace')}">
 ${links().map(([id,ic,l])=>btn('page',ic,l,'link '+(page===id?'on':''),id)).join('')}
 </div><div class="navlabel between">${t('项目','PROJECTS')}${btn('history','',t('全部','View all'),'textbtn small')}</div>
 <div class="history">${recentLinks()}</div>
 <div class="sidefoot">${btn('page','book',t('操作手册','Manual'),'link '+(page==='manual'?'on':''),'manual')}
 ${btn('settings','gear',t('偏好设置','Settings'),'link')}
 <small class="app-copyright">${esc(appCopyright)}</small></div></aside>
 <div class="main"><header class="topbar"><div class="breadcrumb">${icon('folder',17)}${page==='manual'?t('帮助','Help'):page==='batch'?t('本机','Local'):t('项目','Project')}${icon('right',14)}<strong class="ell">${esc(page==='manual'?t('操作手册','Manual'):showReportTitle())}</strong></div>
 <div class="actions">${P.demo||page==='manual'||page==='series'||page==='batch'?'':ib('rename','edit',t('重命名','Rename'))}${page==='manual'?btn('onboarding','play',t('新手引导','Guided tour'),'btn compact')+btn('manualPDF','file',t('PDF 手册','Manual PDF'),'btn compact')+btn('examples','folder',t('示例文件','Example files'),'btn compact'):`${ib('contextHelp','help',t('当前页帮助 (F1)','Page help (F1)'))}${visibleScope()}${btn('export','up',t('导出','Export')+icon('more',13))}`}${appearanceControls()}</div></header>
 <div class="scroll"><main class="page" id="page"></main></div></div>`
 describeControls($('.side'))
 render()
 queueMicrotask(syncWindowState)
}
function heading(title,tools=''){
 return `<div class="between heading"><h1>${title}</h1>${tools}</div>`
}
function overviewHeader(){
 return `<div class="hero flex"><h1>${t('项目概览','Project overview')}</h1></div>`
}
function pairText(e){
 return ({'已核对':t('已核对','Verified'),'单端导入':t('单端导入','Single file'),'标识或顺序不符':t('标识或顺序不符','IDs out of sync'),'样本信息不符':t('样本信息不符','Metadata mismatch'),'配对不明确':t('配对不明确','Ambiguous pair')})[e.pair]||'—'
}
function localText(v){
 if(P.demo&&v==='模拟数据，仅演示文件质检')return t('模拟数据','Demo data')
 if(lang=='zh')return v
 return ({'多肽':'Peptide','小分子':'Small molecule','批次 A':'Batch A','批次 B':'Batch B','批次 1':'Batch 1','批次 2':'Batch 2','模拟数据，仅演示文件质检':'Simulated data for quality checks only'})[v]||v
}
function status(e){
 if(e.warning)return badge(t('检查配对','Check pair'),'note')
 if(e.kind==='Counts')return badge(t('计数表','Counts'),'soft')
 if(e.kind!=='FASTQ')return badge('FASTA','soft')
 if(e.section)return badge(t('区间','Region'))
 return e.pair==='已核对'?badge(t('双端已核对','Paired'),'ok'):badge(t('已读取','Read'),'ok')
}
function table(head,rows){return `<div class="overflow"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`}
function sampleTable(entries,mode='reads',limit=Infinity,report=false){
 let title=mode==='library'?t('文库与分组','Libraries and groups'):mode==='counts'?t('计数表','Count tables'):t('读段明细','Read details')
 let head=[t('样本','Sample'),...(mode==='library'?[t('技术','Technology'),t('分子','Molecule'),t('分组','Group'),t('轮次','Round'),t('重复','Replicate'),'Barcode']:mode==='counts'?[t('总计数','Count'),t('行数','Rows'),t('非零行数','Nonzero'),t('非零占比','Nonzero %'),t('分组','Group')]:[t('读段数','Reads'),t('平均读长','Mean bp'),'Q30','GC',t('状态','Status')])]
 let rows=entries.slice(0,limit).map(e=>{
   const k=P.entries.indexOf(e)
   let cells=mode==='library'?[e.tech,e.molecule,e.group,e.round,e.replicate,e.barcode].map(x=>esc(localText(x)||'—')):mode==='counts'?[num(e.reads),num(e.rows),num(e.positive),pct(e.positive,e.rows),esc(localText(e.group)||'—')]:[num(e.reads),fmt(e.bases/e.reads,1)+' bp',e.kind=='FASTQ'?`<i class="meter"><span style="width:${pct(e.q30,e.bases)}"></span></i>${pct(e.q30,e.bases)}`:'—',pct(e.composition[1]+e.composition[2],e.bases),status(e)]
   return `<tr ${report?'':`data-go="detail" data-val="${k}" tabindex="0"`}><td><span class="cellname" title="${esc(e.file)}"><i class="indicator" style="background:${palette[e.mate==='R1'?0:e.mate==='R2'?1:k%6]}"></i>${esc(label(e))}</span></td>${cells.map(x=>`<td>${x}</td>`).join('')}${report?'':`<td style="color:#94a1b8">${icon('right',14)}</td>`}</tr>`
 })
 if(!report)head.push('')
 return `<div class="card tablecard"><div class="cardhead"><h2>${title}</h2>${!report&&entries.length>limit?btn('page','',t('查看全部','View all')+icon('right',14),'textbtn',mode=='counts'?'library':'qc'):''}</div>${rows.length?table(head,rows):`<div class="empty">${t('没有匹配的样本','No matching samples')}</div>`}</div>`
}
function flowCard(report=false){
 if(focus!==-1||!P.flows.length)return ''
 let a=P.flows,r=total(a,'records'),u=total(a,'unknown'),m=total(a,'missing'),b=total(a,'ambiguous'),q=total(a,'filtered'),ok=r-u-m-b-q
 return `<div class="card stack"><div class="between"><h2>${t('预处理记录','Preprocessing')}</h2>${P.output?btn('output','folder',t('打开输出目录','Show outputs'),'btn compact'):''}</div>
 <div style="display:flex;overflow:hidden;border-radius:6px;height:12px">${[ok,u,m,b,q].map((v,i)=>`<div style="width:${v*100/r}%;background:${palette[[1,0,3,2,6][i]]}"></div>`).join('')}</div>
 <div class="between wrap small">${[t('已保留','Retained'),t('Barcode 未匹配','Unassigned'),t('区间未命中','Missing region'),t('多重边界','Ambiguous'),t('质控剔除','QC filtered')].map((k,i)=>`<span class="flex gap6"><i class="dot" style="background:${palette[[1,0,3,2,6][i]]}"></i>${k} <b>${num([ok,u,m,b,q][i])}</b></span>`).join('')}</div>
 ${report?`<small>${t('输入','Input')} ${num(r)} · ${t('双端按对、单端按条统计。下方质量图仅包含保留的读段。','Pairs count once. Charts use retained reads only.')}${P.plan.source?' · '+esc(P.plan.source):''}</small>`:''}</div>`
}
function summaryLines(s){
 let lines=[]
 if(s.seq.length)lines.push(t(`共读取 ${num(s.reads)} 条核酸读段，平均长度 ${fmt(s.mean,1)} bp，GC 含量为 ${pct(s.gc,s.bases)}。`,`${num(s.reads)} nucleotide reads have a mean length of ${fmt(s.mean,1)} bp and a GC fraction of ${pct(s.gc,s.bases)}.`))
 if(s.qb)lines.push(t(`具备质量值的 ${num(s.qb)} 个碱基中，${pct(s.q30,s.qb)} 达到 Q30，${pct(s.q20,s.qb)} 达到 Q20。`,`Of ${num(s.qb)} quality-scored bases, ${pct(s.q30,s.qb)} meet Q30 and ${pct(s.q20,s.qb)} meet Q20.`))
 if(s.fast.length>1){
  const vals=s.fast.map(e=>e.q30/e.bases)
  lines.push(t(`各文件或分组的 Q30 占比相差 ${fmt(100*(Math.max(...vals)-Math.min(...vals)))} 个百分点。`,`Q30 rates vary by ${fmt(100*(Math.max(...vals)-Math.min(...vals)))} percentage points between read series.`))
 }
 if(s.tables.length)lines.push(t(`计数表另有 ${num(s.rows)} 条记录，合计 ${num(s.counts)}，非零占比为 ${pct(s.positive,s.rows)}。同一分子可能出现多行。`,`Count tables contain ${num(s.rows)} observations totaling ${num(s.counts)}. ${pct(s.positive,s.rows)} are nonzero. A molecule may appear in multiple rows.`))
 if(s.seq.length!==s.fast.length)lines.push(t('FASTA 不含质量值，未参与 Q20 和 Q30 计算。','FASTA has no quality scores and is excluded from Q20 and Q30.'))
 return lines
}
function warnings(){const {notices}=scopedProject();return notices.length?note(notices.map(x=>esc(localError(x))).join('<br>'),true):''}
function footer(s){
 return `<div class="footer">${icon('info',14)}${[s.qb?'Phred+33':'',s.fast.some(e=>e.mate)?t('R1、R2 分别统计','R1 and R2 counted separately'):'',s.seq.some(e=>e.longest>4096)?t('逐位点展示前 4,096 bp，长读段合并至末档','First 4,096 positions shown. Longer lengths are grouped'):'',t('当前数据仅用于描述性统计，不代表分子活性。','Descriptive results do not establish molecular activity.')].filter(Boolean).join('  ·  ')}</div>`
}
function overview(a,s,report=false){
 return `${overviewHeader()}${warnings()}${flowCard(report)}${kpis(s)}
 ${s.seq.length?`<div class="charts">${qualityPlot(s)}${donutPlot(s)}</div>${sampleTable(s.seq,'reads',report?Infinity:6,report)}`:''}
 ${s.tables.length?countPlots(s)+sampleTable(s.tables,'counts',report?Infinity:6,report):''}
 ${report?`<div class="card report stack"><h2>${t('分析摘要','Summary')}</h2>${summaryLines(s).map(x=>`<p>${x}</p>`).join('')}</div>`+sampleTable(a,'library',Infinity,true)+complexity(s,true):''}
 ${report?footer(s):''}`
}
function qc(s){
 return heading(t('质量控制','Quality control'))+warnings()+flowCard()+(s.seq.length?kpis(s)+`<div class="charts">${qualityPlot(s)}${donutPlot(s)}</div>`+(s.qb?`<div class="twin">${lengthPlot(s)}${phredPlot(s)}</div>`:'')+sampleTable(s.seq):note(t('无读段质量数据','No read quality data')))
}
function complexity(s,report=false){
 if(!s.seq.length)return ''
 const rows=s.seq.map(e=>`<tr ${report?'':'data-go="detail" data-val="'+P.entries.indexOf(e)+'"'}><td><span class="cellname">${esc(label(e))}</span></td><td>${num(e.uniqueSample)}</td><td>${num(e.uniqueCount)}</td><td>${num(e.singletons)}</td><td>${pct(e.uniqueSample-e.uniqueCount,e.uniqueSample)}</td></tr>`)
 return `<section class="card stack"><h2>${t('读段复杂度','Read complexity')}</h2>${table([t('样本','Sample'),t('检查读段','Checked'),t('不同序列','Distinct'),t('仅出现一次','Singletons'),t('重复占比','Duplicate fraction')],rows)}${report?`<small>${t('按文件和读端分别统计前 20,000 条保留读段的序列哈希。每个序列首次出现后，再次出现记为重复。未作 UMI 校正，不能推断真实分子数。','Uses sequence hashes from the first 20,000 retained reads per series. Occurrences beyond the first count as duplicates. No UMI correction. These counts do not represent distinct molecules.')}</small>`:''}</section>`
}
function libraries(s,a){
 const groupBy=(key)=>Array.from(new Set(a.map(e=>e[key]||'—'))).map((v,i)=>[localText(v),new Set(a.filter(e=>(e[key]||'—')===v).map(e=>e.sample)).size,palette[i%6]])
 return heading(t('文库分布','Libraries'))+warnings()+(s.tables.length?countPlots(s)+sampleTable(s.tables,'counts'):'')+(s.seq.length?`<div class="twin">${lengthPlot(s)}${bars(t('各分组样本数','Samples per group'),groupBy('group'),aqua)}</div>`:'')+complexity(s)+sampleTable(a,'library')
}
function compare(s){
 const choices=[...(s.seq.length?[['reads',t('读段数','Reads')],['length',t('平均读长','Mean length')],['gc','GC %']]:[]),...(s.qb?[['q30','Q30 %'],['q20','Q20 %']]:[]),...(s.tables.length?[['counts',t('计数总和','Total count')],['nonzero',t('非零占比','Nonzero %')]]:[])]
 if(!choices.some(c=>c[0]===metric))metric=choices[0][0]
 const data=(['counts','nonzero'].includes(metric)?s.tables:metric.startsWith('q')?s.fast:s.seq).map(e=>[e,({reads:e.reads,length:e.bases/e.reads,gc:100*(e.composition[1]+e.composition[2])/e.bases,q30:100*e.q30/e.bases,q20:100*e.q20/e.bases,counts:e.reads,nonzero:e.positive/e.rows})[metric]])
 const top=['gc','q30','q20','nonzero'].includes(metric)?100:Math.max(1,...data.map(d=>d[1]))
 return heading(t('样本比较','Compare samples'),`<select id="metric" aria-label="${t('比较指标','Metric')}">${options(choices,metric)}</select>`)+`<div class="card stack">${data.map(([e,v],i)=>`<button class="between" style="gap:16px;width:100%" data-go="detail" data-val="${P.entries.indexOf(e)}"><span style="width:27%;text-align:left" class="ell">${esc(label(e))}</span><div class="track grow" style="height:16px"><div style="width:${100*v/top}%;background:${palette[i%6]}"></div></div><b style="min-width:90px;text-align:right">${num(v)}${metric=='length'?' bp':['gc','q30','q20','nonzero'].includes(metric)?'%':''}</b>${icon('right',14)}</button>`).join('')}</div>`
}
function assistant(s){
 const questions=[t('质量值怎么样？','What are the quality scores?'),t('双端配对情况','Check paired reads'),t('有哪些提醒？','Any warnings?'),t('查看样本分组','Which groups are present?')]
 return heading(t('分析助手','Analysis assistant'))+
 `${kpis(s)}${warnings()}
 <div class="card stack"><h2>${t('查询当前项目','Ask about this project')}</h2><div class="flex wrap">${questions.map(q=>btn('question','',q,'question',q)).join('')}</div>
 <div class="flex"><input id="question" maxlength="240" aria-label="${t('问题','Question')}">${btn('ask','send',t('询问','Ask'),'btn primary')}</div>
 ${answer?`<div class="noteBox chat">${esc(answer)}</div>`:''}</div>
 <div class="card stack"><div class="between"><h2>${t('在线解读','Online summary')}</h2>${analyzingAI?btn('cancelSummary','close',t('取消解读','Cancel summary'),'btn'):btn(hasKey?'ai':'settings','cloud',hasKey?t('发送汇总数据…','Review and send…'):t('配置 API Key','Set up API key'),'btn')}</div>${aiText?`<div class="chat">${esc(aiText)}</div>`:''}</div>${searchBox()}`
}
function searchBox(){return `<div class="card stack"><h2 class="flex">${icon('globe')}${t('文献检索','Literature search')}</h2><div class="flex"><input id="research" maxlength="250" aria-label="${t('公开检索词','Public keywords')}" >${btn('search','search','PubMed ↗','btn')}</div></div>`}
function render(){
 if(P&&['series','batch'].includes(page)&&$('.breadcrumb strong'))$('.breadcrumb strong').textContent=showReportTitle()
 if(!P)return
 let a=page==='batch'?null:current(),s=a?stats(a):null
 $('#page').innerHTML=({batch:()=>CountSpace.display(),overview:()=>overview(a,s),round:()=>roundPage(),series:()=>seriesPage(),qc:()=>qc(s),library:()=>libraries(s,a),compare:()=>compare(s),report:()=>assistant(s),manual:()=>guidePage()})[page]()
 const exportButton=$('.topbar [data-go=export]')
 if(exportButton){
  exportButton.disabled=reportScope()==='none'
  exportButton.title=exportButton.disabled?t('暂无结果可导出','No results to export'):''
 }
 describeControls($('#page'))
}
