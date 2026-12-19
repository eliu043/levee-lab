// The axon: the plan lifted by elevation, with the winter high water as a sheet at its true height.
// Over wetland the sheet is pale (marsh is meant to flood); on ground that should be dry it darkens
// with depth, and homes it reaches get red roofs. "In 30 years" draws the projected map instead, with
// the sea 0.27 m higher and the marsh that drowned on the way. Heights are exaggerated and measured from
// SECTION.base, as in the section. Same contract as drawField; also answers picking (axonIndex) and
// where a tile sits on screen (axonPoint), so the game's card and clicks follow the drawing.
import {households,WINTER_LEVEL,WIDTH,HEIGHT,project,LEVEE_CREST,MARSH_HEIGHT,levelText,depthText} from './island-model.mjs';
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

function geometry(width,height){
 const A=(width-24)/(WIDTH+HEIGHT),Zs=A*.9,lift=(LEVEE_CREST-SECTION.base)*Zs+A*1.2;
 const used=(WIDTH+HEIGHT)*A/2+lift,ox=HEIGHT*A+12,oy=Math.max(12,(height-used)/2)+lift;
 const Q=(x,y,z)=>[ox+(x-y)*A,oy+(x+y)*A/2-(z-SECTION.base)*Zs];
 return {A,Zs,Q};
}

const makeCanvas=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
let cache=null;

