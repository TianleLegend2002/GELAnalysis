'use strict'
// Project management lives outside the analysis workspace. Updating a name or
// pin must not recreate the workspace, reset filters, or start a computation.
let libraryIssues=0,libraryIndexError=false
const byPin=(a,b)=>Number(!!b.pinned)-Number(!!a.pinned)
const normalized=s=>String(s||'').normalize('NFKC').toLowerCase().trim()
const projectTitle=r=>r.name+(r.round?' · '+r.round:'')+(r.date?' · '+when(r.date):'')
function recentLinks(){
 const visible=recents.slice().sort(byPin).slice(0,5)
 const rows=visible.map(r=>`<button data-go="project" data-val="${esc(r.id)}" class="link ${r.id===P.id?'on':''}" title="${esc(projectTitle(r))}">${icon(r.pinned?'pin':'folder',16)}<span class="ell">${esc(r.name)}</span></button>`)
 rows.push(btn('project','tube',t('示例项目','Demo project'),'link '+(P.id==='demo'?'on':''),'demo'))
 return rows.join('')
}
function historyDialog(){
 modal='history'
 const query=t('搜索项目或轮次','Search projects or rounds')
 const search=`<label class="projectSearch">${icon('search',16)}<input id="projectQuery" type="search" aria-label="${query}" placeholder="${query}" autocomplete="off" maxlength="140"></label>`
 const types=[['all',t('全部项目','All projects')],['pin',t('已置顶','Pinned')],['analysis',t('单轮分析','Single round')],['qc',t('仅质控 / 计数表','QC / count tables')]]
 const sorts=[['recent',t('最新创建','Newest first')],['old',t('最早创建','Oldest first')],['name',t('按名称','By name')]]
 const select=(id,title,items)=>`<select id="${id}" aria-label="${title}">${options(items,items[0][0])}</select>`
 const tools=`<div class="libraryTools">${search}${select('projectType',t('项目筛选','Project filter'),types)}${select('projectSort',t('排序','Sort'),sorts)}${ib('refreshProjects','reload',t('刷新列表','Refresh list'))}</div>`
 const footer=`<div class="actions">${btn('project','tube',t('多肽示例','Peptide demo'),'textbtn','demo')}${btn('project','grid',t('DEL 示例','DEL demo'),'textbtn','counts')}</div>${btn('libraryFolder','folder',t('项目文件夹','Projects folder'),'textbtn')}`
 dialog(t('本地项目','Local projects'),tools+`<div id="libraryProblem" role="status"></div><div id="projectList" role="list"></div>`,footer,'libraryPanel')
 listProjects()
 $('#projectQuery').focus()
 bridge('refreshProjects')
}
function listProjects(reset=false){
 const root=$('#projectList')
 if(!root)return
 const terms=normalized(value('projectQuery')).split(/\s+/).filter(Boolean)
 const category=value('projectType'),mode=value('projectSort')
 const rows=recents.filter(r=>{
  if(category==='pin'&&!r.pinned||category==='analysis'&&!r.kind||category==='qc'&&r.kind)return false
  const haystack=normalized([r.name,r.round].join(' '))
  return terms.every(q=>haystack.includes(q))
 })
 const collator=new Intl.Collator(lang==='zh'?'zh-CN':'en',{numeric:true,sensitivity:'base'})
 rows.sort((a,b)=>byPin(a,b)||(mode==='name'?collator.compare(a.name,b.name):mode==='old'?a.date-b.date:b.date-a.date))
 const focused=root.contains(document.activeElement)?document.activeElement.dataset:null
 const scroll=reset?0:root.scrollTop
 const trash=window.desktop?t('移到回收站','Move to Recycle Bin'):t('移到废纸篓','Move to Trash')
 const button=(cmd,ic,title,r)=>ib(cmd,ic,title+' · '+r.name,r.id)
 root.innerHTML=rows.map(r=>`<div class="projectLine ${r.id===P.id?'current':''}" role="listitem">
  <button class="openProject" data-go="project" data-val="${esc(r.id)}" title="${esc(projectTitle(r))}" ${r.id===P.id?'aria-current="true"':''}>${icon(r.kind?'list':'bars',16)}<span class="ell">${esc(r.name)}</span>${r.id===P.id?icon('check',15):''}</button>
  <span class="roundLabel ell">${esc(r.round||'')}</span>
  <div class="projectTools">${button('pin','pin',r.pinned?t('取消置顶','Unpin'):t('置顶','Pin'),r)}${button('rename','edit',t('重命名','Rename'),r)}${button('remove','trash',trash,r)}</div></div>`).join('')||
  `<div class="noProjects">${recents.length?t('无匹配项目','No matching projects'):t('暂无本地项目','No local projects')}</div>`
 const buttons=root.querySelectorAll('[data-go=pin]')
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!rows[i].pinned)))
 const indexWarning=libraryIndexError?t('列表索引无法写入，请检查项目文件夹权限。','Cannot update the index. Check Projects folder permissions.'):''
 const filesWarning=libraryIssues?t(libraryIssues+' 个项目无法读取，请检查项目文件夹。',libraryIssues+' unreadable project file(s). Check the Projects folder.'):''
 $('#libraryProblem').textContent=[filesWarning,indexWarning].filter(Boolean).join(' ')
 root.scrollTop=scroll
 if(focused){
  const next=Array.from(root.querySelectorAll('button')).find(x=>x.dataset.go===focused.go&&x.dataset.val===focused.val)
  if(focusControl(next))next.scrollIntoView({block:'nearest'})
  else focusControl($('#projectQuery'))
 }
}
function renameProject(id=P.id){
 const item=recents.find(r=>r.id===id)
 if(!item)return
 const title=t('更改项目名称','Rename project')
 const form=input('rename','',item.name,'text',`maxlength="100" aria-label="${title}" data-id="${esc(id)}"`)
 overlay(title,form,btn('endOverlay','',t('取消','Cancel'))+btn('submitName','check',t('保存','Save'),'btn primary'),'narrow renamePanel')
 $('#rename').select()
}
function saveName(){
 const el=$('#rename')
 if(!el)return
 if(!value('rename')){try{fieldProblem('rename',t('请输入项目名称','Enter a project name'))}catch(e){notifyError(e)};return}
 if(recents.find(r=>r.id===el.dataset.id)?.name===value('rename')){closeOverlay();return}
 bridge('rename',JSON.stringify({id:el.dataset.id,name:value('rename')}))
}
function onRenamed({id,name}){
 if($('#rename')?.dataset.id===id)closeOverlay()
 if(P.id===id){
  P.name=name
  if(studio.result?.sourceId===id)studio.result.name=name
  if(page!=='manual'&&$('.breadcrumb strong'))$('.breadcrumb strong').textContent=showReportTitle()
 }
 for(const source of studio.beforeDemo?.orders||[])if(source.id===id)source.name=name
 studio.orders.forEach((source,i)=>{
  if(source.id!==id)return
  source.name=name
  if(studio.compare?.sources[i])studio.compare.sources[i].project=name
 })
}
function setRecents(items){
 const previous=recents
 recents=items
 if(!P)return
 const side=$('.history')
 if(side)side.innerHTML=recentLinks()
 if(modal==='history')listProjects()
 const index=new Map(items.map(r=>[r.id,r.name]))
 const changed=items.length!==previous.length||previous.some(o=>index.get(o.id)!==o.name)
 if(!changed)return
 keepComparisonForm()
 const present=r=>r.imported||r.demo||index.has(r.id)
 if(studio.beforeDemo){
  studio.beforeDemo.orders=studio.beforeDemo.orders.filter(present)
  if(!studio.beforeDemo.orders.length)studio.beforeDemo=null
 }
 const kept=studio.orders.filter(present)
 if(kept.length!==studio.orders.length){
  if(studio.comparing)cancelComparison()
  studio.compare=null;studio.orders=kept
 }
 if(page==='series'&&!studio.compare)refreshPage()
}
document.addEventListener('input',e=>{if(e.target.id==='projectQuery')listProjects(true)})
document.addEventListener('change',e=>{if(['projectSort','projectType'].includes(e.target.id))listProjects(true)})
document.addEventListener('keydown',e=>{
 if(modal!=='history'||$('#overlay').firstElementChild||e.isComposing)return
 const search=$('#projectQuery'),items=$$('#projectList .openProject')
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f'){e.preventDefault();search.select();return}
 if(e.target===search&&e.key==='Enter'){
  e.preventDefault();items[0]?.click();return
 }
 const at=items.indexOf(e.target)
 if((at>=0||e.target===search)&&['ArrowUp','ArrowDown'].includes(e.key)){
  e.preventDefault()
  const dest=e.key==='ArrowUp'?items[at-1]||search:items[Math.min(items.length-1,at+1)]
  if(dest){dest.focus();dest.scrollIntoView({block:'nearest'})}
 }
})

