// Time the default grouping with abstract IDs. Every group has an independent checksum.
'use strict';
const assert=require('node:assert/strict');
const round=require('../Web/round-engine.js')();
const requested=process.argv[2]||'100000';
const n=Number(requested);
assert(Number.isInteger(n)&&n>=20&&n<=1000000&&n%10===0);
const labels='ABCDEFGHIJ';
const rows=Array.from({length:n},(_,i)=>{
 const name=Math.floor(i/10).toString(36).padStart(6,'0');
 // Doubling each symbol keeps different groups at least two substitutions apart.
 return {id:name.split('').map(x=>x+x).join('')+labels[i%10],count:n-i,rank:i+1};
});
let progress=0;
const start=performance.now();
const clusters=round.cluster(rows,{cluster:'hamming',distance:1},x=>{assert(x>=progress&&x<=1);progress=x});
const seconds=(performance.now()-start)/1000;
assert.equal(clusters.length,n/10);
for(let j=0;j<clusters.length;j++){
 const group=clusters[j];
 assert.equal(group.size,10);
 assert.equal(group.count,10*(n-j*10)-45);
 assert.equal(group.members[0],j*10);
 assert.equal(group.members[9],j*10+9);
}
const used=process.resourceUsage().maxRSS/1024;
console.log('PASS',n,'distinct abstract IDs,',clusters.length,'expected groups,',seconds.toFixed(2),'seconds, peak',Math.round(used),'MiB');
