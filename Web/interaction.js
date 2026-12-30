'use strict'
// Keep modal focus on the topmost layer and return to the invoking control.
const focusLayers=['#modal','#overlay','#progress']
const returnTo=new Map()
function activeLayer(){
 return focusLayers.slice().reverse().map($).find(box=>box.firstElementChild)||$('#root')
}
function openingLayer(id){
 const host=$(id)
 if(!host.firstElementChild) returnTo.set(id,document.activeElement)
}
function focusControl(node){
 if(!node?.isConnected||node.closest('[inert]')||node.disabled||!node.getClientRects().length)return false
 node.focus({preventScroll:true})
 return document.activeElement===node
}
function syncLayers(id){
 const active=activeLayer(),here=$(id)
 for(const box of [$('#root'),...focusLayers.map($)])box.inert=box!==active
 $('#compute').inert=active.id!=='root'
 if(!here.firstElementChild){
  const origin=returnTo.get(id)
  returnTo.delete(id)
  if(focusControl(origin))return
 }
 if(active!==here&&active.contains(document.activeElement))return
 if(active.id==='root'){
  if(!active.contains(document.activeElement))focusControl($('.side [aria-current="page"]'))
  return
 }
 const dlg=active.querySelector('[role=dialog]')
 if(!dlg)return
 dlg.tabIndex=-1
 const first=dlg.querySelector('.confirmDiscard [data-go=endOverlay].btn,#rename,#secret')
 if(!focusControl(first))focusControl(dlg)
}
function lockTab(e){
 const layer=activeLayer()
 if(layer.id==='root')return
 const stops=Array.from(layer.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]'))
  .filter(el=>el.tabIndex>=0&&!el.disabled&&el.getClientRects().length&&!el.closest('[inert]')&&getComputedStyle(el).visibility!=='hidden')
 const pos=stops.indexOf(document.activeElement)
 if(pos===-1||e.shiftKey&&pos===0||!e.shiftKey&&pos===stops.length-1){
  e.preventDefault()
  focusControl(e.shiftKey?stops.at(-1):stops[0])
 }
}
function finishSetup(){
 bridge('clear')
 pendingFiles=[];canUndoFiles=false;templateData=null;previewData=null
 closeDialog()
}
function setupHasChanges(){
 return modal==='new'&&!!(pendingFiles.length||canUndoFiles||templateData||$('#creation')?.dataset.dirty||$('#codeMap')?.value.trim())
}
// The native window only needs state flags. Never persist or pass draft contents.
let lastWindowState=''
function syncWindowState(){
 const busy=!!(working||exportingNow||studio.job||studio.comparing||CountSpace.pending())
 const state=busy?'busy':setupHasChanges()?'setup':'idle'
 const drop=!busy&&!document.querySelector('#guidedTour[open]')&&(modal==='new'||(!modal&&page!=='batch'))&&!$('#overlay').firstElementChild
 if(lastWindowState===state+drop)return
 lastWindowState=state+drop
 bridge('windowState',state,{drop})
}
const stateObserver=new MutationObserver(syncWindowState)
for(const box of [...focusLayers,'#compute'])stateObserver.observe($(box),{childList:true})
for(const event of ['input','change','click'])document.addEventListener(event,()=>queueMicrotask(syncWindowState),true)
function guardSetup(go,v){
 if(!setupHasChanges())return false
 overlay(t('放弃本次设置？','Discard this setup?'),'',
  btn('endOverlay','',t('继续编辑','Keep editing'),'btn')+
  btn('confirmLeave','',t('放弃','Discard'),'btn danger',go==='page'?v:''),'narrow confirmDiscard')
 return true
}

// A field owns its message, including the link exposed to screen readers.
function clearProblem(){
 const old=$('#fieldProblem')
 if(!old)return
 const field=document.getElementById(old.dataset.for)
 field?.removeAttribute('aria-invalid')
 if(field?.getAttribute('aria-describedby')===old.id)field.removeAttribute('aria-describedby')
 old.remove()
}
function fieldProblem(id,message){
 clearProblem()
 const field=document.getElementById(id)
 if(!field)throw Error(message)
 const details=field.closest('details')
 if(details)details.open=true
 if(!field.getClientRects().length)throw Error(message)
 const line=document.createElement('span')
 line.id='fieldProblem';line.dataset.for=id;line.setAttribute('role','alert')
 line.textContent=message
 field.setAttribute('aria-invalid','true')
 field.setAttribute('aria-describedby',line.id)
 const owner=field.closest('.source-row')||field
 owner.after(line)
 field.scrollIntoView({block:'center',behavior:'instant'})
 focusControl(field)
 const panel=$('.wizard .dialogbody')
 if(panel&&panel.contains(field)){
  panel.dataset.jump=field.closest('.form-block')?.id.slice(-1)||'1'
  panel.dataset.position=panel.scrollTop
  syncFormTabs()
 }
 throw Object.assign(Error(message),{fieldShown:true})
}
function editingField(e){
 if(e.target.closest('#creation'))$('#creation').dataset.dirty='1'
 if(e.target.matches('[aria-invalid=true],#workflow,#tech,#roundKind,#clusterMethod,#qcPreset,#trackMode')||
    e.target.closest('.source-row')||['minLen','maxLen','start','end'].includes(e.target.id))clearProblem()
}
for(const event of ['input','change'])document.addEventListener(event,editingField,true)

