'use strict';
const markings={
 matrix:'M3 4h18v16H3zM3 9h18M3 14.5h18M9 4v16M15 4v16',
 earlier:'M6 15l6-6 6 6',later:'M6 9l6 6 6-6',
 pin:'M14 3l7 7-2 2-2-1-5 5v3l-2 1-6-6 1-2h3l5-5-1-2zM7 17l-4 4',
 reload:'M20 5v5h-5M4 19v-5h5M20 10a8.25 8.25 0 0 0-15.5-2M4 14a8.25 8.25 0 0 0 15.5 2',
 undo:'M9 6 4 11l5 5M4 11h10a6 6 0 0 1 6 6v1',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14M12 17h.1',
 expand:'M8 4H4v4m12-4h4v4M8 20H4v-4m12 4h4v-4',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.30 11.30-1.42 1.42',
 moon:'M21 14A9.5 9.5 0 0 1 10 3 9 9 0 1 0 21 14z',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',close:'M6 6l12 12M18 6L6 18',
 home:'M3 4h7v7H3zM14 4h7v4h-7zM3 15h7v5H3zM14 12h7v8h-7z',
 pulse:'M2 12h5l3-9 4 18 3-9h5',stack:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
 bars:'M4 20V9m6 11V4m6 16v-8m5 8H2',
 file:'M6 2h8l5 5v15H5V2zM13 2v6h6M9 12h6m-6 4h6',
 book:'M12 6C9 4 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
 folder:'M3 5q0-1 2-1h5l2 3h8q1 0 1 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18',
 send:'M22 2L3 10l8 3 3 8zM11 13L22 2',
 up:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
 down:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
 more:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',
 spark:'M10 5Q9 12 3 13q6 1 7 8 1-7 7-8-6-1-7-8zM18 2q-.5 4-4 4 3.5.5 4 4 .5-3.5 4-4-3.5 0-4-4z',
 gear:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M12 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 check:'M5 12l4 4L19 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
 dna:'M4 2c0 11 16 9 16 20M20 2C20 13 4 11 4 22M5 6h14M5 18h14M9 10h6m-6 4h6',
 tube:'M5 3h14M8 3v14a4 4 0 1 0 8 0V3M8 10h8M8 14h4',
 chart:'M3 4v16h18M6 15l4-5 4 2 6-8',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
 trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 grid:'M3 5h18v14H3zM3 10h18M10 10v9',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-9 0v5m0-10v.2',
 play:'M6 4l13 8-13 8z',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20z',
 swap:'M3 7h17l-4-4m5 14H4l4 4',
 filter:'M3 4h18l-7 9v6l-4 2v-8z',
 key:'M14 6a5 5 0 1 1 4 8h-3l-2 2h-3v3H7v2H3l1-5 9-8z',
 cloud:'M6 18a4 4 0 1 1-.5-8 6.7 6.7 0 0 1 13-1 4.6 4.6 0 0 1 0 9M12 21V10m-4 4 4-4 4 4',
 warn:'M12 3L2 20h20zM12 9v5m0 3v.2',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.2m-.2 6h.2m-.2 6h.2',
 split:'M4 12h4c4 0 4-6 8-6h5M4 12h4c4 0 4 6 8 6h5m-4-4 4 4-4 4M17 2l4 4-4 4',
 resize:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
 desktop:'M3 4h18v13H3zM8 21h8m-4 0v-4'
}
function icon(name,size=18){return `<svg class="ico" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${markings[name]||markings.file}"/></svg>`}
function helix(){
 let lines=[],dots=[],points=[],strands=[];
 for(let i=0;i<74;i++){
  let a=i*.152-.6,x=12+i*6.65,y=57-11*Math.sin(i*.114-1.2),wave=34*Math.sin(a),dx=7*Math.cos(a);
  let p=[x-dx,y-wave,x+dx,y+wave,Math.cos(a)]
  points.push(p)
  if(i%2==0)lines.push(`<path d="M${p[0]} ${p[1]} L${p[2]} ${p[3]}" stroke="url(#cross)" stroke-width="3.5" stroke-linecap="round" opacity=".52"/>`)
  for(let k of [0,2]) {
   let z=p[4]*(k==0?1:-1)
   if(i>0)strands.push([z,`<path d="M${points[i-1][k]} ${points[i-1][k+1]} L${p[k]} ${p[k+1]}" stroke="${k?'#29b9bb':'#4e60ed'}" stroke-width="${3.9+z*1.4}" opacity="${.73+.25*z}" stroke-linecap="round"/>`])
   if(i%2==0)dots.push([z,`<circle cx="${p[k]}" cy="${p[k+1]}" r="${5.3+1.4*z}" fill="url(#ball${k})" opacity="${.8+.19*z}"/>`])
  }
 }
 let layer=a=>a.sort((a,b)=>a[0]-b[0]).map(p=>p[1]).join('')
 return `<svg class="helix" viewBox="0 0 500 112" aria-hidden="true"><defs><linearGradient id="cross" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#6778eb"/><stop offset="1" stop-color="#3ac6c3"/></linearGradient>${['#5361eb','#19b7b1'].map((c,i)=>`<radialGradient id="ball${i*2}" cx="32%" cy="24%" r="80%"><stop stop-color="#fff"/><stop offset=".48" stop-color="${i?'#73e5d8':'#9eacff'}"/><stop offset="1" stop-color="${c}"/></radialGradient>`).join('')}</defs>${lines.join('')}${layer(strands)}${layer(dots)}</svg>`
}
