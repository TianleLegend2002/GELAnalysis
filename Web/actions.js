'use strict';
function localError(s){
 if(s.includes(' / Empty barcode groups:'))return (lang==='zh'?'未保留读段的条码组 · ':'Empty barcode groups · ')+s.split(' / Empty barcode groups: ')[1]
 if(lang==='zh')return s.replace(/。 \/ [A-Z].*$/,'。')
 if(s.includes(' / ') && /[一-龥]/.test(s.split(' / ')[0]))return s.split(' / ').slice(1).join(' / ')
 if(!/[一-龥]/.test(s))return s
 const list=[
 [/顺序|标识|双端|配对/,'Paired identifiers, sample labels or record counts differ. Verify both reads.'],
 [/无命中/,'No matching records. Check your barcode list, read choice and region.'],
 [/未匹配样本表/,'No matching row in the sample sheet.'],
 [/未对应/,'Some sample sheet rows could not be matched.'],
 [/未使用/,'Unrecognized sheet columns were ignored.'],
 [/gzip|压缩/,'Invalid or incomplete gzip stream.'],
 [/质量值|等长/,'Check Phred+33 scores and sequence / quality lengths.'],
 [/文件名|样本信息|有同名/,'Duplicate file names or ambiguous sample mapping.'],
 [/重复的列/,'Duplicate column labels.'],
 [/行的计数|计数总和/,'Counts must be non-negative integers in range.'],
 [/Excel|工作表/,'Unsupported workbook. Use an unencrypted first sheet or UTF-8 CSV.'],
 [/表格|样本表|列|CSV|缺少样本|计数表/,'Invalid table or metadata without corresponding reads. See Manual for accepted columns.'],
 [/字符|碱基/,'Invalid nucleotide characters in reads.'],
 [/无法读取/,'Cannot read the file. Check permissions and local availability.'],
 [/超过/,'Input exceeds the supported size. Import a smaller batch.'],
 [/读取|FASTQ|记录|结束|标题|序列|读段/,'Malformed or incomplete sequence record. Check four-line FASTQ or nucleotide FASTA.']]
 let file=s.includes(' · ')?s.split(' · ')[0]+' · ':'',nums=s.match(/(?:记录|第) (\d+)/)
 return file+(nums?'Record / line '+nums[1]+'. ':'')+(list.find(([r])=>r.test(s))?.[1]||'Check the file format and input settings. See Manual.')
}
function details(i){
 const e=P.entries[i],s=stats([e]);modal='detail'
 let list=[[t('文件','File'),e.file],[t('数据类型','Type'),e.kind],[t('样本','Sample'),e.sample],[t('文库','Platform'),e.tech],[t('分子','Molecule'),localText(e.molecule)],[t('组别','Group'),localText(e.group)],[t('轮次 / 重复','Round / replicate'),[e.round||'—',e.replicate||'—'].join(' / ')],['Barcode',e.barcode],[t('输出编号','Output ID'),e.splitID],[t('备注','Note'),localText(e.note)]]
 if(e.kind!=='Counts')list.push([t('长度范围','Length range'),e.shortest+' – '+e.longest+' bp'],[t('双端核对','Pair check'),pairText(e)],[t('统计口径','Scope'),e.section?t('截取区间','Trimmed region'):t('整条读段','Full read')])
 if(e.uniqueSample)list.push([t('不同序列 / 检查读段','Distinct / checked'),num(e.uniqueCount)+' / '+num(e.uniqueSample)])
 if(s.qb)list.push(['Q20 / Q30',pct(e.q20,e.bases)+' / '+pct(e.q30,e.bases)])
 dialog(esc(label(e)),`<div class="stack"><div class="details">${list.filter(([k,v])=>v).map(([k,v])=>`<div>${esc(k)}</div><b>${esc(v)}</b>`).join('')}</div>${s.qb?qualityPlot(s):s.tables.length?'':lengthPlot(s)}</div>`,btn('focus','filter',t('仅查看此数据','View this series'),'btn primary',i))
}
function settings(){
 modal='settings'
 dialog(t('偏好设置','Settings'),`<div class="stack"><div class="between"><b>Language · 语言</b><div class="choice">${btn('language','','简体中文',lang==='zh'?'on':'','zh') }${btn('language','','English',lang==='en'?'on':'','en')}</div></div>
 ${viewSettings()}
 <div class="section stack"><div class="between"><h3>OpenAI API</h3>${badge(hasKey?t('本次已设置','Set for session'):t('未设置','Not set'),hasKey?'ok':'soft')}</div>
 <div class="between"><code>${esc(model)}</code>${btn('key','key',t('管理 API Key…','Manage API key…'),'btn')}</div></div>
 <div class="section stack"><h3>${t('导入行为','Import behavior')}</h3><label class="checkbox"><input type="checkbox" id="quick" ${quick?'checked':''}>${t('拖入后自动分析整条读段','Auto-analyze whole reads on drop')}</label></div>
 </div>`,'','narrow')
}
const toCSV=(entries,sep=',')=>{
 const quote=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 let head=['file','sample','kind','read','group','round','replicate','technology','molecule','barcode','output_id','region','reads','bases','mean_bp','q20_pct','q30_pct','gc_pct','count','rows','nonzero','notes','checked_reads','distinct_in_checked','singletons_in_checked']
 const lines=entries.map(e=>[e.file,e.sample,e.kind,e.mate,e.group,e.round,e.replicate,e.tech,e.molecule,e.barcode,e.splitID,e.section?'trimmed':'whole',e.kind==='Counts'?'':e.reads,e.bases||'',e.bases?fmt(e.bases/e.reads,4):'',e.kind==='FASTQ'?fmt(e.q20/e.bases*100,4):'',e.kind==='FASTQ'?fmt(e.q30/e.bases*100,4):'',e.bases?fmt((e.composition[1]+e.composition[2])/e.bases*100,4):'',e.kind==='Counts'?e.reads:'',e.rows||'',e.rows?e.positive:'',e.note,e.uniqueSample||'',e.uniqueCount||'',e.uniqueSample?e.singletons:''])
 return '\uFEFF'+[head,...lines].map(a=>a.map(quote).join(sep)).join('\r\n')
}
function reportHTML(){
 const box=document.createElement('div')
 box.className='stack printbody'
 box.innerHTML=`<div class="between"><h2>GELAnalysis &nbsp; / &nbsp; ${esc(getTitle(P))}</h2><small>Beta 1.0 · ${when(P.created)}</small></div>${focus>=0?note(esc(label(P.entries[focus]))):''}${overview(current(),stats(current()),true)}`
 box.querySelectorAll('button').forEach(b=>b.remove())
 const summary=box.querySelector('.report'),detail=box.querySelector('.tablecard')
 if(summary&&detail)detail.before(summary)
 box.querySelectorAll('table').forEach(tbl=>{
   let parent=tbl.closest('.card')
   if(!parent.classList.contains('tablecard')) parent.classList.add('complexity')
   if(tbl.rows.length<=14)parent.classList.add('keep')
 })
 return box.outerHTML
}
function chartSVG(el){
 const raw=chartSource(el.closest('.chart-card'))
 if(raw)bridge('save',raw,{format:'svg'})
}
function chartSource(section){
 const plot=section.querySelector('svg.chartsvg')
 if(!plot)return
 let w=650,h=315,title=section.querySelector('h2').textContent,legend=section.querySelector('.legend')?.innerText||''
 let content=`<rect width="650" height="315" fill="#fff"/>${textEl(20,28,title,'start','font-size="17" font-weight="600" fill="#1e2a47"')}${textEl(610,28,legend,'end')}`
 const clone=plot.cloneNode(true);clone.setAttribute('x',10);clone.setAttribute('y',42);clone.setAttribute('width',section.querySelector('.donut')?365:625);clone.setAttribute('height',252)
 clone.querySelectorAll('[data-tip]').forEach(el=>el.removeAttribute('data-tip'))
 content+=clone.outerHTML
 section.querySelectorAll('.donut-list .between').forEach((x,i)=>content+=textEl(415,100+i*33,x.textContent.trim().replace(/([^\d])(\d)/,'$1   $2'),'start',`font-size="15" fill="${palette[i]}"`))
 return svg(w,h,content,title).replace('class="chartsvg"','width="650" height="315"')
}
function refreshAssistant(){
 const active=document.activeElement
 const saved=['question','research'].map(id=>{const input=document.getElementById(id)
  return input&&{id,text:input.value,start:input.selectionStart,end:input.selectionEnd,focussed:active===input}})
 const y=$('.scroll')?.scrollTop||0
 render()
 for(const item of saved){
  if(!item)continue
  const input=document.getElementById(item.id)
  if(!input)continue
  input.value=item.text
  if(item.focussed){focusControl(input);input.setSelectionRange(item.start,item.end)}
 }
 if($('.scroll'))$('.scroll').scrollTop=y
}
function respond(q,intent=''){
 if(!q.trim())return
 const {notices,flows}=scopedProject()
 let s=stats(current()),all=summaryLines(s).join(' '),a=current()
 const tests={complexity:/重复率|复杂度|重复占比|duplicate|complexity/i,bases:/gc|碱基|base/i,pairs:/双端|配对|pair|r[12]/i,quality:/q20|q30|质量|质控|quality/i,length:/读长|长度|length/i,count:/计数|count|非零/i,issues:/提醒|错误|注意|问题|异常|warning|issue|error/i,metadata:/分组|文库|组别|group|library|sample/i,summary:/摘要|概览|汇总|summary|overview/i,split:/barcode|条码|拆分|匹配/i}
 const k=intent||Object.keys(tests).find(key=>tests[key].test(q))
 const no=t('当前选择中没有这项数据。','This metric is unavailable for the current selection.')
 const answers={
  summary:all,
  complexity:s.seq.length?s.seq.slice(0,30).map(e=>label(e)+' · '+t('重复占比 ','Duplicates ')+pct(e.uniqueSample-e.uniqueCount,e.uniqueSample)+' ('+num(e.uniqueSample)+' '+t('条','reads')+')').join(String.fromCharCode(10)):no,
  bases:s.bases?['A','C','G','T/U',t('其他','Other')].map((l,i)=>l+' '+pct(s.comp[i],s.bases)).join(' · ')+'  ·  GC '+pct(s.gc,s.bases):no,
  quality:s.qb?'Q20 '+pct(s.q20,s.qb)+'  ·  Q30 '+pct(s.q30,s.qb):no,
  pairs:s.fast.length?s.fast.slice(0,30).map(e=>label(e)+'   '+pairText(e)).join('\n'):no,
  length:s.bases?t('平均读长 ','Mean length ')+fmt(s.mean)+' bp  ·  '+Math.min(...s.seq.map(e=>e.shortest))+'–'+Math.max(...s.seq.map(e=>e.longest))+' bp':no,
  count:s.rows?t('总计数 ','Total count ')+num(s.counts)+' · '+t('非零比例 ','Nonzero ')+pct(s.positive,s.rows):no,
  issues:notices.length?notices.map(localError).join('\n'):t('无文件或分组警告','No file or grouping warnings'),
  metadata:[...new Set(a.map(e=>[e.sample,localText(e.group),e.tech,localText(e.molecule)].filter(Boolean).join(' · ')))].slice(0,30).join('\n'),
  split:focus>=0&&P.flows.length?t('请切换到「全部数据」查看项目处理记录。','Select All data for project processing totals.'):flows.length?flows.map(f=>f.file+' · '+t('未分配 ','Unassigned ')+num(f.unknown)+' / '+num(f.records)).join('\n'):t('当前项目未执行预处理。','No preprocessing was run.')
 }
 if(!k&&!intent&&localAI){answer=t('识别问题中…','Classifying…');chatRequest=q;bridge('route',q)}
 else answer=q+'\n'+(answers[k]||t('未识别问题','Question not recognized'))
 refreshAssistant()
}
let quick=false,reportStyles=''
function switchInterface(key,value='',fromTour=false){
 keepComparisonForm()
 if(key==='lang'){
  lang=value||t('en','zh')
  bookState.q=''
  bridge('lang',lang)
  if(!fromTour)answer=''
 }else{
  setTheme(value||(document.documentElement.dataset.mode==='dark'?'light':'dark'))
 }
 redrawWorkspace()
 if(modal==='settings')settings()
 else if(!fromTour)focusControl($('.quick-appearance .quick-'+(key==='lang'?'language':'theme')))
}
function command(go,v='',el=null){
 if(GuidedTour.active())return
 if(go==='onboarding'){GuidedTour.start();return}
 if(exportingNow||working && go!=='cancel')return
 if(modal==='new'&&['page','close'].includes(go)&&guardSetup(go,v))return
 if(go==='batchAction'){CountSpace.act(v);return}
 if(page==='batch'&&!modal&&go==='open'){CountSpace.act('pick');return}
 if(go==='manual'&&modal==='new'){guideCommand('guideHelp');return}
 switch(go){
  case 'new':newImport();break
  case 'open':newImport();bridge('pick','data');break
  case 'cancel':bridge('cancel');break
  case 'pick':bridge('pick',v);break
  case 'fixture':
   newImport();bridge('fixture');break
  case 'clear':if(pendingFiles.length)bridge('clearSelection');break
  case 'restoreFiles':bridge('restoreFiles');break
  case 'contextHelp':panelHelp();break
  case 'confirmLeave':
   if(!$('.confirmDiscard'))break
   closeOverlay();finishSetup();if(v)command('page',v);break
  case 'removeFile':bridge('removeFile',v);break
  case 'run':case 'preview':try{bridge(go,JSON.stringify(runOptions()))}catch(e){notifyError(e)}break
  case 'mode':if(v!==whichMode()){$('#creation').dataset.dirty='1';clearProblem();setMode(v)}break
  case 'close':if(modal==='new')finishSetup();else if(modal)closeDialog();break
  case 'project':case 'demo':
   if(modal==='history'&&v===P.id){closeDialog();break}
   if(page==='series')keepComparisonForm()
   closeDialog();bridge('project',v||'demo');break
  case 'page':case 'manual':if(page==='series'){keepComparisonForm();if(v!=='series'){cancelComparison();studio.seriesSource?.cancel()}}if(modal==='new')finishSetup();else if(modal)closeDialog();page=v||'manual';if(page==='round'&&!P.entries[focus]?.tally)changeFocus(-1);shell();break
  case 'lang':case 'language':switchInterface('lang',v);break
  case 'settings':settings();break
  case 'history':historyDialog();break
  case 'export':exportDialog();break
  case 'download':download(v);break
  case 'print':download('print');break
  case 'svg':chartSVG(el);break
  case 'detail':details(+v);break
  case 'focus':changeFocus(+v);closeDialog();shell();break
  case 'manualPDF':bridge('manualPDF',lang);break
  case 'examples':case 'output':case 'key':case 'remove':case 'cancelSummary':bridge(go,v);break
  case 'ai':if(!analyzingAI)bridge('ai',JSON.stringify({id:P.id,index:focus,revision:scopeRevision}));break
  case 'search':if(value('research'))bridge('search',value('research'));break
  case 'question':case 'ask':respond(v||value('question'));break
  case 'anchor':$('#'+v)?.scrollIntoView({block:'start'});break
  case 'sampleCSV':bridge('save','\uFEFFfile,sample,group,round,replicate,tech,molecule,note\r\nLib-01_R1_001.fastq.gz,Lib-01,A,,1,Phage Display,Peptide,\r\nLib-01_R2_001.fastq.gz,Lib-01,A,,1,Phage Display,Peptide,\r\n',{format:'csv'});break
  case 'rename':renameProject(v||P.id);break
  case 'submitName':saveName();break
  case 'refreshProjects':case 'libraryFolder':case 'pin':bridge(go,v);break
  default:studioCommand(go,v,el).catch(e=>{if(e.name!=='AbortError')notifyError(e)})
 }
}
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-go]')
 if(el&&!el.disabled&&!el.closest('[inert]'))command(el.dataset.go,el.dataset.val||'',el)
 if(e.target.id==='notify')e.target.textContent=''
})
document.addEventListener('input',e=>{if(e.target.closest('#creation'))clearPreview()})
document.addEventListener('change',e=>{
 const id=e.target.id
 if(id==='scope'){changeFocus(+e.target.value);render()}
 if(id==='metric'){metric=e.target.value;render()}
 if(id==='demux')updateRegion()
 if(id==='candidate')showFlanks()
 if(id==='quick'){quick=e.target.checked;bridge('quick',String(quick))}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!working&&!e.isComposing)command('close')
 if(e.key==='Enter'&&!e.isComposing){
  if(e.target.id==='molFilter')command('molSearch')
  if(e.target.id==='question')command('ask')
  if(e.target.id==='research')command('search')
  if(e.target.id==='rename')command('submitName')
  if(e.target.tagName==='TR')e.target.click()
 }
})
document.addEventListener('mousemove',e=>{
 const x=e.target.closest('[data-tip]'),tt=$('#tooltip')
 if(!x){tt.style.display='none';return}
 tt.textContent=x.dataset.tip;tt.style.display='block';tt.style.left=Math.min(e.clientX+14,innerWidth-tt.offsetWidth-14)+'px';tt.style.top=Math.min(e.clientY+14,innerHeight-tt.offsetHeight-12)+'px'
})
document.addEventListener('scroll',()=>$('#tooltip').style.display='none',true)
function receive(type,data){
 if(type==='config')GuidedTour.configure(data.showTour===true)
 // A new startup project may arrive before its busy indicator disappears.
 if(type==='project'||(type==='busy'&&!data))queueMicrotask(GuidedTour.maybeStart)
 if(GuidedTour.active()){
  if(type==='command'||type==='drag')return
  if(type==='project'||type==='files'||type==='fixture'||(type==='busy'&&data))GuidedTour.close()
 }
 if(['project','files','fixture','fileUndo','template','barcodes','busy','aux'].includes(type))queueMicrotask(syncWindowState)
 switch(type){
 case 'aux':onAux(data).catch(notifyError);break
 case 'roundSource':studio.seriesSource?.receive(data);break
 case 'interpret':interpretReply(data);break
 case 'regionLocal':useRegionChoice(data,t('本机模型','Local model'));break
 case 'pickedColor':setPicked(data);break
 case 'config':setTheme(data.theme||'light',false);figStyle=sanitizeStyle(data.plotStyle);chartPalette();lang=data.lang==='zh'?'zh':'en';({hasKey,model,localAI}=data);quick=!!data.quick;reportStyles=data.styles;break
 case 'project':P=JSON.parse(data);if(bookState.inDialog)endHelp();bookState.zoom=false;resetStudio();changeFocus(-1,true);page=isNewRound(P)?'round':'overview';pendingFiles=[];closeOverlay();closeDialog();shell();break
 case 'recent':setRecents(JSON.parse(data));break
 case 'libraryIssues':libraryIssues=Number(data?.unavailable)||0;libraryIndexError=!!data?.indexFailure;break
 case 'renamed':onRenamed(data);break
 case 'command':if(P&&!$('#overlay').hasChildNodes()&&(!modal||modal==='new'&&['manual','contextHelp','open'].includes(data)))command(data);break
 case 'fileUndo':canUndoFiles=!!data;break
 case 'files':{
   let direct=modal!=='new'&&quick&&!pendingFiles.length
   pendingFiles=data;newImport(direct);renderFiles()
   if(direct&&pendingFiles.length)command('run')
   break
 }
 case 'fixture':newImport();$('#projectName').value=t('模板与条码自检','Template and barcode test');$('#tech').value='Phage Display';$('#workflow').value='single';updatePlatform();break
 case 'barcodes':newImport();$('#creation').dataset.dirty='1';$('#demux').checked=true;$('#barcodes').value=data;updateRegion();break
 case 'template':showTemplate(JSON.parse(data));break
 case 'preview':previewMatch(JSON.parse(data));break
 case 'drag':$('#drop').textContent=data?t('松开以导入文件','Drop to import'):'';break
 case 'error':toast(localError(data),true);break
 case 'toast':toast(data);break
 case 'busy':
   working=data
   if(data)openingLayer('#progress')
   $('#progress').innerHTML=data?`<div class="shade"><div class="dialog narrow" role="dialog" aria-modal="true" aria-labelledby="progressTitle"><div class="dialogbody stack"><h2 id="progressTitle" class="flex"><i class="spinner"></i>${t('正在本地分析','Analyzing on this Mac')}</h2><div id="taskfile" class="ell muted"></div><div class="track"><div id="progressbar" role="progressbar" aria-labelledby="progressTitle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="width:0%"></div></div><div class="between"><small id="position"></small>${btn('cancel','',t('取消','Cancel'),'btn compact')}</div></div></div></div>`:''
   syncLayers('#progress')
   break
 case 'progress':
   if(!$('#progressbar'))break
   $('#progressbar').setAttribute('aria-valuenow',String(Math.round(data.fraction*100)))
   $('#progressbar').style.width=(data.fraction*100)+'%';$('#taskfile').textContent=data.file;$('#position').textContent=num(data.reads)+' '+t('条记录','records')+' · '+fmt(data.fraction*100,1)+'%';break
 case 'api':hasKey=data.hasKey;model=data.model;if(modal=='settings')settings();if(page==='report')refreshAssistant();break
 case 'intent':if(chatRequest===data.question&&page==='report')respond(data.question,data.answer||'unknown');break
 case 'ai':
   if(data?.id===P.id&&data.index===focus&&data.revision===scopeRevision){
    aiText=data.text;if(page==='report')refreshAssistant()
   }
   break
 case 'request':analyzingAI=data;if(page==='report')refreshAssistant();break
 }
}
window.receive=receive
bridge('ready')
