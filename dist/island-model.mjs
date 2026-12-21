import {propagateFlood,propagateSurge} from './marsh-resilience.mjs';
import {settleSupport,ensureSupport,inheritSupport} from './support.mjs';
export {ensureSupport};
import {effortCapacity,effortRecoveryMs} from './effort-budget.mjs';
import {recordGrantWork,settleFunding} from './economy.mjs';
import {createFamilies,plural,sinceLabel,ordinal} from './families.mjs';
export const WIDTH=36,HEIGHT=30;
export const SEASONS=['Spring','Summer','Autumn','Winter'];
export const TYPES={water:'Water',mud:'Mud',sand:'Sand',developed:'Developed',levee:'Levee',forest:'Forest',marsh:'Marsh',meadow:'Open land',unknown:'Unclassified'};
export const REVIEW_SEASON=4, WINTER_LEVEL=2.3, DATA_CENTER_FUNDS=24, DATA_CENTER_TILES=12, NUTRIA_OUTBREAK_TILES=8, HYACINTH_BLOOM_TILES=6;
// The levee paradox (see DESIGN.md). Sediment reaches marsh only from a diversion, through water,
// marsh and mud, never across a levee. Starved marsh at the open-water edge drowns. Game units.
export const DATA_CENTER_PAD=1.9;
// The 30-year projection (see DESIGN.md): eight steps of about four years each. Land keeps
// changing by the same rules, nobody builds anything new, and the sea creeps up a little each
// step (a game assumption standing in for relative sea-level rise). Then the winter test runs.
// Real heights (metres above NAVD88) map to game units through two anchors: today's typical marsh
// surface in the preserve (0.48 m, 3DEP lidar; a marsh builds to about mean high water) is the game's
// marsh height, 1.15; and the winter test, WINTER_LEVEL, is water at 1.0 m, about half a metre over
// the marsh: a strong winter cold-front tide. That level is a game assumption, not an official flood
// stage. Relative sea-level rise (sea plus sinking land) is about 9 mm a year at Grand Isle (NOAA
// 8761724): 0.27 m over the 30-year projection.
export const GROUND_METRES={marsh:.48,winter:1.0,rise30:.27}, MARSH_HEIGHT=1.15;
export const GAME_PER_METRE=(WINTER_LEVEL-MARSH_HEIGHT)/(GROUND_METRES.winter-GROUND_METRES.marsh);
export const PROJECTION_STEPS=8, PROJECTION_YEARS=30, SEA_RISE_PER_STEP=Math.round(GROUND_METRES.rise30*GAME_PER_METRE/PROJECTION_STEPS*1000)/1000;
// A raised floor clears today's winter test by about 23 cm (1.23 m NAVD88): half the 30-year rise.
// In 30 years it stays dry only where marsh takes some height off the water before it arrives.
// Raise a home's floor on piers; the ground under it stays where it was (see bed() in marsh-resilience).
export function onPiers(t,h){if(h>t.elevation){if(!t.fill)t.pierGround??=t.elevation;t.elevation=h}}
export const RAISED_FLOOR=Math.round((WINTER_LEVEL+.5)*20)/20;
// Who lives where (see DESIGN.md). Households per developed tile follow the land-cover density
// class; new homes hold 2; the data center none. Fill on low ground displaces the surge onto
// nearby tiles. High ground is scarce and priced to match. All game units.
export const SALT_DIEOFF=.08, SELL_AT_ONCE=.4, ROAD_EFFORT=4, TOWN_REACH=2, HOUSEHOLDS={2:6,3:4,4:2}, NEW_HOME_HOUSEHOLDS=2, DISPLACE_PER_FILL=.03, DISPLACE_MAX=.15, HIGH_GROUND=2, LAND_PRICE={high:7,low:3};
export function households(t){return t.type!=='developed'||t.dataCenter?0:t.originalHome?HOUSEHOLDS[t.coverCode]??2:NEW_HOME_HOUSEHOLDS}
// Chebyshev distance to the nearest established home: new homes beyond TOWN_REACH need roads and utilities.
export function townDistance(w,i){let best=Infinity;const x=i%WIDTH,y=Math.floor(i/WIDTH);w.tiles.forEach((t,j)=>{if(t.type==='developed'&&!t.dataCenter&&j!==i)best=Math.min(best,Math.max(Math.abs(j%WIDTH-x),Math.abs(Math.floor(j/WIDTH)-y)))});return best}
// Seasons since the first run began: runs that inherit a map keep counting.
export function absSeason(w,season=w.season){return (w.epoch??0)+season}
// A term is the four seasons before the spring review. After the review the map is only to look at.
export function termOver(w){return w.season>=REVIEW_SEASON}
export function householdsIn(w,indices,{established=false}={}){return indices.reduce((sum,i)=>sum+(!established||w.tiles[i].originalHome?households(w.tiles[i]):0),0)}
// Extra water height on each tile from fill within two tiles (not counting the filled tile itself).
export function displacement(w){
 const fill=w.tiles.flatMap((t,i)=>t.fill&&t.type!=='water'?[i]:[]);if(!fill.length)return null;
 const rise=new Array(w.tiles.length).fill(0);
 for(const f of fill){const fx=f%WIDTH,fy=Math.floor(f/WIDTH);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const x=fx+dx,y=fy+dy;if((dx||dy)&&x>=0&&x<WIDTH&&y>=0&&y<HEIGHT)rise[y*WIDTH+x]+=DISPLACE_PER_FILL}}
 // A pad is one project: its own fill does not push water onto itself.
 return rise.map((r,i)=>w.tiles[i].fill||w.tiles[i].dataCenter?0:Math.min(DISPLACE_MAX,r));
}
export const DIVERSION_REACH=16, DROWN_RATE=.07, NEW_MARSH_SEASONS=3, DIVERSION_SEDIMENT=2;
export const ROLES={
 ecologist:{name:'Ecologist',emoji:'🌿',goal:'Restore 8 marsh tiles that are still standing 30 years after the review.',actions:'Restore marsh · Clear invasives · Protect forest from housing',ability:'Wetland nursery',tool:'wetland',cost:2,description:'Plant up to three neighboring mud or wet meadow tiles for 1 effort and 2 funds.',target:8},
 planner:{name:'Resiliency Planner',emoji:'🧰',goal:'Keep 8 more of today’s households safe 30 years out than if nobody acted: dry at home, or moved out through a buyout.',actions:'Build, repair or remove levees · Retrofit homes · Offer buyouts · Open a sediment diversion',ability:'Levee crew',tool:'levee',cost:2,description:'Build or repair up to three neighboring levee tiles for 1 effort and 2 funds.',target:8},
 developer:{name:'Developer',emoji:'🏠',goal:'Build 10 new homes that are still dry in the winter test 30 years out.',actions:'Build on high ground or fill · Repair development',ability:'Raised foundation',tool:'house',cost:4,description:'Build or repair one home with extra elevation for 1 effort and 4 funds.',target:10}
};
const legacyRoles={
 forester:{name:'Forester',emoji:'🌳',goal:'Grow 12 more forest tiles than you started with.',ability:'Grove planting',tool:'tree',cost:2,description:'Plant up to three neighboring trees for 1 effort and 2 funds.',target:12},
 engineer:{...ROLES.planner,name:'Engineer',goal:'Finish eight seasons with all homes undamaged.',target:8},
 fisher:{name:'Fisher / farmer',emoji:'🦐',goal:'Collect 16 catches or crop harvests.',ability:'Community harvest',tool:'harvest',cost:0,description:'Harvest up to three ready fishing or farm tiles for 1 effort.',target:16}
};
export function roleDefinition(id){return Object.hasOwn(ROLES,id)?ROLES[id]:Object.hasOwn(legacyRoles,id)?legacyRoles[id]:null}
export const TOOLS={
 buylot:{name:'Buy the lot',emoji:'🏷',cost:2,effort:1},buyout:{name:'Offer a buyout',emoji:'↺',cost:4,effort:1},
 protect:{name:'Protect forest',cost:2,effort:1},inspect:{name:'Inspect',emoji:'↖',cost:0,effort:0},timber:{name:'Harvest timber',emoji:'🪓',cost:0,effort:.5},dig:{name:'Dig channel',emoji:'〰',cost:3,effort:1},tree:{name:'Plant tree',emoji:'🌳',cost:2,effort:1},wetland:{name:'Plant marsh',emoji:'🌾',cost:2,effort:1},
 levee:{name:'Build / repair levee',emoji:'▣',cost:2,effort:1},remove:{name:'Remove levee',emoji:'⌫',cost:1,effort:1},house:{name:'Build / upgrade home',emoji:'🏠',cost:4,effort:1},
 harvest:{name:'Fish / harvest',emoji:'🧺',cost:0,effort:1},farm:{name:'Plant food garden',emoji:'🌱',cost:2,effort:1},clear:{name:'Clear invasives',emoji:'🪻',cost:1,effort:1},fill:{name:'Place sediment',emoji:'●',cost:3,effort:1},diversion:{name:'Open sediment diversion',emoji:'⇶',cost:6,effort:1},ability:{name:'Role ability',emoji:'✦',cost:0,effort:1}
};
export function hashSeed(text){let h=2166136261;for(const c of String(text)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
export function random(world){world.rng=(world.rng+0x6d2b79f5)>>>0;let n=world.rng;n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296}
export function neighbors(i,width=WIDTH,height=HEIGHT){let x=i%width,y=Math.floor(i/width);return [x?i-1:-1,x<width-1?i+1:-1,y?i-width:-1,y<height-1?i+width:-1].filter(n=>n>=0)}
function coord(i){return [i%WIDTH,Math.floor(i/WIDTH)]}
function line(tiles,a,b,width=1,kind='river'){
 const steps=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))*3;
 for(let n=0;n<=steps;n++){const x=Math.round(a[0]+(b[0]-a[0])*n/steps),y=Math.round(a[1]+(b[1]-a[1])*n/steps);
  for(let dy=-width;dy<=width;dy++)for(let dx=-width;dx<=width;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<WIDTH&&yy>=0&&yy<HEIGHT){const t=tiles[yy*WIDTH+xx];t.type='water';t.kind=kind;t.elevation=0}}
 }
}
export function generateIsland(seed='reed-001',layout='west',role='ecologist'){
 const w={version:1,seed:String(seed).slice(0,48),layout,role:roleDefinition(role)?role:'ecologist',rng:hashSeed(seed+layout),season:0,funds:24,effort:4,catches:0,safeSeasons:0,abilityReady:0,tiles:[],log:[],waterLevel:0,lastEvent:'A new island, a new responsibility.',forecast:null};
 for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
  const edge=Math.min(x-2,WIDTH-3-x,y-2,HEIGHT-3-y),coast=edge<0||(edge<2&&random(w)<.28);
  const elevation=.7+random(w)*1.4+(y<10?.8:0);
  const r=random(w),type=coast?'water':edge<2?'sand':r<.32?'forest':r<.48?'marsh':'meadow';
  w.tiles.push({x,y,type,kind:coast?'sea':'land',elevation,salt:coast?'salty':'fresh',flooded:false,damaged:false,leveeHealth:3,sediment:0,mudAge:0,saltAge:0,hyacinth:false,nutria:false,garden:false,cropAge:0,harvestedAt:-99,treeAge:4});
 }
 const points=[[18,0],[18,5],[14+Math.floor(random(w)*6),10],[20,15],[15,20]];
 if(layout==='east')points.push([26,21],[35,23]);else if(layout==='double')points.push([12,24],[12,29]);else points.push([8,22],[0,22]);
 for(let p=1;p<points.length;p++)line(w.tiles,points[p-1],points[p],0);
 if(layout==='double'){line(w.tiles,[20,15],[25,23],0);line(w.tiles,[25,23],[25,29],0)}
 // A small connected side channel and ponds make local interventions possible.
 line(w.tiles,[18,5],[25,8],0);line(w.tiles,[25,8],[28,12],0);
 for(let k=0;k<3;k++){const x=7+Math.floor(random(w)*22),y=8+Math.floor(random(w)*14);if(w.tiles[y*WIDTH+x].kind==='land')line(w.tiles,[x,y],[x+1,y],0,'pond')}
 // Discontinuous starting levees, deliberately editable. They do not create water sources.
 for(let y=7;y<=18;y++)for(let x=1;x<WIDTH-1;x++){
  const i=y*WIDTH+x,t=w.tiles[i];if(t.kind==='land'&&t.type!=='sand'&&neighbors(i).some(j=>w.tiles[j].kind==='river')&&random(w)<.42){t.type='levee';t.elevation=1.1}
 }
 // Place a small village on moderate land, with some exposure to create a reason to protect it.
 for(const [x,y]of [[9,10],[10,10],[27,17],[28,17],[8,24],[27,24]]){
  const t=w.tiles[y*WIDTH+x];if(t.kind==='land'&&t.type!=='sand'){t.type='developed';t.elevation=y>20?1.35:2.2;t.originalHome=true}
 }
 refreshWater(w,0);w.initial=stats(w);w.forecast=rollEvent(w);w.log=[{season:0,text:'Choose a tool, act on a tile, then advance the season. You have four effort per season.'}];return w;
}
export function waterFields(world){
 const fresh=new Array(WIDTH*HEIGHT).fill(Infinity),sea=new Array(WIDTH*HEIGHT).fill(Infinity);
 function spread(d,seeds){const q=seeds.filter(i=>world.tiles[i]?.type==='water');for(const i of q)d[i]=0;for(let a=0;a<q.length;a++)for(const j of neighbors(q[a]))if(world.tiles[j].type==='water'&&d[j]===Infinity){d[j]=d[q[a]]+1;q.push(j)}}
 const fs=[],ss=[];world.tiles.forEach((t,i)=>{if(t.type!=='water')return;if(t.kind==='river'&&t.y<2)fs.push(i);if(t.kind==='sea'&&(t.x<2||t.x>WIDTH-3||t.y>HEIGHT-3))ss.push(i)});
 const diversions=world.tiles.flatMap((t,i)=>t.kind==='diversion'&&t.type==='water'?[i]:[]);
 spread(fresh,[...(world.freshSources??fs),...diversions]);spread(sea,world.coastalSources??ss);return {fresh,sea};
}
export function refreshWater(w,level=0,{marshProtection=true}={}){
 const fields=waterFields(w);
 w.tiles.forEach((t,i)=>{if(t.type==='water'){
  const f=fields.fresh[i],s=fields.sea[i];t.salt=!Number.isFinite(f)?(Number.isFinite(s)?'salty':'fresh'):!Number.isFinite(s)?'fresh':f/(f+s)<.48?'fresh':f/(f+s)<.78?'brackish':'salty';t.flooded=false;
 }});
 // Two-step moisture reach is a toy rule, blocked by levees. Read only water salt states.
 w.tiles.forEach((t,i)=>{if(t.type!=='water'){
  let near=neighbors(i).filter(j=>w.tiles[j].type!=='levee');
  near=[...new Set([...near,...near.flatMap(j=>neighbors(j).filter(k=>w.tiles[k].type!=='levee'))])];
  const waters=near.filter(j=>w.tiles[j].type==='water');
  t.salt=waters.some(j=>w.tiles[j].salt==='salty')?'salty':waters.some(j=>w.tiles[j].salt==='brackish')?'brackish':'fresh';t.flooded=false;
 }});
 // Connected marsh attenuates overland flooding; open-water bypasses retain full pressure.
 const flood=floodFrom(w,fields,level,{marshProtection});
 for(let i=0;i<w.tiles.length;i++){const t=w.tiles[i];t.flooded=flood.flooded[i];t.floodHead=Number.isFinite(flood.heads[i])?flood.heads[i]:null;t.marshDrag=flood.drag[i];t.marshPatchSize=flood.patchSize[i]}
 return fields;
}
export function fishable(w,i){const t=w.tiles[i];return t.type==='water'&&t.kind!=='sea'&&!t.hyacinth&&neighbors(i).some(j=>['marsh','forest'].includes(w.tiles[j].type))}
export function habitatAt(w,i){const t=w.tiles[i],near=neighbors(i);return {
 oyster:t.type==='water'&&t.salt==='brackish'&&!t.hyacinth,
 shrimp:fishable(w,i)&&near.some(j=>w.tiles[j].type==='marsh'),
 alligator:t.type==='marsh'&&t.salt!=='salty'&&!t.nutria,
 bird:['forest','marsh'].includes(t.type)&&!t.nutria,
 pollinator:t.type==='meadow'&&t.garden&&!t.flooded,
 crab:t.type==='sand'&&t.salt!=='fresh',
 raccoon:t.type==='forest'&&near.some(j=>w.tiles[j].type==='developed'),
 beetle:t.type==='marsh'&&t.salt==='fresh',
 dragonfly:t.type==='water'&&t.salt==='fresh'&&!t.hyacinth&&near.some(j=>w.tiles[j].type==='marsh')
}}
export function habitat(w){const result={oyster:0,shrimp:0,alligator:0,bird:0,pollinator:0,crab:0,raccoon:0,beetle:0,dragonfly:0};for(let i=0;i<w.tiles.length;i++)for(const [key,eligible]of Object.entries(habitatAt(w,i)))if(eligible)result[key]++;return result}
export function stats(w){return {forest:w.tiles.filter(t=>t.type==='forest').length,marsh:w.tiles.filter(t=>t.type==='marsh').length,restoredMarsh:w.tiles.filter(t=>t.type==='marsh'&&t.restoredByPlayer).length,homes:w.tiles.filter(t=>t.type==='developed'&&!t.dataCenter&&!t.damaged).length,newHomes:w.tiles.filter(t=>t.type==='developed'&&!t.dataCenter&&!t.originalHome&&!t.backgroundHome&&!t.damaged).length,damaged:w.tiles.filter(t=>t.type==='developed'&&t.damaged).length,invasives:w.tiles.filter(t=>t.hyacinth||t.nutria).length,...habitat(w)}}
// The preserve uses the Gulf surge: it enters at the coast and loses height crossing the landscape,
// so marsh between the coast and a home matters. Generated islands keep the original toy rule.
function floodFrom(w,fields,level,{marshProtection=true}={}){
 if(w.scenario&&w.coastalSources)return propagateSurge(w.tiles,w.coastalSources,level,{width:WIDTH,marshProtection,rise:displacement(w)});
 const sources=w.tiles.flatMap((t,i)=>t.type==='water'&&(Number.isFinite(fields.fresh[i])||Number.isFinite(fields.sea[i]))?[i]:[]);
 return propagateFlood(w.tiles,sources,level,{width:WIDTH,marshProtection});
}
export function winterFlood(w){
 const {flooded,heads}=floodFrom(w,waterFields(w),WINTER_LEVEL);
 return {flooded,heads,exposed:w.tiles.flatMap((t,i)=>t.type==='developed'&&flooded[i]?[i]:[])};
}
// A rise in the water a family would notice in the house: 2 cm.
export const DEEPER_NOTICE=.02*GAME_PER_METRE;
// Homes standing in the water in both runs, and how much higher it stands in the second (game units).
export function deeperAt(w,before,after,{established=false}={}){
 return w.tiles.flatMap((t,i)=>t.type==='developed'&&(!established||t.originalHome)&&before.flooded[i]&&after.flooded[i]&&after.heads[i]-before.heads[i]>=DEEPER_NOTICE?[{i,by:after.heads[i]-before.heads[i]}]:[]);
}
const SEDIMENT_PASSES=new Set(['water','marsh','mud']);
// Low swamp forest (cypress on wet ground, the game's swamp) floods with the river too, so sediment
// carries through it; forest on higher, drier ground stops it.
export const sedimentPasses=t=>SEDIMENT_PASSES.has(t.type)||(t.type==='forest'&&t.elevation<1.5);
// Tiles a diversion's sediment reaches: a walk from each diversion through water, marsh, mud and swamp.
export function sedimentReach(w){
 const dist=new Map(),queue=[];
 w.tiles.forEach((t,i)=>{if(t.kind==='diversion'&&t.type==='water'){dist.set(i,0);queue.push(i)}});
 for(let a=0;a<queue.length;a++){const i=queue[a],d=dist.get(i);if(d>=DIVERSION_REACH)continue;
  for(const j of neighbors(i))if(!dist.has(j)&&sedimentPasses(w.tiles[j])){dist.set(j,d+1);queue.push(j)}}
 return new Set(dist.keys());
}
// A canal where it passes through a levee line (levee on both sides). It is kept dredged for
// boats and drainage, so sediment does not settle in it and it cannot be filled: it stays the
// surge's way through the wall. Without this, one silted cell could close off a whole ring levee.
export function leveeCrossing(w,i){
 const t=w.tiles[i];if(!t||t.type!=='water'||t.kind==='diversion')return false;
 if(t.crossing)return true; // marked when the map is made, so cutting the levee beside it changes nothing
 const x=i%WIDTH,lev=j=>j>=0&&j<w.tiles.length&&w.tiles[j].type==='levee';
 return (x>0&&x<WIDTH-1&&lev(i-1)&&lev(i+1))||(lev(i-WIDTH)&&lev(i+WIDTH));
}
function markCrossings(w){w.tiles.forEach((t,i)=>{if(leveeCrossing(w,i))t.crossing=true})}
// Marsh that no sediment reaches and that faces open water. New marsh holds for a few seasons.
export function starvedEdge(w,reach=sedimentReach(w)){
 return w.tiles.flatMap((t,i)=>t.type==='marsh'&&!reach.has(i)&&!((t.newUntil??-1)>w.season)&&neighbors(i).some(j=>w.tiles[j].type==='water')?[i]:[]);
}
function drownChance(w,i){return hashSeed(`${w.seed}:drown:${w.season}:${i}`)/4294967296}
// Salt-stressed marsh: past the limit, each tile dies back to mud with a small chance each season,
// so stress spreads over years instead of killing a whole edge at once (the preserve scenario).
function saltKills(w,t,i){
 t.saltAge=t.salt==='salty'?(t.saltAge??0)+1:0;
 if(t.saltAge<saltStressLimit(w))return false;
 return !w.scenario||hashSeed(`${w.seed}:salt:${w.season}:${i}`)/4294967296<SALT_DIEOFF;
}
// End-of-season land change for the preserve: starved edge marsh drowns; sediment builds mud.
function deltaChange(w){
 const reach=sedimentReach(w),drowned=[],built=[];
 for(const i of starvedEdge(w,reach))if(drownChance(w,i)<DROWN_RATE)drowned.push(i);
 for(const i of reach){const t=w.tiles[i];
  if(t.type!=='water'||t.kind==='diversion'||leveeCrossing(w,i)||!neighbors(i).some(j=>['marsh','mud'].includes(w.tiles[j].type)))continue;
  t.sediment=(t.sediment??0)+DIVERSION_SEDIMENT;
  if(t.sediment>=6){Object.assign(t,{type:'mud',kind:'land',mudAge:0,elevation:1.2,hyacinth:false,sediment:0,builtByDiversion:true});built.push(i)}
 }
 for(const i of drowned)Object.assign(w.tiles[i],{type:'water',kind:'channel',elevation:0,nutria:false,drowned:true,sediment:0});
 return {drowned,built};
}
function indexInputs(w,s,exposed){
 return {
  habitat:s.bird+s.alligator+2*s.shrimp+s.dragonfly+s.pollinator,
  risk:exposed.length,
  property:2*s.homes+3*w.tiles.filter(t=>t.dataCenter&&!t.damaged).length
 };
}
export function landscapeIndices(w,s=stats(w)){
 return indicesForExposure(w,s,winterFlood(w).exposed);
}
function indicesForExposure(w,s,exposed){
 const current=indexInputs(w,s,exposed);
 const baseline=w.indexBaseline??{...indexInputs(w,w.initial,exposed),exposed};
 return {
  biodiversity:100+current.habitat-baseline.habitat,
  resiliency:100+2*(baseline.risk-current.risk)-2*s.damaged,
  propertyValue:100+current.property-baseline.property,
  exposed:exposed.length,
  protectedOriginals:baseline.exposed.filter(i=>!exposed.includes(i)).length
 };
}
function projectionKey(w){
 return w.seed+'|'+w.season+'|'+w.role+'|'+w.tiles.map(t=>t.type[0]+(t.kind==='diversion'?'d':'')+(t.elevation>=RAISED_FLOOR?'r':t.elevation>=1.9?'p':'')+(t.damaged?'x':'')+(t.restoredByPlayer?'+':'')+(t.fill?'f':'')+(t.newUntil??'')+(t.mudAge??'')+(t.sediment??'')+'.'+(t.saltAge??'')+(t.family?t.family.status[0]:'')).join('');
}
const projectionCache=new Map();
// Run the land forward PROJECTION_STEPS steps with no new actions or events, then the winter test.
export function project(w,{cache=true}={}){
 const key=cache?projectionKey(w):null;
 if(cache&&projectionCache.has(key))return projectionCache.get(key);
 const f=structuredClone(w),restorationLoss=new Map();let drowned=0,built=0,grown=0,salted=0;
 for(let step=0;step<PROJECTION_STEPS;step++){
  f.season++;
  f.tiles.forEach((t,i)=>{
   if(t.type==='mud'&&!t.nutria){t.mudAge=t.salt==='salty'?0:(t.mudAge??0)+1;if(t.mudAge>=3){t.type='marsh';t.newUntil=f.season+NEW_MARSH_SEASONS;grown++}}
   else if(t.type==='marsh'&&saltKills(f,t,i)){t.type='mud';t.mudAge=0;t.saltAge=0;salted++;if(t.restoredByPlayer)restorationLoss.set(i,'salt')}
  });
  const delta=deltaChange(f);drowned+=delta.drowned.length;built+=delta.built.length;
  for(const i of delta.drowned)if(f.tiles[i].restoredByPlayer)restorationLoss.set(i,'sediment');
  refreshWater(f,0);
 }
 const rise=PROJECTION_STEPS*SEA_RISE_PER_STEP,{flooded}=floodFrom(f,waterFields(f),WINTER_LEVEL+rise);
 const exposed=f.tiles.flatMap((t,i)=>t.type==='developed'&&flooded[i]?[i]:[]);
 const result={world:f,flooded,exposed,drowned,built,grown,salted,restorationLoss,rise,years:PROJECTION_YEARS,marsh:f.tiles.filter(t=>t.type==='marsh').length,households:householdsIn(f,exposed),established:householdsIn(f,exposed,{established:true})};
 if(cache){projectionCache.set(key,result);if(projectionCache.size>6)projectionCache.delete(projectionCache.keys().next().value)}
 return result;
}
// The do-nothing future, recorded when the run begins: the Planner is measured against it.
// Today's households kept safe on a projected map: still living there and dry, or moved out through a buyout.
// Families who sold to a buyer are not counted: their safety is no longer the parish's doing.
export function residentsSafe(future){
 const wet=new Set(future.exposed);
 return future.world.tiles.reduce((sum,t,i)=>{const f=t.family;if(!f)return sum;const n=HOUSEHOLDS[t.coverCode]??2;
  return sum+(f.status==='bought-out'||((f.status==='home'||f.status==='selling')&&!wet.has(i))?n:0)},0);
}
export function futureBaseline(w){const p=project(w);return {exposed:p.exposed.length,marsh:p.marsh,households:p.households,established:p.established,residents:residentsSafe(p)}}
// What the charter counts in the preserve scenario: the map 30 years after the review.
export function futureProgress(w,future=project(w)){
 const f=future.world,wet=new Set(future.exposed);
 switch(w.role){
  case 'ecologist': return f.tiles.filter(t=>t.type==='marsh'&&t.restoredByPlayer).length;
  // Today's households kept safe, compared with the same map 30 years on if nobody had acted.
  case 'planner': {const base=(w.futureBaseline??=futureBaseline(w));base.residents??=futureBaseline(w).residents;return residentsSafe(future)-base.residents}
  case 'developer': return f.tiles.flatMap((t,i)=>t.type==='developed'&&!t.dataCenter&&!t.originalHome&&!t.backgroundHome&&!w.tiles[i].damaged&&!wet.has(i)?[i]:[]).length;
  default: return 0;
 }
}
export function roleProgress(w,s=stats(w),indices){
 if(w.scenario&&ROLES[w.role])return futureProgress(w);
 return roleProgressNow(w,s,indices);
}
// Progress on today's map, shown beside the charter so players can see the gap to the future.
export function roleProgressNow(w,s=stats(w),indices){
 switch(w.role){
  case 'forester': return s.forest-w.initial.forest;
  case 'ecologist': return s.restoredMarsh;
  case 'developer': return w.scenario?s.newHomes:s.homes-w.initial.homes;
  case 'planner': return (indices??landscapeIndices(w,s)).protectedOriginals;
  case 'engineer': return w.safeSeasons;
  default: return w.catches;
 }
}
export function setIndexBaseline(w){
 const {exposed}=winterFlood(w);
 w.indexBaseline={...indexInputs(w,w.initial,exposed),exposed};
}
function connectedTiles(start,eligible,limit){
 const queue=[start],seen=new Set(queue);
 for(let cursor=0;cursor<queue.length&&queue.length<limit;cursor++){
  for(const i of neighbors(queue[cursor])){
   if(queue.length===limit)break;
   if(!seen.has(i)&&eligible(i)){seen.add(i);queue.push(i)}
  }
 }
 return queue;
}
function dataCenterLand(w,i){
 const t=w.tiles[i];
 return ['forest','meadow'].includes(t.type)&&!t.garden&&!t.mappedDefense;
}
function nutriaOutbreak(w,level){
 const bank=i=>w.tiles[i].type==='marsh'&&w.tiles[i].salt!=='salty'&&!w.tiles[i].nutria;
 let anchors=w.tiles.flatMap((_,i)=>bank(i)&&wetNeighbor(w,i)?[i]:[]);
 for(let remaining=NUTRIA_OUTBREAK_TILES;remaining>0&&anchors.length;){
  const start=anchors[Math.floor(random(w)*anchors.length)];
  const pocket=connectedTiles(start,bank,Math.min(4,remaining));
  for(const i of pocket)w.tiles[i].nutria=true;
  remaining-=pocket.length;
  anchors=anchors.filter(i=>bank(i));
 }
 return {type:'nutria-bank',name:'Nutria outbreak',text:'Nutria threaten marsh used by American alligators. Clear the affected pockets before the season changes. Each clearing action covers up to three connected infested tiles.',level};
}
// Mats of water hyacinth on the fresh water. A mat shades out the fish and dragonfly habitat beneath it
// and stays until cleared; through this season every mat also spreads to any open fresh water beside it.
// The preserve's fresh water is mostly small separate ponds, so each mat is usually its own clearing job.
function hyacinthBloom(w,level){
 const open=i=>{const t=w.tiles[i];return t.type==='water'&&t.salt==='fresh'&&t.kind!=='sea'&&!t.hyacinth};
 // Only the fresh water takes it: most of the preserve's open water is brackish, so a bloom here stays small.
 if(w.tiles.filter((_,i)=>open(i)).length<HYACINTH_BLOOM_TILES*2)return null;
 let anchors=w.tiles.flatMap((_,i)=>open(i)?[i]:[]);
 for(let remaining=HYACINTH_BLOOM_TILES;remaining>0&&anchors.length;){
  const start=anchors[Math.floor(random(w)*anchors.length)];
  const pocket=connectedTiles(start,open,Math.min(3,remaining));
  for(const i of pocket)w.tiles[i].hyacinth=true;
  remaining-=pocket.length;
  anchors=anchors.filter(i=>open(i));
 }
 return {type:'hyacinth-bloom',name:'Hyacinth bloom',text:'Water hyacinth has matted the fresh ponds and channels, shading out the habitat beneath. The mats stay until cleared, and spread to any open fresh water beside them. Each clearing action covers up to three connected tiles.',level};
}
// The preserve's year: three events before the spring review, dealt from the seed. Each year holds one
// invasive outbreak, the data center decision and one high-water test. The water never comes first, so
// there is always a season to prepare for it, and the outbreak always comes before the water: an outbreak
// in the last season leaves the work of clearing it no season to earn the fishers' trust before the review.
export const PRESERVE_DECK={
 outbreak:['nutria-bank','hyacinth-bloom'],
 orders:[['outbreak','data-center','tide'],['outbreak','tide','data-center'],['data-center','outbreak','tide']],
 water:{1:'Tropical storm surge',2:'Winter high water'}
};
export function preserveSchedule(w){
 const h=hashSeed(`${w.seed}:year:${w.generation??1}`);
 const outbreak=PRESERVE_DECK.outbreak[h%2];
 return PRESERVE_DECK.orders[(h>>>1)%PRESERVE_DECK.orders.length].map(k=>k==='outbreak'?outbreak:k);
}
const WATER_TEXT={
 1:'A tropical storm will push Gulf water up the bayous at the end of summer. Red marks exposure. Build barriers or raise homes before it lands.',
 2:'Winter high water puts the low developed edge to the test. Red marks exposure. Build barriers or raise homes before winter lands.'
};
function preserveForecast(w){
 if(w.season>=REVIEW_SEASON-1)return {type:'review',name:'Spring review',text:'One season to finish your charter and repair flood damage. Your map and all three indices will be saved to the archive.',level:1.1};
 const kind=preserveSchedule(w)[w.season];
 if(kind==='tide')return {type:'tide',name:PRESERVE_DECK.water[w.season],text:WATER_TEXT[w.season],level:WINTER_LEVEL};
 if(kind==='hyacinth-bloom')return hyacinthBloom(w,1.25)??nutriaOutbreak(w,1.25);
 if(kind==='nutria-bank')return nutriaOutbreak(w,1.25);
 const exposed=new Set(winterFlood(w).exposed),{heads}=floodFrom(w,waterFields(w),WINTER_LEVEL);
 const sites=w.tiles.flatMap((_,i)=>{
  if(!dataCenterLand(w,i)||!neighbors(i).some(j=>w.tiles[j].originalHome))return [];
  const site=connectedTiles(i,j=>dataCenterLand(w,j),DATA_CENTER_TILES);
  return site.length===DATA_CENTER_TILES?[site]:[];
 });
 // The proposal lands on the exposed edge: beside exposed homes, where a standard pad would flood.
 const exposedEdge=sites.filter(site=>site.some(i=>neighbors(i).some(j=>exposed.has(j)))&&site.some(i=>heads[i]>DATA_CENTER_PAD));
 const candidates=exposedEdge.length?exposedEdge:sites;
 const site=candidates[Math.floor(random(w)*candidates.length)]??[];
 return {type:'data-center',name:'Data center proposal',text:site.length?'Select the red-outlined footprint to decide before the season ends.':'The proposal found no eligible site along the developed edge.',level:1.1,site,footprint:DATA_CENTER_TILES,funds:DATA_CENTER_FUNDS};
}
export function proposalOpen(w){
 const event=w.forecast;return event.type==='data-center'&&!event.decision&&event.site.length===(event.footprint??3)&&event.site.every(i=>dataCenterLand(w,i));
}
const PROJECT_CHOICES={
 planner:[
  {id:'standard',label:'Standard site',commit:'Approve standard permit',effort:3},
  {id:'raised',label:'Raised pads',commit:'Require raised pads',effort:5},
  {id:'decline',label:'Withhold permit',commit:'Withhold permit',effort:2}
 ],
 developer:[
  {id:'standard',label:'Build project',commit:'Commit construction',effort:12},
  {id:'decline',label:'Withdraw',commit:'Withdraw proposal',effort:2}
 ]
};
export function dataCenterChoices(w){
 return proposalOpen(w)?PROJECT_CHOICES[w.role]??[]:[];
}
export function dataCenterAuthority(w){
 if(w.role==='planner')return 'The Planner can issue a standard permit, require raised pads, or withhold the permit. The offer lapses without a permit.';
 if(w.role==='developer')return 'The site has a standard permit. The Developer can commit the construction crew or withdraw before fall.';
 return 'The project has outside approval and will proceed in fall. The Ecologist can preview its impacts and restore habitat outside the footprint.';
}
function applyDataCenter(w,choice,external=false){
 const event=w.forecast;
 const built=choice.id!=='decline',raised=choice.id==='raised';
 const funds=built&&!external&&w.role==='developer'?(event.funds??12):0;
 const targets=built?[...event.site]:[];
 event.decision=built?(raised?'approved with raised pads':'approved'):(w.role==='planner'?'permit withheld':'withdrawn');
 for(const i of targets){
  const tile=w.tiles[i];
  // A standard pad is fill on former wetland; raised pads clear the winter surge.
  if(!tile.fill&&tile.elevation<HIGH_GROUND)tile.fillBy='the data center pad';
  // Approved outside the player's authority: support.mjs does not blame the player for this fill.
  if(external)tile.fillOutside=true;
  Object.assign(tile,{type:'developed',dataCenter:true,fill:tile.fill||tile.elevation<HIGH_GROUND,elevation:Math.max(raised?RAISED_FLOOR:DATA_CENTER_PAD,tile.elevation)});
 }
 w.effort-=choice.effort;
 w.funds+=funds;
 if(built)refreshWater(w,w.waterLevel);
 const message=built
  ?`Data center ${external?'built under outside approval':raised?'approved with raised pads':'approved'}. ${targets.length} tiles converted.${funds?` ${funds} project funds added.`:''}`
  :w.role==='planner'?'Data center permit withheld. The site remains undeveloped.':'Developer withdrew the data center proposal.';
 w.log.unshift({season:w.season,text:message});
 w.log=w.log.slice(0,12);
 return {ok:true,message,targets};
}
export function decideDataCenter(w,id){
 if(!proposalOpen(w))return {ok:false,message:'The proposal is no longer available.'};
 const choice=dataCenterChoices(w).find(option=>option.id===id);
 if(!choice)return {ok:false,message:'This role cannot make that project decision.'};
 if(w.effort<choice.effort)return {ok:false,message:`This decision requires ${choice.effort} effort.`};
 return applyDataCenter(w,choice);
}
export function rollEvent(w){
 if(w.scenario&&w.season<REVIEW_SEASON)return preserveForecast(w);
 const r=random(w),season=(w.season+1)%4;
 if(season===3&&r<.6)return {type:'tide',name:'High water',text:'Low ground connected to water may flood. Pause to inspect red risk tiles before the season changes.',level:1.85};
 if(season===1&&r<.72)return {type:'hyacinth',name:'Hyacinth drift',text:'A floating patch may arrive in fresh river water. Clear it before it spreads.',level:1.25};
 if(r<.14&&w.scenario)return nutriaOutbreak(w,1.3);
 if(r<.14)return {type:'nutria',name:'Nutria sighting',text:'A patch of marsh may face grazing. Clearing the affected tile can contain the damage.',level:1.3};
 if(r<.43)return {type:'rain',name:'Heavy rain',text:'Water may reach connected low ground. Connected marsh, levees and raised homes can help.',level:1.65};
 return {type:'quiet',name:'Gentle season',text:'A good window to plant, repair, or harvest. Existing invasive patches can still spread.',level:1.1};
}
function canBuildHousing(w,i){
 const t=w.tiles[i];
 return t?.type==='forest'&&!t.flooded&&!t.protectedHabitat&&!t.mappedDefense;
}
export function ensureHousingPressure(w){
 if(!w.scenario||w.role!=='ecologist'||w.housingPressure)return;
 const unavailable=new Set(w.forecast.site??[]);
 w.housingPressure=w.tiles.flatMap((_,i)=>{
  if(!canBuildHousing(w,i)||unavailable.has(i)||!neighbors(i).some(j=>w.tiles[j].type==='developed'&&!w.tiles[j].dataCenter))return [];
  return [{i,rank:hashSeed(`${w.seed}:housing:${w.season}:${i}`)}];
 }).sort((a,b)=>a.rank-b.rank).slice(0,2).map(({i})=>i);
}
export function pendingHousing(w){
 return (w.housingPressure??[]).filter(i=>canBuildHousing(w,i));
}
function buildScheduledHousing(w){
 const targets=pendingHousing(w);
 for(const i of targets){
  applyTile(w,'house',i);
  w.tiles[i].backgroundHome=true;
 }
 return targets;
}
export function floodOutlook(w,level=w.forecast.level){
 const copy=structuredClone(w),baseline=structuredClone(w);refreshWater(copy,level);refreshWater(baseline,level,{marshProtection:false});
 const risk=[],protectedTiles=[],protectedHomes=[];
 const loweredHomes=[];
 copy.tiles.forEach((t,i)=>{if(t.flooded)risk.push(i);if(baseline.tiles[i].flooded&&!t.flooded){protectedTiles.push(i);if(t.type==='developed')protectedHomes.push(i)}
  else if(t.type==='developed'&&t.flooded&&baseline.tiles[i].floodHead-t.floodHead>=DEEPER_NOTICE/2)loweredHomes.push({i,by:baseline.tiles[i].floodHead-t.floodHead})});
 // Homes the marsh keeps dry, and homes still in the water where it stands lower because of the marsh.
 return {risk,protectedTiles,protectedHomes,loweredHomes,patchSizes:copy.tiles.map(t=>t.marshPatchSize),drag:copy.tiles.map(t=>t.marshDrag)};
}
export function floodRisk(w){return floodOutlook(w).risk}
// Established homes where marsh the player restored lowers the winter water by at least DEEPER_NOTICE,
// or keeps it out, compared with the same map with that marsh left as bare mud. On the preserve this is
// empty: the surge reaches each home by its least-resisted path, and no restore site lies on all of them.
// The story layer reports it either way (narrative.mjs); support does not depend on it.
export function marshHelped(w){
 const planted=w.tiles.flatMap((t,i)=>t.type==='marsh'&&t.restoredByPlayer?[i]:[]);
 if(!planted.length)return {planted:0,homes:[]};
 const bare=structuredClone(w);for(const i of planted)bare.tiles[i].type='mud';
 const now=winterFlood(w),without=winterFlood(bare);
 return {planted:planted.length,homes:w.tiles.flatMap((t,i)=>t.type==='developed'&&t.originalHome&&without.flooded[i]&&(!now.flooded[i]||without.heads[i]-now.heads[i]>=DEEPER_NOTICE)?[i]:[])};
}

