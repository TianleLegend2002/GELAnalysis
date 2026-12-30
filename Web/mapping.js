'use strict'
const basicEngine=createRoundEngine(null)
let ocl=null,chemistry=null,molEngine=null,editor=null,editorReady=false,editorHold=false,editorRow=-1,review=null,onlineCallback=null,chosenImage='',returnReview=false
function getChem(){
 if(!chemistry){ocl=loadOCL();chemistry=createChemistry(ocl)}
 return chemistry
}
function engineFor(kind){return kind==='small'?(molEngine??=createRoundEngine(getChem())):basicEngine}
const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif'}
function base64Bytes(str){
 const bin=atob(str),b=new Uint8Array(bin.length)
 for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i)
 return b
}
function bytesBase64(b){
 const parts=[]
 for(let i=0;i<b.length;i+=24576)parts.push(btoa(String.fromCharCode(...b.subarray(i,i+24576))))
 return parts.join('')
}
const decodeFile=b=>new TextDecoder('utf-8',{fatal:true}).decode(b)
function matrixRows(text){
 let line=[],out=[],part='',quoted=false
 const first=text.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0]
 const sep=first.includes('\t')?'\t':first.includes('，')?'，':first.includes(';')&&!first.includes(',')?';':','
 const field=()=>{line.push(part.trim());part=''}
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'&&quoted&&text[i+1]==='"'){part+='"';i++}
  else if(c==='"'&&(quoted||!part))quoted=!quoted
  else if(!quoted&&c===sep)field()
  else if(!quoted&&(c==='\r'||c==='\n')){
   field();if(line.some(Boolean))out.push(line);line=[]
   if(c==='\r'&&text[i+1]==='\n')i++
  }else part+=c
  if(out.length>100000||line.length>128)throw Error(t('映射表超过十万行或 128 列。','Mapping exceeds 100,000 rows or 128 columns.'))
 }
 if(quoted)throw Error(t('表格引号未闭合。','Unclosed table quote.'))
 field();if(line.some(Boolean))out.push(line)
 return out
}
function columnHints(rows,kind){
 const names=(rows[0]||[]).map(s=>String(s||'').toLowerCase().replace(/[- _./（）()]/g,''))
 let dna=names.findIndex(n=>/^(dna(tag|code|片段|序列)?|tag|barcode|oligo|code|核酸(序列)?|编码|片段编码|序列|条码)$/.test(n))
 let val=names.findIndex(n=>/^(aa|residue|aminoacids?|氨基酸(种类)?|残基|多肽|value|smiles(式)?|isomericsmiles|structure|fragment|小分子(片段|结构)?|结构式?|分子结构|chemdraw)$/.test(n))
 let cycle=names.findIndex(n=>/^(cycle|round|step|position|步骤|循环(编号)?|轮次|位置|位次)$/.test(n))
 const tagStart=/^[acgtu]+$/.test(names[0]||'')&&names.length===2||/^\d+$/.test(names[0]||'')&&/^[acgtu]+$/.test(names[1]||'')&&names.length===3
 if(tagStart&&!(names[0]==='tag'&&val===1)){
  const c=names.length===3
  return {dna:c?1:0,value:c?2:1,cycle:c?0:-1,hasHeader:false}
 }
 const hasHeader=dna>=0||val>=0||cycle>=0
 const sample=rows.slice(hasHeader?1:0,41)
 if(dna<0)dna=names.findIndex((_,i)=>i!==cycle&&i!==val&&sample.length&&sample.every(r=>/^[ACGTU]+$/i.test(r[i]||'')))
 if(cycle<0&&names.length>=3&&sample.length&&sample.every(r=>/^\d+$/.test(r[0])))cycle=0
 if(dna<0)dna=cycle===0?1:0
 if(val<0)val=names.findIndex((_,i)=>i!==dna&&i!==cycle)
 if(val<0)val=dna+1
 return {dna,value:val,cycle,hasHeader}
}
function mapRows(rows,cols){
 return rows.slice(cols.hasHeader?1:0).map(r=>({cycle:cols.cycle<0?'':r[cols.cycle]||'',dna:r[cols.dna]||'',value:r[cols.value]||''})).filter(r=>r.dna||r.value)
}
function readMappings(text,kind){
 const rows=matrixRows(text)
 return mapRows(rows,columnHints(rows,kind))
}
function mapText(rows){
 const withCycle=rows.some(r=>r.cycle)
 return (withCycle?'cycle\tdna\tvalue\n':'dna\tvalue\n')+rows.map(r=>[...(withCycle?[r.cycle]:[]),r.dna,r.value].join('\t')).join('\n')
}
function mappingFields(kind){
 const small=kind==='small'
 return `<div class="between wrap"><b>${small?t('DNA 与化学结构','DNA and chemical structures'):t('DNA 与氨基酸','DNA and amino acids')}</b>
 <div class="actions">${btn('aux','up',t('导入映射表','Import table'),'btn compact','table')}
 ${small?btn('editChem','edit',t('绘制 / 导入结构','Draw / import'),'btn compact'):''}</div></div>
 ${small?field(t('连接规则','Structure interpretation'),selector('join',[
 ['lookup',t('整段 DNA → SMILES','Whole DNA tag → SMILES')],
 ['parts',t('仅模块','Modules only')],
 ['amide',t('酰胺缩合','Amide formation')],
 ['ester',t('酯化','Esterification')],
 ['link',t('指定连接点 · 单键','Marked ports · single bond')],
 ['double',t('指定连接点 · 双键','Marked ports · double bond')]],'lookup')):''}
 <textarea id="codeMap" class="mono" rows="5" spellcheck="false" aria-label="${small?'DNA, SMILES':'DNA, AA'}">${esc(manualMapping[kind]||'')}</textarea>
 <div class="mapTools">${btn('verifyMap','check',t('核对映射','Validate'),'textbtn')}</div>
 <div id="mapView"></div>`
}
function verifyMap(){
 const kind=value('roundKind'),rows=readMappings(value('codeMap'),kind),small=kind==='small'
 engineFor(kind).dictionary({kind,join:value('join'),mapping:JSON.stringify(rows)})
 $('#mapView').innerHTML=`<div class="mapThumbs map-checked">${rows.slice(0,6).map((r,i)=>`<button data-go="${small?'editChem':'jumpForm'}" data-val="${small?i:3}">${small?chemicalImage(r.value,144,86):`<b>${esc(basicEngine.residue(r.value))}</b>`}<code>${esc(r.dna)}</code></button>`).join('')}</div>`
}
function overlay(title,body,foot='',cls=''){
 openingLayer('#overlay')
 $('#overlay').innerHTML=`<div class="shade"><section class="dialog overlayDialog ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialogheader"><h2>${esc(title)}</h2>${ib('endOverlay','close',t('关闭','Close'))}</div><div class="dialogbody">${body}</div>${foot?`<div class="dialogfooter">${foot}</div>`:''}</section></div>`
 describeControls($('#overlay'));syncLayers('#overlay')
}
function closeOverlay(){
 if(editor){try{editor.destroy()}catch{}editor=null}
 chosenImage='';$('#overlay').innerHTML='';syncLayers('#overlay')
}
function parseWorkbook(bytes){
 let total=0
 const files=fflate.unzipSync(bytes,{filter:f=>{
  const needed=/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml|worksheets\/_rels\/sheet\d+\.xml\.rels|drawings\/(?:_rels\/)?drawing\d+\.xml(?:\.rels)?|media\/[^/]+|cellimages\.xml|_rels\/cellimages\.xml\.rels|richData\/[^/]+|richData\/_rels\/[^/]+|metadata\.xml)$/i.test(f.name)
  if(needed){total+=f.originalSize;if(f.originalSize>24*1024**2||total>64*1024**2)throw Error(t('工作簿内容超过限制。','Workbook contents exceed size limit.'))}
  return needed
 }})
 const xml=path=>{
  if(!files[path])return null
  const text=decodeFile(files[path])
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error(t('不支持的 XML 声明。','Unsupported XML declaration.'))
  const doc=new DOMParser().parseFromString(text,'application/xml')
  if(doc.getElementsByTagName('parsererror').length)throw Error('Invalid XLSX XML')
  return doc
 }
 const all=(x,key)=>Array.from(x?.getElementsByTagNameNS('*',key)||[])
 const text=(x,key)=>all(x,key).map(y=>y.textContent).join('')
 const strings=all(xml('xl/sharedStrings.xml'),'si').map(si=>text(si,'t'))
 const rows=[],pictures=new Map()
 const relation=(doc,base)=>Object.fromEntries(all(doc,'Relationship').filter(x=>x.getAttribute('TargetMode')!=='External').map(x=>{
  const target=x.getAttribute('Target')||''
  const path=new URL(target,'https://localhost/'+base).pathname.slice(1)
  return [x.getAttribute('Id'),path]
 }))
 const sheetLinks=relation(xml('xl/_rels/workbook.xml.rels'),'xl/')
 const first=all(xml('xl/workbook.xml'),'sheet')[0]
 const ref=first?.getAttribute('r:id')||first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')
 const sheetPath=sheetLinks[ref]||'xl/worksheets/sheet1.xml'
 const sheet=/^xl\/worksheets\/sheet\d+\.xml$/i.test(sheetPath)&&xml(sheetPath)
 if(!sheet)throw Error(t('无法读取首张工作表。请另存为 XLSX 或 CSV。','Cannot open the first sheet. Save a new XLSX or CSV.'))
 const add=(row,key)=>{
  if(!key?.startsWith('xl/media/')||!files[key])return
  const ext=key.split('.').at(-1).toLowerCase()
  if(pictures.has(row)&&pictures.get(row).key!==key)throw Error(t('第 '+(row+1)+' 行存在多张图片，请仅保留对应结构。','Multiple drawings in row '+(row+1)+'. Keep one structure per row.'))
  pictures.set(row,{key,name:key.split('/').at(-1),ext,bytes:files[key]})
 }
 const imageOf=(pic,rels)=>{const blip=all(pic,'blip')[0];return rels[blip?.getAttribute('r:embed')||blip?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')]}
 const links=relation(xml('xl/worksheets/_rels/'+sheetPath.split('/').at(-1)+'.rels'),'xl/worksheets/')
 for(const key of Object.values(links).filter(k=>/^xl\/drawings\/drawing\d+\.xml$/.test(k))){
  const rels=relation(xml('xl/drawings/_rels/'+key.split('/').at(-1)+'.rels'),'xl/drawings/')
  const draw=xml(key)
  for(const anchor of [...all(draw,'oneCellAnchor'),...all(draw,'twoCellAnchor')]){
   const row=+text(all(anchor,'from')[0],'row')
   add(row,imageOf(anchor,rels))
  }
 }
 const cellByName={},rels=relation(xml('xl/_rels/cellimages.xml.rels'),'xl/')
 for(const pic of all(xml('xl/cellimages.xml'),'pic'))cellByName[all(pic,'cNvPr')[0]?.getAttribute('name')]=imageOf(pic,rels)
 const rich=relation(xml('xl/richData/_rels/richValueRel.xml.rels'),'xl/richData/')
 const richIds=all(xml('xl/richData/richValueRel.xml'),'rel').map(r=>rich[r.getAttribute('r:id')])
 const lookupMeta=all(all(xml('xl/metadata.xml'),'valueMetadata')[0],'bk').map(b=>Number(all(b,'rc')[0]?.getAttribute('v')))
 const richValues=all(xml('xl/richData/rdrichvalue.xml'),'rv').map(rv=>richIds[+(all(rv,'v')[0]?.textContent)])
 for(const row of all(sheet,'row')){
  const nr=+(row.getAttribute('r')||rows.length+1)-1,cells=[]
  if(nr>100000||nr<0||!Number.isInteger(nr))throw Error('Invalid sheet size')
  for(const c of all(row,'c')){
   const ref=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]||''
   const idx=ref?[...ref].reduce((n,l)=>26*n+l.charCodeAt(0)-64,0)-1:cells.length
   if(idx>127)throw Error(t('请使用前 128 列。','Limit mapping data to 128 columns.'))
   const type=c.getAttribute('t'),v=text(c,'v')
   let s=type==='s'?strings[+v]||'':type==='inlineStr'?text(c,'t'):v
   const id=text(c,'f').match(/DISPIMG\("([^"]+)"/i)?.[1]
   const vm=Number(c.getAttribute('vm')||0)
   if(id||vm){add(nr,id?cellByName[id]:richValues[Number.isInteger(lookupMeta[vm-1])?lookupMeta[vm-1]:vm-1]);s=''}
   while(cells.length<idx)cells.push('')
   cells[idx]=String(s).trim()
  }
  if(cells.some(Boolean)){cells.picture=pictures.get(nr);cells.sourceRow=nr+1;rows.push(cells)}
 }
 return rows
}

