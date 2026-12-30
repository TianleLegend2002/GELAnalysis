'use strict'
// Only local renderer input and output tests. Native panels are tested separately.
const { chromium }=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'..'),web=path.resolve(process.argv[2]||path.join(root,'Web'))
const samples=path.join(root,'Examples/Count-tables')
const sample=(name,text)=>({name,mimeType:'text/csv',buffer:Buffer.from(text)})
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.GEL_CHROME||undefined})
 try{
  const p=await browser.newPage({viewport:{width:950,height:620}})
  p.setDefaultTimeout(4500)
  const errors=[],external=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',req=>{if(/^https?:/.test(req.url()))external.push(req.url())})
  await p.addInitScript(()=>{
    window.__messages=[]
    window.webkit={messageHandlers:{desktop:{postMessage:m=>window.__messages.push(m)}}}
  })
  await p.goto(pathToFileURL(path.join(web,'index.html')).href)
  await p.evaluate(()=>{lang='zh';P={id:'demo',name:'private_dummy',demo:true,entries:[],notices:[],metadata:[],plan:{},flows:[]};page='batch';shell()})
  const cmd=(id,go='batchAction')=>p.locator(`[data-go="${go}"][data-val="${id}"]`).first().click()
  const pick=async files=>{
   const choosing=p.waitForEvent('filechooser')
   await cmd('pick')
   const picker=await choosing
   assert(picker.isMultiple())
   await picker.setFiles(files)
  }
  const load=async()=>{
   await cmd('load')
   await p.waitForFunction(()=>!CountSpace.pending())
  }
  const ok=()=>p.evaluate(()=>CountSpace.ready())
  const out=async type=>{
   await p.locator('.topbar [data-go=export]').click()
   await cmd(type,'download')
   await p.waitForFunction(()=>window.__messages.some(q=>q.cmd==='save'))
   const q=await p.evaluate(()=>window.__messages.splice(0).find(q=>q.cmd==='save'))
   assert(q.batch&&!q.text.includes('private_dummy'))
   return q
  }
  const clear=async()=>{await cmd('clear');await cmd('reset')}
  await pick([path.join(samples,'D_44_table.csv')])
  await p.setInputFiles('#cb-meta',path.join(samples,'D_44_ledger.csv'))
  await load();assert(await ok())
  assert.equal((await out('ledger')).text.replace(/^\uFEFF/,'').trim(),fs.readFileSync(path.join(samples,'D_44_ledger.csv'),'utf8').trim())
  await p.locator('#cb-axis').selectOption('entropy')
  await p.locator('#cb-group').selectOption('10')
  await p.keyboard.press('F1')
  await p.locator('.helpDrawer').waitFor()
  assert(await p.evaluate(()=>bookState.topic==='batch'))
  await p.keyboard.press('Escape')
  await p.locator('.helpDrawer').waitFor({state:'hidden'})
  assert.equal(await p.locator('#cb-group').inputValue(),'10')
  await p.locator('.topbar [data-go=lang]').click()
  assert.equal(await p.locator('#cb-axis').inputValue(),'entropy')
  await p.locator('.topbar [data-go=toggleTheme]').click()
  const dims=()=>p.evaluate(()=>Array.from(document.querySelectorAll('.side,.page,.cb,.cb-plot,#root,.cb-head,.cb-start,.cb-kpis,.cb-legend')).filter(v=>v.scrollWidth>v.clientWidth+2||v.classList.contains('side')&&v.scrollHeight>v.clientHeight+2).map(v=>[v.className,v.clientWidth,v.scrollWidth,v.clientHeight,v.scrollHeight]))
  assert.deepEqual(await dims(),[])
  await clear()
  await pick([sample('one.csv','A01\n1'),sample('two.csv','A01\n2')]);await load()
  assert(!(await ok()))
  assert.match(await p.locator('.cb-problem').innerText(),/repeat/)
  assert(await p.locator('.topbar [data-go=export]').isDisabled())
  await pick([sample('one.csv','A01\n1'),sample('two.csv','A02\n2\n1')]);await load();assert(await ok())
  assert.equal(await p.locator('#cb-group').count(),0)
  await p.locator('#cb-axis').selectOption('collision')
  const raw=JSON.parse((await out('json')).text)
  assert.equal(raw.entries.length,2);assert.equal(raw.entries[0].collision,null)
  await clear()
  const sources=Array.from({length:8},(_,k)=>sample('s'+k+'.csv',Array.from({length:64},(_,j)=>'A'+(64*k+j)).join(',')+'\n'+Array(64).fill('1').join(',')+'\n'))
  await pick(sources);await load();assert(await ok())
  await cmd('after')
  assert((await p.locator('.cb-table').innerText()).includes('A15'))
  assert.equal((await out('csv')).text.trim().split('\n').length,513)
  assert.deepEqual(await dims(),[])
  await clear()
  await pick([sample('one.csv','row,A01,A02\ntotal,10,12\n1,6,5\n2,4,7')])
  await p.setInputFiles('#cb-meta',sample('registry.csv','sample,library,target,series,round,stage,span,total,sha256\nA01,B1,T1,A1,1,S1,,11,\nA02,B1,T1,A1,2,S1,,12,\n'))
  await load()
  assert(!(await ok()));assert.match(await p.locator('.cb-problem').innerText(),/ledger total/)
  await cmd('dropLedger');await load();assert(await ok())
  assert.equal(JSON.parse((await out('json')).text).entries[0].total,10)
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log('PASS file input, optional ledger, round trip, two languages, 950x620, F1, isolation, invalid / replaced inputs, 8 files / 512 samples, no external requests')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