export function saltStressLimit(w){return w.scenario?6:4}

function wetNeighbor(w,i){return neighbors(i).some(j=>w.tiles[j].type==='water')}
export function eligibility(w,tool,i,special=false){
 const t=w.tiles[i];if(!t)return 'Choose a tile on the map.';
 if(tool==='protect')return pendingHousing(w).includes(i)?null:'Select a forest parcel marked for housing.';
 if(tool==='timber')return t.type==='forest'&&t.treeAge>=3?null:'Harvest mature forest only. New trees need three seasons before they can be cut.';
 if(tool==='dig')return ['mud','sand','meadow'].includes(t.type)&&!t.garden&&wetNeighbor(w,i)?null:'Dig in mud, sand, or meadow beside existing water.';
 if(tool==='tree')return ['meadow','marsh'].includes(t.type)&&!t.flooded&&!t.garden?null:'Trees need dry meadow or marsh without a garden.';
 if(tool==='wetland')return (t.type==='mud'||(t.type==='meadow'&&!t.garden&&(wetNeighbor(w,i)||(w.scenario&&neighbors(i).some(j=>w.tiles[j].type==='marsh')))))?null:'Plant marsh on mud or eligible wet meadow. Sediment creates new mud.';
 if(tool==='levee')return (t.type==='levee'&&t.leveeHealth<3)||(['meadow','marsh','sand','mud'].includes(t.type)&&!t.garden&&neighbors(i).some(j=>['water','levee'].includes(w.tiles[j].type)))?null:'Build beside water or another levee; repair a damaged levee.';
 if(tool==='remove')return t.type==='levee'?null:'Select an existing levee.';
 if(tool==='buylot'||tool==='buyout')return t.type==='developed'&&t.family?.status==='selling'?null:'Only a home whose family has put it up for sale.';
 if(tool==='diversion')return w.tiles.some(x=>x.kind==='diversion')?'The preserve has one diversion; it is already open.':t.type==='levee'&&neighbors(i).some(j=>w.tiles[j].type!=='levee'&&sedimentPasses(w.tiles[j]))?null:'Open a diversion through a levee that faces water, marsh or swamp.';
 if(tool==='house')return (t.type==='developed'&&(t.damaged||((special||w.scenario)&&t.elevation<RAISED_FLOOR&&!t.dataCenter)))||(['meadow','sand','forest'].includes(t.type)&&!t.flooded&&!t.garden)?null:'Build on dry meadow, sand, or forest, or select low or damaged development to upgrade.';
 if(tool==='harvest')return (fishable(w,i)&&t.harvestedAt!==w.season)||(t.garden&&t.cropAge>=2&&!t.flooded)?null:'Fish beside healthy habitat once per tile per season, or harvest a mature garden.';
 if(tool==='farm')return t.type==='meadow'&&t.salt==='fresh'&&!t.flooded&&!t.garden?null:'Gardens need fresh, dry meadow.';
 if(tool==='clear')return t.hyacinth||t.nutria?null:'Select a tile with hyacinth or nutria.';
 if(tool==='fill')return leveeCrossing(w,i)?'This canal runs through the levee and is kept dredged. Place sediment in open water beside it.':t.type==='water'&&t.kind!=='sea'&&t.y>2&&!(w.freshSources??[]).includes(i)&&!(w.coastalSources??[]).includes(i)?null:'Place sediment in inland water, away from the headwater source.';
 return 'Choose an action tool.';
}
function applyTile(w,tool,i,raised=false){
 const t=w.tiles[i];
 if(tool==='protect')t.protectedHabitat=true;
 if(tool==='timber'){t.type='meadow';t.treeAge=0;w.funds+=3}
 if(tool==='dig'){t.type='water';t.kind='channel';t.elevation=0;t.mudAge=0;t.sediment=0;t.nutria=false}
 if(tool==='tree'){t.type='forest';t.treeAge=0}
 if(tool==='wetland'){t.type='marsh';t.mudAge=0;t.saltAge=0;t.restoredByPlayer=true;t.newUntil=w.season+NEW_MARSH_SEASONS}
 if(tool==='diversion'){t.underlyingType??='levee';Object.assign(t,{type:'water',kind:'diversion',elevation:0,leveeHealth:0,sediment:0,hyacinth:false,nutria:false});w.diversionSeason=w.season}
 if(tool==='levee'){if(t.type!=='levee'){t.underlyingType=t.type;t.fill=true;t.fillBy='a new levee'}t.type='levee';t.defenseRemoved=false;t.leveeHealth=3;t.hyacinth=false;t.nutria=false}
 if(tool==='remove'){if(t.mappedDefense)t.defenseRemoved=true;t.type=t.underlyingType??(t.elevation<1.4?'mud':'meadow');t.mudAge=0;t.leveeHealth=0}
 if(tool==='house'){
  // Raising new building ground is fill; raising an existing home on its foundation is not.
  if(raised&&t.type!=='developed'&&t.elevation<HIGH_GROUND){t.fill=true;t.fillBy='new homes'}
  // Repairing a home whose family is selling persuades them to stay.
  if(t.family?.status==='selling'){t.family.status='home';t.family.history.push({season:absSeason(w),what:'stayed'})}
  // A family at home whose house is repaired or raised remembers it (support.mjs counts it).
  else if(t.family?.status==='home'&&t.type==='developed'&&(t.damaged||raised||w.scenario))t.family.history.push({season:absSeason(w),what:t.damaged?'repaired':'raised'});
  if(raised||(w.scenario&&t.type==='developed'&&!t.dataCenter))onPiers(t,RAISED_FLOOR);
  t.type='developed';t.damaged=false;
 }
 if(tool==='buylot'){t.family.status='sold-developer';t.family.history.push({season:absSeason(w),what:'sold-developer'});Object.assign(t,{originalHome:false,damaged:false});onPiers(t,RAISED_FLOOR)}
 if(tool==='buyout'){t.family.status='bought-out';t.family.history.push({season:absSeason(w),what:'bought-out'});Object.assign(t,{type:'meadow',originalHome:false,damaged:false,buyout:true,treeAge:0})}
 if(tool==='harvest'){const amount=t.garden?2:1;w.catches+=amount;w.funds+=amount*2;t.harvestedAt=w.season;if(t.garden)t.cropAge=0}
 if(tool==='farm'){t.garden=true;t.cropAge=0}
 if(tool==='clear'){t.hyacinth=false;t.nutria=false}
 if(tool==='fill'){t.type='mud';t.mudAge=0;t.kind='land';t.elevation=1.3;t.hyacinth=false;t.sediment=0;t.restoredByPlayer=true;t.newUntil=w.season+NEW_MARSH_SEASONS+3}
}
export function action(w,tool,i){
 if(tool==='inspect')return {ok:false,message:'Inspection costs no effort.'};
 let targets=[i],actual=tool,cost=TOOLS[tool]?.cost??0,raised=false;
 if(tool==='ability'){
  if(w.season<w.abilityReady)return {ok:false,message:`Your ability returns in ${w.abilityReady-w.season} season(s).`};
  const role=roleDefinition(w.role);actual=role.tool;cost=role.cost;raised=w.role==='developer';
  targets=[i,...neighbors(i)].filter(j=>!eligibility(w,actual,j,raised)).slice(0,w.role==='developer'?1:3);
  if(!targets.includes(i))return {ok:false,message:eligibility(w,actual,i,raised)};
 }else{const reason=eligibility(w,tool,i);if(reason)return {ok:false,message:reason}}
 const title=tool==='ability'?roleDefinition(w.role).ability:TOOLS[tool].name;
 return commitAction(w,{actual,targets,cost,effort:TOOLS[tool].effort,raised,title,cooldown:tool==='ability'});
}