function describeControls(container){
 if(!container)return
 for(const row of container.querySelectorAll('tr[data-go]')){
  row.tabIndex=0
  if(row.dataset.go==='chooseCluster')row.setAttribute('aria-selected',String(row.classList.contains('chosen')))
 }
 for(const button of container.querySelectorAll('.choice button,.roundtabs button')){
  button.setAttribute('aria-pressed',String(button.matches('.on,.selected')))
 }
 for(const b of container.querySelectorAll('.side [data-go="page"].on,.guideEntry.isHere'))b.setAttribute('aria-current','page')
 container.querySelector('[data-go=history]')?.setAttribute('aria-keyshortcuts',window.desktop?'Control+L':'Meta+L')
 for(const item of container.querySelectorAll('.workspace [data-go="page"],.setupTabs [data-go="jumpForm"]')){
  const n=item.dataset.go==='page'?links().findIndex(([key])=>key===item.dataset.val)+1:item.dataset.val
  item.setAttribute('aria-keyshortcuts',(window.desktop?'Control+':'Meta+')+n)
 }
}
function redrawWorkspace(){
 const panel=$('.scroll'),y=panel?.scrollTop||0
 const drafts=['question','research','molFilter'].map(id=>[id,document.getElementById(id)?.value])
 shell()
 if($('.scroll'))$('.scroll').scrollTop=y
 for(const [id,raw] of drafts)if(raw!==undefined&&document.getElementById(id))document.getElementById(id).value=raw
}
function panelHelp(){
 if(modal==='new'){guideCommand('guideHelp');return}
 if(modal)return
 if(page==='manual'){$('#guideSearch')?.select();return}
 const topics={overview:'start',round:['clusters','logo'].includes(studio.tab)?'cluster':studio.tab==='modules'?'chem':'round',series:'series',qc:'qc',library:'files',compare:'round',report:'privacy',batch:'batch'}
 openHelp(topics[page]||'start')
}
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.defaultPrevented)return
 if(e.key==='Tab'){lockTab(e);return}
 if(!P||working||exportingNow||$('#overlay').firstElementChild)return
 if(e.key==='F1'&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
  panelHelp()
  e.preventDefault();return
 }
 if((window.desktop?e.ctrlKey:e.metaKey)&&!e.altKey&&!e.shiftKey&&/^[1-8]$/.test(e.key)){
  const controls=modal==='new'?$$('.setupTabs button'):modal?[]:$$('.workspace button')
  const dest=controls[+e.key-1]
  if(!dest||!dest.getClientRects().length)return
  e.preventDefault();dest.click()
  focusControl(modal?dest:$('.workspace .on'));return
 }
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(!(e.target instanceof Element))return
 const row=e.target.closest('tr[data-go]')
 if(row&&row===e.target&&e.key===' '){e.preventDefault();row.click();return}
 const group=e.target.closest('.setupTabs,.roundtabs,.choice')
 if(!group||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 const available=Array.from(group.querySelectorAll('button:not(:disabled)')).filter(b=>b.getClientRects().length)
 if(!available.length)return
 e.preventDefault()
 const index=available.indexOf(e.target)
 const next=e.key==='Home'?0:e.key==='End'?available.length-1:(index+(e.key==='ArrowLeft'?-1:1)+available.length)%available.length
 const action=available[next]
 action.click()
 focusControl(action)
})
// DOM updates replace some buttons. Keep keyboard navigation on the same control.
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-go]')
 if(!b||e.detail!==0)return
 const host=activeLayer(),go=b.dataset.go,val=b.dataset.val||''
 requestAnimationFrame(()=>{
  if(activeLayer()!==host||b.isConnected||host.contains(document.activeElement)&&document.activeElement.tabIndex>=0)return
  focusControl(Array.from(host.querySelectorAll('button[data-go]')).find(n=>n.dataset.go===go&&(n.dataset.val||'')===val))
 })
},true)

