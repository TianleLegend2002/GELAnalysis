'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const folder=process.env.GELSEQ_QA;
const file=(...names)=>path.join(folder,...names);
module.exports=async function({w,c,send,handle,dialog,add,errors}){
 const js=expr=>w.webContents.executeJavaScript(expr);
 const wait=async (expr,ms=9000)=>{
  const end=Date.now()+ms;
  do{if(await js(expr))return;await pause(60)}while(Date.now()<end);
  throw Error('Timeout for '+expr+' · '+await js("document.body.innerText.slice(-360)"));
 };
 const shot=async name=>{
  await js("document.querySelector('#notify').textContent=''");
  await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  await pause(300);await w.webContents.capturePage();await pause(100);const pic=await w.webContents.capturePage();
  assert(!pic.isEmpty());fs.writeFileSync(file(name+'.png'),pic.toPNG());
 };
 const click=async (cmd,val='')=>js(`document.querySelector('[data-go="${cmd}"]${val?'[data-val="'+val+'"]':''}').click()`);
 dialog.showSaveDialog=async (_w,opts)=>({canceled:false,filePath:file('report.'+opts.filters[0].extensions[0])});
 const selected=[];
 dialog.showOpenDialog=async (_w,opts)=>({canceled:false,filePaths:selected.shift()||[]});
 dialog.showMessageBox=async ()=>({response:0});
 console.log('Runtime',process.versions.electron,process.versions.node);
 await wait("typeof P!=='undefined' && !!P && !working");
 await wait("GuidedTour.active()");
 assert.equal(await js('document.documentElement.lang'),'en');
 await js("document.querySelector('#guidedTour [data-tour=lang]').click();true");
 await wait("lang==='zh'");
 await js("document.querySelector('#guidedTour [data-tour=exit]').click();true");
 assert.equal(await js("P.entries.reduce((n,e)=>n+e.reads,0)"),24232);
 assert.equal(await js('document.documentElement.lang'),'zh-Hans');
 assert.equal(await js('typeof window.require'),'undefined');
 assert.equal(await js('typeof window.process'),'undefined');
 assert.equal(await js("document.querySelector('.brand img').naturalWidth>0"),true);
 console.log('PASS startup, ASAR, sandbox, preload, demo and worker');
 await shot('Overview-zh');
 for(const fmt of ['html','json','csv','tsv','svg','pdf']){
  if(fmt==='svg')await click('svg');
  else{await click('export');await click('download',fmt==='pdf'?'print':fmt)}
  const target=file('report.'+fmt);
  for(let i=0;i<180&&(!fs.existsSync(target)||!fs.statSync(target).size);i++)await pause(50);
  assert(fs.existsSync(target)&&fs.statSync(target).size>100,fmt);
 }
 assert.equal(fs.readFileSync(file('report.pdf')).toString('ascii',0,5),'%PDF-');
 console.log('PASS HTML, JSON, CSV, TSV, SVG, PDF writes');
 await click('lang');
 await wait("lang==='en' && document.documentElement.lang==='en'");
 await shot('Overview-en');
 for(const id of ['qc','library','compare','report','manual']){
  await click('page',id);
  assert(await js("document.querySelector('#page').innerText.length>65"));
  if(id==='report'){
   await js("respond('Q30')");
   assert((await js('answer')).includes('Q30'));
  }
 }
 await shot('Manual-en');
 assert((await js("document.body.innerText")).includes('Ctrl+N'));
 await click('settings');assert.match(await js("window.desktop.arch"),/^(x64|ARM64)$/);assert.equal(await js("!!$('#modal .section small')"),false);await click('key');
 assert.equal(await js("document.getElementById('secret').type"),'password');
 await js("document.getElementById('secret').value='example-key-never-sent'");
 await click('saveKey');await wait("hasKey && modal==='settings'");
 assert.equal(c.key,'example-key-never-sent');
 let requestDetails
 dialog.showMessageBox=async(_w,opts)=>{requestDetails=opts;return {response:0}}
 await handle({cmd:'ai',text:JSON.stringify({id:c.active.id,index:0,revision:31})})
 assert.equal(requestDetails.defaultId,0)
 assert.equal(requestDetails.detail.split('\n')[0],'Selected sample')
 const aggregate=JSON.parse(requestDetails.detail.split('\n')[1])
 assert.equal(aggregate.files,1);assert.equal(aggregate.reads,c.active.entries[0].reads)
 assert.equal(Object.values(aggregate).length,7);assert(Object.values(aggregate).every(Number.isSafeInteger))
 assert(!c.request&&!c.summary)
 console.log('PASS selected sample only, numeric confirmation, no API call')
 await click('key');await click('clearKey');await wait("!hasKey && modal==='settings'");
 assert.equal(c.key,'');
 await click('language','zh');await click('close');
 console.log('PASS navigation, languages, manual, offline Q30, local API key lifecycle');
 await js("command('fixture')");
 await wait("templateData?.candidates?.length===1 && !working && whichMode()==='template'");
 await click('preview');
 await wait('!!previewData && !working');
 assert.deepEqual(await js('[previewData.flow.records,previewData.flow.unknown,previewData.flow.missing,previewData.flow.ambiguous]'),[6,1,1,1]);
 await shot('Template-zh');
 await click('run');
 await wait("!P.demo && !working && P.entries.length===2");
 assert.equal(await js('P.entries[0].reads+P.entries[1].reads'),3);
 const id=c.active.id;assert.equal(c.store.recent()[0].id,id);
 await wait("!!studio.result&&!studio.job")
 await js("$('#scope').value='0';$('#scope').dispatchEvent(new Event('change',{bubbles:true}));true")
 await wait("focus===0&&!!studio.result&&!studio.job")
 await js("window.savedResult=studio.result;studio.filter='kept';true")
 await click('history');await wait("modal==='history'&&$('#projectQuery')===document.activeElement")
 await click('pin',id);await wait("recents[0]?.pinned&&$('#projectList [data-go=pin]').getAttribute('aria-pressed')==='true'")
 assert(c.store.recent()[0].pinned)
 await click('rename',id);await js("$('#rename').value='  ';command('submitName');true")
 assert(await js("!!$('#fieldProblem')&&document.activeElement===$('#rename')"))
 await js("$('#rename').value='QA <word> & 新';$('#rename').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));true")
 await wait("P.name==='QA <word> & 新'&&!$('#overlay').firstElementChild&&recents[0].name===P.name")
 assert(await js("window.savedResult===studio.result&&studio.result.name===P.name&&studio.filter==='kept'&&focus===0"))
 assert.equal(c.store.load(id).name,'QA <word> & 新')
 assert(c.store.recent()[0].pinned)
 assert(await js("$('.breadcrumb strong').textContent===P.name&&!$('.openProject word')"))
 await click('project','counts');
 await wait("P.id==='counts' && !working");
 assert.equal(await js("P.entries.reduce((s,e)=>s+e.reads,0)"),29702);
 await click('project',id);await wait("!P.demo");
 assert.equal(c.active.id,id);
 console.log('PASS template, barcode, preview, pin, validation, rename preserving results and count table');
 let closePrompt,blocked=false
 dialog.showMessageBoxSync=(_win,opts)=>{closePrompt=opts;return 0}
 const closeAttempt=()=>{blocked=false;closePrompt=null;w.emit('close',{preventDefault(){blocked=true}})}
 await click('new')
 await js("$('#projectName').value='Busy screen';$('#projectName').dispatchEvent(new Event('input',{bubbles:true}));true")
 await pause(50)
 assert.equal(c.windowState,'setup')
 closeAttempt();assert(blocked&&closePrompt.defaultId===0&&closePrompt.cancelId===0)
 assert(await js("value('projectName')==='Busy screen'"))
 await click('close');await pause(40);assert(!c.acceptsDrop)
 await click('confirmLeave');await pause(40)
 assert.equal(c.windowState,'idle');assert(c.acceptsDrop)
 await handle({cmd:'windowState',text:'busy',drop:false})
 closeAttempt();assert(blocked&&closePrompt.defaultId===0)
 await handle({cmd:'windowState',text:'idle',drop:true})
 console.log('PASS native exit guard and drop protection for setup, overlay and busy states')
 await click('new');
 const fixture=name=>file('Examples','Template-test',name);
 selected.push([fixture('Test.fastq')],[fixture('barcodes.csv')],[fixture('Mock-library.dna')]);
 await click('pick','data');await wait('pendingFiles.length===1');
 await add([fixture('barcodes.csv'),file('Examples','Counts.csv')])
 await wait('pendingFiles.length===3')
 const originalList=await js("pendingFiles.map(f=>f.name)")
 await click('removeFile','1');await wait("pendingFiles.length===2&&canUndoFiles")
 await click('clear');await wait("pendingFiles.length===0&&canUndoFiles")
 await click('restoreFiles');await wait("pendingFiles.length===2&&canUndoFiles")
 await click('restoreFiles');await wait("pendingFiles.length===3&&!canUndoFiles")
 assert.deepEqual(await js("pendingFiles.map(f=>f.name)"),originalList)
 await click('clear');await wait("pendingFiles.length===0&&canUndoFiles")
 await add([fixture('Test.fastq')]);await wait('pendingFiles.length===1&&!canUndoFiles')
 console.log('PASS multi-file remove, clear, undo stack, source order, reset on add')
 await click('pick','barcodes');await wait("value('barcodes').includes('Test-A') && !working");
 assert.equal(await js("value('barcodes').includes('\\\\n')"),false);
 await click('pick','template');await wait("templateData?.candidates?.length===1 && !working");
 await js("document.querySelector('#saveReads').checked=true");selected.push([folder]);
 await click('run');await wait("!!P.output && !working && !modal");
 assert(fs.existsSync(path.join(c.active.output,'manifest.json')));
 console.log('PASS file picker workflow and FASTQ.GZ write');
 w.setContentSize(935,600);await pause(180);
 await click('lang');await click('new');
 const limits=await js("['.dialog','.dialogfooter','.new','.side','#creation'].map(s=>{const e=document.querySelector(s);return [s,e.clientWidth,e.scrollWidth]})");
 console.log('Narrow widths',JSON.stringify(limits));
 for(const [name,width,total] of limits)assert(total<=width+2,name+' overflows');
 await shot('New-small');
 await click('close');await pause(150);
 await add([file('Examples','Demo')]);
 await wait("!P.demo && P.entries.length===6 && !working");
 assert.equal(c.store.recent().length,3);
 assert.deepEqual(errors,[]);
 console.log('PASS narrow view, direct folder import and quick analysis');
};