function commitAction(w,{actual,targets,cost,effort,raised,title,grantTool=actual,cooldown=false}){
 if(w.effort<effort)return {ok:false,message:`You need ${effort} effort. Let the clock run to recover 1 effort every ${Math.round(effortRecoveryMs(w)/1000*10)/10} game seconds (capacity ${effortCapacity(w)}).`};
 if(w.funds<cost)return {ok:false,message:`You need ${cost} funds.`};
 w.funds-=cost;w.effort-=effort;
 for(const i of targets)applyTile(w,actual,i,raised);
 if(actual==='clear')w.seasonCleared=(w.seasonCleared??0)+targets.length;
 recordGrantWork(w,grantTool,targets);
 if(cooldown)w.abilityReady=w.season+3;
 refreshWater(w,w.waterLevel??0);
 const message=`${title}: ${targets.length} tile${targets.length===1?'':'s'} affected.`;
 w.log.unshift({season:w.season,text:message});w.log=w.log.slice(0,12);
 return {ok:true,message,targets};
}

// Effort at the playable map scale. Legacy tool costs serve the earlier prototypes.
const WORK_EFFORT={buylot:5,buyout:5,protect:2,wetland:3,fill:6,levee:7,remove:6,house:8,diversion:10};
function clearingTargets(w,i){
 const t=w.tiles[i];
 return connectedTiles(i,j=>t.nutria?w.tiles[j].nutria:w.tiles[j].hyacinth,3);
}
export function tileActions(w,i){
 const t=w.tiles[i],actions=[];
 if(!t)return actions;
 if(w.forecast.type==='data-center'&&!w.forecast.decision&&w.forecast.site.includes(i)&&proposalOpen(w))return actions;
 const add=(id,actual,title,detail,raised=false)=>{
  if(eligibility(w,actual,i,raised))return;
  const targets=id==='clear'?clearingTargets(w,i):[i];
  let effort=WORK_EFFORT[actual];
  if(id==='clear')effort=2*targets.length;
  if(actual==='levee'&&t.type==='levee')effort=3;
  if(actual==='house'&&t.type==='developed')effort=t.dataCenter?7:5;
  actions.push({id,actual,title,detail,raised,targets,grantTool:id==='restore'?'wetland':actual,cost:TOOLS[actual].cost,effort});
 };
 switch(w.role){
  case 'ecologist':
   if(t.type==='water'&&t.salt!=='salty'){
    add('restore','fill','Restore marsh','Place sediment. Marsh can establish after three non-salty seasons.');
   }else if(t.salt!=='salty'){
    add('restore','wetland','Restore marsh','Establish marsh for wildlife habitat and flood buffering.');
   }
   add('clear','clear',t.nutria?'Clear nutria':'Clear hyacinth','Clear up to three connected affected tiles.');
   add('protect','protect','Protect forest','Prevent the scheduled housing on this parcel.');
   break;
  case 'planner':
   add('reinforce','levee',t.type==='levee'?'Repair levee':'Build levee','Block floodwater along this edge.');
   add('remove','remove','Remove levee','Restore the ground below the levee and let water through.');
   if(w.scenario)add('divert','diversion','Open sediment diversion','Reconnect the river. Sediment protects and slowly builds marsh, but the gap lets high water through and the freshened bay costs downstream fisheries 1 funding a season.');
   if(t.family?.status==='selling')add('buyout','buyout','Offer a buyout',`The ${plural(t.family.name)} move somewhere drier and the lot returns to open ground. Nobody lives in the water's way, but the parish loses the taxes.`);
   if(t.type==='developed'){
    add('retrofit','house',t.dataCenter?'Repair data center':'Retrofit home',t.dataCenter?'Restore the damaged facility.':'Raise the foundation and repair any damage.',!t.dataCenter);
   }
   break;
  case 'developer':
   if(t.family?.status==='selling')add('buylot','buylot','Buy the lot',`The ${plural(t.family.name)} are selling a flooded house cheaply. Rebuild it raised on the old foundation, for new buyers.`);
   if(t.type==='developed'){
    if(t.damaged)add('repair','house',t.dataCenter?'Repair data center':'Repair home','Restore the flood-damaged tile.',!t.dataCenter);
   }else{
    const high=t.elevation>=HIGH_GROUND;
    add('build','house',high?'Build on high ground':'Build on fill','',true);
    const build=actions.find(a=>a.id==='build');
    if(build){const remote=townDistance(w,i)>TOWN_REACH;
     Object.assign(build,{cost:high?LAND_PRICE.high:LAND_PRICE.low,effort:build.effort+(remote?ROAD_EFFORT:0),remote,
      detail:(high?'Scarce high ground: dry without fill, and priced to match.':'Cheap low ground, raised on fill. The water it displaces goes next door.')+(remote?` Far from existing streets: +${ROAD_EFFORT} effort for roads and utilities.`:' Beside existing streets: no new roads needed.')})}
   }
   break;
 }
 return actions;
}

