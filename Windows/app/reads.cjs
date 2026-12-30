'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const {pipeline}=require('node:stream/promises');
const {once}=require('node:events');
const {entry,type,info,issue}=require('./common.cjs');
const maxLine=16*1024*1024;
const dna=/^[ACGTUNRYSWKMBDHVX]+$/i;
const idx=new Uint8Array(256).fill(4);
for(const [i,c] of [...'ACGT'].entries())idx[c.charCodeAt(0)]=i;
idx[85]=3;
function checkPlan(plan){
 const spec=plan.analysis;
 if(spec){
  function integer(n,lo,hi){return Number.isSafeInteger(n)&&n>=lo&&n<=hi}
  if(!['peptide','delPeptide','small','nucleotide'].includes(spec.kind)||!integer(spec.top,1,1e6)||!integer(spec.frame,0,2)||
    !integer(spec.minMean,0,93)||!integer(spec.maxLow,0,100)||!integer(spec.distance,0,10)||
    ![spec.maxN,spec.minLen,spec.maxLen].every(n=>integer(n,0,maxLine))||(spec.maxLen&&spec.maxLen<spec.minLen)||
    !Number.isFinite(spec.maxEE)||spec.maxEE<0||Buffer.byteLength(spec.mapping)>8*1024**2)throw issue('请检查单轮分析参数。','Invalid round settings.');
 }
 let m=plan.mode;
 if(!['all','position','template','flanks'].includes(m)||![1,2].includes(plan.regionRead)||![1,2].includes(plan.barcodeRead))throw issue('读端设置不正确。','Invalid read options.');
 if(m==='position'&&(!Number.isInteger(plan.start)||!Number.isInteger(plan.end)||plan.end>maxLine||plan.start<1||plan.start>plan.end))throw issue('坐标范围无效。','Invalid inclusive coordinates.');
 if((m==='flanks'||m==='template')&&[plan.left,plan.right].some(s=>!/^[ACGT]{1,500}$/.test(s)||(spec&&s.length<6)))throw issue('请输入两侧固定序列。','Enter both flanks using only ACGT.');
 if(!Number.isInteger(plan.barcodePosition)||plan.barcodePosition<1||plan.barcodePosition>maxLine)throw issue('条码起点无效。','Invalid barcode position.');
 const codes=new Map(),labels=new Set();
 let width=0;
 for(let line of plan.barcodes.trim().split(/\r\n|\n|\r/).filter(s=>s.trim())){
  const row=line.split(/[,\t，]/).map(v=>v.trim());
  if(/^(sample|样本名?)$/i.test(row[0])&&/^barcode$/i.test(row[1]))continue;
  let [label,code]=row;
  if(row.length!==2||!label||label.length>100||!/^[ACGT]{1,128}$/i.test(code))throw issue('请按 样本名,Barcode 格式填写。','Use sample,barcode (ACGT) per line.');
  code=code.toUpperCase();width=width||code.length;
  if(codes.has(code)||labels.has(label)||width!==code.length)throw issue('条码应等长，条码和样本名各自唯一。','Barcodes must have equal lengths and both labels and codes must be unique.');
  labels.add(label);codes.set(code,{label,code,id:'S'+(codes.size+1)});
 }
 if(codes.size>64||(!codes.size&&plan.barcodes.trim()))throw issue('拆分需要 1–64 个条码。','Use 1–64 barcodes for splitting.');
 return {codes,width,active:!!spec||!!codes.size||m!=='all'};
}

async function* chunks(file,bytes){
 const gz=/\.gz$/i.test(file),input=fs.createReadStream(file,{highWaterMark:256*1024});
 let pipe=input;
 if(gz){
  const gun=zlib.createGunzip({chunkSize:256*1024});
  input.once('error',error=>gun.destroy(error));input.pipe(gun);pipe=gun;
 }
 let suffix='',first=true;
 try{
  for await(const buf of pipe){
   bytes(input.bytesRead);
   let text=buf.toString('latin1');
   if(first){first=false;if(text.startsWith('\xef\xbb\xbf'))text=text.slice(3)}
   const lines=(suffix+text).split('\n');suffix=lines.pop();
   if(suffix.length>maxLine||lines.some(s=>s.length>maxLine))throw issue('单行超过 16 MiB。','Line exceeds 16 MiB.');
   yield lines;
  }
  if(suffix)yield [suffix];
 }catch(error){
  if(gz&&error.code?.startsWith('Z_'))throw issue('gzip 文件损坏或不完整。','Invalid or truncated gzip data.');
  throw error;
 }finally{input.destroy();if(gz)pipe.destroy()}
}

