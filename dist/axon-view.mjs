// The axon: the plan lifted by elevation, with the winter high water as a sheet at its true height.
// Over wetland the sheet is pale (marsh is meant to flood); on ground that should be dry it darkens
// with depth, and homes it reaches get red roofs. "In 30 years" draws the projected map instead, with
// the sea 0.27 m higher and the marsh that drowned on the way. Heights are exaggerated and measured from
// SECTION.base, as in the section. Same contract as drawField; also answers picking (axonIndex) and
// where a tile sits on screen (axonPoint), so the game's card and clicks follow the drawing.
// The board turns in quarter steps (rotation 0–3): the drawing works on a screen grid, and every
// lookup goes through the turn to the world tile beneath it. A lens recolours the ground with one
// reading; homes are single white gables, coloured by when the winter water reaches them.
import {households,WINTER_LEVEL,WIDTH,HEIGHT,project,LEVEE_CREST,MARSH_HEIGHT,GAME_PER_METRE,GROUND_METRES,levelText,depthText} from './island-model.mjs';
import {drawEcologyOverlay} from './ecology-overlay.mjs';
import {leveeConnections,leveeSkeleton} from './levee-art.mjs';
import {cellBeads,fieldPalette as P,accents,band,isDefense} from './field-view.mjs';
import {designedSignature} from './designed-view.mjs';
import {surge} from './water-path.mjs';
import {bed} from './marsh-resilience.mjs';
import {SECTION} from './section-view.mjs';
import {naturalLevees,ridgeWeight,ridgeCurve,ridgeLabel,ridgeLabelCells,RIDGE} from './natural-levee.mjs';
import {landscapeGround,landscapeMarks,landscapeShore,landscapeCanopy,landscapeHouseShadow,landscapeHouseElevation} from './axon-landscape.mjs';
import {paintWetland} from './painted-wetland.mjs';

const EARTH='#d9c9a3';
const wetland=t=>t.type==='marsh'||t.type==='water'||t.type==='mud'||(t.type==='forest'&&t.elevation<1.5);
// The ground is one continuous surface, not a column per tile: each tile keeps its own height at its
// centre and slopes to the shared height at each corner (the mean of the tiles that meet there), so a
// town 20 cm above the marsh reads as a gentle rise rather than a box. A levee is a narrow embankment
// along the line the plan draws, standing on natural ground; every standing levee holds in the model,
// so all are drawn to one crest just over the 30-year water. A home raised on piers stands on posts.
// Stepped terrain: each tile is a flat terrace at its height, floored to 10 cm, with a riser down to
// any lower neighbour in front, like a chipboard contour model. Set TERRAIN to 'smooth' for the
// triangulated surface instead. Floored, so the water drawn on a wet tile is never hidden under it.
// TERRAIN 'datum' (the default) lays all ground on one flat plane and draws what stands on it from
// its own ground: water as its depth, homes, and levees at their surveyed crest. Ground height is then
// read from contour lines, every 25 cm, with a heavier line each metre. Exaggerating the ground itself
// put homes on plinths that competed with the levees.
const TERRAIN='datum',STEP=.1,CONTOUR=.25*GAME_PER_METRE,SLAB=.35,MAX_RISE=5.5;
export const usesLandscapeArt=(world,layer,lens)=>TERRAIN==='datum'&&world?.placeId==='preserve'&&!lens&&(!layer||layer==='land');
// Vertical exaggeration, in tile widths per game unit (a tile is about 309 m across; a metre is about
// 2.2 game units). Homes are drawn at a fixed on-screen size whatever this is.
// Man-made levees are drawn as what they are on the ground here: straight, vertical-faced walls
// (LEVEE_FORM 'wall'), against the soft natural levee. 'embankment' draws hachured earth slopes instead.
const LEVEE_FORM='wall';
const RELIEF=.13,HOME_WALL=.27/RELIEF,HOME_ROOF=.234/RELIEF;
const metresToGame=m=>MARSH_HEIGHT+(m-GROUND_METRES.marsh)*GAME_PER_METRE;
const surface=t=>t.type==='water'?SECTION.base:Math.max(SECTION.base,bed(t));
const hex=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));
const shade=(h,f)=>{const [r,g,b]=hex(h);return `rgb(${Math.round(r*f)},${Math.round(g*f)},${Math.round(b*f)})`};

