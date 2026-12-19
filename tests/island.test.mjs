import test from 'node:test';
import assert from 'node:assert/strict';
import {WIDTH,HEIGHT,ROLES,generateIsland,action,advanceSeason,eligibility,stats,roleProgress,floodRisk,refreshWater,waterFields,neighbors,RAISED_FLOOR} from '../dist/island-model.mjs';
function find(w,tool){return w.tiles.findIndex((t,i)=>!eligibility(w,tool,i))}
function quiet(w){w.forecast={type:'quiet',name:'Quiet',text:'Test',level:0}}
test('each map layout is reproducible; roles share the same underlying map',()=>{
 for(const layout of ['west','double','east']){
  const a=generateIsland('reed-001',layout,'ecologist'),b=generateIsland('reed-001',layout,'engineer');
  assert.deepEqual(a.tiles,b.tiles);assert.equal(a.tiles.length,WIDTH*HEIGHT);assert.equal(stats(a).homes,6);
  assert.deepEqual(generateIsland('reed-001',layout,'ecologist'),a);
 }
 assert.notDeepEqual(generateIsland('reed-001','west').tiles,generateIsland('reed-001','east').tiles);
});
test('an invalid action changes no effort, funds, terrain or event RNG',()=>{
 const w=generateIsland(),before=structuredClone(w);assert.equal(action(w,'house',0).ok,false);assert.deepEqual(w,before);
 w.effort=0;const i=find(w,'tree'),none=structuredClone(w);assert.equal(action(w,'tree',i).ok,false);assert.deepEqual(w,none);
});
test('tree planting spends exactly one effort and two funds',()=>{
 const w=generateIsland(),i=find(w,'tree');assert.equal(action(w,'tree',i).ok,true);assert.equal(w.tiles[i].type,'forest');assert.equal(w.effort,3);assert.equal(w.funds,22);
});
test('role ability affects at most three eligible neighbors and respects cooldown',()=>{
 const w=generateIsland('reed-001','west','forester'),i=find(w,'tree'),result=action(w,'ability',i);
 assert.equal(result.ok,true);assert.ok(result.targets.length>=1&&result.targets.length<=3);assert.equal(w.effort,3);assert.equal(w.funds,22);assert.equal(w.abilityReady,3);
 const before=structuredClone(w);assert.equal(action(w,'ability',find(w,'tree')).ok,false);assert.deepEqual(w,before);
});
test('a developer raised foundation stays above high-water event level',()=>{
 let w=generateIsland('reed-001','west','developer'),i=find(w,'house');assert.equal(action(w,'ability',i).ok,true);assert.equal(w.tiles[i].elevation,RAISED_FLOOR);
 w.forecast={type:'tide',name:'High water',text:'Test',level:1.85};advanceSeason(w);assert.equal(w.tiles[i].damaged,false);assert.equal(w.tiles[i].flooded,false);
});
test('ecologist progress counts player-restored marsh, not passive regrowth',()=>{
 const w=generateIsland();assert.equal(roleProgress(w),0);const i=find(w,'wetland');action(w,'wetland',i);assert.equal(roleProgress(w),1);
 const j=w.tiles.findIndex(t=>t.type==='meadow');w.tiles[j].type='marsh';assert.equal(roleProgress(w),1);
});
test('fishing is limited to one harvest per tile each season',()=>{
 const w=generateIsland('reed-001','double','fisher'),i=find(w,'harvest');assert.ok(i>=0);assert.ok(action(w,'harvest',i).ok);assert.equal(w.catches,1);
 const before=structuredClone(w);assert.equal(action(w,'harvest',i).ok,false);assert.deepEqual(w,before);
 quiet(w);advanceSeason(w);assert.ok(action(w,'harvest',i).ok);
});
test('hyacinth occurs only on fresh river water; clearing removes its habitat penalty',()=>{
 const w=generateIsland();w.forecast={type:'hyacinth',name:'Drift',text:'Test',level:0};advanceSeason(w);
 const i=w.tiles.findIndex(t=>t.hyacinth);assert.ok(i>=0);assert.equal(w.tiles[i].type,'water');assert.equal(w.tiles[i].salt,'fresh');assert.ok(action(w,'clear',i).ok);assert.equal(w.tiles[i].hyacinth,false);
});
test('levees block flood spread and fail only after their health wears down',()=>{
 const w=generateIsland();const i=w.tiles.findIndex(t=>t.type==='levee');assert.ok(i>=0);const key=w.forecast;
 w.tiles[i].leveeHealth=1;w.forecast={type:'tide',name:'High',text:'Test',level:1.85};advanceSeason(w);assert.notEqual(w.tiles[i].type,'levee');
});
test('digging connects existing water; a channel does not create a new source',()=>{
 const w=generateIsland(),i=find(w,'dig'),sources=waterFields(w).fresh.filter(n=>n===0).length;assert.ok(action(w,'dig',i).ok);assert.equal(w.tiles[i].type,'water');assert.equal(w.tiles[i].kind,'channel');assert.equal(waterFields(w).fresh.filter(n=>n===0).length,sources);
});
test('season advance replenishes effort, retains forecast consequences, and is deterministic',()=>{
 const a=generateIsland('example','double','engineer'),b=structuredClone(a);a.effort=0;b.effort=0;advanceSeason(a);advanceSeason(b);assert.deepEqual(a,b);assert.equal(a.effort,4);assert.equal(a.season,1);assert.ok(a.funds>=27);assert.ok(a.forecast);
});
test('flood-risk preview is pure and highlights homes only when modeled as exposed',()=>{
 const w=generateIsland(),before=structuredClone(w),risk=floodRisk(w);assert.deepEqual(w,before);assert.ok(Array.isArray(risk));
 const copy=structuredClone(w);refreshWater(copy,w.forecast.level);assert.deepEqual(risk,copy.tiles.map((t,i)=>t.flooded?i:-1).filter(i=>i>=0));
});
test('all roles remain playable for twelve seasons',()=>{
 for(const role of Object.keys(ROLES)){
  const w=generateIsland('reed-001','west',role);for(let n=0;n<12;n++)advanceSeason(w);
  assert.equal(w.season,12);assert.ok(Number.isFinite(w.funds));assert.ok(w.tiles.every(t=>Number.isFinite(t.elevation)));
 }
});
test('a levee blocks a freshwater-only flood path until it is removed',()=>{
 const w=generateIsland();for(const t of w.tiles){t.type='meadow';t.kind='land';t.elevation=10}
 for(const i of [18,WIDTH+18]){w.tiles[i].type='water';w.tiles[i].kind='river';w.tiles[i].elevation=0}
 const bank=2*WIDTH+18,home=3*WIDTH+18;w.tiles[bank].type='levee';w.tiles[bank].elevation=.2;w.tiles[home].type='developed';w.tiles[home].elevation=.4;
 refreshWater(w,1.5);assert.equal(w.tiles[home].flooded,false);assert.ok(action(w,'remove',bank).ok);refreshWater(w,1.5);assert.equal(w.tiles[home].flooded,true);
});
test('mud needs three non-salty seasons to establish marsh',()=>{
 const w=generateIsland(),i=5*WIDTH+5;w.tiles[i].type='mud';w.tiles[i].mudAge=0;
 for(let year=1;year<=3;year++){quiet(w);advanceSeason(w);assert.equal(w.tiles[i].type,year<3?'mud':'marsh')}
 const s=generateIsland(),j=s.tiles.findIndex(t=>t.type==='sand'&&t.salt==='salty');assert.ok(j>=0);s.tiles[j].type='mud';
 for(let year=0;year<3;year++){quiet(s);advanceSeason(s)}assert.equal(s.tiles[j].type,'mud');assert.equal(s.tiles[j].mudAge,0);
});
test('flood damage is recoverable through the repair tool',()=>{
 const w=generateIsland(),i=WIDTH+1;w.tiles[i].type='developed';w.tiles[i].kind='land';w.tiles[i].elevation=.4;w.tiles[i].damaged=false;
 w.forecast={type:'rain',name:'Rain',text:'Test',level:1.7};advanceSeason(w);assert.equal(w.tiles[i].damaged,true);const before=w.funds;
 assert.ok(action(w,'house',i).ok);assert.equal(w.tiles[i].damaged,false);assert.equal(w.funds,before-4);
});
test('selective timber funds replanting while reducing forest and bird habitat',()=>{
 const w=generateIsland('reed-001','west','forester'),i=w.tiles.findIndex(t=>t.type==='forest'&&t.treeAge>=3),before=stats(w);
 assert.ok(action(w,'timber',i).ok);assert.equal(w.funds,27);assert.equal(w.effort,3.5);assert.equal(w.tiles[i].type,'meadow');assert.equal(stats(w).forest,before.forest-1);assert.equal(stats(w).bird,before.bird-1);assert.equal(roleProgress(w),-1);
 assert.ok(action(w,'tree',i).ok);assert.equal(w.tiles[i].treeAge,0);const planted=structuredClone(w);assert.equal(action(w,'timber',i).ok,false);assert.deepEqual(w,planted);
 for(let s=0;s<3;s++){quiet(w);advanceSeason(w)}assert.equal(eligibility(w,'timber',i),null);
});
