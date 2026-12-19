import test from 'node:test';
import assert from 'node:assert/strict';
import {W,bank,createWorld,breach,step,DEFAULTS,metrics} from '../dist/model.mjs';
import {HORIZON,CHECKPOINTS,nextCheckpoint,previewBreach} from '../dist/decisions.mjs';
const site=15*W+bank(15);
test('preview does not mutate a run and predicts the actual six-year difference',()=>{
  const world=createWorld(),original=structuredClone(world),p=previewBreach(world,site);
  assert.deepEqual(world,original);assert.ok(p.fresh.length>0);assert.ok(p.sediment.length>0);assert.equal(p.years,6);
  let opened=structuredClone(world),waiting=structuredClone(world);breach(opened,site);
  for(let y=0;y<6;y++){opened=step(opened);waiting=step(waiting)}
  const a=metrics(opened),b=metrics(waiting);for(const k of Object.keys(a))assert.equal(p.delta[k],a[k]-b[k]);
});
test('preview excludes overlapping footprints and existing openings',()=>{
  const world=createWorld(),first=previewBreach(world,site);breach(world,site);
  assert.equal(previewBreach(world,site),null);
  const second=previewBreach(world,site+W);assert.ok(second.fresh.length<first.fresh.length);assert.ok(second.sediment.length<=first.sediment.length);
});
test('three spent openings prevent further previews',()=>{
  const world=createWorld();for(const y of [8,15,23])breach(world,y*W+bank(y));assert.equal(previewBreach(world,10*W+bank(10)),null);
});
test('forecast is bounded by horizon and review checkpoints advance strictly',()=>{
  const world=createWorld();world.year=18;assert.equal(previewBreach(world,site,DEFAULTS).years,2);
  assert.deepEqual(CHECKPOINTS,[3,6,10,15,20]);assert.equal(nextCheckpoint(0),3);assert.equal(nextCheckpoint(3),6);assert.equal(nextCheckpoint(19),HORIZON);assert.equal(nextCheckpoint(20),HORIZON);world.year=20;assert.equal(previewBreach(world,site),null);
});
