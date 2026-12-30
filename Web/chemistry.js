'use strict'
// Deterministic graph operations only. Never silently select one of several sites.
function createChemistry(OCL){
 const M=OCL.Molecule
 const atoms=m=>Array.from({length:m.getAllAtoms()},(_,i)=>i)
 const connections=(m,i)=>Array.from({length:m.getConnAtoms(i)},(_,j)=>({a:m.getConnAtom(i,j),order:m.getConnBondOrder(i,j)}))
 function one(list){if(list.length!==1)throw Error('site');return list[0]}
 function parse(s){
  if(typeof s!=='string'||!s||s.length>2000||/[\s><{};"|]/.test(s))throw Error('SMILES')
  const m=M.fromSmiles(s)
  if(!m.getAllAtoms()||m.getAllAtoms()>512)throw Error('size')
  m.ensureHelperArrays(M.cHelperCIP)
  if(!s.includes('*'))m.validate()
  return m
 }
 function canonical(s,allowPorts=false){
  const m=parse(s)
  if(s.includes('*')&&(!allowPorts||s.replace(/\[\*:[12]\]/g,'').includes('*')))throw Error('port')
  if(m.isFragment()&&!s.includes('*'))throw Error('query')
  return m.toIsomericSmiles({includeMapping:allowPorts})
 }
 const carbonyl=(m,i)=>m.getAtomicNo(i)===6&&connections(m,i).some(e=>e.order===2&&m.getAtomicNo(e.a)===8)
 function acid(m){
  const candidates=[]
  for(const i of atoms(m))if(carbonyl(m,i)&&m.getAtomCharge(i)===0){
   for(const {a,order} of connections(m,i)){
    if(order===1&&m.getAtomicNo(a)===8&&m.getAtomCharge(a)===0&&m.getAllHydrogens(a)===1)candidates.push({anchor:i,remove:a})
   }
  }
  return one(candidates)
 }
 function partner(m,oxygen){
  return {anchor:one(atoms(m).filter(i=>{
   if(m.getAtomicNo(i)!==(oxygen?8:7)||m.getAtomCharge(i)!==0||m.getAllHydrogens(i)<1||m.isAromaticAtom(i))return false
   const adjacent=connections(m,i)
   return adjacent.length>0&&adjacent.every(({a,order})=>order===1&&m.getAtomicNo(a)===6&&!carbonyl(m,a))
  }))}
 }
 function port(m,n){
  const remove=one(atoms(m).filter(i=>m.getAtomMapNo(i)===n))
  const {a,order}=one(connections(m,remove))
  if(order!==1||m.getAtomParity(a)!==0)throw Error('stereo port')
  return {anchor:a,remove}
 }
 function combine(left,right,method){
  const linked=method==='link'||method==='double'
  if([left,right].some(s=>s.includes('.')))throw Error('disconnected')
  if(linked){
   if(!left.includes('[*:2]')||!right.includes('[*:1]'))throw Error('port')
   for(const s of [left,right])if(/\*|:\d+\]/.test(s.replace(/\[\*:[12]\]/g,'')))throw Error('unsupported port')
  }else if(!['amide','ester'].includes(method)||left.includes('*')||right.includes('*'))throw Error('method')
  const m=parse(left),r=parse(right)
  const a=linked?port(m,2):acid(m),b=linked?port(r,1):partner(r,method==='ester')
  const indices=m.addMolecule(r)
  const bond=m.addBond(a.anchor,indices[b.anchor])
  if(bond<0)throw Error('bond')
  if(method==='double')m.setBondOrder(bond,2)
  const drop=[a.remove]
  if(b.remove!==undefined)drop.push(indices[b.remove])
  const remaining=atoms(m).filter(i=>m.getAtomMapNo(i)===2&&!drop.includes(i))
  const hasPort=remaining.length>0
  const remap=m.deleteAtoms(drop)
  if(hasPort)m.setAtomMapNo(remap[one(remaining)],2,false)
  if(!hasPort)m.setFragment(false)
  m.inventCoordinates()
  m.ensureHelperArrays(M.cHelperCIP)
  const id=m.toIsomericSmiles({includeMapping:true})
  if(id.includes('.')||id.includes('[*:1]'))throw Error('disconnected')
  return canonical(id,true)
 }
 function product(parts,method){
  if(!parts.length)throw Error('empty')
  if(method==='lookup'&&parts.length!==1)throw Error('lookup')
  if(method==='parts')return parts.map(s=>canonical(s,true)).join(' · ')
  const s=parts.reduce((l,r)=>combine(l,r,method))
  return canonical(s)
 }
 function picture(s,id='mol',width=240,height=144){
  if(!/^[a-z0-9_-]+$/i.test(id))throw Error('id')
  const m=parse(s)
  const svg=m.toSVG(1100,800,id,{suppressChiralText:true,autoCrop:true})
  const dims=svg.match(/viewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number)
  if(!dims||dims.length!==4||!dims.every(Number.isFinite))throw Error('Invalid drawing bounds')
  const [x,y,w,h]=dims,pad=Math.max(6,Math.min(w,h)*.035)
  // Scale to the molecule, leaving space around terminal labels and wedge bonds.
  const ww=Math.max(118,w+pad*2),hh=Math.max(70,h+pad*2)
  const box=[x-(ww-w)/2,y-(hh-h)/2,ww,hh].join(' ')
  return svg.replace(/width="[^"]+" height="[^"]+" viewBox="[^"]+"/,`width="${width}" height="${height}" viewBox="${box}" preserveAspectRatio="xMidYMid meet"`)
            .replace(/<(circle|line|polygon|path)\b[^>]*\bclass="event"[^>]*\/>/g,'')
 }
 return {canonical,product,picture,parse}
}
if(typeof module!=='undefined'&&module.exports)module.exports=createChemistry
