'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {type,info,issue}=require('./common.cjs');
const {checkPlan,processGroup}=require('./reads.cjs');
const {table}=require('./tables.cjs');

const defaults={mode:'all',barcodes:'',barcodePosition:1,barcodeRead:1,regionRead:1,start:1,end:1,left:'',right:'',source:'',save:false};
const cancelled=()=>{let e=Error('Cancelled');e.name='AbortError';return e};
function groups(paths){
 const list=paths.filter(type);
 const byName=new Map(list.map(f=>[path.basename(f).toLowerCase(),f]));
 if(byName.size!==list.length)throw issue('不同文件夹中的文件同名，请先重命名。','Duplicate input filenames. Rename the files to distinguish them.');
 if(list.length>512)throw issue('每个项目最多 512 个文件。','Limit 512 files per project.');
 const selections=[],seen=new Set();
 for(const f of list){
  if(seen.has(f))continue;
  const {mate,other}=info(f),otherFile=byName.get(other);
  if(otherFile){selections.push(mate==='R1'?[f,otherFile]:[otherFile,f]);seen.add(otherFile)}
  else selections.push([f]);
  seen.add(f);
 }
 return selections;
}
async function analyze({paths,options={},demo='',preview=false,folder=''},onProgress=()=>{},isCancelled=()=>false){
 const plan={...defaults,...(options.plan||{})},config=checkPlan(plan);
 const entries=[],meta=[],metadata=[],notices=[],flows=[];
 let selected=groups(paths),last=0;
 if(preview){
  selected=selected.filter(a=>type(a[0])==='FASTQ'||(!!plan.analysis&&type(a[0])==='FASTA')).slice(0,1);
  if(!config.active||!selected.length)throw issue('请选择 FASTQ 和预处理方式。','Select FASTQ reads and a preprocessing mode.');
 }else selected.sort(([a],[b])=>Number(type(b)==='table')-Number(type(a)==='table')||path.basename(a).localeCompare(path.basename(b),'en',{numeric:true}));
 if(!selected.length)throw issue('没有支持的文件。','No supported files.');
 let current=0,tallyBytes=0;
 for(const group of selected){
  if(isCancelled())throw cancelled();
  const src=group[0],file=path.basename(src);
  function progress(fraction,reads,force=false){
   if(isCancelled())throw cancelled();
   if(force||Date.now()-last>125){last=Date.now();onProgress({file,fraction:(current+Math.min(1,fraction))/selected.length,reads})}
  }
  progress(0,0,true);
  try{
   if(type(src)==='table'){
    const parsed=await table(src,progress);
    if(parsed.meta.length)metadata.push(file);
    entries.push(...parsed.entries);meta.push(...parsed.meta);notices.push(...parsed.notices);
   }else{
    const prefix='F'+String(flows.length+1).padStart(3,'0');
    const result=await processGroup(group,{...config,plan,prefix,preview,folder:config.active&&!preview?folder:'',progress});
    if(config.active)flows.push(result.flow);
    for(const e of result.entries)tallyBytes+=e.tally?.length||0;
    if(tallyBytes>128*1024**2)throw issue('区间计数超过 128 MiB，请分批导入。','Tallies exceed 128 MiB. Split inputs.');
    entries.push(...result.entries);
    if(!result.matched)notices.push(file+' · 双端文件标识或顺序不符 / Paired read identifiers or counts differ.');
   }
  }catch(e){
   if(e.name==='AbortError')throw e;
   throw Error(file+' · '+e.message);
  }
  current++;
  if(entries.length>512||meta.length>3000)throw issue('最多 512 个数据系列和 3000 行样本信息。','Limit of 512 series and 3,000 metadata rows.');
 }
 if(preview){
  const groups=Object.create(null);
  for(const e of entries)if(e.mate!=='R2')groups[e.sample]=e.reads;
  return {flow:flows[0],groups};
 }
 if(config.active&&!flows.length)throw issue('没有可以拆分或截取的 FASTQ。','Select FASTQ files for preprocessing.');
 if(!entries.length||(plan.analysis&&!entries.some(e=>e.tally)))throw config.active?issue('没有保留读段。请预览并核对质控、条码和区间。','No retained reads. Check QC, barcodes and region.'):issue('请同时添加样本表对应的数据文件。','Add the corresponding read files or count table.');
 const used=new Set();
 for(const e of entries){
  const exact=meta.filter(m=>m.file&&m.file.toLowerCase()===e.file.toLowerCase()&&((e.kind!=='Counts'&&!e.barcode)||!m.sample||m.sample===e.sample));
  const matches=exact.length?exact:meta.filter(m=>!m.file&&m.sample===e.sample);
  if(matches.length>1)throw issue(e.file+' 匹配到多行样本信息。','Multiple metadata rows match '+e.file);
  const m=matches[0];
  if(m){
   used.add(m);
   for(const key of ['sample','group','tech','molecule','round','replicate','note'])if(m[key])e[key]=m[key];
  }else if(meta.length)notices.push(e.file+' · 未匹配样本表 / No matching metadata.');
  for(const k of ['tech','molecule','note'])if(!e[k]&&typeof options[k]==='string')e[k]=options[k].slice(0,500);
 }
 if(used.size<meta.length)notices.push((meta.length-used.size)+' 行样本信息未对应 / '+(meta.length-used.size)+' unmatched metadata rows.');
 for(let i=0;i+1<entries.length;i++){
  const a=entries[i],b=entries[i+1];
  if(a.pair!=='已核对'||a.mate!=='R1')continue;
  if(['sample','group','tech','replicate','round','molecule'].some(k=>a[k]!==b[k])){
   a.pair=b.pair=a.warning=b.warning='样本信息不符';
   notices.push(a.file+' · 双端分组信息不一致 / Conflicting metadata for paired reads.');
  }
 }
 const missing=[...config.codes.values()].filter(o=>!entries.some(e=>e.barcode===o.code));
 if(missing.length)notices.push('未保留读段的条码组 / Empty barcode groups: '+missing.map(o=>o.label).join(', '));
 if(!Number.isSafeInteger(entries.reduce((sum,e)=>sum+e.reads,0)))throw issue('计数总和超出安全范围。','Total exceeds safe integer limit.');
 if(isCancelled())throw cancelled();
 const data={id:demo||crypto.randomUUID(),name:(String(options.name||'').trim()||entries[0].sample).slice(0,120),created:Date.now()/1000,
  entries,notices,demo:!!demo,version:'1.0 beta',metadata,flows,plan,output:folder};
 if(folder)await fs.promises.writeFile(path.join(folder,'manifest.json'),JSON.stringify(data),{flag:'wx'});
 return data;
}
module.exports={analyze,groups,defaults};