function reviewTable(name,rows){
 if(!rows.length)throw Error(t('表中没有内容。','Empty mapping.'))
 const kind=value('roundKind'),guess=columnHints(rows,kind)
 const count=Math.max(2,...rows.slice(0,200).map(x=>x.length))
 const cols=Array.from({length:count},(_,i)=>[i,String(i+1)+' · '+(rows[0][i]||'—').slice(0,28)])
 review={name,rows,kind,guess,cols,offset:0,edits:new Map()}
 drawReview()
}
function drawReview(){
 const {name,rows,guess,cols,kind}=review,small=kind==='small'
 overlay(t('核对映射列','Review column mapping'),`<div class="stack"><div class="between"><strong class="ell">${esc(name)}</strong>
 ${btn('aiColumns','',t('用 API 识别表头','Identify headers via API'),'textbtn')}</div>
 <div class="line3">${field(t('循环编号','Cycle'),selector('colCycle',[[-1,t('不指定','None')],...cols],guess.cycle))}
 ${field(t('DNA 片段','DNA tag'),selector('colDNA',cols,guess.dna))}
 ${field(small?'SMILES / '+t('结构图','diagram'):t('氨基酸','Amino acid'),selector('colValue',cols,guess.value))}</div>
 <label class="checkbox"><input type="checkbox" id="mapHeader" ${guess.hasHeader?'checked':''}>${t('首行为标题','First row contains headers')}</label>
 <div id="mapGrid"></div><div id="mapPages"></div>
 </div>`,
 `<span></span><div class="actions">${btn('endOverlay','',t('取消','Cancel'))}${btn('useMap','check',t('应用映射','Apply mapping'),'btn primary')}</div>`,'wide')
 paintMapGrid()
}
function selectedColumns(){
 const keys={cycle:+value('colCycle'),dna:+value('colDNA'),value:+value('colValue'),hasHeader:$('#mapHeader').checked}
 review.guess=keys;return keys
}
function mappedAt(i){
 const {guess:g,rows,edits}=review,r=rows[i]
 return edits.get(i)||{cycle:g.cycle<0?'':r[g.cycle]||'',dna:r[g.dna]||'',value:r[g.value]||''}
}
function thumbnail(pic){
 return pic&&mime[pic.ext]?'data:'+mime[pic.ext]+';base64,'+bytesBase64(pic.bytes):''
}
function paintMapGrid(){
 const {rows,kind,offset}=review,g=selectedColumns(),begin=(g.hasHeader?1:0)+offset
 const body=[]
 for(let i=begin;i<Math.min(rows.length,begin+8);i++){
  const row=mappedAt(i),pic=rows[i].picture,src=thumbnail(pic)
  const control=kind==='small'?btn('reviewChemical','edit',t('核对','Edit'),'textbtn',i):''
  const label=src?`<img alt="structure" class="thumb" src="${src}">`:pic?esc(pic.name):''
  const nr=rows[i].sourceRow||i+1
  const cell=(k,title)=>`<input spellcheck="false" class="mapCell" aria-label="${esc(title+' · '+nr)}" data-row="${i}" data-key="${k}" value="${esc(row[k])}" maxlength="${k==='cycle'?3:k==='dna'?512:2000}" placeholder="${k==='cycle'?'—':t('待补充','Missing')}">`
  body.push(`<tr><td>${nr}</td><td>${g.cycle<0?'—':cell('cycle',t('循环','Cycle'))}</td><td>${cell('dna','DNA')}</td><td>${cell('value',kind==='small'?'SMILES':t('残基','Residue'))}</td>${kind==='small'?`<td>${label}</td><td>${control}</td>`:''}</tr>`)
 }
 $('#mapGrid').innerHTML=table(['#',t('循环','Cycle'),'DNA',kind==='small'?'SMILES':t('残基','Residue'),...(kind==='small'?[t('原图','Source'),'']:[])],body)
 const missing=rows.reduce((n,row,i)=>n+Number(i>=Number(g.hasHeader)&&(!mappedAt(i).value||!mappedAt(i).dna)),0)
 $('#mapPages').innerHTML=`<div class="between"><small><span id="mapMissing" role="status">${missing?t('缺失值','Missing values')+' '+missing:''}</span>${rows.length-Number(g.hasHeader)>8?' '+Math.min(rows.length,begin+1)+'–'+Math.min(rows.length,begin+8)+' / '+rows.length:''}</small><div class="actions">${offset?btn('mapPage','left',t('上一页','Prev'),'btn compact',-8):''}${begin+8<rows.length?btn('mapPage','right',t('下一页','Next'),'btn compact',8):''}</div></div>`
}
document.addEventListener('input',e=>{
 const input=e.target
 if(!review||!input.matches('#mapGrid .mapCell'))return
 const i=+input.dataset.row,k=input.dataset.key
 const row=mappedAt(i)
 const before=Number(!row.dna||!row.value)
 const updated={...row,[k]:input.value.trim()}
 review.edits.set(i,updated)
 const after=Number(!updated.dna||!updated.value)
 if(before!==after){
  const label=$('#mapMissing')
  const missing=+(label.textContent.match(/\d+$/)?.[0]||0)+after-before
  label.textContent=missing?t('缺失值','Missing values')+' '+missing:''
 }
})
function focusMapping(i,key){
 review.offset=Math.floor((i-Number(review.guess.hasHeader))/8)*8
 paintMapGrid()
 const el=$(`#mapGrid input[data-row="${i}"][data-key="${key}"]`)
 el?.focus()
 el?.select()
}
function useMapping(){
 const cols=selectedColumns()
 if(new Set([cols.cycle,cols.dna,cols.value]).size<3)throw Error(t('请选择不同的列。','Select different columns.'))
 const entries=[]
 for(let i=+cols.hasHeader;i<review.rows.length;i++){
  const r=mappedAt(i)
  if(!r.value||!r.dna){
   const nr=review.rows[i].sourceRow||i+1
   focusMapping(i,!r.dna?'dna':'value')
   throw Error(t('请核对第 '+nr+' 行图片或缺失值。','Resolve the image or missing value in row '+nr+'.'))
  }
  entries.push(r)
 }
 const kind=review.kind
 try{engineFor(kind).dictionary({kind,join:value('join'),mapping:JSON.stringify(entries)})}
 catch(e){
  const index=+(e.message.match(/第 (\d+) 行/)?.[1]||0)
  if(index>0)focusMapping(index-1+Number(cols.hasHeader),'value')
  throw e
 }
 $('#codeMap').value=mapText(entries);clearPreview();closeOverlay();review=null;verifyMap()
}
function askInterpret(task,text,cb,image){
 if(onlineCallback)throw Error(t('请等待当前请求。','Wait for the current request.'))
 if(!hasKey)throw Error(t('请先在偏好设置中添加 API Key，或选择本地识别。','Add a key in Settings first or use local matching.'))
 onlineCallback=cb
 toast(t('等待确认或网络返回…','Waiting for confirmation or a response…'))
 bridge('interpret',JSON.stringify({task,text,image}))
}
function interpretReply(data){
 const cb=onlineCallback;onlineCallback=null;$('#notify').textContent=''
 if(data.error){toast(data.error,true);return}
 if(!data.result||!cb)return
 try{
  const s=data.result,raw=s.slice(s.indexOf('{'),s.lastIndexOf('}')+1)
  cb(JSON.parse(raw))
 }catch(e){toast(t('无法确认返回内容，请手动核对。','Unverified response. Check manually.'),true)}
}
function aiColumns(){
 if(!$('#mapHeader').checked)throw Error(t('无标题时请手动指定列。','Select columns manually when there are no headers.'))
 const snapshot=review
 const labels=review.rows[0].map(x=>x.replace(/[ACGTUN]{5,}/gi,'…').slice(0,50))
 askInterpret('table',JSON.stringify({headings:labels,kind:review.kind}),o=>{
  if(snapshot!==review||!$('#colValue'))return
  if(![o.dna,o.value,o.cycle].every(Number.isInteger)||o.dna<0||o.value<0||o.cycle< -1||Math.max(o.dna,o.value,o.cycle)>=review.cols.length||new Set([o.dna,o.value,o.cycle]).size<3)throw Error()
  review.guess={...o,hasHeader:true};review.edits.clear();drawReview()
 })
}
const scripts={}
function scriptAsset(name){
 if(!scripts[name])scripts[name]=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=name+'.js';s.onload=resolve;s.onerror=()=>reject(Error('Library load failed.'));document.head.appendChild(s)
 })
 return scripts[name]
}
let indigoPromise
async function convertChemical(text,format){
 await scriptAsset('indigo')
 const lib=await (indigoPromise??=globalThis.Module({printErr:()=>{}})),opts=new lib.MapStringString()
 try{return lib.convert(text,format,opts)}catch{throw Error(t('无法读取化学文件，请检查是否为单一结构。','Cannot convert this file. Check for a single structure.'))}
 finally{opts.delete()}
}
let figureSerial=0
function chemicalSVG(s,w=260,h=148){
 const raw=getChem().picture(s,'structure'+(++figureSerial),w,h)
 // Only depict a parsed molecule. Drop external references and event attributes.
 if(/<(script|foreignObject|image|use|iframe)\b|\son\w+=|href\s*=/i.test(raw))throw Error('Invalid depiction')
 return raw
}
function chemicalImage(s,w=200,h=126){
 try{return `<img class="structure-img" width="${w}" height="${h}" alt="${esc(s)}" src="data:image/svg+xml;base64,${bytesBase64(new TextEncoder().encode(chemicalSVG(s,w,h)))}">`}
 catch{return `<span class="chemicalFallback">${esc(s)}</span>`}
}
async function openEditor(i=-1,reviewMode=false){
 const row=reviewMode?mappedAt(i):i<0?{}:readMappings(value('codeMap'),'small')[i]
 if(!row)return
 editorRow=i;returnReview=reviewMode
 getChem()
 if(!editorReady){await scriptAsset('editor-resources');setupEditor(ocl);editorReady=true}
 overlay(t('分子绘图器','Structure editor'),`<div class="stack">
 <div class="editor-fields">${field(t('循环','Cycle'),input('editCycle','',row.cycle||''))}${field(t('DNA 片段','DNA tag'),input('editDNA','',row.dna||''))}${field('SMILES',input('editSmile','',row.value||'','text','spellcheck="false" class="mono"'))}${btn('applySmile','',t('载入','Load'))}</div>
 <div class="editor-bar between wrap"><div class="flex wrap">${btn('aux','folder',t('打开文件','Open file'),'btn compact','chemical')}${btn('drawClear','',t('清空画布','Clear'),'textbtn')}${btn('elements','grid',t('元素表','Elements'),'textbtn')}</div>
 <div class="flex">${btn('chemicalSave','down','MOL','textbtn','mol')}${btn('chemicalSave','down','CDXML','textbtn','cdxml')}</div></div>
 <div id="elementGrid" class="away"></div>
 <div class="chemWorkspace"><div id="canvasEditor"></div><div id="chemScan" class="away"></div></div>
 <small id="formula"></small>
 </div>`,`${btn('endOverlay','',t('返回','Back'))}${btn('keepChem','check',t('确认并写入映射','Confirm mapping'),'btn primary')}`,'chemDialog')
 const mount=$('#canvasEditor')
 await new Promise(r=>{const timer=setTimeout(r,120);requestAnimationFrame(()=>{clearTimeout(timer);r()})})
 if(!mount||$('#canvasEditor')!==mount)return
 editor=new ocl.CanvasEditor($('#canvasEditor'))
 editor.setOnChangeListener(()=>{
  if(editorHold||!editor||!$('#editSmile'))return
  const m=editor.getMolecule()
  $('#editSmile').value=m.getAllAtoms()?m.toIsomericSmiles({includeMapping:true}):''
  $('#formula').textContent=m.getAllAtoms()?m.getMolecularFormula().formula:''
 })
 if(row.value)try{loadSmile()}catch{toast(t('请核对原始结构。','Review the original structure.'),true)}
 if(reviewMode&&review.rows[i]?.picture){
  const pic=review.rows[i].picture
  await loadChemical(pic.name,pic.bytes)
 }
}
function loadSmile(){
 const m=getChem().parse(value('editSmile'))
 editorHold=true
 try{editor.setMolecule(m);$('#formula').textContent=m.getMolecularFormula().formula}
 finally{editorHold=false}
}
function leaveOverlay(){
 if(bookState.zoom){bookState.zoom=false;if(bookState.inDialog){guideOver(bookState.scroll);return}}
 if(bookState.inDialog)endHelp()
 closeOverlay()
 if(returnReview&&review){returnReview=false;drawReview()}
 else{review=null;returnReview=false}
}
function keepChem(){
 const dna=value('editDNA').toUpperCase(),cycle=value('editCycle')
 if(!/^[ACGTU]+$/.test(dna)||cycle&&!/^[1-9]\d*$/.test(cycle))throw Error(t('请核对 DNA 和循环编号。','Check the DNA and cycle.'))
 const row={dna,cycle,value:getChem().canonical(value('editSmile'),true)}
 if(returnReview){review.edits.set(editorRow,row);leaveOverlay();return}
 let rows=readMappings(value('codeMap'),'small')
 if(editorRow<0)rows.push(row);else rows[editorRow]=row
 $('#codeMap').value=mapText(rows);closeOverlay();clearPreview();verifyMap()
}
async function loadChemical(name,bytes){
 const ext=name.toLowerCase().split('.').at(-1)
 if(!editor||!$('#editSmile'))return
 if(mime[ext]){
  const origin=editor,img=new Image()
  await new Promise((resolve,reject)=>{
   const fail=()=>reject(Error(t('无法读取这张图片。请另存为 PNG 或使用 SMILES。','Cannot read this image. Save it as a PNG or use SMILES.')))
   const timer=setTimeout(fail,15000)
   img.onload=()=>{clearTimeout(timer);resolve()}
   img.onerror=()=>{clearTimeout(timer);fail()}
   img.src='data:'+mime[ext]+';base64,'+bytesBase64(bytes)
  })
  if(!editor||editor!==origin)return
  const ratio=Math.min(1,1100/Math.max(img.width,img.height))
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio))
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height)
  chosenImage=c.toDataURL('image/png')
  if(!$('#chemScan'))return
  $('#chemScan').innerHTML=`<img alt="" src="${chosenImage}">${btn('scanChemical','',t('API 识别图片','Read image via API'),'btn compact')}`
  visible('#chemScan',true);window.dispatchEvent(new Event('resize'));return
 }
 if(!['cdx','cdxml','mol','sdf','smi','txt'].includes(ext))throw Error(t('此图片格式需另存为 PNG 或 CDXML。','Save unsupported graphics as PNG or CDXML.'))
 const raw=ext==='cdx'?bytesBase64(bytes):decodeFile(bytes).trimEnd()
 if(ext==='sdf'&&raw.split('$$$$').filter(x=>x.trim()).length!==1||['txt','smi'].includes(ext)&&raw.trim().split(/\r?\n/).filter(x=>x.trim()).length>1)throw Error(t('一次仅能导入一个结构。','Import one molecule at a time.'))
 if(ext==='cdxml'&&/<!ENTITY/i.test(raw))throw Error('Unsupported XML')
 const smiles=['txt','smi'].includes(ext)?raw.trim().split(/\s/)[0]:await convertChemical(raw,'smiles')
 if(!$('#editSmile'))return
 $('#editSmile').value=smiles.trim();loadSmile()
}

