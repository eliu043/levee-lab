// "Designed" plan style: same tiles, same picking, drawn as authored pixel art.
// Every tile keeps its true type at its center; only corners are rounded and
// textures/objects are composed across tiles. Drawing only, no game rules.
import {drawEcologyOverlay} from './ecology-overlay.mjs';
import {leveeConnections} from './levee-art.mjs';
import {tileNoise} from './isometric-view.mjs';

export const ART=8; // art pixels per tile; the 1152×960 canvas shows each art pixel as 4×4
const COLS=36;
export const CLASSES=['water','marsh','forest','meadow','mud','sand','developed','levee','unknown','datacenter'];
const IDX=Object.fromEntries(CLASSES.map((c,i)=>[c,i]));

// Quiet terrain. Accents are reserved for gameplay: yellow = you, red = threat, teal = protection.
export const designedPalette={
 water:'#6c9ca4',shallow:'#7cabad',bankShadow:'#55818a',ripple:'#a4c9c6',lip:'#e3d5a5',sediment:'#b39b6c',
 marsh:'#a7b27b',marshDark:'#8a9862',marshLight:'#c5ca93',
 forest:'#6a8556',canopyLight:'#87a269',canopyDark:'#55703f',forestEdge:'#4b633c',sapling:'#9db277',
 meadow:'#bec08e',meadowDot:'#a8ad7b',mud:'#a4865d',mudDot:'#866a47',sand:'#ddcc99',sandDot:'#c8b482',
 developed:'#d5cdb2',developedDot:'#c5bc9f',levee:'#c6c393',unknown:'#c8c5b5',
 datacenter:'#5e6074',datacenterRoof:'#767890',datacenterEdge:'#3e4052'
};
export const accents={you:'#ffd45c',ink:'#1d2a25',threat:'#cf553c',protect:'#2f8a84',cream:'#fbf5e3'};

export function tileClass(t){if(t.dataCenter)return 'datacenter';return IDX[t.type]!==undefined?t.type:'unknown'}

// Rounds convex tile corners where both edge neighbours share another class.
export function classifyArt(world,art=ART){
 const W=COLS,H=world.tiles.length/W,aw=W*art,ah=H*art,out=new Uint8Array(aw*ah),R=art/2;
 const cls=world.tiles.map(t=>IDX[tileClass(t)]);
 const at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:cls[y*W+x];
 const fixed=c=>c===IDX.datacenter||c===IDX.levee;
 for(let ty=0;ty<H;ty++)for(let tx=0;tx<W;tx++){
  const self=cls[ty*W+tx];
  for(let v=0;v<art;v++)for(let u=0;u<art;u++){
   let c=self;const sx=u<R?-1:1,sy=v<R?-1:1,h=at(tx+sx,ty),vv=at(tx,ty+sy);
   if(h>=0&&h===vv&&h!==self&&!fixed(self)&&!fixed(h)){
    const dx=sx<0?u+.5:art-u-.5,dy=sy<0?v+.5:art-v-.5;
    if(dx<R&&dy<R&&(R-dx)**2+(R-dy)**2>R*R)c=h;
   }
   out[(ty*art+v)*aw+tx*art+u]=c;
  }
 }
 return {classes:out,width:aw,height:ah};
}

export function designedSignature(w){
 return w.tiles.map(t=>[tileClass(t),t.treeAge<3?1:0,t.damaged?1:0,t.flooded?1:0,t.nutria?1:0,t.hyacinth?1:0,t.garden?1:0,t.cropAge>=2?1:0,t.leveeHealth??'',t.elevation>=2.4?1:0,t.sediment??0,t.mappedDefense&&!t.defenseRemoved?1:0,t.drowned?1:0,t.kind==='diversion'?1:0,t.family?.status==='selling'?1:0,t.buyout?1:0].join('')).join('|');
}

const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const mix=(a,b,k)=>a.map((v,i)=>Math.round(v*(1-k)+b[i]*k));
const makeCanvas=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};