// The turn: screen grid size, world tile at a screen cell, screen cell of a world tile, and a
// world step (dx,dy) as a screen step.
export function turn(rotation=0){
 const r=((rotation%4)+4)%4,SW=r%2?HEIGHT:WIDTH,SH=r%2?WIDTH:HEIGHT;
 const toWorld=(sx,sy)=>r===0?[sx,sy]:r===1?[sy,HEIGHT-1-sx]:r===2?[WIDTH-1-sx,HEIGHT-1-sy]:[WIDTH-1-sy,sx];
 const toScreen=(wx,wy)=>r===0?[wx,wy]:r===1?[HEIGHT-1-wy,wx]:r===2?[WIDTH-1-wx,HEIGHT-1-wy]:[wy,WIDTH-1-wx];
 const step=(dx,dy)=>(r===0?[dx,dy]:r===1?[-dy,dx]:r===2?[-dx,-dy]:[dy,-dx]).map(v=>v||0);
 return {r,SW,SH,toWorld,toScreen,step};
}
function geometry(width,height,rotation,projection){
 const {SW,SH}=turn(rotation);
 const elevation=projection==='elevation-oblique',uprightPlan=projection==='upright-plan';
 // Keep the same ground area per tile and vertical scale for the comparison.
 const across=elevation?1.25:1,shear=uprightPlan?0:elevation?-.48:-1;
 const riseX=uprightPlan||elevation?0:.5,riseY=uprightPlan?1:elevation?.8:.5;
 const A=(width-24)/(SW+SH),Zs=A*RELIEF,lift=(TERRAIN==='datum'?MAX_RISE:LEVEE_CREST-SECTION.base)*Zs+A*1.2;
 const used=(SW*riseX+SH*riseY)*A+lift;
 const usedWidth=(SW*across-SH*shear)*A;
 const ox=(width-usedWidth)/2-SH*shear*A,oy=Math.max(12,(height-used)/2)+lift;
 const Q=(x,y,z)=>[ox+(x*across+y*shear)*A,oy+(x*riseX+y*riseY)*A-(z-SECTION.base)*Zs];
 const frontDepth=(x,y)=>y-x*shear/across;
 return {A,Zs,Q,frontDepth};
}
// Winter water depth on a log ramp, white to deep blue, so a few centimetres still show.
const DEPTH_RAMP=['#deebf7','#9ecae1','#4292c6','#2171b5','#08519c','#08306b'];
const colourForDepth=(d,palette)=>{const f=Math.max(0,Math.min(1,Math.log1p(d/.05)/Math.log1p(1.5/.05)))*(palette.length-1),a=Math.floor(f),b=Math.min(a+1,palette.length-1);return mixHex(palette[a],palette[b],f-a)};
export const depthColour=d=>colourForDepth(d,DEPTH_RAMP);
const mixHex=(a,b,f)=>{const A=hex(a),B=hex(b);return '#'+A.map((v,k)=>Math.round(v*(1-f)+B[k]*f).toString(16).padStart(2,'0')).join('')};
// Home colours by risk: the water reaches it this winter, within 30 years, or not at all.
export const HOME_RISK={now:'#ff4f5e',later:'#ffa3ae',dry:'#c9c6bd'};

const makeCanvas=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
let cache=null;