export function performTileAction(w,id,i){
 const chosen=tileActions(w,i).find(option=>option.id===id);
 if(!chosen)return {ok:false,message:'This action is unavailable on the selected tile.'};
 return commitAction(w,chosen);
}

function restorationOutcome(future,i){
 const tile=future.world.tiles[i];
 if(tile.type==='marsh'&&tile.restoredByPlayer)return {counts:true,reason:'This restored marsh survives in the 30-year projection.'};
 const loss=future.restorationLoss.get(i);
 const reason=loss==='sediment'?'The restored marsh drowns along the open-water edge because sediment does not reach it.':
  loss==='salt'?'The restored marsh dies back to mud from salt stress.':
  'The placed sediment stays mud. It does not get enough consecutive non-salty time to establish marsh.';
 return {counts:false,reason};
}

// Survey sites before the player spends funds or effort. Match the tile edit and projection used by the preview.
export function restorationOutlook(w,i){
 if(!w.scenario||w.role!=='ecologist')return null;
 const option=tileActions(w,i).find(action=>action.id==='restore');
 if(!option)return null;
 const proposed={...w,tiles:w.tiles.map(tile=>({...tile}))};
 applyTile(proposed,option.actual,i);
 refreshWater(proposed,proposed.waterLevel??0);
 return restorationOutcome(project(proposed,{cache:false}),i);
}

