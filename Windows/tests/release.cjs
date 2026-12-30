'use strict';
// Exercise the untouched ASAR from each release on the available host Electron.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const release=process.argv[3]?path.resolve(process.argv[3]):path.join(root,'Release');
const runtime=path.resolve(process.argv[2]);
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'GELAnalysis release-'));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
try{
 const sums=fs.readFileSync(path.join(release,'SHA256SUMS-Windows.txt'),'utf8');
 for(const [index,arch] of ['x64','arm64'].entries()){
  const name='GELAnalysis-1.0-Beta-Windows-'+arch+'.zip',zip=path.join(release,name);
  assert(sums.includes(hash(fs.readFileSync(zip))+'  '+name));
  cp.execFileSync('python3',['-c',
   'import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1]) as f:\n for e in f.namelist():\n  if "/resources/" in e: f.extract(e,sys.argv[2])',
   zip,temp]);
  const folder=path.join(temp,'GELAnalysis-'+arch,'resources');
  const env={...process.env,GELSEQ_RESOURCES:folder,GELSEQ_TEST_HOME:temp,GELSEQ_TEST_ARCH:arch,GELSEQ_TEST_RUN:String(index)};
  delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_PATH;
  const run=cp.spawnSync(runtime,[path.join(__dirname,'probe.cjs'),'--user-data-dir='+path.join(temp,'device')],{env,timeout:38000,stdio:'inherit'});
  if(run.error)throw run.error;
  assert.equal(run.status,0);
 }
}finally{fs.rmSync(temp,{recursive:true,force:true})}
