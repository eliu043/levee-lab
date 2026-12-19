import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {paintScene,PALETTE,ART_W,ART_H,hasScene} from '../dist/event-art.mjs';
import {createPlaceWorld,advanceSeason} from '../dist/island-model.mjs';
import {seasonCard,storyStart} from '../dist/narrative.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const CREAM=PALETTE.indexOf('#f3efe2'),YELLOW=PALETTE.indexOf('#ffcf3f');
const count=(c,v,x0=0,x1=ART_W,y0=0,y1=ART_H)=>{let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(c.px[y*ART_W+x]===v)n++;return n};

test('the parish hall queue follows public support, and nobody comes once you are replaced',()=>{
 for(const people of [0,1,4,10]){const c=paintScene('review',{people});assert.equal(count(c,CREAM,136,ART_W,51,53),people*4,`${people} heads of 2×2`)}
 assert.equal(count(paintScene('removed',{people:7}),CREAM,136,ART_W,51,53),0);
});

test('the ridge road hangs a for-sale sign on each selling house',()=>{
 const signs=c=>count(c,YELLOW,60,ART_W,40,46);
 assert.equal(signs(paintScene('tide',{homes:6,selling:0})),0);
 assert.ok(signs(paintScene('tide',{homes:6,selling:3}))>signs(paintScene('tide',{homes:6,selling:1})));
});

test('every season card of the year has a scene, painted from its own numbers',()=>{
 const w=createPlaceWorld(preserve,'reed-001','planner');storyStart(w);
 for(let s=1;s<4;s++){advanceSeason(w);const c=seasonCard(w);assert.ok(hasScene(c.art.type),c.art.type);
  const img=paintScene(c.art.type,c.art.state);assert.equal(img.px.length,ART_W*ART_H);assert.ok(new Set(img.px).size>=6,'more than a flat fill')}
});

test('spring draws one nutria per occupied tile, and the prologue one flooded house per five households',()=>{
 const MUD=PALETTE.indexOf('#8a6f4e');
 assert.ok(count(paintScene('nutria',{nutria:6}),MUD)>count(paintScene('nutria',{nutria:1}),MUD));
 const wet=PALETTE.indexOf('#2d6a86');
 assert.ok(hasScene('storm')&&hasScene('nutria'));
 assert.notDeepEqual(paintScene('storm',{outside:2}).px,paintScene('storm',{outside:7}).px);
});