function renderBase(world){
 const {classes,width:aw,height:ah}=classifyArt(world);
 const canvas=makeCanvas(aw,ah),g=canvas.getContext('2d'),img=g.createImageData(aw,ah),d=img.data;
 const P=Object.fromEntries(Object.entries(designedPalette).map(([k,v])=>[k,hex(v)]));
 const C=(x,y)=>x<0||y<0||x>=aw||y>=ah?-1:classes[y*aw+x];
 const tileAt=(x,y)=>world.tiles[Math.floor(y/ART)*COLS+Math.floor(x/ART)];
 const WATER=IDX.water,FOREST=IDX.forest,DC=IDX.datacenter;
 const isLand=c=>c>=0&&c!==WATER;

 // Canopy: large overlapping puffs on a jittered lattice, drawn top to bottom so each lower
 // puff tucks under the one above. Lit from the upper left; clipped to forest pixels.
 const canopy=new Uint8Array(aw*ah),sp=6;
 for(let gy=-1;gy<=ah/sp+1;gy++)for(let gx=-1;gx<=aw/sp+1;gx++){
  const n=tileNoise(gx,gy,7),cx=gx*sp+(n%3)+(gy&1?3:0),cy=gy*sp+((n>>2)%2);
  for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
   const x=cx+dx,y=cy+dy,r=Math.hypot(dx,dy*1.1);if(x<0||y<0||x>=aw||y>=ah||r>3.6)continue;
   canopy[y*aw+x]=r>2.7&&dy>=1?2:(dy<=-1&&dx<=0&&r>=1.2&&r<=2.8)?1:3;
  }
 }
 // Marsh: reed tufts (three short stems with a pale tip) rather than per-pixel noise.
 const reeds=new Uint8Array(aw*ah);
 for(let gy=0;gy<=ah/4;gy++)for(let gx=0;gx<=aw/4;gx++){
  const n=tileNoise(gx,gy,9);if(n%3===0)continue;const bx=gx*4+(n%3),by=gy*4+((n>>3)%3)+2;
  for(const [dx,top] of [[-1,1],[0,0],[1,1]])for(let y=by-2+top;y<=by;y++){const x=bx+dx;if(x>=0&&y>=0&&x<aw&&y<ah)reeds[y*aw+x]=y===by-2+top?1:2}
 }
 const shallow=new Uint8Array(aw*ah);
 for(let y=0;y<ah;y++)for(let x=0;x<aw;x++){
  if(C(x,y)!==WATER)continue;
  outer:for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(isLand(C(x+dx,y+dy))){shallow[y*aw+x]=1;break outer}
 }

 for(let y=0;y<ah;y++)for(let x=0;x<aw;x++){
  const k=y*aw+x,c=classes[k],t=tileAt(x,y),h=tileNoise(x,y,3);let col;
  const touchesWater=c!==WATER&&[C(x+1,y),C(x-1,y),C(x,y+1),C(x,y-1)].includes(WATER);
  switch(CLASSES[c]){
   case 'water':
    col=isLand(C(x,y-1))?P.bankShadow:shallow[k]?P.shallow:P.water;
    if(!shallow[k]&&tileNoise(x,y,11)%53===0)col=P.ripple;
    if(!shallow[k]&&tileNoise(x-1,y,11)%53===0&&C(x-1,y)===WATER)col=P.ripple;
    if(!shallow[k]&&tileNoise(x-2,y,11)%53===0&&C(x-2,y)===WATER)col=P.ripple;
    if(t.sediment&&h%Math.max(3,9-t.sediment)===0)col=P.sediment;
    break;
   case 'forest':
    if(t.treeAge<3)col=h%5===0?P.canopyLight:P.sapling;
    else col=canopy[k]===1?P.canopyLight:canopy[k]===2?P.canopyDark:P.forest;
    if(isLand(C(x,y+1))&&C(x,y+1)!==FOREST)col=P.forestEdge;
    break;
   case 'marsh':
    col=reeds[k]===1?P.marshLight:reeds[k]===2?P.marshDark:P.marsh;break;
   case 'meadow':col=h%13===0?P.meadowDot:P.meadow;break;
   case 'mud':col=h%7===0?P.mudDot:P.mud;break;
   case 'sand':col=h%9===0?P.sandDot:P.sand;break;
   case 'developed':col=h%17===0?P.developedDot:P.developed;break;
   case 'levee':col=P.levee;break;
   case 'datacenter':
    col=[C(x+1,y),C(x-1,y),C(x,y+1),C(x,y-1)].some(n=>n!==DC)?P.datacenterEdge:y%3===0?P.datacenterRoof:P.datacenter;break;
   default:col=P.unknown;
  }
  if(touchesWater&&c!==DC)col=P.lip;
  if(t.flooded&&c!==WATER)col=(x-y+64)%6===0&&y%3!==0?mix(col,P.ripple,.6):mix(col,P.water,.25);
  d[k*4]=col[0];d[k*4+1]=col[1];d[k*4+2]=col[2];d[k*4+3]=255;
 }
 g.putImageData(img,0,0);

 const px=(x,y,color,w=1,h=1)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const line=(a,b,size,color)=>{const steps=Math.max(1,Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y)));for(let s=0;s<=steps;s++)px(Math.round(a.x+(b.x-a.x)*s/steps-(size-1)/2),Math.round(a.y+(b.y-a.y)*s/steps-(size-1)/2),color,size,size)};

 for(let i=0;i<world.tiles.length;i++){
  const t=world.tiles[i],n=tileNoise(t.x,t.y),ox=t.x*ART,oy=t.y*ART;
  if(t.type==='developed'&&!t.dataCenter){
   const homes=[[1+n%2,1]];if(n%3===0)homes.push([4,4-(n>>3)%2]);
   for(const [hx,hy] of homes)house(px,ox+hx,oy+hy,t.elevation>=2.4,t.damaged);
  }
  if(t.garden){for(let r=0;r<3;r++)px(ox+1,oy+2+r*2,'#6f8f55',6,1);if(t.cropAge>=2)for(let r=0;r<3;r++)px(ox+2+r*2,oy+1+r*2,'#ddb663')}
  if(t.hyacinth)for(const [hx,hy] of [[2,2],[5,3],[3,5]]){px(ox+hx,oy+hy,'#5f8d50',2,1);px(ox+hx,oy+hy-1,'#8c6bb5')}
  if(t.nutria){px(ox+2,oy+4,'#6b4f3a',3,2);px(ox+5,oy+5,'#8a6d55',2,1);px(ox+2,oy+4,'#4a3628')}
  // A family's house for sale: a post and a white sign with a red band.
  if(t.family?.status==='selling'&&t.type==='developed'){px(ox+1,oy+5,'#3f3326',4,3);px(ox+2,oy+5,'#f4efe2',2,1);px(ox+2,oy+6,'#c0503a',2,1);px(ox+1,oy+7,'#3f3326',1,1)}
  // A bought-out lot: the old slab left in open ground.
  if(t.buyout&&t.type!=='developed'){px(ox+2,oy+2,'#b8b2a2',4,1);px(ox+2,oy+5,'#b8b2a2',4,1);px(ox+2,oy+2,'#b8b2a2',1,4);px(ox+5,oy+2,'#b8b2a2',1,4)}
  // Drowned marsh: dead reed stubs standing in open water.
  if(t.drowned&&t.type==='water')for(const [sx,sy] of [[1+n%2,2],[4,1+(n>>2)%2],[3,5],[6,4+(n>>4)%2]]){px(ox+sx,oy+sy,'#6d5a3c',1,2);px(ox+sx,oy+sy-1,'#a8916a')}
  // Sediment diversion: a gated opening with outflow chevrons.
  if(t.kind==='diversion'&&t.type==='water'){px(ox,oy,'#ede1b5',2,ART);px(ox+ART-2,oy,'#ede1b5',2,ART);px(ox,oy,'#77794d',ART,1);for(const [dx,dy] of [[-1,-1],[0,0],[-1,1]])for(const k of [2,5])px(ox+k+dx+1,oy+ART/2+dy,'#f1f3e6')}
 }
 // Embankments: one continuous raised ridge across tiles.
 const defense=world.tiles.flatMap((t,i)=>t.type==='levee'||(t.mappedDefense&&!t.defenseRemoved)?[i]:[]);
 const segs=i=>{const t=world.tiles[i],c={x:t.x*ART+ART/2,y:t.y*ART+ART/2};return [c,leveeConnections(world,i).map(([dx,dy])=>({x:c.x+dx*ART/2,y:c.y+dy*ART/2}))]};
 for(const [size,color,off,levee] of [[3,'#77794d',1,true],[2,'#b6b981',0,true],[1,'#ede1b5',-1,true],[1,'#a8894e',0,false]])
  for(const i of defense){const t=world.tiles[i];if((t.type==='levee')!==levee)continue;const [c,ends]=segs(i);for(const e of ends)line({x:c.x,y:c.y+off},{x:e.x,y:e.y+off},size,color)}
 for(const i of defense){const t=world.tiles[i];if(t.type!=='levee'||!(t.leveeHealth<3))continue;const cx=t.x*ART+ART/2,cy=t.y*ART+ART/2;px(cx-1,cy-1,'#8f6e48',2,2);if(t.leveeHealth===1)px(cx-1,cy,'#5c4a34',2,1)}
 // Water sources as landmarks: inflow chevrons instead of letters.
 const H=world.tiles.length/COLS;
 for(const [list,color] of [[world.freshSources??[],'#f1f3e6'],[world.coastalSources??[],'#2e5b66']])for(const i of list){
  const t=world.tiles[i];if(t.type!=='water'||(t.x+t.y)%2)continue;const cx=t.x*ART+ART/2,cy=t.y*ART+ART/2,dir=t.y<H/2?1:-1;
  for(const [dx,dy] of [[-2,-1],[-1,0],[0,1],[1,0],[2,-1]])px(cx+dx,cy+dy*dir,color);
 }
 return canvas;
}

