import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPlaceWorld} from '../dist/island-model.mjs';
import {ART,CLASSES,classifyArt,tileClass,designedSignature} from '../dist/designed-view.mjs';
const catalog=JSON.parse(readFileSync(new URL('../dist/data/playable-places.json',import.meta.url)));

test('designed style keeps every tile center at its sourced type',()=>{
 for(const place of catalog.places){
  const world=createPlaceWorld(place,'designed-check','ecologist'),{classes,width}=classifyArt(world);
  for(const t of world.tiles){
   const c=classes[(t.y*ART+ART/2)*width+t.x*ART+ART/2];
   assert.equal(CLASSES[c],tileClass(t),`${place.id} ${t.x},${t.y}`);
  }
 }
});

test('an isolated tile is drawn with rounded corners',()=>{
 const tiles=[];for(let y=0;y<3;y++)for(let x=0;x<36;x++)tiles.push({x,y,type:x===1&&y===1?'water':'marsh'});
 const world={tiles},{classes,width}=classifyArt(world),at=(x,y)=>CLASSES[classes[y*width+x]];
 assert.equal(at(ART,ART),'marsh','outer corner pixel joins the surrounding marsh');
 assert.equal(at(ART+ART/2,ART+ART/2),'water');
 assert.equal(at(ART+ART/2,ART),'water','edge midpoints stay true to the tile');
});

test('the redraw cache key follows visible tile state',()=>{
 const world=createPlaceWorld(catalog.places[0],'designed-cache','ecologist'),before=designedSignature(world);
 world.tiles[0].flooded=!world.tiles[0].flooded;
 assert.notEqual(designedSignature(world),before);
});
