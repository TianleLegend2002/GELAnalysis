'use strict'
// The same field definitions feed the spreadsheet, the print view, and the Word report.
const reportScope=()=>page==='batch'?(CountSpace.ready()?'batch':'none'):page==='series'?studio.compare?'series':'none':page==='round'?studio.key===projectKey()&&studio.result?'round':'none':'qc'
const reportFocus=()=>focus>=0&&P.entries[focus]?label(P.entries[focus]):t('全部数据','All data')
const exportField=(code,zh,en,width=14,pct=false)=>({code,title:t(zh,en),width,pct})
function dataset(key,title,cols,rows,values=e=>e,more={}){
 return {key,title,cols,length:rows.length,row:i=>values(rows[i],i),...more}
}
function infoGrid(key,title,rows){
 return dataset(key,title,[exportField('field','项目','Field',29),exportField('value','值','Value',68)],rows)
}
function sampleData(a){
 const head=[
 ['sample','样本','Sample',20],['file','文件','File',32],['kind','类型','Type'],['read','读端','Read'],['observations','读段 / 计数','Reads / counts',17],['bases','碱基','Bases'],['q20_pct','Q20 (%)','Q20 (%)',15,true],['q30_pct','Q30 (%)','Q30 (%)',15,true],['gc_pct','GC (%)','GC (%)',15,true],['mean_bp','平均长度','Mean bp'],['group','组别','Group',18],['round','轮次','Round'],['replicate','重复','Replicate'],['technology','平台','Platform',20],['molecule','分子','Molecule',20],['barcode','条码','Barcode',18],['output_id','输出 ID','Output ID',20],['pair','配对','Pair',18],['checked','抽样数','Checked'],['distinct','不同序列','Distinct'],['singletons','单次出现','Singletons'],['rows','计数表行数','Table rows'],['positive','非零行','Nonzero rows'],['note','备注','Notes',32]
 ]
 return dataset('samples',t('样本汇总','Samples'),head.map(a=>exportField(...a)),a,e=>[
  e.sample,e.file,e.kind,e.mate,e.reads,e.bases||null,e.kind==='FASTQ'?100*e.q20/e.bases:null,e.kind==='FASTQ'?100*e.q30/e.bases:null,e.bases?100*(e.composition[1]+e.composition[2])/e.bases:null,e.bases?e.bases/e.reads:null,localText(e.group),e.round,e.replicate,e.tech,localText(e.molecule),e.barcode,e.splitID,e.kind==='Counts'?'':pairText(e),e.uniqueSample||null,e.uniqueCount??null,e.singletons??null,e.rows||null,e.rows?e.positive:null,localText(e.note)
 ],{printCols:[0,2,3,4,5,6,7,8,9]})
}
function methodRows(spec){
 const s=spec,small=s.kind==='small'
 const kn=clusterOptions().find(([id])=>id===s.cluster)?.[1]||'—'
 const yesNo=x=>x?t('是','Yes'):t('否','No')
 return [
  [t('文库内容','Library content'),kindName(s.kind)],[t('轮次名称','Round'),s.label],[t('展示数量','Top N'),s.top],
  [t('计数口径','Count unit'),s.weight==='unique'?t('不同 DNA 编码','Distinct DNA encodings'):t('读段 / 对','Reads / pairs')],
  [t('质控预设','QC preset'),s.preset],[t('质控剔除','Apply QC'),yesNo(s.qc)],
  ...(s.qc?[[t('平均 Q 下限','Minimum mean Q'),s.minMean],[t('低于 Q20 上限 (%)','Maximum below Q20 (%)'),s.maxLow],[t('模糊碱基上限','Maximum ambiguous bases'),s.maxN],[t('最短读长','Min length'),s.minLen],[t('最长读长','Max length'),s.maxLen||'—'],[t('预期错误上限','Maximum expected errors'),s.maxEE||'—']]:[]),
  ...(s.kind==='peptide'?[[t('阅读框','Frame'),'+'+(1+s.frame)],[t('终止密码子','Stop codons'),s.stop],[t('末尾余数','Partial codon'),s.incomplete],[t('自定义密码子','Reassigned codons'),s.recode||'—']]:[]),
  ...(small?[[t('连接方式','Structure interpretation'),s.join]]:[[t('聚类算法','Clustering'),kn],...(s.cluster==='kmer'?[['k',s.kmer],['Jaccard ≥',1-s.distance/10]]:s.cluster==='exact'?[]:[[t('距离上限','Max distance'),s.distance]])]),
  [t('计数并列处理','Tie rule'),t('按分子标识升序排列','Ascending molecule ID')]]
}
function dataTables(context,withPositions=true){
 const project=context.project||scopedProject()
 const {c,r,a,scope}=context,cols=(...v)=>v.map(x=>exportField(...x)),all=[]
 const rank=['rank','全局排名','Overall rank',13],id=['id','分子序列','Sequence',30],smiles=['id','SMILES / 组合','SMILES / modules',42]
 const count=['count','丰度','Count'],share=['pct','总占比 (%)','Overall (%)',17,true]
 if(c){
  const isChem=c.kind==='small'||c.kind==='parts'
  const items=[
   ['index','序号','Index',10],isChem?smiles:id,...c.labels.flatMap((l,i)=>[
    ['r'+(i+1)+'_pct',l+' (%)',l+' (%)',17,true],['r'+(i+1)+'_count',l+' 计数',l+' count',14],['r'+(i+1)+'_rank',l+' 排名',l+' rank',14]]),
   ['delta_pp','变化 (百分点)','Change (pp)',16],['ratio','倍数','Fold',14],['log2_fc','log₂ 倍数','log₂ FC',14]
  ]
  const end=items.length,overview=[0,1,...c.labels.map((_,i)=>i*3+2),end-3,end-2,end-1]
  all.push(dataset('comparison',t('轮间比较','Comparison'),cols(...items),c.rows,e=>[e.rank,e.id,...e.points.flatMap(p=>[p.pct,p.count,p.rank]),e.delta,e.ratio,e.log2],{printCols:overview}))
  all.push(dataset('sources',t('轮次来源','Sources'),cols(['label','轮次','Round',19],['project','项目','Project',30],['sample','样本','Sample',24],['total','分母','Denominator',16],['unit','口径','Unit'],['kind','内容','Content',24],['qc','质控','QC preset'],['decoder','解码方式','Decoding',18]),c.sources,e=>[e.label,e.project,e.sample,e.total,e.settings.weight,kindName(e.settings.kind),e.settings.preset,e.settings.kind==='small'?e.settings.join:e.settings.kind]))
  {
   all.push(dataset('long',t('各轮明细','Observations'),cols(['index','序号','Index',10],isChem?smiles:id,['round','轮次','Round',24],rank,count,share),{length:c.rows.length*c.labels.length},(_,i)=>{
    const e=c.rows[Math.floor(i/c.labels.length)],j=i%c.labels.length,q=e.points[j]
    return [e.rank,e.id,c.labels[j],q.rank,q.count,q.pct]
   },{detailed:true}))
  }
  return all
 }
 if(r){
  const s=r.spec,small=s.kind==='small'
  const fields=cols(rank,small?smiles:id,count,share,...(small?[['status','结构来源','Origin',18],['parts','组成模块','Components',42]]:[['cluster','簇','Cluster',12],['local_rank','簇内排名','Within rank',12],['local_pct','簇内占比 (%)','Within (%)',16,true]]),['reads','读段 / 对','Reads / pairs'],['raw_pct','占解码前 (%)','Before decoding (%)',23,true],['dna','代表 DNA','Example DNA',34])
  const values=e=>[e.rank,e.id,e.count,e.pct,...(small?[molStatus(e.status),(e.parts||[]).join(' · ')]:[e.cluster,e.localRank,e.localPct]),e.reads,e.readPct,e.representativeDNA]
  const pr=small?[0,1,2,3,4,5]:[0,1,2,3,4,5,6]
  all.push(dataset('molecules',t('全部分子','All molecules'),fields,r.rows,values,{printCols:pr}))
  all.push(dataset('top','Top '+s.top,fields,r.rows.slice(0,s.top),values,{printCols:pr}))
  if(!small){
   all.push(dataset('clusters',t('簇汇总','Clusters'),cols(['rank','簇排名','Cluster rank'],['cluster','簇','Cluster',12],['id','代表序列','Representative',32],['size','分子种数','Distinct'],count,share),r.clusters,g=>[g.rank,g.key,g.id,g.size,g.count,g.pct]))
   const ix=r.clusters.flatMap(g=>g.members)
   all.push(dataset('members',t('簇内分子','Cluster members'),[4,5,1,2,6,0,3].map(i=>fields[i]),ix,j=>{const e=r.rows[j];return [e.cluster,e.localRank,e.id,e.count,e.localPct,e.rank,e.pct]},{detailed:true}))
   if(withPositions&&r.rows.length){
    const groups=basicEngine.frequencies(r.rows,context.logoWeight),observations=[]
    for(const g of groups)g.positions.forEach((xs,j)=>{for(const [mark,n] of Object.entries(xs))observations.push([g.length,j+1,mark,n,g.total,100*n/g.total])})
    all.push(dataset('positions',t('位点统计','Position counts'),cols(['length','序列长度','Length'],['position','位置','Position'],['symbol','符号','Symbol',20],['weight','权重','Weight'],['total','同长度总量','Length total',17],['pct','同位点占比 (%)','Position (%)',19,true]),observations))
   }
  }else all.push(dataset('modules',t('模块分布','Modules'),cols(['cycle','循环','Cycle'],['id','模块 SMILES','Module SMILES',45],count,share),r.blocks,e=>[e.cycle,e.id,e.count,e.pct]))
  if(small&&r.combinations?.length){
   const m=selectedPairs(r)
   all.push(dataset('pairs',t('模块共现','Module pairs')+' '+m.a+' × '+m.b,cols(rank,['left','C'+m.a+' SMILES','C'+m.a+' SMILES',33],['right','C'+m.b+' SMILES','C'+m.b+' SMILES',33],count,share),m.list,e=>[e.rank,e.x,e.y,e.count,e.pct]))
   all.push(dataset('combinations',t('全部模块组合','Module combinations'),cols(smiles,['modules','按循环排列的模块','Ordered modules',52],count,share),r.combinations,e=>[e.id,e.parts.join(' · '),e.count,100*e.count/r.total]))
  }
  if(s.mapping){
   const codes=JSON.parse(s.mapping)
   all.push(dataset('codes',t('编码表','Dictionary'),cols(['cycle','循环','Cycle'],['dna','DNA 编码','DNA tag',30],['value',small?'SMILES':'氨基酸',small?'SMILES':'Residue',48]),codes,e=>[e.cycle||null,e.dna,e.value],{detailed:true}))
  }
  if(!r.demo&&project.plan)all.push(infoGrid('region',t('拆分与区间','Barcode and region'),[
   [t('区间来源','Region mode'),project.plan.mode],[t('读端','Read end'),'R'+project.plan.regionRead],
   ...(project.plan.mode==='position'?[[t('起点','Start'),project.plan.start],[t('终点','End'),project.plan.end]]:project.plan.mode==='all'?[]:[[t('左边界','Left flank'),project.plan.left],[t('右边界','Right flank'),project.plan.right],[t('模板来源','Region source'),project.plan.source]]),
   ...(project.plan.barcodes?[[t('条码读端','Barcode read'),'R'+project.plan.barcodeRead],[t('条码起点','Barcode start'),project.plan.barcodePosition],...project.plan.barcodes.split(/\r?\n/).filter(Boolean).map((x,i)=>['Barcode '+(i+1),x])]:[]) ]))
  all.push(infoGrid('methods',t('分析参数','Methods'),[...methodRows(s),...(small?[]:[[t('位点权重','Position weight'),context.logoWeight]])]))
 }
 if(!r?.demo){
  all.push(sampleData(a))
  if(project.flows?.length){
   const reason=reasonLabels().map((k,i)=>['rule_'+(i+1),k,k,18])
   all.push(dataset('flow',t('各文件处理明细','Processing by file'),cols(['file','文件','File',30],['input','输入记录','Records'],['unassigned','未分配','Unassigned'],['filtered','质控剔除','Filtered'],...reason,['missing','无区间','No region'],['ambiguous','多区间','Ambiguous'],['retained','保留','Retained'],['input_q30','过滤前 Q30 (%)','Input Q30 (%)',17,true]),project.flows,f=>[f.file,f.records,f.unknown,f.filtered||0,...reason.map((_,i)=>f.reasons?.[i]||0),f.missing,f.ambiguous,f.records-f.unknown-(f.filtered||0)-f.missing-f.ambiguous,f.inputBases?100*f.inputQ30/f.inputBases:null],{printCols:[0,1,2,3,9,10,11,12]}))
  }
 }
 const audit=qcRows(r?.demo?{}:project,r)
 if(audit.length)all.push(infoGrid('processing',t('过滤明细','Processing'),audit))
 if(scope==='qc'&&withPositions)all.push(...readBreakdown(a))
 return all
}

