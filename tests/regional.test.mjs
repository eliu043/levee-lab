import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRegion,applyProject,stepRegion,previewProject,metrics,hydrology,sourceDistances,END_YEAR} from '../dist/regional-model.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../dist/data/barataria-grid.json',import.meta.url)));
const geography=JSON.parse(fs.readFileSync(new URL('../dist/data/barataria-water.geojson',import.meta.url)));
test('eight scenario sites are anchored to source water geometry, with explicit evidence status',()=>{
 assert.equal(data.sites.length,8);assert.equal(new Set(data.sites.map(s=>s.id)).size,8);
 assert.equal(data.water.length,data.width*data.height);assert.ok(data.bbox[0]<-90&&data.bbox[1]>29);
 for(const site of data.sites){
  const feature=geography.features.find(f=>f.properties.id===site.hydroid&&f.properties.name===site.mappedName);
  assert.ok(feature,site.id);assert.ok(feature.geometry.coordinates.some(r=>r.some(p=>p[0]===site.point[0]&&p[1]===site.point[1])));
  assert.ok(site.cells.length>0);assert.ok(site.cells.every(i=>data.water[i]===1));assert.match(site.status,/unverified/);
 }
});
test('preview is non-mutating and matches the actual six-year project difference',()=>{
 const w=createRegion(data),snapshot=structuredClone(w),preview=previewProject(w,'G');assert.deepEqual(w,snapshot);
 let a=structuredClone(w),b=structuredClone(w);assert.equal(applyProject(a,'G'),true);
 for(let y=0;y<6;y++){a=stepRegion(a);b=stepRegion(b)}
 const ma=metrics(a),mb=metrics(b);for(const key in ma)assert.equal(preview.delta[key],ma[key]-mb[key]);assert.ok(preview.fresher>0);
});
test('gapping a bank changes paths without adding sources or changing terrain',()=>{
 const w=createRegion(data),fresh=[...w.freshSources],salt=[...w.saltSources],types=w.tiles.map(t=>t.type),before=hydrology(w);
 assert.ok(applyProject(w,'H'));const after=hydrology(w);
 assert.deepEqual(w.freshSources,fresh);assert.deepEqual(w.saltSources,salt);assert.deepEqual(w.tiles.map(t=>t.type),types);
 assert.ok(before.fresh.some((n,i)=>Math.abs(n-after.fresh[i])>1e-6));assert.equal(w.budget,7);
});
test('fill creates mud, slows exchange, and establishes marsh after three years',()=>{
 let w=createRegion(data);const site=data.sites.find(s=>s.id==='A'),before=sourceDistances(w,w.freshSources);assert.ok(applyProject(w,'A'));
 assert.ok(site.cells.every(i=>w.tiles[i].type==='mud'));assert.ok(sourceDistances(w,w.freshSources).some((n,i)=>n>before[i]));
 for(let y=1;y<=3;y++){w=stepRegion(w);assert.ok(site.cells.every(i=>w.tiles[i].type===(y<3?'mud':'marsh')))}
});
test('duplicate and unaffordable projects never spend resources or mutate a run',()=>{
 const w=createRegion(data);assert.ok(applyProject(w,'A'));const snapshot=structuredClone(w);assert.equal(applyProject(w,'A'),false);assert.deepEqual(w,snapshot);
 w.budget=0;const zero=structuredClone(w);assert.equal(applyProject(w,'H'),false);assert.deepEqual(w,zero);
});
test('scenario and baseline are deterministic, twenty-year end is enforced',()=>{
 let a=createRegion(data),b=createRegion(data);for(let y=0;y<20;y++){a=stepRegion(a);b=stepRegion(b)}
 assert.deepEqual(metrics(a),metrics(b));assert.equal(a.year,END_YEAR);assert.equal(stepRegion(a),a);assert.equal(previewProject(a,'G'),null);assert.equal(applyProject(a,'G'),false);
});
test('coastal scenario changes assumed salinity; all cells retain valid categories',()=>{
 const a=createRegion(data),b=createRegion(data,{coastalInfluence:1.4});assert.notDeepEqual(a.tiles.map(t=>t.salt),b.tiles.map(t=>t.salt));
 assert.ok(b.tiles.every(t=>['fresh','brackish','salty'].includes(t.salt)));
});
