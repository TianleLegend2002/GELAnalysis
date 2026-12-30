'use strict';
// Keep the outbound object independent from project metadata, labels, filenames and input data.
function publicSummary(input,index=-1){
 if(!Number.isInteger(index)||index< -1||index>=input.entries.length)throw Error('Invalid selection.')
 const project=index===-1?input:{entries:[input.entries[index]],notices:input.entries[index].warning?[input.entries[index].warning]:[]};
 const sum=(field,accept=()=>true)=>project.entries.reduce((n,e)=>{
  if(!accept(e))return n;
  if(!Number.isSafeInteger(e[field])||e[field]<0||!Number.isSafeInteger(n+e[field]))throw Error('Invalid numeric total.');
  return n+e[field];
 },0);
 const fast=e=>e.kind==='FASTQ';
 return {
  files:new Set(project.entries.map(e=>e.file)).size,
  reads:sum('reads',e=>e.kind!=='Counts'),
  qualityBases:sum('bases',fast),
  q20Bases:sum('q20',fast),q30Bases:sum('q30',fast),
  tableCount:sum('reads',e=>e.kind==='Counts'),warningCount:project.notices.length
 };
}
function responseText(data){
 if(!Array.isArray(data?.output))return '';
 return data.output.flatMap(o=>Array.isArray(o?.content)?o.content:[])
 .filter(o=>o?.type==='output_text'&&typeof o.text==='string').map(o=>o.text).join('\n').trim().slice(0,16000);
}
module.exports={publicSummary,responseText};
