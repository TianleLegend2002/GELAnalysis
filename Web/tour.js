'use strict'
// An independent, offline walkthrough. A native HTML dialog keeps the live
// workspace mounted (including file handles, current selection and unsaved edits).
const GuidedTour=(()=>{
 let armed=false,host=null,session=null,lesson=0,example=null,answer=-1
 let previous=null,auto=false,loading=false,serial=0,watch=null,frame=0
 const active=()=>!!host?.open
 const at=q=>host?.querySelector(q)
 // A restored project can still be drawing its results when 'project'
 // arrives. Wait for that work to finish, then disconnect the one-use observer.
 let startupWatch=null
 function configure(show){
  startupWatch?.disconnect()
  armed=show&&!active()
  if(armed){
   startupWatch=new MutationObserver(()=>queueMicrotask(maybeStart))
   startupWatch.observe($('#compute'),{childList:true})
  }
 }
 const blocked=()=>!P||working||exportingNow||modal||studio.job||studio.comparing||
  CountSpace.pending()||$('#overlay').firstElementChild||$('#progress').firstElementChild
 const maybeStart=()=>{if(armed&&!blocked())start(true)}
 const marker=()=>example.points.reduce((a,b)=>a.value>b.value?a:b)
 const button=(action,body,css='',extra='')=>`<button type="button" data-tour="${action}" class="${css}" ${extra}>${body}</button>`
 const next=(caption)=>button('next',esc(caption)+icon('right',15),'tour-primary')
 const back=()=>button('back',icon('left',14)+t('上一步','Back'),'tour-link')
 function start(initial=false){
  if(active())return
  if(blocked()){
   if(!initial)toast(t('完成当前操作后，再打开新手引导。','Finish the current action before opening the tour.'))
   return
  }
  startupWatch?.disconnect();startupWatch=null
  const acknowledge=armed;armed=false
  previous=document.activeElement
  auto=initial
  session=CountSpace.practice()
  const dlg=document.createElement('dialog')
  host=dlg;dlg.id='guidedTour';dlg.setAttribute('aria-labelledby','tourTitle')
  dlg.setAttribute('aria-describedby','tourText')
  dlg.addEventListener('cancel',e=>{e.preventDefault();close()})
  dlg.addEventListener('close',()=>{if(dlg===host)close()})
  dlg.addEventListener('click',click)
  document.body.append(dlg)
  try{
   dlg.showModal()
   display(1)
   watch=new ResizeObserver(schedule)
   watch.observe(dlg);watch.observe($('#root .side'));watch.observe(at('.tour-panel'))
   window.addEventListener('resize',schedule)
   window.addEventListener('keydown',keys,true)
   $('#tooltip').style.display='none';$('#drop').textContent=''
   syncWindowState()
   // Only acknowledge a genuinely displayed dialog. A renderer reload, project
   // change, closed window or explicit skip must not launch it a second time.
   if(acknowledge)bridge('tourShown')
  }catch(e){fail(e)}
 }
 function close(){
  if(!host)return
  const el=host,origin=previous
  host=null;session=null;example=null;answer=-1;lesson=0;loading=false;previous=null
  ++serial
  cancelAnimationFrame(frame);frame=0;watch?.disconnect();watch=null
  window.removeEventListener('resize',schedule)
  window.removeEventListener('keydown',keys,true)
  if(el.open)el.close()
  el.remove()
  syncWindowState()
  if(!focusControl(origin))focusControl($('#root .workspace .on'))
 }
 function fail(e){
  close()
  console.warn('GELAnalysis tour',e?.name||'Unavailable')
  toast(t('新手引导暂时无法显示。你可以从「帮助」重试。','The tour could not open. Try again from Help.'),true)
 }
 function keys(e){
  if(!active()||e.isComposing)return
  // Intercept before workspace handlers, including shortcuts and F1.
  e.stopImmediatePropagation()
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab'){
   const stops=Array.from(host.querySelectorAll('button:not(:disabled):not([tabindex="-1"])'))
    .filter(b=>!b.closest('[inert]')&&b.getClientRects().length)
   if(!stops.length)return
   const i=stops.indexOf(document.activeElement)
   const n=i===-1?(e.shiftKey?stops.length-1:0):(i+(e.shiftKey?-1:1)+stops.length)%stops.length
   e.preventDefault();stops[n].focus({preventScroll:true});return
  }
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='ArrowLeft'&&lesson>1){e.preventDefault();display(lesson-1);return}
  if(e.key==='ArrowRight'&&lesson<6){e.preventDefault();advance();return}
  if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(lesson===6)close();else advance()}
 }
 // The preview is built from the same controls and chart as the count workspace.
 // It is inert, contains no file pickers and never registers workspace actions.
 function scene(){
  if(lesson===1||lesson===6)return ''
  const pane=lesson===2?session.intro():session.display()
  const menu=lesson!==5?'':`<div class="tour-menu dialog narrow">
    <div class="dialogheader"><h2>${t('导出多样本结果','Export count results')}</h2>${icon('close',16)}</div>
    <div class="dialogbody">${session.exportOptions()}</div></div>`
  return `<div class="tour-scene main"><header class="topbar"><div class="breadcrumb">
    ${icon('folder',17)}${t('本机','Local')}${icon('right',14)}<strong>${CountSpace.title()}</strong>
   </div><div class="actions">${ib('contextHelp','help')}${btn('export','up',t('导出','Export')+icon('more',13))}<span class="appearance-slot"></span></div></header>
   <div class="scroll"><div class="page">${pane}</div></div></div>${menu}`
 }
 function feedback(){
  const p=example.points,peak=marker(),chosen=p[answer]
  const correct=chosen===peak
  const feedback=!chosen?'':correct?
   t(`答对了。${peak.round} 最高，前十项占这一轮总计数的 ${peak.label}。`,`Correct. At ${peak.label}, ${peak.round} has the highest top-ten share.`):
   t(`${chosen.round} 是 ${chosen.label}。还有更高的点，再试一次。`,`${chosen.round} is ${chosen.label}. Look for a higher point and try again.`)
  return feedback
 }
 function questions(){
  const options=example.points.map((r,i)=>button('round',esc(r.round),'',`data-index="${i}" aria-label="${r.round}, ${r.label}" aria-pressed="${i===answer}"`)).join('')
  return `<div class="tour-options" role="group" aria-labelledby="tourTitle">${options}</div>
    <div class="tour-feedback" role="status" aria-live="polite">${esc(feedback())}</div>`
 }
 function copy(){
  if(lesson===1)return [t('从「多样本分析」开始','Start with Count matrices'),
   t('点左侧橙框里的「多样本分析」。我们用内置的 44 个样本看一张图，再练习导出 Excel。','Click Count matrices in the sidebar. Read a chart from 44 built-in samples, then try exporting to Excel.'),
   t('不用选文件，也不会改变你正在做的项目。','No files needed. Your current project stays untouched.'),t('下一步','Next')]
  if(lesson===2)return [t('载入 44 个样本','Load the 44 samples'),
   t('点右上角的「载入示例」。中间两处「选择文件」都可以跳过。','Click Load example at the top right. Leave both file pickers empty.'),
   t('示例会把这 44 个样本分成 11 组。每一组叫作一个「系列」。','The 44 samples are grouped into 11 series.'),t('载入示例','Load example')]
  if(lesson===3)return [t('哪一轮的占比最高？','Which round has the highest share?'),
   t('看第 1 组的「前十项占比」。点折线上最高的蓝点，或在下面选它对应的轮次。','Look at Top-ten share for series 1. Click the highest blue point or choose its round below.'),
   t('每轮计数最高的 10 项加起来，再除以这一轮的总计数，就是前十项占比。','The top-ten share is the sum of the ten largest counts divided by the total for that round.'),t('练习导出','Try exporting')]
  if(lesson===4)return [t('点右上角的「导出」','Click Export at the top right'),
   t('屏幕上只显示第 1 组。下一步，我们把全部 44 个样本的数据和当前这张图放进同一份 Excel。','The chart shows series 1. You can export all 44 samples and this chart together in one workbook.'),
   t('多样本结果不会自动存为项目。退出或重新导入前，记得先导出。','Count matrices are temporary. Export before quitting or starting a new import.'),t('打开导出菜单','Open export menu')]
  if(lesson===5)return [t('选 Excel 工作簿','Choose the Excel workbook'),
   t('点「全部样本 · 44」下面的第一行「Excel 工作簿与当前图形」。','Under All samples · 44, select the first row, Excel with current chart.'),
   t('这是练习。点这一行只会预览结果，不会自动写入文件。','This is a practice run. Selecting the row previews the result without writing a file.'),t('预览结果','Preview result')]
  return [t('练习完成','You finished the tour'),
   t('打开工作簿后，在「样本分布」里看全部 44 个样本，在「插图」里找刚才的图。','In the workbook, open Distributions for all 44 samples and Figures for the chart.'),
   t('需要重看时，点「帮助」里的「新手引导」。','Replay this walkthrough from Help → Guided tour.'),'']
 }

 function card(){
  const [title,body,tip,continueAs]=copy(),done=lesson===6
  const ok=lesson===3&&example.points[answer]===marker()
  const changeLang=auto&&lesson===1?button('introLang',icon('globe',13)+t('English','中文'),'tour-link','title="Language · 语言"'):''
  const skip=button('exit',done?icon('close',17):t('跳过引导','Skip tour'),'tour-skip',`aria-label="${done?t('关闭','Close'):t('跳过引导','Skip tour')}"`)
  const top=`<div class="tour-top"><span>${done?icon('check',16):icon('play',14)}${t('新手引导','Guided tour')}　${Math.min(lesson,5)} / 5</span>${changeLang}${skip}</div>`
  const progress=`<div class="tour-track" aria-hidden="true">${[1,2,3,4,5].map(i=>`<i class="${i<=lesson?'past':''}"></i>`).join('')}</div>`
  const quiz=lesson===3?questions():''
  const foot=done?button('save',icon('down',15)+t('另存示例 Excel…','Save sample Excel…'),'btn')+
      button('exit',t('返回工作区','Return to workspace'),'tour-primary'):
    (lesson>1?back():`<small>${t('按 Esc 退出','Esc to exit')}</small>`)+
    (lesson===3&&!ok?'':next(continueAs))
  const table=done?`<div class="tour-table">
   <table><thead><tr>${[t('样本','Sample'),t('轮次','Round'),t('前十项占比','Top-ten share')].map(x=>`<th>${x}</th>`).join('')}</tr></thead>
   <tbody>${example.points.map(p=>`<tr class="${p===marker()?'tour-peak':''}"><td>${esc(p.sample)}</td><td>${esc(p.round)}</td><td>${esc(p.label)}</td></tr>`).join('')}</tbody></table>
   <small>${t('示例工作簿节选，已换算为百分比。仅在另存时生成文件。','Sample rows shown as percentages. A file is created only if you save it.')}</small></div>`:''
  return `<section class="tour-panel ${ok?'tour-ok':''}" aria-label="${t('本步说明','Instructions')}">
   ${top}${progress}<h2 id="tourTitle" tabindex="-1">${esc(title)}</h2>
   <p id="tourText">${esc(body)}</p>${quiz}${table}
   <p class="tour-tip">${esc(tip)}</p><div class="tour-bottom">${foot}</div>
   <div class="tour-error" role="alert"></div></section>`
 }
 function display(n){
  if(!host||n<1||n>6)return
  ++serial;loading=false;lesson=n
  host.dataset.step=n
  const view=document.createElement('div')
  view.className='tour-preview';view.inert=true
  view.setAttribute('aria-hidden','true')
  view.innerHTML=scene()
  // No duplicate IDs or data-go selectors from the preview may shadow a
  // live form, its file input, the export dialog or a global shortcut.
  for(const el of view.querySelectorAll('[id],[data-go]')){
   if(el.dataset.go)el.dataset.preview=el.dataset.go
   el.removeAttribute('id');el.removeAttribute('data-go')
  }
  if(n===2)view.querySelector('[data-preview="export"]').disabled=true
  const targetLabel=['',CountSpace.title(),t('载入示例 · 44 个样本','Load example · 44 samples'),'',
   t('导出','Export'),t('Excel 工作簿与当前图形','Excel with current chart')][n]
  host.replaceChildren(view)
  if(n!==6)host.insertAdjacentHTML('beforeend',n===3?'<div class="tour-spot" aria-hidden="true"></div>':
    button('target','','tour-spot',`aria-label="${esc(targetLabel)}"`))
  if(n===3)example.points.forEach((pt,i)=>host.insertAdjacentHTML('beforeend',
   button('round','','tour-dot',`data-index="${i}" tabindex="-1" aria-hidden="true" title="${pt.round} · ${pt.label}"`)))
  host.insertAdjacentHTML('beforeend',card()+appearanceControls(true))
  if(watch){watch.disconnect();watch.observe(host);watch.observe($('#root .side'));watch.observe(at('.tour-panel'))}
  position()
  at('#tourTitle').focus({preventScroll:true})
 }
 function schedule(){
  if(!frame&&active())frame=requestAnimationFrame(()=>{frame=0;try{position()}catch(e){fail(e)}})
 }
 function place(el,x,y,w,h){
  el.style.left=x+'px';el.style.top=y+'px'
  if(w!=null)el.style.width=w+'px'
  if(h!=null)el.style.height=h+'px'
 }
 function position(){
  if(!active())return
  const W=host.clientWidth,H=host.clientHeight
  const panel=at('.tour-panel'),spot=at('.tour-spot')
  const offset=$('#root .side').getBoundingClientRect().right
  const stage=at('.tour-scene')
  if(stage)stage.style.left=offset+'px'
  // Only the copy within the modal is interactive. Align it with the
  // regular toolbar and reserve the same space in every practice scene.
  const anchor=(at('.appearance-slot')||$('#root .topbar .quick-appearance')).getBoundingClientRect()
  place(at('.quick-appearance'),anchor.left,anchor.top)
  const pw=panel.offsetWidth,ph=panel.offsetHeight,gap=24
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
  const where=(x,y)=>place(panel,Math.round(clamp(x,15,W-pw-15)),Math.round(clamp(y,42,H-ph-14)))
  if(lesson===6){where((W-pw)/2,(H-ph)/2);return}
  let r,edge=5
  if(lesson===1){
   r=$('#root .workspace [data-val="batch"]').getBoundingClientRect()
   where(r.right+gap+10,r.top+r.height/2-ph*.54)
  }else if(lesson===2||lesson===4){
   r=at(lesson===2?'[data-preview="batchAction"][data-val="demo"]':'[data-preview="export"]').getBoundingClientRect()
   // Keep the trailing edges of the card and the target aligned.
   where(r.right-pw+5,r.bottom+gap)
  }else if(lesson===3){
   const plot=at('.cb-plot').getBoundingClientRect(),legend=at('.cb-legend').getBoundingClientRect()
   const right=plot.left+plot.width*.507
   r={left:plot.left,top:legend.top,right,width:right-plot.left,height:plot.bottom-legend.top}
   where(right+gap,r.top+r.height*.5-ph*.5)
   const points=at('.cb-plot svg').querySelectorAll('circle')
   const spots=host.querySelectorAll('.tour-dot')
   points.forEach((dot,i)=>{
    const {x,y,width,height}=dot.getBoundingClientRect()
    place(spots[i],x+width*.5-19,y+height*.5-19)
    spots[i].classList.toggle('chosen',answer===i)
   })
  }else{
   const menu=at('.tour-menu'),mw=Math.min(510,W-pw-2*gap-26)
   menu.style.width=mw+'px'
   const x=(W-pw-mw-gap)/2
   place(menu,x,Math.max(42,(H-menu.offsetHeight)/2))
   r=at('[data-preview="download"][data-val="xlsx"]').getBoundingClientRect()
   where(x+mw+gap,r.top+r.height/2-ph*.45)
  }
  edge=Math.min(edge,Math.max(0,r.top-4))
  place(spot,r.left-edge,r.top-edge,r.width+edge*2,r.height+edge*2)
  panel.style.setProperty('--tip-y',clamp(r.top+r.height*.5-panel.offsetTop,25,ph-25)+'px')
 }
 function choose(i){
  if(lesson!==3||!example.points[i])return
  answer=i
  const ok=example.points[i]===marker()
  const panel=at('.tour-panel')
  panel.classList.toggle('tour-ok',ok)
  at('.tour-feedback').textContent=feedback()
  host.querySelectorAll('.tour-options button').forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)))
  at('.tour-bottom').innerHTML=back()+(ok?next(copy()[3]):'')
  position()
  focusControl(ok?at('[data-tour="next"]'):at(`.tour-options button[data-index="${i}"]`))
 }
 async function advance(){
  if(!active()||loading||lesson>5)return
  if(lesson===3&&example.points[answer]!==marker()){
   at('.tour-feedback').textContent=t('先选一轮，再继续。','Choose a round first.')
   focusControl(at('.tour-options button'));return
  }
  const ticket=serial
  try{
   if(lesson===2){
    loading=true
    at('.tour-panel').setAttribute('aria-busy','true')
    at('.tour-error').textContent=''
    const nextButton=at('[data-tour="next"]')
    nextButton.disabled=true;nextButton.textContent=t('载入中…','Loading…')
    const data=await session.example(()=>ticket===serial)
    if(ticket!==serial)return
    if(!data||data.samples!==44||data.groups!==11||data.points.length!==4)throw Error('Sample unavailable')
    example=data;answer=-1
   }
   display(lesson+1)
  }catch(e){
   if(ticket!==serial)return
   if(lesson!==2){fail(e);return}
   display(2)
   at('.tour-error').textContent=t('示例未能载入。请重试，或点「跳过引导」进入工作区。','Could not load the example. Retry or skip to enter the workspace.')
   position()
  }
 }
 function click(e){
  e.stopPropagation()
  const b=e.target.closest('[data-tour]')
  if(!b||b.disabled)return
  const k=b.dataset.tour
  if(k==='exit'){close();return}
  if(k==='next'||k==='target'){advance();return}
  if(k==='back'){display(lesson-1);return}
  if(k==='round'){choose(+b.dataset.index);return}
  if(k==='lang'||k==='theme'||k==='introLang'){
   if(loading)return
   switchInterface(k==='introLang'?'lang':k,'',true)
   display(lesson)
   focusControl(at('[data-tour="'+k+'"]'))
   return
  }
  if(k==='save'&&lesson===6){
   const sample=session
   close()
   sample.saveExample().catch(notifyError)
  }
 }
 return {active,start,close,configure,maybeStart}
})()
