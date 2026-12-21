// Horizon study. The same sourced map and rules as the game, painted as one wide pixel landscape seen from
// the Gulf looking north. The picture is drawn at low resolution and enlarged whole, so ground, grid,
// plants and houses share one pixel size. The land rolls away over a curved horizon; drag to travel it.
// Terrain, levees, homes, water and animals' habitat come from the model. Plant and animal placement
// within a tile is drawn.
import {WIDTH as W,HEIGHT as H,SEASONS,TYPES,ROLES,WINTER_LEVEL,createPlaceWorld,tileActions,performTileAction,project,habitatAt,
 households,householdsIn,winterFlood,roleProgress,roleProgressNow,levelText,absSeason,proposalOpen,pendingHousing,advanceSeason,dataCenterChoices,dataCenterAuthority,decideDataCenter,REVIEW_SEASON,termOver,stats,inheritWorld,roleDefinition,floodOutlook,sedimentReach,starvedEdge} from './island-model.mjs';
import {ecologyState,ECOLOGY_SPECIES} from './ecology.mjs';
import {ensureClock} from './simulation-clock.mjs';
import {ensureEconomy,grantProgress,grantAvailable,applyGrant} from './economy.mjs';
import {effortCapacity} from './effort-budget.mjs';
import {familyLabel} from './families.mjs';
import {surge} from './water-path.mjs';
import {bed} from './marsh-resilience.mjs';
import {leveeConnections} from './levee-art.mjs';
import {C,rnd,stamp,lean,breathe,setLook,tree,tuft,reeds,house,block,figure} from './pixel-sprites.mjs';
import {LOOKS} from './seasons.mjs';
import {READINGS,readings} from './readings.mjs';
import {drawField} from './field-view.mjs';
import {drawReading} from './readings-view.mjs';
import {uid,showCard,opening,openPrologue,openCharter,openSeason,openReview,openRemoval,openArchive,openJournal,openGrants,openGuide,openKey,legend,storyStart} from './horizon-panels.mjs';

const $=s=>document.querySelector(s),canvas=$('#land'),g=canvas.getContext('2d');
const RY=16;
let SHEAR=.1;
let world=null,before=null,view='now',selected=-1,hover=-1,wide=false,showWhere=false,camX=null,camY=10,size={w:0,h:0,px:3},L=null,scene=null,place=null,role='ecologist';
// Idle motion: T is slow time in seconds. Everything that moves is a function of it, so pausing just stops T.
// The lens paints one reading over the land; the plan shows the same tiles from above.
let lens='land',species='foodweb',plan=false,opened=false;
const STORAGE='wetland-commons-horizon-v1';
let T=0,motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,veil=null,afterVeil=null;