function house(px,x,y,raised,damaged){
 if(raised){y-=1;px(x,y+4,'#7a6a52');px(x+3,y+4,'#7a6a52')}
 px(x+1,y,damaged?'#7d6a5f':'#c47a55',2,1);px(x,y+1,damaged?'#6a5a51':'#a95e44',4,1);
 px(x,y+2,'#efe5cb',4,2);px(x+1,y+3,'#5f8792');px(x+4,y+1,'#b9b196',1,3);
 if(damaged)px(x+2,y+1,'#efe5cb');
}

let cache=null;
export function drawDesigned(g,world,width,height,{layer='land',sediment=null,risk=[],showRisk=true,selected=-1,valid=true,eligibleTiles=[],restorationSites=null,proposalTiles=[],housingTiles=[],lastActionTiles=[],comparison=null,ecology=null,ecologySpecies='foodweb'}={}){
 const sig=designedSignature(world);
 if(!cache||cache.sig!==sig||cache.world!==world)cache={sig,world,canvas:renderBase(world)};
 g.clearRect(0,0,width,height);g.imageSmoothingEnabled=false;g.drawImage(cache.canvas,0,0,width,height);
 const u=width/(COLS*ART),size=width/COLS;
 const fr=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x*u,y*u,w*u,h*u)};
 const T=i=>world.tiles[i],org=i=>({x:T(i).x*ART,y:T(i).y*ART});
 const frame=(i,inset,thick,color)=>{const {x,y}=org(i),s=ART-inset*2;fr(x+inset,y+inset,s,thick,color);fr(x+inset,y+ART-inset-thick,s,thick,color);fr(x+inset,y+inset,thick,s,color);fr(x+ART-inset-thick,y+inset,thick,s,color)};
 const corners=(i,color)=>{const {x,y}=org(i);for(const [cx,cy,sx,sy] of [[x,y,1,1],[x+ART-1,y,-1,1],[x,y+ART-1,1,-1],[x+ART-1,y+ART-1,-1,-1]]){fr(Math.min(cx,cx+sx),cy,2,1,color);fr(cx,Math.min(cy,cy+sy),1,2,color)}};

 if(layer==='salt'){
  g.fillStyle='#f3efe080';g.fillRect(0,0,width,height);
  for(const t of world.tiles){if(t.type!=='water')continue;const x=t.x*ART+2,y=t.y*ART+2,c='#2f5868';
   if(t.salt==='salty')fr(x,y,4,4,c);else{fr(x,y,4,1,c);fr(x,y+3,4,1,c);fr(x,y,1,4,c);fr(x+3,y,1,4,c);if(t.salt==='brackish')fr(x,y,2,4,c)}}
 }
 if(layer==='sediment'&&sediment){
  g.fillStyle='#f3efe059';g.fillRect(0,0,width,height);
  g.globalAlpha=.4;for(const i of sediment.reach){const {x,y}=org(i);fr(x,y,ART,ART,accents.protect)}g.globalAlpha=1;
  for(const i of sediment.starved){const {x,y}=org(i);for(let k=0;k<ART;k+=2)for(let m=(k/2)%2;m<ART;m+=4)fr(x+m,y+k,1,1,accents.threat)}
 }
 if(layer==='ecology')drawEcologyOverlay(g,world,ecology,ecologySpecies,t=>({x:(t.x+.5)*size,y:(t.y+.5)*size}),{size});
 else if(ecology)for(const t of world.tiles){const i=t.y*COLS+t.x;if(!ecology.feeding[i]||tileNoise(t.x,t.y)%3)continue;const x=t.x*ART+4,y=t.y*ART+3;
  fr(x,y,2,2,'#f7f3e6');fr(x+2,y-1,1,2,'#f7f3e6');fr(x+3,y-1,1,1,'#e0b44a');fr(x,y+2,1,1,'#3d3a32');fr(x+1,y+2,1,1,'#3d3a32')}

 if(showRisk){g.globalAlpha=.22;for(const i of risk){const {x,y}=org(i);fr(x,y,ART,ART,accents.threat)}g.globalAlpha=1}
 for(const t of world.tiles)if(t.nutria||t.hyacinth||t.damaged){const x=t.x*ART+ART-3,y=t.y*ART;fr(x-1,y,4,4,accents.ink);fr(x,y+1,2,2,accents.threat)}
 // Footprints are outlined as one shape: only edges that face outside the set are drawn.
 const outline=(tiles,dashed)=>{const set=new Set(tiles);for(const i of tiles){const {x,y}=org(i),t=T(i);
  for(const [nx,ny,ex,ey,w,h] of [[0,-1,0,0,ART,1],[0,1,0,ART-1,ART,1],[-1,0,0,0,1,ART],[1,0,ART-1,0,1,ART]]){
   if(set.has((t.y+ny)*COLS+t.x+nx)&&t.x+nx>=0&&t.x+nx<COLS)continue;
   if(!dashed){fr(x+ex,y+ey,w,h,accents.ink);continue}
   for(let k=0;k<ART;k+=3)fr(x+ex+(w>1?k:0),y+ey+(h>1?k:0),w>1?2:1,h>1?2:1,accents.threat)}}};
 outline(housingTiles,true);
 if(proposalTiles.length){g.globalAlpha=.18;for(const i of proposalTiles){const {x,y}=org(i);fr(x,y,ART,ART,accents.threat)}g.globalAlpha=1;
  const set=new Set(proposalTiles);for(const i of proposalTiles){const {x,y}=org(i),t=T(i);
   for(const [nx,ny,ex,ey,w,h] of [[0,-1,0,0,ART,1],[0,1,0,ART-1,ART,1],[-1,0,0,0,1,ART],[1,0,ART-1,0,1,ART]])if(!set.has((t.y+ny)*COLS+t.x+nx)||t.x+nx<0||t.x+nx>=COLS)fr(x+ex,y+ey,w,h,accents.threat)}}
 if(comparison){
  g.globalAlpha=.45;for(const i of comparison.exposedGround){const {x,y}=org(i);fr(x,y,ART,ART,accents.threat)}
  for(const i of comparison.protectedGround){const {x,y}=org(i);fr(x,y,ART,ART,accents.protect)}g.globalAlpha=1;
  for(const i of comparison.exposedDevelopment){const {x,y}=org(i);fr(x+2,y+2,4,4,accents.threat);fr(x+3.5,y+2.5,1,2,accents.cream);fr(x+3.5,y+5,1,.5,accents.cream)}
 }
 for(const i of eligibleTiles){const {x,y}=org(i);fr(x+2,y+1.5,4,5,accents.ink);fr(x+1.5,y+2,5,4,accents.ink);fr(x+2.5,y+2.5,3,3,accents.you)}
 if(restorationSites)for(const [i,site] of restorationSites){
  const {x,y}=org(i);
  fr(x+1,y+1,6,6,accents.ink);
  if(site.counts){
   fr(x+1.75,y+1.75,4.5,4.5,'#08776a');fr(x+2,y+3.5,4,1,'#fffaf0');fr(x+3.5,y+2,1,4,'#fffaf0');
  }else{
   fr(x+2,y+2,4,4,'#ffe5a3');fr(x+3,y+3,2,2,accents.ink);
  }
 }
 for(const i of lastActionTiles)corners(i,accents.you);
 if(selected>=0){frame(selected,-.5,1.5,accents.ink);frame(selected,0,.75,valid?accents.you:accents.threat)}
}

