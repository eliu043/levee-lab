// The route the winter water takes to a tile, read back from the surge model (marsh-resilience.mjs).
// propagateSurge spreads the water inland from the Gulf, losing height on every tile it crosses
// (most over healthy marsh) and stopping at levees and higher ground. Each reached tile got its
// level from one neighbour; following those back gives the path. For a tile the water does not
// reach, the path runs to the nearest reached tile and then on to the tile: that last stretch is
// what holds the water off (a levee, or ground above it). Drawing data only, no game rules.
import {propagateSurge,SURGE_RULES} from './marsh-resilience.mjs';
import {WINTER_LEVEL,WIDTH,project} from './island-model.mjs';

const near=(i,n)=>{const x=i%WIDTH,out=[];if(x>0)out.push(i-1);if(x<WIDTH-1)out.push(i+1);if(i>=WIDTH)out.push(i-WIDTH);if(i+WIDTH<n)out.push(i+WIDTH);return out};

// Heads of the winter water on a world, and the loss on each tile, as propagateSurge applies them.
export function surge(world,level=WINTER_LEVEL,{marshProtection=true}={}){
 const tiles=world.tiles,r=propagateSurge(tiles,world.coastalSources??[],level,{width:WIDTH,marshProtection});
 const loss=i=>tiles[i].type==='water'?SURGE_RULES.water:SURGE_RULES.land+(tiles[i].type==='marsh'&&marshProtection?r.drag[i]*SURGE_RULES.marshScale:0);
 return {heads:r.heads,loss,level};
}

export function waterPath(world,i,{level=WINTER_LEVEL,water=surge(world,level)}={}){
 const tiles=world.tiles,{heads,loss}=water,n=tiles.length,src=new Set(world.coastalSources??[]);
 const reached=j=>Number.isFinite(heads[j])&&tiles[j].type!=='levee';
 let end=i,tail=[];
 if(!reached(i)){
  // Nearest reached tile; among equally near ones, the highest water.
  const prev=new Map([[i,-1]]);let ring=[i],hit=-1;
  while(ring.length&&hit<0){const next=[];
   for(const a of ring)for(const j of near(a,n)){if(prev.has(j))continue;prev.set(j,a);next.push(j)}
   const found=next.filter(reached);if(found.length)hit=found.reduce((a,b)=>heads[b]>heads[a]?b:a);ring=next}
  if(hit<0)return {path:[i],entry:-1,reached:false,barrier:-1};
  for(let j=prev.get(hit);j!==-1;j=prev.get(j))tail.push(j);
  end=hit;
 }
 const back=[end];
 for(let j=end,guard=0;!(src.has(j)&&heads[j]>=level-1e-9)&&guard<n;guard++){
  let best=-1,value=-Infinity;
  for(const m of near(j,n))if(reached(m)&&heads[m]>heads[j]+1e-12){const v=heads[m]-loss(m);if(v>value){value=v;best=m}}
  if(best<0)break;back.push(best);j=best;
 }
 back.reverse();
 // What holds the water off: the first levee on the dry stretch, or else the first tile above the water.
 const barrier=tail.find(j=>tiles[j].type==='levee')??tail[0]??-1;
 return {path:[...back,...tail],entry:end,reached:reached(i),barrier};
}

// Everything the section reads for one tile: the path, and the water along it today, without the
// marsh's drag, in 30 years (on the projected map, with the sea higher), and after a previewed change.
export function sectionData(world,i,{proposed=null,future=project(world)}={}){
 const today=surge(world),noMarsh=surge(world,WINTER_LEVEL,{marshProtection:false});
 const later=surge(future.world,WINTER_LEVEL+future.rise);
 const after=proposed?surge(proposed):null;
 const route=waterPath(world,i,{water:today});
 const at=(s,w,j)=>s&&Number.isFinite(s.heads[j])&&w.tiles[j].type!=='levee'?s.heads[j]:null;
 const columns=route.path.map(j=>({i:j,today:at(today,world,j),noMarsh:at(noMarsh,world,j),future:at(later,future.world,j),after:after?at(after,proposed,j):undefined,futureType:future.world.tiles[j].type}));
 return {...route,columns,rise:future.rise,level:WINTER_LEVEL,target:i};
}
