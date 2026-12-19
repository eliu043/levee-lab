import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,tileActions,performTileAction,previewChange,floodOutlook,displacement,households,townDistance,WINTER_LEVEL,HIGH_GROUND,LAND_PRICE,ROAD_EFFORT,TOWN_REACH,HOUSEHOLDS,NEW_HOME_HOUSEHOLDS,DEEPER_NOTICE,refreshWater} from '../dist/island-model.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role,seed='reed-001')=>createPlaceWorld(preserve,seed,role);
const buildSites=w=>w.tiles.flatMap((t,i)=>{const a=tileActions(w,i).find(a=>a.id==='build');return a?[{i,a,high:t.elevation>=HIGH_GROUND}]:[]});
const wetEstablished=w=>floodOutlook(w,WINTER_LEVEL).risk.filter(i=>w.tiles[i].type==='developed'&&w.tiles[i].originalHome);

test('households follow the block density; new homes hold two and the data center none',()=>{
 const w=world('developer');
 for(const t of w.tiles.filter(t=>t.type==='developed'&&t.originalHome))assert.equal(households(t),HOUSEHOLDS[t.coverCode]);
 assert.equal(households({type:'developed'}),NEW_HOME_HOUSEHOLDS);
 assert.equal(households({type:'developed',dataCenter:true}),0);
 assert.equal(households({type:'forest'}),0);
});

test('high ground is scarce and dear; low ground is cheap but built on fill',()=>{
 const sites=buildSites(world('developer'));
 const high=sites.filter(s=>s.high),low=sites.filter(s=>!s.high);
 assert.ok(high.length>0&&high.length<low.length/5);
 assert.ok(high.every(s=>s.a.cost===LAND_PRICE.high));
 assert.ok(low.every(s=>s.a.cost===LAND_PRICE.low));
 const w=world('developer'),site=buildSites(w).find(s=>!s.high);
 assert.ok(performTileAction(w,'build',site.i).ok);
 assert.equal(w.tiles[site.i].fill,true);
 assert.equal(displacement(w)[site.i],0);
 assert.ok(displacement(w).some(r=>r>0));
});

test('building far from existing streets costs roads; the next home beside it does not',()=>{
 const w=world('developer'),sites=buildSites(w);
 const remote=sites.find(s=>townDistance(w,s.i)>TOWN_REACH),near=sites.find(s=>townDistance(w,s.i)<=TOWN_REACH);
 assert.equal(remote.a.effort,near.a.effort+ROAD_EFFORT);
 assert.ok(performTileAction(w,'build',remote.i).ok);
 const beside=buildSites(w).find(s=>townDistance(w,s.i)<=TOWN_REACH&&Math.abs(s.i%36-remote.i%36)<=1&&Math.abs(Math.floor(s.i/36)-Math.floor(remote.i/36))<=1);
 assert.ok(beside);assert.equal(beside.a.effort,near.a.effort);
});

test('fill beside the low homes outside the levee leaves their winter water deeper, and the preview says by how much',()=>{
 // Those homes flood with or without the fill; what the fill does is add to the water in them.
 const w=world('developer');
 let found=null;
 for(const s of buildSites(w).filter(s=>!s.high)){
  const p=previewChange(w,{kind:'tile',id:'build',tile:s.i});
  if(p.ok&&p.neighbours.deeper.homes>0){found={s,p};break}
 }
 assert.ok(found,'some low build site deepens the water next door');
 const {deeper}=found.p.neighbours;
 assert.ok(deeper.households>=deeper.homes&&deeper.by>=DEEPER_NOTICE);
 assert.equal(found.p.charter.after-found.p.charter.before,1,'the Developer still gets charter credit');
 const heads=x=>{const c=structuredClone(x);refreshWater(c,WINTER_LEVEL);return c.tiles.map(t=>t.floodHead)};
 const before=heads(w),wet=wetEstablished(w);
 assert.ok(performTileAction(w,'build',found.s.i).ok);
 const after=heads(w),rise=wet.map(i=>after[i]-before[i]);
 // Fill can block a path and take a little off a home further along; never as much as a family would notice.
 assert.ok(rise.every(r=>r>-DEEPER_NOTICE),'fill never noticeably lowers the water next door');
 assert.ok(Math.abs(Math.max(...rise)-deeper.by)<1e-9,'the preview names the deepest rise');
 assert.deepEqual(wetEstablished(w),wet,'the same homes are in the water: none newly, none spared');
});