function build(world,width,height,future,now,rotation,lens,scale,landscapeArt,projection,painterly){
 const view=future?project(world):null,w=view?view.world:world,level=now?(world.forecast?.level??WINTER_LEVEL):WINTER_LEVEL+(view?view.rise:0);
 const uprightPlan=projection==='upright-plan';
 const {heads}=surge(w,level),geo=geometry(width,height,rotation,projection),{A,Q,frontDepth}=geo,R=turn(rotation),{SW,SH}=R;
 const later=new Set(future?[]:project(world).exposed);
 const flat=TERRAIN!=='smooth',datum=TERRAIN==='datum',canvas=makeCanvas(Math.round(width*scale),Math.round(height*scale)),g=canvas.getContext('2d'),hit=makeCanvas(width,height),h=hit.getContext('2d',{willReadFrequently:true});
 g.setTransform(scale,0,0,scale,0,0);g.fillStyle=P.paper;g.fillRect(0,0,width,height);
 const path=(ctx,pts)=>{ctx.beginPath();pts.forEach(([x,y],k)=>k?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()};
 const poly=(ctx,pts,fill,alpha=1)=>{ctx.globalAlpha=alpha;ctx.fillStyle=fill;path(ctx,pts);ctx.fill();ctx.globalAlpha=1};
 // Section poché: diagonal hatch over a cut face, clipped to it.
 const hatch=(pts,colour,gap=2.2)=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  g.save();path(g,pts);g.clip();g.strokeStyle=colour;g.lineWidth=.45;g.beginPath();
  for(let k=Math.floor((x0+y0)/gap)*gap;k<x1+y1;k+=gap){g.moveTo(k-y0,y0);g.lineTo(k-y1,y1)}g.stroke();g.restore()};
 // Screen cell → world tile index (or -1 off the board); world tile → screen cell.
 const at=(x,y)=>{if(x<0||y<0||x>=SW||y>=SH)return -1;const [wx,wy]=R.toWorld(x,y);return wy*WIDTH+wx};
 const pos=w.tiles.map(t=>R.toScreen(t.x,t.y));
 const depthLens=lens?.key==='depth',depthPalette=depthLens?lens.palette:undefined,ridges=naturalLevees(w);
 const wetAt=j=>j>=0&&Number.isFinite(heads[j])&&!isDefense(w.tiles[j])&&heads[j]>surface(w.tiles[j])+1e-9;
 const order=w.tiles.map((_,i)=>i).sort((a,b)=>frontDepth(...pos[a])-frontDepth(...pos[b])||pos[a][0]-pos[b][0]);
 const tops=new Array(w.tiles.length),wetHomes=new Set(),W1=SW+1;
 let ground=w.tiles.map((t,i)=>{if(!isDefense(t))return surface(t);const [x,y]=pos[i];
  const n=[at(x-1,y),at(x+1,y),at(x,y-1),at(x,y+1)].filter(j=>j>=0&&!isDefense(w.tiles[j])&&w.tiles[j].type!=='water');
  return n.length?(TERRAIN==='stepped'?Math.min(...n.map(j=>surface(w.tiles[j]))):n.reduce((a,j)=>a+surface(w.tiles[j]),0)/n.length):MARSH_HEIGHT});
 if(flat&&!datum)ground=ground.map(z=>Math.max(SECTION.base,Math.floor(z/STEP+1e-6)*STEP));
 // On the datum every tile's ground is drawn at the base; water stands at its depth above it.
 const trueGround=ground;
 if(datum)ground=ground.map(()=>SECTION.base);
 const hz=datum?heads.map((hd,j)=>Number.isFinite(hd)?SECTION.base+Math.max(0,hd-surface(w.tiles[j])):hd):heads;
 const corner=new Float64Array(W1*(SH+1));
 for(let cy=0;cy<=SH;cy++)for(let cx=0;cx<=SW;cx++){let sum=0,n=0;for(const [dx,dy] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const j=at(cx+dx,cy+dy);if(j>=0){sum+=ground[j];n++}}corner[cy*W1+cx]=sum/n}
 const C=(cx,cy)=>corner[cy*W1+cx];
 const zAt=(i,u,v)=>{if(flat)return ground[i];const c=ground[i],[x,y]=pos[i],nw=C(x,y),ne=C(x+1,y),se=C(x+1,y+1),sw=C(x,y+1);
  let a,b,za,zb;if(v<=u&&v<=1-u){a=[0,0];b=[1,0];za=nw;zb=ne}else if(v>=u&&v>=1-u){a=[1,1];b=[0,1];za=se;zb=sw}else if(u<v){a=[0,1];b=[0,0];za=sw;zb=nw}else{a=[1,0];b=[1,1];za=ne;zb=se}
  const d=(b[1]-.5)*(a[0]-.5)-(b[0]-.5)*(a[1]-.5),la=((b[1]-.5)*(u-.5)-(b[0]-.5)*(v-.5))/d,lb=((.5-a[1])*(u-.5)+(a[0]-.5)*(v-.5))/d;
  return c+la*(za-c)+lb*(zb-c)};
 const lit=(fill,z1,z2,z3,p1,p2,p3)=>{
  const ux=p2[0]-p1[0],uy=p2[1]-p1[1],uz=z2-z1,vx=p3[0]-p1[0],vy=p3[1]-p1[1],vz=z3-z1,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const k=Math.max(.82,Math.min(1.08,1+(-nx-ny)/Math.abs(nz||1)*.12));return shade(fill,k)};
 const levees=w.tiles.map((t,i)=>isDefense(t)?leveeConnections(w,i,WIDTH).map(([dx,dy])=>R.step(dx,dy)):null);
 // Levee crests are surveyed (the highest lidar return in the cell), smoothed along the line with a
 // median of the cells within two steps, so a cell where the survey missed the crest (a floodwall, a
 // canal gate) takes its neighbours' height. Fixed: the water rising in the 30-year view does not
 // raise them. Never drawn below the 30-year water, since every standing levee holds in the model.
 const surveyed=w.tiles.map(t=>isDefense(t)?(t.ground?.max!=null?metresToGame(t.ground.max):LEVEE_CREST):null);
 let crestZ=w.tiles.map((t,i)=>{if(!isDefense(t))return null;const [x,y]=pos[i],n=[];
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const j=at(x+dx,y+dy);if(j>=0&&surveyed[j]!=null)n.push(surveyed[j])}
  n.sort((p,q)=>p-q);const crest=Math.max(LEVEE_CREST,n[n.length>>1]);
  return crest});
 // On the datum the embankment is drawn by its height above the ground it stands on, smoothed the same
 // way, so the crest doesn't jump where the ground beside one cell is lower than beside the next.
 if(datum){const rise=crestZ.map((z,i)=>z==null?null:z-trueGround[i]);
  crestZ=rise.map((r,i)=>{if(r==null)return null;const [x,y]=pos[i],n=[];for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const j=at(x+dx,y+dy);if(j>=0&&rise[j]!=null)n.push(rise[j])}
   n.sort((p,q)=>p-q);return SECTION.base+Math.min(MAX_RISE,n[n.length>>1])})}
 // Embankments follow the levee's centreline (leveeSkeleton): one continuous ridge per run, mitred at
 // bends, cut into halves at each cell boundary so each half is drawn with the cell it stands on.
 const wall=LEVEE_FORM==='wall',hw=wall?.06:.07,toe=wall?.06:.34,pieces=new Map(),gzAt=(px,py)=>{const tx=Math.min(SW-1,Math.max(0,Math.floor(px))),ty=Math.min(SH-1,Math.max(0,Math.floor(py)));return zAt(at(tx,ty),Math.min(1,Math.max(0,px-tx)),Math.min(1,Math.max(0,py-ty)))};
 {const {lines,out}=leveeSkeleton(w,WIDTH,isDefense);
  for(const line of lines){
   let V=line.map(j=>({x:pos[j][0]+.5,y:pos[j][1]+.5,z:crestZ[j],tile:j}));
   const ext=(j,end)=>{const o=out.get(j);if(!o)return null;const [dx,dy]=R.step(...o);return {x:end.x+dx*.5,y:end.y+dy*.5,z:end.z,tile:j}};
   if(V.length===1){const j=line[0],o=ext(j,V[0]);if(o)V=[...V,o];else{
    // A lone cell: a short mound pointing at the nearest levee cell beyond the gap, if any.
    let d=[1,0];for(let r=2;r<=3&&d[0]===1&&d[1]===0;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const k=at(pos[j][0]+dx,pos[j][1]+dy);if(k>=0&&k!==j&&isDefense(w.tiles[k])){const L=Math.hypot(dx,dy);d=[dx/L,dy/L]}}
    V=[{...V[0],x:V[0].x-d[0]*.3,y:V[0].y-d[1]*.3},{...V[0],x:V[0].x+d[0]*.3,y:V[0].y+d[1]*.3}]}}
   else{const a=ext(line[0],V[0]),b=ext(line.at(-1),V.at(-1));if(a)V.unshift(a);if(b)V.push(b)}
   const dir=(p,q)=>{const L=Math.hypot(q.x-p.x,q.y-p.y)||1;return [(q.x-p.x)/L,(q.y-p.y)/L]};
   const miter=V.map((v,k)=>{const d0=k?dir(V[k-1],v):null,d1=k<V.length-1?dir(v,V[k+1]):null,d=d0&&d1?[d0[0]+d1[0],d0[1]+d1[1]]:(d0??d1),L=Math.hypot(...d)||1,t=[d[0]/L,d[1]/L],n=[-t[1],t[0]],ref=d1??d0,sc=1/Math.max(.5,Math.abs(n[0]*-ref[1]+n[1]*ref[0]));return [n[0]*sc,n[1]*sc]});
   let run=0;
   for(let k=0;k<V.length-1;k++){const p=V[k],q=V[k+1],[tx,ty]=dir(p,q),n=[-ty,tx],L=Math.hypot(q.x-p.x,q.y-p.y),m={x:(p.x+q.x)/2,y:(p.y+q.y)/2,z:(p.z+q.z)/2};
    const add=(tile,piece)=>{(pieces.get(tile)??pieces.set(tile,[]).get(tile)).push(piece)};
    const front=frontDepth(...n)>=0?1:-1;
    add(p.tile,{a:p,b:m,na:miter[k],nb:n,s0:run,L:L/2,front});
    add(q.tile,{a:m,b:q,na:n,nb:miter[k+1],s0:run+L/2,L:L/2,front});run+=L}
  }}
 // One half-segment of embankment: both slopes (hachured, long and short ticks down the fall line, as a
 // plan draws an embankment), then the crest. The ticks keep one spacing along the whole run.
 const embank=({a,b,na,nb,s0,L,front},id)=>{
  const P3=(v,nv,off,z)=>{const px=v.x+nv[0]*off,py=v.y+nv[1]*off;return Q(px,py,z??gzAt(px,py))};
  // A wall: two vertical faces from the crest straight down to the ground, the lit one in front, with
  // the joints between its panels; then a flat cap with the ink line along it.
  if(wall){for(const sg of [-front,front]){const k=sg*hw,pts=[P3(a,na,k,a.z),P3(b,nb,k,b.z),P3(b,nb,k),P3(a,na,k)];
    const n=[(na[0]+nb[0])/2,(na[1]+nb[1])/2],facing=sg*frontDepth(...n),fill=facing>0?(Math.abs(n[0])>Math.abs(n[1])?'#bdb7a8':'#aaa496'):'#d3cdbf';
    poly(g,pts,fill);poly(h,pts,id);if(facing<=0)continue;
    g.strokeStyle=shade(fill,.8);g.lineWidth=.45;g.beginPath();const gap=.2;
    for(let m=Math.ceil(s0/gap+1e-6);m*gap<s0+L-1e-6;m++){const f=(m*gap-s0)/L,v={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f},nv=[na[0]+(nb[0]-na[0])*f,na[1]+(nb[1]-na[1])*f];g.moveTo(...P3(v,nv,k,v.z));g.lineTo(...P3(v,nv,k))}g.stroke();
    g.strokeStyle=shade(fill,.62);g.lineWidth=.6;g.beginPath();g.moveTo(...P3(a,na,k));g.lineTo(...P3(b,nb,k));g.stroke()}
   const top=[P3(a,na,-hw,a.z),P3(b,nb,-hw,b.z),P3(b,nb,hw,b.z),P3(a,na,hw,a.z)];poly(g,top,'#efeadc');poly(h,top,id);
   g.strokeStyle=P.ink;g.lineWidth=1.1;g.lineCap='round';g.beginPath();g.moveTo(...Q(a.x,a.y,a.z));g.lineTo(...Q(b.x,b.y,b.z));g.stroke();g.lineCap='butt';return}
  for(const sg of [-front,front]){const k=sg*hw,o=sg*toe,pts=[P3(a,na,k,a.z),P3(b,nb,k,b.z),P3(b,nb,o),P3(a,na,o)];
   const n=[(na[0]+nb[0])/2,(na[1]+nb[1])/2],facing=sg*frontDepth(...n),fill=facing>0?(Math.abs(n[0])>Math.abs(n[1])?'#c7bb95':'#b4a780'):'#d6cba8';
   poly(g,pts,fill);poly(h,pts,id);
   g.strokeStyle=shade(fill,.72);g.lineWidth=.5;g.beginPath();const gap=.11;
   for(let m=Math.ceil(s0/gap+1e-6);m*gap<s0+L-1e-6;m++){const f=(m*gap-s0)/L,v={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f},nv=[na[0]+(nb[0]-na[0])*f,na[1]+(nb[1]-na[1])*f];
    const top=P3(v,nv,k,v.z),bot=P3(v,nv,o),end=m%2?bot:[(top[0]+bot[0])/2,(top[1]+bot[1])/2];g.moveTo(...top);g.lineTo(...end)}g.stroke()}
  // The crest: a pale flat top, with one ink line of fixed weight along its centre, so the line reads
  // the same whichever way the levee runs across the grid.
  const top=[P3(a,na,-hw,a.z),P3(b,nb,-hw,b.z),P3(b,nb,hw,b.z),P3(a,na,hw,a.z)];poly(g,top,'#e9dfbf');poly(h,top,id);
  g.strokeStyle=P.ink;g.lineWidth=1.1;g.lineCap='round';g.beginPath();g.moveTo(...Q(a.x,a.y,a.z));g.lineTo(...Q(b.x,b.y,b.z));g.stroke();g.lineCap='butt'};
 // A lens paints the ground with one reading; ground it does not apply to stays pale.
 const groundFill=(t0,i)=>{const t=isDefense(t0)?{...t0,type:t0.underlyingType??'meadow'}:t0;
  if(lens&&!depthLens){const v=lens.values[i];if(v!=null)return mixHex(lens.ramp[0],lens.ramp[1],v);return t.type==='water'?'#e2edf0':'#ece9df'}
  if(depthLens)return t.type==='water'?'#e2edf0':t.type==='developed'?'#e4e1d8':'#ece9df';
  if(landscapeArt)return landscapeGround(t)??P[t.type]??P.meadow;
  const base=t.type==='water'?P.water:t.type==='developed'?P.developed:'#efe9d6',f=t.type==='water'?0:ridgeWeight(ridges,i);
  return f?mixHex(base,RIDGE.tint,.22+.38*f):base};
 if(painterly){
  g.save();
  g.translate(...Q(0,0,SECTION.base));
  paintWetland(g,SW,SH,(x,y)=>{
   const i=at(x,y);
   return {tile:w.tiles[i],ridge:ridgeWeight(ridges,i),wet:wetAt(i)};
  },A,{seasonWater:now});
  g.restore();
 }
 for(const i of order){
  const t=w.tiles[i],[x,y]=pos[i],lev=isDefense(t),id=`rgb(${t.x*7},${t.y*8},255)`,c=ground[i];
  const cs=flat?[[0,0,c],[1,0,c],[1,1,c],[0,1,c]]:[[0,0,C(x,y)],[1,0,C(x+1,y)],[1,1,C(x+1,y+1)],[0,1,C(x,y+1)]];
  const fill=groundFill(t,i),quad=cs.map(([u,v,z])=>Q(x+u,y+v,z));
  if(painterly)poly(h,quad,id);
  else if(landscapeArt){
   poly(g,quad,fill);poly(h,quad,id);
   // Close antialiasing gaps between adjacent ground polygons without drawing a white lattice.
   g.strokeStyle=fill;g.lineWidth=.75;path(g,quad);g.stroke();
  }
  else for(let k=0;k<4;k++){const a=cs[k],b=cs[(k+1)%4],pts=[Q(x+.5,y+.5,c),quad[k],quad[(k+1)%4]];
   poly(g,pts,flat?fill:lit(fill,c,a[2],b[2],[.5,.5],a,b));poly(h,pts,id)}
  // Risers: the face down to a lower neighbour in front, in the tile's own colour, a shade darker, with
  // a fine line along the terrace edge, so a 10 cm step reads as a contour line and a tall one is hatched.
  // Contours on the datum: a line along each cell edge that a 25 cm contour crosses, heavier each metre.
  if(datum&&!painterly)for(const [j,p,q] of [[at(x,y+1),[0,1],[1,1]],[at(x+1,y),[1,0],[1,1]]]){if(j<0||w.tiles[j].type==='water'||t.type==='water')continue;
   const a=Math.floor(trueGround[i]/CONTOUR),b=Math.floor(trueGround[j]/CONTOUR);if(a===b)continue;
   const index=Math.floor(trueGround[i]/(CONTOUR*4))!==Math.floor(trueGround[j]/(CONTOUR*4));
   g.globalAlpha=landscapeArt?(index?.36:.16):1;
   g.strokeStyle=shade(fill,index?.55:.72);g.lineWidth=index?.9:.5;g.beginPath();g.moveTo(...Q(x+p[0],y+p[1],c));g.lineTo(...Q(x+q[0],y+q[1],c));g.stroke();g.globalAlpha=1}
  if(flat&&!datum)for(const [j,p,q,f] of [[at(x,y+1),[0,1],[1,1],.78],[at(x+1,y),[1,0],[1,1],.9]]){if(j<0||ground[j]>=c-1e-6)continue;const lo=ground[j],pts=[Q(x+p[0],y+p[1],c),Q(x+q[0],y+q[1],c),Q(x+q[0],y+q[1],lo),Q(x+p[0],y+p[1],lo)];
   const face=shade(fill,f*.94);poly(g,pts,face);if((c-lo)*geo.Zs>3)hatch(pts,shade(fill,f*.84),3);poly(h,pts,id);
   g.strokeStyle=shade(fill,.7);g.lineWidth=.5;g.beginPath();g.moveTo(...pts[0]);g.lineTo(...pts[1]);g.stroke()}
  if(!lens&&(!lev||t.underlyingType!=='water'))for(const b of cellBeads(lev?{...t,type:t.underlyingType??'meadow'}:t,{species:[]})){
   const keep=!landscapeArt||t.dataCenter||t.type==='water'||b.c===P.nutria;
   if(!keep||b.home)continue;
   const u=(b.k%3)/3+.04,v=Math.floor(b.k/3)/3+.04,s=.25,z=zAt(i,u+s/2,v+s/2);
   poly(g,[Q(x+u,y+v,z),Q(x+u+s,y+v,z),Q(x+u+s,y+v+s,z),Q(x+u,y+v+s,z)],b.c)
  }
  // A natural levee: a warm wash over the ground and its plants, stronger where the ridge stands higher.
  {const f=t.type==='water'||lens||painterly?0:ridgeWeight(ridges,i);if(f)poly(g,quad,RIDGE.tint,.2+.3*f)}
  // Water: a sheet at the water's height, with a curtain where it meets dry ground in front. Under
  // the depth lens every wet tile is a block of water, coloured by how deep it stands.
  const sheet=(head,u0,v0,u1,v1,col,op)=>{const z=uprightPlan?c:head,pts=[Q(x+u0,y+v0,z),Q(x+u1,y+v0,z),Q(x+u1,y+v1,z),Q(x+u0,y+v1,z)];poly(g,pts,col,op);poly(h,pts,id)};
  if(wetAt(i)){
   const head=hz[i],deep=head-c,pale=!depthLens&&wetland(t),openWater=(landscapeArt||depthPalette)&&t.type==='water';
   const col=openWater?fill:depthLens?colourForDepth(deep,depthPalette??DEPTH_RAMP):pale?P.sheet:band(deep);
   const depthOpacity=depthPalette ? .94 : .88;
   const paintedWater=painterly&&now&&['marsh','forest','mud'].includes(t.type);
   const op=openWater||paintedWater?0:depthLens?depthOpacity:pale?.4:.8;
   sheet(head,0,0,1,1,col,op);
   // The curtain falls to the ground, or to the water in front where that stands lower.
   const curtain=(p,q,f,floor=-Infinity)=>{const lo=z=>Math.min(head,Math.max(z,floor));if(head>Math.min(lo(p[2]),lo(q[2]))+1e-6)poly(g,[Q(x+p[0],y+p[1],lo(p[2])),Q(x+q[0],y+q[1],lo(q[2])),Q(x+q[0],y+q[1],head),Q(x+p[0],y+p[1],head)],shade(pale&&!openWater?'#7fc3dd':col,f),Math.min(.95,op+.2))};
   if(!uprightPlan&&!(openWater&&depthPalette))for(const [j,p,q,f] of [[at(x,y+1),cs[3],cs[2],.85],[at(x+1,y),cs[1],cs[2],.93]]){if(!wetAt(j))curtain(p,q,f);else if(hz[j]<head-1e-6)curtain(p,q,f,hz[j])}
  }
  if(landscapeArt&&!painterly&&['marsh','forest','mud','water'].includes(t.type)){
   const flooded=wetAt(i),top=!uprightPlan&&t.type==='water'&&flooded?hz[i]:c;
   landscapeMarks(g,t,(u,v)=>Q(x+u,y+v,top),A*.074,flooded);
  }
  if(lev&&!(painterly&&now)){
   for(const [qu,qv,ns] of [[0,0,[[-1,0],[0,-1],[-1,-1]]],[.5,0,[[1,0],[0,-1],[1,-1]]],[0,.5,[[-1,0],[0,1],[-1,1]]],[.5,.5,[[1,0],[0,1],[1,1]]]]){
    const hs=ns.map(([dx,dy])=>at(x+dx,y+dy)).filter(j=>wetAt(j)).map(j=>hz[j]);
    if(hs.length){const head=Math.max(...hs);sheet(head,qu,qv,qu+.5,qv+.5,P.sheet,.45)}}
  }
 }
 if(landscapeArt){
  if(!painterly)for(const i of order){
   const t=w.tiles[i],[x,y]=pos[i];
   if(t.type!=='water')continue;
   const banks=[];
   for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
    const [nx,ny]=R.step(dx,dy),j=at(x+nx,y+ny);
    if(!['marsh','forest','mud','meadow','sand'].includes(w.tiles[j]?.type))continue;
    banks.push({j,nx,ny,tangent:R.step(dy,-dx)});
   }
   const waterRoom=1-.13*(banks.length-1),waterZ=!uprightPlan&&wetAt(i)?hz[i]:ground[i];
   for(const {j,nx,ny,tangent:[tx,ty]} of banks){
    const flooded=wetAt(j),bankZ=!uprightPlan&&flooded?hz[j]:ground[j];
    const project=(along,across)=>{
     const mix=Math.min(1,Math.max(0,(across+.08)/.27));
     return Q(x+.5+nx*(.5+across)+tx*(along-.5),y+.5+ny*(.5+across)+ty*(along-.5),waterZ+(bankZ-waterZ)*mix);
    };
    landscapeShore(g,t,w.tiles[j],project,A*.10,{flooded,waterRoom});
   }
  }
  for(const i of order){
   const t=w.tiles[i];
   if(t.type!=='developed'||t.dataCenter||households(t)<=0)continue;
   const [x,y]=pos[i],z=!uprightPlan&&wetAt(i)?hz[i]:ground[i];
   const [sx,sy]=Q(x+.5,y+.5,z);
   landscapeHouseShadow(g,sx,sy,A*.083);
  }
 }
 // Natural levees: a dashed crest line on the ground, curving with the old bank, and the bayou's name.
 {g.strokeStyle=painterly?'rgba(215,194,128,.78)':RIDGE.line;g.lineWidth=painterly?1.2:1.8;g.lineCap='round';g.setLineDash([5,3.5]);g.beginPath();
  for(const line of ridges.lines)ridgeCurve(g,line.map(j=>Q(pos[j][0]+.5,pos[j][1]+.5,ground[j])));g.stroke();g.setLineDash([]);g.lineCap='butt';
}
 // Second pass: objects (embankments, homes) over the finished ground, in the same back-to-front order,
 // so ground drawn later can never cut into an embankment that spills past its own tile.
 for(const i of order){
  const t=w.tiles[i],[x,y]=pos[i],lev=isDefense(t),id=`rgb(${t.x*7},${t.y*8},255)`,c=ground[i];
  const cs=flat?[[0,0,c],[1,0,c],[1,1,c],[0,1,c]]:[[0,0,C(x,y)],[1,0,C(x+1,y)],[1,1,C(x+1,y+1)],[0,1,C(x,y+1)]];
  if(landscapeArt&&!painterly&&t.type==='forest')landscapeCanopy(g,t,(u,v)=>Q(x+u,y+v,zAt(i,u,v)),A*.074,uprightPlan);
  for(const piece of pieces.get(i)??[])embank(piece,id);
  let roofTop=lev?crestZ[i]:c;
  if(t.type==='developed'&&!t.dataCenter&&households(t)>0){
   // One white gable per lot, its roof coloured by risk; a raised home stands on posts.
   const m=.2,foot=[[m,m],[1-m,m],[1-m,1-m],[m,1-m]].map(([u,v])=>zAt(i,u,v)),gz=Math.min(...foot);
   const raised=t.elevation>bed(t)+.05,base=raised?(datum?SECTION.base+t.elevation-surface(t):t.elevation):gz,hw=base+HOME_WALL,hr=hw+HOME_ROOF;
   const wet=Number.isFinite(heads[i])&&heads[i]>t.elevation+1e-9;if(wet)wetHomes.add(i);
   const risk=wet?HOME_RISK.now:later.has(i)?HOME_RISK.later:HOME_RISK.dry;roofTop=hr;
   if(uprightPlan){
    const [sx,sy]=Q(x+.5,y+.5,base),[,groundY]=Q(x+.5,y+.5,gz);
    landscapeHouseElevation(g,h,sx,sy,groundY,A*.074,risk,id);
   }else{
    if(raised){g.strokeStyle=P.ink;g.lineWidth=1;for(const [u,v,z] of [[m,1-m,foot[3]],[1-m,1-m,foot[2]],[1-m,m,foot[1]]]){g.beginPath();g.moveTo(...Q(x+u,y+v,z));g.lineTo(...Q(x+u,y+v,base));g.stroke()}}
    const wall=[Q(x+m,y+1-m,base),Q(x+1-m,y+1-m,base),Q(x+1-m,y+1-m,hw),Q(x+m,y+1-m,hw)],end=[Q(x+1-m,y+m,base),Q(x+1-m,y+1-m,base),Q(x+1-m,y+1-m,hw),Q(x+1-m,y+m,hw)];
    const gable=[Q(x+1-m,y+1-m,hw),Q(x+1-m,y+m,hw),Q(x+1-m,y+.5,hr)];
    const back=[Q(x+m,y+m,hw),Q(x+1-m,y+m,hw),Q(x+1-m,y+.5,hr),Q(x+m,y+.5,hr)],front=[Q(x+m,y+.5,hr),Q(x+1-m,y+.5,hr),Q(x+1-m,y+1-m,hw),Q(x+m,y+1-m,hw)];
    const lightWall=landscapeArt?'#f8eed7':'#f7f5ef',darkWall=landscapeArt?'#b2ab91':'#e2dfd6';
    poly(g,wall,lightWall);poly(g,end,darkWall);poly(g,gable,darkWall);poly(g,back,shade(risk,landscapeArt?.73:.86));poly(g,front,risk);
    g.strokeStyle='rgba(31,42,92,.55)';g.lineWidth=.8;for(const pts of [wall,end,front]){g.beginPath();pts.forEach(([px,py],k)=>k?g.lineTo(px,py):g.moveTo(px,py));g.closePath();g.stroke()}
    for(const pts of [wall,end,back,front,gable])poly(h,pts,id);
   }
  }
  if(wetAt(i))roofTop=Math.max(roofTop,hz[i]);
  tops[i]={top:c,roof:roofTop,corners:cs.map(q=>q[2]),screen:[x,y]};
 }
 // The natural levee's name, over everything, along the ridge where it crosses open ground.
 {const lc=ridgeLabelCells(w,ridges);if(lc){const [p0,p1]=lc.map(j=>Q(pos[j][0]+.5,pos[j][1]+.5,ground[j]));
  let ang=Math.atan2(p1[1]-p0[1],p1[0]-p0[0]);if(Math.abs(ang)>Math.PI/2)ang+=Math.PI;if(Math.abs(ang)>1.1)ang=0;
  const sideLabel=projection==='elevation-oblique'||uprightPlan,labelX=sideLabel?-8:8,labelY=sideLabel?-15:-2;
  g.save();g.translate(...p0);g.rotate(sideLabel?0:ang);
  if(sideLabel)g.textAlign='right';
  g.font='italic 600 8.5px "Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif';g.textBaseline='middle';
  const txt=ridgeLabel(ridges);g.lineWidth=3;g.lineJoin='round';g.strokeStyle='rgba(255,253,246,.92)';g.strokeText(txt,labelX,labelY);g.fillStyle=RIDGE.label;g.fillText(txt,labelX,labelY);g.restore()}}
 // The board's front edges: a cut through the ground down to the base.
 if(!uprightPlan){
  for(let x=0;x<SW;x++){const j=at(x,SH-1),t=w.tiles[j],side=t.type==='water'?'#9cc9d6':EARTH,z0=flat?ground[j]:C(x,SH),z1=flat?ground[j]:C(x+1,SH),pts=[Q(x,SH,SECTION.base-(datum?SLAB:0)),Q(x+1,SH,SECTION.base-(datum?SLAB:0)),Q(x+1,SH,z1),Q(x,SH,z0)];poly(g,pts,shade(side,.8));if(t.type!=='water')hatch(pts,shade(side,.58))}
  for(let y=0;y<SH;y++){const j=at(SW-1,y),t=w.tiles[j],side=t.type==='water'?'#9cc9d6':EARTH,z0=flat?ground[j]:C(SW,y),z1=flat?ground[j]:C(SW,y+1),pts=[Q(SW,y,SECTION.base-(datum?SLAB:0)),Q(SW,y+1,SECTION.base-(datum?SLAB:0)),Q(SW,y+1,z1),Q(SW,y,z0)];poly(g,pts,shade(side,.92));if(t.type!=='water')hatch(pts,shade(side,.66))}
 }
 return {world,width,height,future,now,rotation,lens,sig:designedSignature(world),canvas,hit,h,geo,tops,wetHomes,level,heads,
  households:[...wetHomes].reduce((s,i)=>s+households(w.tiles[i]),0)};
}

