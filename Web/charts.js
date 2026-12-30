'use strict';
let ink,aqua,violet,apricot,palette
function chartPalette(){
 palette=figStyle.colors.slice()
 ;[ink,aqua,violet,apricot]=palette
 let style=document.getElementById('contrastInk')
 if(!style){style=document.createElement('style');style.id='contrastInk';document.head.appendChild(style)}
 // Dark backgrounds require lighter data marks. Keep original SVG attributes for exports.
 const root='html[data-mode="dark"]'
 const rules=palette.map(c=>{
  const channel=c.slice(1).match(/../g).map(x=>parseInt(x,16))
  const luma=a=>a.reduce((v,x,i)=>v+[.2126,.7152,.0722][i]*(x<=10?x/3294.6:((x/255+.055)/1.055)**2.4),0)
  const bg=luma([29,33,37])
  let ink=channel
  for(let q=1;q<=20&&(luma(ink)+.05)/(bg+.05)<4.5;q++)ink=channel.map(x=>Math.round(x+(255-x)*q/20))
  const color='rgb('+ink.join(',')+')'
  return `${root} .chartsvg [stroke="${c}" i],${root} svg.publication :is(line[stroke-width="2.1"],line[stroke-width="3"],path[stroke-width="2.8"])[stroke="${c}" i]{stroke:${color}}
  ${root} .chartsvg [fill="${c}" i]:not(text),${root} svg.publication :is(circle,rect,text[font-size="1"])[fill="${c}" i]{fill:${color}}
  ${root} :is(.legend i,.dot,.thinBar i)[style*="${c}" i]{background-color:${color}!important}`
 })
 style.textContent='@media screen{'+rules.join('')+'}'
}
const sum=(arr,fn=x=>x)=>arr.reduce((s,e)=>s+(fn(e)||0),0),total=(a,key)=>sum(a,e=>e[key])
const num=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2})
const fmt=(n,d=2)=>n===null|| !Number.isFinite(n)?'—':Number(n).toFixed(d)
const pct=(v,w,d=2)=>w?fmt(v/w*100,d)+'%':'—'
const short=n=>n>=1e12?fmt(n/1e12,2)+' T':n>=1e9?fmt(n/1e9,2)+' G':n>=1e6?fmt(n/1e6,2)+' M':n>=1e5?fmt(n/1e3,1)+' K':num(n)
const label=e=>[e.sample,e.mate].filter(Boolean).join(' · ')
function stats(a){
 const fast=a.filter(e=>e.kind==='FASTQ'),seq=a.filter(e=>e.kind!=='Counts'),tables=a.filter(e=>e.kind==='Counts')
 const counts=total(tables,'reads'),reads=total(seq,'reads'),bases=total(seq,'bases'),qb=total(fast,'bases'),q20=total(fast,'q20'),q30=total(fast,'q30')
 const comp=Array.from({length:5},(_,i)=>sum(seq,e=>e.composition[i]))
 const gc=comp[1]+comp[2],mean=reads?bases/reads:0,rows=total(tables,'rows'),positive=total(tables,'positive')
 return {fast,seq,tables,reads,bases,qb,q20,q30,counts,comp,gc,mean,rows,positive,samples:new Set(a.map(e=>e.sample)).size}
}
function kpis(s){
 const items=s.seq.length?[
  ['stack',t('读段总数','Total reads'),short(s.reads),ink,num(s.reads)],
  ['shield',s.qb?'Q30 '+t('占比','bases'):t('总碱基数','Total bases'),s.qb?pct(s.q30,s.qb):short(s.bases),aqua],
  ['dna',t('GC 含量','GC content'),pct(s.gc,s.bases),violet],
  ['chart',t('平均读长','Mean length'),fmt(s.mean,1)+' bp',apricot]
 ]:[
  ['stack',t('计数总和','Total counts'),short(s.counts),ink,num(s.counts)],
  ['tube',t('样本数','Samples'),num(s.samples),aqua],
  ['bars',t('计数记录','Observations'),num(s.rows),violet],
  ['pulse',t('非零占比','Nonzero rate'),pct(s.positive,s.rows),apricot]
 ]
 return `<div class="kpis">${items.map(([ic,name,v,c,tt])=>`<div class="card kpi" style="--tone:${c}" title="${esc(tt||v)}"><div class="metricname"><span class="kicon">${icon(ic,17)}</span>${name}</div><div class="metric">${v.replace(/(%| bp| [TMGK])$/,'<small>$1</small>')}</div></div>`).join('')}</div>`
}
function chartTools(){return ib('style','gear',t('图形格式','Figure format'))+`<button class="iconbtn" data-go="svg" aria-label="${t('导出图表','Export chart')}" title="${t('导出 SVG','Export SVG')}">${icon("down",15)}</button>`}
function chart(title,body,legend=''){
 return `<section class="card chart-card"><div class="cardhead"><h2>${title}</h2><div class="flex">${legend}${chartTools()}</div></div>${body}</section>`
}
function svg(w,h,body,title=''){
 return `<svg class="chartsvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" font-family="${esc(figStyle.font)},-apple-system,BlinkMacSystemFont,sans-serif" font-size="${Math.min(14,Math.max(9,figStyle.size-2))}" fill="#596976">${body}</svg>`
}
function textEl(x,y,str,anchor='middle',attr=''){return `<text x="${x}" y="${y}" text-anchor="${anchor}" ${attr}>${esc(str)}</text>`}
function path(d,color,width,dash=''){return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round"/>`}
function qualityPlot(s){
 const arr=['R1','R2',''].map((tag,i)=>({color:palette[i],tag:tag||t('单端','SE'),rows:s.fast.filter(e=>e.mate==tag)})).filter(l=>l.rows.length)
 if(!arr.length)return lengthPlot(s)
 if(arr.length===1)arr[0].color=ink
 const n=Math.max(...s.fast.map(e=>e.depth.length)),step=Math.max(1,Math.ceil(n/230))
 let low=94,high=0
 for(let a of arr){
   const positions=Math.max(...a.rows.map(e=>e.depth.length))
   a.pts=[]
   for(let start=0;start<positions;start+=step){
     let q=0,b=0
     for(let e of a.rows)for(let j=start;j<Math.min(e.depth.length,start+step);j++){q+=e.cycle[j];b+=e.depth[j]}
     if(!b)continue
     const value=q/b
     a.pts.push([start+1,value]);low=Math.min(value,low);high=Math.max(value,high)
   }
 }
 const w=580,h=208,L=34,R=16,T=11,B=41,W=w-L-R,H=h-T-B
 const min=Math.max(0,Math.floor((Math.min(low,30)-2)/5)*5), max=Math.min(95,Math.ceil((Math.max(high,30)+.5)/5)*5)
 const x=v=>L+W*(v-1)/Math.max(n-1,1),y=v=>T+H-H*(v-min)/(max-min)
 let content='',labels=[],ticks=(max-min)>30 ? 10:5
 for(let v=min;v<=max;v+=ticks){
  if(figStyle.grid)content+=path(`M${L} ${y(v)}h${W}`,'#dce2e5',.85)
  labels+=textEl(L-9,y(v)+4,String(v),'end')
 }
 const mark=t('碱基位置','Base position')
 for(let k=0;k<=Math.min(5,n-1);k++){
  let i=k?Math.round(n*k/Math.min(5,n-1)):1
  if(k>0 && n<10)i=Math.round((n-1)*k/Math.min(5,n-1))+1
  labels+=textEl(x(i),h-B+17,String(i))
 }

 content+=path(`M${L} ${y(30)}h${W}`,'#e5b574',1.1,'5 5')+textEl(w-18,y(30)-5,'Q30','end','fill="#b5823a" font-size="10"')
 arr.forEach(({pts,color,tag},i)=>{
  let d=pts.map(([a,b],j)=>`${j?'L':'M'}${fmt(x(a))} ${fmt(y(b))}`).join(' ')
  if(pts.length>1)content+=path(d,color,2.2)
  else content+=`<circle cx="${x(1)}" cy="${y(pts[0][1])}" r="4" fill="${color}"/>`
 })
 let touches=''
 for(let j=0;j<Math.ceil(n/step);j++){
  const pos=1+j*step,tip=mark+' '+pos+(step>1?'–'+Math.min(n,pos+step-1):'')+'\n'+arr.filter(a=>a.pts[j]).map(a=>a.tag+'   Q '+fmt(a.pts[j][1])).join('\n')
  touches+=`<rect x="${x(pos)-Math.min(W,step*W/Math.max(n-1,1))/2}" width="${Math.min(W,step*W/Math.max(n-1,1))+0.2}" y="${T}" height="${H}" fill="transparent" data-tip="${esc(tip)}"/>`
 }
 const title=t('逐位点平均质量','Mean quality by position')
 let legend=`<div class="legend">${arr.map(a=>`<span><i style="background:${a.color}"></i>${a.tag}</span>`).join('')}</div>`
 return chart(title,`<div class="plotArea">${svg(w,h,content+labels+textEl(L+W/2,h-2,mark+' (bp)')+touches,title)}</div>`,legend)
}
function donutPlot(s){
 let parts=['A','C','G','T/U',t('其他','Other')]
 const series=s.comp,colors=palette
 let arcs='',a=0
 for(let i=0;i<5;i++){
  let p=series[i]/s.bases
  if(!p)continue
  const gap=p===1 ? 0 : Math.min(.009,p*.13)
  let len=2*Math.PI*62,offset=a*len
  arcs+=`<circle cx="84" cy="84" r="62" fill="none" stroke="${colors[i]}" stroke-width="18" transform="rotate(-90 84 84)" stroke-dasharray="${(p-gap)*len} ${len}" stroke-dashoffset="${-offset}" data-tip="${parts[i]}  ${num(series[i])}  ·  ${pct(series[i],s.bases,3)}"/>`
  a+=p
 }
 let inner=textEl(84,84,pct(s.gc,s.bases,1),'middle','fill="#182645" font-size="22" font-weight="650"')+textEl(84,103,t('GC 含量','GC content'))
 const title=t('碱基组成','Base composition')
 return chart(title,`<div class="donut">${svg(168,168,arcs+inner,title)}<div class="donut-list">${parts.map((l,i)=>`<div class="between" data-tip="${l}   ${num(series[i])}"><span class="flex"><i class="dot" style="background:${colors[i]}"></i>${l}</span><b>${pct(series[i],s.bases,1)}</b></div>`).join('')}</div></div>`)
}
function bars(title,data,color=ink,what='',asPct=false){
 if(!data.length)return chart(title,`<div class="empty">${t('暂无数据','No data')}</div>`)
 const w=465,h=200,L=52,T=10,R=13,B=40,H=h-B-T,W=w-L-R,peak=Math.max(...data.map(r=>r[1]),1),v=W/data.length
 const ticks=asPct?4:Math.min(4,Math.ceil(peak))
 const unit=Math.pow(10,Math.floor(Math.log10(peak/ticks)))
 const step=[1,1.25,1.5,2,2.5,3,4,5,6,7.5,8,10].map(x=>Math.ceil(x*unit)).find(x=>x*ticks>=peak)||Math.ceil(peak/ticks)
 const m=asPct?100:step*ticks
 let body=''
 for(let i=0;i<=ticks;i++){
  let y=T+H*i/ticks
  if(figStyle.grid)body+=path(`M${L} ${y}h${W}`,'#dce2e5',.85)
  body+=textEl(L-7,y+4,short(m*(1-i/ticks))+(asPct?'%':''),'end')
 }
 data.forEach(([l,a,c],i)=>{
  let bw=Math.min(v*.68,49),mid=L+v*(i+.5),bh=a/m*H
  body+=`<rect x="${mid-bw/2}" y="${h-B-bh}" width="${bw}" height="${Math.max(a>0?.4:0,bh)}" rx="0" fill="${c||color}" opacity=".9"/><rect x="${mid-v/2}" y="${T}" width="${v}" height="${H+12}" fill="transparent" data-tip="${esc(l)}   ${num(a)}${asPct?'%':''}"/>`
  if(i%Math.ceil(data.length/8)==0){
   let s=String(l),limit=Math.max(4,Math.min(20,Math.floor(v/6)))
   body+=textEl(mid,h-B+17,s.length>limit?s.slice(0,limit-1)+'…':s)
  }
 })
 body+=textEl(L+W/2,h-2,what)
 return chart(title,`<div class="plotArea">${svg(w,h,body,title)}</div>`)
}
function lengthPlot(s){
 const a=new Map()
 s.seq.forEach(e=>e.lengths.forEach(([l,n])=>a.set(l,(a.get(l)||0)+n)))
 let data=Array.from(a).sort((a,b)=>a[0]-b[0])
 if(data.length>55){
  const step=Math.ceil(data.length/50),b=[]
  for(let j=0;j<data.length;j+=step){
   let ar=data.slice(j,j+step)
   b.push([ar[0][0]+'–'+(ar.at(-1)[0]==4097?'>4096':ar.at(-1)[0]),sum(ar,r=>r[1])])
  }
  data=b
 }
 return bars(t('读长分布','Read length distribution'),data.map(([l,n])=>[l===4097?'>4096':l,n]),ink,t('读长 (bp) · 读段数','Length (bp) · reads'))
}
function phredPlot(s){
 let a=Array.from({length:94},(_,i)=>['Q'+i,sum(s.fast,e=>e.phred[i]),i>=30?aqua:i>=20?ink:apricot]);while(a.length && !a.at(-1)[1])a.pop()
 return bars(t('碱基质量分布','Base quality distribution'),a,ink,t('Phred 值 · 碱基数','Phred score · bases'))
}
function countPlots(s){
 const groups={}
 for(let e of s.tables)for(let [k,v] of Object.entries(e.labels))groups['#'+k]=(groups['#'+k]||0)+v
 const p=Object.entries(groups).map(([k,v],i)=>[k.slice(1).replace("分组 ",t("分组 ","Group ")),v,palette[i%6]])
 return `<div class="twin">${bars(t('计数频次分布','Count frequency'),['0','1','2–9','10–99','100–999','1k–9k','≥10k'].map((k,i)=>[k,sum(s.tables,e=>e.buckets[i])]),ink,t('计数区间 · 行数','Count range · rows'))}${p.length?bars(t('分类汇总','Category totals'),p,aqua,t('类别 · 计数','Category · count')):bars(t('非零记录占比','Nonzero entries'),s.tables.map(e=>[e.sample,e.positive*100/e.rows]),aqua,t('样本','Sample'),true)}</div>`
}
