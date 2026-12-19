import {drawPlan} from '../dist/plan-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPlaceWorld} from '../dist/island-model.mjs';
import {createProjection,projectTile,pickIsometric,tileLift,depthOrder,drawIsometric} from '../dist/isometric-view.mjs';
const catalog=JSON.parse(readFileSync(new URL('../dist/data/playable-places.json',import.meta.url)));
const p=createProjection();
test('every actual tile center picks the same tile in the isometric projection',()=>{
 for(const place of catalog.places){const world=createPlaceWorld(place,'projection-check','ecologist');for(let i=0;i<world.tiles.length;i++){const t=world.tiles[i],c=projectTile(p,t.x,t.y,tileLift(t));assert.equal(pickIsometric(p,world.tiles,c.x,c.y),i,`${place.id} tile ${i}`)}}
});
test('empty canvas corners and outside positions never select terrain',()=>{
 const world=createPlaceWorld(catalog.places[0],'pick-check','ecologist');for(const [x,y] of [[0,0],[p.width,0],[0,p.height],[p.width,p.height],[-1,-1],[p.width+10,p.height+10]])assert.equal(pickIsometric(p,world.tiles,x,y),-1);
});
test('depth order is a complete back-to-front ordering',()=>{
 const world=createPlaceWorld(catalog.places[0],'depth','forester'),order=depthOrder(world.tiles);assert.equal(new Set(order).size,world.tiles.length);for(let i=1;i<order.length;i++){const a=world.tiles[order[i-1]],b=world.tiles[order[i]];assert.ok(a.x+a.y<=b.x+b.y)}
});
test('drawing both overlays and selection does not mutate the game, source or event state',()=>{
 const world=createPlaceWorld(catalog.places[0],'render','ecologist'),before=structuredClone(world),source=structuredClone(catalog);
 const noop=()=>{},ctx=new Proxy({},{get:(_,key)=>key==='measureText'?()=>({width:1}):noop,set:()=>true});
 for(const layer of ['land','salt'])drawIsometric(ctx,world,p,{layer,risk:[1,40,90],showRisk:true,selected:20,abilityTiles:[20,21]});
 assert.deepEqual(world,before);assert.deepEqual(catalog,source);
});
test('all twenty sprite frames stay inside their local source atlases',()=>{
 let total=0;
 for(const filename of ['atlas.json','vegetation.json']){
  const atlas=JSON.parse(readFileSync(new URL('../dist/assets/wetland-pixels/'+filename,import.meta.url)));
  total+=Object.keys(atlas.frames).length;
  for(const f of Object.values(atlas.frames)){assert.ok(f.x>=0&&f.y>=0&&f.w>0&&f.h>0);assert.ok(f.x+f.w<=atlas.size[0]&&f.y+f.h<=atlas.size[1])}
 }
 assert.equal(total,20);
});

test('plan and isometric use the same vegetation sprites without mutating the world',()=>{
 const world=createPlaceWorld(catalog.places[0],'shared-art','ecologist'),before=structuredClone(world);
 const base=JSON.parse(readFileSync(new URL('../dist/assets/wetland-pixels/atlas.json',import.meta.url))),plants=JSON.parse(readFileSync(new URL('../dist/assets/wetland-pixels/vegetation.json',import.meta.url))),frames={...base.frames,...plants.frames};
 const counts=[];
 for(const draw of [g=>drawPlan(g,world,1152,960,{atlas:{base:{},vegetation:{}},frames}),g=>drawIsometric(g,world,p,{atlas:{base:{},vegetation:{}},frames})]){
  const drawn=new Map(),noop=()=>{},ctx=new Proxy({},{get:(_,key)=>key==='drawImage'?(_image,x,y,w,h)=>{const frame=Object.entries(frames).find(([,f])=>f.x===x&&f.y===y&&f.w===w&&f.h===h);if(frame)drawn.set(frame[0],(drawn.get(frame[0])??0)+1)}:noop,set:()=>true});
  draw(ctx);counts.push(drawn);
 }
 for(const key of ['cypressBroad','cypressTall','cypressForked','cypressSparse','grassLow','reedsDense','reedsSparse','sedge'])assert.equal(counts[0].get(key),counts[1].get(key),key);
 assert.deepEqual(world,before);
});
