// "Field" plan style: the field-plate language on the play map. One pixel, one unit.
// Every land cell is a 3×3 field of beads; their count is the cell's condition (starved marsh
// thins to a checkerboard). Each species the habitat supports is one bead in its colour. On a
// block, one white bead is one household; it turns red in the winter water. The built world is
// one ink and the levee is the one bold line. Over wetland the winter water is a pale sheet
// (marsh is meant to flood); on ground that should be dry it darkens with depth.
// Same contract as drawDesigned (designed-view.mjs): drawing only, no game rules.
import {habitatAt,households,starvedEdge,WINTER_LEVEL,RAISED_FLOOR} from './island-model.mjs';
import {propagateSurge} from './marsh-resilience.mjs';
import {leveeConnections,leveeSkeleton} from './levee-art.mjs';
import {drawEcologyOverlay} from './ecology-overlay.mjs';
import {designedSignature} from './designed-view.mjs';
import {SPECIES_COLOUR} from './species-icons.mjs';
import {naturalLevees,ridgeWeight,ridgeCurve,ridgeLabel,ridgeLabelCells,RIDGE} from './natural-levee.mjs';

const COLS=36;
export const fieldPalette={
 paper:'#f6f4ee',ink:'#1f2a5c',home:'#ffffff',threat:'#ff4f5e',
 water:'#cfe9f0',marsh:'#b6dd5c',marshStarved:'#e8dfad',forest:'#43b06a',swamp:'#2f9a62',meadow:'#e9e2c0',
 mud:'#cdb88e',sand:'#efe3b8',developed:'#dcd7cb',damaged:'#b9b6ad',silt:'#a8641e',hyacinth:'#8c5fd0',nutria:'#6b4f3a',
 sheet:'#a6dcef',datacenter:'#3a4675'
};
export const accents={you:'#ffcf3f',ink:'#1f2a5c',threat:'#ff4f5e',protect:'#1f8a3a',cream:'#fffdf6'};
const BANDS=[[.25,'#9ad7ef'],[.5,'#46a9e0'],[.8,'#1f6fd0'],[9,'#1a3d9c']];
export const band=d=>BANDS.find(([lim])=>d<lim)[1];
const ALL=[0,1,2,3,4,5,6,7,8],CHECK=[0,2,4,6,8],ORDER=[4,0,2,6,8,1,3,5,7];
const P=fieldPalette;

// Only a levee is a barrier in the model (propagateSurge stops at type 'levee'). A defense mapped in the
// USACE snapshot on other ground is drawn as a thin line: recorded, but it holds no water back.
export const isDefense=t=>Boolean(t)&&t.type==='levee';
export const isMapped=t=>Boolean(t)&&t.type!=='levee'&&t.mappedDefense&&!t.defenseRemoved;
const wetland=t=>t.type==='marsh'||t.type==='water'||t.type==='mud'||(t.type==='forest'&&t.elevation<1.5);
const fieldColour=(t,starved)=>t.type==='marsh'?(starved?P.marshStarved:P.marsh):t.type==='forest'?(t.elevation<1.5?P.swamp:P.forest):P[t.type]??P.meadow;

// The beads of one cell: [{k: 0..8, c: colour}]. Pure, so the key and the tests share it.
export function cellBeads(t,{species=[],starved=false,wet=false}={}){
 if(isDefense(t))return [];
 if(t.dataCenter)return ALL.map(k=>({k,c:k%2?'#5a6694':'#8b95bd'}));
 const life=keep=>{const order=ORDER.filter(k=>keep.includes(k));return species.slice(0,order.length).map((s,n)=>({k:order[n],c:SPECIES_COLOUR[s]??'#999',species:s}))};
 if(t.type==='water'){
  const out=life(ALL);
  if(t.hyacinth)for(const k of [1,5,7])out.push({k,c:P.hyacinth});
  for(let n=0;n<Math.min(4,t.sediment??0);n++)out.push({k:[3,1,5,7][n],c:P.silt});
  if(t.drowned)for(const k of [0,8])out.push({k,c:'#8a7350'});
  return out;
 }
 if(t.type==='developed'){
  const n=households(t),c=t.damaged?P.damaged:wet?P.threat:P.home;
  return ALL.map(k=>({k,c:k<n?c:P.developed,home:k<n}));
 }
 const keep=starved?CHECK:ALL,lifeBeads=life(keep),taken=new Set(lifeBeads.map(b=>b.k));
 const base=fieldColour(t,starved),out=[...keep.filter(k=>!taken.has(k)).map(k=>({k,c:base})),...lifeBeads];
 if(t.nutria)for(const k of [6,8])out.push({k,c:P.nutria});
 return out;
}