// ---- Projection, in landscape pixels -------------------------------------------------------------
// Parallel across, foreshortened in depth: V rows are in view, nearest rows tallest. Both directions
// are exact, so the grid, the paint and the pointer always agree on which tile is which.
function layout(){
 // The whole preserve squares up to the screen, so all four corners fit; up close the land leans a little.
 SHEAR=wide?0:.1;
 const {w,h,px}=size,V=wide?H:17,tw=wide?w/W:Math.max(16,Math.round(w*2.15/W)),sheet=Math.ceil(($('#table').getBoundingClientRect().bottom+62)/px);
 const hz=Math.round(Math.min(h*.6,Math.max(h*.4,sheet+(wide?10:16)))),curve=wide?8:Math.round(Math.min(26,w*.045)),spare=wide?curve+Math.ceil(58/px):-2;
 const m=mg();L={V,tw,hz,curve,band:h-hz-spare,minX:Math.ceil((SHEAR*(H+m)-m)*tw),maxX:(W+m-SHEAR*m)*tw-w,minY:-m,maxY:H+m-V};
 clampCam();
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function clampCam(){camX=Math.round(clamp(camX??0,L.minX,L.maxX));camY=clamp(camY,L.minY,L.maxY)}
// ---- The land around the board ------------------------------------------------------------------
// A ring of M real tiles on every side (data/preserve-surroundings.json): scenery on the board's own grid,
// so the board's edge can be brought to the middle of the screen. Nothing there can be chosen or changed.
// The outer grid is OW×OH; board tile (x,y) sits at outer (x+M,y+M).
let M=0,OW=W,OH=H,EDGE=[];
const mg=()=>wide?0:M;
const oIdx=(x,y)=>x<-M||y<-M||x>=W+M||y>=H+M?-1:(y+M)*OW+x+M;
const tileXY=(x,y)=>{const o=oIdx(x,y);return o<0?null:scene.outer[o]};
function setSurroundings(d){
 if(!d||d.width!==W+2*d.margin||d.height!==H+2*d.margin)return;
 M=d.margin;OW=d.width;OH=d.height;
 EDGE=d.types.map((type,o)=>type?{type:type==='unknown'?'meadow':type,x:o%OW,y:Math.floor(o/OW),edge:true,originalHome:true}:null);
}
const bend=X=>{const u=X/size.w*2-1;return L.curve*u*u};
const near=y=>clamp((y-camY)/L.V,0,1.2);
function P(x,y){const t=(y-camY)/L.V,X=(x+SHEAR*(H-y))*L.tw-camX;return [X,L.hz+L.band*(.5*t+.5*t*t)+bend(X)]}
function tileAtPixel(X,Y){const v=(Y-L.hz-bend(X))/L.band;if(v<0)return -1;const y=camY+(Math.sqrt(.25+2*v)-.5)*L.V,x=(X+camX)/L.tw-SHEAR*(H-y);return at(Math.floor(x),Math.floor(y))}
const at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:y*W+x;
const centre=i=>P(i%W+.5,Math.floor(i/W)+.5);
const scaleAt=y=>L.tw/31*(.55+.5*near(y));

// ---- Ground paint --------------------------------------------------------------------------------
const abgr=h=>(255<<24|parseInt(h.slice(5,7),16)<<16|parseInt(h.slice(3,5),16)<<8|parseInt(h.slice(1,3),16))>>>0;
const mix=(a,b,f)=>{const m=s=>Math.round((a>>>s&255)*(1-f)+(b>>>s&255)*f);return (255<<24|m(16)<<16|m(8)<<8|m(0))>>>0};
const pal=s=>s.split(' ').map(h=>abgr('#'+h));
// The season's paint, ready for the pixel buffer.
const PAINTS=LOOKS.map(l=>{const ground=Object.fromEntries(Object.entries(l.ground).map(([k,v])=>[k,pal(v)]));ground.unknown=ground.meadow;
 return {ground,moss:pal(l.moss),litter:ground.litter,data:ground.data,deep:ground.water.map(c=>mix(c,abgr('#2f5f88'),.3)),bank:abgr('#'+l.bank),foam:abgr('#'+l.foam),sky:pal(l.sky),far:abgr('#'+l.far),cloud:'#'+l.foam}});
let Q=PAINTS[0],season=0;
function dress(){
 season=view==='winter'?3:absSeason(world)%4;Q=PAINTS[season];setLook(season);
 for(const [k,v] of Object.entries(LOOKS[season].ui))document.documentElement.style.setProperty('--'+k,v);
}
const town=t=>t.type==='developed'||t.type==='levee';

let noise=null;
function makeNoise(){
 const RX=Math.round(L.tw);if(noise?.RX===RX&&noise.OW===OW)return;
 const n=OW*RX*OH*RY,warpX=new Float32Array(n),warpY=new Float32Array(n),tone=new Float32Array(n);
 const value=(x,y,k)=>{const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,su=u*u*(3-2*u),sv=v*v*(3-2*v),r=(p,q)=>rnd(p+q*911,k);
  return (r(a,b)*(1-su)+r(a+1,b)*su)*(1-sv)+(r(a,b+1)*(1-su)+r(a+1,b+1)*su)*sv};
 for(let b=0,c=0;b<OH*RY;b++)for(let a=0;a<OW*RX;a++,c++){const x=a/RX,y=b/RY;
  warpX[c]=value(x*1.7,y*1.9,1)*.75+value(x*6,y*6,2)*.25-.5;warpY[c]=value(x*1.7,y*1.9,3)*.75+value(x*6,y*6,4)*.25-.5;
  tone[c]=value(x*.9,y*1.1,5)*.48+value(x*2.4,y*2.8,6)*.34+value(x*8,y*7,7)*.18}
 noise={RX,OW,warpX,warpY,tone};
}
// The whole map as paint, one cell per landscape pixel at the front of the picture.
function paintGround(){
 makeNoise();const {RX,warpX,warpY,tone}=noise,RW=OW*RX,RH=OH*RY,tiles=scene.outer,board=scene.board,flood=scene.shown.flood,paint=new Uint32Array(RW*RH),wet=new Uint8Array(RW*RH);
 const wetAt=o=>board[o]>=0&&flood[board[o]];
 for(let b=0,c=0;b<RH;b++)for(let a=0;a<RW;a++,c++){
  const i=Math.floor(b/RY)*OW+Math.floor(a/RX);let j=clamp(Math.floor(b/RY+warpY[c]*.62),0,OH-1)*OW+clamp(Math.floor(a/RX+warpX[c]*.62),0,OW-1);
  if(town(tiles[i])||town(tiles[j]))j=i;
  const t=tiles[j],n=clamp((tone[c]-.5)*1.75+.5,0,.999),k=Math.floor(n*5);let ramp=t.dataCenter?Q.data:Q.ground[t.type]??Q.ground.meadow;
  // Broken colour: moss and bare mud show through the marsh, leaf litter through the forest floor, and
  // loose diagonal strokes of the next tone lie over both.
  const drift=warpX[c]-warpY[c];
  if(t.type==="marsh")ramp=drift>.34?Q.moss:drift<-.44?Q.ground.mud:ramp;else if(t.type==="forest")ramp=drift>.36?Q.moss:drift<-.36&&season>1?Q.litter:ramp;
  let p=ramp[k];
  if(t.type!=="water"&&t.type!=="developed"){
   const u=Math.floor(a/10),v=Math.floor(b/5),r=rnd(u+v*643,30);
   if(r>.74&&(a+b*2)%4<1&&a%10>1&&b%5>0)p=ramp[Math.min(4,k+1)];
   else if(r<.05&&t.type!=="forest"&&t.type!=="levee"&&rnd(a+b*1187,31)>.86)p=Q.foam;
  }
  if(t.type==='water'){wet[c]=1;if((b*3+Math.floor(a/7))%11===0&&rnd(Math.floor(a/7)+b*401,8)>.88)p=Q.foam}
  else if(wetAt(j)){ // Water over wetland lets the ground show through; over dry ground it covers.
   const dry=t.type!=='marsh'&&t.type!=='mud'&&!(t.type==='forest'&&t.elevation<1.5);
   const q=dry?Q.deep[k]:Q.ground.water[k];p=dry?q:tone[c]>.6?mix(p,q,.12):tone[c]>.585?mix(p,Q.foam,.6):mix(p,q,.6);if((b+Math.floor(a/6))%7===0&&rnd(Math.floor(a/6)+b*377,9)>.9)p=Q.foam}
  paint[c]=p;
 }
 // Where land drops to open water: a dark lip, then a broken pale line.
 for(let b=RH-1;b>2;b--)for(let a=0;a<RW;a++){const c=b*RW+a;if(!wet[c]||wetAt(Math.max(0,Math.floor((b-2)/RY))*OW+Math.floor(a/RX)))continue;if(!wet[c-RW]||!wet[c-2*RW])paint[c]=Q.bank;else if(!wet[c-3*RW]&&tone[c]>.42)paint[c]=Q.foam}
 scene.paint={paint,RX,RW};base=null;
}

// ---- Lens colours: the ecology and sediment layers use the field map's own accents -------------------
const LENS={habitat:abgr('#24877d'),feeding:abgr('#e0a530'),protect:abgr('#497cbd'),silt:abgr('#a8641e'),threat:abgr('#ff4f5e')};
function ecologyTint(w,e){
 const prot=new Set(e.protection?.protectedTiles??[]);
 return w.tiles.map((t,i)=>species==='protection'?(prot.has(i)?LENS.protect:t.type==='marsh'?LENS.habitat:0)
  :species==='foodweb'?(e.feeding[i]?LENS.feeding:e.masks[i].shrimp?LENS.habitat:0)
  :species==='feeding'?(e.feeding[i]?LENS.feeding:0):(e.masks[i][species]?LENS.habitat:0));
}

// ---- The three moments: each table row is also a view of the land ---------------------------------
function moments(){
 const future=project(world),role=ROLES[world.role],level=world.forecast?.level??0;
 const {heads}=surge(world,level),today=world.tiles.map((t,i)=>t.type!=='levee'&&Number.isFinite(heads[i])&&heads[i]>(t.type==='developed'?t.elevation:bed(t)));
 const winter=winterFlood(world),marsh=world.tiles.filter(t=>t.type==='marsh').length;
 return {
  now:{label:'This season',world,level,flood:today,marsh,homes:householdsIn(world,today.flatMap((v,i)=>v?[i]:[])),charter:`${Math.max(0,roleProgressNow(world))} of ${role.target}`},
  winter:{label:'Winter high water',world,level:WINTER_LEVEL,flood:winter.flooded,marsh,homes:householdsIn(world,winter.exposed),charter:'–'},
  future:{label:'In 30 years',world:future.world,level:WINTER_LEVEL+future.rise,flood:future.flooded,marsh:future.marsh,homes:future.households,charter:`${Math.max(0,roleProgress(world))} of ${role.target}`},
  risk:{now:new Set(winter.exposed),later:new Set(future.exposed)}
 };
}
function rebuild(){
 dress();
 const m=moments(),shown=m[view],w=shown.world;
 scene={m,shown,w,where:world.tiles.flatMap((_,i)=>tileActions(world,i).length||(dataCenterChoices(world).length&&world.forecast.site.includes(i))?[i]:[]),housing:new Set(pendingHousing(world)),site:new Set(proposalOpen(world)?world.forecast.site:[]),
  live:w.tiles.map((t,i)=>t.type==='marsh'||t.type==='water'?habitatAt(w,i):null)};
 // Two tiers of light. Coral: what this season's event touches (hyacinth mats, nutria pockets, the
 // proposed data center, parcels a developer has marked), whether or not your role can act there.
 // Gold: everywhere else you can act.
 scene.urgent=new Set([...world.tiles.flatMap((t,i)=>t.hyacinth||t.nutria?[i]:[]),...scene.site,...scene.housing]);
 scene.lit=new Set([...scene.where,...scene.urgent]);
 scene.board=new Int32Array(OW*OH).fill(-1);scene.outer=new Array(OW*OH);
 for(let o=0;o<OW*OH;o++){const x=o%OW-M,y=Math.floor(o/OW)-M,i=at(x,y);if(i>=0){scene.board[o]=i;scene.outer[o]=w.tiles[i]}else scene.outer[o]=EDGE[o]??{type:'water',edge:true,x:o%OW,y:Math.floor(o/OW)}}
 scene.defense={tiles:scene.outer.map((t,o)=>({x:o%OW,y:Math.floor(o/OW),type:t.type,mappedDefense:t.mappedDefense,defenseRemoved:t.defenseRemoved}))};
 // A lens reads the moment on show: the 30-year map in the last row, today's otherwise.
 const read=view==='future'?w:world;scene.reading=scene.ecology=scene.sediment=null;scene.tint=null;
 if(READINGS.some(r=>r.key===lens)){scene.reading=readings(read);const r=READINGS.find(x=>x.key===lens),a=abgr(r.ramp[0]),b=abgr(r.ramp[1]);scene.tint=scene.reading.values[lens].map(v=>v===null?0:mix(a,b,v))}
 else if(lens==='ecology'){const e=scene.ecology=ecologyState(read);if(species==='protection')e.protection=floodOutlook(read);scene.tint=ecologyTint(read,e)}
 else if(lens==='sediment'){const reach=sedimentReach(read);scene.sediment={reach:[...reach].filter(i=>read.tiles[i].type==='marsh'),starved:starvedEdge(read,reach),diversion:read.tiles.some(t=>t.kind==='diversion'&&t.type==='water')};
  const t=new Array(read.tiles.length).fill(0);for(const i of scene.sediment.reach)t[i]=LENS.silt;for(const i of scene.sediment.starved)t[i]=LENS.threat;scene.tint=t}
 paintGround();
}

// ---- Pixel drawing -------------------------------------------------------------------------------
const dot=(x,y,c,w=1,h=1)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
function rule([x0,y0],[x1,y1],c,w=1,h=1,gap=0){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let k=0;k<=n;k++)if(!gap||k%(gap*2)<gap)dot(x0+(x1-x0)*k/n,y0+(y1-y0)*k/n,c,w,h)}
const ring=i=>{const x=i%W,y=Math.floor(i/W);return [P(x,y),P(x+1,y),P(x+1,y+1),P(x,y+1)]};
function outline(i,c,w=1,gap=0){if(Math.floor(i/W)<camY-.01)return;const r=ring(i);r.forEach((p,k)=>rule(p,r[(k+1)%4],c,w,w,gap))}
function shadow(x,y,w){g.globalAlpha=.28;dot(x-w/2,y,C.plum,Math.round(w),1);dot(x-w/2+1,y+1,C.plum,Math.max(1,Math.round(w)-2),1);g.globalAlpha=1}

