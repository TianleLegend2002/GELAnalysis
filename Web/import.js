'use strict'
let canUndoFiles=false
let templateData=null,previewData=null,manualMapping={small:'',delPeptide:''},previousKind=''
const techList=['Phage Display','Yeast Display','mRNA Display','RaPID','DEL','cDNA Display','Ribosome Display','Bacterial Display','Mammalian Display','IVC / Droplet','SELEX','DMS / MAVE','FACS-Seq','Other']
function field(title,html){return `<label class="field"><span>${title}</span>${html}</label>`}
function input(id,ph='',v='',type='text',attr=''){return `<input id="${id}" type="${type}" value="${esc(v)}" placeholder="${esc(ph)}" ${attr}>`}
function selector(id,choices,selected){return `<select id="${id}">${options(choices,selected)}</select>`}
function numeric(id,v='',min=1,max=16777216,step=1){return input(id,'',v,'number',`min="${min}" max="${max}" step="${step}"`)}
function readEnd(id){return selector(id,[[1,t('R1 或单端','R1 or single')],[2,'R2']],1)}
const value=id=>$('#'+id)?.value.trim()||''
const visible=(q,on)=>$(q)?.classList.toggle('away',!on)
const isDisplay=()=>['Phage Display','Yeast Display'].includes(value('tech'))
const isRound=()=>value('workflow')==='single'
const kindName=k=>({peptide:t('多肽','Peptide'),nucleotide:t('核酸序列','Nucleotide'),delPeptide:t('DEL · 多肽','DEL · peptide'),small:t('DEL · 小分子','DEL · small molecule')})[k]||k
const clusterOptions=()=>[['hamming',t('Hamming · 连通分量','Hamming · components')],['leader',t('Hamming · 丰度中心','Hamming · abundance leader')],['edit',t('编辑距离 · 连通分量','Levenshtein · components')],['kmer',t('k-mer · Jaccard 相似度','k-mer · Jaccard similarity')],['exact',t('仅合并相同序列','Identical sequences only')]]
const reasonLabels=()=>[t('长度','Length'),t('模糊碱基','Ambiguity'),t('平均 Q 值','Mean Q'),t('低质量占比','Low Q fraction'),t('预期错误数','Expected errors')]
const presets={balanced:[20,40,0,0,0,0],gentle:[15,60,2,0,0,0],strict:[25,10,0,0,0,1],expected:[0,100,0,0,0,1],off:[0,100,16777216,0,0,0]}
const qcNames=['minMean','maxLow','maxN','minLen','maxLen','maxEE']
function sectionTitle(i,title){return `<div class="form-title"><span>${i}</span><h3>${title}</h3></div>`}
function newImport(quickOnly=false){
 if(modal==='new')return
 canUndoFiles=false
 modal='new';templateData=null;previewData=null;previousKind='';manualMapping={small:'',delPeptide:''}
 const defaults=[['',t('自动','Auto')]]
 const molecules=[['Peptide',t('多肽','Peptide')],['Cyclic peptide',t('环肽','Cyclic peptide')],['Protein',t('蛋白','Protein')],['Antibody',t('抗体','Antibody')],['Enzyme',t('酶','Enzyme')],['Small molecule',t('小分子','Small molecule')],['Aptamer',t('适配体','Aptamer')],['Other',t('其他','Other')]]
 const tech=techList.map((v,i)=>[v,lang==='zh'?['噬菌体展示 · Phage','酵母展示 · Yeast','mRNA 展示','RaPID','DNA 编码文库 · DEL'][i]||v:v])
 dialog(t('新建分析','New analysis'),`<div id="creation" class="stack">
 <div class="setupTabs">${[[1,t('文库与文件','Library')],[2,t('拆分与质控','Barcode & QC')],[3,t('定位与解码','Decoding')],[4,t('统计与输出','Results')]].map(([n,title])=>btn('jumpForm','',n+'  '+title,'',n)).join('')}</div>
 <section class="form-block stack" id="form1">${sectionTitle('01',t('文库与输入文件','Library & data'))}
 <div class="line3">${field(t('分析模式','Workflow'),selector('workflow',[['single',t('单轮分析','Single round')],['qc',t('仅质控 / 计数表','QC / count tables')]],quickOnly?'qc':'single'))}
 ${field(t('文库技术','Library platform'),selector('tech',[...defaults,...tech],quickOnly?'':'Phage Display'))}
 <div id="kindBox"></div></div>
 <div class="line3 projectfields">${field(t('项目名称','Project'),input('projectName','','','text','maxlength="100"'))}
 ${field(t('轮次名称','Round label'),input('roundName','','','text','maxlength="64"'))}
 ${field(t('展示前 N 位','Top N'),numeric('roundTop',20,1,1000000))}</div>
 <button id="readFiles" data-go="pick" data-val="data" class="dropbox">${icon('cloud',24)}<h3 class="grow">${t('测序文件与样本表','Reads & sample sheets')}</h3><span class="textbtn">${t('选择文件…','Browse…')}</span></button>
 <div id="pending"></div>
 <details><summary>${t('分子类型与项目备注','Molecule type & notes')}</summary><div class="twin">${field(t('分子类型','Molecule type'),selector('molecule',[...defaults,...molecules],''))}${field(t('备注','Note'),input('note','', '', 'text','maxlength="500"'))}</div></details></section>
 <section id="form2" class="form-block stack">
 ${sectionTitle('02',t('拆分与质控','Demultiplexing & QC'))}
 <label class="checkbox"><input id="demux" type="checkbox"><b>${t('行内 Barcode 拆分','Inline barcode splitting')}</b></label>
 <div class="stack away" id="demuxBox"><div class="twin"><div class="stack">${field(t('条码读端','Barcode read'),readEnd('barcodeRead'))}${field(t('条码起点','Barcode start'),numeric('barcodePosition',1))}</div>
 <div class="stack"><div class="between"><b class="small">${t('样本名,Barcode','Sample,barcode')}</b>${btn('pick','up',t('导入表格','Import list'),'textbtn','barcodes')}</div>
 <textarea class="mono" id="barcodes" rows="4" aria-label="${t('样本名,Barcode','Sample,barcode')}" spellcheck="false"></textarea></div></div>
 </div>
 <div id="qcFields" class="stack">
 <div class="between"><b>${t('质控预设','QC preset')}</b>${selector('qcPreset',[['balanced',t('均衡','Balanced')],['gentle',t('宽松','Relaxed')],['strict',t('严格','Strict')],['expected',t('预期错误数','Expected errors')],['off',t('仅统计','Report only')],['custom',t('自定义','Custom')]],'balanced')}</div>
 <div id="qcut" class="line3">${field(t('最低平均 Q 值','Minimum mean Q'),numeric('minMean',20,0,93))}${field(t('Q < 20 的最大占比 (%)','Maximum Q < 20 (%)'),numeric('maxLow',40,0,100))}
 ${field(t('最多模糊碱基数','Max ambiguous bases'),numeric('maxN',0,0))}
 ${field(t('最短读长 (bp)','Minimum length (bp)'),numeric('minLen',0,0))}${field(t('最长读长 (bp)','Maximum length (bp)'),numeric('maxLen',0,0))}${field(t('最大预期错误数','Max expected errors'),numeric('maxEE',0,0,16777216,.01))}</div>
 </div></section>
 <section class="form-block stack" id="form3">${sectionTitle('03',t('可变区与解码','Region & decoding'))}
 <div class="stack" id="region">
 <div class="choice" id="regionModes">${[['all',t('整条序列','Whole read')],['flanks',t('起止固定序列','Flanks')],['template',t('模板自动识别','Template')],['position',t('手动坐标','Coordinates')]].map(([key,title])=>btn('mode','',title,key==='all'?'on':'',key)).join('')}</div>
 <div id="part-template" class="stack away">
 <div class="between"><button class="btn" id="templateFile" data-go="pick" data-val="template">${icon('folder',16)}${t('载入建库模板…','Load template…')}</button></div>
 ${field(t('建库描述','Library description'),input('templateHint','','','text','maxlength="350"'))}
 <div class="flex wrap">${btn('locate','search',t('本地识别','Local match'),'btn compact','local') }${btn('locate','',t('AI 核对','AI review'),'btn compact','ai')}${localAI?btn('locate','',t('API 核对','API review'),'btn compact','api'):''}${btn('locate','globe',t('联网核对','Web review'),'btn compact','web')}${btn('locate','book','PubMed ↗','textbtn','pubmed')}</div>
 <div id="tplInfo"></div><div id="regionAdvice"></div></div>
 <div class="flex" id="part-region">
 ${field(t('统计读端','Read to count'),readEnd('regionRead'))}
 <div id="part-position" class="grow twin away">${field(t('起点','Start'),numeric('start'))}${field(t('终点','End'),numeric('end'))}</div>
 <div id="part-flanks" class="grow twin away">${field(t('左侧固定序列 ≥ 6 nt','Left flank ≥ 6 nt'),input('left'))}${field(t('右侧固定序列 ≥ 6 nt','Right flank ≥ 6 nt'),input('right'))}</div></div>
 </div>
 <div id="translateFields" class="stack">
 <div class="line3">${field(t('阅读框','Reading frame'),selector('frame',[[0,'+1'],[1,'+2'],[2,'+3']],0))}
 ${field(t('终止密码子','Stop codon'),selector('stop',[['terminal',t('仅移除末端，内部剔除','Strip terminal, reject internal')],['reject',t('含终止则剔除','Reject any')],['truncate',t('截至首个终止','Truncate at first')],['keep',t('保留为 *','Keep as *')]],'terminal'))}
 ${field(t('末尾不足 3 个碱基','Partial last codon'),selector('incomplete',[['reject',t('整条剔除','Reject read')],['trim',t('忽略尾部余数','Ignore trailing bases')]],'reject'))}</div>
 <details id="codeDetails"><summary>${t('标准密码子表与自定义重编码','Standard code & custom assignments')}</summary><div class="stack">
 <div id="codons"></div>${field(t('密码子 = 残基','Codon = residue'),'<textarea id="recode" rows="3" class="mono" spellcheck="false"></textarea>')}
 </div></details></div>
 <div class="stack away" id="delFields"></div></section>
 <section class="form-block stack" id="form4">${sectionTitle('04',t('分子统计与输出','Statistics & output'))}
 <div class="line3" id="algorithmBox">
 ${field(t('统计口径','Counting unit'),selector('weight',[['reads',t('保留记录数','Retained observations')],['unique',t('不同 DNA 编码数','Distinct DNA sequences')]],'reads'))}
 ${field(t('序列聚类','Clustering'),selector('clusterMethod',clusterOptions(),'hamming'))}
 <div id="distanceBox"></div></div>
 <div id="extra" class="stack"><label class="checkbox"><input type="checkbox" id="saveReads">${t('另存处理后的 FASTQ.GZ 与剔除记录','Save processed FASTQ.GZ & rejected reads')}</label></div>
 <div id="previewData"></div></section></div>`,
 `<div class="flex">${btn('guideHelp','book',t('操作手册','Manual'),'textbtn')}${btn('examples','folder',t('示例','Examples'),'textbtn')}</div><div class="actions">${btn('preview','search',t('预览匹配','Preview'),'btn away') }${btn('run','play',t('开始分析','Analyze'),'btn primary')}</div>`,'wizard')
 $('#codons').innerHTML=Object.entries(basicEngine.standard).map(([a,b])=>`<span>${a} <b>${b}</b></span>`).join('')
 $('.wizard .dialogheader h2').insertAdjacentHTML('afterend',btn('page','swap',t('轮间比较','Compare rounds'),'textbtn','series'))
 updatePlatform();renderFiles();updateRegion()
 const panel=$('.wizard .dialogbody')
 panel.addEventListener('scroll',syncFormTabs)
 syncFormTabs()
}
function syncFormTabs(){
 const panel=$('.wizard .dialogbody')
 if(!panel)return
 const sections=$$('#creation .form-block:not(.away)')
 const top=panel.getBoundingClientRect().top
 const bottom=panel.scrollTop>0&&panel.scrollHeight-panel.scrollTop-panel.clientHeight<3
 const current=bottom?sections.at(-1):sections.filter(el=>el.getBoundingClientRect().top<=top+96).at(-1)
 const jump=panel.dataset.jump
 if(jump&&Math.abs(Number(panel.dataset.position)-panel.scrollTop)>1)delete panel.dataset.jump
 const selected=panel.dataset.jump||current?.id.slice(-1)||'1'
 $$('.setupTabs button').forEach(b=>{
  const on=b.dataset.val===selected
  b.classList.toggle('on',on)
  if(on)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')
 })
}
function jumpForm(n){
 const panel=$('.wizard .dialogbody'),section=$('#form'+n)
 if(!panel||!section||section.classList.contains('away'))return
 section.scrollIntoView({block:'start',behavior:'instant'})
 panel.dataset.jump=n
 panel.dataset.position=panel.scrollTop
 syncFormTabs()
}
function renderFiles(){
 if(!$('#pending'))return
 if($('#readFiles')?.hasAttribute('aria-invalid'))clearProblem()
 const fasta=pendingFiles.some(f=>/\.(fa|fna|fasta)(\.gz)?$/i.test(f.name))
 $('#saveReads').disabled=fasta
 if(fasta)$('#saveReads').checked=false
 const undo=canUndoFiles?btn('restoreFiles','undo',t('撤销移除','Undo removal'),'textbtn'):''
 const clear=pendingFiles.length>1?btn('clear','',t('清空','Clear'),'textbtn'):''
 const files=pendingFiles.map((f,i)=>`<div class="flex fileitem">${icon('file',14)}<span class="grow ell" title="${esc(f.name)}">${esc(f.name)}</span>${ib('removeFile','close',t('移除','Remove')+' '+f.name,i)}</div>`).join('')
 $('#pending').innerHTML=(files?`<div class="files">${files}</div>`:'')+(undo||clear?`<div class="fileTools">${undo}${clear}</div>`:'')
 $('[data-go="run"]').disabled=!pendingFiles.length
 $('[data-go="preview"]').disabled=!pendingFiles.length
 clearPreview()
}