function speciesOf(world,i){try{const h=habitatAt(world,i);return Object.keys(h).filter(k=>h[k])}catch{return []}}

function paintCell(g,x0,y0,S,t,opts){
 const p=S/3,b=p*.78,o=(p-b)/2;
 if(t.type==='water'){g.fillStyle=P.water;g.fillRect(x0,y0,S+.5,S+.5)}
 if(t.kind==='diversion'&&t.type==='water'){g.fillStyle=P.silt;g.fillRect(x0,y0+S*.42,S,S*.16)}
 // Species beads sit smaller than ground beads: counted, but quieter than the ground they live on.
 for(const {k,c,species} of cellBeads(t,opts)){const bb=species?b*.6:b,oo=(p-bb)/2;if(species){g.fillStyle=fieldColour(t,opts.starved);if(t.type!=='water')g.fillRect(x0+(k%3)*p+o,y0+Math.floor(k/3)*p+o,b,b)}g.fillStyle=c;g.fillRect(x0+(k%3)*p+oo,y0+Math.floor(k/3)*p+oo,bb,bb)}
 // Raised homes: an ink plinth. A bought-out lot: the old slab. For sale: a red flag bead.
 if(t.type==='developed'&&t.elevation>=RAISED_FLOOR&&!t.dataCenter){g.fillStyle=P.ink;g.fillRect(x0+o,y0+S-o-p*.18,S-2*o,p*.18)}
 if(t.buyout&&t.type!=='developed'){g.strokeStyle='#8f8b80';g.lineWidth=Math.max(1,S/24);g.strokeRect(x0+S*.28,y0+S*.28,S*.44,S*.44)}
 if(t.family?.status==='selling'&&t.type==='developed'){g.fillStyle=P.threat;g.fillRect(x0+S-p*.9,y0+p*.12,p*.5,p*.5);g.fillStyle=P.ink;g.fillRect(x0+S-p*.9,y0+p*.12,p*.12,p*1.1)}
 if(t.garden){g.fillStyle='#6f8f55';for(let r=0;r<3;r++)g.fillRect(x0+o,y0+r*p+p*.45,S-2*o,p*.12)}
}

export function defenseLine(g,world,S,width,colour){
 const cx=t=>(t.x+.5)*S,cy=t=>(t.y+.5)*S,T=world.tiles;
 g.lineCap='round';g.lineJoin='round';
 const segments=(bold)=>{g.beginPath();
  T.forEach((t,i)=>{if(!isDefense(t)&&!isMapped(t))return;const ends=leveeConnections(world,i,COLS);
   if(!ends.length&&bold===isDefense(t)){g.moveTo(cx(t)-.01,cy(t));g.lineTo(cx(t),cy(t))}
   for(const [dx,dy] of ends){if(dx<0||dy<0)continue;const u=T[i+dx+dy*COLS];if(bold!==(isDefense(t)&&isDefense(u)))continue;g.moveTo(cx(t),cy(t));g.lineTo(cx(t)+dx*S,cy(t)+dy*S)}});};
 // Standing levees follow the centreline (leveeSkeleton), so a diagonal run reads as one line, not a staircase.
 const {lines,out}=leveeSkeleton(world,COLS,isDefense),spine=()=>{g.beginPath();for(const line of lines){const pts=line.map(i=>[cx(T[i]),cy(T[i])]);
  for(const [k,j] of [[0,line[0]],[pts.length,line.at(-1)]]){const o=out.get(j);if(o){const p=k?pts.at(-1):pts[0],e=[p[0]+o[0]*S/2,p[1]+o[1]*S/2];k?pts.push(e):pts.unshift(e)}}
  if(pts.length===1)pts.push([pts[0][0]+.01,pts[0][1]]);pts.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y))}};
 for(const [w,c] of [[S*.36,'#ffffff'],[S*.22,colour]]){g.strokeStyle=c;g.lineWidth=w;spine();g.stroke()}
 g.strokeStyle=colour;g.lineWidth=Math.max(1,S*.07);segments(false);g.stroke();