// The ground only changes when the view or the map does; idle frames reuse it.
let base=null;
const showing=()=>showWhere&&view==='now';
const PAPER=abgr('#f6f4ee');
// The event tier of Show where I can act: a warm coral, above the gold of ordinary work.
const URGENT='#ff6a4d';
function land(){
 const lit=showing()?scene.lit:null,tint=scene.tint;
 if(base&&base.lit===lit&&base.tint===tint&&base.camX===camX&&base.camY===camY&&base.L===L){g.drawImage(base.canvas,0,0);return}
 const {w,h}=size,img=g.createImageData(w,h),out=new Uint32Array(img.data.buffer),{paint,RX,RW}=scene.paint,above=new Int32Array(w).fill(-1);
 const ink=abgr(C.plum),glowing=abgr('#ffd84f'),alarm=abgr(URGENT),trees=Q.far,SKY=Q.sky;
 for(let Y=0;Y<h;Y++){let left=-1;for(let X=0;X<w;X++){
  const v=(Y-L.hz-bend(X))/L.band,o=Y*w+X;
  if(v<0){const far=-v*L.band,u=(X+camX*.5)/5,e=Math.floor(u),f=u-e;
   if(far<2+4*(rnd(e,33)*(1-f)+rnd(e+1,33)*f)){out[o]=trees;left=-1;continue}
   out[o]=far<26&&rnd((Y>>1)*131+Math.floor((X+Y*3)/13),11)>.45+far/48?SKY[far<9?2:1]:SKY[0];left=-1;continue}
  const m=mg(),t=Math.sqrt(.25+2*v)-.5,y=camY+t*L.V,x=Math.min(W+m-.001,(X+camX)/L.tw-SHEAR*(H-y)),i=at(Math.floor(x),Math.floor(y));
  // Below the last row of the whole map: more ground in shade, under the buttons, not part of play.
  if(wide&&y>=H){out[o]=mix(paint[Math.floor((2*H-y-.01+M)*RY)*RW+Math.floor((x+M)*RX)],ink,.42);left=above[X]=-1;continue}
  const around=i<0&&x>=-m&&y>=-m&&y<H+m&&scene.outer[oIdx(Math.floor(x),Math.floor(y))];
  if(i<0&&!around){out[o]=SKY[0];left=above[X]=-1;continue}
  let p=paint[Math.floor((y+M)*RY)*RW+Math.floor((x+M)*RX)];const id=i<0?-2:i;
  // Grid lines on the board only; one line where the board meets the land around it.
  if((left!==-1&&left!==id)||(above[X]!==-1&&above[X]!==id))p=mix(p,ink,t<.2?.16:.27);
  // Showing where you can act: those tiles warm to gold and the rest of the land steps back.
  if(i<0)p=lit||tint?mix(p,lit?ink:PAPER,lit?.4:.6):mix(p,ink,.14);
  else if(lit)p=scene.urgent.has(i)?mix(p,alarm,.3):lit.has(i)?mix(p,glowing,.3):mix(p,ink,.34);
  else if(tint){const c=tint[i];p=c?mix(p,c,.62):mix(p,PAPER,.55)}
  if(t<.13)p=mix(p,SKY[1],t<.04?.4:t<.085?.25:.12);
  out[o]=p;left=id;above[X]=id;
 }}
 g.putImageData(img,0,0);const copy=document.createElement('canvas');copy.width=w;copy.height=h;copy.getContext('2d').drawImage(canvas,0,0);base={canvas:copy,camX,camY,L,lit,tint};
}
function levee(x,y){
 const s=scaleAt(y),h=Math.max(3,Math.round(10*s)),cw=Math.max(2,Math.round(4*s)),ch=Math.max(1,Math.round(1.6*s));
 const arms=leveeConnections(scene.defense,oIdx(x,y),OW).sort((a,b)=>a[1]-b[1]);
 // Grass bank: columns dropped from the crest, lit on the left; then the gravel path along the top.
 for(const [dx,dy] of arms){const a=P(x+.5,y+.5),b=P(x+.5+dx*.5,y+.5+dy*.5),n=Math.max(1,Math.ceil(Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))));
  for(let k=0;k<=n;k++){const X=a[0]+(b[0]-a[0])*k/n,Y=a[1]+(b[1]-a[1])*k/n;
   for(let q=h;q>=0;q--){const grow=Math.round((h-q)*(dy?.55:.25)),r=rnd((Math.round(X+camX)>>1)+(q>>1)*57,12);dot(X-cw/2-grow,Y-q,q===0?C.deep:q+(r-.5)*h*.5>h*.6?C.bankLight:q+(r-.5)*h*.5>h*.25?C.bank:C.bankDark,cw+grow*2,1)}}}
 for(const [dx,dy] of arms){const a=P(x+.5,y+.5),b=P(x+.5+dx*.5,y+.5+dy*.5);a[1]-=h;b[1]-=h;a[0]-=cw/2;b[0]-=cw/2;rule([a[0],a[1]+1],[b[0],b[1]+1],C.crestEdge,cw,ch);rule(a,b,C.crest,cw,ch)}
}
// Smooth 0-1 variation over the map, for things that grow in patches.
function patch(x,y,k){const u=x/3.2,v=y/2.6,a=Math.floor(u),b=Math.floor(v),f=u-a,e=v-b,r=(p,q)=>rnd(p+q*97,k);return (r(a,b)*(1-f)+r(a+1,b)*f)*(1-e)+(r(a,b+1)*(1-f)+r(a+1,b+1)*f)*e}
// Wind arrives in slow waves across the land; each plant answers a little differently.
const GUST=[.95,.75,1.15,1];
const wind=(x,y,k=0)=>motion||T?Math.round(Math.sin(T*.55-x*.42+y*.23+k*1.7)*Math.sin(T*.13+x*.11)*GUST[season]):0;
function standing(x,y){
 const b0=at(x,y),t=tileXY(x,y);if(!t)return;
 const i=b0>=0?b0:10000+oIdx(x,y),s=scaleAt(y),flooded=b0>=0&&scene.shown.flood[b0],m=scene.m.risk,spot=(a,b)=>P(x+a,y+b),live=b0>=0?scene.live[b0]:null;
 const wetBeside=()=>[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>tileXY(x+a,y+b)?.type==='water');
 if(t.type==='levee')return levee(x,y);
 if(t.type==='forest'){
  // Trees in front of a home or a levee stay young, so the line and the houses can be read.
  const low=[1,2].some(d=>[-1,0,1].some(e=>{const n=tileXY(x+e,y-d);return n&&town(n)})),q=s*(low?.5:.85+.3*rnd(i,1));
  if(tileXY(x,y-1)?.type==='developed'){lean(g,tree(i%13,s*.45),...spot(.93,.8),wind(x,y));lean(g,tuft(i%5,s*.6),...spot(.35,.8),wind(x,y,1));return}
  if(!low&&rnd(i,2)>.45){const [a,b]=spot(.72+.1*rnd(i,3),.34);shadow(a,b,9*s);lean(g,tree(i%11+3,q*.82),a,b,wind(x,y,1))}
  const [a,b]=spot(.3+.2*rnd(i,4),.62+.15*rnd(i,5));shadow(a,b,11*s);lean(g,tree(i%13,q),a,b,wind(x,y));
  if(rnd(i,6)>.5)lean(g,tuft(i%5,s*.6),...spot(.78,.85),wind(x,y,2));return}
 if(t.type==='marsh'){
  // Thickets and open ground: how much grows here drifts across the marsh in patches several tiles wide.
  const shore=wetBeside(),dense=patch(x,y,40),n=t.nutria?0:dense>.62?4:dense>.5?2:dense>.34?1:0,gold=patch(x,y,44)>.45;
  for(let k=0;k<n;k++)lean(g,tuft((i+k*3)%9,s*(.55+.5*rnd(i,k+80)),gold||k===1),...spot(.1+.8*rnd(i,k+90),.25+.68*(k+rnd(i,k+100)*.7)/n),wind(x,y,k*.6));
  if(!n)stamp(g,tuft(i%9,s*.42,false),...spot(.2+.6*rnd(i,110),.7));
  if(shore&&rnd(i,13)>.3)lean(g,reeds(i%7,s*.9),...spot(.3+.4*rnd(i,14),.88),wind(x,y,1.5));
  if(t.restoredByPlayer){const [a,b]=spot(.5,.5),h=Math.round(13*s);dot(a,b-h,C.bark,1,h);dot(a+1,b-h,C.gold,Math.round(6*s),Math.max(2,Math.round(4*s)))}
  if(t.nutria){const [a,b]=spot(.55,.7);shadow(a,b,8);breathe(g,figure('nutria'),a,b,Math.sin(T*2+i)>.5)}
  else if(live?.bird&&shore&&rnd(i,15)>.62){const [a,b]=spot(.7,.6);shadow(a,b,5);stamp(g,figure(L.tw<27?'egretSmall':Math.sin(T*.35+i*2.1)>.82?'egretDip':'egret'),a,b)}
  else if(L.tw>=27&&live?.alligator&&shore&&rnd(i,16)>.82)stamp(g,figure('gator'),...spot(.5,.92));return}
 if(t.type==='developed'){
  const n=households(t);if(t.edge){const [a,b]=spot(.5,.78);shadow(a+1,b,24*s);stamp(g,house('dry',s,false),a,b);return}if(t.dataCenter||n<=0){const [a,b]=spot(.5,.85);if(t.dataCenter){shadow(a,b,20*s);stamp(g,block(false,'dry',s*1.1),a,b)}return}
  const risk=m.now.has(i)?'now':m.later.has(i)?'later':'dry',[a,b]=spot(n<=2?.6:.5,.78);shadow(a+1,b,24*s);
  const art=n<=2?house(risk,s,t.elevation>bed(t)+.05):block(n>=6,risk,s);stamp(g,art,a,b);
  // Chimney smoke on the cooler days, from houses the water has not reached.
  if(season>1&&n<=2&&!flooded&&s>.5)for(let k=0;k<4;k++){const f=(T*.13+k/4+rnd(i,130))%1,cx=a-art.width/2+Math.round(19*s)*.72+1;g.globalAlpha=.6*(1-f);dot(cx+Math.sin(f*5+i)*2+f*5,b-art.height-f*15*s,C.white,f<.35?1:2,f<.35?1:2)}g.globalAlpha=1;
  if(t.family&&m.now.has(i)){const [c,d]=spot(.02,.97);if(!flooded)shadow(c,d,7);breathe(g,figure((flooded?'wading':'person')+(L.tw<27?'Small':''),i%4),c,d,Math.sin(T*1.1+i*1.3)>.35);if(flooded&&L.tw>=27){const r=4+Math.round((T*.8+rnd(i,131)*4)%4);g.globalAlpha=.75-r*.07;dot(c-r-2,d,C.white,2);dot(c+r,d,C.white,2);g.globalAlpha=1}}return}
 // A hyacinth mat: a raft of glossy rosettes over most of the tile, with lavender flower spikes.
 if(t.type==='water'&&t.hyacinth){const n=Math.max(8,Math.round(22*s)),w=Math.max(2,Math.round(4*s));
  for(let k=0;k<n;k++){const [a,b]=spot(.12+.76*rnd(i,k+300),.18+.7*rnd(i,k+320)),bob=Math.sin(T*.6+k*1.7+i)>.6?1:0;
   dot(a-w/2,b+bob,'#2f6f3c',w+1,2);dot(a-w/2+1,b-1+bob,'#5fae5a',w-1,1);
   if(rnd(i,k+340)>.55){dot(a,b-3+bob,'#3f7d4a',1,2);dot(a-1,b-5+bob,'#b9a2f2',3,2);dot(a,b-6+bob,'#e6dcff',1,1)}}
  return}
 if(t.type==='water'&&!flooded&&rnd(i,120)>.6&&t.salt!=='salty'){for(let k=0;k<3;k++){const [a,b]=spot(.25+.5*rnd(i,k+121),.35+.45*rnd(i,k+125));const bob=Math.sin(T*.5+k*2+i)>.4?1:0;dot(a+bob,b,'#4f9a62',3,1);dot(a+1+bob,b-1,k?'#86c06c':'#ff9fbe',1,1)}return}
 if(t.type==='mud'||t.type==='meadow'||t.type==='sand'){if(rnd(i,17)>.35)stamp(g,tuft(i%9,s*.5),...spot(.2+.6*rnd(i,18),.4+.4*rnd(i,19)))}
}
function stakes(i){const r=ring(i);outline(i,C.stake,1,2);for(const [a,b] of r){dot(a,b-5,C.white,1,5);dot(a,b-6,C.stake,2,2)}}
// Light standing up from an edge of a tile: fading as it climbs, with brighter lines travelling upward.
function beam(p,q,h,a,c){
 const n=Math.max(1,Math.round(q[0]-p[0])),Y=k=>Math.round(p[1]+(q[1]-p[1])*k/n),X=Math.round(p[0]),tall=Math.max(4,Math.round(h)),bands=5;
 for(let k=0;k<n;){let e=k+1;while(e<n&&Y(e)===Y(k))e++;const x=X+k,y=Y(k),w=e-k;k=e;
  for(let b=0;b<bands;b++){const lo=Math.round(tall*b/bands),hi=Math.round(tall*(b+1)/bands);g.globalAlpha=a*(1-b/bands)**1.4;dot(x,y-hi,c,w,hi-lo)}
  for(let m=0;m<2;m++){const f=wrap(T*.4+m/2,1);g.globalAlpha=Math.min(1,a*1.7)*(1-f);dot(x,y-Math.round(f*tall*1.15),'#fffbe0',w,1)}}
 g.globalAlpha=1;
}
function sparks(i,n,h){
 for(let k=0;k<n;k++){const f=wrap(T*(.22+.12*rnd(i,k+220))+rnd(i,k+226),1),[a,b]=P(i%W+.1+.8*rnd(i,k+232),Math.floor(i/W)+.3+.6*rnd(i,k+238));
  g.globalAlpha=Math.sin(f*Math.PI);dot(a,b-f*h,k%2?'#fffbe0':C.gold,1,2)}
 g.globalAlpha=1;
}
// Which light a tile carries, if any. Neighbouring tiles you can act on share one border.
function glowOf(i,y){
 const s=scaleAt(y),sel=i===selected;if(y<camY-.01)return null;
 if(sel||i===hover)return {h:(sel?30:17)*s,a:sel?.8:.62,c:sel?C.gold:C.white,n:sel?7:0,open:()=>true};
 if(showing()&&scene.urgent.has(i))return {h:(21+5*Math.sin(T*2.1-i%W*.55+y*.4))*s,a:.75,c:URGENT,n:3,open:(dx,dy)=>!scene.urgent.has(at(i%W+dx,y+dy))};
 if(showing()&&scene.lit.has(i))return {h:(15+4*Math.sin(T*1.3-i%W*.55+y*.4))*s,a:.6,c:'#ffe069',n:2,open:(dx,dy)=>{const j=at(i%W+dx,y+dy);return !scene.lit.has(j)||scene.urgent.has(j)}};
 return null;
}
// ---- What drifts ---------------------------------------------------------------------------------
const wrap=(v,n)=>((v%n)+n)%n;
// Light on the water: short dashes that open, slide a little and close.
function glints(first,last,inView){
 const m=mg();
 for(let y=Math.max(-m,first);y<=last;y++)for(let x=-m;x<W+m;x++){const b=at(x,y),i=b>=0?b:10000+oIdx(x,y),wet=tileXY(x,y)?.type==='water'||(b>=0&&scene.shown.flood[b]);if(!wet||!inView(x,y))continue;
  for(let k=0;k<2;k++){const f=wrap(T*(.06+.03*rnd(i,k+140))+rnd(i,k+142),1);if(f>.4)continue;const n=Math.round(Math.sin(f/.4*Math.PI)*5*scaleAt(y));if(n<1)continue;
   const [a,b]=P(x+.15+.6*rnd(i,k+144)+f*.3,y+.15+.7*rnd(i,k+146));g.globalAlpha=.8;dot(a-n/2,b,Q.cloud,n,1)}}
 g.globalAlpha=1;
}
function clouds(){
 const top=Math.round(($('#table').getBoundingClientRect().bottom+72)/size.px);
 for(let k=0;k<5;k++){const w=34+Math.round(30*rnd(k,150)),X=Math.round(wrap(rnd(k,151)*(size.w+120)+T*(.7+.5*rnd(k,152))-camX*.12,size.w+120)-70),Y=Math.round(top+(L.hz-top)*(.1+.55*rnd(k,153)));
  g.globalAlpha=.75;dot(X,Y,Q.cloud,w,2);dot(X+w*.15,Y-2,Q.cloud,Math.round(w*.55),2);dot(X+w*.3,Y-4,Q.cloud,Math.round(w*.25),2);dot(X-w*.12,Y+2,Q.cloud,Math.round(w*.8),1)}
 g.globalAlpha=1;
}
// A place for a drifting thing: fixed to the land, so it moves with the view, and wrapped to the screen.
const adrift=(k,vx,vy,sway)=>{const h=size.h-L.hz+10,Y=wrap(rnd(k,161)*h+T*vy-camY*L.band/L.V,h),X=wrap(rnd(k,160)*size.w+T*vx-camX+Math.sin(T*.6+k)*sway,size.w);return [X,L.hz-4+bend(X)+Y]};
function drifting(){
 if(season===0){ // Petals on the wind, and a few butterflies.
  for(let k=0;k<26;k++){const [x,y]=adrift(k,3.2,2,7);dot(x,y,k%3?'#f9b9c8':C.white,Math.sin(T*1.4+k)>0?2:1,1)}
  for(let k=0;k<7;k++){const [x,y]=adrift(k+60,1.4*(k%2?1:-1),.2,16),Y=y+Math.sin(T*.9+k)*5,open=Math.sin(T*5+k*2)>-.1,c=['#ff9440','#b06bd0','#ffd23f'][k%3];if(open){dot(x-2,Y-1,c,2,2);dot(x+1,Y-1,c,2,2)}else dot(x-1,Y-2,c,3,2);dot(x,Y-1,C.plum,1,2)}
 }else if(season===1){ // Slow cloud shadows, dragonflies and blinking fireflies.
  for(let k=0;k<3;k++){const X=wrap(k*size.w*.6+T*2.2-camX,size.w*1.8)-size.w*.4,Y=L.hz+bend(clamp(X+50,0,size.w))+14+L.band*(.12+.27*k);g.globalAlpha=.1;for(let r=0;r<18;r++){const n=Math.round(Math.sqrt(1-((r-9)/9.5)**2)*62);dot(X+60-n+rnd(r>>1,k+170)*12,Y+r,'#1c3f66',n*2,1)}g.globalAlpha=1}
  for(let k=0;k<34;k++){const [x,y]=adrift(k+100,.5,-.35,6),b=Math.sin(T*.8+k*2.4);if(b<.25)continue;g.globalAlpha=.28;dot(x-1,y-1,'#fff2a0',3,3);g.globalAlpha=b>.6?1:.7;dot(x,y,'#fff7bf');g.globalAlpha=1}
  for(let k=0;k<5;k++){const [x,y]=adrift(k+150,2.4*(k%2?1:-1),0,20);dot(x-2,y,'#2c8fa3',5,1);if(Math.sin(T*7+k)>0)dot(x-1,y-1,'#e8fbff',3,1)}
 }else if(season===2){ // Falling leaves, and a line of pelicans now and then.
  for(let k=0;k<38;k++){const [x,y]=adrift(k+200,2.4,3,10),turn=Math.sin(T*1.6+k*1.9);dot(x,y,['#e2612f','#f5a53c','#c9423a','#fad36b'][k%4],turn>.2?2:1,turn<-.4?2:1)}
  const f=(T/75+.35)%1,X=size.w+30-f*(size.w+90);for(let k=0;k<7;k++){const x=X+k*8,y=L.hz-24+Math.sin(T*.4)*3+Math.abs(k-2)*2,up=Math.sin(T*2.2-k*.7)>0;dot(x,y,C.plum,3,1);dot(x-2,y+(up?-1:1),C.plum,2,1);dot(x+3,y+(up?-1:1),C.plum,2,1)}
 }else{ // Low mist sliding over the marsh.
  for(let k=0;k<9;k++){const w=90+Math.round(80*rnd(k,180)),X=wrap(rnd(k,181)*(size.w+220)+T*(1.1+.8*rnd(k,182))-camX,size.w+220)-190,v=.04+.8*rnd(k,183);g.globalAlpha=.2;for(let r=0;r<6;r++){const cut=Math.abs(r-2.5)*9+rnd(r+k*9,184)*14,x=X+cut,y=L.hz+L.band*v+bend(clamp(x+w/2,0,size.w))+r*2+Math.sin(T*.3+k)*2;dot(x,y,'#fbfbff',Math.max(4,Math.round(w-cut*2)),2)}}
  g.globalAlpha=1;
 }
}
// A new season crosses from left to right: ahead of it scattered pixels turn first, behind it the last few fill in.
function drop(){
 const c=document.createElement('canvas');c.width=size.w;c.height=size.h;c.getContext('2d').drawImage(canvas,0,0);
 const cells=[];for(let y=0;y<size.h;y+=3)for(let x=0;x<size.w;x+=3)cells.push([x,y,x/size.w*.68+rnd(x+y*997,191)*.32]);
 cells.sort((a,b)=>a[2]-b[2]);veil={canvas:c,g:c.getContext('2d'),cells,done:0,start:performance.now()};
}
function wash(){
 const f=Math.min(1,(performance.now()-veil.start)/5000),until=Math.floor(f*veil.cells.length);
 for(;veil.done<until;veil.done++){const [x,y]=veil.cells[veil.done];veil.g.clearRect(x,y,3,3)}
 g.drawImage(veil.canvas,0,0);if(f>=1){veil=null;const go=afterVeil;afterVeil=null;go?.()}
}
let lastFrame=0;
function tick(now){
 requestAnimationFrame(tick);if(!scene)return;if(veil){draw();return}
 if(!motion||now-lastFrame<110)return;T+=Math.min(.2,(now-lastFrame)/1000);lastFrame=now;draw();
}
let queued=false;
function draw(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;if(scene)paint()})}}
function paint(){
 land();clouds();
 const m=mg(),first=Math.ceil(camY-.35),last=Math.min(H+m-1,Math.ceil(camY+L.V*1.02));
 const inView=(x,y)=>{const X=P(x+.5,y+.5)[0];return X>-L.tw&&X<size.w+L.tw};
 glints(first,last,inView);
 for(let y=Math.max(-m,first);y<=last;y++)for(let x=-m;x<W+m;x++){if(!inView(x,y))continue;const i=at(x,y);if(i<0){standing(x,y);continue}
  const light=glowOf(i,y),r=light&&ring(i);
  if(light){ // The far edge glows behind whatever stands here; the near edge glows in front of it.
   const edges=[[0,-1,r[0],r[1]],[-1,0,r[0],r[3]],[1,0,r[1],r[2]],[0,1,r[3],r[2]]].filter(([dx,dy])=>light.open(dx,dy));
   for(const [,,p,q] of edges)rule([p[0],p[1]+1],[q[0],q[1]+1],C.plum,1,1);for(const [,,p,q] of edges)rule(p,q,light.c,1,1);
   if(light.open(0,-1))beam(r[0],r[1],light.h,light.a,light.c)}
  if(i===selected){g.globalAlpha=.4;const r=ring(i);for(let Y=Math.ceil(r[0][1]);Y<r[3][1];Y++){const f=(Y-r[0][1])/(r[3][1]-r[0][1]);dot(r[0][0]+(r[3][0]-r[0][0])*f,Y,C.gold,Math.round(r[1][0]-r[0][0]),1)}g.globalAlpha=1;outline(i,C.plum,2);outline(i,C.gold,1)}
  if(view==='now'&&(scene.site.has(i)||scene.housing.has(i)))stakes(i);
  standing(x,y);
  if(light){if(light.open(0,1))beam(r[3],r[2],light.h*.7,light.a*.35,light.c);if(light.n)sparks(i,light.n,light.h*1.5)}}
 drifting();
 if(hover>=0&&hover!==selected&&Math.floor(hover/W)>=first&&inView(hover%W,Math.floor(hover/W)))outline(hover,C.white,1);
 if(selected>=0&&Math.floor(selected/W)>=first&&inView(selected%W,Math.floor(selected/W))){outline(selected,C.plum,2);outline(selected,C.gold,1);
  const [a,b]=centre(selected),top=b-Math.round(44*scaleAt(Math.floor(selected/W)))+(Math.sin(T*2)>0?1:0);for(let r=0;r<6;r++){dot(a-6+r,top+r-1,C.plum,13-r*2,2)}for(let r=0;r<5;r++)dot(a-4+r,top+r,C.gold,9-r*2,1)}
 if(veil)wash();
}

