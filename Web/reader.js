/* Anonymous frequency profiles for the local count workspace. */
;(function(root) {
 'use strict';
 const err=(code)=>{throw new Error(code)};
 const integer=x=>Number.isSafeInteger(x)&&x>0;

 const plain=x=>x!==null && typeof x==='object'&&!Array.isArray(x);
 function summarize(h,total,richness){
   let entropy=0,top10=0,left=10,collision=0;
   for(const n of [...h.keys()].sort((a,b)=>b-a)){
     const k=h.get(n);entropy-=k*(n/total)*Math.log2(n/total);
     top10+=n*Math.min(left,k);left-=Math.min(left,k);
     if(total>1)collision+=k*(n/total)*((n-1)/(total-1));
   }
   return {total,richness,distinct:richness/total,top10:top10/total,entropy,collision,top10_count:top10};
 }
 // At depth m, expected number of distinct entries under simple sampling without replacement.
 // Use the shorter product for the probability of missing an entry with count k.
 function expected(h,total,m){
   if(!integer(m)||m>total||m>4096)err('DEPTH');
   let y=0;
   // Fix the summation order across wide, histogram and desktop encodings.
   for(const k of [...h.keys()].sort((a,b)=>b-a)){
     const multiplicity=h.get(k);
     if(total-k<m){y+=multiplicity;continue}
     if(m===1){y+=multiplicity*k/total;continue}
     const length=Math.min(k,m),removed=Math.max(k,m);
     let lp=0;
     for(let j=0;j<length;j++)lp+=Math.log1p(-removed/(total-j));
     y-=multiplicity*Math.expm1(lp);
   }
   return y;
 }
 function fromHistogram(packet){
    if(!plain(packet)||packet.format!=='GELAnalysis.histogram.1'||!Array.isArray(packet.frequencies)||!packet.frequencies.length||packet.complete!==true)err('COUNTS_FILE');
    if(Object.keys(packet).some(k=>!['format','frequencies','input','excluded','total','richness','complete','example'].includes(k)))err('COUNTS_FILE');
    if(packet.example!=null&&typeof packet.example!=='boolean')err('COUNTS_FILE');
    if(!integer(packet.input)||!integer(packet.total)||!integer(packet.richness)||!Number.isSafeInteger(packet.excluded)||packet.excluded<0||packet.input-packet.excluded!==packet.total)err('BALANCE');
    let n=0,size=0;
    const h=new Map();
    for(const z of packet.frequencies){
       if(!Array.isArray(z)||z.length!==2||!z.every(integer))err('COUNT');
       const [f,r]=z;
       if(h.has(f))err('DUPFREQ');
       const inc=f*r;
       if(!integer(inc)||!integer(n+inc))err('COUNT');
       n+=inc;size+=r;
       h.set(f,r);
    }
    if(n!==packet.total||size!==packet.richness)err('TOTAL');
    const report={...summarize(h,n,size),input:packet.input,excluded:packet.excluded,kind:'counts',unit:'counts',demo:packet.example===true,source:'GELAnalysis',version:'1',scope:'all'};
    return {report,h};
 }
 // Numeric positive multiplicities only. Repeated histograms are a cue for review.
 // Weak keys avoid exporting a row fingerprint or retaining discarded profiles.
 const stored=new WeakMap();
 function viewOf(report,h){
    const v={report,expectedAt:m=>expected(h,report.total,m),effectiveEntries:Math.pow(2,report.entropy)};
    stored.set(v,h);
    return v;
 }
 function histogram(v){
    const h=stored.get(v);
    if(!h)err('COUNTS_FILE');
    return Array.from(h).sort((a,b)=>a[0]-b[0]).map(([k,n])=>k+':'+n).join('|')
 }
 function repetitions(views){
    const maps=new Map(),groups=[];
    for(const [i,v] of views.entries()){
        const q=stored.get(v);
        if(!q)err('COUNTS_FILE');
        const key=histogram(v);
        if(!maps.has(key))maps.set(key,[]);
        maps.get(key).push(i);
    }
    const first=views.map(()=>null),size=views.map(()=>1);
    for(const pos of maps.values())if(pos.length>1){
        groups.push(pos);
        for(const i of pos){first[i]=pos[0]+1;size[i]=pos.length;}
    }
    return {groups,first,size,distinct:maps.size};
 }

 function profile(packet){
   const {report,h}=fromHistogram(packet);
   return viewOf(report,h)
 }
 const api={profile,repetitions,histogram}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.GELReader=api
})(globalThis);