function readBreakdown(entries){
 const cycles=[],hist=[],phred=[],composition=[],tables=[]
 entries.forEach((e,i)=>{
  const name=fileLabel(e,i)
  if(e.kind!=='Counts')composition.push([name,...e.composition])
  for(const [l,n] of e.lengths)hist.push([name,l===4097?'>4096':l,n])
  if(e.kind==='FASTQ'){
   e.depth.forEach((n,j)=>{if(n)cycles.push([name,j+1,n,e.cycle[j]/n])})
   e.phred.forEach((n,j)=>{if(n)phred.push([name,j,n])})
  }
  if(e.kind==='Counts')tables.push([name,...e.buckets])
 })
 const sample=exportField('series','样本','Series',28),n=exportField('n','计数','Count',18)
 return [
  dataset('bases',t('碱基组成','Base composition'),[sample,...['A','C','G','T/U',t('其他','Other')].map(x=>exportField(x,x,x))],composition),
  dataset('cycles',t('逐位点平均质量','Quality by position'),[sample,exportField('cycle','位置','Position'),exportField('depth','覆盖数','Depth'),exportField('mean','平均 Q','Mean Q')],cycles),
  dataset('phred',t('碱基质量分布','Quality scores'),[sample,exportField('score','质量分数','Phred'),n],phred),
  dataset('lengths',t('读长分布','Read lengths'),[sample,exportField('bp','长度 (bp)','Length (bp)'),n],hist),
  dataset('counts',t('计数分布','Count bins'),[sample,...['0','1','2–9','10–99','100–999','1k–9k','≥10k'].map(x=>exportField(x,x,x))],tables)
 ].filter(d=>d.length).map(d=>({...d,detailed:true}))
}
function resultContext(){
 const scope=reportScope()
 if(scope==='none')throw Error(t('此处暂时没有结果可导出。请先完成分析。','Finish the analysis to export its results.'))
 const c=scope==='series'?studio.compare:null,r=scope==='round'?studio.result:null,a=current()
 const project=scopedProject()
 const synthetic=!!(c?c.demo:r?r.demo:P.demo)
 const name=c?c.labels.join(' → '):r?r.name:getTitle(P)
 const kind=c?t('轮间比较','Round comparison'):r?t('单轮分析','Single round'):t('测序质控','Sequencing QC')
 const info=[
  [t('分析','Analysis'),kind],[t('项目','Project'),name],[t('导出时间','Generated'),new Date().toISOString()],
  [t('软件','Software'),'GELAnalysis · Beta 1.0'],[t('数据来源','Origin'),c?.mixed?t('用户文件与模拟数据','Local inputs and examples'):synthetic?t('模拟数据','Synthetic example'):t('用户文件','Local inputs')]
 ]
 if(!c)info.push([t('统计范围','Scope'),reportFocus()])
 let notes=[]
 if(c){
  info.push([t('轮次数','Rounds'),c.labels.length],[t('跟踪分子','Tracked entries'),c.rows.length],[t('选择方式','Selection'),c.config.mode])
  if(['last','union'].includes(c.config.mode))info.push(['Top N',c.config.top])
  notes.push(t('占比按各轮有效总量计算。变化为末轮减首轮，单位是百分点。首轮未检出时不计算倍数。任一端为零时不计算 log₂ 倍数。','Shares use valid totals per round. Change is last minus first in percentage points. Fold is undefined for a zero baseline. Log₂ fold is undefined if either endpoint is zero.'))
  if(c.diff)notes.push(t('各轮过滤或解码设置有差异。','Filtering or decoding settings vary by round.'))
 }else if(r){
  const small=r.spec.kind==='small'
  info.push([t('文库平台','Platform'),r.tech],[t('有效计数','Total count'),r.total],[t('成功解码','Decoded reads'),r.decodedReads],[t('分子数','Distinct IDs'),r.rows.length],[small?t('连接不明','Unresolved joins'):t('簇数','Clusters'),small?r.unresolved:r.clusters.length])
  notes.push(t('总占比的分母为该统计范围内已解码分子的总计数。解码前占比按所选区间的原始读段或读段对计算。','Overall shares use the total decoded count in this scope. Before-decoding percentages use reads or pairs in the selected region.'))
  if(!r.demo&&project.flows?.length)notes.push(t('预处理汇总覆盖全项目，解码结果跟随当前样本。质控失败只计首个未通过的条件。','Preprocessing covers the project. Decoding follows the selected scope. Only the first failed QC rule is counted.'))
  if(small)notes.push(t('推测结构仅按指定规则连接。位点不唯一时保留模块组合，不能据此确认产物。','Proposals use the specified joining rule. Ambiguous combinations retain their components. Products require independent confirmation.'))
  else notes.push(t('全部有效分子参与聚类。代表序列是簇内丰度最高的成员，簇内占比以该簇计数为分母。','Clustering uses all decoded IDs. The most abundant member represents each cluster. Within-cluster shares use the cluster total.'))
 }else notes=summaryLines(stats(a))
 if(c||r)notes.push(t('丰度和占比描述测序观察结果，无法单独证明活性或亲和力。','Read abundance and share alone do not establish activity or affinity.'))
 const stamp=new Date().toLocaleDateString('sv-SE')
 const logoWeight=studio.logoWeight
 return {scope,r,c,a,project,synthetic,stamp,info,notes,kind,name,logoWeight,style:structuredClone(figStyle),all:!!$('#exportFull')?.checked}
}
function reportFigures(context,more=false){
 const {r,c,a}=context
 const out=[]
 function add(key,svg,note=''){
  const doc=new DOMParser().parseFromString(svg,'image/svg+xml')
  if(doc.querySelector('parsererror'))throw Error(t('图形编码错误','Invalid SVG')+' · '+key)
  const n=doc.documentElement,dims=(n.getAttribute('viewBox')||'').split(/[ ,]+/).map(Number)
  out.push({key,svg:cleanSVG(n),title:n.getAttribute('aria-label')||key,note,w:dims[2]||+n.getAttribute('width')||820,h:dims[3]||+n.getAttribute('height')||400})
 }
 if(c){
  for(const m of ['line','bars','heat','change']){
   const step=m==='line'||m==='bars'?12:20
   const emit=o=>add(m+'-'+(o+1),m==='heat'?heatFigure(c,o):m==='change'?changeFigure(c,o):trendFigure(c,m,o),t('条目 ','Rows ')+(o+1)+'–'+Math.min(o+step,c.rows.length)+' / '+c.rows.length)
   if(more){for(let i=0;i<c.rows.length;i+=step)emit(i)}
   else emit(studio.compareMode===m?studio.comparePage*step:0)
  }
 }else if(r&&r.rows.length){
  const top=r.rows.slice(0,r.spec.top)
  add('rank',rankFigure(top),t('总排名前 ','Leading IDs · ')+Math.min(5000,top.length))
  add('concentration',concentrationFigure(r.rows))
  if(r.spec.kind!=='small'&&r.clusters.length){
   add('clusters',bubbleFigure(r.clusters),t('图中簇数 ','Clusters shown · ')+Math.min(1500,r.clusters.length))
   add('cluster-rank',rankFigure(r.clusters.slice(0,r.spec.top),true))
   const g=r.clusters.find(s=>studio.cluster===s.key)||r.clusters[0]
   if(g?.size>1)add('network-'+g.key,membershipGraph(r,g),t('节点位置仅用于排版','Node positions are illustrative'))
   const groups=basicEngine.frequencies(r.rows,context.logoWeight)
   const active=groups.find(x=>x.length===+studio.logoLength)||groups[0]
   for(const x of more?groups:[active]){
    for(let i=0;i<(more?x.length:1);i+=32){
     const page='-'+x.length+'-'+(i+1)
     add('logo'+page,logoFigure(x,false,i))
     add('information'+page,logoFigure(x,true,i))
    }
   }
   if(g?.size>1){
    const local=basicEngine.frequencies(g.members.map(i=>r.rows[i]),context.logoWeight)[0]
    add('logo-'+g.key,logoFigure(local,studio.logoBits,Math.min(studio.logoOffset,Math.floor((local.length-1)/32)*32)),g.key)
   }
  }else if(r.blocks.length){
   add('modules',moduleFigure(r.blocks))
   const pairs=selectedPairs(r)
   if(pairs?.list.length)add('cooccurrence-'+pairs.a+'-'+pairs.b,modulePairsFigure(pairs))
  }
 }else if(!r){
  const box=document.createElement('div'),s=stats(a)
  box.innerHTML=(s.seq.length?qualityPlot(s)+donutPlot(s)+(s.qb?lengthPlot(s)+phredPlot(s):''):'')+(s.tables.length?countPlots(s):'')
  box.querySelectorAll('.chart-card').forEach((card,i)=>{const s=chartSource(card);if(s)add('qc-'+(i+1),s)})
 }
 return out
}
function structureFiles(context,limit=Infinity){
 const {r,c}=context
 if(!(r?.spec.kind==='small'||c?.kind==='small'||c?.kind==='parts'))return []
 const out=[]
 for(const e of r?r.rows.slice(0,Math.min(limit,r.spec.top)):c.rows.slice(0,limit)){
  const parts=r?['ambiguous','modules'].includes(e.status)?e.parts:[e.id]:e.id.split(' · ')
  parts.forEach((s,i)=>{
   const key='molecule-'+e.rank+(parts.length>1?'-part-'+(i+1):'')
   try{out.push({key,svg:chemicalSVG(s,560,310),title:'#'+e.rank+(parts.length>1?' · '+(i+1):''),note:s,w:560,h:310,structure:true})}
   catch{out.push({key,svg:null,title:'#'+e.rank,note:s,w:560,h:310,structure:true})}
  })
 }
 return out
}
const outValue=(v,col)=>v===null||v===undefined||v===''?'—':typeof v!=='number'?String(v):col?.pct?showPct(v):Number.isInteger(v)?num(v):String(+v.toPrecision(6))
function readableSets(ctx,sets){
 const list=sets.filter(d=>d.length>0)
 return list.filter(d=>{
  if(d.key==='molecules'&&!ctx.all&&ctx.r?.spec.top<=100)return false
  if(d.key==='top'&&(ctx.all||ctx.r?.spec.top>100))return false
  if(d.key==='long')return ctx.all||ctx.c.labels.length>5
  return ctx.all||!d.detailed
 }).flatMap(d=>{
  const select=ctx.all?d.cols.map((_,i)=>i):d.printCols||d.cols.map((_,i)=>i)
  const pages=[]
  for(let offset=0;offset<select.length;offset+=offset?7:9){
   const indexes=offset?[...select.slice(0,2),...select.slice(offset,offset+7)]:select.slice(0,9)
   pages.push({...d,title:d.title+(offset?' · '+t('续','continued')+' '+(pages.length+1):''),cols:indexes.map(i=>d.cols[i]),row:i=>{const values=d.row(i);return indexes.map(j=>values[j])},shown:ctx.all?d.length:Math.min(d.length,100)})
  }
  return pages
 })
}