// ---- The table, the place, the sun ---------------------------------------------------------------
// The rules' own wording, less what this version does not have (an archive) or calls by another name.
const outlook=()=>world.forecast.text.replace(' Your map and all three indices will be saved to the archive.','').replace('before fall','before autumn');
// At or below this many funds the purse turns red, and the Funds button says where more can come from.
const LOW_FUNDS=3;
// The role's grant programme, if it has one, and whether this year's application is still open.
const grantKey=()=>({ecologist:'wetland',planner:'resilience'})[world.role];
const grantOpen=()=>Boolean(grantKey()&&grantAvailable(world)&&!termOver(world));
function text(){
 const role=ROLES[world.role];
 // Effort refills each season and funds carry over, so only effort is drawn as a meter.
 const full=effortCapacity(world);
 $('#purse').innerHTML=`<span><b>${world.effort}</b> of ${full} effort left</span> <i aria-hidden="true">${Array.from({length:full},(_,k)=>`<u${k<world.effort?' class="left"':''}></u>`).join('')}</i> <span class="${world.funds<=LOW_FUNDS?'low':''}" title="Funds carry over from season to season. Grants, taxes and the state add to them."><b>${world.funds}</b> fund${world.funds===1?"":"s"}</span>`;
 $('#purse span').title=`Effort refills to ${full} when the season ends. Grants add funds, never effort.`;
 $('#charterHead').textContent={ecologist:'Marsh you restored',planner:'Households made safe',developer:'New homes'}[world.role];
 $('#rows').replaceChildren(...['now','winter','future'].map(k=>{
  const m=scene.m[k],tr=document.createElement('tr');tr.className=k===view?'on':'';
  tr.innerHTML=`<th scope="row"><button aria-pressed="${k===view}">${m.label}</button></th><td>${levelText(m.level)}</td><td>${m.marsh} tiles</td><td class="${m.homes?'bad':''}">${m.homes||'None'}</td><td>${m.charter}</td>`;
  tr.onclick=()=>{view=k;rebuild();text();draw();$('#rows tr.on button').focus({preventScroll:true})};return tr}));
 const a=absSeason(world),q=a%4;$('#sunSeason').textContent=SEASONS[q];$('#sunYear').textContent=`Term ${world.generation??1}`;
 $('#sun').setAttribute('aria-label',`${SEASONS[q]}, term ${world.generation??1}`);
 const s=$('#sunDisc').getContext('2d');s.clearRect(0,0,36,36);
 for(let y=0;y<36;y++)for(let x=0;x<36;x++){const dx=x-17.5,dy=y-17.5,r=Math.hypot(dx,dy);if(r>17)continue;
  const part=(Math.atan2(dx,-dy)/(Math.PI*2)+1)%1*4,on=part<q+1,n=rnd((y>>1)*37+(x>>2),20);s.fillStyle=r>15.6?(on?'#e58a2e':LOOKS[season].ui.rule):on?(dy<-5&&n>.4?'#ffe487':n>.75?'#ffb637':C.gold):n>.6?C.white:LOOKS[season].ui.pale;s.fillRect(x,y,1,1)}
 $('#undo').disabled=!before;$('#end').textContent=`End ${SEASONS[q].toLowerCase()}`;$('#end').disabled=Boolean(veil||locked());$('#still').setAttribute('aria-pressed',!motion);$('#where').setAttribute('aria-pressed',showWhere);$('#wide').setAttribute('aria-pressed',wide);
 $('#roleName').textContent=role.name;
 const e=world.economy,key={ecologist:'wetland',planner:'resilience'}[world.role];
 // One Funds button for every role: it reads as a grant's progress while one runs, and turns gold while an application is open.
 $('#grants').hidden=false;$('#grants').textContent=e?.activeGrant?`Funds · grant ${grantProgress(world)} of 3`:grantOpen()?'Funds · grant open':'Funds';
 $('#grants').classList.toggle('open',!e?.activeGrant&&grantOpen());
 $('#lens').value=lens;$('#planBtn').setAttribute('aria-pressed',plan);document.body.classList.toggle('lens-on',lens!=='land');
 legend(lens,scene,{species,setSpecies:k=>{species=k;rebuild();text();draw()}});drawPlan();
 const node=$('#place');
 // Once the parish has appointed someone else the map stays to look at, but nothing on it is yours to change.
 if(world.support?.removed){node.innerHTML='<p><b>The parish has appointed someone else.</b> <span>The map stays here to look at. Start a new term to take up a role again.</span></p>';
  const b=document.createElement('button');b.className='act';b.textContent='Start a new term';b.onclick=again;node.append(b);return}
 // After the spring review the term is over: the map stays to look at, and the next term can start from it.
 if(termOver(world)){node.innerHTML='<p><b>Your term is over.</b> <span>The map stays here to look at. Hand over the preserve and the next term starts from it exactly as you left it.</span></p>';
  const b=document.createElement('button');b.className='act';b.textContent='Hand over the preserve';b.onclick=handOver;node.append(b);return}
 if(selected<0){node.innerHTML='<p><b></b> <span></span></p>';node.querySelector('b').textContent=`${world.forecast.name}.`;node.querySelector('span').textContent=outlook();return}
 const t=world.tiles[selected],name=t.family&&t.type==='developed'?familyLabel(t):t.dataCenter?'Data center':t.type==='marsh'&&t.nutria?'Marsh grazed by nutria':t.hyacinth?'Hyacinth mat':TYPES[t.type],site=scene.site.has(selected),actions=site?dataCenterChoices(world).map(c=>({...c,title:c.commit,cost:0})):tileActions(world,selected);
 node.innerHTML='<p><b></b></p>';node.querySelector('b').textContent=site?'Proposed data center':name;
 for(const x of actions){const b=document.createElement('button');b.className='act';b.textContent=x.title;b.disabled=x.effort>world.effort||x.cost>world.funds;
  b.onclick=()=>{if(locked())return;const was=structuredClone(world),r=site?decideDataCenter(world,x.id):performTileAction(world,x.id,selected);if(r.ok)before=was;else world=was;rebuild();text();draw();say(r.message);save()};
  const s=document.createElement('small');s.innerHTML=`<b>${x.effort}</b> effort`+(x.cost?`, <b>${x.cost}</b> funds`:'');node.append(b,s)}
 if(!actions.length){const s=document.createElement('p');s.textContent=site?dataCenterAuthority(world):`The ${role.name} has nothing to do here this season.`;node.append(s)}
 // Say which of the two is short: effort waits for the season to end, funds can come from a grant.
 const shortFunds=actions.some(x=>x.cost>world.funds),shortEffort=actions.some(x=>x.effort>world.effort&&!(x.cost>world.funds));
 if(shortFunds||shortEffort){const p=document.createElement('p');p.className='short';
  const parts=[];
  if(shortEffort)parts.push(`Not enough effort: it refills to ${effortCapacity(world)} when the season ends. Grants add funds, not effort.`);
  if(shortFunds)parts.push(grantOpen()?'Not enough funds. A grant application is open: it pays 6 funds now.':`Not enough funds. They come in when the season ends (local taxes 3, the state 12 each spring)${grantKey()?'; this year’s grant has been used':''}.`);
  p.textContent=parts.join(' ');node.append(p);
  if(shortFunds&&grantOpen()){const b=document.createElement('button');b.className='act';b.textContent='See grants';b.onclick=()=>openGrants(app);node.append(b)}}
}
let quiet;function say(m){$('#status').textContent=m??'';clearTimeout(quiet);quiet=setTimeout(()=>$('#status').textContent='',5000)}
function choose(i){selected=i;text();draw()}

