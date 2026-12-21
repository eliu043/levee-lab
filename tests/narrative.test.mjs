import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,advanceSeason,stats,REVIEW_SEASON,marshHelped,tileActions,performTileAction,termOver,inheritWorld} from '../dist/island-model.mjs';
import {prologue,seasonCard,outsideTheLine,storyStart,familyVoice,ecologistReach} from '../dist/narrative.mjs';
import {plural} from '../dist/families.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role,seed='reed-004')=>createPlaceWorld(preserve,seed,role);

test('the prologue states the line with the model’s own numbers',()=>{
 const w=world('planner'),p=prologue(w),out=outsideTheLine(w);
 assert.ok(out.households>0,'some households stand outside the federal levee');
 assert.ok(p.lines.length>=5&&p.lines.length<=8);
 assert.ok(p.lines.some(l=>/no longer stand behind your work/.test(l)));
 assert.ok(p.lines.some(l=>l.includes(`${out.households} households`)));
 assert.ok(p.lines.some(l=>l.includes(`${stats(w).marsh} tiles of marsh`)));
 assert.match(p.lines.join(' '),/resiliency planner/);
 for(const l of p.lines)assert.ok(l.length<220,`one or two full sentences per line: ${l}`);
 // The baseline is recorded once and not moved by later seasons.
 const start={...storyStart(w)};advanceSeason(w);assert.deepEqual(storyStart(w),start);
});

test('each season opens with a card in plain sentences that counts down to the hearing',()=>{
 const w=world('developer');storyStart(w);
 const seen=[];
 const aheads=[];
 for(let s=1;s<REVIEW_SEASON;s++){
  advanceSeason(w);const c=seasonCard(w);seen.push(c.place);aheads.push(c.ahead);
  assert.equal(c.lines.length,6);
  assert.match(c.title,/^(Summer|Autumn|Winter) · Term 1$/);
  const left=REVIEW_SEASON-s;
  assert.match(c.lines.at(-1),left===1?/^The parish will hear your work at the end of this season\.$/:new RegExp(`^The parish will hear your work in ${left} seasons\.$`));
  assert.match(c.lines[3],/^Your support in the parish stands at \d+ of 30\./);
  assert.match(c.lines[4],/^Counted 30 years ahead, your charter stands at \d+ of 10\.$/);
  for(const l of c.lines)assert.doesNotMatch(l,/undefined|NaN/);
 }
 assert.deepEqual(aheads,['Data center proposal, at the developed edge.','Winter high water, on the ridge road.','Spring review, at the parish hall.']);
 // Each card looks back at the event that just ended (this seed deals nutria, the data center, then the water).
 assert.deepEqual(seen,['End of spring · The marsh edge','End of summer · The developed edge','End of autumn · The ridge road, outside the line']);
});

test('after the winter water, a family speaks, and it is one the season actually touched',()=>{
 const w=world('planner');storyStart(w);
 for(let s=0;s<3;s++)advanceSeason(w);
 assert.ok(w.familyNews.length>0,'the winter water reached somebody');
 const v=familyVoice(w),names=w.familyNews.map(n=>`The ${plural(w.tiles[n.i].family.name)}`);
 assert.ok(v,'a family speaks');
 assert.ok(names.some(n=>v.who.startsWith(n)),`${v.who} is one of this season’s families`);
 assert.match(seasonCard(w).lines[2],/famil/);
 // Nothing happened to any family in spring: no voice is invented.
 const quiet=world('planner');advanceSeason(quiet);
 assert.equal(familyVoice(quiet),null);
});

test('the Ecologist is told, from the model, that the marsh they plant reaches no one’s water',()=>{
 const w=world('ecologist');storyStart(w);
 assert.match(prologue(w).lines.join(' '),/measure you by it, and the families outside the line by the water at their own doors/);
 assert.equal(ecologistReach(w),'Nothing in your charter changes how high the water rises at the families’ homes this winter.');
 // Restore every site on the preserve (most lay mud that becomes marsh later): the surge still reaches every home by another path.
 const sites=w.tiles.flatMap((t,i)=>tileActions(w,i).some(a=>a.id==='restore')?[i]:[]);
 w.effort=9999;w.funds=9999;for(const i of sites)performTileAction(w,'restore',i);
 const helped=marshHelped(w);
 assert.ok(helped.planted>=2);assert.deepEqual(helped.homes,[]);
 assert.match(ecologistReach(w),/^The \d+ tiles of marsh you planted do not lower the water at any home this winter/);
 advanceSeason(w);const c=seasonCard(w);
 assert.equal(c.lines.length,7);assert.ok(c.lines.includes(ecologistReach(w)));
 assert.equal(seasonCard(Object.assign(world('planner'),{})).lines.some(l=>/you planted|Nothing in your charter/.test(l)),false);
});

test('in every dealt year, each season card shows the event it reports, and names the next one',async()=>{
 const {preserveSchedule}=await import('../dist/island-model.mjs');
 const {reportLines}=await import('../dist/season-dispatch.mjs');
 const {hasScene}=await import('../dist/event-art.mjs');
 const years=new Set();
 for(let k=0;k<40;k++){
  const w=createPlaceWorld(preserve,`deck-${k}`,'planner');years.add(preserveSchedule(w).join('>'));
  for(let s=0;s<6;s++){
   const next=w.forecast;advanceSeason(w);if(w.season===REVIEW_SEASON)continue;
   const c=seasonCard(w);
   assert.equal(c.art.type,next.type,'the scene is the event that just ended');
   assert.equal(reportLines(w.lastEvent).title,next.name,'the report is about that event');
   assert.ok(c.ahead.startsWith(w.forecast.name),'Ahead names the next event');
   assert.ok(hasScene(c.art.type),`a scene for ${c.art.type}`);
   assert.doesNotMatch(c.place,/undefined/);
  }
 }
 assert.equal(years.size,6);
});

test('a term is four seasons: the review ends it, and the next term starts from the same map',()=>{
 const w=world('ecologist');
 for(let i=0;i<REVIEW_SEASON;i++){assert.equal(termOver(w),false,`season ${w.season} is still in the term`);advanceSeason(w)}
 assert.equal(termOver(w),true,'the spring review ends the term');
 const next=inheritWorld(w,preserve,'reed-005','planner');
 assert.equal(next.generation,2);assert.equal(termOver(next),false,'the next term opens');
 storyStart(next);advanceSeason(next);
 assert.match(seasonCard(next).title,/^Summer · Term 2$/);
});
