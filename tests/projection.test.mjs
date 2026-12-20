import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {households,createPlaceWorld,advanceSeason,project,futureProgress,roleProgress,roleProgressNow,performTileAction,tileActions,previewChange,restorationOutlook,stats,landscapeIndices,neighbors,PROJECTION_STEPS,ROLES} from '../dist/island-model.mjs';
import {surge} from '../dist/water-path.mjs';
import {WINTER_LEVEL} from '../dist/island-model.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role,seed='reed-001')=>createPlaceWorld(preserve,seed,role);
const edge=(w,i)=>neighbors(i).some(j=>w.tiles[j].type==='water');

test('the projection leaves the live map alone and shows a starved coast getting worse',()=>{
 const w=world('planner'),before=structuredClone(w),p=project(w);
 assert.deepEqual(w,before);
 assert.equal(p.world.season,w.season+PROJECTION_STEPS);
 assert.ok(p.marsh<stats(w).marsh,'marsh should keep drowning without sediment');
 // Every home outside the federal levee is already in today's winter water; 30 years out the same
 // homes stand in deeper water, and none drop out.
 assert.ok(p.exposed.length>=landscapeIndices(w).exposed,'no home should come out of the water 30 years out');
 const today=surge(w,WINTER_LEVEL).heads,later=surge(p.world,WINTER_LEVEL+p.rise).heads;
 assert.ok(p.exposed.every(i=>later[i]>today[i]),'the water at exposed homes should be deeper 30 years out');
 assert.equal(project(w),p,'the same state should reuse the cached projection');
});

test('every charter is judged on the 30-year map, and each starts at zero',()=>{
 for(const role of Object.keys(ROLES)){const w=world(role);assert.equal(roleProgress(w),futureProgress(w));assert.equal(roleProgress(w),0)}
});

test('a Developer’s homes on low ground count today but not in 30 years',()=>{
 const low=world('developer'),high=world('developer');
 const sites=low.tiles.flatMap((_,i)=>tileActions(low,i).some(a=>a.id==='build')?[i]:[]);
 const south=[...sites].sort((a,b)=>b-a)[0],north=sites[0];
 assert.ok(performTileAction(low,'build',south).ok);assert.ok(performTileAction(high,'build',north).ok);
 assert.equal(roleProgressNow(low),1);assert.equal(roleProgressNow(high),1);
 assert.equal(futureProgress(low),0,'a raised home on the low southern edge floods 30 years out');
 assert.equal(futureProgress(high),1);
});

test('an Ecologist’s marsh at the open-water edge is less likely to last than marsh inland',()=>{
 let edgeLasting=0,inlandLasting=0;
 for(const seed of ['reed-001','heron','bayou']){
  for(const [inland,add] of [[false,n=>edgeLasting+=n],[true,n=>inlandLasting+=n]]){
   const w=world('ecologist',seed);
   for(let k=0;k<6;k++){const i=w.tiles.findIndex((t,i)=>t.type!=='water'&&edge(w,i)!==inland&&tileActions(w,i).some(a=>a.id==='restore'));if(i<0)break;w.effort=99;w.funds=99;assert.ok(performTileAction(w,'restore',i).ok)}
   add(futureProgress(w));
  }
 }
 assert.ok(inlandLasting>edgeLasting,`${inlandLasting} vs ${edgeLasting}`);
});

test('the Planner is measured against doing nothing, and previews show the charter change',()=>{
 const w=world('planner');
 assert.ok(w.futureBaseline.exposed>=landscapeIndices(w).exposed);
 const target=project(w).exposed.find(i=>tileActions(w,i).some(a=>a.id==='retrofit'));
 const preview=previewChange(w,{kind:'tile',id:'retrofit',tile:target});
 const people=households(w.tiles[target]);assert.ok(people>0);
 assert.equal(preview.charter.before,0);assert.equal(preview.charter.after,people);
 assert.ok(performTileAction(w,'retrofit',target).ok);
 assert.equal(roleProgress(w),people);
 advanceSeason(w);
 assert.ok(Number.isFinite(roleProgress(w)));
});

test('the restoration finder and action preview agree on charter credit and sediment loss',()=>{
 const w=world('ecologist');
 advanceSeason(w);
 // A site at the open-water edge that sediment cannot reach, and one that would count, found on the board.
 const eligible=w.tiles.flatMap((t,i)=>tileActions(w,i).some(a=>a.id==='restore')?[i]:[]);
 const water=eligible.find(i=>/sediment does not reach/.test(restorationOutlook(w,i)?.reason??''));
 const land=eligible.find(i=>restorationOutlook(w,i)?.counts===true);
 assert.ok(water!==undefined&&land!==undefined);
 const before=structuredClone(w);
 const waterSite=restorationOutlook(w,water);
 const landSite=restorationOutlook(w,land);
 assert.equal(waterSite.counts,false);
 assert.match(waterSite.reason,/sediment does not reach/);
 assert.equal(landSite.counts,true);
 for(const [index,outcome] of [[water,waterSite],[land,landSite]]){
  const preview=previewChange(w,{kind:'tile',id:'restore',tile:index});
  assert.deepEqual(preview.restoration,outcome);
  assert.equal(preview.charter.after-preview.charter.before,Number(outcome.counts));
 }
 assert.deepEqual(w,before);
 w.effort=0;
 assert.deepEqual(restorationOutlook(w,land),landSite);
});