// ---- The turn of the season ----------------------------------------------------------------------
function endSeason(){
 if(veil||!world||locked())return;
 if(view!=='now'){view='now';rebuild();paint()}
 say('');if(motion&&!plan)drop();
 advanceSeason(world);before=null;selected=-1;hover=-1;rebuild();text();save();
 if(motion&&!plan){afterVeil=()=>{text();report()};draw()}else{draw();report()}
}
const again=()=>showOpening();
const handOver=()=>showOpening({world:structuredClone(world)});
// Nothing on the map is the player's to change once the parish has removed them or the term is over.
const locked=()=>Boolean(world.support?.removed||termOver(world));
function report(){
 if(world.support?.removed)return openRemoval(world,{again});
 if(world.season===REVIEW_SEASON)return openReview(world,{handOver,archive:id=>openArchive(app,id)});
 openSeason(world,{onContinue:()=>{
  // Bring a proposed site into view, since it has to be found before it can be decided.
  const s=[...scene.site];if(s.length){const mid=k=>s.reduce((n,i)=>n+k(i),0)/s.length;lookAt(mid(i=>i%W),mid(i=>Math.floor(i/W)));draw()}}});
}
// ---- Travelling the land, and choosing a tile ----------------------------------------------------
function travel(x,y){camX=x;camY=y;clampCam();draw()}
const pointer=e=>tileAtPixel(Math.floor(e.clientX/size.px),Math.floor(e.clientY/size.px));
const ROW=()=>L.band/L.V;
let drag=null;
canvas.onpointerdown=e=>{if(e.button||!scene)return;drag={x:e.clientX,y:e.clientY,camX,camY,moved:false};canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!scene)return;if(!drag){const i=pointer(e);if(i!==hover){hover=i;draw()}return}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5)drag.moved=true;
 if(drag.moved){hover=-1;canvas.classList.add('dragging');travel(drag.camX-dx/size.px,drag.camY-dy/size.px/ROW())}};