function whichMode(){return $('#region .on')?.dataset.val||'all'}
function setMode(key){
 if(key==='template'&&!isDisplay())return
 $$('[data-go="mode"]').forEach(b=>b.classList.toggle('on',key===b.dataset.val))
 describeControls($('#regionModes'))
 updateRegion()
}
function updatePlatform(){
 if(!$('#creation'))return
 const tech=value('tech'),del=tech==='DEL',single=isRound()
 let kind=value('roundKind')
 const kinds=del?['delPeptide','small']:['peptide','nucleotide']
 if(!kinds.includes(kind)||tech==='SELEX')kind=tech==='SELEX'?'nucleotide':kinds[0]
 $('#kindBox').innerHTML=field(t('文库内容','Library content'),selector('roundKind',kinds.map(k=>[k,kindName(k)]),kind))
 visible('#kindBox',single);visible('#qcFields',single);visible('#algorithmBox',single)
 $('#roundName').parentElement.classList.toggle('away',!single)
 $('#roundTop').parentElement.classList.toggle('away',!single)
 visible('[data-go="mode"][data-val="template"]',isDisplay())
 if(whichMode()==='template'&&!isDisplay())setMode('all')
 if(tech==='RaPID')$('#codeDetails').open=true
 updateKind()
 renderFiles()
}
function updateKind(){
 const kind=value('roundKind'),del=['small','delPeptide'].includes(kind)
 if(previousKind&&$('#codeMap'))manualMapping[previousKind]=$('#codeMap').value
 previousKind=kind
 visible('#translateFields',isRound()&&kind==='peptide');visible('#delFields',del&&isRound())
 $('#delFields').innerHTML=del&&isRound()?mappingFields(kind):''
 $('#clusterMethod').parentElement.classList.toggle('away',kind==='small')
 $('#distanceBox').classList.toggle('away',kind==='small')
 if(kind==='small')$('#molecule').value='Small molecule'
 else if(kind==='delPeptide'||kind==='peptide')$('#molecule').value=value('tech')==='RaPID'?'Cyclic peptide':'Peptide'
 else $('#molecule').value=''
 updateAlgorithm();updateRegion()
}
function updateAlgorithm(){
 const alg=value('clusterMethod')
 const km=alg==='kmer'
 $('#distanceBox').innerHTML=alg==='exact'?'':km?`<div class="twin">${field('k',numeric('kmer',3,1,12))}${field(t('最小相似度','Min similarity'),numeric('similar',.7,.1,1,.1))}</div>`:field(t('最大距离','Max distance'),numeric('distance',1,0,10))
}
function changePreset(){
 const key=value('qcPreset'),arr=presets[key]
 if(arr)qcNames.forEach((id,i)=>$('#'+id).value=arr[i])
 visible('#qcut',key!=='off')
 clearPreview()
}
function updateRegion(){
 if(!$('#creation'))return
 const bc=$('#demux').checked,m=whichMode(),active=isRound()||bc||m!=='all'
 visible('#demuxBox',bc);visible('#extra',active)
 visible('#form4',active);visible('.setupTabs [data-val="4"]',active)
 const panel=$('.wizard .dialogbody')
 if(!active&&panel.dataset.jump==='4')delete panel.dataset.jump
 visible('[data-go="preview"]',active);visible('#part-region',isRound()||m!=='all')
 for(const k of ['template','position','flanks'])visible('#part-'+k,k===m)
 clearPreview();syncFormTabs()
}
function showTemplate(info){
 newImport()
 if(!isDisplay()){toast(t('仅噬菌体和酵母展示使用建库模板。','Templates apply to phage and yeast display only.'),true);return}
 const candidates=info.candidates.filter(x=>x.left.length>=6&&x.right.length>=6)
 info={...info,ignored:(info.ignored||0)+info.candidates.length-candidates.length,candidates}
 clearProblem();templateData=info;setMode('template');$('#regionAdvice').innerHTML=''
 let a=info.candidates,priority=a.filter(x=>x.priority),auto=priority.length==1
 $('#tplInfo').innerHTML=`<div class="stack"><strong class="ell">${esc(info.file)}</strong>
 ${a.length?field(t('模板注释与坐标','Feature & coordinates'),selector('candidate',[['',t('选择区域…','Select region…')],...a.map((x,i)=>[String(i),`${x.priority?'★ ':''}${x.name} · ${x.start}–${x.end} (${x.reverse?'−':'+'})`])],auto?String(a.indexOf(priority[0])):'' )):note(t('无可用候选区','No candidate regions'),true)}
 <div id="flankView"></div>${info.ignored?`<small>${t('已跳过','Skipped')} · ${num(info.ignored)}</small>`:''}</div>`
 showFlanks();$('#part-template').scrollIntoView({block:'nearest'})
}
function candidate(){return templateData?.candidates[value("candidate")]}
function showFlanks(){
 let c=candidate();$('#flankView').innerHTML=c?`<div class="flankSummary mono">${esc(c.left)}<span aria-hidden="true">…</span>${esc(c.right)}</div>${c.reverse?note(t('反链注释 · 当前正向匹配','Reverse annotation · forward matching'),true):''}`:''
 clearPreview()
}
function clearPreview(){previewData=null;if($('#previewData'))$('#previewData').innerHTML=''}
function previewMatch(data){
 if(!$('#previewData'))return
 previewData=data
 const f=data.flow,ok=f.records-f.unknown-f.missing-f.ambiguous-(f.filtered||0)
 const stages=[[t('保留','Retained'),ok],[t('未分配','Unassigned'),f.unknown],[t('质控剔除','QC rejected'),f.filtered||0],[t('未定位','Missing'),f.missing],[t('多重边界','Ambiguous'),f.ambiguous]]
 $('#previewData').innerHTML=`<div class="previewbox">
 <div class="between"><b>${t('匹配预览','Match preview')}</b><strong>${num(ok)} / ${num(f.records)} · ${pct(ok,f.records)}</strong></div>
 <div class="previewbars">${stages.map(([k,n],i)=>`<i style="background:${palette[[1,0,6,3,2][i]]};width:${100*n/f.records}%"></i>`).join('')}</div>
 <div class="flex wrap small">${stages.map(([k,n])=>`<span>${k} <b>${num(n)}</b></span>`).join('')}</div>
 ${f.filtered?`<small>${qcBreakdown(f.reasons)}</small>`:''}
 <div class="flex wrap small">${Object.entries(data.groups).map(([k,v])=>`<span>${esc(k)} <b>${num(v)}</b></span>`).join('')}</div>
 </div>`
 jumpForm('4')
 $('.wizard .dialogbody').scrollTop=$('.wizard .dialogbody').scrollHeight
}
function qcBreakdown(reasons){return (reasons||[]).map((n,i)=>n?reasonLabels()[i]+' '+num(n):'').filter(Boolean).join(' · ')}
function numberField(id,integer=true){
 const element=$('#'+id),n=Number(element?.value)
 if(!element||!element.value||!element.checkValidity()||!Number.isFinite(n)||(integer&&!Number.isInteger(n))){
  const range=[element?.min,element?.max].filter(Boolean).join(' – ')
  const message=integer?t('请输入整数','Enter a whole number'):t('请输入数值','Enter a number')
  fieldProblem(id,range?message+' ('+range+')':message)
 }
 return n
}
function readSpec(){
 const kind=value('roundKind'),cluster=kind==='small'?'exact':value('clusterMethod'),km=cluster==='kmer'
 const p={kind,label:value('roundName'),top:numberField('roundTop'),cluster,
  distance:km?Math.round((1-numberField('similar',false))*10):cluster==='exact'?0:numberField('distance'),kmer:km?numberField('kmer'):3,
  frame:+value('frame'),stop:value('stop'),incomplete:value('incomplete'),preset:value('qcPreset'),qc:value('qcPreset')!=='off',
  weight:value('weight'),mapping:'',join:value('join')||'lookup',recode:kind==='peptide'?value('recode'):'',description:whichMode()==='template'?value('templateHint'):''}
 for(const key of qcNames)p[key]=numberField(key,key!=='maxEE')
 if(p.maxLen&&p.minLen>p.maxLen)fieldProblem('minLen',t('最短读长超过最长读长。','Minimum length exceeds maximum.'))
 if(kind==='peptide')try{basicEngine.recoding(p.recode)}catch(e){fieldProblem('recode',localError(e.message))}
 if(['small','delPeptide'].includes(kind)){
  try{
   p.mapping=JSON.stringify(readMappings(value('codeMap'),kind))
   engineFor(kind).dictionary(p)
  }catch(e){fieldProblem('codeMap',localError(e.message))}
 }
 return p
}
function runOptions(){
 const m=whichMode(),bc=$('#demux').checked&&!!value('barcodes'),c=m==='template'?candidate():null,single=isRound()
 if(single&&!value('tech'))fieldProblem('tech',t('请先选择文库技术。','Choose a library platform.'))
 if(single&&!pendingFiles.some(f=>/\.(fastq|fq|fasta|fa|fna)(\.gz)?$/i.test(f.name)))fieldProblem('readFiles',t('单轮分析需要测序读段。仅导入计数表时请选择质控模式。','A round requires reads. Select QC for count tables.'))
 if(m==='template'&&(!c||!isDisplay()))fieldProblem($('#candidate')?'candidate':'templateFile',t('请先载入模板并确认区间。','Load a template and confirm a region.'))
 if(m==='position'&&numberField('start')>numberField('end'))fieldProblem('start',t('起点不能超过终点。','Start must not exceed end.'))
 const left=c?c.left:m==='flanks'?value('left').toUpperCase():'',right=c?c.right:m==='flanks'?value('right').toUpperCase():''
 const flankError=[left,right].findIndex(s=>!/^[ACGT]{6,500}$/.test(s))
 if(['template','flanks'].includes(m)&&flankError>=0)fieldProblem(c?'candidate':['left','right'][flankError],t('左右固定序列各需 6–500 个 A、C、G、T 碱基。','Enter 6–500 A/C/G/T bases in each flank.'))
 const plan={mode:m,barcodes:bc?value('barcodes'):'',barcodePosition:bc?numberField('barcodePosition'):1,barcodeRead:bc?+value('barcodeRead'):1,regionRead:single||m!=='all'?+value('regionRead'):1,start:m==='position'?+value('start'):1,end:m==='position'?+value('end'):1,left,right,source:c?`${templateData.file} · ${c.name} · ${c.start}–${c.end}`:'',save:(single||m!=='all'||bc)&&$('#saveReads').checked}
 if(single)plan.analysis=readSpec()
 return {name:value('projectName'),tech:value('tech'),molecule:value('molecule'),note:value('note'),plan}
}
document.addEventListener('change',event=>{
 switch(event.target.id){
  case 'tech':case 'workflow':updatePlatform();break
  case 'roundKind':updateKind();break
  case 'clusterMethod':updateAlgorithm();break
  case 'qcPreset':changePreset();break
 }
})
document.addEventListener('input',event=>{
 if(qcNames.includes(event.target.id))$('#qcPreset').value='custom'
})
