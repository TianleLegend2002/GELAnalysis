'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {smallFile,issue,xml,entry,stem}=require('./common.cjs');
const normal=s=>s.trim().toLowerCase().replaceAll('_','').replaceAll(' ','');
const map=new Map();
for(let [k,names] of Object.entries({
 file:['filename','文件','文件名','文件名称','fastq'],sample:['sampleid','samplename','样本','样本名','样本名称','样本编号'],
 group:['condition','分组','组别','实验组'],round:['轮次','轮数'],tech:['library','technology','platform','文库','技术','文库类型','展示技术'],
 molecule:['分子','分子类型','活性分子'],note:['notes','备注','说明'],replicate:['rep','重复','重复编号'],
 count:['counts','reads','数量','计数','读段数'],category:['family','类别','分类','家族'],id:['variant','sequence','barcode','序列','条码','编号','feature','featureid']
}))for(let name of [k,...names])map.set(name,k);

// Never extract a user supplied archive to disk. Read only the two workbook parts we need.
function workbook(file,emit){
 const b=smallFile(file),u16=i=>b.readUInt16LE(i),u32=i=>b.readUInt32LE(i);
 const fail=()=>{throw issue('工作簿无效或已加密，请另存为 UTF-8 CSV。','Invalid or encrypted workbook. Use UTF-8 CSV.')};
 let footer=b.length-22;
 while(footer>=Math.max(0,b.length-65557)&&!(u32(footer)===0x06054b50&&footer+22+u16(footer+20)===b.length))footer--;
 if(footer<Math.max(0,b.length-65557))fail();
 function read(name){
  let p=u32(footer+16);
  for(let i=0;i<u16(footer+10);i++){
   if(p+46>b.length||u32(p)!==0x02014b50)fail();
   const count=u16(p+28);
   if(b.toString('utf8',p+46,p+46+count)===name){
    const offset=u32(p+42),size=u32(p+20),expected=u32(p+24),method=u16(p+10);
    if(!expected||expected>64*1024**2||(u16(p+8)&1)||offset+30>b.length||u32(offset)!==0x04034b50)fail();
    const start=offset+30+u16(offset+26)+u16(offset+28);
    if(start+size>b.length||![0,8].includes(method))fail();
    const bytes=b.subarray(start,start+size);
    const raw=method===8?zlib.inflateRawSync(bytes,{maxOutputLength:expected}):bytes;
    if(raw.length!==expected||zlib.crc32(raw)!==u32(p+16))fail();
    return raw;
   }
   p+=46+count+u16(p+30)+u16(p+32);
  }
 }
 const strings=[],str=read('xl/sharedStrings.xml'),sheet=read('xl/worksheets/sheet1.xml');
 if(!sheet)fail();
 let text='',capture=false,kind='',row=[];
 function collect(s){if(capture)text+=s}
 if(str)xml(str,n=>{if(n==='si')text='';if(n==='t')capture=true},n=>{
  if(n==='si')strings.push(text.trim());if(n==='t')capture=false;
 },collect);
 xml(sheet,(n,a)=>{
  if(n==='row')row=[];
  if(n==='c'){
   text='';kind=a.t||'';
   const ref=a.r?.match(/^[A-Z]+/i)?.[0]?.toUpperCase()||'';
   let col=0;
   for(const x of ref)col=col*26+x.charCodeAt(0)-64;
   if(col>1024||row.length>=1024)fail();
   while(row.length<col-1)row.push('');
  }
  if(n==='v'||n==='t')capture=true;
 },n=>{
  if(n==='v'||n==='t')capture=false;
  if(n==='c'){
   if(kind==='s'&&(!/^\d+$/.test(text)||+text>=strings.length))fail();
   row.push(kind==='s'?strings[+text]:text.trim());
  }
  if(n==='row'&&row.some(Boolean))emit(row);
 },collect);
}
async function rows(file,emit){
 if(/\.xlsx$/i.test(file))return workbook(file,emit);
 const sep=/\.tsv$/i.test(file)?'\t':',';
 let state='plain',part='',fields=[],cr=false,size=0;
 function field(){
  if(fields.length>=1024)throw issue('表格超过 1024 列。','More than 1,024 columns.');
  fields.push(part.trim());part='';state='plain';
 }
 function row(){field();if(fields.some(Boolean))emit(fields);fields=[];size=0}
 const invalid=()=>{throw issue('表格引号或分隔符有误。','Invalid quotes or field separators.')};
 function chunk(data){
  for(let i=0;i<data.length;i++){
   const c=data[i];
   if(cr){cr=false;if(c==='\n')continue}
   if(++size>4*1024**2)throw issue('表格行过长。','Table row exceeds 4 MiB.');
   if(state==='quoted'){if(c==='"')state='closed';else part+=c}
   else if(c===sep)field();
   else if(c==='\r'||c==='\n'){row();cr=c==='\r'}
   else if(c==='"'&&state==='closed'){part+='"';state='quoted'}
   else if(c==='"'&&!part)state='quoted';
   else if(state==='closed'){if(c!==' ')invalid()}
   else part+=c;
  }
 }
 const decoder=new TextDecoder('utf-8',{fatal:true});
 for await(const b of fs.createReadStream(file,{highWaterMark:256*1024}))chunk(decoder.decode(b,{stream:true}));
 chunk(decoder.decode());
 if(state==='quoted')invalid();
 if(fields.length||part||state==='closed')row();
}
async function table(file,report){
 const meta=[],counts=new Map(),notices=[];
 let header,keys=new Map(),number=0,wide=false;
 await rows(file,line=>{
  number++;if(number%2048===0)report(0,number-1);
  if(!header){
   header=line;
   line.forEach((s,i)=>{
    if(!s)return;
    const k=map.get(normal(s))||normal(s);
    if(keys.has(k))throw issue('存在重复列名。','Duplicate column '+s);
    keys.set(k,i);
   });
   wide=!keys.has('count')&&!keys.has('sample')&&!keys.has('file');
   if(wide&&(keys.get('id')!==0||line.length<2))throw issue('需要 file、sample 或 count 列，或以 id 开头的计数矩阵。','Use file, sample, count, or an id-first count matrix.');
   const ignored=line.filter(s=>s&&!map.has(normal(s)));
   if(ignored.length&&!wide)notices.push(path.basename(file)+' · 未使用的列 '+ignored.slice(0,8).join(', '));
   return;
  }
  if(line.length>header.length&&line.slice(header.length).some(Boolean))throw issue('表格字段数超过表头。','Too many fields on row '+number);
  const get=k=>wide?'':(line[keys.get(k)]||'');
  let m={};for(const k of ['file','sample','tech','group','round','replicate','molecule','note']){
   const v=get(k);if(v.length>500)throw issue('样本信息过长。','Metadata exceeds 500 characters.');m[k]=v;
  }
  function record(sample,n,label){
   if(!sample||sample.length>200||!/^\d+$/.test(n)||!Number.isSafeInteger(+n))throw issue('第 '+number+' 行缺少有效的样本或非负整数计数。','Missing sample or invalid count on row '+number);
   let item=counts.get(sample);
   if(!item){
    if(counts.size>=512)throw issue('单表最多支持 512 个样本。','Limit 512 samples per table.');
    item={...entry(file,'Counts'),...m,sample,file:path.basename(file)};
    counts.set(sample,item);
   }
   for(let k of ['group','tech','molecule','round','replicate'])if(item[k]!==m[k])throw issue('样本的分组信息不一致。','Inconsistent metadata for '+sample);
   n=+n;item.rows++;item.reads+=n;if(n>0)item.positive++;
   item.buckets[n===0?0:n===1?1:n<10?2:n<100?3:n<1000?4:n<10000?5:6]++;
   if(label){
    if(label.length>100||(!Object.hasOwn(item.labels,label)&&Object.keys(item.labels).length>=64))throw issue('category 最多 64 类，每类 100 字。','Up to 64 categories per sample, 100 characters each.');
    item.labels[label]=(item.labels[label]||0)+n;
   }
  }
  if(wide){for(let i=1;i<header.length;i++)record(header[i],line[i]||'','')}
  else if(keys.has('count'))record(keys.has('sample')?m.sample:stem(file),get('count'),get('category'));
  else{
   if(!m.sample&&!m.file)throw issue('样本表缺少样本名或文件名。','Missing sample or filename on row '+number);
   if(meta.length>=3000)throw issue('样本表超过 3000 行。','More than 3,000 metadata rows.');
   meta.push(m);
  }
 });
 if(number<2)throw issue('表格中没有数据。','No data rows.');
 return {entries:[...counts.values()],meta,notices};
}
async function barcodeList(file){
 const result=[];
 await rows(file,row=>{
  if(row.length!==2||result.length>=65||row.some(t=>t.length>150||/[,\r\n，\t]/.test(t)))throw issue('请选择两列条码表。','Choose a two-column sample,barcode table.');
  result.push(row.join(','));
 });
 return result.join('\n');
}
module.exports={table,barcodeList};

