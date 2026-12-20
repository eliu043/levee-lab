import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,WIDTH,refreshWater,winterFlood} from '../dist/island-model.mjs';
import {naturalLevees,onNaturalLevee} from '../dist/natural-levee.mjs';
const places=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places;
const world=id=>createPlaceWorld(places.find(p=>p.id===id),'reed-001','planner');

test('the Preserve has the Bayou des Familles ridge, running north to south under the town',()=>{
 const w=world('preserve'),r=naturalLevees(w);
 assert.equal(r.name,'Bayou des Familles');
 assert.ok(r.lines.length>=1);
 const ys=r.lines.flat().map(i=>Math.floor(i/WIDTH));
 assert.ok(Math.max(...ys)-Math.min(...ys)>=15,'the crest runs most of the board north to south');
 assert.ok(r.lines.flat().some(i=>w.tiles[i].type==='developed'),'the town stands on the ridge');
});
test('ridges are found in the lidar: never on water or engineered levees, absent where the ground is flat',()=>{
 for(const p of places){const w=world(p.id),r=naturalLevees(w);
  w.tiles.forEach((t,i)=>{if(r.cells[i])assert.ok(t.type!=='water'&&t.type!=='levee')});}
 assert.equal(naturalLevees(world('cataouatche')).count,0);
});
test('a natural levee is only higher ground: it is not a barrier in the model',()=>{
 const w=world('preserve'),i=w.tiles.findIndex((t,j)=>onNaturalLevee(w,j)&&t.type!=='developed');
 assert.ok(i>=0);assert.notEqual(w.tiles[i].type,'levee');
});
