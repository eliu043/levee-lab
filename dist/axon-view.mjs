// The axon: the plan lifted by elevation, with the winter high water as a sheet at its true height.
// Over wetland the sheet is pale (marsh is meant to flood); on ground that should be dry it darkens
// with depth, and homes it reaches get red roofs. "In 30 years" draws the projected map instead, with
// the sea 0.27 m higher and the marsh that drowned on the way. Heights are exaggerated and measured from
// SECTION.base, as in the section. Same contract as drawField; also answers picking (axonIndex) and
// where a tile sits on screen (axonPoint), so the game's card and clicks follow the drawing.
// The board turns in quarter steps (rotation 0–3): the drawing works on a screen grid, and every
// lookup goes through the turn to the world tile beneath it. A lens recolours the ground with one
// reading; homes are single white gables, coloured by when the winter water reaches them.
import {households,WINTER_LEVEL,WIDTH,HEIGHT,project,LEVEE_CREST,MARSH_HEIGHT,levelText,depthText} from './island-model.mjs';
import {drawEcologyOverlay} from './ecology-overlay.mjs';
import {leveeConnections} from './levee-art.mjs';
import {cellBeads,fieldPalette as P,accents,band,isDefense} from './field-view.mjs';
import {designedSignature} from './designed-view.mjs';
import {surge} from './water-path.mjs';
import {bed} from './marsh-resilience.mjs';
import {SECTION} from './section-view.mjs';

const EARTH='#d9c9a3';
const wetland=t=>t.type==='marsh'||t.type==='water'||t.type==='mud'||(t.type==='forest'&&t.elevation<1.5);
// The ground is one continuous surface, not a column per tile: each tile keeps its own height at its
// centre and slopes to the shared height at each corner (the mean of the tiles that meet there), so a
// town 20 cm above the marsh reads as a gentle rise rather than a box. A levee is a narrow embankment
// along the line the plan draws, standing on natural ground; every standing levee holds in the model,
// so all are drawn to one crest just over the 30-year water. A home raised on piers stands on posts.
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
function geometry(width,height,rotation=0){
 const {SW,SH}=turn(rotation);
 const A=(width-24)/(SW+SH),Zs=A*.9,lift=(LEVEE_CREST-SECTION.base)*Zs+A*1.2;
 const used=(SW+SH)*A/2+lift,ox=SH*A+12,oy=Math.max(12,(height-used)/2)+lift;
 const Q=(x,y,z)=>[ox+(x-y)*A,oy+(x+y)*A/2-(z-SECTION.base)*Zs];
 return {A,Zs,Q};
}
// Winter water depth on a log ramp, white to deep blue, so a few centimetres still show.
const DEPTH_RAMP=['#deebf7','#9ecae1','#4292c6','#2171b5','#08519c','#08306b'];
export const depthColour=d=>{const f=Math.max(0,Math.min(1,Math.log1p(d/.05)/Math.log1p(1.5/.05)))*(DEPTH_RAMP.length-1),a=Math.floor(f),b=Math.min(a+1,DEPTH_RAMP.length-1);return mixHex(DEPTH_RAMP[a],DEPTH_RAMP[b],f-a)};
const mixHex=(a,b,f)=>{const A=hex(a),B=hex(b);return '#'+A.map((v,k)=>Math.round(v*(1-f)+B[k]*f).toString(16).padStart(2,'0')).join('')};
// Home colours by risk: the water reaches it this winter, within 30 years, or not at all.
export const HOME_RISK={now:'#ff4f5e',later:'#ffa3ae',dry:'#c9c6bd'};

const makeCanvas=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
let cache=null;

