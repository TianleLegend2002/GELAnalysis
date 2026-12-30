'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {issue}=require('./common.cjs');
const validID=id=>typeof id==='string'&&/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id);
function write(target,value){
 const temp=target+'.'+crypto.randomUUID()+'.tmp';
 try{fs.writeFileSync(temp,JSON.stringify(value),{flag:'wx'});fs.renameSync(temp,target)}
 finally{fs.rmSync(temp,{force:true})}
}
function profileDirectory(root){
 const current=path.join(root,'GELAnalysis'),previous=path.join(root,'GELSeq');
 const exists=base=>fs.existsSync(path.join(base,'Projects'))||fs.existsSync(path.join(base,'preferences.json'));
 return !exists(current)&&exists(previous)?previous:current;
}
function createStorage(folder){
 const home=path.join(folder,'Projects'),index=path.join(home,'library.json'),settings=path.join(folder,'preferences.json');
 fs.mkdirSync(home,{recursive:true});
 function read(file,def){
  if(!fs.existsSync(file))return def;
  return JSON.parse(fs.readFileSync(file,'utf8'));
 }
 function file(id){
  if(!validID(id))throw issue('无效项目编号。','Invalid project identifier.');
  return path.join(home,id+'.json');
 }
 function info(id){
  const stat=fs.lstatSync(file(id));
  if(stat.isSymbolicLink()||!stat.isFile())throw issue('项目文件不可用。','Project file unavailable.');
  return stat;
 }
 function load(id){
  info(id);
  const p=read(file(id));
  if(!p||p.demo||p.id!==id||typeof p.name!=='string'||!Number.isFinite(p.created)||
   ![p.entries,p.notices,p.metadata,p.flows].every(Array.isArray)||!p.entries.length||
   !p.entries.every(e=>e&&['FASTQ','FASTA','Counts'].includes(e.kind)&&Array.isArray(e.composition)&&Array.isArray(e.lengths)))
    throw issue('项目不可用。','Project no longer available.');
  return p;
 }
 const summary=(p,stat,pinned=false)=>({id:p.id,name:p.name,date:p.created,count:p.entries.length,
  kind:p.plan?.analysis?.kind,round:p.plan?.analysis?.label,weight:p.plan?.analysis?.weight,
  pinned:!!pinned,bytes:stat.size,modified:stat.mtimeMs});
 let unavailable=0,indexFailure=false,observed=new Map();
 function writeIndex(items){
  indexFailure=true;
  if(fs.existsSync(index)&&!fs.lstatSync(index).isFile())throw issue('项目索引不可用。','Project index unavailable.');
  write(index,items);
  indexFailure=false;
 }
 function matches(item,stat){
  return item&&item.bytes===stat.size&&item.modified===stat.mtimeMs;
 }
 function recent(){
  // The index can be missing, damaged, duplicated or a valid but stale subset.
  // Scan only regular project files. Reads must never rewrite a damaged original.
  let list;
  try{if(fs.lstatSync(index).isFile())list=read(index)}catch{}
  const cache=new Map(),order=new Map(),items=[];
  unavailable=0;
  if(Array.isArray(list))for(const item of list){
   if(item&&validID(item.id)&&!cache.has(item.id)&&typeof item.name==='string'&&Number.isFinite(item.date)&&item.count>0){
    cache.set(item.id,item);order.set(item.id,order.size);
   }
  }
  let directory;
  try{directory=fs.readdirSync(home,{withFileTypes:true})}
  catch(err){if(err.code!=='ENOENT')unavailable++;return []}
  for(const item of directory){
   if(!item.name.endsWith('.json'))continue;
   const id=item.name.slice(0,-5);
   if(!validID(id))continue;
   try{
    const stat=info(id),prev=cache.get(id);
    const last=observed.get(id);
    if(matches(last,stat))items.push({...last,pinned:!!prev?.pinned});
    else if(matches(prev,stat))items.push(prev);
    else items.push(summary(load(id),stat,prev?.pinned));
   }catch{unavailable++}
  }
  observed=new Map(items.map(item=>[item.id,item]));
  return items.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity)||b.date-a.date||a.id.localeCompare(b.id));
 }
 return {
  recent,load,home,
  get unavailable(){return unavailable},
  get indexFailure(){return indexFailure},
  save(p){
   if(p.demo)throw issue('示例项目无法覆盖。','A demo cannot be overwritten.');
   const list=recent(),at=list.findIndex(r=>r.id===p.id);
   fs.mkdirSync(home,{recursive:true});
   write(file(p.id),p);
   // Do not undo a committed project and its separate output for a cache error.
   try{
    const row=summary(p,info(p.id),list[at]?.pinned);
    observed.set(p.id,row);
    if(at>=0)list[at]=row;else list.unshift(row);
    writeIndex(list);
   }catch{indexFailure=true}
  },
  togglePin(id){
   const list=recent(),row=list.find(r=>r.id===id);
   if(!row)throw issue('找不到项目。','Project unavailable.');
   row.pinned=!row.pinned;
   writeIndex(list);
  },
  async trash(id,relocate){
   const item=file(id);
   info(id);
   if(!recent().some(r=>r.id===id))throw issue('找不到项目。','Project unavailable.');
   await relocate(item);
   // A failed move has no delete fallback. A later restore is found by recent().
   try{writeIndex(recent())}catch{}
  },
  config(){
   let o={};try{o=read(settings,{})}catch{}
   const result={lang:o?.lang==='zh'?'zh':'en',quick:o?.quick!==false};
   if(o?.tourShownV1===true)result.tourShownV1=true;
   if(['system','dark','light'].includes(o?.theme))result.theme=o.theme;
   if(typeof o?.plotStyle==='string'&&o.plotStyle.length<16384)result.plotStyle=o.plotStyle;
   return result;
  },
  setConfig({lang,quick,theme,plotStyle,tourShownV1}){write(settings,{lang,quick,theme,plotStyle,tourShownV1:tourShownV1===true||undefined})}
 };
}
module.exports={createStorage,validID,profileDirectory};