// Today's marsh tiles that are no longer marsh on a projected map.
export function marshLost(w,future){return w.tiles.reduce((n,t,i)=>n+(t.type==='marsh'&&future.world.tiles[i].type!=='marsh'?1:0),0)}
export function previewChange(w,change){
 const proposed=structuredClone(w);
 let result;
 if(change.kind==='proposal'){
  if(!proposalOpen(w))return {ok:false,message:'The proposal is no longer available.'};
  const choices=dataCenterChoices(w);
  const choice=choices.find(option=>option.id===change.option)??(change.option===undefined?choices[0]:null);
  if(choice)result=applyDataCenter(proposed,choice);
  else if(w.role==='ecologist'&&change.option===undefined)result=applyDataCenter(proposed,{id:'standard',effort:0},true);
  else return {ok:false,message:'This role cannot make that project decision.'};
 }else if(change.kind==='housing'){
  result={ok:true,targets:buildScheduledHousing(proposed)};
 }else{
  result=performTileAction(proposed,change.id,change.tile);
 }
 if(change.kind==='housing')refreshWater(proposed,proposed.waterLevel);
 if(!result.ok)return result;

 const before=winterFlood(w),after=winterFlood(proposed);
 const previousDevelopment=new Set(before.exposed);
 const exposedDevelopment=after.exposed.filter(i=>!previousDevelopment.has(i));
 const exposedGround=after.flooded.flatMap((flooded,i)=>flooded&&!before.flooded[i]&&proposed.tiles[i].type!=='developed'?[i]:[]);
 const protectedGround=before.flooded.flatMap((flooded,i)=>flooded&&!after.flooded[i]?[i]:[]);
 // The changed world rides along for the views (not enumerable, so it is never saved or compared).
 const preview={
  ok:true,targets:result.targets,exposedDevelopment,exposedGround,protectedGround,
  before:indicesForExposure(w,stats(w),before.exposed),
  after:indicesForExposure(proposed,stats(proposed),after.exposed),
  funds:proposed.funds-w.funds,effort:proposed.effort-w.effort,
  charter:{before:roleProgress(w),after:roleProgress(proposed)},
  restoration:w.scenario&&change.kind==='tile'&&change.id==='restore'?restorationOutcome(project(proposed),change.tile):null,
  // Established households the change puts in the winter water, today and 30 years out (not the changed tiles themselves).
  neighbours:{now:householdsIn(w,exposedDevelopment.filter(i=>!result.targets.includes(i)),{established:true}),
   deeper:(d=>({households:householdsIn(w,d.map(x=>x.i)),homes:d.length,by:Math.max(0,...d.map(x=>x.by))}))(deeperAt(w,before,after,{established:true}).filter(x=>!result.targets.includes(x.i))),
   future:Math.max(0,project(proposed).established-project(w).established)},
  // Sediment: where the river's load reaches, starved marsh edge today, and today's marsh gone in 30 years.
  sediment:{starvedBefore:starvedEdge(w).length,starvedAfter:starvedEdge(proposed).length,reach:[...sedimentReach(proposed)].filter(i=>proposed.tiles[i].type==='marsh'),
   diversion:result.targets.some(i=>proposed.tiles[i].kind==='diversion'&&w.tiles[i].kind!=='diversion'),
   lostBefore:marshLost(w,project(w)),lostAfter:marshLost(w,project(proposed))},
  tiles:result.targets.map(i=>({index:i,from:w.tiles[i].type,to:proposed.tiles[i].dataCenter?'dataCenter':proposed.tiles[i].type}))
 };
 Object.defineProperty(preview,'proposed',{value:proposed});
 return preview;
}

