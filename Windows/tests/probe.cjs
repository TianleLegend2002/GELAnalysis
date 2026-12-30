'use strict';
const {app,dialog,Menu}=require('electron');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const temp=process.env.GELSEQ_TEST_HOME,resources=process.env.GELSEQ_RESOURCES;
if(!temp||!resources||!resources.startsWith(temp+path.sep))throw Error('Run release.cjs first.');
app.dock?.hide();
app.setPath('appData',temp);
Object.defineProperty(process,'resourcesPath',{value:resources});
let aboutInfo,shown=0
const setAbout=app.setAboutPanelOptions.bind(app)
app.setAboutPanelOptions=options=>{aboutInfo=options;return setAbout(options)}
app.showAboutPanel=()=>{shown++}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const fail=err=>{console.error(err);app.exit(1)};
dialog.showErrorBox=(_title,message)=>fail(Error(message));
setTimeout(()=>fail(Error('Startup timed out')),25000);
async function inspect(w){
 const js=expr=>w.webContents.executeJavaScript(expr);
 const wait=async expr=>{
  for(let i=0;i<120;i++){if(await js(expr))return;await pause(60)}
  throw Error('Timeout for '+expr+'  '+await js("document.body.innerText.slice(-170)"));
 };
 await wait("typeof P==='object' && !!P && !working");
 assert.equal(w.webContents.getURL(),'gelanalysis://app/index.html');
 const menu=Menu.getApplicationMenu();
 assert(menu.items[0].submenu.items.some(i=>i.accelerator==='Ctrl+N'));
 assert(menu.items[0].submenu.items.some(i=>i.accelerator==='Ctrl+L'));
 const first=process.env.GELSEQ_TEST_RUN==='0'
 const tour=menu.items.flatMap(i=>i.submenu?.items||[]).find(i=>['新手引导','Guided tour'].includes(i.label))
 assert(tour)
 const wantsZh=!first&&process.env.GEL_TOUR_ONLY==='1'
 assert.equal(await js('lang'),wantsZh?'zh':'en')
 assert.equal(await js('document.documentElement.lang'),wantsZh?'zh-Hans':'en')
 assert.equal(tour.label,wantsZh?'新手引导':'Guided tour')
 const about=menu.items.flatMap(i=>i.submenu?.items||[]).find(i=>i.label===(wantsZh?'关于 GELAnalysis':'About GELAnalysis'))
 assert(about)
 assert.equal(aboutInfo.applicationName,'GELAnalysis')
 assert.equal(aboutInfo.applicationVersion,'Beta 1.0')
 assert.equal(aboutInfo.copyright,'© 2026 GELAnalysis')
 assert.equal(await js("$('.sidefoot .app-copyright').textContent"),aboutInfo.copyright)
 about.click();assert.equal(shown,1)
 console.log('PASS packaged sidebar and About action',about.label,aboutInfo.copyright)
 if(first){
  await wait("GuidedTour.active()")
  await js("$('#guidedTour [data-tour=exit]').click();true")
 }else assert.equal(await js("GuidedTour.active()"),false)
 tour.click();await wait('GuidedTour.active()')
 await js("$('#guidedTour .tour-spot').click();$('#guidedTour .tour-spot').click();true")
 await wait("!!$('.tour-options')")
 await js("$$('.tour-options button')[2].click();true")
 assert(await js("$('.tour-feedback').textContent.includes('67.99%')"))
 await js("$('#guidedTour [data-tour=next]').click();$('#guidedTour .tour-spot').click();$('#guidedTour .tour-spot').click();true")
 assert(await js("$('.tour-peak').textContent.includes('M03')"))
 await js("$('#guidedTour [data-tour=exit]').click();true")
 if(process.env.GEL_TOUR_ONLY==='1'){
  assert.equal(await js("lang"),first?'en':'zh')
  assert.equal(await js("document.documentElement.dataset.mode"),first?'light':'dark')
  assert(await js("!CountSpace.ready()&&!GuidedTour.active()"))
  await js("command('page','manual');command('manualTopic','start');true")
  await wait("$$('.guideContent img').length>0&&$$('.guideContent img').every(x=>x.naturalWidth>0)")
  assert(await js("$('.topbar [data-go=onboarding]')!==null&&book().length===15"))
  await js("$('.topbar [data-go=onboarding]').click();true")
  assert(await js("GuidedTour.active()"))
  await js("$('#guidedTour [data-tour=exit]').click();true")
  if(first){
   await js("$('.topbar [data-go=lang]').click();$('.topbar [data-go=toggleTheme]').click();true")
   await wait("lang==='zh'&&document.documentElement.dataset.mode==='dark'")
   await pause(250)
   assert(Menu.getApplicationMenu().items.some(i=>i.label==='帮助'))
  }
  console.log('PASS unmodified Windows archive, menu, first-launch state, demo, quiz, replay, guide images',process.env.GELSEQ_TEST_ARCH)
  app.exit(0);return
 }
 if(process.env.GELSEQ_TEST_RUN==='0'){
  assert.equal(await js('P.entries.reduce((n,e)=>n+e.reads,0)'),24232);
  await js("command('fixture')");
  await wait("templateData?.candidates?.length && !working && lang==='en'");
  await js("command('preview')");
  await wait("previewData?.flow?.records===6 && !working");
  await js("document.querySelector('#projectName').value='GELAnalysis 测试';command('run')");
  await wait("!P.demo && !working");
  assert.equal(await js('P.entries.length'),2);
  await wait("studio.result?.total===3&&!studio.job")
  assert.equal(await js("studio.result.rows.length"),2)
  assert.equal(await js("P.entries.reduce((a,b)=>a+Number(!!b.tally),0)"),2)
  await js("command('history');command('pin',P.id);true")
  await wait("recents[0].pinned===true")
  await js("command('close');true")
  fs.writeFileSync(path.join(temp,'first-id'),await js('P.id'));
  console.log('PASS x64 archive first launch, menu, full demo, isolated analysis, persistent project');
 }else{
  assert.equal(await js('P.id'),fs.readFileSync(path.join(temp,'first-id'),'utf8'));
  assert.equal(await js('P.name'),'GELAnalysis 测试');
  assert.equal(await js('lang'),'en');
  assert.equal(await js('recents[0].pinned'),true);
  assert.equal(await js('P.entries[0].reads'),2);
  await wait("studio.result?.total===3&&!studio.job")
  assert.equal(await js("studio.result.rows.length"),2)
  await js("command('demo')");
  await wait("P.id==='demo' && !working && P.entries.length===6");
  console.log('PASS arm64 archive restart, restored project, English preference and bundled samples');
 }
 await js("command('page','manual');command('manualTopic','start');true")
 await wait("$$('.guideContent img').length>0&&$$('.guideContent img').every(x=>x.naturalWidth>0)")
 assert.equal(await js('book().length'),15)
 await js("command('manualTopic','privacy');true")
 await wait("$$('.guideContent img').some(x=>x.src.includes('projects.png')&&x.naturalWidth>0)")
 assert(await js("$('.guideContent').textContent.includes('Ctrl+L')&&!$('.guideContent').textContent.includes('⌘')"))
 await js("command('guideAction','history');true")
 await wait("!!$('#projectQuery')&&!!$('#projectList [data-go=pin]')")
 await js("command('close');command('manualTopic','start');true")
 assert.equal(await js("$$('.guideContent [data-go=manualZoom]').length>0"),true)
 await js("command('page','series');command('demoCompare','peptide');true")
 await wait("studio.compare?.rows.length===10&&!studio.comparing")
 assert.deepEqual(await js("studio.compare.totals"),[4264,6191,7565])
 await js("command('seriesChart','heat');true")
 assert.equal(await js("document.querySelectorAll('.publication').length"),1)
 await js("command('new');$('#tech').value='DEL';updatePlatform();$('#roundKind').value='small';updateKind();command('editChem');true")
 await wait("!!editor")
 assert(await js("getChem().canonical('OCC')===getChem().canonical('CCO')"))
 await js("command('elements');true")
 assert.equal(await js("$$('#elementGrid button').length"),118)
 console.log('PASS bundled manual, decoded project, comparison chart and DEL drawing in unmodified archive')
 app.exit(0);
}
app.once('browser-window-created',(_,w)=>{
 w.show=()=>{};
 w.webContents.setBackgroundThrottling(false);
 w.webContents.once('did-finish-load',()=>inspect(w).catch(fail));
});
require(path.join(resources,'app.asar','main.cjs'));
