'use strict'
// Measure the real controls, so red callouts follow language-specific labels and sizes.
function frameFor(name,root){
 const targets={
  'tour-first':[['#guidedTour .tour-skip'],['#guidedTour .tour-primary']],
  'tour-read':[['#guidedTour .tour-options']],
  'batch-import':[['.cb-start [data-val=pick]'],['.cb-start [data-val=meta]'],['.cb-head [data-val=demo]']],
  'batch-view':[['#cb-group'],['#cb-axis'],['.topbar [data-go=export]']],
  scope:[['#scope'],['.kpis']],
  projects:[['#projectQuery','#projectType','#projectSort'],['#projectList .projectTools'],['.libraryPanel [data-go=libraryFolder]']],
  help:[['[data-go=contextHelp]'],['.topbar .quick-appearance']],
  new:[['#tech','#kindBox select'],['#creation .dropbox']],
  undo:[['[data-go=restoreFiles]']],
  error:[['#roundTop:parent']],
  metrics:[['[data-go=seriesMetric][data-val=pct]','[data-go=seriesMetric][data-val=rank]']],
  files:[['#projectName:parent','#roundName:parent','#roundTop:parent'],['#pending']],
  quality:[['#demux:parent'],['#qcPreset:parent','#qcut']],
  template:[['#regionModes .on'],['#tplInfo label','#flankView']],
  preview:[['#previewData'],['.wizard .dialogfooter .actions']],
  mapping:[['#delFields .actions'],['#codeMap']],
  dictionary:[['#colDNA:parent','#colValue:parent'],['#mapGrid .thumb','#mapGrid [data-go=reviewChemical]']],
  editor:[['.editor-bar .flex']],
  round:[['.roundtabs button:first-child','.roundtabs button:last-child'],['.figBar .actions']],
  clusters:[['.publication circle[data-go][data-val="C001"]','.publication circle[data-go][data-val="C002"]']],
  members:[['.data-block:last-child th:nth-last-child(2)','.data-block:last-child tbody tr:last-child td:last-child']],
  logo:[['#logoLen','#logoBits']],
  compare:[['.sourceName','.source-row:last-child .sourceName'],['#trackMode']],
  lines:[['.roundtabs button:first-child','.roundtabs button:last-child'],['[data-go=seriesSources]']],
  heat:[['.roundtabs button:first-child','.roundtabs button:last-child']],
  format:[['.color-row','#colorSlot','#overlay [data-go="eyedrop"]'],['#yScale:parent','#yMin:parent','#yMax:parent']],
  pairs:[['#pairLeft','#pairRight']],
  export:[['#exportFull:parent'],['#modal [data-go="download"][data-val="json"]']],
  del:[['.data-block thead th:nth-child(2)','.data-block tr:nth-child(2) td:nth-child(2)']]
 }
 if(!targets[name])return null
 const origin=$(root||'body').getBoundingClientRect(),{width:w,height:h}=origin
 const part=(px,x)=>Math.round(Math.max(0,Math.min(100,100*px/x))*100)/100
 const marks=targets[name].map(selectors=>{
  const items=selectors.map(sel=>{
   const n=$(sel.split(':parent')[0])
   if(!n)throw Error('Missing callout '+sel)
   return(sel.endsWith(':parent')?n.parentElement:n).getBoundingClientRect()
  })
  const m=name==='clusters'?10:5
  const left=Math.max(2,Math.min(...items.map(el=>el.left))-origin.left-m)
  const top=Math.max(2,Math.min(...items.map(el=>el.top))-origin.top-m)
  const right=Math.min(w-2,Math.max(...items.map(el=>el.right))-origin.left+m)
  const bottom=Math.min(h-2,Math.max(...items.map(el=>el.bottom))-origin.top+m)
  return [part(left,w),part(top,h),part(right-left,w),part(bottom-top,h)]
 })
 if(name==='editor')marks.push([2,22.35,5.7,49.7])
 const crop={
  'tour-first':[21,56],'tour-read':[21,60],
  'batch-import':[0,64], 'batch-view':[0,70],
  projects:[0,100],scope:[0,26.45],help:[0,24],undo:[32,23],error:[22,21],metrics:[48,43],new:[14,32],files:[26,36],quality:[15,54],template:[15,52],preview:[67,33],mapping:[33,56],
  dictionary:[15,67],editor:[9,65],round:[15,26],clusters:[31,46],members:[68,27],logo:[37,63],compare:[18,51],
  lines:[7,81],heat:[15,73],format:[11,78],pairs:[37,63],export:[21,65],del:[9,42]
 }
 let [start,range]=crop[name]
 const low=Math.min(start,...marks.map(a=>a[1]-1.3)),hi=Math.max(start+range,...marks.map(a=>a[1]+a[3]+1.2))
 const top=+Math.max(0,low).toFixed(2),span=+(Math.min(100,hi)-top).toFixed(2)
 return [Math.floor(w),Math.floor(h),top,span,marks]
}
module.exports=frameFor

