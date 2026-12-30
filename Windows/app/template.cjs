'use strict';
const path=require('node:path');
const {issue,xml,smallFile}=require('./common.cjs');
function loadTemplate(p){
 const buf=smallFile(p),file=path.basename(p);
 const fail=()=>{throw issue('请检查 SnapGene .dna 或单条核酸 FASTA 模板。','Invalid SnapGene .dna or single-record FASTA template.')};
 let seq='',circular=false,ignored=0;
 const list=[];
 if(/\.dna$/i.test(file)){
  let pos=0;
  while(pos<buf.length){
   if(pos+5>buf.length)fail();
   const tag=buf[pos],size=buf.readUInt32BE(pos+1),end=pos+5+size;
   if(end>buf.length)fail();
   let data=buf.subarray(pos+5,end);
   if(pos===0&&(tag!==9||size!==14||data.toString('latin1',0,8)!=='SnapGene'))fail();
   if(tag===0){
    if(seq||data.length<2)fail();
    circular=!!(data[0]&1);seq=data.toString('latin1',1).toUpperCase();
   }else if(tag===10){
    let feat;
    xml(data,(name,a)=>{
     if(name==='Feature')feat={name:(a.name||a.type||'Feature').slice(0,100),reverse:a.directionality==='2',ranges:[]};
     if(name==='Segment'&&feat&&a.type!=='gap')feat.ranges.push(a.range);
    },name=>{
     if(name!=='Feature'||!feat)return;
     const m=/^(\d+)-(\d+)$/.exec(feat.ranges[0]||'');
     if(m&&feat.ranges.length===1 && list.length<2000)list.push({name:feat.name,reverse:feat.reverse,start:+m[1],end:+m[2]});else ignored++;
     feat=null;
    });
   }
   pos=end;
  }
 }else{
  const lines=new TextDecoder('utf-8',{fatal:true}).decode(buf).split(/\r\n|\n|\r/).map(s=>s.trim()).filter(Boolean);
  if(lines.filter(l=>l.startsWith('>')).length>1)fail();
  seq=lines.filter(l=>!l.startsWith('>')).join('').replace(/\s/g,'').toUpperCase();
 }
 const length=seq.length;
 if(!length||/[^ACGTRYSWKMBDHVNX]/.test(seq))fail();
 for(const m of seq.matchAll(/[^ACGT]{3,}/g)){
  if(list.length>=2000)break;
  list.push({name:'IUPAC',start:m.index+1,end:m.index+m[0].length,reverse:false});
 }
 const candidates=[],seen=new Map();
 for(const {name,start,end,reverse} of list){
  if(start<1||end<1||start>length||end>length||(!circular&&end<start)){ignored++;continue}
  let gap=start<=end?length-(end-start+1):start-end-1;
  const max=circular?Math.min(12,Math.floor(gap/2)):12;
  let left='',right='';
  for(let i=0;i<(circular?max:Math.min(12,start-1));i++){
   const b=seq[(length+start-2-i)%length];if(!'ACGT'.includes(b))break;left=b+left;
  }
  for(let i=0;i<(circular?max:Math.min(12,length-end));i++){
   const b=seq[(end+i)%length];if(!'ACGT'.includes(b))break;right+=b;
  }
  if(Math.min(left.length,right.length)<4){ignored++;continue}
  const key=start+'-'+end;
  const priority=/insert|variable|random|library|peptide|nnk|nns|iupac|可变|插入|肽库|随机/i.test(name);
  if(seen.has(key)){if(priority)seen.get(key).priority=true;continue}
  const row={name,start,end,left,right,reverse,priority};
  seen.set(key,row);candidates.push(row);
 }
 candidates.sort((a,b)=>b.priority-a.priority||a.start-b.start);
 return {file,length,circular,ignored,candidates:candidates.slice(0,1024)};
}
module.exports={loadTemplate};