function build(world,width,height,future,now,rotation=0,lens=null){
 const view=future?project(world):null,w=view?view.world:world,level=now?(world.forecast?.level??WINTER_LEVEL):WINTER_LEVEL+(view?view.rise:0);
 const {heads}=surge(w,level),geo=geometry(width,height,rotation),{A,Q}=geo,R=turn(rotation),{SW,SH}=R;
 const later=new Set(future?[]:project(world).exposed);
 const canvas=makeCanvas(width,height),g=canvas.getContext('2d'),hit=makeCanvas(width,height),h=hit.getContext('2d',{willReadFrequently:true});
 g.fillStyle=P.paper;g.fillRect(0,0,width,height);
 const poly=(ctx,pts,fill,alpha=1)=>{ctx.globalAlpha=alpha;ctx.fillStyle=fill;ctx.beginPath();pts.forEach(([x,y],k)=>k?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.globalAlpha=1};
 // Screen cell → world tile index (or -1 off the board); world tile → screen cell.
 const at=(x,y)=>{if(x<0||y<0||x>=SW||y>=SH)return -1;const [wx,wy]=R.toWorld(x,y);return wy*WIDTH+wx};
 const pos=w.tiles.map(t=>R.toScreen(t.x,t.y));
 const depthLens=lens?.key==='depth';
 const wetAt=j=>j>=0&&Number.isFinite(heads[j])&&!isDefense(w.tiles[j])&&heads[j]>surface(w.tiles[j])+1e-9;
 const order=w.tiles.map((_,i)=>i).sort((a,b)=>(pos[a][0]+pos[a][1])-(pos[b][0]+pos[b][1])||pos[a][0]-pos[b][0]);
 const tops=new Array(w.tiles.length),wetHomes=new Set(),W1=SW+1;
 const ground=w.tiles.map((t,i)=>{if(!isDefense(t))return surface(t);const [x,y]=pos[i];
  const n=[at(x-1,y),at(x+1,y),at(x,y-1),at(x,y+1)].filter(j=>j>=0&&!isDefense(w.tiles[j])&&w.tiles[j].type!=='water');
  return n.length?n.reduce((a,j)=>a+surface(w.tiles[j]),0)/n.length:MARSH_HEIGHT});
 const corner=new Float64Array(W1*(SH+1));
 for(let cy=0;cy<=SH;cy++)for(let cx=0;cx<=SW;cx++){let sum=0,n=0;for(const [dx,dy] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const j=at(cx+dx,cy+dy);if(j>=0){sum+=ground[j];n++}}corner[cy*W1+cx]=sum/n}
 const C=(cx,cy)=>corner[cy*W1+cx];
 const zAt=(i,u,v)=>{const c=ground[i],[x,y]=pos[i],nw=C(x,y),ne=C(x+1,y),se=C(x+1,y+1),sw=C(x,y+1);
  let a,b,za,zb;if(v<=u&&v<=1-u){a=[0,0];b=[1,0];za=nw;zb=ne}else if(v>=u&&v>=1-u){a=[1,1];b=[0,1];za=se;zb=sw}else if(u<v){a=[0,1];b=[0,0];za=sw;zb=nw}else{a=[1,0];b=[1,1];za=ne;zb=se}
  const d=(b[1]-.5)*(a[0]-.5)-(b[0]-.5)*(a[1]-.5),la=((b[1]-.5)*(u-.5)-(b[0]-.5)*(v-.5))/d,lb=((.5-a[1])*(u-.5)+(a[0]-.5)*(v-.5))/d;
  return c+la*(za-c)+lb*(zb-c)};
 const lit=(fill,z1,z2,z3,p1,p2,p3)=>{
  const ux=p2[0]-p1[0],uy=p2[1]-p1[1],uz=z2-z1,vx=p3[0]-p1[0],vy=p3[1]-p1[1],vz=z3-z1,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const k=Math.max(.82,Math.min(1.08,1+(-nx-ny)/Math.abs(nz||1)*.12));return shade(fill,k)};
 const levees=w.tiles.map((t,i)=>isDefense(t)?leveeConnections(w,i,WIDTH).map(([dx,dy])=>R.step(dx,dy)):null);
 let crestZ=w.tiles.map((t,i)=>{if(!isDefense(t))return null;let z=ground[i];const [x,y]=pos[i];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=at(x+dx,y+dy);if(j>=0&&!isDefense(w.tiles[j])&&Number.isFinite(heads[j]))z=Math.max(z,heads[j])}
  return z+.3});
 for(let pass=0;pass<2;pass++)crestZ=crestZ.map((z,i)=>{if(z==null)return null;const n=levees[i].map(([dx,dy])=>crestZ[at(pos[i][0]+dx,pos[i][1]+dy)]).filter(v=>v!=null);return n.length?Math.max(z*.5+n.reduce((a,v)=>a+v,0)/n.length*.5,z-.15):z});
 // A lens paints the ground with one reading; ground it does not apply to stays pale.
 const groundFill=(t,i)=>{
  if(lens&&!depthLens){const v=lens.values[i];if(v!=null)return mixHex(lens.ramp[0],lens.ramp[1],v);return t.type==='water'?'#e2edf0':'#ece9df'}
  if(depthLens)return t.type==='water'?'#e2edf0':t.type==='developed'?'#e4e1d8':'#ece9df';
  return t.type==='water'?P.water:t.type==='developed'?P.developed:'#efe9d6'};
 for(const i of order){
  const t=w.tiles[i],[x,y]=pos[i],lev=isDefense(t),id=`rgb(${t.x*7},${t.y*8},255)`,c=ground[i];
  const cs=[[0,0,C(x,y)],[1,0,C(x+1,y)],[1,1,C(x+1,y+1)],[0,1,C(x,y+1)]];
  const fill=groundFill(t,i);
  for(let k=0;k<4;k++){const a=cs[k],b=cs[(k+1)%4],pts=[Q(x+.5,y+.5,c),Q(x+a[0],y+a[1],a[2]),Q(x+b[0],y+b[1],b[2])];
   poly(g,pts,lit(fill,c,a[2],b[2],[.5,.5],a,b));poly(h,pts,id)}
  if(!lev&&!lens)for(const b of cellBeads(t,{species:[]}))if(!b.home){const u=(b.k%3)/3+.04,v=Math.floor(b.k/3)/3+.04,s=.25,z=zAt(i,u+s/2,v+s/2);poly(g,[Q(x+u,y+v,z),Q(x+u+s,y+v,z),Q(x+u+s,y+v+s,z),Q(x+u,y+v+s,z)],b.c)}
  // Water: a sheet at the water's height, with a curtain where it meets dry ground in front. Under
  // the depth lens every wet tile is a block of water, coloured by how deep it stands.
  const sheet=(head,u0,v0,u1,v1,col,op)=>{const pts=[Q(x+u0,y+v0,head),Q(x+u1,y+v0,head),Q(x+u1,y+v1,head),Q(x+u0,y+v1,head)];poly(g,pts,col,op);poly(h,pts,id)};
  if(wetAt(i)){
   const head=heads[i],deep=head-c,pale=!depthLens&&wetland(t),col=depthLens?depthColour(deep):pale?P.sheet:band(deep),op=depthLens?.88:pale?.4:.8;sheet(head,0,0,1,1,col,op);
   // The curtain falls to the ground, or to the water in front where that stands lower.
   const curtain=(p,q,f,floor=-Infinity)=>{const lo=z=>Math.min(head,Math.max(z,floor));if(head>Math.min(lo(p[2]),lo(q[2]))+1e-6)poly(g,[Q(x+p[0],y+p[1],lo(p[2])),Q(x+q[0],y+q[1],lo(q[2])),Q(x+q[0],y+q[1],head),Q(x+p[0],y+p[1],head)],shade(pale?'#7fc3dd':col,f),Math.min(.95,op+.2))};
   for(const [j,p,q,f] of [[at(x,y+1),cs[3],cs[2],.85],[at(x+1,y),cs[1],cs[2],.93]]){if(!wetAt(j))curtain(p,q,f);else if(heads[j]<head-1e-6)curtain(p,q,f,heads[j])}
  }
  if(lev){
   for(const [qu,qv,ns] of [[0,0,[[-1,0],[0,-1],[-1,-1]]],[.5,0,[[1,0],[0,-1],[1,-1]]],[0,.5,[[-1,0],[0,1],[-1,1]]],[.5,.5,[[1,0],[0,1],[1,1]]]]){
    const hs=ns.map(([dx,dy])=>at(x+dx,y+dy)).filter(j=>wetAt(j)).map(j=>heads[j]);
    if(hs.length){const head=Math.max(...hs);sheet(head,qu,qv,qu+.5,qv+.5,P.sheet,.45)}}
   const hw=.07,toe=.34,cz=crestZ[i];
   const gz=(px,py)=>{const tx=Math.min(SW-1,Math.max(0,Math.floor(px))),ty=Math.min(SH-1,Math.max(0,Math.floor(py)));return zAt(at(tx,ty),Math.min(1,Math.max(0,px-tx)),Math.min(1,Math.max(0,py-ty)))};
   const edge=([dx,dy])=>{const j=at(x+dx,y+dy);return [x+.5+dx*.5,y+.5+dy*.5,j>=0&&crestZ[j]!=null?(cz+crestZ[j])/2:cz]};
   const bank=(p,q)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,dx=(q[0]-p[0])/L,dy=(q[1]-p[1])/L,nx=-dy,ny=dx,e=hw;
    const a=[p[0]-dx*e,p[1]-dy*e,p[2]],b=[q[0]+dx*e,q[1]+dy*e,q[2]];
    const side=sg=>{const k=sg*hw,o=sg*toe,pts=[Q(a[0]+nx*k,a[1]+ny*k,a[2]),Q(b[0]+nx*k,b[1]+ny*k,b[2]),Q(b[0]+nx*o,b[1]+ny*o,gz(b[0]+nx*o,b[1]+ny*o)),Q(a[0]+nx*o,a[1]+ny*o,gz(a[0]+nx*o,a[1]+ny*o))];
     const facing=sg*(nx+ny);poly(g,pts,facing>0?(Math.abs(nx)>Math.abs(ny)?'#c7bb95':'#b4a780'):'#d6cba8');poly(h,pts,id)};
    const front=(nx+ny)>=0?1:-1;side(-front);side(front);
    const top=[Q(a[0]-nx*hw,a[1]-ny*hw,a[2]),Q(b[0]-nx*hw,b[1]-ny*hw,b[2]),Q(b[0]+nx*hw,b[1]+ny*hw,b[2]),Q(a[0]+nx*hw,a[1]+ny*hw,a[2])];poly(g,top,P.ink);poly(h,top,id)};
   const arms=levees[i].filter(([dx,dy])=>{const j=at(x+dx,y+dy);return j>=0&&crestZ[j]!=null}),mid=[x+.5,y+.5,cz];
   const bend=arms.length===2&&arms[0][0]!==-arms[1][0]&&arms[0][1]!==-arms[1][1];
   if(!arms.length)bank([x+.4,y+.5,cz],[x+.6,y+.5,cz]);
   else if(bend)bank(edge(arms[0]),edge(arms[1]));
   else for(const arm of arms)bank(mid,edge(arm));
  }
  let roofTop=lev?crestZ[i]:c;
  if(t.type==='developed'&&!t.dataCenter&&households(t)>0){
   // One white gable per lot, its roof coloured by risk; a raised home stands on posts.
   const m=.2,foot=[[m,m],[1-m,m],[1-m,1-m],[m,1-m]].map(([u,v])=>zAt(i,u,v)),gz=Math.min(...foot);
   const raised=t.elevation>bed(t)+.05,base=raised?t.elevation:gz,hw=base+.3,hr=hw+.26;
   const wet=Number.isFinite(heads[i])&&heads[i]>t.elevation+1e-9;if(wet)wetHomes.add(i);
   const risk=wet?HOME_RISK.now:later.has(i)?HOME_RISK.later:HOME_RISK.dry;roofTop=hr;
   if(raised){g.strokeStyle=P.ink;g.lineWidth=1;for(const [u,v,z] of [[m,1-m,foot[3]],[1-m,1-m,foot[2]],[1-m,m,foot[1]]]){g.beginPath();g.moveTo(...Q(x+u,y+v,z));g.lineTo(...Q(x+u,y+v,base));g.stroke()}}
   const wall=[Q(x+m,y+1-m,base),Q(x+1-m,y+1-m,base),Q(x+1-m,y+1-m,hw),Q(x+m,y+1-m,hw)],end=[Q(x+1-m,y+m,base),Q(x+1-m,y+1-m,base),Q(x+1-m,y+1-m,hw),Q(x+1-m,y+m,hw)];
   const gable=[Q(x+1-m,y+1-m,hw),Q(x+1-m,y+m,hw),Q(x+1-m,y+.5,hr)];
   const back=[Q(x+m,y+m,hw),Q(x+1-m,y+m,hw),Q(x+1-m,y+.5,hr),Q(x+m,y+.5,hr)],front=[Q(x+m,y+.5,hr),Q(x+1-m,y+.5,hr),Q(x+1-m,y+1-m,hw),Q(x+m,y+1-m,hw)];
   poly(g,wall,'#f7f5ef');poly(g,end,'#e2dfd6');poly(g,gable,'#e2dfd6');poly(g,back,shade(risk,.86));poly(g,front,risk);
   g.strokeStyle='rgba(31,42,92,.55)';g.lineWidth=.8;for(const pts of [wall,end,front]){g.beginPath();pts.forEach(([px,py],k)=>k?g.lineTo(px,py):g.moveTo(px,py));g.closePath();g.stroke()}
   for(const pts of [wall,end,back,front,gable])poly(h,pts,id);
  }
  if(wetAt(i))roofTop=Math.max(roofTop,heads[i]);
  tops[i]={top:c,roof:roofTop,corners:cs.map(q=>q[2]),screen:[x,y]};
 }
 // The board's front edges: a cut through the ground down to the base.
 for(let x=0;x<SW;x++){const t=w.tiles[at(x,SH-1)],side=t.type==='water'?'#9cc9d6':EARTH;poly(g,[Q(x,SH,SECTION.base),Q(x+1,SH,SECTION.base),Q(x+1,SH,C(x+1,SH)),Q(x,SH,C(x,SH))],shade(side,.8))}
 for(let y=0;y<SH;y++){const t=w.tiles[at(SW-1,y)],side=t.type==='water'?'#9cc9d6':EARTH;poly(g,[Q(SW,y,SECTION.base),Q(SW,y+1,SECTION.base),Q(SW,y+1,C(SW,y+1)),Q(SW,y,C(SW,y))],shade(side,.92))}
 return {world,width,height,future,now,rotation,lens,sig:designedSignature(world),canvas,hit,h,geo,tops,wetHomes,level,heads,
  households:[...wetHomes].reduce((s,i)=>s+households(w.tiles[i]),0)};
}

