// Paint the cover as continuous ground in plan coordinates. Only the drawing samples
// across seams. The simulation and the hit canvas still use the original tile cells.
const PIXELS_PER_TILE = 24;
const WATER = 0, MARSH = 1, FOREST = 2, MUD = 3, MEADOW = 4, BUILT = 5;
const cover = {water:WATER, marsh:MARSH, forest:FOREST, mud:MUD, sand:MUD, developed:BUILT};
const palette = [
 [[42,75,80],[89,125,120]], // open water
 [[48,76,50],[165,154,83]], // marsh
 [[24,47,38],[74,103,64]],  // swamp woodland
 [[91,81,58],[155,139,100]],
 [[72,83,48],[156,147,88]],
 [[105,101,83],[165,153,126]],
];
const [RIDGE, FLOODED] = [6, 7];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = v => v*v*(3-2*v);
const mix = (a,b,f) => a+(b-a)*f;

function hash(x,y){
 let n = Math.imul(x ^ 0x34583,0x5bd1e995) ^ Math.imul(y ^ 0x7439,0x27d4eb2d);
 n = Math.imul(n ^ (n >>> 15),0x85ebca6b);
 return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

function noise(x,y){
 const a = Math.floor(x), b = Math.floor(y);
 const u = ease(x-a), v = ease(y-b);
 return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
}

export function paintWetland(context, columns, rows, cell, tileSize, {seasonWater}){
 const step = PIXELS_PER_TILE, width = columns*step, height = rows*step;
 const canvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(width,height);
 canvas.width = width;
 canvas.height = height;
 const g = canvas.getContext('2d'), frame = g.createImageData(width,height);
 const cells = Array.from({length:columns*rows},(_,i)=>{
  const {tile, ridge, wet} = cell(i%columns,Math.floor(i/columns));
  const type = tile.type === 'levee' ? tile.underlyingType : tile.type;
  return {kind:cover[type]??MEADOW,ridge,wet:seasonWater&&wet&&['marsh','forest','mud'].includes(type)};
 });
 const weights = new Float32Array(8);
 const shore = [154,142,96], shallows = [130,156,137], ridgeTint = [159,143,88], wetTint = [104,139,122];

 function sample(x,y){
  weights.fill(0);
  // A small displacement leaves every cell centre near its source cover. Interpolation
  // happens between adjacent centres, so sparse ponds and narrow banks can stay visible.
  const dx = .63*(noise(x*.82+20,y*.75)-.5)+.24*(noise(x*2.7,y*2.2+16)-.5);
  const dy = .63*(noise(x*.74,y*.85+90)-.5)+.24*(noise(x*2.2+30,y*2.7)-.5);
  const sx = clamp(x+dx-.5,0,columns-1), sy = clamp(y+dy-.5,0,rows-1);
  const ix = Math.floor(sx), iy = Math.floor(sy);
  const u = ease(sx-ix), v = ease(sy-iy);
  for(let j=0;j<2;j++)for(let k=0;k<2;k++){
   const f = (k?u:1-u)*(j?v:1-v);
   const c = cells[Math.min(rows-1,iy+j)*columns+Math.min(columns-1,ix+k)];
   weights[c.kind] += f;
   weights[RIDGE] += c.ridge*f;
   weights[FLOODED] += c.wet*f;
  }
 }

 for(let py=0;py<height;py++)for(let px=0;px<width;px++){
  const x=(px+.5)/step, y=(py+.5)/step, at=(py*width+px)*4;
  sample(x,y);
  const water=weights[WATER];
  const cloud=noise(x*.25+100,y*.35), brush=noise(x*1.6,y*2.1+150);
  const tone = clamp(.50+1.17*(cloud-.5)+.52*(brush-.5),0,1);
  const grain = (hash(px+1000,py+27)-.5)*mix(26,9,water);
  const streak = (noise(x*.73+44,y*7.1)-.5)*13*water;
  const bank = Math.max(0,1-Math.abs(water-.35)*3.8)*(.42+.46*brush)*(1-weights[BUILT]);
  const shelf = Math.max(0,1-Math.abs(water-.70)*4.5)*(.16+.62*brush)*(1-weights[BUILT]);
  let total = 0;
  for(let kind=0;kind<palette.length;kind++)total+=weights[kind]**1.45;
  for(let c=0;c<3;c++){
   let colour = 0;
   for(let kind=0;kind<palette.length;kind++){
    const [dark,light]=palette[kind];
    colour+=mix(dark[c],light[c],tone)*weights[kind]**1.45/total;
   }
   colour=mix(colour,shore[c],bank);
   colour=mix(colour,shallows[c],shelf);
   colour=mix(colour,ridgeTint[c],weights[RIDGE]*(1-water)*.31);
   colour=mix(colour,wetTint[c],weights[FLOODED]*.21);
   frame.data[at+c]=colour+grain+streak;
  }
  frame.data[at+3]=255;
 }
 g.putImageData(frame,0,0);

 // Long, infrequent highlights leave stretches of open water quiet.
 for(let y=0;y<rows*3;y++)for(let x=0;x<columns*3;x++){
  if(hash(x+311,y+55)<.79)continue;
  const u=(x+hash(x+17,y))/3, v=(y+hash(x,y+7))/3;
  sample(u,v);
  if(weights[WATER]<.84)continue;
  g.fillStyle='rgba(186,205,178,.22)';
  g.fillRect(u*step,v*step,2+hash(x-9,y)*8,.65);
 }

 // Reed strokes follow patches of damp ground and gather along the shallows.
 for(let y=0;y<rows*6;y++)for(let x=0;x<columns*6;x++){
  const u=(x+hash(x,y+131))/6, v=(y+hash(x+331,y))/6;
  sample(u,v);
  const reeds=weights[MARSH]+.28*weights[MUD], bank=weights[WATER]>.06;
  const clump=noise(u*1.24+19,v*1.46);
  if(reeds<.38||hash(x+108,y+91)>(bank?.67:.54)*clump*clump)continue;
  const px=u*step,py=v*step,h=2.5+hash(x+96,y)*5+clump*2;
  g.strokeStyle='rgba(31,58,43,.59)';
  g.lineWidth=.82;
  g.beginPath();
  g.moveTo(px,py);g.quadraticCurveTo(px-.4,py-h*.65,px-1.8,py-h);
  g.moveTo(px,py);g.quadraticCurveTo(px+1.4,py-h*.66,px+3,py-h*.73);
  g.stroke();
  g.strokeStyle='rgba(207,192,112,.72)';
  g.beginPath();
  g.moveTo(px+.5,py-.6);g.quadraticCurveTo(px+.8,py-h*.7,px+1.4,py-h-1);
  g.moveTo(px+.8,py-1);g.quadraticCurveTo(px+2,py-h*.54,px+3.5,py-h*.68);
  g.stroke();
  if(bank&&hash(x+2,y-67)>.77){
   g.fillStyle='rgba(206,184,103,.70)';
   g.fillRect(px+1.1,py-h-1.2,1.4,.9);
  }
 }

 // Overlapping crowns make stands, with breaks and dense edges instead of one stamp per tile.
 const leaves=['#546c47','#849254','#2f543f','#a4a76b','#244438'];
 for(let y=0;y<rows*3;y++)for(let x=0;x<columns*3;x++){
  const u=(x+hash(x-3,y+114))/3, v=(y+hash(x+247,y))/3;
  sample(u,v);
  const grove=noise(u*.39,v*.46+42), forest=weights[FOREST];
  if(forest<.42||hash(x+413,y+82)>forest*(.17+.89*grove))continue;
  const px=u*step, py=v*step, r=3.2+hash(x+14,y-30)*5.1;
  g.fillStyle='rgba(15,34,28,.56)';
  g.beginPath();
  g.ellipse(px+r*.23,py+r*.22,r*1.1,r*.87,0,0,Math.PI*2);
  g.fill();
  for(let k=0;k<21;k++){
   const angle=hash(x+k*131,y+20)*Math.PI*2, radius=Math.sqrt(hash(x+21,y+k*59))*r;
   const lx=px+Math.cos(angle)*radius-.6,ly=py+Math.sin(angle)*radius*.82-.9;
   const dab=1+hash(x-k*43,y+7)*1.65;
   g.fillStyle=leaves[Math.floor(hash(x+12,y+k*29)*leaves.length)];
   g.globalAlpha=.43+hash(x+k*17,y+13)*.48;
   g.fillRect(lx,ly,dab,dab*.72);
  }
  g.globalAlpha=1;
 }
 context.drawImage(canvas,0,0,columns*tileSize,rows*tileSize);
}
