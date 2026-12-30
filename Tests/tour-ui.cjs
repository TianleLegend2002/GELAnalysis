'use strict'
// Usage: GEL_CHROME=/path/to/Chrome node Tests/tour-ui.cjs /tmp/qa [Web]
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const dir=path.resolve(process.argv[2]),web=path.resolve(process.argv[3]||path.join(__dirname,'../Web'))
fs.mkdirSync(dir,{recursive:true})
const project=process.env.GEL_DEMO?JSON.parse(fs.readFileSync(process.env.GEL_DEMO,'utf8')):
 {id:'demo',demo:true,name:'Test only',entries:[],plan:{},metadata:[],notices:[],flows:[],created:1}
const forbidden=[],errors=[]
;(async()=>{
 const browser=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.GEL_CHROME||undefined,
 args:['--disable-background-networking','--disable-sync','--disable-extensions','--disable-component-update','--no-first-run']})
 try{
  const p=await browser.newPage({viewport:{width:1330,height:864},offline:true,locale:'zh-CN',deviceScaleFactor:1})
  p.setDefaultTimeout(4000)
  p.on('request',r=>{if(/^https?:/.test(r.url()))forbidden.push(r.url())})
  p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)})
  p.on('console',e=>{if(['error','warning'].includes(e.type()))console.log('renderer',e.text().slice(0,130))})
  await p.route(/^https?:/,r=>r.abort())
  await p.addInitScript(win=>{
   window.recorded=[]
   if(win)window.desktop={send:m=>recorded.push(m),listen:fn=>{window.deliver=fn}}
   else window.webkit={messageHandlers:{desktop:{postMessage:m=>recorded.push(m)}}}
  },fs.existsSync(path.join(web,'windows.js')))
  const run=expr=>p.evaluate(expr)
  const loc=q=>p.locator(q),action=k=>loc('[data-tour="'+k+'"]').first().click()
  const step=n=>loc('#guidedTour[open][data-step="'+n+'"]').waitFor({state:'visible'})
  const wait=()=>run(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
  const boot=async(lang='zh',theme='light',showTour=true)=>{
   await p.goto(pathToFileURL(path.join(web,'index.html')).href)
   await p.evaluate(({lang,theme,project,showTour})=>{
    receive('config',{lang,theme,showTour,quick:true,model:'none',styles:''})
    receive('busy',true);receive('recent','[]')
    receive('busy',false);receive('project',JSON.stringify(project))
   },{lang,theme,project,showTour})
   await wait()
   assert.equal(await run(()=>GuidedTour.active()),showTour)
   assert.equal(await loc('.sidefoot .app-copyright').textContent(),'© 2026 GELAnalysis')
   const fits=await run(()=>{
    const line=$('.sidefoot .app-copyright'),r=line.getBoundingClientRect(),side=$('.side').getBoundingClientRect()
    return {shown:r.bottom<=innerHeight+1&&r.left>=0&&r.right<=side.right&&r.top>=$('.sidefoot [data-go=settings]').getBoundingClientRect().bottom-1&&line.scrollWidth<=line.clientWidth+1,height:innerHeight,edge:r.bottom}
   })
   assert(fits.shown,JSON.stringify(fits))
   assert.equal(await run(()=>recorded.filter(m=>m.cmd==='tourShown').length),showTour?1:0)
  }
  async function checkSwitches(inTour){
   await wait()
   const info=await p.evaluate(inTour=>{
    const groups=Array.from(document.querySelectorAll((inTour?'#guidedTour':'#root .topbar')+' .quick-appearance'))
    const row=groups[0],bb=row.getBoundingClientRect()
    const buttons=Array.from(row.querySelectorAll('button'))
    const overlap=buttons.some(b=>{
     const p=b.getBoundingClientRect()
     return p.height<26||p.width<28||b.scrollWidth>b.clientWidth+1||!b.contains(document.elementFromPoint(p.x+p.width/2,p.y+p.height/2))||!b.title||!b.getAttribute('aria-label')
    })
    const old=document.querySelector('.side [data-go=lang],.side [data-go=toggleTheme]')
    const heads=Array.from(document.querySelectorAll('#root .topbar,.tour-scene .topbar')).every(h=>h.scrollWidth<=h.clientWidth+1)
    return {visible:bb.y>0&&bb.bottom<58&&bb.right<=innerWidth&&innerWidth-bb.right<34,correct:!old&&heads&&groups.length===1&&buttons.length===2&&!overlap,box:[bb.x,bb.y,bb.width,bb.height],error:overlap,heads}
   },inTour)
   assert(info.visible&&info.correct,JSON.stringify(info))
  }
  const check=async (name,take=true)=>{
   await checkSwitches(true)
   await p.mouse.move(3,3)
   await wait()
   if(take)await p.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'})
   const info=await run(()=>{
    const g=$('#guidedTour'),pane=g.querySelector('.tour-panel').getBoundingClientRect()
    const ring=g.querySelector('.tour-spot')?.getBoundingClientRect()
    const inside=r=>r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
    const controls=Array.from(g.querySelectorAll('[data-tour]'))
    return {sizes:[innerWidth,innerHeight],panel:[pane.x,pane.y,pane.width,pane.height],spot:ring?[ring.x,ring.y,ring.width,ring.height]:[],
     visible:inside(pane)&&(!ring||inside(ring)),notCovering:!ring||ring.right<=pane.left||pane.right<=ring.left||pane.top>=ring.bottom||pane.bottom<=ring.top,
     cut:controls.filter(b=>!inside(b.getBoundingClientRect())||b.scrollWidth>b.clientWidth+1).map(b=>b.outerHTML.slice(0,57)),
     interaction:controls.every(b=>{const a=b.getBoundingClientRect();return b.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2))}),
     modal:g.matches(':modal'), safe:!g.querySelector('input,[data-go]'),focus:g.contains(document.activeElement),
     drop:recorded.filter(m=>m.cmd==='windowState').at(-1)?.drop}
   })
   const note=name+' '+JSON.stringify(info)
   assert(info.visible&&info.notCovering&&!info.cut.length&&info.modal&&info.safe&&info.focus&&!info.drop&&info.interaction,note)
  }
  for(const [lang,theme,width,height] of [['zh','light',1330,864],['en','dark',950,585],['zh','dark',1024,667],['en','light',1240,858]]){
   await p.setViewportSize({width,height});await boot(lang,theme)
   const key=lang+'-'+width+'-'
   await step(1);await check(key+1)
   await action('theme');await checkSwitches(true)
   assert.notEqual(await run(()=>document.documentElement.dataset.mode),theme)
   await action('theme');assert.equal(await run(()=>document.documentElement.dataset.mode),theme)
   await action('lang');assert.notEqual(await run(()=>document.documentElement.lang),lang==='en'?'en':'zh-Hans')
   await action('introLang');assert.equal(await run(()=>document.documentElement.lang),lang==='en'?'en':'zh-Hans')
   await p.keyboard.press('Meta+8')
   await run(()=>receive('command','new'))
   assert(await run(()=>!modal&&page==='overview'&&GuidedTour.active()))
   await action('target');await step(2);await check(key+2)
   await action('target');await step(3);await check(key+3)
   await loc('.tour-options button').first().click()
   assert.match(await loc('.tour-feedback').innerText(),/24.45%/)
   assert.equal(await loc('[data-tour="next"]').count(),0)
   await loc('.tour-dot').nth(2).click()
   assert.match(await loc('.tour-feedback').innerText(),/67.99%/)
   await check(key+'3b')
   await action('lang');await action('theme')
   assert(await run(()=>!!$('#guidedTour[data-step="3"]')&&$('.tour-feedback').textContent.includes('67.99%')))
   await action('lang');await action('theme');await action('next')
   await step(4);await check(key+4)
   await action('target');await step(5);await check(key+5)
   await action('target');await step(6);await check(key+6)
   assert(await run(()=>!recorded.some(q=>q.cmd==='save')&&!CountSpace.ready()))
   if(lang==='zh'&&width===1330){
    await action('save');await p.waitForFunction(()=>recorded.some(m=>m.cmd==='save'))
    const saved=await run(()=>recorded.find(q=>q.cmd==='save'))
    assert(saved.batch&&saved.format==='xlsx')
    fs.writeFileSync(path.join(dir,'tour-demo.xlsx'),Buffer.from(saved.text,'base64'))
   }else await action('exit')
   assert(await run(()=>!GuidedTour.active()&&page==='overview'&&!CountSpace.ready()))
   await checkSwitches(false)
   const quick=k=>loc('#root .topbar [data-go="'+k+'"]').click()
   await p.screenshot({path:path.join(dir,key+'workspace.png')})
   await loc('#root .quick-appearance').screenshot({path:path.join(dir,key+'controls.png')})
   await quick('lang');await checkSwitches(false);await quick('lang')
   await quick('toggleTheme');await checkSwitches(false);await quick('toggleTheme')
   assert.equal(await run(()=>document.documentElement.dataset.mode),theme)
   assert.equal(await run(()=>document.documentElement.lang),lang==='en'?'en':'zh-Hans')
   await run(()=>command('page','manual'));await checkSwitches(false)
   await p.screenshot({path:path.join(dir,key+'manual.png')})
   await run(()=>command('page','overview'))
   console.log('PASS all steps, language and appearance',lang,theme,width,height)
  }
  // Existing users should see the guide once even if their opening view has
  // work in flight. A hidden draft or a completed import must survive replay.
  await boot('zh','light',false)
  await run(()=>{
   receive('config',{lang:'zh',theme:'light',showTour:true})
   studio.job={pending:true}
   $('#compute').innerHTML='<div></div>'
   GuidedTour.maybeStart()
  })
  await wait()
  assert(!(await run(()=>GuidedTour.active())))
  await run(()=>{studio.job=null;$('#compute').replaceChildren()})
  await step(1);await action('lang');assert.equal(await run(()=>lang),'en')
  await action('lang');assert.equal(await run(()=>lang),'zh')
  await p.keyboard.press('Escape');assert(await run(()=>!GuidedTour.active()))
  await run(()=>receive('project',JSON.stringify(P)));await wait()
  assert(await run(()=>!GuidedTour.active()&&recorded.filter(x=>x.cmd==='tourShown').length===1))
  await run(()=>command('page','manual'))
  await loc('button[data-go=onboarding]').click();await step(1)
  await p.keyboard.press('Enter');await step(2)
  await p.keyboard.press('ArrowLeft');await step(1)
  await p.keyboard.press('ArrowRight');await step(2)
  for(let i=0;i<9;i++)await p.keyboard.press('Tab')
  assert(await run(()=>$('#guidedTour').contains(document.activeElement)))
  await action('exit');assert(await run(()=>page==='manual'&&!GuidedTour.active()))
  console.log('PASS deferred first launch, language, escape, one-time ack, manual toolbar, arrows and focus trap')
  await run(()=>command('page','batch'))
  const sample={name:'practice.csv',mimeType:'text/csv',buffer:Buffer.from("A01,A02\n6,5\n4,7\n")}
  await loc('#cb-files').setInputFiles(sample)
  await p.waitForFunction(()=>document.querySelector('.cb-picker')?.textContent.includes('practice.csv'))
  await run(()=>{window.keepNode=$('#countSpace');receive('command','onboarding')})
  await step(1);await action('next');await action('next');await step(3)
  for(const [width,height] of [[930,570],[1180,700],[1440,590],[1920,730],[1080,790],[1536,864],[2380,1060],[950,620]]){
   await p.setViewportSize({width,height});await check('resize-'+width,false)
   assert(await run(()=>$$('.tour-dot').every((dot,i)=>{
    const a=dot.getBoundingClientRect(),b=$$('#guidedTour .cb-plot svg circle')[i].getBoundingClientRect()
    return Math.abs(a.x+a.width/2-b.x-b.width/2)<1.1&&Math.abs(a.y+a.height/2-b.y-b.height/2)<1.1
   })))
  }
  await p.keyboard.press('Escape')
  assert(await run(()=>!CountSpace.ready()&&window.keepNode===$('#countSpace')&&$('.cb-picker').textContent.includes('practice.csv')))
  await loc('[data-go=batchAction][data-val=load]').click()
  await p.waitForFunction(()=>CountSpace.ready())
  await loc('#cb-axis').selectOption('total')
  await run(()=>{window.savedTable=$('.cb-table').innerText;window.keepNode=$('#countSpace');receive('command','onboarding')})
  await step(1);await action('next');await action('next');await step(3)
  await loc('.tour-options button').nth(2).click();await action('next');await action('target');await action('target')
  await step(6);await action('exit')
  assert(await run(()=>window.savedTable===$('.cb-table').innerText&&window.keepNode===$('#countSpace')&&$('#cb-axis').value==='total'&&CountSpace.ready()))
  assert(await run(()=>!recorded.some(m=>m.cmd==='save')&&$('.cb-kpis').innerText.includes('22')))
  console.log('PASS pending file selection, live 2-column session retained, alignment after 8 resizes; no saves')
  await run(()=>{receive('command','onboarding');window.originalExample=GELMulti.summarizeMany})
  await step(1);await action('next')
  await run(()=>{const el=$('#guidedTour .tour-spot');el.click();GuidedTour.close();receive('command','onboarding')})
  await step(1);await wait()
  assert(await run(()=>!!$('#guidedTour[data-step="1"]')&&recorded.filter(x=>x.cmd==='tourShown').length===1))
  await p.keyboard.press('Escape')
  await run(()=>{command('new');$('#projectName').value='typed text';$('#creation').dataset.dirty='1';receive('command','onboarding')})
  assert(await run(()=>!GuidedTour.active()&&modal==='new'&&$('#projectName').value==='typed text'))
  console.log('PASS rapid exit and replay, unsaved setup protected')

  assert.deepEqual(errors,[]);assert.deepEqual(forbidden,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
