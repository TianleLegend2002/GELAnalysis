'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const folder=process.env.GELSEQ_QA,file=(...names)=>path.join(folder,...names);
module.exports=async function({w,c,send,handle,dialog,add,errors}){
 const js=expr=>w.webContents.executeJavaScript(expr).catch(e=>{console.error('failed expression',expr);throw e});
 async function wait(expr,ms=12000){
  const until=Date.now()+ms;
  do{if(await js(expr))return;await pause(40)}while(Date.now()<until);
  throw Error('Timeout '+expr+' · '+await js("document.body.innerText.slice(-620)"));
 }
 const click=async(cmd,val='')=>js(`document.querySelector('[data-go="${cmd}"]${val!==''?'[data-val="'+val+'"]':''}').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
 const dismissWizard=async()=>{
  await click('close')
  if(await js("!!$('.confirmDiscard')"))await click('confirmLeave')
  assert(await js("!modal&&!$('#overlay').firstElementChild&&!$('#root').inert"))
 }
 const change=(id,v)=>js(`$('#${id}').value=${JSON.stringify(v)};$('#${id}').dispatchEvent(new Event('change',{bubbles:true}));true`)
 let L='zh',prefix='demo',selection=[];
 dialog.showSaveDialog=async (_w,opts)=>({canceled:false,filePath:file(prefix+'.'+opts.filters[0].extensions[0])});
 dialog.showOpenDialog=async()=>({canceled:false,filePaths:selection.shift()||[]});
 dialog.showMessageBox=async()=>({response:0});
 const manuals=[];
 require('electron').shell.openPath=async pathToPDF=>{
  if(!pathToPDF.startsWith(file('Manual')+path.sep)||!fs.existsSync(pathToPDF))return 'Missing test manual';
  manuals.push(path.basename(pathToPDF));return '';
 }
 const marks={zh:{},en:{}};
 const shot=async(name,selector='')=>{
  await js("$('#notify').textContent='';$('#tooltip').style.display='none';true");
  await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  await pause(120);
  const rect=selector?await js(`(r=>({x:Math.ceil(r.x),y:Math.ceil(r.y),width:Math.floor(r.width),height:Math.floor(r.height)}))($('${selector}').getBoundingClientRect())`):undefined
  await w.webContents.capturePage();await pause(100);
  const pic=await w.webContents.capturePage(rect);
  assert(!pic.isEmpty());fs.writeFileSync(file(L+'-'+name+'.png'),pic.toPNG());
  const layout=await js('('+require('./guide-marks.cjs').toString()+')('+JSON.stringify(name)+','+JSON.stringify(selector)+')')
  if(layout){marks[L][name]=layout;fs.writeFileSync(file('marks.json'),JSON.stringify(marks))}
  const overflow=await js(`$$('.main,.dialog,.dialogbody,.side,.page,.figBar,.source-row,.compareForm,.form-block,.statsline,.actions,.roundtabs,.setupTabs,.cardhead,.guideContent').filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.scrollWidth,e.clientWidth])`)
  if(overflow.length)console.warn(name,'OVERFLOW',JSON.stringify(overflow));
 };
 async function output(type,ext){
  prefix=type
  await click('export');await click('download',ext==='pdf'?'print':ext);
  const target=file(type+'.'+ext);
  for(let i=0;i<240&&(!fs.existsSync(target)||!fs.statSync(target).size);i++)await pause(50);
  assert(fs.existsSync(target)&&fs.statSync(target).size>100,'Export failed '+target+' · '+await js("$('#notify').textContent"));
 }
 await wait("typeof P!=='undefined'&&!!P&&!working");
 await js("window.addEventListener('error',e=>console.error('SCRIPTERR',e.message));window.addEventListener('unhandledrejection',e=>console.error('REJECTION',e.reason?.message||e.reason));window.taskFallback=0;const origEngine=engineFor;engineFor=function(k){let x=origEngine(k);return {...x,analyze(...args){window.taskFallback++;return x.analyze(...args)}}};true")
 w.setContentSize(1240,858);await pause(150);
 // Dedicated first-run flow. Capture the native example UI only, never the user's files.
 await wait("GuidedTour.active()")
 assert.equal(await js("lang"),'en')
 assert.equal(await js("document.documentElement.lang"),'en')
 assert.equal(await js("$('#guidedTour .quick-language').textContent.trim()"),'中文')
 const guided=async name=>js(`document.querySelector('#guidedTour [data-tour="${name}"]').click();true`)
 const lesson=step=>wait(`!!document.querySelector('#guidedTour[data-step="${step}"]')`)
 const expected=JSON.stringify(await js("P"))
 assert(await js("!CountSpace.ready()"))
 for(L of ['zh','en']){
  if(await js('lang')!==L)await guided('lang')
  await lesson(1);await shot('tour-first')
  await guided('theme');assert.equal(await js("document.documentElement.dataset.mode"),'dark')
  await guided('theme');assert.equal(await js("document.documentElement.dataset.mode"),'light')
  assert.equal(await js("$('.sidefoot .app-copyright').textContent"),'© 2026 GELAnalysis')
  await guided('target');await lesson(2);await guided('target');await lesson(3)
  await shot('tour-read')
  await js("$('.tour-options button').click();true")
  assert(await js("$('.tour-feedback').textContent.includes('24.45%')&&!$('.tour-bottom .tour-primary')"))
  await js("$$('.tour-dot')[2].click();true")
  assert(await js("$('.tour-feedback').textContent.includes('67.99%')"))
  await guided('next');await lesson(4);await guided('target');await lesson(5)
  await guided('target');await lesson(6);await shot('tour-done')
  assert(await js("$('.tour-peak').textContent.includes('M03')"))
  assert(!c.acceptsDrop)
  if(L==='zh'){
   await js("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',cancelable:true}));true")
   for(let n=5;n>1;n--){await lesson(n);await guided('back')}
  }
 }
 await guided('exit')
 assert.equal(JSON.stringify(await js('P')),expected)
 assert(await js("!CountSpace.ready()&&!GuidedTour.active()&&page==='overview'"))
 assert.equal(c.store.config().tourShownV1,true)
 console.log('PASS Windows first launch, practice only, live chart, skip, navigation, answers and preferences')
 if(process.env.GEL_TOUR_ONLY==='1')return
 await click('lang');L='zh'
 const office=await js("typeof resultExport==='function'")
 if(process.env.GELSEQ_QA_MODE!=='real')for(L of ['zh','en']){
  if(await js('lang')!==L)await click('lang');
  await click('project','demo');await wait("P.id==='demo'&&!working&&page==='overview'");
  const title=await js("[$('.hero').textContent,$('.hero h1').textContent,!!$('.hero .badge'),$('.hero').offsetHeight,$('.hero h1').offsetHeight]")
  assert.equal(title[0],title[1]);assert.equal(title[2],false)
  assert.equal(title[3],title[4])
  assert.equal(await js("!!$('.hero + .kpis')"),true)
  assert.deepEqual(await js("$$('.kpi').map(el=>[el.childElementCount,el.lastElementChild.textContent])"),[[2,'24,232'],[2,'86.13%'],[2,'51.76%'],[2,'146.6 bp']])
  for(const input of ['{seq:[],counts:100,rows:4,positive:2,samples:1}','{seq:[{}],reads:10,bases:1000,mean:100,qb:0,gc:500}']){
   const card=await js(`(()=>{const t=document.createElement('div');t.innerHTML=kpis(${input});return Array.from(t.querySelectorAll('.kpi'),el=>el.childElementCount)})()`)
   assert.deepEqual(card,[2,2,2,2])
  }
  const checkRound=async()=>assert.deepEqual(await js("[$$('.heading p').length,$$('.statsline small').length,$$('.statsline strong').length]"),[0,0,4])
  await shot('overview');await shot('help','.main')
  await change('scope','0');await shot('scope','.main');await change('scope','-1')
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'8',ctrlKey:true,bubbles:true}));true")
  await wait("page==='batch'&&!!$('#countSpace')&&!CountSpace.ready()")
  assert(await js("$('.topbar [data-go=export]').disabled&&!$('#scope')"))
  await shot('batch-import','.main')
  await click('batchAction','demo')
  await wait("!CountSpace.pending()")
  assert(await js("CountSpace.ready()"),await js("document.querySelector('#countSpace').innerText.slice(-380)"))
  assert.deepEqual(await js("[$$('#cb-axis option').length,$$('#cb-group option').length,$$('.cb-table tr').length,$$('.cb-kpis strong').map(s=>s.textContent)]"),[8,11,5,['44','11','1,959,967','4,096']])
  await shot('batch-view','.main')
  await change('cb-group','10')
  await change('cb-axis','rare')
  assert(await js("$('.cb-table').textContent.includes('M44')&&$('#cb-axis').value==='rare'"))
  await click('batchAction','prev')
  assert.equal(await js("$('#cb-group').value"),'9')
  await change('cb-group','0');await change('cb-axis','top10')
  for(const ext of ['xlsx','csv','json','svg','tsv','pdf'])await output('batch-'+L,ext)
  await click('page','overview');await click('page','batch')
  assert(await js("CountSpace.ready()&&!$('#scope')"))
  await click('batchAction','clear')
  assert(await js("!CountSpace.ready()"))
  await click('page','overview')
  console.log('PASS count tables, chart, exports and isolation',L)
  if(process.env.GEL_COUNT_ONLY){if(L==='en')return;continue}
  await click('history');await pause(120)
  await js(`window.prevRecents=recents;setRecents([
   {id:'a',name:t('文库 A01','Library A01'),date:1080,kind:'peptide',round:'R3',pinned:true},
   {id:'b',name:t('文库 A01','Library A01'),date:1000,kind:'peptide',round:'R2'},
   {id:'c',name:t('文库 A01','Library A01'),date:960,kind:'peptide',round:'R1'},
   {id:'d',name:t('文库 B03','Library B03'),date:720,kind:'small',round:'R1'},
   {id:'e',name:t('批次质控','Batch QC'),date:600}
  ]);true`)
  await shot('projects','.libraryPanel')
  await js("$('#projectQuery').value='Ａ０１ r1';$('#projectQuery').dispatchEvent(new Event('input',{bubbles:true}));true")
  assert.deepEqual(await js("$$('.openProject').map(x=>x.dataset.val)"),['c'])
  await js("$('#projectQuery').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));true")
  assert.equal(await js("document.activeElement.dataset.val"),'c')
  await js("$('#projectQuery').value='';true")
  await change('projectType','pin')
  assert.deepEqual(await js("$$('.openProject').map(x=>x.dataset.val)"),['a'])
  await change('projectType','analysis');await change('projectSort','old')
  assert.deepEqual(await js("$$('.openProject').map(x=>x.dataset.val)"),['a','d','c','b'])
  await change('projectType','qc')
  assert.deepEqual(await js("$$('.openProject').map(x=>x.dataset.val)"),['e'])
  await js("setRecents(window.prevRecents);delete window.prevRecents;true")
  await click('close')
  console.log('PASS project filter, normalized keyboard search and pinned ordering '+L)
  await click('contextHelp')
  assert(await js("!!$('.helpDrawer')&&bookState.topic==='start'&&$('#root').inert"))
  await click('endOverlay')
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'3',ctrlKey:true,bubbles:true}));true")
  assert(await js("page==='series'&&$('[data-go=compareNow]').disabled"))
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'F1',bubbles:true}));true")
  assert(await js("bookState.topic==='series'&&!!$('.helpDrawer')"))
  await click('endOverlay');await click('page','overview')
  assert(await js("!!$('.workspace [aria-current=page][data-val=overview]')"))

  await click('new');await shot('new','.wizard');
  // Keep optional workflows and validation working without inline help or empty sections.
  const formAudit=await js(`(()=>{
   const labels=[]
   for(const tech of techList){
    $('#tech').value=tech;updatePlatform()
    for(const kind of Array.from($('#roundKind').options,o=>o.value)){
     $('#roundKind').value=kind;updateKind()
     for(const m of $$('#regionModes button:not(.away)')){
      setMode(m.dataset.val)
      if($('#creation').querySelector('small,p,.noteBox,[placeholder]:not([placeholder=""])'))labels.push(tech+' '+kind+' '+m.dataset.val)
     }
    }
   }
   $('#tech').value='Phage Display';updatePlatform();setMode('all')
   for(const [method] of clusterOptions()){
    $('#clusterMethod').value=method;updateAlgorithm()
    if((method==='kmer')!==!!$('#kmer') || (method==='exact')!==!$('#distanceBox').childElementCount)labels.push(method)
   }
   $('#workflow').value='qc';updatePlatform()
   if($('#form4').offsetHeight||$('.setupTabs [data-val="4"]').offsetHeight)labels.push('empty output panel')
   $('#demux').checked=true;updateRegion()
   if(!$('#form4').offsetHeight||!$('#demuxBox').offsetHeight)labels.push('missing split controls')
   const files=pendingFiles
   try{
    pendingFiles=[{name:'probe.fa.gz',size:200}]
    $('#saveReads').checked=true;renderFiles()
    if(!$('#saveReads').disabled||$('#saveReads').checked)labels.push('FASTA export')
    pendingFiles=[{name:'probe.fq.gz',size:200}];renderFiles()
    if($('#saveReads').disabled)labels.push('FASTQ export')
   }finally{pendingFiles=files;renderFiles()}
   return [techList.length,labels]
  })()`)
  assert.deepEqual(formAudit[1],[])
  console.log('PASS compact form, all '+formAudit[0]+' platforms, QC-only panels and file constraints',L)
  await dismissWizard();await js("command('fixture');true");
  await wait("!!templateData&&whichMode()==='template'&&!working");
  await click('jumpForm','1');await click('removeFile','0')
  await wait("!!$('[data-go=restoreFiles]')&&!pendingFiles.length")
  assert(await js("$('[data-go=run]').disabled&&$('[data-go=preview]').disabled"))
  await shot('undo','.wizard')
  await click('restoreFiles');await wait("pendingFiles[0]?.name==='Test.fastq'&&!canUndoFiles")
  await change('roundTop','0');await click('preview')
  assert(await js("$('#roundTop')===document.activeElement&&$('#fieldProblem')?.dataset.for==='roundTop'&&!working"))
  await shot('error','.wizard')
  await change('roundTop','20')
  assert(await js("!$('#fieldProblem')&&!$('[aria-invalid=true]')"))
  for(const [n,desc] of [[1,'files'],[2,'quality'],[3,'template']]){
   await click('jumpForm',String(n));await shot(desc,'.wizard');
  }
  await click('preview');await wait("!!previewData&&!working");
  await shot('preview','.wizard');
  await click('close')
  assert(await js("!!$('.confirmDiscard')&&$('#modal').inert&&document.activeElement.matches('.confirmDiscard .btn[data-go=endOverlay]')"))
  await click('endOverlay')
  assert(await js("!!previewData&&!!templateData&&pendingFiles.length===1&&$('#root').inert&&!$('#modal').inert"))
  await dismissWizard();await click('page','round');
  await wait("!!studio.result&&studio.result.spec.kind==='peptide'&&!studio.job");
  assert(await js('studio.result.rows.length>40&&studio.result.clusters.length>2'));
  await checkRound()
  await shot('round');await click('figExpand');await change('figureZoom','200')
  assert.equal(await js("$('.zoomFigure svg').clientWidth"),1820)
  await click('endOverlay');await click('export');await shot('export','.dialog');await click('close');
  if(office&&L==='zh')for(const ext of ['docx','xlsx','json','html','pdf','csv','tsv','zip'])await output('peptide',ext);
  await click('roundTab','clusters');await shot('clusters','.main');
  await click('chooseCluster','C001');await shot('members','.main');
  await click('logoGroup','C001');await shot('logo','.main');
  await click('roundTab','abundance');
  await click('style');await shot('format','.overlayDialog');await click('endOverlay');
  await click('simType');await wait("studio.result?.spec.kind==='small'&&!studio.job");
  await wait("!!document.querySelector('img.structure-img')&&document.querySelector('img.structure-img').naturalWidth>0");
  await js("$('.scroll').scrollTop=$('.data-block').offsetTop-145;true");
  await checkRound()
  await shot('del','.main');
  if(office&&L==='zh')for(const ext of ['docx','xlsx','json','html'])await output('small',ext);
  await click('roundTab','modules');await click('simModules');
  await wait("studio.result?.combinations?.length>1&&!studio.job")
  await change('pairLeft','3')
  await shot('pairs','.main')
  assert(await js("selectedPairs(studio.result).list.reduce((s,b)=>s+b.count,0)===studio.result.total"))
  if(office&&L==='zh')for(const ext of ['xlsx','zip'])await output('pairs',ext)
  await click('page','series');await js("studio.compare=null;render();true")
  await click('demoCompare','peptide');await wait("studio.compare?.kind==='peptide'&&!studio.comparing");
  await click('seriesSources')
  assert(await js("$$('.sourceDetails tbody tr').length===3&&$('.sourceDetails td.tabnum').textContent===num(studio.compare.sources[0].total)"))
  await click('endOverlay')
  await shot('lines','.main');await click('seriesChart','heat');await shot('heat','.main');
  await click('seriesMetric','count')
  await js("$('[data-go=seriesMetric]').scrollIntoView({block:'center'});true")
  assert(await js("$('.data-block .tabnum').textContent===num(studio.compare.rows[0].points[0].count)"))
  await shot('metrics','.main')
  await click('seriesMetric','rank')
  assert(await js("$('.data-block .tabnum').textContent===(studio.compare.rows[0].points[0].rank?'#'+studio.compare.rows[0].points[0].rank:'—')"))
  await click('seriesMetric','pct')
  assert(await js("$('.data-block .tabnum').textContent===showPct(studio.compare.rows[0].points[0].pct)"))
  await js("$('.scroll').scrollTop=0;true")
  if(office&&L==='zh')for(const ext of ['docx','xlsx','json','html','csv'])await output('series',ext);
  await click('toggleTheme');await shot('dark');await click('toggleTheme');
  await click('editSeries');await shot('compare','.main');
  await change('src1','R1');await click('compareNow')
  assert(await js("!!$('#fieldProblem')&&document.activeElement.id==='src1'&&!studio.comparing"))
  await change('src1','Saved');await change('trackMode','custom');await change('chosenIds','Keep')
  await click('toggleTheme');await click('toggleTheme')
  assert(await js("value('src1')==='Saved'&&value('chosenIds')==='Keep'&&!$('#trackCustom').classList.contains('away')"))
  console.log('PASS contextual help, draft protection, undo, field focus, three comparison metrics and display changes',L)
  await click('demoCompare','small');await wait("studio.compare?.kind==='small'&&!studio.comparing");
  assert(await js("studio.compare.rows[0].points.length===3"));
  await click('new');await change('tech','DEL');await change('roundKind','small');
  await js("$('#codeMap').value='dna,smiles\\nGCT,CC(=O)O\\nGGT,NCCO\\nACT,c1ccccc1\\nTCT,C[C@H](N)CO';verifyMap();true");
  await click('jumpForm','3');await shot('mapping','.wizard');
  selection.push([file('Examples','Practice','Tables','Tags-Structures.xlsx')])
  await click('aux','table');await wait("!!review&&$$('#mapGrid img').length===4&&$$('#mapGrid img').every(x=>x.naturalWidth>0)")
  await shot('dictionary','.overlayDialog')
  await click('endOverlay')
  await click('editChem','3');await wait("!!editor&&$('#formula')?.innerText.length>0");
  await shot('editor','.chemDialog');
  await click('elements');assert.equal(await js("$$('#elementGrid .element').length"),118);
  await click('elements');
  const pass=await js(`(async()=>{const s=value('editSmile');const out=await convertChemical(getChem().parse(s).toMolfile(),'cdxml');const mol=await convertChemical(out,'molfile');const file=await convertChemical(mol,'cdx');await loadChemical('roundtrip.cdx',base64Bytes(file));return [out.includes('CDXML'),ocl.Molecule.fromMolfile(mol).getAllAtoms(),getChem().canonical(value('editSmile'))===getChem().canonical(s)]})()`);
  console.log('CDXML roundtrip',pass);
  assert.deepEqual(pass,[true,5,true]);
  await click('keepChem');await wait("!$('#canvasEditor')");
  await dismissWizard();await click('page','manual');await click('manualTopic','start');await shot('manual');
  assert.equal(await js("book().length"),15)
  await click('manualPDF')
  for(let i=0;i<40&&!manuals.length;i++)await pause(30)
  assert.equal(manuals.shift(),'GELAnalysis-Manual-'+(L==='zh'?'zh-CN':'en')+'.pdf')
  for(const topic of await js("book().map(d=>d.id)")){
   await click('manualTopic',topic)
   await wait("$$('.guideContent img').every(img=>img.complete&&img.naturalWidth>0&&img.parentElement.classList.contains('isReady'))")
   assert(await js("$('.guideContent').innerText.length>170"))
   if(['region','cluster','literature'].includes(topic))await shot('section-'+topic)
  }
  await click('new');await change('projectName','Persist-form');await click('guideHelp')
  assert(await js("$$('#guideSearch').length===1&&bookState.topic==='files'"))
  await wait("!!$('.helpDrawer')")
  await js("$('.helpDrawer [data-go=manualZoom]').click();true")
  await wait("!!$('.guideMagnifier')")
  await click('endOverlay');await wait("!!$('.helpDrawer')");await click('endOverlay')
  assert.equal(await js("value('projectName')"),'Persist-form')
  assert(await js("bookState.topic==='literature'&&$$('#guideSearch').length===1"))
  await js("$('.wizard [data-go=page][data-val=series]').click();true")
  assert(await js("!!$('.confirmDiscard')"))
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));true")
  assert(await js("page==='manual'&&value('projectName')==='Persist-form'"))
  await dismissWizard();
  if(await js("typeof guideCommand==='function'")){await click('manualTopic','round');await shot('chapter')}
  await click('page','overview');
  await js("studio.compare=null;studio.simulation='peptide';studio.key='';studio.tab='abundance';studio.orders=[];studio.ordersInitialized=false;true")
 }
 const example=(...list)=>file('Examples','Practice',...list)
 const demoTable=(name)=>example('Tables',name)
 const runExample=async(n,tech,kind,table,join)=>{
  const tag='Local round '+n+' '+kind
  const before=await js('P.id')
  await click('new')
  await change('projectName',tag);await change('roundName','R'+n)
  await change('tech',tech);await change('roundKind',kind)
  assert.equal(await js("value('tech')"),tech)
  assert.equal(await js("value('roundKind')"),kind)
  assert.equal(await js("$('[data-go=mode][data-val=template]').getClientRects().length"),0)
  selection.push([example('Round-0'+n+'.fastq')])
  await click('pick','data');await wait('pendingFiles.length===1')
  if(table){
   if(join)await change('join',join)
   selection.push([demoTable(table)])
   await click('aux','table');await wait('!!review&&!!$("#mapHeader")')
   assert(await js("review.guess.hasHeader"))
   await click('useMap');await wait("!review&&!!$('.map-checked')")
  }
  assert.equal(await js("$('#demux').checked"),false)
  await click('preview');await wait("!!previewData&&!working")
  await click('run');await wait("!P.demo&&P.id!=="+JSON.stringify(before)+"&&!working&&page==='round'&&studio.key===projectKey()&&!!studio.result&&!studio.job")
  assert.deepEqual(await js("[P.name,studio.result.rows.length,studio.result.total,studio.result.spec.kind,P.flows[0].records,P.flows[0].filtered]"),[tag,3,12,kind,13,1])
  return await js('P.id')
 }
 if(await js('lang')!=='en')await click('lang')
 const firstId=await runExample(1,'mRNA Display','peptide')
 await js("studio.key='';refreshRound();stopComputation();true")
 await wait("!!studio.error&&!!$('[data-go=adjustRound]')")
 await click('adjustRound');await click('applyRound');await wait("!!studio.result&&studio.result.total===12")
 console.log('PASS cancel, change settings and recompute with saved counts')
 assert.deepEqual(await js("studio.result.rows.map(e=>[e.id,e.count])"),[['AG',7],['VG',3],['VA',2]])
 await output('local1','json')
 await click('compareCurrent')
 await wait("page==='series'&&!!$('#trackMode')")
 assert.equal(await js('studio.orders.length'),1)
 const secondId=await runExample(2,'RaPID','peptide')
 await click('compareCurrent')
 await wait("page==='series'&&!!$('#trackMode')")
 assert.deepEqual(await js("studio.orders.map(e=>e.id)"),[firstId,secondId])
 await change('trackMode','custom');selection.push([demoTable('Track.txt')]);await click('aux','selection');await wait("value('chosenIds').startsWith('AG')")
 await click('history');await click('rename',firstId)
 await change('rename','Saved round');await click('submitName')
 await wait("!$('#overlay').firstElementChild&&$('.src-title').textContent==='Saved round'")
 await click('close')
 assert(await js("value('chosenIds').startsWith('AG')&&value('trackMode')==='custom'"))
 await click('demoCompare','peptide');await wait("studio.compare?.demo&&!studio.comparing")
 await click('restoreComparison')
 assert.deepEqual(await js("studio.orders.map(o=>o.id)"),[firstId,secondId])
 assert(await js("value('chosenIds').startsWith('AG')&&value('trackMode')==='custom'"))
 assert(await js("command('compareNow');const pendingRead=!!studio.seriesSource&&$('.compareForm').inert&&!!$('[data-go=abortWork]');command('abortWork');pendingRead&&!studio.seriesSource&&!studio.comparing&&!$('.compareForm').inert"))
 console.log('PASS restore after demo and cancel during native source loading')
 await click('compareNow');await wait('!!studio.compare&&!studio.comparing')
 assert.deepEqual(await js("studio.compare.rows.map(r=>[r.id,...r.points.map(p=>p.count)])"),[['AG',7,4],['VG',3,6],['VA',2,2]])
 assert.equal(await js("studio.compare.diff"),false)
 await click('editSeries');await click('unpick','0');selection.push([file('local1.json')]);await click('aux','project');await wait("studio.orders.some(o=>o.imported)")
 await click('moveUp','1');await click('compareNow');await wait("!!studio.compare&&!studio.comparing")
 assert.deepEqual(await js("studio.compare.rows[0].points.map(p=>p.count)"),[7,4])
 assert.equal(await js("studio.compare.diff"),false)
 console.log('PASS local native round loading, first-column selection, JSON re-import, order, units and proportions')
 await runExample(3,'DEL','delPeptide','Cycle-Residue.tsv')
 assert.deepEqual(await js("studio.result.rows.map(e=>[e.id,e.count])"),[['VG',6],['VA',4],['AG',2]])
 await runExample(1,'DEL','small','Tags-SMILES.csv','lookup')
 assert.deepEqual(await js("studio.result.rows.map(e=>e.count)"),[7,3,2])
 await runExample(3,'DEL','small','Tags-Structures.xlsx','lookup')
 await runExample(2,'DEL','small','Cycle-Modules.tsv','amide')
 assert(await js("studio.result.rows.every(e=>e.status==='proposed')&&selectedPairs(studio.result).matched===12"))
 await click('adjustRound');await change('adjustWeight','unique');await click('applyRound');await wait('studio.result?.total===4&&!studio.job')
 await click('compareCurrent');await wait("page==='series'&&!!$('#trackMode')")
 assert.equal(await js("studio.orders.find(o=>o.id===P.id).weight"),'unique')
 console.log('PASS real local DEL inputs, optional barcodes omitted, filtered reads reconciled, tables, decoding and graph joins')
 await js("command('fixture');true")
 await wait("!!templateData&&whichMode()==='template'&&!working")
 await click('run');await wait("page==='round'&&!modal&&studio.result?.total===3&&!studio.job")
 assert.deepEqual(await js("[P.flows[0].records,studio.result.rows.length,P.entries.length]"),[6,2,2])
 // Mark data that would be inappropriate in a single-sample result.
 // Only the test renderer is changed. This is never saved in the project file.
 fs.mkdirSync(file('scope'),{recursive:true})
 await js(`window.originalProject=P;P=JSON.parse(JSON.stringify(P));
 Object.assign(P.entries[0],{sample:'OutsideSelection',file:'OutsideSelection.fastq',tech:'OutsideSelection'});
 Object.assign(P.entries[1],{sample:'CurrentSample',tech:'TestPlatform'});
 P.notices=['OutsideSelection'];P.metadata=['OutsideSelection'];P.flows[0].file='OutsideSelection';
 P.plan.barcodes='OutsideSelection,TATA';shell();true`)
 await change('scope','1');await wait("studio.result?.total===1&&!studio.job")
 assert.equal(await js("studio.result.tech"),'TestPlatform')
 for(const [section,tab] of [['round','round'],['qc','overview']]){
  if(await js("page")!==tab)await click('page',tab)
  for(const extension of ['json','html','csv','xlsx','docx','pdf'])await output('scope/'+section,extension)
 }
 await change('scope','-1')
 await output('scope/whole','json')
 assert(fs.readFileSync(file('scope/whole.json'),'utf8').includes('OutsideSelection'))
 await js("P=window.originalProject;delete window.originalProject;command('page','round');true")
 await wait("studio.result?.total===3&&!studio.job")
 await change('scope','1');await wait("studio.result?.total===1&&!studio.job")
 console.log('PASS scoped exports captured and whole-project data restored')
 await click('compareCurrent');await wait("page==='series'&&!!$('#trackMode')")
 assert.equal(await js("studio.orders.find(o=>o.id===P.id).scope"),1)
 console.log('PASS SnapGene template, barcode, active sample carried into comparison')
 await click('new')
 await change('tech','DEL');await change('roundKind','small');await click('editChem')
 await wait('!!editor')
 selection.push([demoTable('Ethanol.smi')]);await click('aux','chemical')
 await wait("value('editSmile')==='CCO'")
 await click('endOverlay')
 selection.push([demoTable('Tags-Structures.xlsx')])
 await click('aux','table')
 await wait("!!review&&$$('#mapGrid img').length===4&&$$('#mapGrid img').every(x=>x.naturalWidth>0)")
 await js("var updateCell=text=>{const el=$('#mapGrid input[data-row=\\\"1\\\"][data-key=value]');el.value=text;el.dispatchEvent(new Event('input',{bubbles:true}))};updateCell('');true")
 await click('useMap')
 assert(await js("!!review&&$('#mapMissing').textContent.includes('1')&&document.activeElement.dataset.key==='value'"))
 await js("updateCell('OCC');true")
 await click('reviewChemical','1');await wait("!!editor&&$('#chemScan img')?.naturalWidth>0")
 assert(await js("value('editSmile')&&getChem().canonical(value('editSmile'))==='CCO'"))
 await click('keepChem');await wait("!!review&&!editor&&!!$('#mapGrid')")
 await click('useMap');await wait("!review&&!!$('.map-checked')")
 assert.equal(await js("readMappings(value('codeMap'),'small').length"),4)
 await dismissWizard()
 console.log('PASS Excel row anchors, 4 thumbnails, missing value recovery and chemical review')
 await click('page','manual')
 await js("function setQuery(q){let f=$('#guideSearch'); f.value=q;f.dispatchEvent(new Event('input',{bubbles:true}))} setQuery('Hamming');true")
 await wait("!!$('#bookTopics [data-val=cluster]')")
 await click('manualTopic','cluster')
 await wait("!!$('.guideContent mark.focusMatch')")
 assert.equal(await js("value('guideSearch')"),'Hamming')
 assert.equal(await js("$('.guideContent mark.focusMatch').textContent"),'Hamming')
 await js("setQuery('[]\\u0024.*');true")
 assert(await js("!!$('.guideNoMatch')"))
 await click('guideClear');assert.equal(await js("$$('#bookTopics button').length"),15)
 await click('page','overview')
 console.log('PASS literal manual search, selected chapter highlight and reset')
 assert.equal(await js('window.taskFallback'),0)
  console.log('Main-thread fallbacks',await js('window.taskFallback'));
 assert.deepEqual(errors,[]);
 console.log('PASS UI smoke, worker, chemistry, editor, charts, bilingual and dark mode');
};
