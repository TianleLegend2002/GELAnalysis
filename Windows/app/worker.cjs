'use strict';
const {parentPort,workerData}=require('node:worker_threads');
const {analyze}=require('./analysis.cjs');
const {loadTemplate}=require('./template.cjs');
const {barcodeList}=require('./tables.cjs');
async function main(){
 const {kind,item,cancellation}=workerData;
 if(kind==='template')return loadTemplate(item);
 if(kind==='barcodes')return await barcodeList(item);
 const flag=new Int32Array(cancellation);
 return await analyze(item,data=>parentPort.postMessage({progress:data}),()=>!!Atomics.load(flag,0));
}
main().then(value=>parentPort.postMessage({value:JSON.stringify(value)}),err=>parentPort.postMessage({error:err.message,canceled:err.name==='AbortError'}));

