'use strict'
// Exercise the actual export and assistant paths in an isolated renderer with no network.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const assert=require('node:assert/strict')
const sent=[]
const runtime=vm.createContext({structuredClone,setTimeout,clearTimeout,document:{addEventListener(){},querySelector(){return null}},window:{webkit:{messageHandlers:{desktop:{postMessage:m=>sent.push(m)}}}}})
const js=source=>vm.runInContext(source,runtime)
for(const file of ['icons','charts','app','import','studio','series','exports','actions']){
 const code=fs.readFileSync(path.join(__dirname,'../Web',file+'.js'),'utf8')
 vm.runInContext(code,runtime,{filename:file+'.js'})
}
js(`
 palette=[]
 const figStyle={colors:[]}
 closeDialog=()=>{}
 shell=()=>{}
 refreshAssistant=()=>{}
 render=()=>{}
 P={id:'case',name:'Review',demo:false,created:42,entries:['Visible','Private'].map((sample,i)=>({
  kind:'FASTQ',file:sample+'.fq',sample,reads:i+2,bases:20,q20:10,q30:6,composition:[4,4,4,4,4],lengths:[],cycle:[],depth:[],phred:[],tally:'raw counts',warning:i?'Private warning':'',barcode:i?'TAGB':'TAGA'
 })),output:'/Private/path',metadata:['Private data'],notices:['Private warning'],plan:{mode:'all',regionRead:1,barcodes:'Visible,TAGA\\nPrivate,TAGB'},
 flows:[{file:'Private.fq',records:20,unknown:1,missing:0,ambiguous:0}]}
 const stubRound={kind:'nucleotide',label:'R',top:10,preset:'balanced',weight:'reads',cluster:'exact'}
 function showRound(){
  page='round';studio.key=projectKey()
  studio.result={name:P.name,tech:'Example',spec:stubRound,rows:[],clusters:[],decodedReads:1,input:1,total:1,excluded:{}}
 }
 function grids(){
  return JSON.stringify(dataTables(resultContext(),false).map(g=>[g.key,Array.from({length:g.length},(_,idx)=>g.row(idx))]))
 }
`)
async function capture(){
 await js("resultExport('json')")
 const packet=sent.at(-1)
 assert.equal(packet.format,'json')
 return JSON.parse(packet.text)
}
async function check(){
 const whole=await capture()
 assert.equal(whole.entries.length,2);assert.equal(whole.flows.length,1)
 assert(!JSON.stringify(whole).includes('raw counts'));assert(!('output' in whole))
 js("focus=0")
 const scoped=await capture()
 assert.equal(scoped.entries.length,1);assert.equal(scoped.entries[0].sample,'Visible')
 for(const obj of [scoped,js("grids()"),js("flowCard(true)+warnings()")]){
  assert(!/Private|TAGB|raw counts/.test(JSON.stringify(obj)),'Scoped report includes unrelated sample information')
 }
 js("respond('issues','issues')")
 assert(!js('answer').includes('Private'))
 js('showRound()')
 const round=await capture()
 assert(round.gelseqRound)
 for(const obj of [round,js("grids()"),js("auditResult(studio.result)")]){
  assert(!/Private|TAGB|raw counts|Input records|输入记录/.test(JSON.stringify(obj)),'Scoped round exposed project records')
 }
 js('focus=-1;showRound()')
 assert(js('grids()').includes('Private.fq'))
 assert.equal((await capture()).flows.length,1)
 assert(js("P.plan.barcodes.includes('Private') && P.entries.length===2"))
 js("page='report';focus=0;answer='old';aiText='old';chatRequest='old';command('focus','1')")
 assert(js("!answer&&!aiText&&!chatRequest"))
 js("analyzingAI=true;changeFocus(0)")
 assert.equal(sent.at(-1).cmd,'cancelSummary')
 js("analyzingAI=false;for(const patch of [{revision:scopeRevision-1},{id:'wrong'},{index:1}])receive('ai',{id:P.id,index:focus,revision:scopeRevision,text:'stale',...patch})")
 assert(!js("aiText"))
 js("receive('ai',{id:P.id,index:focus,revision:scopeRevision,text:'fresh'})")
 assert.equal(js('aiText'),'fresh')
 const initial=js("getSource('id-1')")
 const old=sent.at(-1).token
 js("studio.seriesSource.cancel()")
 await assert.rejects(initial,{name:'AbortError'})
 const retry=js("getSource('id-1')")
 const next=sent.at(-1).token
 assert.notEqual(old,next)
 for(const [token,id] of [[old,'id-1'],[next,'id-1']]){
  js(`receive('roundSource',{token:${JSON.stringify(token)},raw:JSON.stringify({id:'${id}',name:'${token}',entries:[{tally:true}],plan:{analysis:{}}})})`)
 }
 assert.equal((await retry).name,next)
 console.log('PASS cancellation, stale summary replies and out-of-order native project reads')
 console.log('PASS QC and round JSON, report tables, warnings, flow totals, selected scope and stale answer reset')
}
check().catch(e=>{console.error(e);process.exitCode=1})

