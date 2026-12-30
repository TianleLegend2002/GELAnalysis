'use strict';
// Build a paginated edition of the same illustrated guide rendered in the app.
// Run with the desktop test runtime, a temporary staging directory and an output folder.
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'../Web'),stage=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
fs.mkdirSync(path.join(stage,'test-profile'),{recursive:true});app.dock?.hide();app.setPath('userData',path.join(stage,'test-profile'));
const layout=async language=>{
 lang=language
 document.documentElement.lang=t('zh-Hans','en')
 const title=t('操作手册','User manual'),docs=book()
 document.title='GELAnalysis · '+title+' · Beta 1.0'
 const host=$('#print')
 host.innerHTML=''
 const two=i=>String(i).padStart(2,'0')
 function leaf(head,chapter=''){
  const el=document.createElement('section')
  el.className='leaf'
  el.innerHTML=`<header><strong>GELAnalysis</strong><span>${esc(head)}</span><span>Beta 1.0</span></header>
   <article class="guideContent"></article>
   <footer><span>${esc(chapter||appCopyright)}</span><span class="pageNum"></span></footer>`
  host.appendChild(el)
  return el
 }
 const cover=leaf(t('桌面版','Desktop edition'));cover.classList.add('cover')
 const body=cover.querySelector('article')
 body.innerHTML=`<div class="coverTitle"><img src="brand.png"><div><h1>${title}</h1><p>GELAnalysis &nbsp; · &nbsp; macOS &nbsp; / &nbsp; Windows</p></div></div>
 <div class="coverNav"></div><p class="fine">${t('红框对应操作位置。截图使用随附的示例数据。Mac 使用 ⌘，Windows 使用 Ctrl。','Red outlines identify controls. Screenshots use bundled example data. Use ⌘ on Mac or Ctrl on Windows.')}</p>`
 const nav=cover.querySelector('.coverNav')
 const log=[]
 for(let i=0;i<docs.length;i++){
  const {title:chapter,id,body:html,intro}=docs[i]
  const head=two(i+1)+'    /    '+chapter
  const page=leaf(title,head)
  page.id='ch-'+id
  const section=page.querySelector('article')
  section.innerHTML=html
  section.querySelectorAll('.guideActions,.guideNext,figcaption button').forEach(e=>e.remove())
  section.querySelectorAll('.guideShot button').forEach(btn=>btn.replaceWith(btn.firstElementChild))
  for(const b of section.querySelectorAll('[data-go="paperDOI"]')){
   const anchor=document.createElement('a')
   anchor.href='https://doi.org/'+b.dataset.val;anchor.textContent=b.dataset.val
   b.replaceWith(anchor)
  }
  if(id==='privacy')section.querySelector('pre code').textContent='macOS      ~/Library/Application Support/GELAnalysis/Projects\nWindows    %APPDATA%\\GELAnalysis\\Projects'
  if(id==='start')for(const row of section.querySelectorAll('tbody tr')){
   const td=row.firstElementChild
   if(td.textContent.startsWith('⌘'))td.textContent+='   /   Ctrl+'+td.textContent.slice(1)
  }
  section.querySelectorAll('.guideFocus').forEach(n=>{
   const r=n.style.aspectRatio.split('/').map(Number)
   n.style.maxWidth=Math.floor(347*r[0]/r[1])+'px'
  })
  section.querySelectorAll('dl').forEach(dl=>{
   const items=Array.from(dl.children).map(node=>{const copy=dl.cloneNode(false);copy.appendChild(node);return copy})
   dl.replaceWith(...items)
  })
  const children=Array.from(section.children)
  const pageIndex=host.children.length
  nav.insertAdjacentHTML('beforeend',`<a href="#ch-${id}"><span>${two(i+1)}</span><b>${chapter}</b><span>${two(pageIndex)}</span></a>`)
  const top=`<div class="articleHead"><span>${two(i+1)}</span><h1>${chapter}</h1></div><p class="intro">${intro}</p>`
  const more=`<div class="articleHead continued"><span>${two(i+1)}</span><h1>${chapter} &nbsp; · &nbsp; ${t('续','continued')}</h1></div>`
  const max=section.clientHeight
  function put(target,start,end,size){
   target.style.fontSize=size+'px'
   target.innerHTML=start?more:top
   for(let j=start;j<end;j++)target.appendChild(children[j].cloneNode(true))
   return target.lastElementChild.getBoundingClientRect().bottom-target.getBoundingClientRect().top
  }
  const n=children.length
  let selected
  // Prefer fewer spreads with readable type. Penalize stranded headings or figures.
  for(let count=1;count<=4&&!selected;count++){
   for(const fs of [15.4,14.9,14.4,14,13.5,13]){
    const cache=new Map()
    function measure(a,b){
     const key=a+','+b
     if(!cache.has(key))cache.set(key,put(section,a,b,fs))
     return cache.get(key)
    }
    function score(a,left,br=[],used=[],penalty=0){
     if(!left)return a===n?{br,used,penalty}:null
     const first=left===1?n:a+1
     let best
     for(let b=first;b<=n-left+1;b++){
      if(children[b-1].tagName==='H2')continue
      const h=measure(a,b)
      if(h>max-15)break
      const next=children[b]?.tagName
      const charge=(1-h/max)**2+(next==='H2'?-.064:next==='FIGURE'?.055:0)
      const result=score(b,left-1,br.concat(b),used.concat(h),penalty+charge)
      if(result&&(!best||result.penalty<best.penalty))best=result
     }
     return best
    }
    const winner=score(0,count)
    if(winner){selected={fs,...winner};break}
   }
  }
  if(!selected)throw Error('Page overflow in '+id+' height '+max)
  let offset=0
  for(const end of selected.br){
   const area=offset?leaf(title,head).querySelector('article'):section
   put(area,offset,end,selected.fs)
   offset=end
  }
  log.push(id+': '+selected.fs+'px '+selected.used.map(h=>Math.round(100*h/max)+'%').join(' / '))
 }
 await document.fonts.ready
 await Promise.all($$('img').map(img=>img.decode()))
 for(const [i,leaf] of Array.from(host.children).entries()){
  leaf.querySelector('.pageNum').textContent=two(i+1)+'   /   '+two(host.children.length)
  const frame=leaf.querySelector('article')
  if(frame.scrollHeight>frame.clientHeight+2||frame.scrollWidth>frame.clientWidth+2)throw Error('Oversize page '+(i+1))
 }
 return {pages:host.children.length,metrics:log}
}
async function run(){
 fs.mkdirSync(out,{recursive:true});fs.mkdirSync(stage,{recursive:true})
 const names=['icons','charts','app','import','manual','guide']
 for(const name of names)fs.copyFileSync(path.join(web,name+'.js'),path.join(stage,name+'.js'))
 fs.cpSync(path.join(web,'guide-images'),path.join(stage,'guide-images'),{recursive:true})
 fs.copyFileSync(path.join(web,'brand.png'),path.join(stage,'brand.png'))
 const base=fs.readFileSync(path.join(web,'style.css'),'utf8')
 fs.writeFileSync(path.join(stage,'manual.html'),`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'self'; base-uri 'none'"><style>${base}${fs.readFileSync(path.join(__dirname,'manual-print.css'),'utf8')}</style><main id="print"></main>${names.map(n=>`<script src="${n}.js"></script>`).join('')}`)
 const w=new BrowserWindow({show:false,width:1000,height:1250,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}})
 w.webContents.on('console-message',e=>console.log(e.message))
 await w.loadFile(path.join(stage,'manual.html'))
 for(const lang of ['zh','en']){
  const stats=await w.webContents.executeJavaScript('('+layout.toString()+')("'+lang+'")')
  console.log(lang,stats)
  const pdf=await w.webContents.printToPDF({printBackground:true,preferCSSPageSize:true,generateDocumentOutline:true,generateTaggedPDF:true})
  fs.writeFileSync(path.join(out,'GELAnalysis-Manual-'+(lang==='zh'?'zh-CN':'en')+'.pdf'),pdf)
 }
 w.destroy()
}
app.whenReady().then(run).then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)})