export function advanceSeason(w,{continuous=false}={}){
 const event=w.forecast;
 // What the season starts from, for public support (support.mjs): the marsh and the property index.
 const plantedNow=()=>w.tiles.filter(t=>t.type==='marsh'&&t.restoredByPlayer).length;
 const opening=w.scenario?{marsh:w.tiles.filter(t=>t.type==='marsh').length,planted:w.plantedAtSeasonStart??plantedNow(),property:w.propertyAtSeasonStart??landscapeIndices(w).propertyValue}:null;
 const outsideProject=w.role==='ecologist'&&proposalOpen(w)
  ?applyDataCenter(w,{id:'standard',effort:0},true):null;
 const housingBuilt=buildScheduledHousing(w).length;
 // A house left for sale through a whole season goes to an outside buyer, who rebuilds it raised.
 const familyNews=[];
 if(w.scenario)w.tiles.forEach((t,i)=>{const f=t.family;if(f?.status==='selling'&&f.listedAt<=w.season){f.status='sold-outside';f.history.push({season:absSeason(w),what:'sold-outside'});Object.assign(t,{originalHome:false,backgroundHome:true,damaged:false});onPiers(t,RAISED_FLOOR);familyNews.push({i,what:'sold-outside',text:`The ${plural(f.name)} sold to an outside buyer, who is rebuilding the house raised for newcomers.`})}});
 w.season++;if(!continuous)w.effort=effortCapacity(w);let damage=0,grown=0,arrived=false;
 w.waterLevel=event.level;refreshWater(w,event.level);
 // Invasives spread from the previous footprint; new patches never cascade within a single season.
 const additions=new Set(),grazed=new Set();
 for(let i=0;i<w.tiles.length;i++){
  const t=w.tiles[i];
  if(t.hyacinth){if(t.type!=='water'||t.salt!=='fresh')t.hyacinth=false;else for(const j of neighbors(i))if(w.tiles[j].type==='water'&&w.tiles[j].salt==='fresh'&&!w.tiles[j].hyacinth&&(event.type==='hyacinth-bloom'||random(w)<.4))additions.add(j)}
  if(t.nutria){if(t.type!=='marsh')t.nutria=false;else if(event.type==='nutria-bank'||random(w)<.35)grazed.add(i)}
 }
 for(const i of additions)w.tiles[i].hyacinth=true;
 for(const i of grazed){w.tiles[i].type='mud';w.tiles[i].mudAge=0;w.tiles[i].nutria=false}
 if(event.type==='hyacinth'){
  const eligible=w.tiles.map((t,i)=>t.type==='water'&&['river','channel'].includes(t.kind)&&t.salt==='fresh'&&!t.hyacinth?i:-1).filter(i=>i>=0);
  if(eligible.length){w.tiles[eligible[Math.floor(random(w)*eligible.length)]].hyacinth=true;arrived=true;}
 }
 if(event.type==='nutria'){
  const eligible=w.tiles.map((t,i)=>t.type==='marsh'&&!t.nutria?i:-1).filter(i=>i>=0);
  if(eligible.length){w.tiles[eligible[Math.floor(random(w)*eligible.length)]].nutria=true;arrived=true;}
 }
 const before=w.tiles.map(t=>({...t}));
 // Which established homes flood only because of fill nearby, and whose fill it is.
 let pushedBy=null;
 if(w.scenario&&w.tiles.some((t,i)=>t.family?.status==='home'&&t.flooded&&!t.damaged)&&w.tiles.some(t=>t.fill)){
  const without=structuredClone(w);without.tiles.forEach(t=>delete t.fill);const alone=floodFrom(without,waterFields(without),event.level);
  // Either the street would have stayed dry without the fill, or the water stands noticeably deeper because of it.
  pushedBy=i=>{const deeper=alone.flooded[i]?w.tiles[i].floodHead-alone.heads[i]:null;if(deeper!=null&&!(deeper>=DEEPER_NOTICE))return null;
   const [x,y]=coord(i);let best=null,bd=9;w.tiles.forEach((u,j)=>{if(!u.fill)return;const d=Math.max(Math.abs(u.x-x),Math.abs(u.y-y));if(d<=2&&d<bd){bd=d;best=j}});
   return best==null?null:{by:w.tiles[best].fillBy??'fill',at:best,deeper}};
 }
 // Families who flooded in an earlier season and were not repaired give up and sell.
 if(w.scenario)w.tiles.forEach((t,i)=>{const f=t.family;if(f?.status==='home'&&t.damaged&&f.lastFlood<w.season){f.status='selling';f.listedAt=w.season;f.history.push({season:absSeason(w)-1,what:'selling',why:'unrepaired'});familyNews.push({i,what:'selling',text:`The ${plural(f.name)} waited a season for repairs that never came, and put the house up for sale.`})}});
 w.tiles.forEach((t,i)=>{
  if(t.type==='developed'&&t.flooded&&!t.damaged){t.damaged=true;damage++;
   const f=t.family;
   if(f?.status==='home'){f.floods++;f.lastFlood=w.season;const cause=pushedBy?.(i)??null;
    f.history.push({season:absSeason(w)-1,what:'flooded',cause:cause?{by:cause.by,x:cause.at%WIDTH,y:Math.floor(cause.at/WIDTH),...(cause.deeper!=null?{deeper:cause.deeper}:{})}:null});
    const at=cause?`Fill from ${cause.by} at ${cause.at%WIDTH+1}, ${Math.floor(cause.at/WIDTH)+1}`:'';
    const where=!cause?'':cause.deeper!=null?` ${at} left the water ${depthText(cause.deeper)} deeper in the house than it would have been.`:` ${at} pushed the water in; their street had stayed dry before.`;
    // Some families can't afford to wait for repairs; a second flood, or one someone else caused, decides it.
    const leave=f.floods>=2||cause||hashSeed(`${w.seed}:leave:${i}:${w.season}`)/4294967296<SELL_AT_ONCE;
    if(leave){f.status='selling';f.listedAt=w.season;f.history.push({season:absSeason(w)-1,what:'selling',why:f.floods>=2?'again':'fill'})}
    familyNews.push({i,what:leave?'selling':'flooded',text:`The ${plural(f.name)}, ${sinceLabel(f)}, flooded${f.floods>=2?` for the ${ordinal(f.floods)} time`:''}.${where}${leave?(cause||f.floods>=2?' They have put the house up for sale.':' They cannot afford to wait, and have put the house up for sale.'):' They are waiting for repairs.'}`});
   }}
  if(t.type==='levee'&&event.level>1.6&&wetNeighbor(w,i)){t.leveeHealth--;if(t.leveeHealth<=0){t.type='mud';t.mudAge=0}}
  if(t.type==='mud'&&!t.nutria&&!grazed.has(i)){t.mudAge=t.salt==='salty'?0:t.mudAge+1;if(t.mudAge>=3){t.type='marsh';t.newUntil=w.season+NEW_MARSH_SEASONS;grown++}}
  if(t.type==='water'&&['river','channel'].includes(t.kind)&&t.salt==='fresh'&&t.y>3&&neighbors(i).some(j=>before[j].type==='marsh')){
   t.sediment++;if(t.sediment>=6){t.type='mud';t.kind='land';t.mudAge=0;t.elevation=1.2;t.hyacinth=false}
  }
  if(t.type==='marsh'&&saltKills(w,t,i)){t.type='mud';t.mudAge=0;t.saltAge=0}
  if(t.type==='forest'){t.treeAge++;if(t.flooded&&t.treeAge<2&&event.level>1.6&&random(w)<.35){t.type='meadow';t.treeAge=0}}
  if(t.garden){if(t.flooded||t.salt!=='fresh'){t.cropAge=0}else t.cropAge=Math.min(2,t.cropAge+1)}
 });
 const delta=w.scenario?deltaChange(w):{drowned:[],built:[]};
 if(delta.drowned.length||delta.built.length)refreshWater(w,w.waterLevel);
 if(!damage&&!w.tiles.some(t=>t.type==='developed'&&t.damaged))w.safeSeasons++;
 // Undamaged homes provide modest revenue; the benefit competes with forest/land conversion.
 w.funds+=Math.min(4,w.tiles.filter(t=>t.type==='developed'&&!t.damaged&&!t.originalHome&&!t.dataCenter&&!t.backgroundHome).length);
 const funding=settleFunding(w);
 const eventResult=event.type==='nutria-bank'?`${grazed.size} marsh-edge tiles lost to nutria. `:event.type==='hyacinth-bloom'?(()=>{const left=w.tiles.filter(t=>t.hyacinth).length;return `${additions.size?`Hyacinth spread over ${additions.size} more fresh-water tile${additions.size===1?'':'s'}. `:''}${left?`${left} mat${left===1?' still shades':'s still shade'} the fresh water. `:'The mats were cleared. '}`})():event.type==='data-center'?outsideProject?`${outsideProject.message} `:`Proposal ${event.decision??'expired'}. `:'';
 // What the season card shows: the event that just ended, and how much of it the map took.
 w.lastEventType=event.type;w.lastEventCount=event.type==='nutria-bank'?grazed.size:0;
 if(event.type==='data-center')w.lastEventOutcome=w.tiles.some(t=>t.dataCenter)?'built':'not built';else delete w.lastEventOutcome;
 w.lastEvent=`${event.name}: ${eventResult}${housingBuilt?`Developer built ${housingBuilt} housing tile${housingBuilt===1?'':'s'}. `:''}${arrived?(event.type==='hyacinth'?'A hyacinth patch arrived. ':'Nutria appeared in the marsh. '):''}${damage?`${damage} home${damage===1?'':'s'} damaged. `:'No new home damage. '}${grown?`${grown} mud tile${grown===1?'':'s'} became marsh. `:''}${delta.drowned.length?`${delta.drowned.length} starved marsh tile${delta.drowned.length===1?'':'s'} drowned. `:''}${delta.built.length?`The diversion built ${delta.built.length} new mud tile${delta.built.length===1?'':'s'}. `:''}${additions.size?`${additions.size} new hyacinth patches. `:''}Local funding +${funding.local}${funding.fisheries?` (−${funding.fisheries} downstream fisheries)`:''}.${funding.state?' State allocation +'+funding.state+'.':''}${funding.review?' '+funding.review:''}`;
 w.log.unshift({season:w.season,text:w.lastEvent});w.log=w.log.slice(0,12);w.forecast=rollEvent(w);
 delete w.housingPressure;ensureHousingPressure(w);
 w.familyNews=familyNews;if(familyNews.length)w.log.unshift(...familyNews.map(n=>({season:w.season,text:n.text})).slice(0,4));w.log=w.log.slice(0,12);
 const support=opening&&w.season<=REVIEW_SEASON?settleSupport(w,absSeason(w)-1,{
  marshLost:Math.max(0,opening.marsh-w.tiles.filter(t=>t.type==='marsh').length),planted:Math.max(0,plantedNow()-opening.planted),cleared:w.seasonCleared??0,
  propertyChange:landscapeIndices(w).propertyValue-opening.property}):null;
 w.seasonCleared=0;
 if(w.scenario){w.plantedAtSeasonStart=plantedNow();w.propertyAtSeasonStart=landscapeIndices(w).propertyValue}
 return {damage,grown,spread:additions.size,event:event.type,funding,drowned:delta.drowned,built:delta.built,families:familyNews,support};
}

