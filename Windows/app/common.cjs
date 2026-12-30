'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {SaxesParser}=require('saxes');

function issue(c,e){return new Error(c+' / '+e)}
const stem=p=>path.basename(p).replace(/\.gz$/i,'').replace(/\.[^.]+$/,'');
const type=p=>/\.(fastq|fq)(\.gz)?$/i.test(p)?'FASTQ':/\.(fasta|fna|fa)(\.gz)?$/i.test(p)?'FASTA':/\.(csv|tsv|xlsx)$/i.test(p)?'table':'';
const token=/([_.-])r([12])(?=$|[_.-])/i;
function info(p){
  const file=path.basename(p),basename=stem(p),match=type(p)==='FASTQ'&&basename.match(token);
  return {file,sample:match?basename.slice(0,match.index).replace(/(_S[0-9]+)?_L[0-9]{3}$/i,'')||basename:basename,
    mate:match?'R'+match[2]:'',other:match?file.replace(token,match[1]+'R'+(match[2]==='1'?2:1)).toLowerCase():''};
}
const emptyMeta=()=>({group:'',tech:'',molecule:'',replicate:'',round:'',note:''});
function entry(p,format=type(p)){
  const {file,sample,mate}=info(p);
  return {file,sample,kind:format,...emptyMeta(),mate,pair:'',pairKey:'',idCheck:'',section:false,barcode:'',splitID:'',warning:'',
   reads:0,bases:0,q20:0,q30:0,quality:0,shortest:0,longest:0,composition:[0,0,0,0,0],cycle:[],depth:[],phred:[],lengths:[],
   rows:0,positive:0,buckets:Array(7).fill(0),labels:Object.create(null),uniqueSample:0,uniqueCount:0,singletons:0};
}
function xml(data,open,close,text=()=>{}){
  const s=new TextDecoder('utf-8',{fatal:true}).decode(data);
  if(/<!DOCTYPE|<!ENTITY/i.test(s))throw issue('模板或表格包含不支持的声明。','Unsupported declarations in XML.');
  const parser=new SaxesParser({xmlns:false}),local=s=>s.split(':').at(-1);
  let depth=0;
  parser.on('opentag',node=>{if(++depth>128) throw issue('XML 嵌套过深。','XML nesting too deep.');open(local(node.name),node.attributes)});
  parser.on('text',text);parser.on('cdata',text);
  parser.on('closetag',node=>{close(local(node.name));depth--});
  parser.write(s).close();
}
function smallFile(p){
  let size=fs.statSync(p).size;
  if(!size||size>32*1024**2)throw issue('文件为空或超过 32 MiB。','File empty or larger than 32 MiB.');
  return fs.readFileSync(p);
}
module.exports={issue,stem,type,info,entry,emptyMeta,xml,smallFile};

