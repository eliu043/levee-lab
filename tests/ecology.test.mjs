import {drawPlan} from '../dist/plan-view.mjs';
import {drawIsometric,createProjection} from '../dist/isometric-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateIsland,habitat,WIDTH} from '../dist/island-model.mjs';
import {ecologyState,FEEDING_THRESHOLD} from '../dist/ecology.mjs';
function fixture(){const w=generateIsland('foodweb');for(const t of w.tiles){t.type='meadow';t.kind='land';t.hyacinth=false;t.nutria=false;t.salt='fresh';t.garden=false}const i=15*WIDTH+18;w.tiles[i].type='marsh';return {w,i}}
function water(w,i){w.tiles[i].type='water';w.tiles[i].kind='channel'}
test('ecology masks exactly reproduce all species habitat counters and are read-only',()=>{
 const w=generateIsland('ecology'),before=structuredClone(w),e=ecologyState(w),counts=habitat(w);
 for(const key of Object.keys(counts))assert.equal(e.masks.filter(m=>m[key]).length,counts[key],key);assert.deepEqual(w,before);
});
test('three reachable nursery tiles enable a feeding area; two do not',()=>{
 const {w,i}=fixture();water(w,i-1);water(w,i+1);let e=ecologyState(w);assert.equal(e.preyCounts[i],2);assert.equal(e.feeding[i],false);
 water(w,i-WIDTH);e=ecologyState(w);assert.equal(e.preyCounts[i],FEEDING_THRESHOLD);assert.equal(e.feeding[i],true);assert.equal(e.feedingCount,1);
});
test('hyacinth and marsh loss switch feeding support off immediately',()=>{
 const {w,i}=fixture();for(const j of [i-1,i+1,i-WIDTH])water(w,j);assert.ok(ecologyState(w).feeding[i]);w.tiles[i-1].hyacinth=true;assert.equal(ecologyState(w).preyCounts[i],2);assert.equal(ecologyState(w).feeding[i],false);w.tiles[i-1].hyacinth=false;w.tiles[i].type='mud';assert.equal(ecologyState(w).feeding[i],false);
});
test('water paths respect barriers and do not count distant nurseries',()=>{
 const {w,i}=fixture();water(w,i+1);water(w,i+2);w.tiles[i+2-WIDTH].type='marsh';water(w,i+3);let e=ecologyState(w);assert.equal(e.preyCounts[i],2);w.tiles[i+1].type='levee';e=ecologyState(w);assert.equal(e.preyCounts[i],0);
});
test('feeding sites do not add animal populations or inflate the general bird counter',()=>{
 const {w,i}=fixture();const birds=habitat(w).bird;for(const j of [i-1,i+1,i-WIDTH])water(w,j);assert.equal(ecologyState(w).feedingCount,1);assert.equal(habitat(w).bird,birds);w.tiles[i].nutria=true;assert.equal(ecologyState(w).feedingCount,0);
});

test('the ecology layer draws in both perspectives without changing habitat or game state',()=>{
 const w=generateIsland('overlay'),e=ecologyState(w),before=structuredClone(w),beforeEcology=structuredClone(e),noop=()=>{};
 const context=new Proxy({canvas:{width:1152,height:960}},{get:(target,key)=>target[key]??noop,set:()=>true});
 for(const species of ['foodweb','shrimp','bird','feeding']){drawPlan(context,w,1152,960,{layer:'ecology',ecology:e,ecologySpecies:species});drawIsometric(context,w,createProjection(),{layer:'ecology',ecology:e,ecologySpecies:species})}
 assert.deepEqual(w,before);assert.deepEqual(e,beforeEcology);
});
