'use strict';
const {nativeTheme,app,BrowserWindow,Menu,dialog,shell,session,protocol,ipcMain}=require('electron');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {Worker}=require('node:worker_threads');
const {type,issue}=require('./common.cjs');
const {createStorage,validID,profileDirectory}=require('./storage.cjs');
const {publicSummary,responseText}=require('./summary.cjs');
const web=path.join(__dirname,'Web');
const samples=path.join(process.resourcesPath,'Examples');
const {productName,copyright}=require('./package.json');
const origin='gelanalysis://app/index.html';
const controller={win:null,windowState:'idle',acceptsDrop:true,store:null,active:null,settings:{lang:'en',quick:true},pending:[],fileHistory:[],task:null,model:'gpt-5-mini',key:'',request:null};
const t=(c,e)=>controller.settings.lang==='en'?e:c;
const win=()=>controller.win;
const send=(key,val='')=>{if(win()&&!win().isDestroyed())win().webContents.send('gelanalysis:message',key,val)};
const fail=err=>send('error',String(err?.message||err).slice(0,1500));
const call=promise=>promise.catch(fail);
const cleanName=s=>String(s).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[\s.]+$/g,'').slice(0,74)||'GELAnalysis';
function worker(kind,item){
 if(controller.task)throw issue('上一个分析尚未结束。','An operation is already running.');
 const cancellation=new SharedArrayBuffer(4);
 const w=new Worker(path.join(__dirname,'worker.cjs'),{workerData:{kind,item,cancellation}});
 const flag=new Int32Array(cancellation);
 controller.task={cancel(){Atomics.store(flag,0,1)}};
 send('busy',true);
 return new Promise((res,rej)=>{
  let value,error;
  w.on('message',msg=>{
   if(msg.progress){send('progress',msg.progress);win()?.setProgressBar(msg.progress.fraction)}
   else if(msg.error)error=Error(msg.error);
   else if(msg.value)value=msg.value;
  });
  w.once('error',e=>error=e);
  w.once('exit',code=>{
   controller.task=null;
   if(win()&&!win().isDestroyed())win().setProgressBar(-1);
   send('busy',false);
   if(Atomics.load(flag,0)){rej(Object.assign(Error('Canceled'),{name:'AbortError'}));return}
   if(error||code||value===undefined){rej(error||issue('分析进程意外关闭。','Analysis worker exited unexpectedly.'));return}
   res(value);
  });
 });
}
function syncHistory(){
 const list=controller.store.recent();
 send('libraryIssues',{unavailable:controller.store.unavailable,indexFailure:controller.store.indexFailure});send('recent',JSON.stringify(list));
}
function show(p){
 if(controller.request)controller.request.abort();
 controller.active=p;
 controller.pending=[];controller.fileHistory=[];
 syncHistory();send('project',JSON.stringify(p));
}
function childFiles(folder){
 return fs.readdirSync(folder,{withFileTypes:true}).filter(f=>f.isFile()&&type(f.name)).map(f=>path.join(folder,f.name));
}
async function run(paths,options={},preview=false,demo=''){
 if(controller.task)return;
 let folder='';
 if(!demo&&!preview&&options.plan?.save&&(options.plan.analysis||options.plan.mode!=='all'||options.plan.barcodes?.trim())){
  const d=await dialog.showOpenDialog(win(),{title:t('选择输出位置','Choose destination'),properties:['openDirectory','createDirectory']});
  if(d.canceled||!d.filePaths.length)return;
  folder=path.join(d.filePaths[0],'GELAnalysis-'+crypto.randomUUID().slice(0,8));
  fs.mkdirSync(folder);
 }
 try{
  const value=await worker('analysis',{paths,options,demo,preview,folder});
  if(preview){send('preview',value);return}
  const p=JSON.parse(value);
  if(!p.demo)controller.store.save(p);
  show(p);
 }catch(e){
  if(folder){
   // Only remove the application's own unfinished output files.
   for(const nm of fs.readdirSync(folder)){
    if(/^(F\d+_(S\d+|unassigned|ambiguous|missing|low_quality)_R[12]\.fastq\.gz|manifest\.json)$/.test(nm)){
     try{fs.unlinkSync(path.join(folder,nm))}catch{}
    }
   }
   try{fs.rmdirSync(folder)}catch{}
  }
  if(e.name!=='AbortError')throw e;
 }
}
async function openProject(id){
 if(id==='demo')return run(childFiles(path.join(samples,'Demo')),{},false,id);
 if(id==='counts')return run([path.join(samples,'Counts.csv')],{},false,id);
 if(validID(id))show(controller.store.load(id));
}
function rememberFiles(c){
 if(!c.pending.length)return;
 if(c.fileHistory.length>=12)c.fileHistory.shift();
 c.fileHistory.push(c.pending.slice());
}
function listFiles(){
 const files=controller.pending.map(p=>({name:path.basename(p),size:fs.statSync(p).size}));
 send('fileUndo',!!controller.fileHistory.length);
 send('files',files);
}
async function add(items){
 let paths=[];
 for(const p of items){
  if(!path.isAbsolute(p))continue;
  const info=fs.statSync(p);
  if(info.isDirectory())paths.push(...childFiles(p));
  else if(info.isFile())paths.push(p);
 }
 let templates=paths.filter(p=>/\.dna$/i.test(p));
 if(templates.length>1)throw issue('请一次选择一个 SnapGene 模板。','Choose one SnapGene template at a time.');
 if(templates.length)send('template',await worker('template',templates[0]));
 let files=paths.filter(type);
 if(!files.length){if(!templates.length)throw issue('没有支持的文件。','No supported files.');return}
 let all=[...new Set(controller.pending.concat(files))];
 if(all.length>512)throw issue('每个项目最多支持 512 个文件。','Limit of 512 files per project.');
 controller.fileHistory=[];controller.pending=all;listFiles();
 let skip=paths.length-files.length-templates.length;
 if(skip)send('toast',t('已忽略 '+skip+' 个不支持的文件','Skipped '+skip+' unsupported files'));
}
async function pick(kind){
 const tpl=kind==='template',codes=kind==='barcodes',folder=kind==='folder';
 const extensions=tpl?['dna','fasta','fna','fa','txt']:codes?['csv','tsv','xlsx']:['fastq','fq','fasta','fna','fa','gz','csv','tsv','xlsx','dna'];
 const properties=folder?['openDirectory']:tpl||codes?['openFile']:['openFile','multiSelections'];
 const options={title:tpl?t('选择建库模板','Choose a library template'):codes?t('导入条码表','Select barcodes'):t('导入文件','Import data'),properties};
 if(!folder)options.filters=[{name:tpl?'SnapGene / FASTA':codes?'CSV / TSV / Excel':'GELAnalysis',extensions}];
 const d=await dialog.showOpenDialog(win(),options);
 if(d.canceled||!d.filePaths.length)return;
 if(tpl||codes){const value=await worker(kind,d.filePaths[0]);send(kind,codes?JSON.parse(value):value)}
 else await add(d.filePaths);
}
async function fixture(){
 const dir=path.join(samples,'Template-test');
 controller.fileHistory=[];controller.pending=[path.join(dir,'Test.fastq')];
 send('fixture');listFiles();
 send('barcodes',fs.readFileSync(path.join(dir,'barcodes.csv'),'utf8'));
 send('template',await worker('template',path.join(dir,'Mock-library.dna')));
}
async function save(format,data,batch=false){
 const p=controller.active;
 if(!p||!['pdf','html','json','svg','csv','tsv','docx','xlsx','cdxml','mol','smi','zip'].includes(format))return;
 const d=await dialog.showSaveDialog(win(),{title:t('导出','Export'),defaultPath:(batch?'GELAnalysis-counts':cleanName(p.name)+'-GELAnalysis')+'.'+format,filters:[{name:format.toUpperCase(),extensions:[format]}]});
 if(d.canceled||!d.filePath)return;
 if(path.extname(d.filePath).toLowerCase()!=='.'+format)throw issue('导出扩展名不符。','Use the selected output extension.');
 if(['docx','xlsx','zip'].includes(format)){
  data=Buffer.from(data,'base64');
  if(data[0]!==80||data[1]!==75)throw issue('Office 导出失败。','Invalid Office output.');
 }
 if(format==='pdf')data=await win().webContents.printToPDF({pageSize:'A4',printBackground:true,preferCSSPageSize:false});
 const temp=path.join(path.dirname(d.filePath),'.GELAnalysis-'+crypto.randomUUID()+'.tmp');
 let owned=false;
 try{
  const h=await fs.promises.open(temp,'wx');owned=true;
  try{await h.writeFile(data);await h.sync()}finally{await h.close()}
  await fs.promises.rename(temp,d.filePath);owned=false;
 }finally{if(owned)await fs.promises.rm(temp,{force:true})}
 send('toast',t('已导出','Export complete'));
}
async function openDirectory(p){
 if(!p||!path.isAbsolute(p)||!fs.statSync(p).isDirectory())throw issue('找不到目录。','Directory not found.');
 const err=await shell.openPath(p);if(err)throw Error(err);
}
async function prompt(title,detail,confirm){
 const result=await dialog.showMessageBox(win(),{type:'question',message:title,detail,buttons:[t('取消','Cancel'),confirm],defaultId:0,cancelId:0,noLink:true});
 return result.response===1;
}
async function interpret(text){
 const c=controller,done=(result='',error='')=>send('interpret',{result,error});
 if(!c.key)return done('',t('请先在偏好设置中添加 API Key。','Add an API key in Settings first.'));
 if(c.request)return done('',t('请等待上次请求结束。','Wait for the current request.'));
 let item,body;
 try{item=JSON.parse(text);body=require('./interpret.cjs').payload(item,c.model)}
 catch{return done('',t('请求无效或内容过长。','Invalid or oversized request.'))}
 const title=item.task==='web'?t('允许 OpenAI 联网检索？','Allow web search through OpenAI?'):t('发送给 OpenAI 核对？','Send for OpenAI review?');
 const info=(item.task==='image'?t('将发送当前预览的图片和以下文字。','The previewed image and following text will be sent.'):t('仅发送以下内容。','Only the following text will be sent.'))+t('可能产生 API 费用。',' API charges may apply.')+'\n\n'+item.text;
 if(!(await prompt(title,info,t('发送','Send'))))return done();
 const req=c.request=new AbortController(),timer=setTimeout(()=>req.abort(),90000);
 try{
  const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',signal:req.signal,
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.key},body:JSON.stringify(body)});
  if(!response.ok)throw Error('HTTP '+response.status);
  const result=responseText(await response.json());
  if(!result)throw Error('Empty');
  done(result);
 }catch(e){done('','OpenAI · '+(/^HTTP \d+$/.test(e.message)?e.message+' · ':'')+t('请检查网络、密钥、模型和额度。','Check connection, key, model and quota.'))}
 finally{clearTimeout(timer);c.request=null}
}
async function askAI(raw){
 const c=controller,p=c.active;
 if(!c.key||c.request||!p)return;
 const scope=JSON.parse(raw);
 if(scope.id!==p.id||!Number.isSafeInteger(scope.index)||scope.index< -1||scope.index>=p.entries.length||
    !Number.isSafeInteger(scope.revision)||scope.revision<0)throw issue('请重新选择样本。','Select the sample again.');
 const payload=JSON.stringify(publicSummary(p,scope.index));
 const detail=(scope.index===-1?t('全部数据','All data'):t('当前样本','Selected sample'))+'\n'+payload+'\n\n'+c.model+' · '+t('仅发送这些汇总数字。调用可能产生 API 费用。','Only these aggregate numbers will be sent. API usage may incur charges.');
 if(!(await prompt(t('向 OpenAI 发送汇总数据？','Send totals to OpenAI?'),detail,t('发送','Send'))))return;
 if(c.active!==p||c.request)return;
 const req=new AbortController();c.request=req;c.summary=req;
 const timer=setTimeout(()=>req.abort(),55000);
 send('request',true);
 try{
  const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',signal:req.signal,
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.key},
   body:JSON.stringify({model:c.model,store:false,instructions:t('用简体中文简要总结这些测序文件质量汇总数值。区分读段和计数，区分没有数据和零。不要提供实验指导，不推断生物活性。纯文本。','Summarize only these aggregate file QC statistics, distinguishing reads and counts, missing data and zeros. No experimental advice or inference of activity. Plain English.'),input:payload})});
  if(!res.ok)throw Error('HTTP '+res.status);
  const txt=responseText(await res.json());
  if(!txt)throw Error('No summary.');
  if(c.active===p&&!req.signal.aborted)send('ai',{text:txt,id:p.id,index:scope.index,revision:scope.revision});
 }catch(e){if(c.active===p&&req.signal.reason!=='cancel')send('error','OpenAI · '+(/^HTTP \d+$/.test(e.message)?e.message+' · ':'')+t('请检查网络、密钥、模型与额度。','Check your network, key, model and quota.'))}
 finally{clearTimeout(timer);c.summary=null;c.request=null;send('request',false)}
}
async function handle({cmd,text='',format,token,drop,batch}){
 const c=controller;
 if(typeof text!=='string'||typeof cmd!=='string')return;
 if(cmd==='windowState'){
  if(['idle','setup','busy'].includes(text)){c.windowState=text;c.acceptsDrop=drop===true&&!c.task}
  return
 }
 if(cmd==='tourShown'){
  if(c.settings.tourShownV1!==true){c.settings.tourShownV1=true;c.store.setConfig(c.settings)}
  return;
 }
 if(cmd==='cancel'){c.task?.cancel();return}
 if(c.task)return;
 if(cmd==='ready'){
  send('config',{...c.settings,showTour:c.settings.tourShownV1!==true,localAI:false,model:c.model,hasKey:!!c.key,styles:fs.readFileSync(path.join(web,'style.css'),'utf8')});
  const recent=c.store.recent();
  if(c.active){show(c.active);return}
  if(recent.length){
   try{await openProject(recent[0].id);return}catch(e){fail(e)}
  }
  await openProject('demo');return;
 }
 switch(cmd){
  case 'theme':if(['dark','light','system'].includes(text)){c.settings.theme=text;nativeTheme.themeSource=text;c.store.setConfig(c.settings)}break;
  case 'plotStyle':if(text.length<16384){c.settings.plotStyle=text;c.store.setConfig(c.settings)}break;
  case 'interpret':await interpret(text);break;
  case 'roundSource':{
   try{if(!c.store.recent().some(r=>r.id===text))throw Error();send('roundSource',{token,raw:JSON.stringify(c.store.load(text))})}catch{send('roundSource',{token,raw:''})}
   break;
  }
  case 'aux':{
   const extensions={table:['csv','tsv','xlsx','txt'],chemical:['cdx','cdxml','mol','sdf','smi','txt','jpg','jpeg','png','webp'],project:['json'],selection:['csv','tsv','txt','xlsx']}[text];
   if(!Array.isArray(extensions))break;
   const choice=await dialog.showOpenDialog(win(),{properties:['openFile'],filters:[{name:'GELAnalysis',extensions}]});
   if(choice.canceled||!choice.filePaths.length)break;
   const file=choice.filePaths[0],size=fs.statSync(file).size,cap=text==='project'?128:24;
   if(!size||size>cap*1024**2)throw issue('文件为空或超过 '+cap+' MiB。','File empty or over '+cap+' MiB.');
   send('aux',{kind:text,name:path.basename(file),data:(await fs.promises.readFile(file)).toString('base64')});break;
  }
  case 'lang':if(!['zh','en'].includes(text))return;c.settings.lang=text;c.store.setConfig(c.settings);buildMenu();break;
  case 'quick':c.settings.quick=text==='true';c.store.setConfig(c.settings);break;
  case 'pick':await pick(text);break;
  case 'removeFile':if(/^\d+$/.test(text)&&+text<c.pending.length){rememberFiles(c);c.pending.splice(+text,1);listFiles()}break;
  case 'clearSelection':rememberFiles(c);c.pending=[];listFiles();break;
  case 'restoreFiles':if(c.fileHistory.length){
   const files=c.fileHistory.at(-1);
   if(!files.every(p=>fs.existsSync(p)))throw issue('原文件已移动或删除。','A file has moved or been deleted.');
   c.pending=c.fileHistory.pop();listFiles()
  }break;
  case 'clear':c.pending=[];c.fileHistory=[];break;
  case 'fixture':await fixture();break;
  case 'run':case 'preview':await run(c.pending.slice(),JSON.parse(text),cmd==='preview');break;
  case 'refreshProjects':syncHistory();break;
  case 'pin':c.store.togglePin(text);syncHistory();break;
  case 'libraryFolder':fs.mkdirSync(c.store.home,{recursive:true});await openDirectory(c.store.home);break;
  case 'project':await openProject(text);break;
  case 'remove':{
   const rec=c.store.recent().find(r=>r.id===text);
   if(rec&&await prompt(t('将「'+rec.name+'」移到回收站？','Move “'+rec.name+'” to the Recycle Bin?'),
     t('原始文件和导出副本会保留。可在回收站中还原项目。','Source files and exports will stay in place. You can restore this project from the Recycle Bin.'),
     t('移到回收站','Move to Recycle Bin'))){
    await c.store.trash(text,item=>shell.trashItem(item));syncHistory();if(c.active?.id===text)await openProject('demo');
   }
   break;
  }
  case 'rename':{
   const {id,name}=JSON.parse(text);
   if(typeof name!=='string'||!name.trim())break;
   const p=c.store.load(id);
   p.name=Array.from(name.trim()).slice(0,100).join('');
   c.store.save(p);
   if(c.active?.id===id)c.active.name=p.name;
   send('renamed',{id,name:p.name});syncHistory();break;
  }
  case 'save':await save(format,text,batch===true);break;
  case 'print':await save('pdf','',batch===true);break;
  case 'manualPDF':{
   const manual=path.join(path.dirname(samples),'Manual','GELAnalysis-Manual-'+(c.settings.lang==='en'?'en':'zh-CN')+'.pdf');
   const err=await shell.openPath(manual);
   if(err)throw issue('无法打开 PDF 手册。','Could not open the PDF manual.');
   break;
  }
  case 'examples':await openDirectory(samples);break;
  case 'output':if(c.active?.output&&/^(?:GELAnalysis|GELSeq)-/.test(path.basename(c.active.output)))await openDirectory(c.active.output);break;
  case 'key':{
   const input=JSON.parse(text);
   if(input.clear){c.request?.abort();c.key=''}
   else{
    if(input.key&&/^[\x21-\x7E]{1,500}$/.test(input.key))c.key=input.key;
    if(/^[a-zA-Z0-9:./_-]{1,100}$/.test(input.model))c.model=input.model;
   }
   send('api',{model:c.model,hasKey:!!c.key});break;
  }
  case 'ai':await askAI(text);break;
  case 'cancelSummary':c.summary?.abort('cancel');break;
  case 'reference':if(text.length<110&&/^10\.\d{4,9}\/[0-9a-zA-Z._\/-]+$/.test(text))await shell.openExternal('https://doi.org/'+text);break;
  case 'search':if(text.trim())await shell.openExternal('https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(text.slice(0,250)));break;
 }
}
function buildMenu(){
 const command=(label,accelerator,id)=>({label,accelerator,click:()=>send('command',id)});
 const menu=Menu.buildFromTemplate([
  {label:t('文件','File'),submenu:[
   command(t('新建分析','New analysis'),'Ctrl+N','new'),command(t('导入文件…','Open files…'),'Ctrl+O','open'),
   command(t('本地项目…','Local projects…'),'Ctrl+L','history'),command(t('导出…','Export…'),'Ctrl+E','export'),command(t('另存为 PDF…','Save as PDF…'),'Ctrl+P','print'),
   {type:'separator'},command(t('偏好设置','Settings'),'Ctrl+,','settings'),{role:'quit',label:t('退出','Quit')}]},
  {label:t('编辑','Edit'),submenu:['undo','redo','cut','copy','paste','selectAll'].map((role,i)=>({role,label:t(['撤销','重做','剪切','复制','粘贴','全选'][i],['Undo','Redo','Cut','Copy','Paste','Select All'][i])}))},
  {label:t('视图','View'),submenu:[{role:'resetZoom',label:t('实际大小','Actual size')},{role:'zoomIn',label:t('放大','Zoom in')},{role:'zoomOut',label:t('缩小','Zoom out')},{role:'togglefullscreen',label:t('全屏','Full screen')}]},
  {label:t('帮助','Help'),submenu:[command(t('新手引导','Guided tour'),undefined,'onboarding'),command(t('当前页帮助','Page help'),'F1','contextHelp'),command(t('操作手册','Manual'),undefined,'manual'),command(t('载入示例','Load demo'),undefined,'demo'),
    {type:'separator'},{label:t('关于 GELAnalysis','About GELAnalysis'),click:()=>app.showAboutPanel()}]}
 ]);
 Menu.setApplicationMenu(menu);
}
async function start(){
 app.setAboutPanelOptions({applicationName:productName,applicationVersion:'Beta 1.0',copyright,iconPath:path.join(web,'brand.png')});
 const c=controller;
 c.store=createStorage(app.getPath('userData'));c.settings=c.store.config();nativeTheme.themeSource=c.settings.theme||"light";
 const types={'.css':'text/css','.js':'text/javascript','.png':'image/png','.html':'text/html'};
 const assets=new Set(fs.readdirSync(web).filter(x=>types[path.extname(x)]));
 if(fs.existsSync(path.join(web,'guide-images')))for(const name of fs.readdirSync(path.join(web,'guide-images')))if(name.endsWith('.png'))assets.add('guide-images/'+name);
 protocol.handle('gelanalysis',req=>{
  const target=new URL(req.url),name=target.pathname.slice(1);
  if(target.hostname!=='app'||!assets.has(name)||req.method!=='GET')return new Response(null,{status:404});
  return new Response(fs.readFileSync(path.join(web,name)),{headers:{'Content-Type':types[path.extname(name)],'X-Content-Type-Options':'nosniff'}});
 });
 session.defaultSession.setPermissionRequestHandler((_,__,cb)=>cb(false));
 session.defaultSession.setPermissionCheckHandler(()=>false);
 const w=new BrowserWindow({
  width:1320,height:900,minWidth:930,minHeight:640,backgroundColor:'#F5F7FB',show:false,title:'GELAnalysis · Beta 1.0',
  icon:path.join(__dirname,'GELAnalysis.ico'),titleBarStyle:'default',
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true,devTools:false,spellcheck:false,webviewTag:false}
 });
 c.win=w;buildMenu();
 w.on('page-title-updated',event=>event.preventDefault());
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 w.webContents.on('will-navigate',event=>event.preventDefault());
 w.webContents.on('will-attach-webview',event=>event.preventDefault());
 const trusted=ev=>ev.sender===w.webContents&&ev.senderFrame===w.webContents.mainFrame&&ev.senderFrame?.url===origin;
 ipcMain.on('gelanalysis:cmd',(event,data)=>{if(trusted(event)&&data)call(handle(data))});
 ipcMain.on('gelanalysis:drop',(event,data)=>{if(trusted(event)&&c.acceptsDrop&&!c.task&&Array.isArray(data))call(add(data))});
 w.on('close',event=>{
  if(!c.closing&&(c.task||c.windowState!=='idle')){
   const running=!!c.task||c.windowState==='busy'
   const answer=dialog.showMessageBoxSync(w,{type:'question',defaultId:0,cancelId:0,noLink:true,
    message:running?t('停止当前任务并退出？','Stop the current task and quit?'):t('放弃本次设置并退出？','Discard this setup and quit?'),
    buttons:[running?t('继续运行','Keep running'):t('继续编辑','Keep editing'),t('退出','Quit')]})
   if(answer!==1){event.preventDefault();return}
  }
  if(c.task){
   event.preventDefault();c.task.cancel();
   if(!c.closing){c.closing=true;const timer=setInterval(()=>{if(!c.task){clearInterval(timer);w.close()}},80)}
  }else{c.request?.abort();c.key=''}
 });
 w.once('ready-to-show',()=>w.show());
 await w.loadURL(origin);
}
app.setName('GELAnalysis');
const profileBase=app.getPath('appData');
const home=profileDirectory(profileBase);
fs.mkdirSync(home,{recursive:true});app.setPath('userData',home);
app.setAppUserModelId('app.gelseq.studio');
protocol.registerSchemesAsPrivileged([{scheme:'gelanalysis',privileges:{standard:true,secure:true}}]);
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',()=>{if(win()){if(win().isMinimized())win().restore();win().focus()}});
 app.on('window-all-closed',()=>app.quit());
 app.whenReady().then(start).catch(e=>{dialog.showErrorBox('GELAnalysis',e.message);app.quit()});
}