function flatExport(d,sep){
 const q=v=>{
  let s=String(v??'')
  if(typeof v==='string'&&/^\s*[=+\-@]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
 }
 const buf=['\ufeff'+d.cols.map(x=>q(x.code)).join(sep)]
 for(let i=0;i<d.length;i++)buf.push(d.row(i).map(q).join(sep))
 return buf.join('\r\n')
}
function resultHTML(ctx,sets,figures,structures){
 const shown=readableSets(ctx,sets)
 const markup=d=>{
  const lines=[]
  for(let i=0;i<d.shown;i++)lines.push('<tr>'+d.row(i).map((v,j)=>'<td>'+esc(outValue(v,d.cols[j]))+'</td>').join('')+'</tr>')
  return `<section class="resultSection"><h2>${esc(d.title)} <small>${num(d.shown)} / ${num(d.length)}</small></h2>${table(d.cols.map(x=>esc(x.title)),lines)}</section>`
 }
 const view=f=>`<figure>${f.svg||''}<figcaption>${esc(f.structure?f.title+'  '+f.note:f.note)}</figcaption></figure>`
 return `<div class="printbody publicationReport"><div class="repMast">GELAnalysis &nbsp; / &nbsp; Beta 1.0 <span>${ctx.stamp}</span></div>
 <h1>${esc(ctx.kind)} &nbsp;·&nbsp; ${esc(ctx.name)}</h1><dl>${ctx.info.slice(4).map(([f,v])=>`<div><dt>${esc(f)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
 ${ctx.notes.map(s=>`<p>${esc(s)}</p>`).join('')}
 ${figures.map(view).join('')}
 ${structures.length?`<h2>${t('结构索引','Structure index')}</h2><div class="structureSheet">${structures.map(view).join('')}</div>`:''}
 ${!ctx.all?`<p>${t('精简报告仅含主要字段，每表至多 100 行，结构图按前 20 位展示。完整数据请导出工作簿或选择完整表格。','Condensed report. Up to 100 rows of key fields per table. Structures cover the first 20 IDs. Use the workbook or full-table option for complete data.')}</p>`:''}
 ${shown.map(markup).join('')}</div>`
}
function documentHTML(body,name){
 return `<!doctype html><html lang="${t('zh-Hans','en')}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><title>GELAnalysis · ${esc(name)}</title><style>${reportStyles} html,body{height:auto;overflow:visible}body{padding:24px;max-width:1200px;margin:auto}.overflow{overflow:visible}td{white-space:normal;overflow-wrap:anywhere}.cellname{white-space:normal}.plotArea>svg{max-height:310px}@media(max-width:850px){.charts,.twin,.kpis{grid-template-columns:1fr}.overflow{overflow:auto}}@media print{body>div.stack{display:block!important}.overflow{overflow:visible}table{font-size:10px}th,td{padding:5px}.card{break-inside:auto}.chart-card{break-inside:avoid}}</style><body>${body}</body></html>`
}
function exportMenuPDF(){return window.desktop?t('保存 PDF 报告','Save PDF report'):t('打印报告 / 存储为 PDF','Print report / Save as PDF')}
function exportDialog(){
 if(page==='batch')return CountSpace.exports()
 if(reportScope()==='none'){toast(t('请完成本页的分析后再导出。','Run the analysis on this page before exporting.'));return}
 const ctx=resultContext(),qc=ctx.scope==='qc'
 const options=qc?[]:dataTables(ctx,false).filter(d=>d.length)
 if(ctx.r&&ctx.r.spec.kind!=='small'&&ctx.r.rows.length)options.push({key:'positions',title:t('位点统计','Position counts')})
 modal='export'
 const title=t('导出结果','Export results')
 const actions=(f,ico,name)=>btn('download',ico,esc(name),'',f)
 dialog(title,`<div class="stack outputChoices">
 <div class="rowlist">${actions('xlsx','grid',t('Excel 工作簿 · XLSX','Excel workbook · XLSX'))}${actions('docx','file',t('Word 报告 · DOCX','Word report · DOCX'))}${actions('html','chart',t('网页报告 · HTML','Web report · HTML'))}${actions('print','file',exportMenuPDF())}</div>
 ${qc?'':`<label class="checkbox"><input type="checkbox" id="exportFull">${t('完整表格与 Top N 结构图（Word / HTML / PDF）','Full tables & Top N structures (Word / HTML / PDF)')}</label>`}
 <div class="rowlist">${actions('zip','down',t('矢量图与图形参数 · ZIP','SVG figures and settings · ZIP'))}${actions('json','stack',ctx.r?t('单轮结果 · JSON','Round results · JSON'):t('数据与分析参数 · JSON','Data and parameters · JSON'))}</div>
 <div class="between"><b>${qc?t('样本汇总','Samples'):t('数据表','Data table')}</b>${qc?'':selector('exportTable',options.map(x=>[x.key,x.title]),options[0]?.key||'')}<div class="actions">${btn('download','down','CSV','btn compact','csv')}${btn('download','down','TSV','btn compact','tsv')}</div></div>
 </div>`,'','narrow')
}
let exportingNow=false
async function resultExport(f){
 if(page==='batch')return CountSpace.exportFile(f)
 if(exportingNow)return
 const ctx=resultContext(),key=value('exportTable'),{r,c,a}=ctx
 const qc=ctx.scope==='qc'
 closeDialog()
 if(f==='json'){
  const {output,...local}=ctx.project,meta={application:'GELAnalysis',version:'Beta 1.0',figureStyle:ctx.style,notes:ctx.notes,summary:ctx.info}
  let packet
  if(c)packet={...meta,comparison:c}
  else if(r)packet={...meta,gelseqRound:r,scope:reportFocus(),plan:r.demo?undefined:{...ctx.project.plan,analysis:r.spec},flows:r.demo?[]:ctx.project.flows}
  else packet={...local,...meta,entries:a.map(({tally,...row})=>row),scope:focus<0?'all':'series',flowsScope:focus<0?'project':'omitted'}
  bridge('save',JSON.stringify(packet,null,r?.rows.length>5000||c?.rows.length>5000?undefined:2),{format:f});return
 }
 if(f==='csv'||f==='tsv'){
  const sep=f==='csv'?',':'\t',sets=qc?null:dataTables(ctx,key==='positions'||key==='long')
  const data=qc?toCSV(a,sep):flatExport(sets.find(x=>x.key===key)||sets[0],sep)
  bridge('save',data,{format:f});return
 }
 const sendHTML=body=>{
  if(f==='print'){$('#print').innerHTML=body;requestAnimationFrame(()=>bridge('print'))}
  else bridge('save',documentHTML(body,ctx.name),{format:'html'})
 }
 if(qc&&(f==='html'||f==='print')){sendHTML(reportHTML());return}
 if(!['xlsx','docx','html','print','zip'].includes(f))return
 exportingNow=true
 const busy=$('#progress')
 openingLayer('#progress')
 busy.innerHTML=`<div class="shade"><div class="dialog narrow" role="dialog" aria-modal="true" aria-labelledby="exportProgress"><div class="dialogbody flex"><i class="spinner"></i><strong id="exportProgress">${t('正在准备本地导出…','Preparing local export…')}</strong><small id="exportState" role="status"></small></div></div></div>`
 syncLayers('#progress')
 try{
  await new Promise(resolve=>setTimeout(resolve,35))
  const sets=f==='zip'?[]:dataTables(ctx,true),figures=reportFigures(ctx,f==='zip')
  const structures=structureFiles(ctx,ctx.all||f==='zip'?Infinity:20)
  if(f==='zip'){
   const payload={'figures.json':fflate.strToU8(JSON.stringify({figures:[...figures,...structures].map(({svg,...info})=>({...info,rendered:!!svg})),style:ctx.style,metadata:ctx.info,notes:ctx.notes},null,2))}
   for(const {key,svg,structure} of [...figures,...structures])if(svg)payload[(structure?'structures/':'figures/')+key+'.svg']=fflate.strToU8(svg)
   bridge('save',bytesBase64(fflate.zipSync(payload,{level:5})),{format:'zip'})
  }else if(f==='html'||f==='print')sendHTML(resultHTML(ctx,sets,figures,structures))
  else{
   const office=await officeDocument(f,ctx,sets,figures,structures)
   bridge('save',bytesBase64(office),{format:f})
  }
 }finally{busy.innerHTML='';exportingNow=false;syncLayers('#progress')}
}
function download(f){return resultExport(f).catch(notifyError)}
