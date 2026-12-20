import test from 'node:test';
import assert from 'node:assert/strict';
import {ALMANAC,almanac,briefing,premise,reportLines,stewardshipStyle,reviewHeadline,evidence} from '../dist/season-dispatch.mjs';
import {ROLES,REVIEW_SEASON,createPlaceWorld,advanceSeason} from '../dist/island-model.mjs';
import {readFileSync} from 'node:fs';

const catalog=JSON.parse(readFileSync(new URL('../dist/data/playable-places.json',import.meta.url)));
const preserve=catalog.places.find(p=>p.id==='preserve');

test('the calendar ends at the review season and every role has a premise',()=>{
 assert.equal(ALMANAC.at(-1).season,REVIEW_SEASON);
 for(const role of Object.keys(ROLES))assert.notEqual(premise(role),premise('unknown'));
});

test('season reports split the model summary into a title and sentences',()=>{
 const w=createPlaceWorld(preserve,'reed-004','ecologist');
 advanceSeason(w);
 const r=reportLines(w.lastEvent);
 assert.equal(r.title,'Nutria outbreak');
 assert.ok(r.lines.length>=2);
 assert.ok(r.lines.every(line=>line.endsWith('.')));
 assert.match(evidence('nutria-bank'),/game settings/);
});

test('stewardship style reflects recorded actions',()=>{
 assert.equal(stewardshipStyle([]).name,'Light Touch');
 assert.equal(stewardshipStyle([{id:'restore'},{id:'restore'},{id:'clear'}]).name,'Marsh Builder');
 assert.equal(stewardshipStyle([{id:'restore'},{id:'proposal:decline'},{id:'clear'}]).name,'Gatekeeper');
 assert.equal(stewardshipStyle([{id:'build',late:true},{id:'build',late:true},{id:'repair'}]).name,'Deadline Diver');
});

test('review headline distinguishes met, partial and blank charters',()=>{
 const goal='Restore 4 marsh tiles by the spring review.';
 assert.match(reviewHeadline({progress:4,target:4,damaged:0,goal}).headline,/nothing to add/);
 assert.match(reviewHeadline({progress:4,target:4,damaged:2,goal}).sub,/2 developed tiles/);
 assert.match(reviewHeadline({progress:2,target:4,damaged:0,goal}).headline,/2 of 4/);
 assert.match(reviewHeadline({progress:0,target:4,damaged:0,goal}).headline,/blank/);
});

test('each year deals one outbreak, the data center and one high water, never the water first and never the outbreak last',async()=>{
 const {createPlaceWorld,preserveSchedule,PRESERVE_DECK}=await import('../dist/island-model.mjs');
 const fs=await import('node:fs');
 const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
 const seen=new Set();
 for(let k=0;k<60;k++){
  const w=createPlaceWorld(preserve,`deck-${k}`,'planner'),year=preserveSchedule(w);
  seen.add(year.join('>'));
  assert.equal(year.length,3);assert.equal(year.filter(e=>e==='data-center').length,1);assert.equal(year.filter(e=>e==='tide').length,1);
  const outbreak=year.findIndex(e=>PRESERVE_DECK.outbreak.includes(e));
  assert.ok(outbreak>=0&&outbreak<year.indexOf('tide'),year.join('>'));
  assert.notEqual(year[0],'tide');
  // What the player is told matches what comes.
  const told=[];for(let s=0;s<3;s++){told.push(w.forecast.type);advanceSeason(w)}
  assert.deepEqual(told.map(t=>t==='nutria-bank'||t==='hyacinth-bloom'?'outbreak':t),year.map(e=>PRESERVE_DECK.outbreak.includes(e)?'outbreak':e));
  assert.equal(w.forecast.type,'review');
  assert.match(briefing('planner',year),/four seasons/);
  assert.deepEqual(almanac(year).map(s=>s.season),[0,1,2,3,4]);
 }
 assert.equal(seen.size,6,'all six years turn up');
});