canvas.onpointerup=e=>{if(drag&&!drag.moved)choose(pointer(e));drag=null;canvas.classList.remove('dragging')};
canvas.onpointercancel=()=>{drag=null;canvas.classList.remove('dragging')};
canvas.onpointerleave=()=>{if(hover>=0){hover=-1;draw()}};
canvas.addEventListener('wheel',e=>{if(!scene)return;e.preventDefault();const side=e.shiftKey&&!e.deltaX;travel(camX+(side?e.deltaY:e.deltaX)/size.px,camY+(side?0:e.deltaY)/size.px/ROW())},{passive:false});
function bringIntoView(i){
 const y=Math.floor(i/W);if(y<camY+1)camY=y-1;if(y>camY+L.V*.82)camY=y-L.V*.82;clampCam();
 const X=centre(i)[0],edge=L.tw*1.5;if(X<edge)camX+=X-edge;else if(X>size.w-edge)camX+=X-size.w+edge;clampCam()}
canvas.onkeydown=e=>{
 const go={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!go||!scene)return;e.preventDefault();
 const i=selected<0?18*W+22:at(selected%W+go[0],Math.floor(selected/W)+go[1]);if(i<0)return;bringIntoView(i);choose(i)};
$('#end').onclick=endSeason;
$('#still').onclick=()=>{motion=!motion;text();draw()};
$('#undo').onclick=()=>{if(!before)return;world=before;before=null;rebuild();text();draw();save();say('Last action undone.')};
$('#where').onclick=()=>{showWhere=!showWhere;if(showWhere&&view!=='now'){view='now';rebuild()}text();draw();
 if(showWhere)say(whereText());else say('')};