// Weakened levee: red beads along the line, one per lost point of health.
 for(const t of world.tiles){if(t.type!=='levee'||!(t.leveeHealth<3))continue;g.fillStyle=accents.threat;
  for(let n=0;n<3-t.leveeHealth;n++)g.fillRect(cx(t)-S*.08+(n?S*.14:-S*.07),cy(t)-S*.07,S*.14,S*.14)}
}

// Natural levees: a warm wash over the ridge, stronger where it stands higher, and a dashed crest that
// curves with the old bank. Drawn under the engineered levee, which is the hard line.
export function naturalLeveeLine(g,world,S){
 const r=naturalLevees(world),T=world.tiles;
 for(let i=0;i<T.length;i++){const f=ridgeWeight(r,i);if(!f||T[i].type==='water')continue;g.globalAlpha=.16+.22*f;g.fillStyle=RIDGE.tint;g.fillRect(T[i].x*S,T[i].y*S,S,S)}
 g.globalAlpha=1;g.strokeStyle=RIDGE.line;g.lineWidth=Math.max(1,S*.09);g.lineCap='round';g.setLineDash([S*.28,S*.2]);g.beginPath();
 for(const line of r.lines)ridgeCurve(g,line.map(i=>[(T[i].x+.5)*S,(T[i].y+.5)*S]));g.stroke();g.setLineDash([]);
 const lc=ridgeLabelCells(world,r);if(!lc)return;
 const [a,b]=lc.map(i=>T[i]),ang=Math.atan2(b.y-a.y,b.x-a.x),flip=Math.abs(ang)>Math.PI/2?Math.PI:0;
 g.save();g.translate((a.x+.5)*S,(a.y+.5)*S);g.rotate(ang+flip);g.font=`italic 600 ${Math.max(9,S*.42)}px "Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif`;g.textAlign='left';g.textBaseline='middle';
 const txt=ridgeLabel(r);g.lineWidth=3;g.strokeStyle='rgba(255,253,246,.9)';g.strokeText(txt,S*.5,-S*.55);g.fillStyle=RIDGE.label;g.fillText(txt,S*.5,-S*.55);g.restore();
}

const makeCanvas=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function renderBase(world,width,height){
 const canvas=makeCanvas(width,height),g=canvas.getContext('2d'),S=width/COLS;
 g.fillStyle=P.paper;g.fillRect(0,0,width,height);
 const starved=new Set(starvedEdge(world));
 world.tiles.forEach((t,i)=>paintCell(g,t.x*S,t.y*S,S,t,{species:speciesOf(world,i),starved:starved.has(i)}));
 naturalLeveeLine(g,world,S);
 defenseLine(g,world,S,width,P.ink);
 // Water sources: small ink chevrons pointing inland.
 const H=world.tiles.length/COLS;
 for(const [list,colour] of [[world.freshSources??[],'#ffffff'],[world.coastalSources??[],P.ink]])for(const i of list){
  const t=world.tiles[i];if(t.type!=='water'||(t.x+t.y)%3)continue;const x=(t.x+.5)*S,y=(t.y+.5)*S,d=t.y<H/2?1:-1;
  g.strokeStyle=colour;g.lineWidth=S*.07;g.beginPath();g.moveTo(x-S*.18,y-S*.08*d);g.lineTo(x,y+S*.08*d);g.lineTo(x+S*.18,y-S*.08*d);g.stroke();
 }
 return canvas;
}

