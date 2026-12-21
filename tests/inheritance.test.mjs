import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,inheritWorld,advanceSeason,performTileAction,tileActions,townDistance,roleProgress,stats,landscapeIndices,absSeason,chronicleEntry,REVIEW_SEASON} from '../dist/island-model.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const year=w=>{for(let s=0;s<REVIEW_SEASON;s++)advanceSeason(w)};
const buildBesideTown=(w,n)=>{for(let k=0;k<n;k++){const site=w.tiles.flatMap((t,i)=>{const a=tileActions(w,i).find(a=>a.id==='build'&&a.effort<=w.effort);return a&&t.elevation<2?[i]:[]}).sort((a,b)=>townDistance(w,a)-townDistance(w,b))[0];if(site!=null)performTileAction(w,'build',site)}};

test('a new run inherits the land, the fill and the families exactly as they were left',()=>{
 const first=createPlaceWorld(preserve,'reed-001','developer');
 buildBesideTown(first,3);year(first);
 const next=inheritWorld(first,preserve,'heron','planner');
 assert.equal(next.generation,2);assert.equal(next.season,0);assert.equal(next.epoch,first.season);
 assert.equal(absSeason(next),absSeason(first));
 assert.equal(stats(next).marsh,stats(first).marsh);
 first.tiles.forEach((t,i)=>{
  const u=next.tiles[i];
  assert.equal(u.type,t.type);assert.equal(u.elevation,t.elevation);assert.equal(!!u.fill,!!t.fill);assert.equal(!!u.damaged,!!t.damaged);
  if(t.family&&['home','selling'].includes(t.family.status))assert.deepEqual(u.family.history,t.family.history);
 });
 // A fresh budget and a fresh baseline: indices start at 100 and the charter at 0.
 assert.equal(next.funds,24);
 const idx=landscapeIndices(next);
 // Unrepaired damage is part of the inheritance: it weighs on the new run's resiliency from the start.
 assert.ok(next.tiles.some(t=>t.damaged));assert.ok(idx.resiliency<100);
 assert.equal(roleProgress(next),0);
});

test('homes the last run built become established, with newcomer families; earlier families keep their story',()=>{
 const first=createPlaceWorld(preserve,'reed-001','developer');
 buildBesideTown(first,3);year(first);
 const built=first.tiles.flatMap((t,i)=>t.type==='developed'&&!t.dataCenter&&!t.originalHome?[i]:[]);
 assert.ok(built.length>=3);
 const next=inheritWorld(first,preserve,'heron','developer');
 for(const i of built){const t=next.tiles[i];assert.ok(t.originalHome);assert.ok(!t.backgroundHome);assert.equal(t.family.arrived,1);assert.equal(t.family.status,'home')}
 const resold=first.tiles.flatMap((t,i)=>t.family&&['sold-outside','sold-developer'].includes(t.family.status)?[i]:[]);
 for(const i of resold){const t=next.tiles[i];assert.equal(t.formerFamilies.at(-1).name,first.tiles[i].family.name);assert.notEqual(t.family.name,first.tiles[i].family.name)}
 const names=next.tiles.filter(t=>t.family?.status==='home').map(t=>t.family.name);
 assert.equal(new Set(names).size,names.length,'no two households at home share a name');
 // The Developer starts again from zero: last run's homes no longer count as new.
 assert.equal(roleProgress(next),0);
});

test('a family still selling at the handover gets one season with the new run, then sells',()=>{
 const first=createPlaceWorld(preserve,'reed-001','planner');year(first);
 const selling=first.tiles.flatMap((t,i)=>t.family?.status==='selling'?[i]:[]);
 assert.ok(selling.length>0);
 const next=inheritWorld(first,preserve,'heron','planner');
 for(const i of selling){assert.equal(next.tiles[i].family.status,'selling');assert.ok(tileActions(next,i).some(a=>a.id==='buyout'))}
 advanceSeason(next);
 for(const i of selling)assert.equal(next.tiles[i].family.status,'sold-outside');
});

test('restoration counts for the run that did it; the chronicle remembers each run',()=>{
 const first=createPlaceWorld(preserve,'reed-001','ecologist');
 const site=first.tiles.findIndex((t,i)=>tileActions(first,i).some(a=>a.id==='restore'&&t.type!=='water'));
 assert.ok(performTileAction(first,'restore',site).ok);year(first);
 const entry=chronicleEntry(first);
 assert.equal(entry.generation,1);assert.equal(entry.role,'Ecologist');
 const second=inheritWorld(first,preserve,'heron','ecologist');
 assert.ok(second.tiles.every(t=>!t.restoredByPlayer));
 assert.equal(roleProgress(second),0);
 year(second);
 const third=inheritWorld(second,preserve,'bayou','planner');
 assert.deepEqual(third.chronicle.map(c=>c.generation),[1,2]);
 assert.equal(third.chronicle[0].toSeason,REVIEW_SEASON);assert.equal(third.chronicle[1].fromSeason,REVIEW_SEASON);
 assert.equal(Math.floor(absSeason(third)/4)+1,3);
 assert.ok(third.log[0].text.includes('term 2'));
});

test('a run on a different map cannot be inherited',()=>{
 assert.throws(()=>inheritWorld({scenario:false,placeId:'elsewhere'},preserve,'x','planner'));
});
