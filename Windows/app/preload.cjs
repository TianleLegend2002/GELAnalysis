'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
const allowed=new Set(['tourShown','windowState','refreshProjects','pin','libraryFolder','cancelSummary','manualPDF','reference','aux','roundSource','theme','plotStyle','interpret','ready','pick','clear','clearSelection','restoreFiles','removeFile','project','remove','rename','lang','quick','run','preview','fixture','cancel','save','print','examples','output','key','ai','search','route']);
let loaded=false;
contextBridge.exposeInMainWorld('desktop',{
 arch:process.arch==='arm64'?'ARM64':'x64',
 send(data){
  if(data&&allowed.has(data.cmd))ipcRenderer.send('gelanalysis:cmd',data);
 },
 listen(fn){
  if(loaded||typeof fn!=='function')return;
  loaded=true;
  ipcRenderer.on('gelanalysis:message',(_event,kind,value)=>fn(kind,value));
 }
});
let dragDepth=0;
function dragging(e){return Array.from(e.dataTransfer?.types||[]).includes('Files')}
function allowDrop(){
 return !document.querySelector('#guidedTour[open]')&&(!document.getElementById('countSpace')||!!document.getElementById('creation'))&&!document.querySelector('#overlay > *,#progress > *,#compute > *')&&(!document.querySelector('#modal > *')||!!document.getElementById('creation'))
}
function signal(value){const x=document.querySelector('#drop');if(x)x.textContent=value?(document.documentElement.lang==='en'?'Drop to import':'松开以导入文件'):''}
window.addEventListener('dragenter',e=>{if(dragging(e)){e.preventDefault();dragDepth++;signal(allowDrop())}});
window.addEventListener('dragover',e=>{if(dragging(e)){e.preventDefault();e.dataTransfer.dropEffect=allowDrop()?'copy':'none'}});
window.addEventListener('dragleave',e=>{if(dragging(e)){dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)signal(false)}});
window.addEventListener('drop',e=>{
 e.preventDefault();signal(false);dragDepth=0;
 if(!allowDrop()||!e.isTrusted||!e.dataTransfer?.files?.length)return;
 const paths=Array.from(e.dataTransfer.files,f=>webUtils.getPathForFile(f)).filter(Boolean);
 if(paths.length)ipcRenderer.send('gelanalysis:drop',paths);
});