function ensure(world,width,height,future,now,rotation,lens,scale,landscapeArt,projection,painterly){
 const sig=designedSignature(world);
 if(!cache||cache.world!==world||cache.sig!==sig||cache.width!==width||cache.height!==height||cache.future!==future||cache.now!==now||cache.rotation!==rotation||cache.lens?.key!==lens?.key||cache.lens?.values!==lens?.values||cache.lens?.palette!==lens?.palette||(now&&cache.level!==world.forecast?.level)||cache.scale!==scale||cache.landscapeArt!==landscapeArt||cache.projection!==projection||cache.painterly!==painterly)cache={...build(world,width,height,future,now,rotation,lens,scale,landscapeArt,projection,painterly),scale,landscapeArt,projection,painterly};
 return cache;
}

export function drawAxon(g,world,width,height,{mode=null,future=false,caption=true,selected=-1,valid=true,eligibleTiles=[],proposalTiles=[],lastActionTiles=[],comparison=null,sediment=null,rotation=0,lens=null,layer=null,ecology=null,ecologySpecies='foodweb',scale=1,projection='axon',painterly=false}={}){
 if(mode)future=mode==='future';const now=mode==='now';
 const landscapeArt=usesLandscapeArt(world,layer,lens);
 const painted=painterly&&landscapeArt&&projection==='upright-plan';
 const c=ensure(world,width,height,future,now,rotation,lens,scale,landscapeArt,projection,painted),{Q,A}=c.geo;
 g.clearRect(0,0,width,height);g.drawImage(c.canvas,0,0,width,height);
 const S=i=>c.tops[i].screen;
 const outline=(i,colour,wd,z=null,casing=false)=>{const [x,y]=S(i),k=c.tops[i].corners,lift=.03,zz=j=>(z??k[j])+lift,pts=[Q(x,y,zz(0)),Q(x+1,y,zz(1)),Q(x+1,y+1,zz(2)),Q(x,y+1,zz(3))];
  const path=()=>{g.beginPath();pts.forEach(([px,py],k)=>k?g.lineTo(px,py):g.moveTo(px,py));g.closePath()};
  if(casing){g.strokeStyle=accents.ink;g.lineWidth=wd+2.5;path();g.stroke()}g.strokeStyle=colour;g.lineWidth=wd;path();g.stroke()};
 const marker=(i,fill)=>{const [sx,sy]=S(i),[x,y]=Q(sx+.5,sy+.5,c.tops[i].roof),s=A*.32;g.fillStyle=accents.ink;g.fillRect(x-s/2-1.5,y-s-6.5,s+3,s+3);g.fillStyle=fill;g.fillRect(x-s/2,y-s-5,s,s)};
 if(layer==='ecology'&&ecology)drawEcologyOverlay(g,world,ecology,ecologySpecies,t=>{const i=t.y*WIDTH+t.x,[sx,sy]=S(i),[x,y]=Q(sx+.5,sy+.5,c.tops[i].top);return {x,y}},{isometric:true,size:A*2});
 if(sediment)for(const i of sediment.reach){const [sx,sy]=S(i),[x,y]=Q(sx+.5,sy+.5,c.tops[i].top);g.fillStyle=P.silt;g.fillRect(x-A*.18,y-A*.09,A*.36,A*.18)}
 for(const i of proposalTiles)outline(i,accents.threat,2);
 if(comparison){for(const i of comparison.exposedGround)outline(i,accents.threat,2);for(const i of comparison.protectedGround)outline(i,accents.protect,2);for(const i of comparison.exposedDevelopment)outline(i,accents.threat,3.5)}
 for(const i of lastActionTiles)outline(i,accents.you,2);
 for(const i of eligibleTiles){if(landscapeArt)outline(i,accents.you,1.2);marker(i,accents.you)}
 if(selected>=0){outline(selected,valid?accents.you:accents.threat,2.5,null,true);const [sx,sy]=S(selected),[x,y]=Q(sx+.5,sy+.5,c.tops[selected].roof);g.fillStyle=accents.ink;g.fillRect(x-1,y-A*1.6,2,A*1.6-2)}
 const info={households:c.households,level:c.level,title:axonTitle(c),note:axonNote(c)};
 if(!caption)return info;
 // Caption: what the drawing shows, and the count it is about.
 const x=20,y=30;g.textAlign='left';g.fillStyle=accents.ink;
 const font='"Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif';
 g.font=`600 13px ${font}`;g.fillText(info.title.toUpperCase(),x,y);
 g.font=`500 26px ${font}`;g.fillText(`${c.households} households in the water`,x,y+32);
 g.font=`13px ${font}`;g.fillStyle='#55575e';g.fillText(info.note,x,y+54);
 return info;
}

