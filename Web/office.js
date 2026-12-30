'use strict'
// Offline Open Packaging Conventions writer. No macro parts or external relationships.
const pkgNS='http://schemas.openxmlformats.org/package/2006'
const relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const drawNS='http://schemas.openxmlformats.org/drawingml/2006'
const wordNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const xmlStart='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const xmlText=s=>esc(String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/[\uD800-\uDFFF]/gu,'�'))
const xmlRels=items=>`<Relationships xmlns="${pkgNS}/relationships">${items.map(([id,kind,target])=>`<Relationship Id="rId${id}" Type="${kind.includes('://')?kind:relNS+'/'+kind}" Target="${xmlText(target)}"/>`).join('')}</Relationships>`
const officePause=()=>new Promise(done=>setTimeout(done,0))
function officeZip(){
 const pieces=[],overrides=[]
 let file,buf=''
 const zip=new fflate.Zip((err,data)=>{if(err)throw err;pieces.push(data)})
 const flush=last=>{file.push(fflate.strToU8(buf),last);buf=''}
 function start(path,type=''){
  if(type)overrides.push([path,type])
  file=new fflate.ZipDeflate(path,{level:4});zip.add(file);buf=xmlStart
 }
 const push=s=>{buf+=s;if(buf.length>=180000)flush(false)}
 const close=()=>flush(true)
 const xml=(path,data,type)=>{start(path,type);push(data);close()}
 const binary=(path,bytes)=>{const f=new fflate.ZipPassThrough(path);zip.add(f);f.push(bytes,true)}
 function finish(){
  xml('[Content_Types].xml',`<Types xmlns="${pkgNS}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="svg" ContentType="image/svg+xml"/>${overrides.map(([path,type])=>`<Override PartName="/${path}" ContentType="application/${type}"/>`).join('')}</Types>`)
  zip.end()
  const result=new Uint8Array(pieces.reduce((s,b)=>s+b.length,0))
  let p=0;for(const chunk of pieces){result.set(chunk,p);p+=chunk.length}
  return result
 }
 return {start,push,close,xml,binary,finish}
}
async function svgPreview(f){
 const source=new Image()
 source.src='data:image/svg+xml;base64,'+bytesBase64(fflate.strToU8(f.svg))
 await source.decode()
 const canvas=document.createElement('canvas'),ratio=Math.min(2.5,2600/Math.max(f.w,f.h))
 canvas.width=Math.round(f.w*ratio);canvas.height=Math.round(f.h*ratio)
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(source,0,0,canvas.width,canvas.height)
 const bytes=base64Bytes(canvas.toDataURL('image/png').split(',').pop())
 canvas.width=canvas.height=1
 return bytes
}
function blip(m){
 return `<a:blip r:embed="rId${m.png}"><a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="rId${m.vector}"/></a:ext></a:extLst></a:blip><a:stretch><a:fillRect/></a:stretch>`
}
function graphicShape(cx,cy){
 return `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`
}
function officeStep(text){
 const el=$('#exportState')
 if(el)el.textContent=text
}
async function officeDocument(ext,ctx,sets,figures,structures){
 const isWord=ext==='docx',base=isWord?'word':'xl',entry=isWord?'word/document.xml':'xl/workbook.xml'
 const zip=officeZip()
 const rels=[[1,'officeDocument',entry],[2,pkgNS+'/relationships/metadata/core-properties','docProps/core.xml']]
 zip.xml('_rels/.rels',xmlRels(rels))
 zip.xml('docProps/core.xml',`<cp:coreProperties xmlns:cp="${pkgNS}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlText(ctx.kind+' · '+ctx.name)}</dc:title><dc:creator>GELAnalysis Beta 1.0</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:created></cp:coreProperties>`,'vnd.openxmlformats-package.core-properties+xml')
 const pics=[],links=[]
 const sources=[...figures,...structures].filter(f=>f.svg)
 for(let i=0;i<sources.length;i++){
  const f=sources[i],png=100+i*2,vector=png+1
  const bytes=await svgPreview(f)
  zip.binary(base+'/media/'+f.key+'.png',bytes)
  zip.binary(base+'/media/'+f.key+'.svg',fflate.strToU8(f.svg))
  const root=isWord?'media/':'../media/'
  links.push([png,'image',root+f.key+'.png'],[vector,'image',root+f.key+'.svg'])
  pics.push({...f,png,vector,no:i+1})
  if(i%4===0){officeStep(t('图形 ','Figures ')+(i+1)+' / '+sources.length);await officePause()}
 }
 if(isWord)await writeWord(zip,ctx,sets,pics,links)
 else await writeWorkbook(zip,ctx,sets,pics,links)
 return zip.finish()
}
function letterFor(k){let s='';do{s=String.fromCharCode(65+k%26)+s;k=Math.floor(k/26)-1}while(k>=0);return s}
function excelStyles(ctx){
 const tone=ctx.style.colors[0].slice(1).toUpperCase()
 const font=(bold,color,pt)=>`<font>${bold?'<b/>':''}<sz val="${pt}"/><color rgb="FF${color}"/><name val="${xmlText(ctx.style.font)}"/><family val="2"/></font>`
 const xf=(fontId,fillId,numFmtId,align='left',wrap=false)=>`<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="${align}" vertical="center" wrapText="${wrap?1:0}"/></xf>`
 return `<styleSheet xmlns="${sheetNS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0000%"/><numFmt numFmtId="165" formatCode="#,##0.0000##"/></numFmts>
 <fonts count="4">${font(false,'263643',10)}${font(true,'FFFFFF',10)}${font(true,tone,15)}${font(false,'536774',10)}</fonts>
 <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF243B4D"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F4F7"/><bgColor indexed="64"/></patternFill></fill></fills>
 <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
 <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
 <cellXfs count="12">${xf(0,0,0)}${xf(1,2,0,'left',true)}${xf(0,0,3,'right')}${xf(0,0,165,'right')}${xf(0,0,164,'right')}${xf(0,3,0)}${xf(0,3,3,'right')}${xf(0,3,165,'right')}${xf(0,3,164,'right')}${xf(2,0,0)}${xf(3,0,0,'left',true)}${xf(0,0,0,'left',true)}</cellXfs>
 <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
}
const sheetString=(ref,v,style)=>`<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlText(String(v??'').replace(/_x[0-9a-f]{4}_/gi,m=>'_x005F_'+m.slice(1)))}</t></is></c>`
function sheetNumber(ref,v,pct,odd){
 const style=(!pct?Number.isInteger(v)?2:3:4)+(odd?4:0)
 return `<c r="${ref}" s="${style}"><v>${pct?v/100:v}</v></c>`
}
async function writeWorkbook(zip,ctx,sets,pics,links){
 const main='vnd.openxmlformats-officedocument.spreadsheetml.'
 const wb=[],rels=[],big=[]
 const seen=new Set()
 function newSheet(name){
  const i=wb.length+1
  let s=name.replace(/[:\\/?*\[\]]/g,' ').slice(0,31),suffix=1,base=s
  while(seen.has(s.toLowerCase()))s=base.slice(0,24)+' '+(++suffix)
  seen.add(s.toLowerCase());wb.push(`<sheet name="${xmlText(s)}" sheetId="${i}" r:id="rId${i}"/>`)
  rels.push([i,'worksheet','worksheets/sheet'+i+'.xml'])
  zip.start('xl/worksheets/sheet'+i+'.xml',main+'worksheet+xml')
  zip.push(`<worksheet xmlns="${sheetNS}" xmlns:r="${relNS}">`)
  return i
 }
 const summary=infoGrid('summary',t('分析摘要','Summary'),[...ctx.info,...ctx.notes.map((s,i)=>[t('说明 ','Note ')+(i+1),s]),[t('图形字体','Figure font'),ctx.style.font],[t('配色','Palette'),ctx.style.colors.join('  ')],...(pics.some(x=>x.structure)?[[t('图中结构','Structures shown'),t('工作表只作结构预览。完整结构标识见数据表与 SVG 压缩包。','Preview only. For all IDs see the data sheets and the SVG archive.')]]:[])])
 const pending=[summary,...sets.filter(ds=>ds.length>0)]
 for(let p=0;p<pending.length;p++){
  const d=pending[p],info=d.key==='summary'
  const limit=1048575
  for(let start=0;start<d.length;start+=limit){
   const len=Math.min(d.length-start,limit)
   const last=letterFor(d.cols.length-1)+(len+1)
   const title=d.title+(start?' '+(start/limit+1):'')
   officeStep(title)
   newSheet(title)
   const zoom=d.cols.length>10?85:95
   zip.push(`<sheetPr><tabColor rgb="FF${ctx.style.colors[p%8].slice(1)}"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${last}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0" zoomScale="${zoom}"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>${d.cols.map((col,i)=>`<col min="${i+1}" max="${i+1}" width="${info&&i===1?88:col.width}" customWidth="1"/>`).join('')}</cols><sheetData>`)
   zip.push(`<row r="1" ht="32" customHeight="1">${d.cols.map((col,i)=>sheetString(letterFor(i)+'1',info?i?'GELAnalysis   /   Beta 1.0':ctx.kind:col.title,1)).join('')}</row>`)
   for(let i=0;i<len;i++){
    const row=i+2,v=d.row(i+start)
    const cells=v.map((x,j)=>{
     const ref=letterFor(j)+row
     if(x===undefined||x===null||x===''||typeof x==='number'&&!Number.isFinite(x))return ''
     if(typeof x==='number')return sheetNumber(ref,x,d.cols[j].pct,i%2)
     x=String(x)
     if(x.length>32767){
      const id=title+'!'+ref
      let a=0,k=0
      while(a<x.length){let b=Math.min(a+30000,x.length);if(/[\uD800-\uDBFF]/.test(x[b-1]))b--;big.push([id,++k,x.slice(a,b)]);a=b}
      x=t('见长文本表 ','See Long text · ')+id
     }
     return sheetString(ref,x,info?j?11:10:i%2?5:0)
    }).join('')
    zip.push(`<row r="${row}"${info?' ht="'+(String(v[1]).length>65?58:26)+'" customHeight="1"':''}>${cells}</row>`)
    if(i&&i%2048===0){officeStep(title+'   '+num(i)+' / '+num(len));await officePause()}
   }
   zip.push(`</sheetData>${info?'':'<autoFilter ref="A1:'+last+'"/>'}<pageMargins left="0.3" right="0.3" top="0.45" bottom="0.45" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`)
   zip.close()
  }
  if(p===pending.length-1&&big.length&&d.key!=='longText')pending.push(dataset('longText',t('长文本','Long text'),[exportField('cell','单元格','Cell',42),exportField('part','片段','Part'),exportField('text','原始文本','Text',90)],big))
 }
 if(pics.length)writeFiguresSheet(zip,newSheet,pics,links)
 zip.xml('xl/styles.xml',excelStyles(ctx),main+'styles+xml')
 rels.push([wb.length+1,'styles','styles.xml'])
 zip.xml('xl/workbook.xml',`<workbook xmlns="${sheetNS}" xmlns:r="${relNS}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${wb.join('')}</sheets></workbook>`,main+'sheet.main+xml')
 zip.xml('xl/_rels/workbook.xml.rels',xmlRels(rels))
}