let cache=null,surge=null;
function headsFor(world,level){
 const key=designedSignature(world)+'|'+level;
 if(!surge||surge.key!==key)surge={key,heads:propagateSurge(world.tiles,world.coastalSources??[],level,{width:COLS}).heads};
 return surge.heads;
}

export function drawField(g,world,width,height,{layer='land',sediment=null,risk=[],showRisk=true,selected=-1,valid=true,eligibleTiles=[],urgentTiles=[],restorationSites=null,proposalTiles=[],housingTiles=[],lastActionTiles=[],comparison=null,ecology=null,ecologySpecies='foodweb'}={}){
 const sig=designedSignature(world)+'|'+world.tiles.map(t=>t.salt?.[0]??'').join('');
 if(!cache||cache.sig!==sig||cache.world!==world||cache.width!==width)cache={sig,world,width,canvas:renderBase(world,width,height)};
 g.clearRect(0,0,width,height);g.imageSmoothingEnabled=false;g.drawImage(cache.canvas,0,0,width,height);
 const S=width/COLS,T=i=>world.tiles[i],p=S/3,b=p*.78,o=(p-b)/2;
 const rect=(i,c,inset=0)=>{const t=T(i);g.fillStyle=c;g.fillRect(t.x*S+inset,t.y*S+inset,S-2*inset,S-2*inset)};
 const ring=(i,c,w=S*.08,inset=0)=>{const t=T(i);g.strokeStyle=c;g.lineWidth=w;g.strokeRect(t.x*S+inset+w/2,t.y*S+inset+w/2,S-2*inset-w,S-2*inset-w)};
 const bead=(i,k,c,scale=1)=>{const t=T(i),bb=b*scale,oo=(p-bb)/2;g.fillStyle=c;g.fillRect(t.x*S+(k%3)*p+oo,t.y*S+Math.floor(k/3)*p+oo,bb,bb)};
 // Edges of a set of tiles: only sides that face outside the set.
 const edges=(tiles,draw)=>{const set=new Set(tiles);for(const i of tiles){const t=T(i);
  for(const [nx,ny,x1,y1,x2,y2] of [[0,-1,0,0,1,0],[0,1,0,1,1,1],[-1,0,0,0,0,1],[1,0,1,0,1,1]]){
   const nx2=t.x+nx;if(nx2>=0&&nx2<COLS&&set.has((t.y+ny)*COLS+nx2))continue;draw((t.x+x1)*S,(t.y+y1)*S,(t.x+x2)*S,(t.y+y2)*S)}}};
 const stroke=(tiles,colour,w,dash=[])=>{g.strokeStyle=colour;g.lineWidth=w;g.setLineDash(dash);g.beginPath();edges(tiles,(a,b2,c,d)=>{g.moveTo(a,b2);g.lineTo(c,d)});g.stroke();g.setLineDash([])};

 if(layer==='salt'){
  g.fillStyle='#f6f4eecc';g.fillRect(0,0,width,height);
  for(const t of world.tiles){if(t.type!=='water')continue;const i=t.y*COLS+t.x;
   const c=t.salt==='salty'?'#ff4f9a':t.salt==='brackish'?'#ff9fc6':'#9fdcc0';for(const k of ALL)bead(i,k,c,.9)}
 }
 if(layer==='sediment'&&sediment){
  g.fillStyle='#f6f4ee99';g.fillRect(0,0,width,height);
  for(const i of sediment.reach){bead(i,4,P.silt,1.15)}
  defenseLine(g,world,S,width,P.ink);
  for(const i of sediment.starved)for(const k of CHECK)bead(i,k,accents.threat,.6);
 }
 if(layer==='ecology')drawEcologyOverlay(g,world,ecology,ecologySpecies,t=>({x:(t.x+.5)*S,y:(t.y+.5)*S}),{size:S});

 // The winter water: a pale sheet on wetland, depth bands on ground that should be dry,
 // households in it turn red, and a dashed line marks how far it reaches.
 if(showRisk&&risk.length){
  const heads=headsFor(world,world.forecast?.level??WINTER_LEVEL);
  for(const i of risk){const t=T(i);if(isDefense(t))continue;
   const d=Number.isFinite(heads[i])?heads[i]-t.elevation:.3;
   g.globalAlpha=wetland(t)?.36:.8;rect(i,wetland(t)?P.sheet:band(d));g.globalAlpha=1;
   if(t.type==='developed'&&!t.dataCenter){const n=households(t);for(let k=0;k<n;k++)bead(i,k,t.damaged?P.damaged:accents.threat)}}
  // The line marks water on ground that should be dry; flooded wetland needs no boundary.
  stroke(risk.filter(i=>!wetland(T(i))&&!isDefense(T(i))),P.ink,Math.max(1,S*.06),[S*.1,S*.1]);
 }
 // Trouble on a tile: a small ink square with a red core in its corner.
 for(const t of world.tiles)if(t.nutria||t.hyacinth||t.damaged){const x=(t.x+1)*S-S*.3,y=t.y*S+S*.04;g.fillStyle=accents.ink;g.fillRect(x,y,S*.26,S*.26);g.fillStyle=accents.threat;g.fillRect(x+S*.07,y+S*.07,S*.12,S*.12)}
 if(housingTiles.length)stroke(housingTiles,accents.threat,S*.08,[S*.14,S*.1]);
 if(proposalTiles.length){g.globalAlpha=.2;for(const i of proposalTiles)rect(i,accents.threat);g.globalAlpha=1;stroke(proposalTiles,accents.threat,S*.08)}
 if(comparison){
  for(const i of comparison.exposedGround)ring(i,accents.threat,S*.07,S*.04);
  for(const i of comparison.protectedGround)ring(i,accents.protect,S*.07,S*.04);
  for(const i of comparison.exposedDevelopment){ring(i,accents.threat,S*.12);const t=T(i);g.fillStyle=accents.threat;g.fillRect(t.x*S+S*.4,t.y*S+S*.22,S*.2,S*.36);g.fillStyle=accents.cream;g.fillRect(t.x*S+S*.46,t.y*S+S*.28,S*.08,S*.16);g.fillRect(t.x*S+S*.46,t.y*S+S*.48,S*.08,S*.06)}
 }
 for(const i of eligibleTiles){const t=T(i),x=t.x*S+S*.3,y=t.y*S+S*.3;g.fillStyle=accents.ink;g.fillRect(x,y,S*.4,S*.4);g.fillStyle=accents.you;g.fillRect(x+S*.08,y+S*.08,S*.24,S*.24)}
 // This season's event tiles: the whole tile in coral with an ink frame, above the gold squares.
 for(const i of urgentTiles){const t=T(i),x=t.x*S,y=t.y*S,b=Math.max(1,Math.round(S*.12));g.fillStyle=accents.ink;g.fillRect(x,y,S,S);g.fillStyle='#ff6a4d';g.fillRect(x+b,y+b,S-2*b,S-2*b)}
 if(restorationSites)for(const [i,site] of restorationSites){const t=T(i),x=t.x*S+S*.14,y=t.y*S+S*.14,s=S*.72;
  g.fillStyle=accents.ink;g.fillRect(x,y,s,s);
  if(site.counts){g.fillStyle='#1f8a3a';g.fillRect(x+S*.08,y+S*.08,s-S*.16,s-S*.16);g.fillStyle='#fffdf6';g.fillRect(x+s/2-S*.05,y+S*.18,S*.1,s-S*.36);g.fillRect(x+S*.18,y+s/2-S*.05,s-S*.36,S*.1)}
  else{g.fillStyle='#ffe5a3';g.fillRect(x+S*.08,y+S*.08,s-S*.16,s-S*.16);g.fillStyle=accents.ink;g.fillRect(x+s/2-S*.08,y+s/2-S*.08,S*.16,S*.16)}}
 for(const i of lastActionTiles){const t=T(i),L=S*.3,w=S*.09;g.fillStyle=accents.you;
  for(const [cx,cy,sx,sy] of [[0,0,1,1],[1,0,-1,1],[0,1,1,-1],[1,1,-1,-1]]){const x=(t.x+cx)*S,y=(t.y+cy)*S;g.fillRect(sx>0?x:x-L,sy>0?y:y-w,L,w);g.fillRect(sx>0?x:x-w,sy>0?y:y-L,w,L)}}
 if(selected>=0){ring(selected,accents.ink,S*.14,-S*.04);ring(selected,valid?accents.you:accents.threat,S*.07,S*.03)}
}