// Legend swatches: a tiny sample landscape rendered by the same base renderer, so the key
// always matches the map. Each sample is a 36×3 strip; the swatch crops 2×2 tiles from it.
const SWATCHES={
 water:()=>'water',
 shore:x=>x<2?'water':'marsh',
 marsh:()=>'marsh',
 forest:()=>'forest',
 flooded:()=>({type:'forest',flooded:true}),
 developed:()=>'developed',
 datacenter:()=>({type:'developed',dataCenter:true}),
 levee:(x,y)=>y===1?'levee':'marsh',
 hyacinth:()=>({type:'water',hyacinth:true}),
 nutria:()=>({type:'marsh',nutria:true}),
 drowned:()=>({type:'water',drowned:true}),
 forsale:()=>({type:'developed',damaged:true,family:{status:'selling'}}),
 buyout:()=>({type:'meadow',buyout:true}),
 diversion:(x,y)=>x===1&&y===0?{type:'water',kind:'diversion'}:x===1?'water':'marsh',
 inflow:()=>'water'
};
export const designedLegendItems=[['water','Water'],['shore','Shoreline'],['marsh','Marsh'],['forest','Forest'],['flooded','Flooded ground'],['developed','Development'],['datacenter','Data center'],['levee','Levee'],['hyacinth','Hyacinth'],['nutria','Nutria'],['drowned','Drowned marsh'],['forsale','House for sale'],['buyout','Bought-out lot'],['diversion','Sediment diversion'],['inflow','Water source inflow']];
export function drawDesignedSwatch(target,key){
 const spec=SWATCHES[key];if(!spec)return;
 const tiles=[];for(let y=0;y<3;y++)for(let x=0;x<COLS;x++){const v=spec(x,y),base=typeof v==='string'?{type:v}:v;tiles.push({x,y,treeAge:9,leveeHealth:3,elevation:1,...base})}
 const world={tiles,freshSources:key==='inflow'?tiles.flatMap((t,i)=>t.y===0?[i]:[]):[],coastalSources:[]};
 const art=renderBase(world),g=target.getContext('2d');
 g.clearRect(0,0,target.width,target.height);g.imageSmoothingEnabled=false;
 g.drawImage(art,ART,0,ART*2,ART*2,0,0,target.width,target.height);
}
