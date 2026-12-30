'use strict'
// Run without a folder to audit checked-in illustrations. Pass the studio QA
// capture folder to compare layouts, or pass --update to use new captures.
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const web=path.resolve(__dirname,'../Web')
const guide=path.join(web,'guide.js'),images=path.join(web,'guide-images')
const src=fs.readFileSync(guide,'utf8')
const catalog=fs.readFileSync(path.join(web,'manual.js'),'utf8')
const keys=Array.from(catalog.matchAll(/\bfig\('([a-zA-Z0-9-]+)'/g),m=>m[1]).sort()
const pattern=/^const guideBounds=(.*)$/m
const stored=JSON.parse(src.match(pattern)[1])
const capture=process.argv[2],update=process.argv.includes('--update')
assert(!update||capture&&capture!=='--update','Specify the studio capture folder before --update')
const bounds=capture?JSON.parse(fs.readFileSync(path.join(capture,'marks.json'),'utf8')):stored
const expected=[]
assert.deepEqual(Object.keys(bounds).sort(),['en','zh'])
for(const locale of ['zh','en']){
 assert.deepEqual(Object.keys(bounds[locale]).sort(),keys,locale+' illustrations disagree with the manual')
 for(const key of keys){
  const filename=locale+'-'+key+'.png'
  expected.push(filename)
  const data=fs.readFileSync(path.join(capture||images,filename))
  assert.equal(data.toString('hex',0,8),'89504e470d0a1a0a')
  const [w,h,top,span,boxes]=bounds[locale][key]
  // Page bounds are CSS pixels. Retina PNG dimensions use device pixels.
  const scale=data.readUInt32BE(16)/w
  assert(scale>=1&&Math.abs(data.readUInt32BE(20)-h*scale)<=2,filename+' aspect ratio')
  assert(top>=0&&span>0&&top+span<=100.01&&boxes.length>0,filename+' crop')
  for(const [x,y,width,height] of boxes){
   assert(width>0&&height>0&&x>=0&&x+width<=100.01,filename+' callout width')
   assert(y>=top-.01&&y+height<=top+span+.01,filename+' clipped callout')
  }
 }
}
if(update){
 for(const name of expected)fs.copyFileSync(path.join(capture,name),path.join(images,name))
 fs.writeFileSync(guide,src.replace(pattern,()=> 'const guideBounds='+JSON.stringify(bounds)))
}else if(capture){
 assert.deepEqual(stored,bounds,'Refresh screenshots and red callouts from the new UI')
}
assert.deepEqual(fs.readdirSync(images).filter(name=>name.endsWith('.png')).sort(),expected.sort())
console.log('PASS',keys.length,'manual screenshots per language and all red callouts')
