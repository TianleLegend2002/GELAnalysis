'use strict'
// A local table session. It never reads the active project, its raw data or its labels.
const CountSpace=(()=>{
 // The walkthrough owns a private instance with no file inputs or listeners.
 // Reuse the actual chart, controls and workbook without resetting a live import.
 function session(practice=false){
 let matrix=[],ledger=null,task=0,busy=false,data=null,sampleDemo=false,problem='',progress='',group=0,offset=0,axis='top10'
 const batchSize=8
 const colors=['#163e70','#2776ab','#11a093','#88c5bd','#c5d4e3']
 const bounds=['1','2–10','11–100','101–1000','1001+']
 const title=()=>t('多样本分析','Count matrices')
 const ready=()=>!!data&&!busy&&!matrix.length&&!ledger
 const pending=()=>busy
 const metrics=()=>({
  top10:t('前十项占比','Top-ten share'),
  rare:t('等深度预期条目数','Depth-matched richness'),
  richness:t('不同条目数','Distinct entries'),
  effective:t('有效条目数','Effective entries'),
  entropy:t('香农熵（比特）','Shannon entropy (bits)'),
  readSingleton:t('单次条目的计数占比','Singleton share'),
  collision:t('同条目概率','Collision probability'),
  total:t('总计数','Total counts')
 })
 const displayMetric=(x,k=axis)=>{
  if(x===null||x===undefined)return '—'
  if(['top10','readSingleton','collision'].includes(k))return (x===0?'0':x<0.000001?(100*x).toExponential(2):(100*x).toFixed(k==='collision'||x<.01?4:2))+'%'
  return ['total','richness'].includes(k)?num(x):x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 }
 const groupLabel=g=>[g[0].library,g[0].target,g[0].series,g[0].stage].join(' / ')
 function msg(error){
  const [code,line]=(error.message||'').split(' #')
  const m={
   PBATCH:t('一次选择 1–8 张表，每张最多 64 列样本。','Select 1–8 tables with up to 64 samples each.'),
   PBIG:t('计数表合计须在 128 MiB 以内。','The count tables exceed 128 MiB in total.'),
   EXT:t('请选择 UTF-8 编码的 CSV 或 TSV 文件。','Choose a UTF-8 CSV or TSV file.'),
   PCROSS:t('多张表出现相同样本名。每个样本只能有一列完整计数。','Sample names repeat across tables. Submit one complete column per sample.'),
   PKIND:t('请统一表格类型和 total 行的有无。','Use the same format and total-row convention in every table.'),
   PHEADER:t('登记表应使用示例中的九列，大小不超过 128 KiB。','Use the nine ledger columns in the example. Maximum size is 128 KiB.'),
   PROW:t('检查登记表中的代号、轮次、跨度、总数及校验值。','Check the ledger codes, rounds, spans, totals and digests.'),
   PCELL:t('样本名或系列内轮次重复，请用不同的系列区分重复样本。','A sample or a round repeats within a series. Use separate series for replicates.'),
   PSPAN:t('同一系列中的跨度不一致。','The span changes within a series.'),
   PCHECK:t('校验值应全部填写或全部留空。','Fill in all digests or leave all of them blank.'),
   PCOLS:t('每个样本必须在登记表和计数表中各出现一次。','Each sample must occur once in the ledger and once in the count tables.'),
   PTOTAL:t('样本的登记总数与列总数不同。','A ledger total differs from the corresponding sample count.'),
   PDIGEST:t('样本校验失败。请核对计数表与登记表是否属于同一批次。','A sample digest failed. Check that the counts and ledger belong together.'),
   MATRIX:t('首行应为 1–64 个唯一的样本代号，例如 A01、A02。首列也可用 row 或 frequency。','Use 1–64 unique sample codes such as A01 and A02. An optional first column is row or frequency.'),
   MATROW:t('列数或格式有误。请检查空行、引号及分隔符。','Check column count, blank lines, quotes and delimiters.'),
   MATINT:t('计数须为非负安全整数，不能留空。','Use nonnegative safe integers without missing cells.'),
   MATLIMIT:t('本批超过行数、计数单元格数或频数类别上限。请查看帮助。','Batch limit exceeded for rows, cells or frequency classes. See Help.'),
   MATORDER:t('行号或频次须为递增的正整数。','Row or frequency indices must be positive and strictly increasing.'),
   MATZERO:t('每个样本的总计数须大于零。','Every sample needs a positive total.'),
   MATBAL:t('total 行与实际列总数不同。','The total row disagrees with the count columns.'),
   SIZE:t('文件为空或超过 128 MiB。','File empty or larger than 128 MiB.'),
   EMPTY:t('请先选择计数表。','Select count tables first.')
  }
  return (m[code]||t('读入失败，请检查文件格式和总数。','Import failed. Check the file format and totals.'))+(line&&/^\d+$/.test(line)?t(' 第 ',' Row ')+line+t(' 行。','.'): '')
 }
 function redraw(top=false){
  if(page==='batch'&&$('#page'))refreshPage(top)
  syncWindowState()
 }
 function clear(){
  ++task;busy=false;matrix=[];ledger=null;sampleDemo=false;data=null;problem='';progress='';offset=0;group=0;axis='top10'
 }
 async function readFile(f){
  if(!f||!/\.(csv|tsv)$/i.test(f.name))throw Error('EXT')
  if(!f.size)throw Error('SIZE')
  const b=await f.arrayBuffer()
  try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{throw Error('EXT')}
 }
 function picked(kind,files){
  if(busy||!files.length)return
  ++task;data=null;problem='';sampleDemo=false;offset=0;group=0
  if(kind==='pick'){matrix=Array.from(files); if(matrix.length>8)problem=msg(Error('PBATCH'))}
  else ledger=files[0]
  redraw()
 }
 async function load(isDemo=false){
  if(busy)return
  const id=++task
  const jobs=matrix.slice(),reg=ledger
  if(isDemo){matrix=[];ledger=null}
  busy=true;data=null;problem='';group=0;offset=0;sampleDemo=false
  progress=t('正在核对样本…','Checking samples…');redraw(true)
  let stage=''
  try{
   if(!isDemo){
    if(!jobs.length)throw Error('EMPTY')
    if(jobs.length>8)throw Error('PBATCH')
    if(jobs.reduce((s,v)=>s+v.size,0)>134217728)throw Error('PBIG')
    if(reg&&reg.size>131072)throw Error('PHEADER')
   }
   const meta=isDemo?countsExample.ledger:reg?await readFile(reg):''
   const inputs=isDemo?[countsExample.table]:jobs.map((f,i)=>async()=>{
    stage=t('表 ','Table ')+(i+1)+' / '+jobs.length
    progress=stage
    if(id===task&&$('#cb-progress'))$('#cb-progress').textContent=progress
    return readFile(f)
   })
   if(id!==task)return
   const x=await GELMulti.summarizeMany(inputs,meta,()=>id===task)
   if(id!==task)return
   data=x;sampleDemo=isDemo;matrix=[];ledger=null
  }catch(e){
   if(id===task)problem=(stage&&/^(MAT|EXT|SIZE|PKIND|PCROSS)/.test(e.message)?stage+' · ':'')+msg(e)
  }finally{
   if(id===task){busy=false;progress='';redraw(true)}
  }
 }
 const button=(id,ic,text,cls='btn compact')=>btn('batchAction',ic,text,cls,id)
 const hiddenFiles=()=>practice?'':`<input hidden type="file" multiple id="cb-files" accept=".csv,.tsv" aria-label="${t('选择计数表','Select count tables')}"><input hidden type="file" id="cb-meta" accept=".csv,.tsv" aria-label="${t('选择样本登记表','Select sample ledger')}">`
 function intro(){
  const block=(id,name,detail,val)=>`<div class="cb-picker">
  <span class="cb-step">${id==='pick'?'01':'02'}</span><div class="cb-field"><h3>${name}</h3><span title="${esc(val||detail)}">${esc(val||detail)}</span></div>
  <div class="actions">${button(id,'folder',val?t('更换','Change'):t('选择文件','Choose files'))}${val?ib('batchAction','close',t('移除','Remove'),id==='pick'?'dropTable':'dropLedger'):''}</div></div>`
  const caption=matrix.length>1?t(matrix.length+' 张表 · ',' '+matrix.length+' tables · '):''
  return `<section id="countSpace" class="cb">
    <div class="between cb-head"><h1>${title()}</h1>${button('demo','play',t('载入示例 · 44 个样本','Load example · 44 samples'))}</div>
    <div class="cb-start">
    <div class="cb-intro"><div class="cb-badge">${icon('matrix',22)}</div><div><h2>${t('从计数表比较样本分布','Compare distributions from count tables')}</h2><p>${t('每列一个样本，按统一深度计算预期条目数。','Each column represents one sample. Compare expected richness at a common depth.')}</p></div></div>
    ${block('pick',t('计数表','Count tables'),t('CSV / TSV · 至多 8 张表，每张 64 个样本','CSV / TSV · Up to 8 tables of 64 samples'),matrix.length?caption+matrix.map(f=>f.name).join(' · '):'')}
    ${block('meta',t('样本登记表（可选）','Sample ledger (optional)'),t('关联文库、靶点、轮次和测量阶段','Link libraries, targets, rounds and stages'),ledger?.name)}
    ${problem?`<div class="cb-problem" role="alert">${esc(problem)}</div>`:''}
    <div class="between cb-start-actions"><div class="actions">${button('files','down',t('示例文件','Example files'),'textbtn')}${button('help','book',t('表格格式','Table format'),'textbtn')}</div>
    <button class="btn primary" data-go="batchAction" data-val="load" ${matrix.length&&matrix.length<=8?'':'disabled'}>${t('开始分析','Analyze')}${icon('right',15)}</button></div></div>
    <p class="cb-tip">${t('在本机临时分析。切换页面会保留结果，退出前请导出。','This session stays on this computer. Switching views keeps results. Export before quitting.')}</p>${hiddenFiles()}</section>`
 }
 const getGroup=()=>data.mapped?data.series[group]:data.entries
 const getRows=()=>getGroup().slice(offset,offset+batchSize)
 const legend=()=>bounds.map((label,i)=>`<span><i style="background:${colors[i]}"></i>${label}</span>`).join('')
 function figure(rows,standalone=false){
  const ink=standalone?'#172c40':'var(--ink)',muted=standalone?'#52657a':'var(--muted)',line=standalone?'#dce4ec':'var(--line)',accent=standalone?'#2468a6':'var(--indicator)'
  const dataLabel=data.mapped?groupLabel(rows):t('独立样本','Individual samples')
  const label=metrics()[axis]
  const w=984,h=standalone?312:244
  const barY=standalone?52:4
  const txt=(x,y,v,size=13,fill=muted,align='start',bold=450)=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${bold}" fill="${fill}" text-anchor="${align}">${esc(v)}</text>`
  const parts=[`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label+' · '+dataLabel)}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif"><title>${esc(dataLabel+' · '+label)}</title>`]
  if(standalone){
    parts.push(`<rect height="${h}" width="${w}" fill="white"/>`,txt(14,23,label+'   ·   '+dataLabel,15,ink,'start',600),txt(500,23,t('排名区间占比','Share by rank'),14,ink,'start',600))
    bounds.forEach((z,i)=>{const x=500+i*94;parts.push(`<rect x="${x}" y="31" width="12" height="10" rx="1" fill="${colors[i]}"/>`,txt(x+16,41,z,12))})
    parts.push(txt(14,h-9,'GELAnalysis  /  '+(sampleDemo?t('示例数据','Example data'):t('本机导入','Local import'))+'   ·   '+t('样本','Samples')+' '+(offset+1)+'–'+(offset+rows.length)+' / '+getGroup().length,12))
  }
  const ys=rows.map(r=>r[axis]),vs=ys.filter(y=>y!=null)
  const pct=['top10','readSingleton','collision'].includes(axis)
  const max=Math.max(0,...vs),p=max>0?10**Math.floor(Math.log10(max)):1
  let lim=max>0?Math.ceil(max*2/p)*p/2:1
  if(pct)lim=Math.min(1,lim)
  const y0=barY+40,bottom=barY+200
  const preferSequence=data.mapped&&rows.length>1
  const gap=rows.length>1?360/(rows.length-1):1
  const xx=i=>rows.length>1?100+gap*i:280
  const yy=y=>bottom-(y/lim)*(bottom-y0)
  const tick=y=>y===0?'0':pct?(y*100<.001?(100*y).toExponential(1):+((100*y).toPrecision(3)))+'%':y>99999?y.toExponential(1):+y.toPrecision(4)
  const name=(r,i)=>data.mapped?'R'+r.round:r.sample.length>7?'#'+(offset+i+1):r.sample
  for(let j=0;j<=4;j++){
    let z=lim*j/4,y=yy(z)
    parts.push(`<path d="M65 ${y} H484" stroke="${line}" stroke-width="1"/>`,txt(58,y+4,tick(z),11.5,muted,'end'))
  }
  const rowGap=Math.min(52,198/rows.length),barH=Math.min(25,rowGap*.62),top=barY+121-(rows.length-1)*rowGap/2
  for(let i=0;i<rows.length;i++){
   const r=rows[i],x=xx(i),v=ys[i],b=top+i*rowGap
   const caption=name(r,i)
   if(preferSequence&&i&&v!=null&&ys[i-1]!=null&&r.round===rows[i-1].round+1)parts.push(`<path d="M${xx(i-1)} ${yy(ys[i-1])} L${x} ${yy(v)}" stroke="${accent}" stroke-width="2.4" fill="none"/>`)
   if(v!=null&&!preferSequence)parts.push(`<rect x="${x-13}" width="26" y="${yy(v)}" height="${Math.max(0,bottom-yy(v))}" fill="${accent}" opacity=".17" rx="2"/>`)
   parts.push(txt(x,bottom+24,caption,12,muted,'middle'))
   let bx=580
   parts.push(txt(bx-10,b+4,caption,12,ink,'end',550))
   for(let j=0;j<5;j++){
     const wid=380*r.mass[j]
     parts.push(`<rect x="${bx}" y="${b-barH/2}" width="${wid}" height="${barH}" fill="${colors[j]}"><title>${esc(r.sample+' · '+bounds[j]+' · '+displayMetric(r.mass[j],'top10'))}</title></rect>`)
     bx+=wid
   }
  }
  for(let i=0;i<rows.length;i++){
   const v=ys[i],x=xx(i),y=v==null?bottom:yy(v),s=displayMetric(v)
   if(v!=null)parts.push(`<circle cx="${x}" cy="${y}" r="4.7" fill="${accent}" stroke="${standalone?'white':'var(--surface)'}" stroke-width="1.5"><title>${esc(rows[i].sample+' · '+s)}</title></circle>`)
   if(s.length*6.6<Math.min(gap,84)||rows.length===1&&s.length<22)parts.push(txt(x,y-12,s,12.3,ink,'middle',600))
  }
  parts.push('</svg>')
  return {w,h,key:'distributions',title:label+' · '+dataLabel,note:sampleDemo?t('示例','Example'):'',svg:parts.join('')}
 }

 function sourceName(){
  if(sampleDemo)return t('示例 · 44 个样本','Example · 44 samples')
  return t('本机导入','Local import')
 }
 function status(){
  if(data.checked)return t('总数和校验值一致','Totals and digests match')
  if(data.mapped)return t('登记总数一致','Ledger totals match')
  if(data.declared)return t('列总数一致','Column totals match')
  return t('未提供核对总数','No reference totals')
 }
 function notes(){
  const x=data,tip=[]
  if(!x.mapped)tip.push(t('未载入登记表。样本按输入顺序独立展示。','No ledger. Samples are shown separately in input order.'))
  if(x.duplicateGroups)tip.push(t(x.duplicateGroups+' 组样本频数分布相同，未合并。',x.duplicateGroups+' groups share identical histograms. All are retained.'))
  if(x.entries.some(r=>r.ceiling))tip.push(t('部分样本至多有十个条目，前十项占比固定为 100%。','Some samples have at most ten entries. Their top-ten share is necessarily 100%.'))
  if(axis==='collision'&&getRows().some(r=>r.total<2))tip.push(t('总计数为 1 时，同条目概率未定义。','Collision probability is undefined for a total of one.'))
  return tip.join(' ')
 }
 function resultTable(rows,print=false){
  const cols=[['sample',t('样本','Sample')],...(data.mapped?[['round',t('轮次','Round')]]:[]),
    ['total',t('总计数','Total')],['richness',t('条目数','Entries')],['top10',t('前十项占比','Top ten')],['entropy',t('熵 (bit)','Entropy')],['rare',t('等深度条目数','Matched')]]
  if(!print&&!cols.map(c=>c[0]).includes(axis))cols.push([axis,metrics()[axis]])
  return table(cols.map(c=>c[1]),rows.map((r,i)=>'<tr>'+cols.map(([k])=>'<td>'+esc(k==='sample'?(!print&&!data.mapped&&r.sample.length>7?'#'+(offset+i+1)+' · ':'')+r.sample:k==='round'?'R'+r.round:displayMetric(r[k],k))+'</td>').join('')+'</tr>'))
 }
 function display(){
  if(busy)return `<section class="cb" id="countSpace"><h1>${title()}</h1><div class="cb-picker" role="status"><i class="spinner"></i><b id="cb-progress">${esc(progress)}</b>${button('clear','close',t('取消','Cancel'))}</div></section>`
  if(!data)return intro()
  const x=data,g=getGroup(),rows=getRows()
  const nav=x.mapped?`<div class="actions cb-groups">
    <span class="cb-mini">${t('系列','Series')} ${group+1} / ${x.series.length}</span>
    <select id="cb-group" aria-label="${t('文库 / 靶点 / 系列 / 阶段','Library / target / series / stage')}">${options(x.series.map((g,i)=>[String(i),groupLabel(g)]),group)}</select>
    <button class="iconbtn" data-go="batchAction" data-val="prev" aria-label="${t('上一组','Previous series')}" ${group?'':'disabled'}>${icon('left')}</button>
    <button class="iconbtn" data-go="batchAction" data-val="next" aria-label="${t('下一组','Next series')}" ${group<x.series.length-1?'':'disabled'}>${icon('right')}</button>
   </div>`:''
  const line=notes()
  const sum=[[t('样本','Samples'),num(x.entries.length)],[t('系列','Series'),x.mapped?num(x.series.length):'—'],[t('合计计数','Combined counts'),x.entries.reduce((n,r)=>n+BigInt(r.total),0n).toLocaleString('en-US')],[t('统一深度','Shared depth'),num(x.depth)]]
  const pager=g.length>batchSize?`<div class="actions cb-pager">${button('before','left',t('上一页','Back'))}<span>${offset+1}–${offset+rows.length} / ${g.length}</span>${button('after','right',t('下一页','Next'))}</div>`:''
  return `<section id="countSpace" class="cb">
    <div class="between cb-head"><div class="actions"><h1>${title()}</h1>${badge(sourceName())}</div><div class="actions">${button('files','folder',t('示例文件','Examples'),'textbtn')}${button('clear','reload',t('重新导入','New import'))}</div></div>
    <div class="cb-kpis">${sum.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div>
    <div class="between cb-legend"><div class="actions">${nav||`<h2>${t('样本分布','Sample distributions')}</h2>`}</div><small class="${x.checked||x.declared||x.mapped?'cb-verified':''}">${status()}</small></div>
    <div class="cb-plot"><div class="cb-plot-head"><select id="cb-axis" aria-label="${t('比较指标','Comparison metric')}">${options(Object.entries(metrics()),axis)}</select>
      <div class="cb-key"><b>${t('排名','Ranks')}</b>${legend()}</div></div>
      ${figure(rows).svg}
    </div>
    <div class="between cb-table-head"><h2>${t('样本明细','Sample detail')}</h2>${pager}${button('svg','down',t('保存图形','Save chart')+' · SVG','textbtn')}</div>
    <div class="cb-table">${resultTable(rows)}</div>
    ${line?`<p class="cb-tip">${esc(line)}</p>`:''}
    <p class="cb-tail">${t('每列按本样本总计数归一化。统一深度仅用于计算预期条目数。','Shares use each column’s own total. Only expected richness uses the shared depth.')}${sampleDemo?'　Benz et al. · 10.1002/pro.70174':''}</p>
    ${hiddenFiles()}</section>`
 }
 function exports(){
  if(!ready()){toast(t('请先完成多样本分析。','Analyze your tables first.'));return}
  modal='export'
  dialog(t('导出多样本结果','Export count results'),exportOptions(),'','narrow')
 }
 function exportOptions(){
  const opt=(v,ic,l)=>btn('download',ic,l,'',v)
  return `<div class="stack outputChoices">
    <h3>${t('全部样本','All samples')} · ${data.entries.length}</h3>
    <div class="rowlist">${opt('xlsx','grid',t('Excel 工作簿与当前图形','Excel with current chart'))}${opt('csv','file',t('汇总表','Summary')+' · CSV')}${opt('tsv','file',t('汇总表','Summary')+' · TSV')}${opt('json','stack',t('指标与核对信息','Metrics and checks')+' · JSON')}${data.mapped?opt('ledger','list',t('样本登记表','Sample ledger')+' · CSV'):''}</div>
    <h3>${t('当前图形与明细','Visible chart and detail')} · ${getRows().length}</h3>
    <div class="rowlist">${opt('svg','chart',t('矢量图','Vector chart')+' · SVG')}${opt('print','file',exportMenuPDF())}</div>
   </div>`
 }
 function sheet(){
  const csv=GELMulti.summary(data).trim().split('\n')
  const keys=csv.shift().split(',')
  const labels=['样本','文库','靶点','系列','轮次','阶段','跨度','总计数','条目数','前十项占比','熵 (bit)','有效条目数','不同条目占比','同条目概率','单次条目数','单次条目的计数占比','统一深度','等深度预期条目数','第 1 名','第 2–10 名','第 11–100 名','第 101–1000 名','第 1001 名起','同分布参照','条目数 ≤ 10','校验通过']
  const fields=keys.map((k,i)=>exportField(k,labels[i],k.replaceAll('_',' '),Math.max(15,k.length+5,labels[i].length*2+5)))
  const rows=csv.map(line=>line.split(',').map((s,i)=>s!==''&&!([0,1,2,3,5,23].includes(i))?Number(s):s))
  return dataset('distributions',t('样本分布','Distributions'),fields,rows)
 }
 function exportName(){
  return data.mapped?groupLabel(getRows()):t('独立样本','Independent samples')
 }
 const save=(format,text)=>bridge('save',text,{format,batch:true})
 async function exportFile(f){
  if(!ready()){toast(t('请先完成多样本分析。','Analyze your tables first.'));return}
  const x=data,rows=getRows(),drawing=figure(rows,true)
  const scope=exportName(),name=sourceName(),stamp=new Date().toLocaleDateString('sv-SE')
  const notesAll=[status(),t('份额均为 0 到 1 之间的小数。各样本单独排名。等深度条目数是无放回抽样的期望。','Shares are fractions from 0 to 1. Ranks are computed per sample. Matched richness is an expectation under sampling without replacement.'),...(sampleDemo?['Benz et al. (2025), 10.1002/pro.70174']:[])]
  if(modal==='export')closeDialog()
  if(f==='csv'||f==='tsv'||f==='ledger'){
    let text=f==='ledger'?GELMulti.ledger(x):GELMulti.summary(x)
    if(f==='tsv')text=text.replaceAll(',','\t')
    save(f==='ledger'?'csv':f,'\ufeff'+text);return
  }
  if(f==='svg'){save('svg',drawing.svg);return}
  if(f==='json'){
    const {series,entries,...meta}=x
    save('json',JSON.stringify({application:'GELAnalysis',version:'Beta 1.0',example:sampleDemo,source:sampleDemo?'10.1002/pro.70174':'local',...meta,bands:bounds,entries},null,2));return
  }
  if(f==='print'){
    $('#print').innerHTML=`<div class="printbody"><h1>GELAnalysis · ${title()}</h1><p>${esc(name)} · ${esc(scope)} · ${stamp}</p>
     <p>${t('当前页','Current page')} · ${rows.length} / ${x.entries.length}　${t('统一深度','Shared depth')} ${x.depth}　${esc(status())}</p>
     <div style="width:100%">${drawing.svg.replace('width="984"','style="max-width:100%;height:auto" width="984"')}</div>
     ${resultTable(rows,true)}<p>${t('各样本单独排名。表内占比以百分数显示。','Entries are ranked within each sample. Shares in this table are percentages.')}</p>${sampleDemo?'<p>10.1002/pro.70174</p>':''}</div>`
    requestAnimationFrame(()=>bridge('print','',{batch:true}));return
  }
  if(f!=='xlsx'||exportingNow)return
  const ctx={kind:title(),name,stamp,all:true,style:{...structuredClone(figStyle),font:'Arial',colors:[...colors,'#d08236','#704d9b','#55657a']},info:[
    [t('来源','Source'),name],[t('导出日期','Date'),stamp],[t('样本数','Samples'),x.entries.length],[t('统一深度','Shared depth'),x.depth],
    [t('系列','Series'),x.mapped?x.series.length:'—'],[t('图形范围','Chart scope'),scope+' · '+rows.map(r=>r.sample).join(', ')]
   ],notes:notesAll}
  exportingNow=true;syncWindowState()
  try{const output=await officeDocument('xlsx',ctx,[sheet()],[drawing],[]);save('xlsx',bytesBase64(output))}
  finally{exportingNow=false;syncWindowState()}
 }
 function act(k){
  if(k==='clear'||k==='reset'){
   if(k==='clear'&&data&&!sampleDemo){
    modal='batchReset'
    dialog(t('重新导入？','Start a new import?'),t('当前多样本结果将清除。源文件和已导出的文件会保留。','This clears the current matrix results. Original files and exports are kept.'),btn('close','',t('取消','Cancel'))+button('reset','',t('重新导入','New import'),'btn primary'),'narrow')
    return
   }
   if(modal==='batchReset')closeDialog()
   clear();redraw(true);return
  }
  if(busy)return
  if(k==='files'){bridge('examples');return}
  if(k==='help'){panelHelp();return}
  if(k==='demo'||k==='load'){load(k==='demo');return}
  if(k==='pick'||k==='meta'){
   const input=$(k==='pick'?'#cb-files':'#cb-meta')
   if(!input)return
   if(data){toast(t('请先点「重新导入」。','Choose New import first.'));return}
   input.value='';input.click();return
  }
  if(k==='dropTable'||k==='dropLedger'){
   if(k==='dropTable')matrix=[]
   else ledger=null
   problem='';redraw();return
  }
  if(!data)return
  if(k==='svg'){exportFile('svg').catch(notifyError);return}
  if(k==='next'||k==='prev'){group=Math.max(0,Math.min(data.series.length-1,group+(k==='next'?1:-1)));offset=0}
  if(k==='before'||k==='after')offset=Math.max(0,Math.min(Math.floor((getGroup().length-1)/batchSize)*batchSize,offset+(k==='after'?batchSize:-batchSize)))
  redraw()
 }
 if(practice)return {
  intro, display, exportOptions,
  async example(keep){
   if(!data){
    const sample=await GELMulti.summarizeMany([countsExample.table],countsExample.ledger,keep)
    if(!keep())return
    data=sample;sampleDemo=true
   }
   const rows=getRows()
   return {samples:data.entries.length,groups:data.series.length,
     points:rows.map(r=>({sample:r.sample,round:'R'+r.round,value:r.top10,label:displayMetric(r.top10)}))}
  },
  saveExample:()=>exportFile('xlsx')
 }
 document.addEventListener('change',e=>{
  if(page!=='batch'||busy)return
  const a=e.target
  if(a.id==='cb-files'||a.id==='cb-meta'){picked(a.id==='cb-files'?'pick':'meta',a.files);return}
  if(a.id==='cb-group'&&data&&data.series[+a.value]){group=+a.value;offset=0;redraw();focusControl($('#cb-group'))}
  if(a.id==='cb-axis'&&data&&Object.hasOwn(metrics(),a.value)){axis=a.value;redraw();focusControl($('#cb-axis'))}
 })
 return {title,display,act,exports,exportFile,pending,ready}
 }
 return {...session(),practice:()=>session(true)}
})()

