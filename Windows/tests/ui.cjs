'use strict';
// Stages a private, instrumented test copy. No QA code is present in the distribution.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),os=require('node:os');
const asar=require('@electron/asar');
const {stage,root}=require('../tools/stage.cjs');
async function main(){
 const electron=path.resolve(process.argv[2]),base=path.resolve(process.argv[3]||os.tmpdir());
 const folder=fs.mkdtempSync(path.join(base,'GELAnalysis-QA-')),src=stage(path.join(folder,'src'));
 const app=path.join(folder,'QA.asar'),data=path.join(folder,'profile');
 console.log('QA files',folder);
 fs.mkdirSync(data);
 fs.cpSync(path.join(root,'Examples'),path.join(folder,'Examples'),{recursive:true});
 fs.cpSync(path.join(root,'output/pdf'),path.join(folder,'Manual'),{recursive:true});
 const file=path.join(src,'main.cjs');
 let main=fs.readFileSync(file,'utf8')
  .replace("path.join(process.resourcesPath,'Examples')","path.join(process.env.GELSEQ_QA,'Examples')")
  .replace("const profileBase=app.getPath('appData');","const profileBase=process.env.GELSEQ_QA;")
  .replace("const home=profileDirectory(profileBase);","const home=path.join(profileBase,'profile');")
  .replace("app.setName('GELAnalysis');","app.setName('GELAnalysisTest');app.dock?.hide();")
  .replace("w.once('ready-to-show',()=>w.show());",`
   w.webContents.setBackgroundThrottling(false);
   w.webContents.on('console-message',e=>console.log('Renderer',e.message,e.lineNumber));
   w.webContents.on('preload-error',(_e,f,err)=>console.error('Preload',f,err));
   w.webContents.on('render-process-gone',(_e,d)=>console.error('Gone',d));
   setTimeout(()=>{console.error('QA timed out');app.exit(3)},120000);
   const errors=[];
   const baseSend=w.webContents.send.bind(w.webContents);
   w.webContents.send=(type,key,v)=>{if(key==='error'){console.error('Main error:',v);errors.push(v)}baseSend(type,key,v)};
   `)
  .replace("await w.loadURL(origin);","await w.loadURL(origin);await require('./check-ui.cjs')({w,app,c,send,handle,dialog,add,errors});app.exit(0);")
  .replace("dialog.showErrorBox('GELAnalysis',e.message);app.quit()","console.error(e);app.exit(1)");
 fs.writeFileSync(file,main);
 const studio=['studio','real'].includes(process.argv[4]);
 fs.copyFileSync(path.join(__dirname,studio?'check-studio.cjs':'check-ui.cjs'),path.join(src,'check-ui.cjs'));
 if(studio)fs.copyFileSync(path.join(__dirname,'guide-marks.cjs'),path.join(src,'guide-marks.cjs'));
 await asar.createPackage(src,app);
 const env={...process.env,GELSEQ_QA:folder,GELSEQ_QA_MODE:process.argv[4]||''};delete env.NODE_PATH;delete env.ELECTRON_RUN_AS_NODE;
 const run=cp.spawnSync(electron,[app,'--user-data-dir='+data],{stdio:'inherit',env,timeout:126000});
 if(run.error)throw run.error;
 if(run.status!==0)throw Error('Electron UI QA exited with '+run.status);
 if(!studio)cp.execFileSync('python3',[path.join(root,'Tests','verify_exports.py'),folder],{stdio:'inherit'});
}
main().catch(err=>{console.error(err);process.exitCode=1});
