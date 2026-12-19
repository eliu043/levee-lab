import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPlaceWorld,floodOutlook,WINTER_LEVEL,WIDTH,previewChange,tileActions} from '../dist/island-model.mjs';
import {waterPath,sectionData,surge} from '../dist/water-path.mjs';
import {sectionColumns} from '../dist/section-view.mjs';
const preserve=JSON.parse(readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=()=>createPlaceWorld(preserve,'reed-001','planner');
const adjacent=(a,b)=>Math.abs(a%WIDTH-b%WIDTH)+Math.abs(Math.floor(a/WIDTH)-Math.floor(b/WIDTH))===1;

test('the water path runs from the Gulf to a wet tile, tile by tile, never rising',()=>{
 const w=world(),wet=floodOutlook(w,WINTER_LEVEL).risk,{heads}=surge(w);
 for(const i of wet.slice(0,40)){
  const {path,reached}=waterPath(w,i);
  assert.ok(reached);assert.equal(path.at(-1),i);assert.ok(w.coastalSources.includes(path[0]),'starts at the Gulf');
  for(let k=1;k<path.length;k++){assert.ok(adjacent(path[k-1],path[k]));assert.ok(heads[path[k]]<=heads[path[k-1]]+1e-9)}
 }
});

test('a dry tile behind a levee is held off by that levee',()=>{
 const w=world(),wet=new Set(floodOutlook(w,WINTER_LEVEL).risk);
 const home=w.tiles.findIndex((t,i)=>t.type==='developed'&&!wet.has(i)&&waterPath(w,i).barrier>=0&&w.tiles[waterPath(w,i).barrier].type==='levee');
 assert.ok(home>=0);const d=waterPath(w,home);assert.equal(d.reached,false);assert.equal(d.path.at(-1),home);
});

test('without the marsh the water stands at least as high, and the section shortens long open water',()=>{
 const w=world(),i=11*WIDTH+13,d=sectionData(w,i);
 for(const c of d.columns)if(c.today!=null&&c.noMarsh!=null)assert.ok(c.noMarsh>=c.today-1e-9);
 const cols=sectionColumns(w,d);assert.ok(cols.some(c=>c.gap));assert.ok(cols.length<d.columns.length);
});

test('a previewed change carries its world for the section, and it is never serialised',()=>{
 const w=world(),i=w.tiles.findIndex((_,j)=>tileActions(w,j).some(a=>a.id==='divert'));
 const p=previewChange(w,{kind:'tile',id:'divert',tile:i});
 assert.ok(p.proposed?.tiles);assert.ok(!('proposed' in JSON.parse(JSON.stringify(p))));
 const d=sectionData(w,i,{proposed:p.proposed});assert.ok(d.columns.every(c=>c.after!==undefined));
});
test('a home raised on piers stays dry itself but does not wall off the home behind it; fill does',async()=>{
 const {propagateFlood}=await import('../dist/marsh-resilience.mjs');
 const strip=(raised)=>[{type:'water',elevation:0},{type:'developed',elevation:3,...raised},{type:'developed',elevation:1}];
 const piers=propagateFlood(strip({pierGround:1}),[0],2,{width:3});
 assert.deepEqual(piers.flooded,[false,false,true]);
 const fill=propagateFlood(strip({fill:true}),[0],2,{width:3});
 assert.deepEqual(fill.flooded,[false,false,false]);
});