// What the two tiers of light mean this season, in one line.
function whereText(){
 const n=k=>world.tiles.filter(t=>t[k]).length,plural=(c,one,many)=>`${c} ${c===1?one:many}`;
 const parts=[n('hyacinth')&&plural(n('hyacinth'),'hyacinth mat','hyacinth mats'),n('nutria')&&plural(n('nutria'),'nutria tile','nutria tiles'),
  scene.site.size&&'the proposed data center',scene.housing.size&&plural(scene.housing.size,'marked parcel','marked parcels')].filter(Boolean);
 const mine=scene.where.filter(i=>scene.urgent.has(i)).length,gold=scene.where.length-mine;
 const event=parts.length?`Coral: ${parts.join(', ')}${mine?` (${mine} yours to act on)`:', which your role cannot act on'}. `:'';
 return `${event}Gold: ${plural(gold,'other place','other places')} you can act.`;
}
$('#wide').onclick=()=>{
 if(!scene||veil)return;if(!wide)near0={camX,camY};wide=!wide;hover=-1;resize();
 // Coming back in: to the chosen tile if there is one, otherwise to where you were.
 if(!wide){if(selected>=0)lookAt(selected%W,Math.floor(selected/W));else if(near0)({camX,camY}=near0);clampCam()}text();draw()};