// Key swatches, painted by the same cell painter so the key always matches the map.
const SWATCHES={
 water:[{type:'water'},['shrimp']],marsh:[{type:'marsh'},[]],starved:[{type:'marsh'},[],{starved:true}],
 species:[{type:'marsh'},['bird','alligator','beetle']],forest:[{type:'forest',elevation:2},[]],swamp:[{type:'forest',elevation:1.2},['bird']],
 developed:[{type:'developed',coverCode:23},[]],wet:[{type:'developed',coverCode:23},[],{wet:true}],raised:[{type:'developed',coverCode:23,elevation:2.5},[]],
 datacenter:[{type:'developed',dataCenter:true},[]],levee:'levee',ridge:'ridge',mapped:'mapped',winter:'winter',hyacinth:[{type:'water',hyacinth:true},[]],nutria:[{type:'marsh',nutria:true},[]],
 drowned:[{type:'water',drowned:true},[]],forsale:[{type:'developed',coverCode:22,family:{status:'selling'}},[]],buyout:[{type:'meadow',buyout:true},[]],diversion:[{type:'water',kind:'diversion'},[]]
};
export const fieldLegendItems=[['marsh','Marsh · nine pixels'],['starved','Starved marsh · thinning'],['species','Species · one pixel each'],['water','Water'],['forest','Forest'],['swamp','Cypress swamp'],['developed','Households · one each'],['wet','Households in the winter water'],['raised','Raised homes'],['winter','Winter water on dry ground'],['levee','Levee · engineered wall, holds water back'],['ridge','Natural levee · higher ground the river built, no barrier'],['mapped','Mapped defense · not a barrier in the model'],['datacenter','Data center'],['hyacinth','Hyacinth'],['nutria','Nutria'],['drowned','Drowned marsh'],['forsale','House for sale'],['buyout','Bought-out lot'],['diversion','Sediment diversion']];
export function drawFieldSwatch(target,key){
 const spec=SWATCHES[key];if(!spec)return;const g=target.getContext('2d'),S=target.width;
 g.clearRect(0,0,S,target.height);g.fillStyle=P.paper;g.fillRect(0,0,S,target.height);
 if(spec==='levee'){g.lineCap='round';for(const [w,c] of [[S*.36,'#fff'],[S*.22,P.ink]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(S*.15,S/2);g.lineTo(S*.85,S/2);g.stroke()}return}
 if(spec==='ridge'){g.globalAlpha=.4;g.fillStyle=RIDGE.tint;g.fillRect(0,S*.2,S,S*.6);g.globalAlpha=1;g.strokeStyle=RIDGE.line;g.lineWidth=Math.max(1,S*.09);g.lineCap='round';g.setLineDash([S*.2,S*.14]);g.beginPath();g.moveTo(S*.1,S*.6);g.quadraticCurveTo(S*.5,S*.25,S*.9,S*.5);g.stroke();g.setLineDash([]);return}
 if(spec==='mapped'){g.strokeStyle=P.ink;g.lineWidth=Math.max(1,S*.07);g.lineCap='round';g.beginPath();g.moveTo(S*.15,S/2);g.lineTo(S*.85,S/2);g.stroke();return}
 if(spec==='winter'){BANDS.forEach(([,c],n)=>{g.fillStyle=c;g.fillRect(n*S/4,S*.25,S/4,S*.5)});return}
 const [tile,species,opts={}]=spec;
 paintCell(g,0,0,S,{x:0,y:0,elevation:1.5,leveeHealth:3,...tile},{species,...opts});
}