// Main game factory: terrain is entirely imported. The seed affects events only.
// Ground height, in game units above open water (winter high water is WINTER_LEVEL). Places with
// sampled lidar (tile.ground) use it, below. Without it, each land-cover class has a height (marsh low, cypress swamp a
// little higher, open ground and towns on the natural ridge) and every tile is then blended with
// the land around it: a town reads as one ridge that falls away at its edges, where it floods first,
// not as tiles of different heights. A levee sits on the ground around it; its crest is drawn
// separately (LEVEE_CREST), since the model treats every standing levee as holding.
export const GROUND_HEIGHT={marsh:1.15,swamp:1.35,sand:1.1,open:2.2,town:1.8,blend:.5,openBlend:.25};
export const LEVEE_CREST=Math.round((WINTER_LEVEL+PROJECTION_STEPS*SEA_RISE_PER_STEP+.1)*20)/20; // lowest crest drawn: just over the 30-year water
function coverHeight(t){
 if(t.type==='water')return 0;
 if(t.type==='levee')return null;
 if(t.type==='developed')return GROUND_HEIGHT.town;
 if(t.type==='sand')return GROUND_HEIGHT.sand;
 if([13,14].includes(t.coverCode))return GROUND_HEIGHT.swamp;
 if([15,16,17,18,22,23].includes(t.coverCode))return GROUND_HEIGHT.marsh;
 return GROUND_HEIGHT.open;
}
// Sampled ground (tile.ground, metres above NAVD88 from USGS 3DEP lidar) maps to game units in a
// straight line through the anchors in GROUND_METRES. Homes stand on the high part of their tile
// (90th percentile), where the ridge road and houses are; lidar is bare earth, buildings removed.
// Back to metres for display: a level reads '0.52 m' (NAVD88), a depth or rise '23 cm'.
export const metres=u=>GROUND_METRES.marsh+(u-MARSH_HEIGHT)/GAME_PER_METRE;
export const levelText=u=>`${metres(u).toFixed(2)} m`;
export const depthText=d=>{const cm=Math.round(d/GAME_PER_METRE*100);return Math.abs(cm)>=100?`${(cm/100).toFixed(1)} m`:`${cm} cm`};
export function gameHeight(m){return MARSH_HEIGHT+(m-GROUND_METRES.marsh)*(WINTER_LEVEL-MARSH_HEIGHT)/(GROUND_METRES.winter-GROUND_METRES.marsh)}
export function groundElevations(tiles,{width=WIDTH,height=HEIGHT}={}){
 if(tiles.some(t=>t.ground))return tiles.map(t=>{
  if(t.type==='water'||!t.ground)return 0;
  // A levee is as high as its crest; drained land behind levees sits below sea level, held at
  // 0.05 (about -0.5 m) so it reads as a bowl without leaving the drawn range.
  // Homes stand on the built part of their tile (ground.built), not on the marsh around them.
  const m=t.type==='levee'?t.ground.max:t.type==='developed'&&t.ground.built!=null?t.ground.built:t.ground.median;
  return Math.round(Math.min(4.5,Math.max(.05,gameHeight(m)))*20)/20});
 const own=tiles.map(coverHeight),round=v=>Math.round(v*20)/20;
 return tiles.map((t,i)=>{
  if(t.type==='water')return 0;
  const x=i%width,y=Math.floor(i/width),near=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;
   if(xx<0||yy<0||xx>=width||yy>=height)continue;const h=own[yy*width+xx];if(h!==null&&h>0)near.push(h)}
  const around=near.length?near.reduce((a,b)=>a+b,0)/near.length:GROUND_HEIGHT.marsh;
  const k=own[i]===GROUND_HEIGHT.open&&t.type!=='developed'?GROUND_HEIGHT.openBlend:GROUND_HEIGHT.blend;
  return round(own[i]===null?around:(1-k)*own[i]+k*around);
 });
}