function ensure(world,width,height,future,now=false,rotation=0,lens=null){
 const sig=designedSignature(world);
 if(!cache||cache.world!==world||cache.sig!==sig||cache.width!==width||cache.height!==height||cache.future!==future||cache.now!==now||cache.rotation!==rotation||cache.lens?.key!==lens?.key||cache.lens?.values!==lens?.values||(now&&cache.level!==world.forecast?.level))cache=build(world,width,height,future,now,rotation,lens);
 return cache;
}

export function drawAxon(g,world,width,height,{mode=null,future=false,caption=true,selected=-1,valid=true,eligibleTiles=[],proposalTiles=[],lastActionTiles=[],comparison=null,sediment=null,rotation=0,lens=null,layer=null,ecology=null,ecologySpecies='foodweb'}={}){
 if(mode)future=mode==='future';const now=mode==='now';
 const c=ensure(world,width,height,future,now,rotation,lens),{Q,A}=c.geo;
 g.clearRect(0,0,width,height);g.drawImage(c.canvas,0,0);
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
 for(const i of eligibleTiles)marker(i,accents.you);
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
export function axonIndex(px,py){
 if(!cache)return -1;const x=Math.floor(px),y=Math.floor(py);if(x<0||y<0||x>=cache.width||y>=cache.height)return -1;
 const [r,g,b,a]=cache.h.getImageData(x,y,1,1).data;
 if(a!==255||b!==255||r%7||g%8)return -1;const tx=r/7,ty=g/8;return tx<WIDTH&&ty<HEIGHT?ty*WIDTH+tx:-1;
}
export function axonPoint(world,i,width,height,rotation=0){
 const t=world.tiles[i],{Q}=geometry(width,height,rotation),[sx,sy]=turn(rotation).toScreen(t.x,t.y),top=cache?.rotation===rotation?cache.tops[i]?.top??surface(t):surface(t);const [x,y]=Q(sx+.5,sy+.5,top);return {x,y};
}

const axonTitle=c=>c.future?`In 30 years · winter water ${levelText(c.level)}, sea +${depthText(c.level-WINTER_LEVEL)}`:c.now?`This season · water ${levelText(c.level)}`:`Winter high-water test · ${levelText(c.level)}`;
const axonNote=c=>c.future?'Marsh lost on the way is drawn as open water. Red roofs: homes the water reaches.':c.now?'The water this season. Switch to the winter test to see what high water reaches.':'Pale over wetland, which is meant to flood; darker with depth on dry ground. Red roofs: homes it reaches.';