function build(world,width,height,future,now){
 const view=future?project(world):null,w=view?view.world:world,level=now?(world.forecast?.level??WINTER_LEVEL):WINTER_LEVEL+(view?view.rise:0);
 const {heads}=surge(w,level),geo=geometry(width,height),{A,Q}=geo;
 const canvas=makeCanvas(width,height),g=canvas.getContext('2d'),hit=makeCanvas(width,height),h=hit.getContext('2d',{willReadFrequently:true});
 g.fillStyle=P.paper;g.fillRect(0,0,width,height);
 const poly=(ctx,pts,fill,alpha=1)=>{ctx.globalAlpha=alpha;ctx.fillStyle=fill;ctx.beginPath();pts.forEach(([x,y],k)=>k?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.globalAlpha=1};
 const at=(x,y)=>x>=0&&y>=0&&x<WIDTH&&y<HEIGHT?y*WIDTH+x:-1;
 const wetAt=j=>j>=0&&Number.isFinite(heads[j])&&!isDefense(w.tiles[j])&&heads[j]>surface(w.tiles[j])+1e-9;
 const order=w.tiles.map((_,i)=>i).sort((a,b)=>(w.tiles[a].x+w.tiles[a].y)-(w.tiles[b].x+w.tiles[b].y)||w.tiles[a].x-w.tiles[b].x);
 const tops=new Array(w.tiles.length),wetHomes=new Set(),W1=WIDTH+1;
 // Ground under each tile: its own height; under a levee, the natural ground beside it.
 const ground=w.tiles.map((t,i)=>{if(!isDefense(t))return surface(t);
  const n=[at(t.x-1,t.y),at(t.x+1,t.y),at(t.x,t.y-1),at(t.x,t.y+1)].filter(j=>j>=0&&!isDefense(w.tiles[j])&&w.tiles[j].type!=='water');
  return n.length?n.reduce((a,j)=>a+surface(w.tiles[j]),0)/n.length:MARSH_HEIGHT});
 const corner=new Float64Array(W1*(HEIGHT+1));
 for(let cy=0;cy<=HEIGHT;cy++)for(let cx=0;cx<=WIDTH;cx++){let sum=0,n=0;for(const [dx,dy] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const j=at(cx+dx,cy+dy);if(j>=0){sum+=ground[j];n++}}corner[cy*W1+cx]=sum/n}
 const C=(cx,cy)=>corner[cy*W1+cx];
 // Height at (u,v) inside tile i: the four triangles from the centre to each edge.
 const zAt=(i,u,v)=>{const t=w.tiles[i],c=ground[i],x=t.x,y=t.y,nw=C(x,y),ne=C(x+1,y),se=C(x+1,y+1),sw=C(x,y+1);
  let a,b,za,zb;if(v<=u&&v<=1-u){a=[0,0];b=[1,0];za=nw;zb=ne}else if(v>=u&&v>=1-u){a=[1,1];b=[0,1];za=se;zb=sw}else if(u<v){a=[0,1];b=[0,0];za=sw;zb=nw}else{a=[1,0];b=[1,1];za=ne;zb=se}
  const d=(b[1]-.5)*(a[0]-.5)-(b[0]-.5)*(a[1]-.5),la=((b[1]-.5)*(u-.5)-(b[0]-.5)*(v-.5))/d,lb=((.5-a[1])*(u-.5)+(a[0]-.5)*(v-.5))/d;
  return c+la*(za-c)+lb*(zb-c)};
 const lit=(fill,z1,z2,z3,p1,p2,p3)=>{ // light from the north-west: slopes facing it brighten
  const ux=p2[0]-p1[0],uy=p2[1]-p1[1],uz=z2-z1,vx=p3[0]-p1[0],vy=p3[1]-p1[1],vz=z3-z1,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const k=Math.max(.82,Math.min(1.08,1+(-nx-ny)/Math.abs(nz||1)*.12));return shade(fill,k)};
 const levees=w.tiles.map((t,i)=>isDefense(t)?leveeConnections(w,i,WIDTH):null);
 // Drawn crest: just over the water held against it (or the ground, where it is dry). Every standing
 // levee holds in the model, so its true height (in the inspector) would only add towers here.
 let crestZ=w.tiles.map((t,i)=>{if(!isDefense(t))return null;let z=ground[i];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=at(t.x+dx,t.y+dy);if(j>=0&&!isDefense(w.tiles[j])&&Number.isFinite(heads[j]))z=Math.max(z,heads[j])}
  return z+.3});
 // Smooth along the line so the crest runs evenly (never below its own minimum).
 for(let pass=0;pass<2;pass++)crestZ=crestZ.map((z,i)=>{if(z==null)return null;const n=levees[i].map(([dx,dy])=>crestZ[at(w.tiles[i].x+dx,w.tiles[i].y+dy)]).filter(v=>v!=null);return n.length?Math.max(z*.5+n.reduce((a,v)=>a+v,0)/n.length*.5,z-.15):z});
 for(const i of order){
  const t=w.tiles[i],x=t.x,y=t.y,lev=isDefense(t),id=`rgb(${x*7},${y*8},255)`,c=ground[i];
  const cs=[[0,0,C(x,y)],[1,0,C(x+1,y)],[1,1,C(x+1,y+1)],[0,1,C(x,y+1)]];
  const fill=t.type==='water'?P.water:t.type==='developed'?P.developed:'#efe9d6';
  for(let k=0;k<4;k++){const a=cs[k],b=cs[(k+1)%4],pts=[Q(x+.5,y+.5,c),Q(x+a[0],y+a[1],a[2]),Q(x+b[0],y+b[1],b[2])];
   poly(g,pts,lit(fill,c,a[2],b[2],[.5,.5],a,b));poly(h,pts,id)}
  if(!lev)for(const b of cellBeads(t,{species:[]}))if(!b.home){const u=(b.k%3)/3+.04,v=Math.floor(b.k/3)/3+.04,s=.25,z=zAt(i,u+s/2,v+s/2);poly(g,[Q(x+u,y+v,z),Q(x+u+s,y+v,z),Q(x+u+s,y+v+s,z),Q(x+u,y+v+s,z)],b.c)}
  // Water: a sheet at the water's height, with a curtain where it meets dry ground in front.
  const sheet=(head,u0,v0,u1,v1,col,op)=>{const pts=[Q(x+u0,y+v0,head),Q(x+u1,y+v0,head),Q(x+u1,y+v1,head),Q(x+u0,y+v1,head)];poly(g,pts,col,op);poly(h,pts,id)};
  if(wetAt(i)){
   const head=heads[i],deep=head-c,pale=wetland(t),col=pale?P.sheet:band(deep),op=pale?.4:.8;sheet(head,0,0,1,1,col,op);
   const curtain=(p,q,f)=>{if(head>Math.min(p[2],q[2]))poly(g,[Q(x+p[0],y+p[1],Math.min(head,p[2])),Q(x+q[0],y+q[1],Math.min(head,q[2])),Q(x+q[0],y+q[1],head),Q(x+p[0],y+p[1],head)],shade(pale?'#7fc3dd':col,f),Math.min(.9,op+.2))};
   if(!wetAt(at(x,y+1)))curtain(cs[3],cs[2],.85);if(!wetAt(at(x+1,y)))curtain(cs[1],cs[2],.93);
  }
  if(lev){
   // Each quarter of a levee tile takes the water of the land beside it, up to the embankment.
   for(const [qu,qv,ns] of [[0,0,[[-1,0],[0,-1],[-1,-1]]],[.5,0,[[1,0],[0,-1],[1,-1]]],[0,.5,[[-1,0],[0,1],[-1,1]]],[.5,.5,[[1,0],[0,1],[1,1]]]]){
    const hs=ns.map(([dx,dy])=>at(x+dx,y+dy)).filter(j=>wetAt(j)).map(j=>heads[j]);
    if(hs.length){const head=Math.max(...hs);sheet(head,qu,qv,qu+.5,qv+.5,P.sheet,.45)}}
   // The embankment runs through the midpoints of the edges this levee shares with the next ones;
   // where the line turns it cuts the corner, so a levee stepping diagonally across the grid is
   // drawn as one diagonal bank. Each piece has a crest strip and an earth slope down each side.
   const hw=.07,toe=.34,cz=crestZ[i];
   const gz=(px,py)=>{const tx=Math.min(WIDTH-1,Math.max(0,Math.floor(px))),ty=Math.min(HEIGHT-1,Math.max(0,Math.floor(py)));return zAt(at(tx,ty),Math.min(1,Math.max(0,px-tx)),Math.min(1,Math.max(0,py-ty)))};
   const edge=([dx,dy])=>{const j=at(x+dx,y+dy);return [x+.5+dx*.5,y+.5+dy*.5,j>=0&&crestZ[j]!=null?(cz+crestZ[j])/2:cz]};
   const bank=(p,q)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,dx=(q[0]-p[0])/L,dy=(q[1]-p[1])/L,nx=-dy,ny=dx,e=hw;
    const a=[p[0]-dx*e,p[1]-dy*e,p[2]],b=[q[0]+dx*e,q[1]+dy*e,q[2]];
    const side=sg=>{const k=sg*hw,o=sg*toe,pts=[Q(a[0]+nx*k,a[1]+ny*k,a[2]),Q(b[0]+nx*k,b[1]+ny*k,b[2]),Q(b[0]+nx*o,b[1]+ny*o,gz(b[0]+nx*o,b[1]+ny*o)),Q(a[0]+nx*o,a[1]+ny*o,gz(a[0]+nx*o,a[1]+ny*o))];
     const facing=sg*(nx+ny);poly(g,pts,facing>0?(Math.abs(nx)>Math.abs(ny)?'#c7bb95':'#b4a780'):'#d6cba8');poly(h,pts,id)};
    const front=(nx+ny)>=0?1:-1;side(-front);side(front);
    const top=[Q(a[0]-nx*hw,a[1]-ny*hw,a[2]),Q(b[0]-nx*hw,b[1]-ny*hw,b[2]),Q(b[0]+nx*hw,b[1]+ny*hw,b[2]),Q(a[0]+nx*hw,a[1]+ny*hw,a[2])];poly(g,top,P.ink);poly(h,top,id)};
   const arms=levees[i].filter(([dx,dy])=>{const j=at(x+dx,y+dy);return j>=0&&crestZ[j]!=null}),mid=[x+.5,y+.5,cz];
   const turn=arms.length===2&&arms[0][0]!==-arms[1][0]&&arms[0][1]!==-arms[1][1];
   if(!arms.length)bank([x+.4,y+.5,cz],[x+.6,y+.5,cz]);
   else if(turn)bank(edge(arms[0]),edge(arms[1]));
   else for(const arm of arms)bank(mid,edge(arm));
  }
  let roofTop=lev?crestZ[i]:c;
  if(t.type==='developed'&&!t.dataCenter){
   const n=households(t),m=.22,foot=[[m,m],[1-m,m],[1-m,1-m],[m,1-m]].map(([u,v])=>zAt(i,u,v)),gz=Math.min(...foot);
   const raised=t.elevation>bed(t)+.05,base=raised?t.elevation:gz,hw=base+.28,hr=hw+.2;
   const wet=Number.isFinite(heads[i])&&heads[i]>t.elevation+1e-9;if(wet)wetHomes.add(i);const roof=wet?P.threat:P.ink;roofTop=hr;
   if(raised){g.strokeStyle=P.ink;g.lineWidth=1;for(const [u,v,z] of [[m,1-m,foot[3]],[1-m,1-m,foot[2]],[1-m,m,foot[1]]]){g.beginPath();g.moveTo(...Q(x+u,y+v,z));g.lineTo(...Q(x+u,y+v,base));g.stroke()}}
   const wall=[Q(x+m,y+1-m,base),Q(x+1-m,y+1-m,base),Q(x+1-m,y+1-m,hw),Q(x+m,y+1-m,hw)],end=[Q(x+1-m,y+m,base),Q(x+1-m,y+1-m,base),Q(x+1-m,y+1-m,hw),Q(x+1-m,y+m,hw)];
   const back=[Q(x+m,y+m,hw),Q(x+1-m,y+m,hw),Q(x+1-m,y+.5,hr),Q(x+m,y+.5,hr)],front=[Q(x+m,y+.5,hr),Q(x+1-m,y+.5,hr),Q(x+1-m,y+1-m,hw),Q(x+m,y+1-m,hw)];
   poly(g,wall,'#e4e1da');poly(g,end,P.home);poly(g,back,roof);poly(g,[Q(x+1-m,y+1-m,hw),Q(x+1-m,y+m,hw),Q(x+1-m,y+.5,hr)],'#f4f2ed');poly(g,front,roof);
   for(let k=0;k<n;k++){const u=m+.07+k*((1-2*m-.14)/Math.max(1,n)),[px,py]=Q(x+u,y+1-m,base+.1);g.fillStyle=wet?P.threat:P.ink;g.fillRect(px,py-A*.13,A*.08,A*.1)}
   for(const pts of [wall,end,back,front])poly(h,pts,id);
  }
  if(wetAt(i))roofTop=Math.max(roofTop,heads[i]);
  tops[i]={top:c,roof:roofTop,corners:cs.map(q=>q[2])};
 }
 // The board's front edges: a cut through the ground down to the base.
 for(let x=0;x<WIDTH;x++){const t=w.tiles[at(x,HEIGHT-1)],side=t.type==='water'?'#9cc9d6':EARTH;poly(g,[Q(x,HEIGHT,SECTION.base),Q(x+1,HEIGHT,SECTION.base),Q(x+1,HEIGHT,C(x+1,HEIGHT)),Q(x,HEIGHT,C(x,HEIGHT))],shade(side,.8))}
 for(let y=0;y<HEIGHT;y++){const t=w.tiles[at(WIDTH-1,y)],side=t.type==='water'?'#9cc9d6':EARTH;poly(g,[Q(WIDTH,y,SECTION.base),Q(WIDTH,y+1,SECTION.base),Q(WIDTH,y+1,C(WIDTH,y+1)),Q(WIDTH,y,C(WIDTH,y))],shade(side,.92))}
 return {world,width,height,future,now,sig:designedSignature(world),canvas,hit,h,geo,tops,wetHomes,level,heads,
  households:[...wetHomes].reduce((s,i)=>s+households(w.tiles[i]),0)};
}

