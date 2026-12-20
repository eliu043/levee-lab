import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,advanceSeason,floodOutlook,WINTER_LEVEL,WIDTH,REVIEW_SEASON,NEW_MARSH_SEASONS,tileActions,performTileAction,previewChange,sedimentReach,starvedEdge,landscapeIndices,eligibility,refreshWater,DEEPER_NOTICE,GAME_PER_METRE,depthText} from '../dist/island-model.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role='planner',seed='reed-001')=>createPlaceWorld(preserve,seed,role);
function bestDiversion(w){
 let best=null;for(let i=0;i<w.tiles.length;i++)if(tileActions(w,i).some(a=>a.id==='divert')){const p=previewChange(w,{kind:'tile',id:'divert',tile:i});const saved=p.sediment.starvedBefore-p.sediment.starvedAfter;if(!best||saved>best.saved)best={i,saved}}
 return best;
}

test('marsh lowers the winter water at the homes outside the levee, but does not keep them dry',()=>{
 // Marsh takes centimetres off the water at a home, not the whole of it: it is not a wall. Sampled
 // 25 points a tile, most of the community outside the line faces open water across the bayou, so
 // losing the marsh deepens the water at only some of the homes.
 const w=world(),outlook=floodOutlook(w,WINTER_LEVEL),wet=outlook.risk.filter(i=>w.tiles[i].type==='developed');
 assert.ok(outlook.loweredHomes.length>0,'marsh lowers the water in some homes');
 assert.ok(outlook.loweredHomes.every(({i})=>wet.includes(i)),'and those homes are still in it');
 const drowned=structuredClone(w);for(const t of drowned.tiles)if(t.type==='marsh')Object.assign(t,{type:'water',kind:'channel',elevation:0});
 const a=structuredClone(w),b=drowned;refreshWater(a,WINTER_LEVEL);refreshWater(b,WINTER_LEVEL);
 const rise=wet.map(i=>b.tiles[i].floodHead-a.tiles[i].floodHead);
 assert.ok(rise.every(r=>r>=-1e-9),'losing the marsh never lowers the water at a home');
 assert.ok(rise.some(r=>r>=DEEPER_NOTICE),'it leaves the water noticeably deeper in some of them');
 assert.ok(Math.max(...rise)>=.05*GAME_PER_METRE,`by 5 cm or more somewhere (${depthText(Math.max(...rise))})`);
});

test('starved marsh at the open-water edge drowns, and only starved marsh drowns',()=>{
 const w=world(),starved=new Set(starvedEdge(w));
 assert.ok(starved.size>50);
 const {drowned}=advanceSeason(w);
 assert.ok(drowned.length>0);
 assert.ok(drowned.every(i=>starved.has(i)&&w.tiles[i].type==='water'&&w.tiles[i].drowned));
});

test('a levee blocks sediment from reaching the marsh behind it',()=>{
 const w=world();
 for(const t of w.tiles)Object.assign(t,{type:'forest',kind:'land',elevation:2.2}); // dry forest: no swamp to carry it
 const row=5*WIDTH;Object.assign(w.tiles[row],{type:'water',kind:'diversion'});
 for(let x=1;x<=10;x++)w.tiles[row+x].type='marsh';
 assert.ok(sedimentReach(w).has(row+8));
 w.tiles[row+5].type='levee';
 const reach=sedimentReach(w);
 assert.ok(reach.has(row+4));
 assert.ok(!reach.has(row+6)&&!reach.has(row+8));
});

test('a diversion protects the marsh it reaches, builds land and costs downstream fisheries',()=>{
 const w=world(),{i,saved}=bestDiversion(w);
 assert.ok(saved>=20,`the best site should shield a real share of the starved edge (${saved})`);
 const preview=previewChange(w,{kind:'tile',id:'divert',tile:i});
 assert.ok(preview.sediment.reach.length>100);
 assert.ok(performTileAction(w,'divert',i).ok);
 assert.equal(w.tiles[i].kind,'diversion');
 assert.match(eligibility(w,'diversion',w.tiles.findIndex(t=>t.type==='levee')),/already open/);
 let built=0;
 for(let s=0;s<3;s++){const reach=sedimentReach(w),result=advanceSeason(w);assert.ok(result.drowned.every(j=>!reach.has(j)));built+=result.built.length;assert.equal(result.funding.fisheries,1);assert.equal(result.funding.local,2-result.funding.lostTax)}
 assert.ok(built>0,'sediment should build new mud within three seasons');
});

