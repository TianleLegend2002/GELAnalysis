'use strict'
const swatches={
 science:['#235B91','#C36233','#278474','#795DA0','#BB4858','#7B8F39','#3B8EA6','#B29356'],
 okabe:['#0072B2','#D55E00','#009E73','#CC79A7','#E69F00','#56B4E9','#2B3037','#9D8C12'],
 contrast:['#204D49','#EF8B42','#683E7D','#0088A0','#BE4D65','#725C45','#4E669B','#8C9443'],
 ink:['#111827','#65707D','#343D4A','#98A2AA','#243A57','#6E758A','#525863','#B3BBC6']
}
const fontList=['Arial','Helvetica','Times New Roman','Georgia','Verdana','Trebuchet MS','Tahoma','Courier New','PingFang SC','Microsoft YaHei']
const defaultStyle=()=>({colors:swatches.science.slice(),font:'Arial',size:13,x:'',y:'',min:'',max:'',ticks:5,grid:true,scale:'linear',metric:'pct',legend:true})
let figStyle=defaultStyle(),pickedSlot=0,previewStyle=null,theme='light'
const figureColor=i=>figStyle.colors[i%figStyle.colors.length]
chartPalette()
function sanitizeStyle(raw){
 const base=defaultStyle()
 let x={}
 try{x=typeof raw==='string'?JSON.parse(raw):raw}catch{}
 if(!x)return base
 if(Array.isArray(x.colors)&&x.colors.length===8&&x.colors.every(v=>/^#[a-fA-F0-9]{6}$/.test(v)))base.colors=x.colors.slice()
 if(fontList.includes(x.font))base.font=x.font
 for(const key of ['x','y'])base[key]=String(x[key]||'').slice(0,74)
 for(const key of ['min','max'])if(x[key]!==''&&Number.isFinite(+x[key]))base[key]=Number(x[key])
 if(['linear','sqrt','log'].includes(x.scale))base.scale=x.scale
 base.size=Math.min(22,Math.max(9,Number(x.size)||13));base.ticks=Math.min(10,Math.max(2,Number(x.ticks)||5))
 base.grid=x.grid!==false;base.legend=x.legend!==false;base.metric=x.metric==='count'?'count':'pct'
 return base
}
function stylePanel(){
 previewStyle=structuredClone(figStyle)
 const s=previewStyle
 overlay(t('图形格式','Figure format'),`<div class="stack stylePanel">
 <div class="between"><b>${t('配色','Color palette')}</b>${btn('resetStyle','',t('恢复默认','Reset defaults'),'textbtn')}</div>
 <div class="palette-options">${Object.entries(swatches).map(([name,colors],i)=>btn('scheme','',`<span>${[t('经典','Classic'),t('色觉友好','Okabe–Ito'),t('暖调','Warm'),t('墨色','Ink')][i]}</span><span class="swatches">${colors.slice(0,5).map(c=>`<i style="background:${c}"></i>`).join('')}</span>`,'option',name)).join('')}</div>
 <div class="color-row">${s.colors.map((c,i)=>`<label><span>${i+1}</span><input type="color" value="${c}" id="color${i}" aria-label="Color ${i+1}"></label>`).join('')}</div>
 <div class="between"><label for="colorSlot">${t('色号','Color slot')}</label><div class="actions">${selector('colorSlot',s.colors.map((c,i)=>[i,'# '+(i+1)]),pickedSlot)}${btn('eyedrop','edit',t('取色器','Eyedropper'),'btn compact')}</div></div>
 <div class="line3">${field(t('字体','Font'),selector('fontName',fontList,s.font))}${field(t('字号 (px)','Font size (px)'),numeric('fontPt',s.size,9,22))}${field(t('刻度数量','Tick intervals'),numeric('ticks',s.ticks,2,10))}</div>
 <div class="twin">${field(t('横轴标题','X-axis title'),input('xname',t('自动','Automatic'),s.x))}${field(t('纵轴标题','Y-axis title'),input('yname',t('自动','Automatic'),s.y))}</div>
 <div class="line3">${field(t('纵轴尺度','Y-axis scale'),selector('yScale',[['linear',t('线性','Linear')],['sqrt',t('平方根','Square root')],['log',t('对数 log₁₀','Log₁₀')]],s.scale))}
 ${field(t('纵轴最小值','Y minimum'),input('yMin',t('自动','Auto'),s.min,'number','step="any" min="0"'))}
 ${field(t('纵轴最大值','Y maximum'),input('yMax',t('自动','Auto'),s.max,'number','step="any" min="0"'))}</div>
 <div class="between wrap"><label class="checkbox"><input id="gridOn" type="checkbox" ${s.grid?'checked':''}>${t('网格线','Gridlines')}</label><label class="checkbox"><input id="showLegend" type="checkbox" ${s.legend?'checked':''}>${t('图例','Legend')}</label>
 ${selector('measure',[['pct',t('占比 (%)','Share (%)')],['count',t('丰度计数','Count')]],s.metric)}</div>
 </div>`,btn('endOverlay','',t('取消','Cancel')), '')
 $('.overlayDialog .dialogfooter').insertAdjacentHTML('beforeend',btn('applyStyle','check',t('应用','Apply'),'btn primary'))
}
function collectStyle(){
 return sanitizeStyle({colors:swatches.science.map((_,i)=>value('color'+i)),font:value('fontName'),size:numberField('fontPt'),ticks:numberField('ticks'),
  scale:value('yScale'),x:value('xname'),y:value('yname'),min:value('yMin'),max:value('yMax'),grid:$('#gridOn').checked,legend:$('#showLegend').checked,metric:value('measure')})
}
function applyStyle(reset=false){
 const s=reset?defaultStyle():collectStyle()
 if((s.min!==''&&s.min<0)||(s.max!==''&&s.max<=Number(s.min))||(s.scale==='log'&&s.min!==''&&s.min<=0))throw Error(t('请调整纵轴范围。对数轴最小值须大于零。','Invalid axis range. Log minimum must be positive.'))
 figStyle=s;chartPalette();bridge('plotStyle',JSON.stringify(s));closeOverlay();refreshPage()
}
function setPicked(c){
 if(/^#[a-f0-9]{6}$/i.test(c)&&$('#color'+pickedSlot))$('#color'+pickedSlot).value=c
}
async function sampleColor(){
 pickedSlot=+value('colorSlot')
 if(window.EyeDropper){try{setPicked((await new EyeDropper().open()).sRGBHex)}catch{}}
 else if(window.webkit?.messageHandlers?.desktop)bridge('eyedrop')
 else $('#color'+pickedSlot).click()
}
function setTheme(name,save=true){
 theme=['dark','light','system'].includes(name)?name:'light'
 document.documentElement.dataset.mode=theme==='system'?matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light':theme
 if(save)bridge('theme',theme)
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{
 if(theme!=='system')return
 setTheme(theme,false)
 // Keep the destination icon and its accessible name in sync with the OS.
 for(const row of document.querySelectorAll('.quick-appearance')){
  const temp=document.createElement('div')
  temp.innerHTML=appearanceControls(!!row.closest('#guidedTour'))
  const a=row.querySelector('.quick-theme'),b=temp.querySelector('.quick-theme')
  a.innerHTML=b.innerHTML;a.title=b.title;a.setAttribute('aria-label',b.title)
 }
})
const clipText=(s,n=23)=>s.length>n?s.slice(0,n-1)+'…':s
const showPct=x=>x===null||!Number.isFinite(x)?'—':x===0?'0%':x<.001?x.toExponential(2)+'%':fmt(x,x<1?4:2)+'%'
const figureUnit=()=>figStyle.metric==='count'?t('丰度计数','Count'):t('占比 (%)','Share (%)')
const measure=row=>figStyle.metric==='count'?row.count:row.pct
const figureValue=x=>figStyle.metric==='count'?num(x):showPct(x)
function ftext(x,y,str,anchor='middle',extra=''){return `<text x="${x}" y="${y}" text-anchor="${anchor}" ${extra}>${esc(str)}</text>`}
function line(x1,y1,x2,y2,color='#89939F',width=1,dash=''){
 return `<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`
}
function canvasSVG(title,w,h,inner,subtitle=''){
 const fs=figStyle.size
 return `<svg class="publication" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" font-family="${esc(figStyle.font)}, Arial, sans-serif" font-size="${fs}" fill="#23303C" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><rect width="${w}" height="${h}" fill="#ffffff"/>${ftext(26,29,title,'start',`font-size="${fs+3}" font-weight="600"`)}${subtitle?ftext(w-22,29,subtitle,'end',`fill="#637180" font-size="${Math.max(fs-2,10)}"`):''}${inner}</svg>`
}
function figBox(svg,tools=''){
 const width=+(svg.match(/viewBox="0 0 (\d+)/)?.[1]||0)
 return `<section class="paper"><div class="figBar"><div class="actions">${tools}${btn('style','gear',t('图形格式','Format'),'textbtn')}${btn('figSave','down','SVG','textbtn')}${ib('figExpand','expand',t('放大查看','Enlarge'))}</div></div><div class="paperGraph${width>1030?' wideGraph':''}" style="--native-graph:${width}px">${svg}</div></section>`
}
function enlargeFigure(el){
 const source=el.closest('.paper')?.querySelector('svg.publication')
 if(!source)return
 const clone=source.cloneNode(true)
 for(const n of clone.querySelectorAll('[data-go]'))n.removeAttribute('data-go')
 const title=source.getAttribute('aria-label')||'GELAnalysis'
 const choices=[['fit',t('适应窗口','Fit view')],['100','100%'],['125','125%'],['150','150%'],['200','200%'],['300','300%']]
 overlay(title,`<div class="paper zoomFigure">${clone.outerHTML}</div>`,
  `<div class="between grow">${selector('figureZoom',choices,source.viewBox.baseVal.width>innerWidth-130?'100':'fit')}${btn('figSave','down','SVG','btn compact')}</div>`,'figureViewer')
 scaleFigure()
}
function scaleFigure(){
 const el=$('.zoomFigure svg')
 if(!el)return
 const native=el.viewBox.baseVal,scale=value('figureZoom')
 const factor=scale==='fit'?Math.min((innerWidth*.94-66)/native.width,(innerHeight*.91-154)/native.height):Number(scale)/100
 el.style.width=Math.max(1,Math.floor(native.width*factor))+'px'
}
document.addEventListener('change',e=>{if(e.target.id==='figureZoom')scaleFigure()})
window.addEventListener('resize',()=>{if($('#figureZoom'))scaleFigure()})
function exportFigure(el){
 const node=el?.closest('.paper,.figureViewer')?.querySelector('svg.publication')
 if(node)bridge('save',cleanSVG(node),{format:'svg'})
}
function cleanSVG(node){
 const clone=node.cloneNode(true)
 clone.removeAttribute('style')
 for(const el of clone.querySelectorAll('[data-tip],[data-go]'))for(const name of ['data-tip','data-go','data-val'])el.removeAttribute(name)
 return new XMLSerializer().serializeToString(clone)
}
function niceMaximum(x){
 if(!(x>0))return 1
 const base=10**Math.floor(Math.log10(x))
 return [1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*base>=x-1e-12)*base||x
}
const tickText=x=>x===0?'0':x<.001||x>=1e6?x.toExponential(1):String(Number(x.toPrecision(4)))
function plotArea(values,xlabel,width=800,height=380,settings={}){
 const sty=figStyle,fs=sty.size,log=sty.scale==='log',sqrt=sty.scale==='sqrt'
 let high=0,low=Infinity
 for(const v of values)if(Number.isFinite(v)){high=Math.max(high,v);if(v>0)low=Math.min(low,v)}
 let min=sty.min===''?log?10**Math.floor(Math.log10(low===Infinity?1:low)):0:+sty.min
 let max=sty.max===''?log?10**Math.ceil(Math.log10(high||10)):niceMaximum(high*1.035):+sty.max
 if(max<=min)max=Math.max(min+1,min*10)
 const a=log?Math.log10:sqrt?Math.sqrt:x=>x,rev=log?x=>10**x:sqrt?x=>x*x:x=>x
 const L=Math.max(89,fs*6),R=width-32,T=58,B=height-(settings.bottom||70)
 const y=x=>B-(a(x)-a(min))*(B-T)/(a(max)-a(min))
 const valid=x=>Number.isFinite(x)&&x>=min&&x<=max
 const axisTitle=(sty.y||figureUnit())+(log?' · log₁₀':sqrt?' · √':'')
 let under=''
 if(log&&!Number.isFinite(low))under+=ftext((L+R)/2,(T+B)/2,t('对数轴没有正值','No positive values on log scale'))
 for(let i=0;i<=sty.ticks;i++){
  const tick=rev(a(min)+(a(max)-a(min))*i/sty.ticks),p=B-(B-T)*i/sty.ticks
  if(sty.grid&&i)under+=line(L,p,R,p,'#e3e7ea',.9)
  under+=line(L-4,p,L,p)+ftext(L-9,p+4,tickText(tick),'end')
 }
 under+=line(L,T,L,B,'#344454')+line(L,B,R,B,'#344454')
 under+=ftext((L+R)/2,height-13,sty.x||xlabel)+ftext(19,(T+B)/2,axisTitle,'middle',`transform="rotate(-90 19 ${(T+B)/2})"`)
 return {L,R,T,B,under,min,max,valid,y}
}
function rankFigure(rows,isCluster=false){
 const w=910,h=294,r=rows.slice(0,5000),points=r.map(measure)
 const {L,R,T,B,under,valid,y}=plotArea(points,isCluster?t('簇排名','Cluster rank'):t('分子排名','Molecule rank'),w,h)
 let body=under
 const step=(R-L)/Math.max(r.length,1),mark=Math.max(1,Math.ceil(r.length/10))
 r.forEach((row,i)=>{
  const x=L+step*(i+.5),q=points[i],color=figureColor(isCluster?i%8:0)
  if(!(i%mark))body+=line(x,B,x,B+4)+ftext(x,B+21,i+1)
  if(!valid(q))return
  const tip=(isCluster?row.key+' · ':'')+row.id+' · '+figureValue(q)
  const tag=`data-tip="${esc(tip)}" ${isCluster?'data-go="chooseCluster" data-val="'+row.key+'"':'data-go="molecule" data-val="'+(row.rank-1)+'"'}`
  if(r.length<80){
   const bw=Math.min(39,step*.68)
   body+=`<rect ${tag} x="${x-bw/2}" y="${y(q)}" width="${bw}" height="${B-y(q)}" fill="${color}"/>`
   if(r.length<=12)body+=ftext(x,y(q)-6,clipText(figureValue(q),9),'middle','font-size="11"')
  }else body+=`<circle ${tag} cx="${x}" cy="${y(q)}" r="1.8" fill="${color}" opacity=".78"/>`
 })
 return canvasSVG(isCluster?t('簇丰度分布','Cluster abundance'):t('分子丰度分布','Molecule abundance'),w,h,body)
}

function concentrationFigure(rows){
 const w=820,h=326,L=84,R=782,B=267,T=56
 const total=rows.reduce((s,r)=>s+r.count,0)
 let sum=0,body='',d='M'+L+' '+B
 for(let i=0;i<=5;i++){
  const x=L+(R-L)*i/5,y=B-(B-T)*i/5
  if(figStyle.grid)body+=line(L,y,R,y,'#e4e8ec')+line(x,B,x,T,'#e4e8ec')
  body+=ftext(x,B+21,i*20+'%')+ftext(L-8,y+4,i*20+'%','end')
 }
 rows.forEach((r,i)=>{
  sum+=r.count
  if(i%Math.max(1,Math.floor(rows.length/1200))===0||i===rows.length-1)d+=' L'+(L+(R-L)*(i+1)/rows.length).toFixed(2)+' '+(B-(B-T)*sum/total).toFixed(2)
 })
 body+=line(L,B,R,T,'#9aa4b2',1.3,'4,5')+`<path d="${d}" stroke="${figureColor(1)}" fill="none" stroke-width="2.8"/>`+line(L,T,L,B)+line(L,B,R,B)
 body+=ftext((L+R)/2,h-12,t('累计分子占比','Cumulative molecule share'))+
 ftext(22,160,t('累计计数占比','Cumulative share'),'middle','transform="rotate(-90 22 160)"')
 return canvasSVG(t('丰度集中度','Abundance concentration'),w,h,body)
}
function bubbleFigure(clusters){
 const w=890,h=327,shown=clusters.slice(0,1500)
 const {L,R,B,T,under,y,valid}=plotArea(shown.map(measure),t('簇排名','Cluster rank'),w,h)
 let body=under
 const largest=shown.reduce((s,c)=>Math.max(s,c.size),1),step=(R-L-38)/Math.max(1,shown.length-1)
 shown.forEach((c,i)=>{
  const x=shown.length===1?(L+R)/2:L+19+i*step,v=measure(c)
  if(i%Math.max(1,Math.ceil(shown.length/12))===0)body+=line(x,B,x,B+5)+ftext(x,B+22,i+1)
  if(!valid(v))return
  const radius=Math.max(2,Math.min(21,Math.max(6,step/3))*Math.sqrt(c.size/largest))
  body+=`<circle data-go="chooseCluster" data-val="${c.key}" data-tip="${esc(c.key+' · '+c.size+' · '+figureValue(v))}" cx="${x}" cy="${y(v)}" r="${radius}" fill="${figureColor(i)}" fill-opacity=".74" stroke="${figureColor(i)}"/>`
  if(i<Math.min(12,Math.floor(step/4))&&y(v)>T+18)body+=ftext(x,y(v)-radius-5,c.key,'middle','font-size="11"')
 })
 return canvasSVG(t('簇大小与丰度','Cluster size and abundance'),w,h,body,t('面积 ∝ 成员数','Area ∝ members'))
}
function logoFigure(group,bits=false,offset=0){
 const positions=group.positions.slice(offset,offset+32),maxToken=Math.max(1,...positions.flatMap(col=>Object.keys(col).map(s=>s.length)))
 const w=Math.max(600,positions.length*Math.min(100,23+maxToken*6)+130),h=306,L=68,R=w-25,T=64,B=h-55,step=(R-L)/positions.length
 const alphabet=new Set(group.positions.flatMap(c=>Object.keys(c)))
 const nucleotide=studio.result?.spec.kind==='nucleotide'
 const base=Math.max(nucleotide?4:20,alphabet.size),ymax=bits?Math.log2(base):1
 let body=''
 for(let i=0;i<=4;i++){
  const pos=B-(B-T)*i/4
  if(figStyle.grid)body+=line(L,pos,R,pos,'#ebeff2')
  body+=ftext(L-7,pos+4,bits?fmt(ymax*i/4,1):i*25+'%','end')
 }
 const groups=nucleotide?['A','C','G','TU','N']:['RKHO','DE','GSTYQN','AVILM','FW','PC','U*','X']
 positions.forEach((col,i)=>{
  const x=L+step*(i+.5)
  let end=B,items=Object.entries(col).map(([c,n])=>[c,n/group.total]).sort((a,b)=>a[1]-b[1])
  const entropy=-items.reduce((s,[,p])=>s+p*Math.log2(p),0)
  const info=bits?Math.max(0,ymax-entropy)/ymax:1
  for(const [k,p] of items){
   const height=(B-T)*p*info,ci=groups.findIndex(g=>g.includes(k)),color=figureColor(ci<0?7:ci)
   const label=k.replace(/^\[|\]$/g,'')
   if(height>=5){
    const ratio=(Math.min(75,step)*.81)/(Math.max(label.length,1)*.68)
    body+=`<text x="0" y="0" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="1" fill="${color}" transform="translate(${x} ${end-1}) scale(${ratio} ${(height-1)/.73})" data-tip="${esc(k+' · '+showPct(p*100))}">${esc(label)}</text>`
   }else if(height>0)body+=`<rect x="${x-step*.4}" y="${end-height}" width="${step*.8}" height="${height}" fill="${color}"/>`
   end-=height
  }
  body+=ftext(x,B+19,i+offset+1)
 })
 body+=line(L,T,L,B)+line(L,B,R,B)+ftext((L+R)/2,h-10,t('序列位置','Residue position'))
 return canvasSVG(bits?t('序列标志 · 信息量 (bit)','Sequence logo · information (bits)'):t('序列标志 · 位置频率','Sequence logo · frequency'),w,h,body)
}
function membershipGraph(result,group){
 const nodes=group.members.slice(0,120).map(i=>result.rows[i])
 const n=nodes.length,w=820,h=n<=6?274:410,center=[402,221]
 const a=nodes.map(e=>basicEngine.split(e.id)),links=[]
 const cfg=result.spec
 const jaccard=(s1,s2)=>{
  const words=s=>{const st=new Set(),k=Math.min(s.length,cfg.kmer||3);for(let i=0;i<=s.length-k;i++){const g=s.slice(i,i+k);st.add(typeof g==='string'?g:g.join(''))}return st}
  const x=words(s1),y=words(s2);let same=0
  for(const k of x)if(y.has(k))same++
  return same/(x.size+y.size-same)
 }
 for(let i=1;i<n;i++){
  for(let j=0;j<(cfg.cluster==='leader'?1:i);j++){
   const ok=cfg.cluster==='kmer'?jaccard(a[i],a[j])>=1-cfg.distance/10-1e-10:cfg.cluster==='edit'?basicEngine.edit(a[i],a[j])<=cfg.distance:basicEngine.hamming(a[i],a[j],cfg.distance)<=cfg.distance
   if(ok)links.push([i,j])
  }
 }
 const points=nodes.map((r,i)=>{
  const angle=i*2.399963,ratio=Math.sqrt(i/n)
  return {x:center[0]+ratio*327*Math.cos(angle),y:center[1]+ratio*141*Math.sin(angle),radius:Math.max(4,Math.min(26,90/Math.sqrt(n))*Math.sqrt(r.count/nodes[0].count))}
 })
 // Deterministic spring layout. Positions do not represent measured distances.
 for(let iter=0;iter<110;iter++){
  const strength=1-iter/110
  for(const [ii,jj] of links){
   const p=points[ii],q=points[jj],dx=p.x-q.x,dy=p.y-q.y,r=Math.hypot(dx,dy)||1,k=(r-84)*strength*.016/r
   p.x-=dx*k;p.y-=dy*k;q.x+=dx*k;q.y+=dy*k
  }
  for(let i=0;i<n;i++){
   const p=points[i]
   for(let j=i+1;j<n;j++){
    const q=points[j],dx=p.x-q.x,dy=p.y-q.y,r=Math.hypot(dx,dy)||1,k=(Math.max(0,p.radius+q.radius+15-r)*.25+180/(r*r))*strength/r
    p.x+=dx*k;p.y+=dy*k;q.x-=dx*k;q.y-=dy*k
   }
   p.x=Math.max(50,Math.min(w-50,p.x));p.y=Math.max(88,Math.min(h-48,p.y))
  }
 }
 if(n<=6)points.forEach((p,i)=>{
  const a=(i/n)*2*Math.PI+(n===2?0:-Math.PI/2)
  p.x=410+194*Math.cos(a);p.y=142+68*Math.sin(a)
 })
 let body=links.map(([i,j])=>line(points[i].x,points[i].y,points[j].x,points[j].y,'#bbcad3',.85)).join('')
 points.forEach((p,i)=>{
  const row=nodes[i]
  body+=`<circle data-go="molecule" data-val="${row.rank-1}" data-tip="${esc(row.id+' · '+showPct(row.localPct))}" cx="${p.x}" cy="${p.y}" r="${p.radius}" fill="${figureColor(i?0:1)}" stroke="white" stroke-width="1.3"/>`
  if(n<=6)body+=ftext(p.x,p.y+(p.y>142?39:-32),clipText(row.id,17)+'  '+showPct(row.localPct),'middle','font-size="12" font-family="monospace"')
  if(i<6&&p.radius>11)body+=ftext(p.x,p.y+4,'#'+row.localRank,'middle','fill="white" font-size="11" pointer-events="none"')
 })
 return canvasSVG(t('簇内相似性网络','Within-cluster network')+' · '+group.key,w,h,body)
}
function moduleFigure(rows){
 const entries=rows.slice(0,20),w=818,h=86+entries.length*25
 const max=entries.reduce((s,b)=>Math.max(s,measure(b)),.01)
 let body=''
 entries.forEach((r,i)=>{
  const x=322,y=60+25*i,len=393*measure(r)/max
  body+=ftext(28,y+5,'C'+r.cycle,'start','fill="#637180"')
  body+=ftext(68,y+5,clipText(r.id,29),'start','font-family="monospace" font-size="12"')
  body+=`<rect x="${x}" y="${y-8}" width="${len}" height="14" fill="${figureColor(r.cycle-1)}" data-tip="${esc(r.id)}"/>`
  body+=ftext(w-30,y+4,figureValue(measure(r)),'end')
 })
 return canvasSVG(t('各编码循环的模块分布','Module usage by cycle'),w,h,body,figureUnit())
}

function trendFigure(series,mode='line',offset=0){
 const data=series.rows.slice(offset,offset+12),labels=series.labels,n=labels.length
 const w=Math.max(840,148+n*108),h=410,positions=data.flatMap(r=>r.points.map(measure))
 const {L,R,B,y,valid,under}=plotArea(positions,t('轮次','Round'),w,h)
 const legend=figStyle.legend?Math.ceil(data.length/3)*25+14:0
 let body=under
 const bar=mode==='bars',x=j=>L+(R-L)*(bar?j+.5:j)/(bar?n:n-1),bw=Math.min(34,(R-L)*.75/n/data.length)
 labels.forEach((name,i)=>body+=line(x(i),B,x(i),B+4)+ftext(x(i),B+22,clipText(name,Math.min(14,Math.floor((R-L)/n/figStyle.size*1.4)))))
 data.forEach((row,i)=>{
  const color=figureColor(i),dash=i>=8?'6,3':''
  row.points.forEach((point,j)=>{
   const v=measure(point),q=x(j),py=y(v),p=row.points[j-1]
   if(!valid(v))return
   const tip=esc(row.id+' · '+labels[j]+' · '+figureValue(v))
   if(bar)body+=`<rect x="${q+(i-data.length/2)*bw}" y="${py}" width="${bw*.91}" height="${B-py}" fill="${color}" data-tip="${tip}"/>`
   else{
    if(p&&valid(measure(p)))body+=line(x(j-1),y(measure(p)),q,py,color,2.1,dash)
    body+=`<circle cx="${q}" cy="${py}" r="4" fill="${color}" stroke="#fff" stroke-width=".85" data-tip="${tip}"/>`
   }
  })
  if(legend){
   const left=34+(i%3)*((w-55)/3),ty=h+17+Math.floor(i/3)*25
   body+=line(left,ty-4,left+22,ty-4,color,3,dash)+ftext(left+29,ty,'#'+row.rank+' '+clipText(row.id,22),'start','font-family="monospace" font-size="12"')
  }
 })
 return canvasSVG(t('轮间比较','Round comparison'),w,h+legend,body)
}
function heatFigure(series,offset=0){
 const rows=series.rows.slice(offset,offset+20),n=series.labels.length
 const w=Math.max(800,302+108*n),h=134+rows.length*31,bw=(w-308)/n
 const max=rows.reduce((s,r)=>Math.max(s,...r.points.map(measure)),0)||1
 const rgb=figureColor(0).slice(1).match(/../g).map(v=>parseInt(v,16))
 let body=''
 series.labels.forEach((r,i)=>body+=ftext(276+(i+.5)*bw,65,clipText(r,12)))
 rows.forEach((row,i)=>{
  const y=75+i*31
  body+=ftext(25,y+20,'#'+row.rank+'  '+clipText(row.id,25),'start','font-family="monospace" font-size="12"')
  row.points.forEach((p,j)=>{
   const a=measure(p),x=276+j*bw,v=Math.sqrt(a/max)
   const color=rgb.map(c=>Math.round(249*(1-v)+c*v))
   const txt=color[0]*.299+color[1]*.587+color[2]*.114<142?'#fff':'#23303C'
   body+=`<rect x="${x}" y="${y}" width="${bw-2}" height="29" fill="rgb(${color.join(',')})" data-tip="${esc(row.id)}"/>`
   body+=ftext(x+bw/2,y+19,figureValue(a),'middle',`fill="${txt}" font-size="12"`)
  })
 })
 body+=ftext(w-32,h-19,t('色阶 · 0 至 ','Scale · 0 to ')+figureValue(max)+'   (√)','end','font-size="11"')
 return canvasSVG(t('各轮丰度热图','Abundance by round'),w,h,body,figureUnit())
}
function changeFigure(series,offset=0){
 const rows=series.rows.slice(offset,offset+20),w=838,h=113+rows.length*26,cx=518
 const max=rows.reduce((s,r)=>Math.max(s,Math.abs(r.delta)),.000001)
 let body=line(cx,51,cx,h-41,'#40515c')
 rows.forEach((r,i)=>{
  const y=62+i*26,dx=197*r.delta/max,c=figureColor(r.delta>=0?0:1)
  body+=ftext(25,y+5,'#'+r.rank+'  '+clipText(r.id,29),'start','font-family="monospace" font-size="12"')
  body+=line(cx,y,cx+dx,y,c,2.3)+`<circle cx="${cx+dx}" cy="${y}" r="4.5" fill="${c}"/>`
  body+=ftext(w-26,y+4,(r.delta>0?'+':'')+fmt(r.delta,3),'end','font-size="12"')
 })
 body+=ftext(cx,h-16,t('占比变化（百分点）','Change in percentage points'))
 return canvasSVG(t('末轮与首轮之差','Final minus first round'),w,h,body,clipText(series.labels[0],14)+' → '+clipText(series.labels.at(-1),14))
}

function modulePairsFigure(pairs){
 const x=pairs.right.slice(0,12),y=pairs.left.slice(0,12),bw=Math.min(91,655/x.length),w=836,h=163+y.length*33
 const lookup=new Map(pairs.list.map(e=>[e.id,e])),max=Math.max(measure(pairs.list[0]),.0000001)
 const rgb=figureColor(2).slice(1).match(/../g).map(v=>parseInt(v,16))
 let body=ftext(160+bw*x.length/2,60,t('循环 ','Cycle ')+pairs.b)
 x.forEach((s,i)=>{
  let label=clipText(s,Math.floor(bw/7))
  body+=ftext(160+(i+.5)*bw,87,label,'middle','font-size="11" font-family="monospace" data-tip="'+esc(s)+'"')
 })
 y.forEach((s,j)=>{
  const top=98+j*33
  body+=ftext(150,top+20,clipText(s,15),'end','font-size="12" font-family="monospace" data-tip="'+esc(s)+'"')
  x.forEach((b,i)=>{
   const cell=lookup.get(s+'\t'+b),q=cell?measure(cell):0
   const left=160+i*bw
   const shade=rgb.map(c=>Math.round(247-(247-c)*Math.sqrt(q/max)))
   const ink=shade[0]*.299+shade[1]*.587+shade[2]*.114<140?'#fff':'#23303C'
   const tip=esc(s+'  ×  '+b+'  ·  '+figureValue(q))
   body+=`<rect x="${left}" y="${top}" width="${bw-2}" height="31" fill="rgb(${shade.join(',')})" data-tip="${tip}"/>`
   body+=ftext(left+bw/2,top+20,figStyle.metric==='count'?short(q):(q?tickText(q)+'%':'0'),'middle',`fill="${ink}" font-size="11" pointer-events="none"`)
  })
 })
 const mid=98+33*y.length/2
 body+=ftext(20,mid,t('循环 ','Cycle ')+pairs.a,'middle','transform="rotate(-90 20 '+mid+')"')
 body+=ftext(162,h-25,t('色阶从 0 到 ','Color range 0 to ')+figureValue(max)+'   (√)','start','font-size="12"')
 return canvasSVG(t('跨循环模块共现','Module co-occurrence'),w,h,body,figureUnit())
}
function selectedPairs(r){
 if(!r?.combinations?.length)return null
 const [a,b]=studio.cycles||[1,2]
 return basicEngine.pairTable(r,a,b)
}
function moduleView(r){
 const pairs=selectedPairs(r)
 const examples=r.demo?btn('simModules','',pairs?t('完整结构示例','Whole-tag demo'):t('多循环示例','Multi-cycle demo'),'textbtn'):''
 if(!pairs)return examples?`<div class="actions">${examples}</div>`:''
 const opts=Array.from(new Set(r.blocks.map(b=>b.cycle))).map(i=>[i,t('循环 ','Cycle ')+i])
 const choose=`<div class="between"><h2>${t('模块组合','Module pairs')}</h2><div class="actions">${examples}${selector('pairLeft',opts,pairs.a)} × ${selector('pairRight',opts,pairs.b)}</div></div>`
 if(!pairs.list.length)return choose+`<small>${t('未观测到此循环组合。','No pairs observed at these cycles.')}</small>`
 return choose+figBox(modulePairsFigure(pairs))+pageTable('pairs',['#',...([pairs.a,pairs.b].map(i=>'C'+i+' · SMILES')),t('共现计数','Pair count'),t('总占比','Overall %')],pairs.list,p=>`<tr><td>${p.rank}</td><td class="idcell">${esc(p.x)}</td><td class="idcell">${esc(p.y)}</td><td>${num(p.count)}</td>${fractionCell(p.pct,2)}</tr>`,8)
}