function ensure(world,width,height,future,now=false){
 const sig=designedSignature(world);
 if(!cache||cache.world!==world||cache.sig!==sig||cache.width!==width||cache.height!==height||cache.future!==future||cache.now!==now||(now&&cache.level!==world.forecast?.level))cache=build(world,width,height,future,now);
 return cache;
}

export function drawAxon(g,world,width,height,{mode=null,future=false,caption=true,selected=-1,valid=true,eligibleTiles=[],proposalTiles=[],lastActionTiles=[],comparison=null,sediment=null}={}){
 if(mode)future=mode==='future';const now=mode==='now';
 const c=ensure(world,width,height,future,now),{Q,A}=c.geo;
 g.clearRect(0,0,width,height);g.drawImage(c.canvas,0,0);
 const T=i=>world.tiles[i];
 const outline=(i,colour,wd,z=null,casing=false)=>{const t=T(i),k=c.tops[i].corners,lift=.03,zz=j=>(z??k[j])+lift,pts=[Q(t.x,t.y,zz(0)),Q(t.x+1,t.y,zz(1)),Q(t.x+1,t.y+1,zz(2)),Q(t.x,t.y+1,zz(3))];
  const path=()=>{g.beginPath();pts.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath()};
  if(casing){g.strokeStyle=accents.ink;g.lineWidth=wd+2.5;path();g.stroke()}g.strokeStyle=colour;g.lineWidth=wd;path();g.stroke()};
 const marker=(i,fill)=>{const t=T(i),[x,y]=Q(t.x+.5,t.y+.5,c.tops[i].roof),s=A*.32;g.fillStyle=accents.ink;g.fillRect(x-s/2-1.5,y-s-6.5,s+3,s+3);g.fillStyle=fill;g.fillRect(x-s/2,y-s-5,s,s)};
 if(sediment)for(const i of sediment.reach){const t=T(i),[x,y]=Q(t.x+.5,t.y+.5,c.tops[i].top);g.fillStyle=P.silt;g.fillRect(x-A*.18,y-A*.09,A*.36,A*.18)}
 for(const i of proposalTiles)outline(i,accents.threat,2);
 if(comparison){for(const i of comparison.exposedGround)outline(i,accents.threat,2);for(const i of comparison.protectedGround)outline(i,accents.protect,2);for(const i of comparison.exposedDevelopment)outline(i,accents.threat,3.5)}
 for(const i of lastActionTiles)outline(i,accents.you,2);
 for(const i of eligibleTiles)marker(i,accents.you);
 if(selected>=0){outline(selected,valid?accents.you:accents.threat,2.5,null,true);const t=T(selected),[x,y]=Q(t.x+.5,t.y+.5,c.tops[selected].roof);g.fillStyle=accents.ink;g.fillRect(x-1,y-A*1.6,2,A*1.6-2)}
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
export function axonPoint(world,i,width,height){
 const t=world.tiles[i],{Q}=geometry(width,height),top=cache?.tops[i]?.top??surface(t);const [x,y]=Q(t.x+.5,t.y+.5,top);return {x,y};
}

const axonTitle=c=>c.future?`In 30 years · winter water ${levelText(c.level)}, sea +${depthText(c.level-WINTER_LEVEL)}`:c.now?`This season · water ${levelText(c.level)}`:`Winter high-water test · ${levelText(c.level)}`;
const axonNote=c=>c.future?'Marsh lost on the way is drawn as open water. Red roofs: homes the water reaches.':c.now?'The water this season. Switch to the winter test to see what high water reaches.':'Pale over wetland, which is meant to flood; darker with depth on dry ground. Red roofs: homes it reaches.';