function writeFiguresSheet(zip,newSheet,pics,links){
 const index=newSheet(t('插图','Figures'))
 let row=1,drawings=''
 zip.push(`<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="16" width="9.2" customWidth="1"/></cols><sheetData>`)
 for(const f of pics){
  const ratio=Math.min((f.structure?330:875)/f.w,610/f.h),cx=Math.round(f.w*ratio*9525),cy=Math.round(f.h*ratio*9525)
  const caption=f.title+(f.note?'   ·   '+f.note:'')
  zip.push(`<row r="${row}" ht="28" customHeight="1">${sheetString('A'+row,caption,9)}</row>`)
  drawings+=`<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${f.no}" name="${f.key}" descr="${xmlText(caption)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill>${blip(f)}</xdr:blipFill><xdr:spPr>${graphicShape(cx,cy)}</xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`
  row+=Math.ceil(f.h*ratio/20)+3
 }
 zip.push('</sheetData><drawing r:id="rId1"/></worksheet>')
 zip.close()
 zip.xml('xl/worksheets/_rels/sheet'+index+'.xml.rels',xmlRels([[1,'drawing','../drawings/drawing1.xml']]))
 zip.xml('xl/drawings/drawing1.xml',`<xdr:wsDr xmlns:xdr="${drawNS}/spreadsheetDrawing" xmlns:a="${drawNS}/main" xmlns:r="${relNS}">${drawings}</xdr:wsDr>`,'vnd.openxmlformats-officedocument.drawing+xml')
 zip.xml('xl/drawings/_rels/drawing1.xml.rels',xmlRels(links))
}
const wordSchema='vnd.openxmlformats-officedocument.wordprocessingml.'
function wText(text,props=''){
 const runs=String(text??'').split(/\r?\n/).map(s=>'<w:t xml:space="preserve">'+xmlText(s)+'</w:t>').join('<w:br/>')
 return `<w:r>${props?'<w:rPr>'+props+'</w:rPr>':''}${runs}</w:r>`
}
function wp(text,style='Normal',extra=''){
 return `<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${wText(text)}</w:p>`
}
function wordStyles(ctx){
 const font=xmlText(ctx.style.font)
 const style=(id,title,size,color,bold,before,after,keep=false)=>{
  const face=`<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="Microsoft YaHei" w:cs="Arial"/>`
  return `<w:style w:type="paragraph" w:styleId="${id}"${id==='Normal'?' w:default="1"':''}><w:name w:val="${title}"/>${id==='Normal'?'':'<w:basedOn w:val="Normal"/>'}<w:qFormat/><w:pPr>${keep?'<w:keepNext/>':''}<w:spacing w:before="${before}" w:after="${after}" w:line="268" w:lineRule="auto"/>${id==='Heading1'?'<w:outlineLvl w:val="0"/>':''}</w:pPr><w:rPr>${face}${bold?'<w:b/>':''}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr></w:style>`
 }
 return `<w:styles xmlns:w="${wordNS}">${style('Normal','Normal',21,'263744',false,0,105)}${style('Title','Title',38,'192F3D',true,120,200,true)}${style('Heading1','heading 1',26,'1B465E',true,260,120,true)}${style('Subtitle','Subtitle',20,'4D6372',false,10,155)}${style('Caption','Caption',18,'4C606D',false,80,100)}${style('Row','Data',17,'263744',false,40,40)}${style('Column','Column Header',17,'FFFFFF',true,55,55)}${style('Mast','Masthead',18,'235B77',true,0,90,true)}</w:styles>`
}
const pageNew='<w:pageBreakBefore/>'
function wordImage(f,scale=1){
 const factor=Math.min((f.structure?274:888)*scale/f.w,(f.structure?152:495)*scale/f.h)
 const cx=Math.round(f.w*factor*9525),cy=Math.round(f.h*factor*9525)
 return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${f.no}" name="${f.key}" descr="${xmlText(f.title)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="${drawNS}/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${f.no}" name="${f.key}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill>${blip(f)}</pic:blipFill><pic:spPr>${graphicShape(cx,cy)}</pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
}
const wordWidths=cols=>{
 const sum=cols.reduce((n,c)=>n+c.width,0)
 return cols.map(c=>Math.floor(14900*c.width/sum))
}
function wordGrid(widths){
 return `<w:tbl><w:tblPr><w:tblW w:w="14900" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="44" w:type="dxa"/><w:left w:w="93" w:type="dxa"/><w:bottom w:w="44" w:type="dxa"/><w:right w:w="93" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(v=>`<w:gridCol w:w="${v}"/>`).join('')}</w:tblGrid>`
}
function wordCell(content,width,bg){
 return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:shd w:val="clear" w:fill="${bg}"/><w:vAlign w:val="center"/></w:tcPr>${content}</w:tc>`
}
function wordRow(values,d,widths,i){
 const head=i<0,bg=head?'264253':i%2?'FFFFFF':'F0F4F6'
 const keep=values.every(v=>String(v||'').length<220)
 return `<w:tr><w:trPr>${keep?'<w:cantSplit/>':''}${head?'<w:tblHeader/>':''}</w:trPr>${values.map((v,j)=>{
  const align=typeof v==='number'?'<w:jc w:val="right"/>':''
  return wordCell(wp(outValue(v,d.cols[j]),head?'Column':'Row',align),widths[j],bg)
 }).join('')}</w:tr>`
}
async function writeWord(zip,ctx,sets,pics,links){
 const rels=[[1,'styles','styles.xml'],[2,'footer','footer1.xml'],...links]
 zip.xml('word/_rels/document.xml.rels',xmlRels(rels))
 zip.xml('word/styles.xml',wordStyles(ctx),wordSchema+'styles+xml')
 zip.xml('word/footer1.xml',`<w:ftr xmlns:w="${wordNS}"><w:p><w:pPr><w:pStyle w:val="Caption"/><w:tabs><w:tab w:val="right" w:pos="14840"/></w:tabs></w:pPr>${wText('GELAnalysis   /   Beta 1.0      ·      '+ctx.kind+'      ·      '+ctx.stamp)}<w:r><w:tab/></w:r><w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`,wordSchema+'footer+xml')
 zip.start('word/document.xml',wordSchema+'document.main+xml')
 zip.push(`<w:document xmlns:w="${wordNS}" xmlns:r="${relNS}" xmlns:a="${drawNS}/main" xmlns:wp="${drawNS}/wordprocessingDrawing" xmlns:pic="${drawNS}/picture"><w:body>`)
 zip.push(wp('GELAnalysis     /     Beta 1.0                             '+ctx.stamp,'Mast'))
 zip.push(wp(ctx.kind+'   ·   '+ctx.name,'Title'))
 const info=ctx.info.slice(4).filter(([k,v])=>!!v||v===0)
 zip.push(wp(info.map(([k,v])=>k+'  '+v).join('     /     '),'Subtitle'))
 for(const s of ctx.notes)zip.push(wp(s))
 if(!ctx.all)zip.push(wp(t('精简报告展示主要字段，每表最多 100 行，绘制前 20 位结构。工作簿提供完整数据。','Condensed report with up to 100 rows of key fields per table and the first 20 structure IDs. The workbook includes all data.'),'Caption'))
 const figures=pics.filter(f=>!f.structure),structures=pics.filter(f=>f.structure)
 for(const [i,f] of figures.entries()){
  const lead=i===0
  const heading=t('图 ','Figure ')+(i+1)
  if(!lead)zip.push(wp(heading+'    /    '+f.title,'Heading1',pageNew))
  zip.push(wordImage(f,lead?.68:1))
  zip.push(wp((lead?heading+'    /    '+f.title:'')+(f.note?'     '+f.note:''),'Caption','<w:jc w:val="center"/>'))
 }
 if(structures.length){
  zip.push(wp(t('结构索引','Structure index'),'Heading1',pageNew))
  zip.push(wordGrid([4966,4966,4966]))
  for(let i=0;i<structures.length;i+=3){
   let content=''
   for(let j=0;j<3;j++){
    const f=structures[i+j]
    content+=wordCell(f?wordImage(f,.92)+wp(f.title+'   '+f.note,'Caption','<w:jc w:val="center"/>'):'<w:p/>',4966,Math.floor(i/3)%2?'F5F7F8':'FFFFFF')
   }
   zip.push('<w:tr><w:trPr><w:cantSplit/></w:trPr>'+content+'</w:tr>')
  }
  zip.push('</w:tbl>')
 }
 const tables=readableSets(ctx,sets)
 for(const [nth,d] of tables.entries()){
  const widths=wordWidths(d.cols)
  officeStep(d.title)
  const hint=d.shown<d.length?num(d.shown)+' / '+num(d.length):num(d.length)
  zip.push(wp(d.title+'     ·     '+hint,'Heading1',!nth||d.shown>20?pageNew:''))
  const start=()=>zip.push(wordGrid(widths)+wordRow(d.cols.map(x=>x.title),d,widths,-1))
  start()
  for(let i=0;i<d.shown;i++){
   if(i&&i%30000===0){zip.push('</w:tbl>'+wp(d.title+'   ·   '+t('续','continued'),'Heading1',pageNew));start()}
   zip.push(wordRow(d.row(i),d,widths,i))
   if(i&&i%384===0){officeStep(d.title+'   '+num(i)+' / '+num(d.shown));await officePause()}
  }
  zip.push('</w:tbl>')
 }
 zip.push(`<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="810" w:right="965" w:bottom="870" w:left="965" w:header="380" w:footer="405" w:gutter="0"/></w:sectPr></w:body></w:document>`)
 zip.close()
}
