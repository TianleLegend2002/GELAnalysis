'use strict';
// Usage: node tools/package.cjs <clean extracted Windows runtime> <x64|arm64>
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const asar=require('@electron/asar'),RE=require('resedit');
const {flipFuses,getCurrentFuseWire,FuseVersion,FuseV1Options:F,FuseState:S}=require('@electron/fuses');
const {stage,win,root}=require('./stage.cjs');
const {copyright}=require('../app/package.json');
const hash=blob=>crypto.createHash('sha256').update(blob).digest('hex');
const names={x64:0x8664,arm64:0xaa64};
const fuseProfile={
 [F.RunAsNode]:false,[F.EnableNodeOptionsEnvironmentVariable]:false,[F.EnableNodeCliInspectArguments]:false,
 [F.OnlyLoadAppFromAsar]:true,[F.EnableEmbeddedAsarIntegrityValidation]:true,[F.GrantFileProtocolExtraPrivileges]:false
};
const locale={lang:1033,codepage:1200};
function integrity(archive){
 const {headerString}=asar.getRawHeader(archive);
 return [{file:'resources\\app.asar',alg:'sha256',value:hash(headerString)}];
}
function decorate(pristine,dest,archive,arch){
 const exe=RE.NtExecutable.from(fs.readFileSync(pristine));
 assert.equal(exe.newHeader.fileHeader.machine,names[arch]);
 const res=RE.NtExecutableResource.from(exe);
 const groups=RE.Resource.IconGroupEntry.fromEntries(res.entries);
 assert.equal(groups.length,1);
 const ico=RE.Data.IconFile.from(fs.readFileSync(path.join(win,'app','GELAnalysis.ico')));
 const icons=ico.icons.map(icon=>icon.data);
 RE.Resource.IconGroupEntry.replaceIconsForResource(res.entries,groups[0].id,groups[0].lang,icons);
 const info=RE.Resource.VersionInfo.fromEntries(res.entries)[0];
 info.setFileVersion(1,0,0,0,locale.lang);info.setProductVersion(1,0,0,0,locale.lang);
 info.removeStringValue(locale,'SquirrelAwareVersion');
 info.setStringValues(locale,{
  CompanyName:'GELAnalysis',FileDescription:'GELAnalysis Beta 1.0',InternalName:'GELAnalysis.exe',
  LegalCopyright:copyright,
  OriginalFilename:'GELAnalysis.exe',ProductName:'GELAnalysis',ProductVersion:'1.0.0-beta.1'
 });
 info.outputToResourceEntries(res.entries);
 res.entries.push({type:'INTEGRITY',id:'ELECTRONASAR',...locale,
  bin:new TextEncoder().encode(JSON.stringify(integrity(archive))).buffer});
 res.outputResource(exe);
 fs.writeFileSync(dest,Buffer.from(exe.generate()),{flag:'wx',mode:0o755});
}
async function verify(target,arch){
 const binary=path.join(target,'GELAnalysis.exe'),archive=path.join(target,'resources/app.asar');
 const wire=await getCurrentFuseWire(binary);
 for(const [key,val] of Object.entries(fuseProfile))assert.equal(wire[key],val?S.ENABLE:S.DISABLE);
 const exe=RE.NtExecutable.from(fs.readFileSync(binary));
 assert.equal(exe.newHeader.fileHeader.machine,names[arch]);
 const res=RE.NtExecutableResource.from(exe),entries=res.entries;
 const icons=RE.Resource.IconGroupEntry.fromEntries(entries)[0].getIconItemsFromEntries(entries);
 assert.deepEqual(icons.map(i=>i.width||256),[16,20,24,32,40,48,64,128,256]);
 const props=RE.Resource.VersionInfo.fromEntries(entries)[0].getStringValues(locale);
 assert.equal(props.LegalCopyright,'© 2026 GELAnalysis');
 assert.equal(props.LegalCopyright,JSON.parse(asar.extractFile(archive,'package.json')).copyright);
 assert.equal(props.ProductName,'GELAnalysis');assert.equal(props.OriginalFilename,'GELAnalysis.exe');
 const data=entries.find(r=>r.type==='INTEGRITY'&&r.id==='ELECTRONASAR');
 assert.deepEqual(JSON.parse(Buffer.from(data.bin)),integrity(archive));
 const manifest=entries.find(r=>r.type===24);
 assert(Buffer.from(manifest.bin).toString().includes('asInvoker'));
 assert.equal(JSON.parse(asar.extractFile(archive,'package.json')).main,'main.cjs');
 const read=file=>asar.extractFile(archive,file).toString();
 assert(!read('main.cjs').includes('GELSEQ_QA'));
 assert(read('Web/actions.js').includes('window.desktop.listen(receive)'));
 assert(!/macOS Universal|Apple silicon|on this Mac|⌘/.test(read('Web/actions.js')+read('Web/manual.js')+read('Web/app.js')));
 assert(read('Web/index.html').includes('src="tour.js"')&&read('Web/index.html').includes('href="tour.css"'));
 assert(read('Web/app.js').includes("const appCopyright='"+props.LegalCopyright+"'"));
 assert(read('Web/style.css').includes('.sidefoot .app-copyright'));
 assert(read('main.cjs').includes('app.setAboutPanelOptions')&&read('main.cjs').includes('app.showAboutPanel()'));
 assert(read('Web/tour.js').includes('GuidedTour')&&read('Web/tour.css').includes('#guidedTour'));
 assert(read('main.cjs').includes('tourShownV1')&&read('preload.cjs').includes("'tourShown'"));
 const files=asar.listPackage(archive);
 for(const rel of files){
  const name=rel.slice(1),meta=asar.statFile(archive,name);
  if(meta.files)continue;
  assert.equal(meta.integrity.hash,hash(asar.extractFile(archive,name)),name);
 }
 console.log('PASS',arch,'GELAnalysis.exe, version, icon sizes, manifest, fuses and embedded ASAR SHA-256',integrity(archive)[0].value);
}
async function main(){
 const [dir,arch,mode]=process.argv.slice(2),target=path.resolve(dir);
 if(!Object.hasOwn(names,arch))throw Error('Expected x64 or arm64.');
 if(mode==='verify')return verify(target,arch);
 const inDir=name=>path.join(target,name);
 assert.equal(fs.readFileSync(inDir('version'),'utf8').trim(),'45.8.1');
 const source=stage(path.join(path.dirname(target),'source-'+arch));
 const archive=inDir('resources/app.asar');
 await asar.createPackage(source,archive);
 fs.cpSync(path.join(root,'Examples'),inDir('resources/Examples'),{recursive:true,filter:p=>!path.basename(p).startsWith('.')});
 fs.mkdirSync(inDir('resources/Manual'),{recursive:true});
 for(const locale of ['zh-CN','en']){
  const name='GELAnalysis-Manual-'+locale+'.pdf'
  fs.copyFileSync(path.join(root,'output/pdf',name),inDir('resources/Manual/'+name));
 }
 fs.unlinkSync(inDir('resources/default_app.asar'));
 fs.renameSync(inDir('electron_wer.dll'),inDir('GELAnalysis_wer.dll'));
 const bin=inDir('GELAnalysis.exe');
 decorate(inDir('electron.exe'),bin,archive,arch);
 fs.unlinkSync(inDir('electron.exe'));
 assert.equal(await flipFuses(bin,{version:FuseVersion.V1,...fuseProfile}),1);
 const text=fs.readFileSync(path.join(win,'START-HERE.txt'),'utf8').replace('@ARCH@',arch==='x64'?'x64':'ARM64');
 fs.writeFileSync(inDir('START-HERE.txt'),'\ufeff'+text.replace(/\r?\n/g,'\r\n'));
 const legal=['saxes','xmlchars'].map(n=>n+'\n\n'+fs.readFileSync(path.join(source,'node_modules',n,'LICENSE'),'utf8'));
 for(const lib of ['fflate','openchemlib','indigo-ketcher']){
  legal.push(lib+'\n\n'+fs.readFileSync(path.join(source,'Web','third-party',lib+'.txt'),'utf8'))
 }
 fs.writeFileSync(inDir('THIRD-PARTY.txt'),legal.join('\n\n'));
 await verify(target,arch);
}
main().catch(e=>{console.error(e);process.exitCode=1});
