'use strict'
// Run from the unpacked source. The optional first argument selects the built
// app's local Web directory. All additional fixtures have anonymous counts only.
const A=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const root=path.resolve(__dirname,'..')
const web=path.resolve(process.argv[2]||path.join(root,'Web'))
const m=require(path.join(web,'multisample.js'))
const fixture=name=>fs.readFileSync(path.join(root,'Examples','Count-tables','D_44_'+name+'.csv'),'utf8')
const metadata='sample,library,target,series,round,stage,span,total,sha256\nA01,B1,T1,A1,1,S1,,10,\nA02,B1,T1,A1,2,S1,,12,\n'
const one='row,A01,A02\ntotal,10,12\n1,6,5\n2,4,7\n'
async function main(){
 const ref=await m.summarize(fixture('table'),fixture('ledger'))
 A.equal(ref.entries.length,44);A.equal(ref.depth,4096);A.equal(ref.series.length,11);A(ref.checked)
 A.equal(ref.entries.reduce((a,b)=>a+b.total,0),1959967)
 A.equal(m.ledger(ref).trim(),fixture('ledger').trim())
 const left='row,A01\ntotal,10\n1,6\n2,4\n'
 const right='row,A02\ntotal,12\n1,5\n2,7\n'
 const flat=await m.summarize(one,metadata),reported=m.summary(flat)
 A.equal(m.summary(await m.summarizeMany([right,left],metadata)),reported)
 A.equal(m.summary(await m.summarize(one.replaceAll(',','\t'),metadata)),reported)
 A((await m.summarize(one,m.ledger(flat))).checked)
 const tx=await m.summarize('A01,A02\n1,2\n0,1')
 A.equal(tx.entries[0].collision,null);A.equal(tx.depth,1)
 A.equal(tx.entries[1].singleton,1);A(Math.abs(tx.entries[1].rare-1)<1e-12)
 A.equal(tx.mapped,false)
 const same=await m.summarize('A01,A02\n1,3\n3,1')
 A.equal(same.duplicateGroups,1);A.equal(same.entries.length,2)
 let invalid=0
 const err=async (sources,meta,re)=>{await A.rejects(m.summarizeMany(sources,meta),re);invalid++}
 await err([left,left],'',/PCROSS/)
 await err([left,right.replace('total,12\n','')],'',/PKIND/)
 await err([one],metadata.replace(',,10,',',,11,'),/PTOTAL/)
 await err([left],metadata,/PCOLS/)
 await err([one],m.ledger(flat).replace(',A1,2,',',A1,3,'),/PDIGEST/)
 await err([one],metadata.replace(',A1,2,',',A1,1,'),/PCELL/)
 await err([one.replace('6,5','4,4')],metadata,/MATBAL/)
 await err(['A01,A02\n1,0'],'',/MATZERO/)
 await err(['A01\n-2'],'',/MATINT/)
 await err(['A01,A01\n3,4'],'',/MATRIX/)
 await err(['row,A01\n1,1\n1,2'],'',/MATORDER/)
 await err([one],'header\nx,y,z',/PHEADER/)
 await err([one],metadata.replace(',,10,',',7,10,'),/PSPAN/)
 await err(Array(9).fill(one),'',/PBATCH/)
 await err(['X1\n1','frequency,X2\n1,1'],'',/PKIND/)
 await A.rejects(m.summarizeMany([one],metadata,()=>false),/STALE/)
 const block=Array.from({length:8},(_,k)=>Array.from({length:64},(_,i)=>'P'+(i+k*64)).join(',')+'\n'+Array(64).fill(1).join(',')+'\n')
 const large=await m.summarizeMany(block)
 A.equal(large.entries.length,512)
 A.equal(m.summary(large).trim().split('\n').length,513)
 A.equal(Object.keys(m).sort().join(','),'ledger,registry,summarize,summarizeMany,summary')
 for(const f of fs.readdirSync(web))if(/\.(js|html)$/.test(f))A(!/GELForecast|早轮预测|GELRounds\.html/i.test(fs.readFileSync(path.join(web,f),'utf8')),f)
 console.log('PASS 44 samples, cross-file ordering, optional ledgers, digest reimport, 512 columns, cancellation, '+invalid+' invalid batches and analysis-only UI')
}
main().catch(e=>{console.error(e);process.exitCode=1})