let near0=null;
function lookAt(x,y){camY=y-L.V*.6;clampCam();camX=(x+.5+SHEAR*(H-y))*L.tw-size.w/2;clampCam()}

function resize(){
 const c=scene?tileAtPixel(size.w>>1,(L.hz+size.h)>>1):-1,ui=Math.max(2,Math.round(innerWidth/480)),px=wide?Math.max(2,ui-1):ui;
 size={w:Math.ceil(innerWidth/px),h:Math.ceil(innerHeight/px),px};canvas.width=size.w;canvas.height=size.h;canvas.style.width=size.w*px+'px';canvas.style.height=size.h*px+'px';
 document.documentElement.style.setProperty('--px',ui+'px');
 if(!world)return;layout();if(c>=0)lookAt(c%W,Math.floor(c/W));paintGround();draw();
}
// ---- Plan view: the same tiles from above, north at the top ---------------------------------------
const planCanvas=$('#plan');
function drawPlan(){
 planCanvas.hidden=!plan;if(!plan||!scene)return;
 document.documentElement.style.setProperty('--plan-top',Math.ceil($('#table').getBoundingClientRect().bottom+64)+'px');
 const pg=planCanvas.getContext('2d'),{width,height}=planCanvas,lit=showing()?scene.where.filter(i=>!scene.urgent.has(i)):[],urgentTiles=showing()?[...scene.urgent]:[];
 if(scene.reading)drawReading(pg,scene.w,scene.reading,lens,width,height,{large:true,selected,eligibleTiles:lit,urgentTiles});
 else if(scene.ecology||scene.sediment)drawField(pg,scene.w,width,height,{layer:lens,ecology:scene.ecology,ecologySpecies:species,sediment:scene.sediment,risk:scene.ecology?.protection?.risk??[],showRisk:species==='protection',selected,eligibleTiles:lit,urgentTiles});
 else drawField(pg,scene.w,width,height,{showRisk:view!=='now',selected,eligibleTiles:lit,urgentTiles,proposalTiles:view==='now'?[...scene.site]:[],housingTiles:view==='now'?[...scene.housing]:[]});
}
const planTile=e=>{const r=planCanvas.getBoundingClientRect();return at(Math.floor((e.clientX-r.left)/r.width*W),Math.floor((e.clientY-r.top)/r.height*H))};
planCanvas.onclick=e=>{const i=planTile(e);if(i>=0){choose(i);lookAt(i%W,Math.floor(i/W));draw()}};
planCanvas.onkeydown=e=>canvas.onkeydown(e);
$('#planBtn').onclick=()=>{plan=!plan;text();draw();(plan?planCanvas:canvas).focus({preventScroll:true})};
$('#lens').innerHTML=`<option value="land">Landscape</option><option value="ecology">Ecology</option><option value="sediment">Sediment</option><optgroup label="Readings">${READINGS.map(r=>`<option value="${r.key}">${r.name}</option>`).join('')}</optgroup>`;
$('#lens').onchange=e=>{lens=e.target.value;rebuild();text();draw()};

// ---- Saving, starting, the opening ---------------------------------------------------------------
function save(){try{if(world&&opened)localStorage.setItem(STORAGE,JSON.stringify(world))}catch{say('This browser could not save the term. Export it from the Journal.')}}
function saved(){
 try{const w=JSON.parse(localStorage.getItem(STORAGE));
  return w&&roleDefinition(w.role)&&Array.isArray(w.tiles)&&w.tiles.length===W*H&&w.placeId===place.id&&Number.isInteger(w.season)?w:null}catch{return null}
}
function setWorld(w){
 world=w;role=w.role;ensureClock(world);ensureEconomy(world);storyStart(world);before=null;selected=-1;view='now';veil=null;afterVeil=null;
 const first=!scene;if(first)layout();rebuild();text();if(first){layout();lookAt(21,19);paintGround()}draw();
}
function start(id,seed='reed-001',from=null){
 const w=from?inheritWorld(from.world,place,seed,id):createPlaceWorld(place,seed,id);w.runId=uid();setWorld(w);
}
// The app the panels see.
const app={
 get world(){return world},get role(){return role},saved,
 preview(id,seed,from){opened=false;showWhere=true;start(id,seed,from)},
 begin(id,seed,from){showWhere=false;start(id,seed,from);opened=true;save();
  openPrologue(world,()=>openCharter(world,()=>{text();draw()}))},
 resume(){const w=saved();showWhere=false;if(w){setWorld(w);opened=true}},
 relayout(){resize()},
 changed(message,ok){if(ok){before=null;rebuild();text();draw();save()}say(message)}
};
function showOpening(handedOver=null){if($('#card').open)$('#card').close();save();opening(app,handedOver);resize()}
$('#newRun').onclick=()=>{$('#menu').open=false;showCard('Start a new term?',{body:['This term stays saved until you begin the next one. You can also save it to the map archive first.']},[['Choose a role',()=>showOpening()],['Not now']])};
$('#openJournal').onclick=()=>{$('#menu').open=false;openJournal(app)};
$('#openArchive').onclick=()=>{$('#menu').open=false;openArchive(app)};
$('#openGuide').onclick=()=>{$('#menu').open=false;openGuide()};
$('#openKey').onclick=()=>{$('#menu').open=false;openKey(app)};
$('#grants').onclick=()=>openGrants(app);
// The menu closes on any press outside it, and on Escape.
document.addEventListener('pointerdown',e=>{if($('#menu').open&&!$('#menu').contains(e.target))$('#menu').open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#menu').open){$('#menu').open=false;$('#menu summary').focus()}});
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>({guide:openGuide,archive:()=>openArchive(app)})[b.dataset.open]());
addEventListener('resize',resize);
try{
 const [r,around]=await Promise.all([fetch('data/playable-places.json'),fetch('data/preserve-surroundings.json').then(x=>x.ok?x.json():null).catch(()=>null),document.fonts.load('18px "Jersey 15"')]);if(!r.ok)throw Error(`HTTP ${r.status}`);
 setSurroundings(around);
 place=(await r.json()).places.find(p=>p.id==='preserve');
 resize();opening(app);$('#status').textContent='';document.body.dataset.ready='yes';requestAnimationFrame(tick);
}catch(error){console.error(error);$('#status').textContent='The map could not load. Start the local server and reload this page.'}