// The tile drawn at a canvas pixel, or -1. Hit colours encode x and y; blended edges are rejected.
// The hit canvas is anti-aliased like any canvas, so seams between the triangles of a tile, and between
// tiles, blend their ids. A click reads the exact pixel first, then the nearest clean one around it.
export function axonIndex(px,py){
 if(!cache)return -1;const x=Math.floor(px),y=Math.floor(py),R=4;if(x<0||y<0||x>=cache.width||y>=cache.height)return -1;
 const x0=Math.max(0,x-R),y0=Math.max(0,y-R),w=Math.min(cache.width,x+R+1)-x0,h=Math.min(cache.height,y+R+1)-y0,d=cache.h.getImageData(x0,y0,w,h).data;
 let best=-1,bd=Infinity;
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const k=(yy*w+xx)*4,[r,g,b,a]=[d[k],d[k+1],d[k+2],d[k+3]];
  if(a!==255||b!==255||r%7||g%8)continue;const tx=r/7,ty=g/8;if(tx>=WIDTH||ty>=HEIGHT)continue;
  const dist=(x0+xx-x)**2+(y0+yy-y)**2;if(dist<bd){bd=dist;best=ty*WIDTH+tx}}
 return best;
}
export function axonPoint(world,i,width,height,rotation=0,projection='axon'){
 const t=world.tiles[i],{Q}=geometry(width,height,rotation,projection),[sx,sy]=turn(rotation).toScreen(t.x,t.y);
 const top=cache?.world===world&&cache.rotation===rotation&&cache.projection===projection?cache.tops[i].top:surface(t);
 const [x,y]=Q(sx+.5,sy+.5,top);return {x,y};
}

const axonTitle=c=>c.future?`In 30 years · winter water ${levelText(c.level)}, sea +${depthText(c.level-WINTER_LEVEL)}`:c.now?`This season · water ${levelText(c.level)}`:`Winter high-water test · ${levelText(c.level)}`;
const axonNote=c=>c.future?'Marsh lost on the way is drawn as open water. Red roofs: homes the water reaches.':c.now?'The water this season. Switch to the winter test to see what high water reaches.':'Pale over wetland, which is meant to flood; darker with depth on dry ground. Red roofs: homes it reaches.';