async function* records(file,bytes){
 const fa=type(file)==='FASTA';
 let stage=0,header='',sequence='',row=0,lineNo=0,parts=[];
 function invalid(what){
  throw issue('第 '+row+' 行附近的'+what[0]+'有误。','Invalid '+what[1]+' near line '+row+'.');
 }
 for await(const lines of chunks(file,bytes)){
  for(let line of lines){
   row++;
   if(line.endsWith('\r'))line=line.slice(0,-1);
   if(fa){
    if(!line.trim())continue;
    if(line.startsWith('>')){
     if(header){
      if(!parts.length)invalid(['FASTA 记录','FASTA record']);
      yield {header,seq:parts.join(''),qual:''};
     }
     header=line;parts=[];lineNo=0;
     if(!line.slice(1).trim())invalid(['标题','header']);
    }else{
     const str=line.replace(/[ \t]/g,'');
     if(!header||!dna.test(str))invalid(['核酸序列','nucleotide sequence']);
     lineNo+=str.length;
     if(lineNo>64*1024**2)throw issue('单条 FASTA 记录超过 64 MiB。','FASTA record exceeds 64 MiB.');
     parts.push(str.toUpperCase());
    }
   }else{
    switch(stage){
     case 0:
      if(!/^@\S/.test(line)||line.includes('\0'))invalid(['标题','FASTQ header']);
      header=line;stage=1;break;
     case 1:
      if(!dna.test(line))invalid(['核酸序列','nucleotide sequence']);
      sequence=line.toUpperCase();stage=2;break;
     case 2:
      if(line[0]!=='+')invalid(['分隔行','plus line']);
      stage=3;break;
     case 3:
      if(line.length!==sequence.length||/[^\x21-\x7e]/.test(line))invalid(['质量值','quality score or length']);
      stage=0;yield {header,seq:sequence,qual:line};
    }
   }
  }
 }
 if(fa&&header){
  if(!parts.length)invalid(['FASTA 记录','FASTA record']);
  yield {header,seq:parts.join(''),qual:''};
 }
 if(stage)invalid(['FASTQ 记录','incomplete FASTQ record']);
 if(!header)throw issue('文件中没有读段。','File contains no reads.');
}
function id(header){return header.split(/[ \t]/,1)[0].replace(/\/[12]$/,'')}
class Metric{
 constructor(file,extra={}){
  this.e=Object.assign(entry(file),extra);
  this.lens=new Float64Array(4098);
  this.hashes=new Map();
  this.fast=this.e.kind==='FASTQ';
  if(this.fast){
   this.depth=new Float64Array(4096);this.quality=new Float64Array(4096);
   this.e.phred=Array(94).fill(0);
  }
 }
 add({seq,qual}){
  const e=this.e,n=seq.length;
  e.reads++;e.bases+=n;this.lens[Math.min(4097,n)]++;
  e.longest=Math.max(e.longest,n);e.shortest=Math.min(e.shortest||n,n);
  if(e.uniqueSample<20000){
   const key=crypto.createHash('sha256').update(seq,'ascii').digest('latin1').slice(0,8);
   const k=(this.hashes.get(key)||0)+1;this.hashes.set(key,k);
   e.uniqueSample++;if(k===1){e.uniqueCount++;e.singletons++}else if(k===2)e.singletons--;
   if(e.uniqueSample===20000)this.hashes.clear();
  }
  for(let i=0;i<n;i++){
   e.composition[idx[seq.charCodeAt(i)]]++;
   if(this.fast){
    const q=qual.charCodeAt(i)-33;e.quality+=q;e.q20+=q>=20;e.q30+=q>=30;e.phred[q]++;
    if(i<4096){this.depth[i]++;this.quality[i]+=q}
   }
  }
 }
 finish(){
  const e=this.e;
  for(let n=1;n<this.lens.length;n++)if(this.lens[n])e.lengths.push([n,this.lens[n]]);
  if(this.fast){
   const n=Math.min(e.longest,4096);
   e.depth=Array.from(this.depth.subarray(0,n));e.cycle=Array.from(this.quality.subarray(0,n));
  }
  this.hashes.clear();return e;
 }
}
class Writers{
 constructor(folder){this.folder=folder;this.list=new Map();this.err=null}
 async put(key,record){
  if(!this.folder)return;
  if(this.err)throw this.err;
  let dest=this.list.get(key);
  if(!dest){
   const zip=zlib.createGzip({level:2,chunkSize:65536});
   const ready=pipeline(zip,fs.createWriteStream(path.join(this.folder,key+'.fastq.gz'),{flags:'wx'})).catch(err=>{this.err??=err});
   dest={zip,ready,queue:[]};this.list.set(key,dest);
  }
  dest.queue.push(record.header+'\n'+record.seq+'\n+\n'+record.qual+'\n');
  if(dest.queue.length>=256||record.seq.length>=4096){
   let text=dest.queue.join('');dest.queue=[];
   if(!dest.zip.write(text,'latin1'))await once(dest.zip,'drain');
  }
 }
 async close(){
  for(const d of this.list.values())d.zip.end(d.queue.join(''),'latin1');
  await Promise.all([...this.list.values()].map(d=>d.ready));
  if(this.err)throw this.err;
 }
}
function trim(r,plan){
 if(plan.mode==='all')return '';
 let l,rgt;
 if(plan.mode==='position'){
  l=plan.start-1;rgt=plan.end;
  if(rgt>r.seq.length)return 'missing';
 }else{
  const i=r.seq.indexOf(plan.left);
  if(i<0)return 'missing';
  l=i+plan.left.length;rgt=r.seq.indexOf(plan.right,l);
  if(rgt<=l)return 'missing';
  const next=r.seq.indexOf(plan.left,i+1);
  if((next>=0&&next<rgt)||r.seq.indexOf(plan.right,rgt+1)>=0)return 'ambiguous';
 }
 r.seq=r.seq.slice(l,rgt);r.qual=r.qual.slice(l,rgt);return '';
}
const probabilities=Array.from({length:94},(_,i)=>10**(-i/10));
function reject(r,spec,flow){
 function failed(i){flow.reasons[i]++;return true}
 if(r.seq.length<spec.minLen||(spec.maxLen&&r.seq.length>spec.maxLen))return failed(0);
 let other=0,qsum=0,low=0,ee=0;
 for(let i=0;i<r.seq.length;i++){
  if(idx[r.seq.charCodeAt(i)]===4&&++other>spec.maxN)return failed(1);
  if(r.qual.length){const q=r.qual.charCodeAt(i)-33;qsum+=q;low+=q<20;if(spec.maxEE)ee+=probabilities[q]}
 }
 if(qsum<r.qual.length*spec.minMean)return failed(2);
 if(low*100>r.qual.length*spec.maxLow)return failed(3);
 return spec.maxEE>0&&ee>spec.maxEE+1e-10?failed(4):false;
}
async function processGroup(files,options){
 const {plan,codes,width,active,folder,preview,progress,prefix}=options,paired=files.length===2;
 const spec=plan.analysis,fa=type(files[0])==='FASTA';
 if(fa&&spec&&(width||folder))throw issue('FASTA 不支持 Barcode 拆分或另存 FASTQ。','FASTA cannot be demultiplexed or written as FASTQ.');
 if(active&&fa&&!spec)throw issue('拆分和截取仅支持 FASTQ。','Preprocessing requires FASTQ.');
 if((width&&plan.barcodeRead>files.length)||((plan.mode!=='all'||spec)&&plan.regionRead>files.length))throw issue('没有匹配的 R2，请选 R1 或单端。','No matching R2. Select R1 or single.');
 const flow={file:path.basename(files[0]),records:0,unknown:0,missing:0,ambiguous:0,paired,prefix};
 if(spec)Object.assign(flow,{filtered:0,inputBases:0,inputQ30:0,reasons:[0,0,0,0,0]});
 let distinct=0,keyBytes=0;
 const sets=new Map(),plain={code:'',id:'S1',label:info(files[0]).sample};
 const bytes=[0,0],n=files.map(f=>fs.statSync(f).size).reduce((a,b)=>a+b,0);
 const writer=new Writers(folder),mismatch=()=>{throw issue('第 '+(flow.records+1)+' 对的双端标识、顺序或记录数不一致。','Paired IDs, order or count differ at pair '+(flow.records+1)+'.')};
 let matched=true;
 const it=files.map((f,i)=>records(f,v=>{bytes[i]=v;progress((bytes[0]+bytes[1])/Math.max(1,n),flow.records)}));
 function group(code){
  if(!sets.has(code.id)){
   const metrics=files.map((f,i)=>{
    const mate=paired?'R'+(i+1):active?'':info(f).mate;
    return new Metric(f,{mate,sample:code.label,pair:paired?'已核对':mate?'单端导入':'',barcode:code.code,
     splitID:active?prefix+'_'+code.id+'_R'+(i+1):'',section:plan.mode!=='all'&&plan.regionRead===i+1});
   });
   sets.set(code.id,metrics);
  }
  return sets.get(code.id);
 }
 // Whole-file QC retains both datasets even when mate identifiers fail validation.
 try{
  while(!preview||flow.records<2000){
   const a=await it[0].next(),b=paired?await it[1].next():null;
   if(a.done&&(!b||b.done))break;
   if(paired&&(a.done||b.done||id(a.value.header)!==id(b.value.header))){
    if(active)mismatch();
    matched=false;
   }
   const reads=paired?[a.value,b.value]:[a.value];
   let code=plain,reason='';
   if(spec)for(const r of reads){
    flow.inputBases+=r.qual.length;
    for(let j=0;j<r.qual.length;j++)flow.inputQ30+=r.qual.charCodeAt(j)>=63;
   }
   if(width){
    const start=plan.barcodePosition-1;
    code=codes.get(reads[plan.barcodeRead-1].seq.slice(start,start+width));
    if(!code){reason='unassigned';flow.unknown++}
   }
   if(!reason&&spec?.qc&&reads.some(r=>reject(r,spec,flow))){reason='low_quality';flow.filtered++}
   if(!reason&&active){
    reason=trim(reads[plan.regionRead-1],plan);
    if(reason)flow[reason]++;
   }
   const metrics=reason?null:group(code);
   for(let i=0;i<reads.length;i++){
    if(!reads[i])continue;
    if(metrics){
     const m=metrics[i];m.add(reads[i]);
     if(spec&&!preview&&plan.regionRead===i+1){
      m.tally??=new Map();const seq=reads[i].seq,n=m.tally.get(seq)||0;
      if(!n){
       keyBytes+=seq.length;
       if(++distinct>1000000||keyBytes>64*1024**2)throw issue('单组不同序列超过 100 万条或 64 MiB，请拆分输入。','Over 1M distinct regions or 64 MiB per group. Split inputs.');
      }
      m.tally.set(seq,n+1);
     }
    }
    if(folder)await writer.put(prefix+'_'+(reason||code.id)+'_R'+(i+1),reads[i]);
   }
   flow.records++;
   if(flow.records%8192===0)progress((bytes[0]+bytes[1])/Math.max(1,n),flow.records);
  }
 } finally{
  await Promise.all(it.map(g=>g.return()));await writer.close();
 }
 const entries=[];
 for(const code of width?codes.values():[plain]){
  const vals=sets.get(code.id);if(!vals)continue;
  for(const m of vals){
   const e=m.finish();
   if(m.tally){
    const parts=[];
    for(const [seq,n] of m.tally)parts.push(seq+'\t'+n+'\n');
    e.tally=parts.join('');m.tally.clear();
   }
   if(!matched){e.pair='标识或顺序不符';e.warning=e.pair}
   entries.push(e);
  }
 }
 return {flow,entries,matched};
}
module.exports={checkPlan,processGroup};