function elementGrid(){
 const grid=$('#elementGrid')
 if(grid.children.length){grid.classList.toggle('away');return}
 const rows=[
  'H . . . . . . . . . . . . . . . . He','Li Be . . . . . . . . . . B C N O F Ne','Na Mg . . . . . . . . . . Al Si P S Cl Ar',
  'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr','Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
  'Cs Ba La Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn','Fr Ra Ac Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og',
  '. . . Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu .','. . . Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr .']
 grid.innerHTML=rows.flatMap(r=>r.split(' ').map(e=>e==='.'?'<span></span>':btn('addElement','',e,'element',e))).join('')
 visible('#elementGrid',true)
}
function addElement(e){
 const input=$('#editSmile'),symbol=/^(B|C|N|O|P|S|F|Cl|Br|I)$/.test(e)?e:'['+e+']'
 input.setRangeText(symbol,input.selectionStart,input.selectionEnd,'end');input.focus()
}
async function onAux(d){
 const bytes=base64Bytes(d.data)
 if(d.kind==='chemical')return loadChemical(d.name,bytes)
 if(d.kind==='project')return importRound(JSON.parse(decodeFile(bytes)),d.name)
 const rows=/\.xlsx$/i.test(d.name)?parseWorkbook(bytes):matrixRows(decodeFile(bytes))
 if(d.kind==='selection'){
  const ids=rows.map(r=>r[0]?.trim()).filter(Boolean)
  if(/^(sequence|id|smiles|peptide|序列|分子)$/i.test(ids[0]))ids.shift()
  if($('#chosenIds'))$('#chosenIds').value=ids.join('\n')
 }else if($('#codeMap'))reviewTable(d.name,rows)
}
function locateRegion(method){
 const q=value('templateHint')
 if(method==='pubmed'){
  if(!q||/[ACGTUN]{7,}/i.test(q))throw Error(t('请输入公开关键词，不要包含序列。','Enter public search terms without sequences.'))
  bridge('search',q);return
 }
 const candidates=templateData?.candidates
 if(!candidates?.length)throw Error(t('请先载入包含候选区的模板。','First load a template with candidate intervals.'))
 const candidatesOnly=candidates.slice(0,32).map((c,i)=>({index:i,name:c.name.replace(/[ACGTUN]{7,}/gi,'…').slice(0,50),length:c.end>=c.start?c.end-c.start+1:templateData.length-c.start+c.end+1}))
 const data=JSON.stringify({description:q.replace(/[ACGTUN]{7,}/gi,'…'),candidates:candidatesOnly})
 if(method==='web'&&!q)throw Error(t('请先填写可公开的建库描述。','Enter a public library description first.'))
 if(method==='ai'&&localAI){bridge('regionLocal',data);return}
 if(['api','ai','web'].includes(method)){
  askInterpret(method==='web'?'web':'template',data,obj=>{if(candidates===templateData?.candidates)useRegionChoice(obj.choice,method==='web'?t('联网建议','Web suggestion'):t('API 建议','API suggestion'))});return
 }
 const requested=Number(q.match(/(\d+)\s*(?:个?碱基|bp|nt)/i)?.[1])
 const terms=q.toLowerCase().split(/[^a-z0-9一-龥]+/).filter(x=>x.length>2)
 const list=candidatesOnly.map(a=>({...a,score:(+candidates[a.index].priority)+(requested===a.length?4:0)+
    (q&&q.toLowerCase().includes(a.name.toLowerCase())?10:0)+terms.filter(w=>a.name.toLowerCase().includes(w)).length*2})).sort((a,b)=>b.score-a.score)
 useRegionChoice(list[0].score>0&&list[0].score!==list[1]?.score&&(!requested||requested===list[0].length)?list[0].index:-1,t('本地规则','Local rules'))
}
function useRegionChoice(i,method){
 if(!$('#candidate')||!templateData)return
 const ok=Number.isInteger(i)&&i>=0&&i<Math.min(32,templateData.candidates.length)
 $('#candidate').value=ok?String(i):'';showFlanks()
 $('#regionAdvice').innerHTML=ok?'':note(t('无唯一匹配','No unique match'),true)
}
document.addEventListener('change',e=>{
 if(['colDNA','colValue','colCycle','mapHeader'].includes(e.target.id)){review.offset=0;review.edits.clear();paintMapGrid()}
})
document.addEventListener('input',e=>{if(e.target.id==='codeMap')$('#mapView').innerHTML=''})
document.addEventListener('paste',e=>{
 if(!editor)return
 const file=Array.from(e.clipboardData?.files||[]).find(f=>/^image\/(png|jpeg|webp)$/.test(f.type))
 if(!file)return
 e.preventDefault()
 file.arrayBuffer().then(b=>loadChemical('paste.'+file.type.split('/')[1],new Uint8Array(b))).catch(notifyError)
})
async function mappingCommand(go,v){
 switch(go){
  case 'aux':bridge('aux',v);break
  case 'locate':locateRegion(v);break
  case 'verifyMap':verifyMap();break
  case 'endOverlay':leaveOverlay();break
  case 'aiColumns':aiColumns();break
  case 'reviewChemical':await openEditor(+v,true);break
  case 'mapPage':review.offset=Math.max(0,review.offset+Number(v));paintMapGrid();break
  case 'useMap':useMapping();break
  case 'editChem':await openEditor(v===''?-1:+v);break
  case 'keepChem':keepChem();break
  case 'drawClear':editor.clearAll();$('#editSmile').value='';break
  case 'applySmile':loadSmile();break
  case 'elements':elementGrid();break
  case 'addElement':addElement(v);break
  case 'scanChemical':{
   const image=chosenImage
   askInterpret('image','Transcribe this single diagram. Return JSON.',obj=>{
    if(image!==chosenImage||!$('#editSmile'))return
    if(!obj.smiles)throw Error()
    $('#editSmile').value=getChem().canonical(obj.smiles,true);loadSmile()
    toast(t('待核对','Review pending'))
   },image);break
  }
  case 'chemicalSave':{
   const mol=getChem().parse(value('editSmile')).toMolfile()
   bridge('save',v==='cdxml'?await convertChemical(mol,'cdxml'):mol,{format:v});break
  }
 }
}
