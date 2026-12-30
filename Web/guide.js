'use strict'
// Manual photographs are captures of the desktop app on the bundled test data.
// Coordinates are fractions of the full image; only the overview is cropped.
const guideBounds={"zh":{"help":[1018,858,0,24,[[56.68,0.76,3.93,4.66],[87.03,0.7,10.9,4.78]]],"scope":[1018,858,0,26.96,[[60.61,0.5,15.82,5.19],[2.55,14.15,94.89,11.61]]],"batch-import":[1018,858,0,64,[[77.5,33.83,9.92,4.55],[77.5,43.68,9.92,4.55],[80.81,8.56,16.64,4.55]]],"batch-view":[1018,858,0,70,[[9.18,24,17.88,5.19],[4.22,31.64,17.78,5.19],[76.42,0.63,10.22,4.92]]],"projects":[720,407,0,100,[[2.22,16.44,90.14,10.92],[83.61,30.46,14.17,9.33],[84.79,90.73,12.85,7.06]]],"new":[855,785,14,32,[[34.39,21.87,63.04,5.67],[2.57,36.51,94.85,8.28]]],"undo":[855,785,32,23,[[2.57,45.18,9.36,3.66]]],"error":[855,785,22,21,[[66.2,27.92,31.23,11.14]]],"files":[855,785,26,36,[[2.57,27.92,94.85,8.21],[2.57,48.07,94.85,5.99]]],"quality":[855,785,15,54,[[2.57,20.49,94.85,4.08],[2.57,44.08,94.85,22.72]]],"template":[855,785,15,52,[[49.47,20.62,24.56,5.35],[2.57,50.42,94.85,12.47]]],"preview":[855,785,67,33,[[2.57,72.13,94.85,15.25],[71.58,93.35,26.43,5.51]]],"round":[1240,858,15,26,[[20,26.46,21.77,5.39],[76.88,32.43,21.02,4.43]]],"export":[510,439,21,65.09,[[3.53,56.13,92.94,7.27],[3.53,74.15,92.94,10.74]]],"clusters":[1018,858,31,46,[[17.89,43.36,11.22,10.32]]],"members":[1018,858,68,27.98,[[66.17,74.82,31.28,19.96]]],"logo":[1018,858,31.6,68.4,[[65.23,32.9,32.22,5.19]]],"format":[690,580,11,78,[[2.61,28.27,94.78,15.43],[2.61,67.69,94.78,11.33]]],"del":[1018,858,9,42.02,[[13.32,16.4,28.55,33.42]]],"pairs":[1018,858,31.6,68.4,[[75.55,32.9,21.89,5.19]]],"lines":[1018,858,7,81,[[2.55,13.69,25.25,5.39],[77.5,8.53,9.92,4.55]]],"heat":[1018,858,12.39,75.61,[[2.55,13.69,25.25,5.39]]],"metrics":[1018,858,48,43,[[84.09,50.72,13.26,4.9]]],"compare":[1018,858,18,51,[[43.45,22.13,20.54,18.61],[2.55,52.71,46.81,5.19]]],"mapping":[855,785,33,56,[[67.95,35.28,29.47,4.97],[2.57,49.38,94.85,15.28]]],"dictionary":[895,599,15,67,[[34.19,16.87,63.8,10.95],[74.67,41.45,21.92,10.17]]],"editor":[1030,762,9,65,[[1.75,17.5,22.18,5.12],[2,22.35,5.7,49.7]]],"tour-first":[1240,858,21,56,[[44.66,30.42,5.81,4.31],[41.92,54.38,8.15,5.48]]],"tour-read":[1240,858,21,60,[[62.98,44.9,28.94,5.59]]]},"en":{"help":[1018,858,0,24,[[55.33,0.76,3.93,4.66],[87.03,0.7,10.9,4.78]]],"scope":[1018,858,0,26.96,[[59.26,0.5,15.82,5.19],[2.55,14.15,94.89,11.61]]],"batch-import":[1018,858,0,64,[[75.3,33.83,12.12,4.55],[75.3,43.68,12.12,4.55],[76.64,8.56,20.81,4.55]]],"batch-view":[1018,858,0,70,[[10.2,24,17.88,5.19],[4.22,31.64,21.37,5.19],[75.08,0.63,11.56,4.92]]],"projects":[720,407,0,100,[[2.22,16.44,90.14,10.92],[83.61,30.46,14.17,9.33],[81.34,90.73,16.3,7.06]]],"new":[855,785,14,32,[[34.39,21.87,63.04,5.67],[2.57,36.51,94.85,8.28]]],"undo":[855,785,32,23,[[2.57,45.18,13.1,3.66]]],"error":[855,785,22,21,[[66.2,27.92,31.23,11.14]]],"files":[855,785,26,36,[[2.57,27.92,94.85,8.21],[2.57,48.07,94.85,5.99]]],"quality":[855,785,15,54,[[2.57,20.49,94.85,4.08],[2.57,44.08,94.85,22.72]]],"template":[855,785,15,52,[[49.47,20.62,24.56,5.35],[2.57,50.42,94.85,12.47]]],"preview":[855,785,67,33,[[2.57,72.13,94.85,15.25],[72.57,93.35,25.44,5.51]]],"round":[1240,858,15,26,[[20,26.46,26.82,5.39],[74.8,32.43,23.1,4.43]]],"export":[510,439,21,65.09,[[3.53,56.13,92.94,7.27],[3.53,74.15,92.94,10.74]]],"clusters":[1018,858,31,46,[[17.89,43.36,11.22,10.32]]],"members":[1018,858,68,27.98,[[66.52,74.82,30.93,19.96]]],"logo":[1018,858,31.6,68.4,[[58.2,32.9,39.24,5.19]]],"format":[690,580,11,78,[[2.61,28.27,94.78,15.43],[2.61,67.69,94.78,11.33]]],"del":[1018,858,9,42.02,[[15.7,16.4,27.15,33.42]]],"pairs":[1018,858,31.6,68.4,[[74.18,32.9,23.27,5.19]]],"lines":[1018,858,7,81,[[2.55,13.69,24.7,5.39],[73.29,8.53,9.73,4.55]]],"heat":[1018,858,12.39,75.61,[[2.55,13.69,24.71,5.39]]],"metrics":[1018,858,48,43,[[81.67,50.72,15.68,4.9]]],"compare":[1018,858,18,51,[[43.45,22.13,20.54,18.61],[2.55,52.71,46.81,5.19]]],"mapping":[855,785,33,56,[[67.62,35.28,29.8,4.97],[2.57,49.38,94.85,15.28]]],"dictionary":[895,599,15,67,[[34.19,16.87,63.8,10.95],[75.17,41.45,21.52,10.17]]],"editor":[1030,762,9,65,[[1.75,17.5,22.31,5.12],[2,22.35,5.7,49.7]]],"tour-first":[1240,858,21,56,[[44.34,27.51,6.12,4.31],[42.82,56.86,7.24,5.48]]],"tour-read":[1240,858,21,60,[[62.98,46.71,28.94,5.59]]]}}
const bookState={topic:'start',match:-1,q:'',inDialog:false,zoom:false,scroll:0,docs:null,lang:''}
// Avoid flashing the annotation rectangles before WebKit has painted the screenshot.
document.addEventListener('load',async e=>{
 const img=e.target
 if(img.tagName!=='IMG'||!img.closest('.guideOriginal'))return
 try{await img.decode()}catch{if(!img.naturalWidth)return}
 if(img.isConnected&&img.naturalWidth>0)img.parentElement.classList.add('isReady')
},true)
document.addEventListener('error',e=>{
 if(e.target.tagName==='IMG'&&e.target.closest('.guideOriginal'))e.target.parentElement.classList.add('loadError')
},true)
function guideImg(key,full=false){
 const [w,h,top,crop,marks]=guideBounds[lang][key]
 const region=full?100:crop,clip=full?0:top
 const outline=marks.map(([x,y,width,height])=>`<span class="guideMark" style="left:${x}%;top:${y}%;width:${width}%;height:${height}%"></span>`).join('')
 return `<span class="guideFocus" style="aspect-ratio:${w}/${h*region/100}"><span class="guideOriginal" style="top:-${clip*100/region}%"><img width="${w}" height="${h}" decoding="sync" loading="eager" src="guide-images/${lang}-${key}.png" alt="${esc(t('应用窗口截图','Desktop screenshot'))}" draggable="false">${outline}</span></span>`
}
function screenShot(key,caption){
 const label=t('放大','Enlarge')
 return `<figure class="guideShot"><button data-go="manualZoom" data-val="${key}" title="${label}" aria-label="${esc(caption+' · '+label)}">${guideImg(key)}</button><figcaption><span>${esc(caption)}</span>${btn('manualZoom','expand',label,'textbtn',key)}</figcaption></figure>`
}
function book(){
 const tag=lang+Number(bookState.inDialog)
 if(!bookState.docs||bookState.lang!==tag){
  bookState.lang=tag
  bookState.docs=manualCatalog().map(([id,title,intro,body])=>{
   const raw=body.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ')
   return {id,title,intro,body,raw}
  })
 }
 return bookState.docs
}
function indexMatches(){
 const q=bookState.q.trim().toLowerCase()
 const list=book().map((d,i)=>({...d,i})).filter(d=>!q||[d.title,d.intro,d.raw].some(s=>s.toLowerCase().includes(q)))
 if(!list.length)return `<p class="guideNoMatch">${t('找不到匹配章节。试试「条码」或「轮次」。','No matches. Try “barcode” or “round”.')}</p>`
 return list.map(({id,title,i})=>`<button class="guideEntry ${id===bookState.topic?'isHere':''}" data-go="manualTopic" data-val="${id}" ${id===bookState.topic?'aria-current="page"':''}><span>${String(i+1).padStart(2,'0')}</span><span>${esc(title)}</span></button>`).join('')
}
function guideSearchUpdate(jump=false){
 const content=$('.guideContent'),nav=$('#guideHits')
 if(!content||!nav)return
 for(const m of content.querySelectorAll('mark.guideMatch')){
  const parent=m.parentNode
  m.replaceWith(document.createTextNode(m.textContent))
  parent.normalize()
 }
 nav.innerHTML='';bookState.match=-1
 const term=bookState.q.trim().slice(0,120)
 if(!term)return
 const rx=new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'giu')
 const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT),nodes=[]
 for(let n=walker.nextNode();n;n=walker.nextNode()){
  if(!n.parentElement.closest('footer,.chapterCounter,svg,script,style,.guideShot button'))nodes.push(n)
 }
 let count=0
 for(const node of nodes){
  const parts=document.createDocumentFragment(),src=node.nodeValue
  let start=0
  for(const match of src.matchAll(rx)){
   const mark=document.createElement('mark')
   mark.className='guideMatch';mark.textContent=match[0]
   parts.append(src.slice(start,match.index),mark);start=match.index+match[0].length;count++
  }
  if(start){parts.append(src.slice(start));node.replaceWith(parts)}
 }
 nav.innerHTML=`<span id="guideMatchCount" aria-live="polite">${t('本章 ','In chapter ')}${count}</span>
 <div>${count>1?ib('guideStep','left',t('上一个','Previous match'),-1)+ib('guideStep','right',t('下一个','Next match'),1):''}${ib('guideClear','close',t('清空搜索','Clear search'))}</div>`
 if(jump&&count)guideStep(1)
}
function guideStep(direction){
 const hits=$$('.guideContent mark.guideMatch')
 if(!hits.length)return
 const old=bookState.match
 if(hits[old])hits[old].classList.remove('focusMatch')
 const pos=bookState.match=old<0?(direction<0?hits.length-1:0):(old+direction+hits.length)%hits.length
 const hit=hits[pos]
 hit.classList.add('focusMatch')
 $('#guideMatchCount').textContent=t('本章 ','In chapter ')+(pos+1)+' / '+hits.length
 hit.scrollIntoView({block:'center',inline:'nearest'})
}
function guidePage(){
 if(bookState.q)queueMicrotask(()=>guideSearchUpdate(true))
 const docs=book(),now=docs.find(d=>d.id===bookState.topic)||docs[0],n=docs.indexOf(now)
 const prev=docs[n-1],next=docs[n+1]
 const actionPrev=prev?btn('manualTopic','left',prev.title,'textbtn',prev.id):'<span></span>'
 const actionNext=next?btn('manualTopic','',next.title+' '+icon('right',14),'textbtn',next.id):'<span></span>'
 return `<div class="guideLayout">
 <nav class="guideIndex" aria-label="${t('章节','Chapters')}">
 <label class="guideSearch">${icon('search',15)}${input('guideSearch',t('查找手册','Search manual'),bookState.q,'search','maxlength="120" autocomplete="off"')}</label>
 <div id="guideHits"></div>
 <div id="bookTopics">${indexMatches()}</div>
 </nav>
 <article class="guideContent">
 <header>
 <h1>${esc(now.title)}</h1><p>${esc(now.intro)}</p></header>
 ${now.body}<footer>${actionPrev}${actionNext}</footer></article></div>`
}
// Context help can also open over a setup launched from the manual itself.
// Keep one set of search elements in the DOM, saving the reader's place.
let previousGuide=null
function openHelp(topic){
 if(bookState.inDialog)return
 const guide=$('#page .guideLayout')
 previousGuide={topic:bookState.topic,q:bookState.q,match:bookState.match,guide,offset:$('.scroll')?.scrollTop||0}
 guide?.remove()
 bookState.topic=topic;bookState.q='';bookState.match=-1
 guideOver()
}
function endHelp(){
 bookState.inDialog=false
 if(!previousGuide)return
 const {topic,q,match,guide,offset}=previousGuide
 previousGuide=null
 Object.assign(bookState,{topic,q,match})
 if(guide&&page==='manual'&&$('#page')){
  $('#page').replaceChildren(guide);$('.scroll').scrollTop=offset
 }
}
function guideOver(scroll=0){
 bookState.inDialog=true
 overlay(t('操作手册','Manual'),guidePage(),btn('endOverlay','left',modal==='new'?t('返回分析设置','Back to setup'):t('返回','Back'),'btn primary'),'helpDrawer')
 const box=$('.helpDrawer .dialogbody')
 if(box)box.scrollTop=scroll
}
function guideCommand(go,v,el){
 if(go==='guideStep'){guideStep(+v);return}
 if(go==='guideClear'){
  bookState.q='';$('#guideSearch').value='';$('#bookTopics').innerHTML=indexMatches();guideSearchUpdate();$('#guideSearch').focus();return
 }
 if(go==='paperDOI'){bridge('reference',v);return}
 if(go==='guideAction'){
  if(bookState.inDialog)return
  if(v==='round'||v==='series'||v==='batch'){command('page',v);return}
  if(['fixture','examples','sampleCSV','new','demo','history'].includes(v))command(v)
  return
 }
 if(go==='guideHelp'){
  const section=$('.setupTabs .on')?.dataset.val
  const del=['small','delPeptide'].includes(value('roundKind'))
  const coding=$('#codeDetails')?.open&&value('roundKind')==='peptide'&&isRound()
  const topics={1:'files',2:'qc',3:del?'del':coding&&whichMode()==='all'?'code':'region',4:value('roundKind')==='small'?'round':'cluster'}
  openHelp(topics[section]||'files');return
 }
 if(go==='manualTopic'){
  bookState.topic=v;if(!el?.closest('#bookTopics'))bookState.q=''
  if(bookState.inDialog)guideOver()
  else{page='manual';refreshPage(true)}
  const item=$('.guideEntry.isHere')
  if(item&&item.offsetTop>item.parentElement.parentElement.clientHeight-48)item.parentElement.parentElement.scrollTop=item.offsetTop-160
  return
 }
 if(go==='manualZoom'){
  const pic=guideBounds[lang][v]
  if(!pic)return
  const [w,h]=pic
  bookState.scroll=$('.helpDrawer .dialogbody')?.scrollTop||0
  bookState.zoom=true
  const title=book().find(d=>d.id===bookState.topic)?.title||'GELAnalysis'
  overlay(title,`<div class="fullGuideImage" style="max-width:calc((100vh - 158px) * ${w/h})">${guideImg(v,true)}</div>`,'','guideMagnifier')
 }
}
document.addEventListener('input',e=>{
 if(e.target.id==='guideSearch'){bookState.q=e.target.value;$('#bookTopics').innerHTML=indexMatches();guideSearchUpdate()}
})
document.addEventListener('keydown',e=>{
 if(e.target.id==='guideSearch'&&e.key==='Enter'&&!e.isComposing){
  e.preventDefault()
  if($('.guideEntry.isHere')&&$('.guideMatch'))guideStep(e.shiftKey?-1:1)
  else{$('#bookTopics button')?.click();$('#guideSearch')?.focus()}
 }
 if((!modal||bookState.inDialog)&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f'&&$('#guideSearch')&&!bookState.zoom){e.preventDefault();$('#guideSearch').select()}
})

