'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const win=path.resolve(__dirname,'..'),root=path.dirname(win);
function adapt(name,text){
 function change(from,to){
  if(typeof from==='string'?!text.includes(from):!from.test(text))throw Error('Missing Windows integration anchor in '+name+': '+from);
  text=text.replace(from,()=>to);
 }
 if(name==='index.html'){
  change('<script src="actions.js">','<script src="windows.js"></script><script src="actions.js">');
 }else if(name==='manual.js'){
  change("const win=!!window.desktop,mod=win?'Ctrl+':'⌘'","const win=true,mod='Ctrl+'");
  change('⌘L（Windows 用 Ctrl+L）','Ctrl+L');
  change('⌘L on Mac or Ctrl+L on Windows','Ctrl+L');
 }else if(name==='app.js'){
  change('window.webkit.messageHandlers.desktop.postMessage','window.desktop.send');
  change('⌘N','Ctrl+N');
 }else if(name==='actions.js'){
  change("window.receive=receive\nbridge('ready')","window.receive=receive\nwindow.desktop.listen(receive)\nbridge('ready')");
  change("case 'examples':case 'output':case 'key':","case 'key':keyDialog();break\n  case 'saveKey':case 'clearKey':editKey(go==='clearKey');break\n  case 'examples':case 'output':");
  change('Analyzing on this Mac','Analyzing locally');
 }else if(name==='import.js'){
  change('<div id="pending"></div>',`<div class="chooseFolder"><div id="pending"></div>\${btn('pick','folder',t('选择文件夹…','Choose folder…'),'textbtn','folder')}</div>`);
 }else if(name==='charts.js'){
  change('-apple-system,BlinkMacSystemFont,sans-serif','Segoe UI,Microsoft YaHei UI,Arial,sans-serif');
 }else if(name==='style.css'){
  text+='\n'+fs.readFileSync(path.join(win,'ui/windows.css'),'utf8');
 }
 return text;
}
function stage(target){
 fs.mkdirSync(target,{recursive:true});
 if(fs.readdirSync(target).length)throw Error('Select an empty application staging folder.');
 fs.cpSync(path.join(win,'app'),target,{recursive:true,filter:file=>!path.basename(file).startsWith('.')});
 for(const name of ['saxes','xmlchars']){
  const dir=path.dirname(require.resolve(name+'/package.json'));
  fs.cpSync(dir,path.join(target,'node_modules',name),{recursive:true,
    filter:file=>fs.statSync(file).isDirectory()||/\.(js|json)$|LICENSE$/.test(file)});
 }
 fs.copyFileSync(path.join(win,'Saxes-LICENSE.txt'),path.join(target,'node_modules/saxes/LICENSE'));
 const web=path.join(target,'Web');fs.mkdirSync(web);
 for(const name of fs.readdirSync(path.join(root,'Web'))){
  const from=path.join(root,'Web',name),out=path.join(web,name);
  if(name==='third-party'||name==='guide-images'){fs.cpSync(from,out,{recursive:true,filter:x=>!path.basename(x).startsWith('.')});continue}
  if(/\.(png|woff2)$/.test(name)){fs.copyFileSync(from,out);continue}
  if(!/\.(html|js|css)$/.test(name))continue;
  const value=adapt(name,fs.readFileSync(from,'utf8'));
  if(name.endsWith('.js'))new vm.Script(value,{filename:name});
  fs.writeFileSync(out,value);
 }
 fs.copyFileSync(path.join(win,'ui/windows.js'),path.join(web,'windows.js'));
 return target;
}
if(require.main===module)stage(path.resolve(process.argv[2]));
module.exports={stage,win,root};
