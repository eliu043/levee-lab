// Six readings of the same ground: one variable each, read off the game's own model, so each
// small map answers one question a player has before acting. Every reading gives each tile a value
// from 0 to 1 (or null where the question does not apply) and one total to compare before and after.
import {WINTER_LEVEL,floodOutlook,project,habitatAt,households} from './island-model.mjs';
import {surge} from './water-path.mjs';
import {designedSignature} from './designed-view.mjs';

const WETLAND=new Set(['marsh','water','mud']);
const wetland=t=>WETLAND.has(t.type)||(t.type==='forest'&&t.elevation<1.5);
const home=t=>t.type==='developed'&&!t.dataCenter&&households(t)>0;
const clamp=v=>Math.max(0,Math.min(1,v));

export const READINGS=[
 {key:'depth',name:'Winter water depth',ramp:['#e8f6fb','#1a3d9c'],ends:['0','1.0 deep'],total:n=>`${n} dry tiles wet`,
  about:'How deep the winter high water stands on each tile. Marsh and open water are meant to flood; the count is ground that should be dry.'},
 {key:'salt',name:'Salt',ramp:['#c9ecd0','#ff4f9a'],ends:['fresh','salty'],total:n=>`${n} salty`,
  about:'Salt in open water, marsh and mudflat. Salt kills fresh marsh; brackish water is where oysters live.'},
 {key:'marsh',name:'Marsh slowing water',ramp:['#f0f4d8','#1f8a3a'],ends:['0','0.4 lower'],total:n=>`${n} kept dry`,
  about:'How much lower the winter water stands because marsh is in its way, on tiles it would reach without marsh. The count is tiles marsh keeps dry.'},
 {key:'species',name:'Species',ramp:['#fff2c2','#e0508a'],ends:['1','4+ kinds'],total:n=>`${n} homes for species`,
  about:'How many kinds of animal can live on each tile. The count adds them up across the map.'},
 {key:'homes',name:'Homes in winter water',ramp:['#a9a69c','#ff4f5e'],ends:['dry','wet today'],total:n=>`${n} households wet`,
  about:'Homes the winter high water reaches today (red), and those it reaches in 30 years (pink). One pixel per household.'},
 {key:'future',name:'Marsh in 30 years',ramp:['#b6dd5c','#ff4f9a'],ends:['standing','lost'],total:n=>`${n} lost`,
  about:'Today’s marsh: still standing in 30 years, or lost to open water and salt if nothing changes.'}
];

const cache=new WeakMap();

export function readings(world){
 const sig=designedSignature(world)+world.tiles.map(t=>t.salt?.[0]??'').join('');
 const hit=cache.get(world);if(hit&&hit.sig===sig)return hit;
 const T=world.tiles,n=T.length,blank=()=>new Array(n).fill(null);
 const water=surge(world,WINTER_LEVEL),bare=surge(world,WINTER_LEVEL,{marshProtection:false});
 const outlook=floodOutlook(world,WINTER_LEVEL),wet=new Set(outlook.risk),kept=new Set(outlook.protectedTiles);
 const future=project(world),wet30=new Set(future.exposed);
 const values=Object.fromEntries(READINGS.map(r=>[r.key,blank()])),totals={},counts={homes:blank(),species:blank()};
 let dryWet=0,salty=0,species=0,homesWet=0,homesWet30=0,lost=0,marsh=0;
 T.forEach((t,i)=>{
  const levee=t.type==='levee',head=water.heads[i],bareHead=bare.heads[i];
  if(t.type!=='water'&&!levee){
   const d=Number.isFinite(head)&&wet.has(i)?Math.max(0,head-t.elevation):0;
   values.depth[i]=clamp(d/1);if(d>0&&!wetland(t))dryWet++;
   if(Number.isFinite(bareHead)&&bareHead>t.elevation){
    const drop=Number.isFinite(head)?bareHead-head:bareHead-t.elevation;values.marsh[i]=clamp(drop/.4);
   }
  }
  if(WETLAND.has(t.type)){const s={fresh:0,brackish:.5,salty:1}[t.salt];if(s!==undefined)values.salt[i]=s;if(t.salt==='salty')salty++}
  const kinds=Object.values(habitatAt(world,i)).filter(Boolean).length;
  if(kinds){values.species[i]=clamp(kinds/4);counts.species[i]=kinds;species+=kinds}
  if(home(t)){const h=households(t);counts.homes[i]=h;
   values.homes[i]=wet.has(i)?1:wet30.has(i)?.55:0;if(wet.has(i))homesWet+=h;if(wet30.has(i))homesWet30+=h}
  if(t.type==='marsh'){marsh++;const gone=future.world.tiles[i].type!=='marsh';values.future[i]=gone?1:0;if(gone)lost++}
 });
 Object.assign(totals,{depth:dryWet,salt:salty,marsh:kept.size,species,homes:homesWet,future:lost});
 const result={sig,values,totals,counts,homesWet30,marsh};
 cache.set(world,result);return result;
}

// The tiles a change moves on one reading: what to look at in a preview.
export function changedTiles(before,after,key){
 const a=before.values[key],b=after.values[key],out=[];
 for(let i=0;i<a.length;i++){const x=a[i],y=b[i];if((x===null)!==(y===null)||(x!==null&&Math.abs(x-y)>.02))out.push(i)}
 return out;
}