export function createPlaceWorld(place,eventSeed='field-001',role='ecologist'){
 if(place.width!==WIDTH||place.height!==HEIGHT||place.tiles.length!==WIDTH*HEIGHT)throw Error('Unexpected real-place grid dimensions.');
 const w={version:2,seed:String(eventSeed).slice(0,48),layout:place.id,placeId:place.id,geography:{name:place.name,bbox:[...place.bbox],coverYear:place.coverYear,waterVintage:place.waterVintage,defenseRetrieved:place.defenseRetrieved,sampling:place.sampling,cellSizeMeters:place.cellSizeMeters},role:roleDefinition(role)?role:'ecologist',scenario:place.id==='preserve',rng:hashSeed(eventSeed+place.id),season:0,funds:24,effort:4,catches:0,safeSeasons:0,abilityReady:0,tiles:[],log:[],waterLevel:0,lastEvent:'A real landscape. A new game scenario.',forecast:null};
 const ground=groundElevations(place.tiles);
 w.tiles=place.tiles.map((source,i)=>{
  const elevation=ground[i];
  return {...structuredClone(source),x:i%WIDTH,y:Math.floor(i/WIDTH),kind:source.type==='water'?'channel':'land',elevation,salt:'fresh',flooded:false,damaged:false,leveeHealth:3,sediment:0,mudAge:0,saltAge:0,hyacinth:false,nutria:false,garden:false,cropAge:0,harvestedAt:-99,treeAge:4,originalHome:source.type==='developed'};
 });
 const waters=w.tiles.map((t,i)=>t.type==='water'?i:-1).filter(i=>i>=0);
 if(!waters.length)throw Error('Real-place board has no mapped water.');
 w.effortPolicy=2;w.effort=effortCapacity(w);
 const north=Math.min(...waters.map(i=>Math.floor(i/WIDTH))),south=Math.max(...waters.map(i=>Math.floor(i/WIDTH)));
 w.freshSources=waters.filter(i=>Math.floor(i/WIDTH)<=north+1);
 w.coastalSources=waters.filter(i=>Math.floor(i/WIDTH)>=south-1);
 if(w.scenario)createFamilies(w);w.generation=1;w.epoch=0;w.chronicle=[];
 markCrossings(w);refreshWater(w,0);w.initial=stats(w);setIndexBaseline(w);if(w.scenario)w.futureBaseline=futureBaseline(w);w.forecast=rollEvent(w);
 if(w.scenario)refreshWater(w,0);
 ensureHousingPressure(w);
 w.log=[{season:0,text:`${place.name}: terrain from NOAA ${place.coverYear} land cover and Census ${place.waterVintage} water. Elevation, salinity, source boundaries, homes and ecological effects are game abstractions.`}];
 return w;
}

// ---- Inheritance: a new run on the preserve exactly as a previous run left it. ----
// What carries over: the land (drowned marsh, new mud, fill, levees, the diversion, the data center),
// damage nobody repaired, and every family with its history. What resets: funds, effort, the event
// seed, the indices' 100-point baseline and every charter, which are measured from the inherited map.
export function chronicleEntry(w){
 const r=roleDefinition(w.role),s=stats(w),progress=Math.max(0,roleProgress(w)),f=w.tiles.filter(t=>t.family);
 const count=k=>f.filter(t=>t.family.status===k).length;
 return {generation:w.generation??1,role:r.name,roleId:w.role,goal:r.goal,progress,target:r.target,met:progress>=r.target,seed:w.seed,
  fromSeason:absSeason(w,0),toSeason:absSeason(w),marsh:s.marsh,exposed:floodOutlook(w,WINTER_LEVEL).risk.filter(i=>w.tiles[i].type==='developed').length,
  flooded:f.filter(t=>t.family.history.some(h=>h.what==='flooded'&&h.season>=absSeason(w,0))).length,
  stayed:count('home'),selling:count('selling'),sold:count('sold-outside')+count('sold-developer'),boughtOut:count('bought-out'),
  diversion:w.tiles.some(t=>t.kind==='diversion'&&t.type==='water'),dataCenter:w.tiles.some(t=>t.dataCenter)};
}
export function inheritWorld(prev,place,eventSeed='field-001',role='ecologist'){
 if(!prev?.scenario||prev.placeId!==place.id)throw Error('Only a run on the same preserve map can be inherited.');
 const w=createPlaceWorld(place,eventSeed,role),shift=prev.season;
 const generation=(prev.generation??1)+1,arrived=absSeason(prev);
 w.generation=generation;w.epoch=arrived;w.chronicle=[...(prev.chronicle??[]),chronicleEntry(prev)];
 w.tiles=prev.tiles.map(source=>{
  const t=structuredClone(source);
  // Seasons counted in the previous run start again from zero; family history is already absolute.
  for(const k of ['newUntil','harvestedAt'])if(typeof t[k]==='number')t[k]-=shift;
  if(t.family){for(const k of ['listedAt','lastFlood'])if(typeof t.family[k]==='number')t.family[k]-=shift}
  // Each run's charter counts its own work: earlier restoration is now simply marsh.
  delete t.restoredByPlayer;
  // Homes built by the previous run, or rebuilt after a sale, are now established neighbourhood.
  if(t.type==='developed'&&!t.dataCenter&&!t.originalHome){
   if(t.family)(t.formerFamilies??=[]).push(t.family);
   delete t.family;delete t.backgroundHome;t.originalHome=true;t.newcomers=generation-1;
  }
  return t;
 });
 if(prev.diversionSeason!=null)w.diversionSeason=prev.diversionSeason-shift;
 // The families remember the last appointee: a new one starts no higher than the default, and no lower than 2.
 if(prev.support||prev.trust)w.support=inheritSupport(prev);
 createFamilies(w,{arrived:generation-1});
 markCrossings(w);refreshWater(w,0);w.initial=stats(w);setIndexBaseline(w);w.futureBaseline=futureBaseline(w);w.forecast=rollEvent(w);refreshWater(w,0);
 delete w.housingPressure;ensureHousingPressure(w);
 const last=w.chronicle.at(-1);
 w.log=[{season:0,text:`You inherit the preserve from term ${last.generation}, a ${last.role} whose charter ended at ${last.progress} of ${last.target}. Everything they left is still here.`}];
 return w;
}