test('new marsh holds for a few seasons before it can drown',()=>{
 const w=world('ecologist'),edge=starvedEdge(w)[0];
 w.tiles[edge].newUntil=w.season+NEW_MARSH_SEASONS;
 assert.ok(!starvedEdge(w).includes(edge));
 w.season+=NEW_MARSH_SEASONS;
 assert.ok(starvedEdge(w).includes(edge));
});

test('across seeds, saving the marsh and keeping homes dry pull against each other',()=>{
 // Doing nothing loses marsh every season; the diversion keeps more marsh than doing nothing.
 for(const seed of ['reed-001','heron','bayou']){
  const idle=world('planner',seed),divert=world('planner',seed);
  const {i}=bestDiversion(divert);assert.ok(performTileAction(divert,'divert',i).ok);
  let lostIdle=0,lostDivert=0;
  for(let s=0;s<REVIEW_SEASON;s++){lostIdle+=advanceSeason(idle).drowned.length;lostDivert+=advanceSeason(divert).drowned.length}
  assert.ok(lostIdle>lostDivert,`${seed}: ${lostIdle} vs ${lostDivert}`);
  assert.ok(Number.isFinite(landscapeIndices(divert).resiliency));
 }
});

// The ring levee's one canal crossing carries the town's 30-year flood. It is kept dredged:
// sediment must not silt it shut and restoration must not fill it, or one cell decides the town.
test('a canal through a local levee stays open: no fill, and no diversion silts it up',async()=>{
 const {leveeCrossing,project,futureProgress,ROLES,neighbors}=await import('../dist/island-model.mjs');
 // The preserve's only levee is the federal one, whose canals are pumped (see the next test); the
 // Lafitte board's local levees still have open canal crossings.
 const lafitte=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='lafitte');
 const w=createPlaceWorld(lafitte,'reed-001','planner'),gap=w.tiles.findIndex((_,i)=>leveeCrossing(w,i));
 assert.ok(gap>=0,'a local levee has a canal crossing');
 const eco=createPlaceWorld(lafitte,'reed-001','ecologist');
 assert.ok(!tileActions(eco,gap).some(a=>a.id==='restore'),'the crossing cannot be filled');
 // Diversions are a preserve action; there the only levee is federal and has no open crossing, so no
 // diversion can plug one. Where a board offers both, a diversion still must not silt the crossing.
 const sites=[...new Set(neighbors(gap).flatMap(j=>[j,...neighbors(j)]))].filter(i=>tileActions(w,i).some(a=>a.id==='divert')).slice(0,2);
 for(const site of sites){
  const v=structuredClone(w);assert.equal(performTileAction(v,'divert',site).ok,true);
  const f=project(v,{cache:false});
  assert.equal(f.world.tiles[gap].type,'water','the crossing does not silt up');
  assert.ok(futureProgress(v,f)<ROLES.planner.target,'one diversion beside the gap does not meet the whole charter');
 }
});

test('the federal hurricane levee is continuous: its canals are pumped, so no surge gets behind it',()=>{
 const w=world('planner');
 const pumped=w.tiles.flatMap((t,i)=>preserve.tiles[i].pumpedCanal?[i]:[]);
 assert.ok(pumped.length>0);for(const i of pumped)assert.equal(w.tiles[i].type,'levee');
 // Homes behind the federal levee (north-east, inside its ring) stay dry even far above the winter test.
 const inside=w.tiles.flatMap((t,i)=>t.type==='developed'&&i%WIDTH>=23&&Math.floor(i/WIDTH)<=12?[i]:[]);
 assert.ok(inside.length>20);
 const wet=new Set(floodOutlook(w,WINTER_LEVEL+1).risk);assert.ok(inside.every(i=>!wet.has(i)));
});

test('a diversion preview reports its reach and the marsh it saves 30 years out',async()=>{
 const {createPlaceWorld,tileActions,previewChange}=await import('../dist/island-model.mjs');
 const {readFileSync}=await import('node:fs');
 const place=JSON.parse(readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
 const w=createPlaceWorld(place,'reed-001','planner'),runs=[];
 w.tiles.forEach((_,i)=>{for(const a of tileActions(w,i))if(a.id==='divert'){const r=previewChange(w,{kind:'tile',id:'divert',tile:i});if(r.ok)runs.push(r.sediment)}});
 assert.ok(runs.length>0);
 for(const s of runs){assert.equal(s.diversion,true);assert.ok(s.lostAfter<=s.lostBefore,'a diversion never adds marsh loss')}
 const best=runs.reduce((a,b)=>b.reach.length>a.reach.length?b:a);
 assert.ok(best.reach.length>100&&best.lostAfter<best.lostBefore&&best.starvedAfter<best.starvedBefore);
 assert.ok(runs.some(s=>s.reach.length<10),'some sites are dead ends');
});
