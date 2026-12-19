import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,floodOutlook,WINTER_LEVEL,previewChange,tileActions,households} from '../dist/island-model.mjs';
import {READINGS,readings,changedTiles} from '../dist/readings.mjs';

const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role='planner')=>createPlaceWorld(preserve,'reed-001',role);

test('six readings, each a value from 0 to 1 or null per tile',()=>{
 const w=world(),r=readings(w);
 assert.equal(READINGS.length,6);
 for(const {key} of READINGS){
  assert.equal(r.values[key].length,w.tiles.length);
  assert.ok(r.values[key].every(v=>v===null||(v>=0&&v<=1)),key);
  assert.ok(Number.isFinite(r.totals[key]),key);
 }
});

test('homes in winter water match the winter test the game scores',()=>{
 const w=world(),r=readings(w),wet=new Set(floodOutlook(w,WINTER_LEVEL).risk);
 const expected=w.tiles.reduce((n,t,i)=>n+(t.type==='developed'&&!t.dataCenter&&wet.has(i)?households(t):0),0);
 assert.equal(r.totals.homes,expected);
 assert.ok(r.totals.homes>0,'some homes are in the winter water at the start');
 w.tiles.forEach((t,i)=>{if(t.type!=='developed')assert.equal(r.values.homes[i],null)});
});

test('marsh reading only on tiles the water would reach without marsh; future only on today’s marsh',()=>{
 const w=world(),r=readings(w);
 w.tiles.forEach((t,i)=>{
  if(t.type==='water'||t.type==='levee')assert.equal(r.values.marsh[i],null);
  if(t.type!=='marsh')assert.equal(r.values.future[i],null);
 });
 assert.ok(r.totals.future>0&&r.totals.future<r.marsh);
});

test('a previewed change shows up as changed tiles on the readings it moves',()=>{
 const w=world('ecologist'),before=readings(w);
 const i=w.tiles.findIndex((t,k)=>tileActions(w,k).some(a=>a.id==='restore'));
 assert.ok(i>=0,'a tile to restore');
 const p=previewChange(w,{kind:'tile',id:'restore',tile:i}),after=readings(p.proposed);
 assert.ok(changedTiles(before,after,'species').length+changedTiles(before,after,'future').length>0);
 assert.equal(readings(w),before,'cached per world');
});
