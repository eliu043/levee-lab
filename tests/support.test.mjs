import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,advanceSeason,floodOutlook,WINTER_LEVEL,performTileAction,tileActions,inheritWorld,ensureSupport,preserveSchedule} from '../dist/island-model.mjs';
import {GROUP_START,REMOVED_AT,supportTotal,supportSentence,groupSentence} from '../dist/support.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role,seed='reed-004')=>createPlaceWorld(preserve,seed,role);
const year=w=>{for(let s=0;s<4;s++)advanceSeason(w)};
const toWinter=w=>{for(let s=0;s<3;s++)advanceSeason(w)};
const all=(w,id)=>{let n=0;for(let i=0;i<w.tiles.length;i++)if(tileActions(w,i).some(a=>a.id===id)&&performTileAction(w,id,i).ok)n++;return n};

test('doing nothing keeps the seat for every role, but only just',()=>{
 for(const seed of ['reed-004','heron','egret-7'])for(const role of ['ecologist','planner','developer']){
  const w=world(role,seed);year(w);const sup=ensureSupport(w),total=supportTotal(w);
  assert.equal(sup.removed,null,`${seed} ${role}`);
  assert.ok(total>REMOVED_AT&&total<=REMOVED_AT+6,`${seed} ${role} ends at ${total}`);
  assert.equal(sup.history.length,4,'one entry per season of the year, review included');
 }
});

test('each group moves for its own reading, and the card says why in a full sentence',()=>{
 const w=world('planner');advanceSeason(w);advanceSeason(w);
 assert.equal(ensureSupport(w).groups.families,GROUP_START,'no family touched in spring or summer');
 assert.ok(ensureSupport(w).groups.fishers<GROUP_START,'the marsh drowned, and the fishing families noticed');
 advanceSeason(w);const winter=ensureSupport(w).history.at(-1).groups;
 assert.ok(winter.families.to<winter.families.from);
 assert.ok(winter.families.reasons.some(r=>r.d<0&&/families flooded/.test(r.why)));
 assert.ok(winter.taxbase.reasons.some(r=>r.d<0&&/property value fell/.test(r.why)));
 assert.match(supportSentence(w),/^Your support in the parish stands at \d+ of 30\. The .+ lost confidence this season, because .+\.$/);
 assert.match(groupSentence(w,'families'),/^The families outside the line .+, at \d+ of 10\. Their support fell by \d this season, because .*families flooded.*\.$/);
});

test('repairs and buyouts win back the families outside the line',()=>{
 const idle=world('planner'),w=world('planner');toWinter(idle);toWinter(w);
 const damaged=w.tiles.flatMap((t,i)=>t.family?.status==='home'&&t.damaged&&tileActions(w,i).some(a=>a.id==='retrofit')?[i]:[]);
 const selling=w.tiles.flatMap((t,i)=>tileActions(w,i).some(a=>a.id==='buyout')?[i]:[]);
 assert.ok(damaged.length&&selling.length);
 w.effort=99;w.funds=99;
 assert.ok(performTileAction(w,'retrofit',damaged[0]).ok);
 assert.ok(performTileAction(w,'buyout',selling[0]).ok);
 advanceSeason(idle);advanceSeason(w);
 const last=ensureSupport(w).history.at(-1).groups.families;
 assert.ok(last.reasons.some(r=>r.d>0&&/repaired or raised/.test(r.why)));
 assert.ok(last.reasons.some(r=>r.d>0&&/buyout/.test(r.why)));
 assert.ok(ensureSupport(w).groups.families>ensureSupport(idle).groups.families);
});

test('an Ecologist who restores and clears holds the fishing families, though not the families outside the line',()=>{
 for(const seed of ['reed-004','heron']){
  const idle=world('ecologist',seed),w=world('ecologist',seed);
  for(let s=0;s<4;s++){all(w,'clear');all(w,'restore');advanceSeason(idle);advanceSeason(w)}
  const g=ensureSupport(w).groups,gi=ensureSupport(idle).groups;
  assert.ok(g.fishers>=gi.fishers+4,`${seed}: fishers ${g.fishers} against ${gi.fishers} idle`);
  assert.ok(g.families<=gi.families,'the marsh does not keep the ridge dry');
  assert.ok(ensureSupport(w).history.some(h=>h.groups.fishers.reasons.some(r=>r.d>0&&/took hold|cleared/.test(r.why))));
 }
});

test('your own fill that deepens the neighbours’ water costs support; outside approvals do not, and the tax base likes them',()=>{
 const w=world('developer');
 const wet=floodOutlook(w,WINTER_LEVEL).risk.filter(j=>w.tiles[j].originalHome).map(j=>w.tiles[j]);
 const near=t=>Math.min(...wet.map(h=>Math.hypot(h.x-t.x,h.y-t.y)));
 const sites=w.tiles.flatMap((t,i)=>tileActions(w,i).some(a=>a.id==='build')&&t.elevation<2?[i]:[]).sort((a,b)=>near(w.tiles[a])-near(w.tiles[b]));
 const blamed=c=>c.support?.history.some(h=>h.groups.families.reasons.some(r=>r.d<0&&/^your fill made/.test(r.why)));
 const site=sites.find(i=>{const c=structuredClone(w);performTileAction(c,'build',i);toWinter(c);return blamed(c)});
 assert.ok(site!=null,'some fill of yours deepens a flooded street');
 performTileAction(w,'build',site);toWinter(w);assert.ok(blamed(w));
 // A year that builds the data center before the high water, so its fill is in the water's way.
 const e=world('ecologist','egret-3');assert.ok(preserveSchedule(e).indexOf('data-center')<preserveSchedule(e).indexOf('tide'));toWinter(e);
 const h=ensureSupport(e).history;
 assert.ok(h.at(-1).groups.families.reasons.some(r=>r.d===0&&/approved outside your authority/.test(r.why)));
 assert.ok(!h.at(-1).groups.families.reasons.some(r=>/^your fill made/.test(r.why)));
 assert.ok(h[preserveSchedule(e).indexOf('data-center')].groups.taxbase.reasons.some(r=>r.d>0&&/property value rose/.test(r.why)),'the data center raised property value the season it was built');
});

test('support at the floor removes you, and nothing moves it after that',()=>{
 const w=world('developer');Object.assign(ensureSupport(w).groups,{families:2,fishers:2,taxbase:3});toWinter(w);
 const sup=ensureSupport(w);
 assert.ok(supportTotal(w)<=REMOVED_AT);assert.ok(sup.removed);
 const n=sup.history.length;advanceSeason(w);assert.equal(sup.history.length,n);
});

test('the next appointee inherits some of the lost support, never a removal; old saves carry trust over',()=>{
 const w=world('developer');Object.assign(ensureSupport(w).groups,{families:1,fishers:9,taxbase:4});
 const next=inheritWorld(w,preserve,'heron','planner');
 assert.deepEqual(next.support.groups,{families:2,fishers:GROUP_START,taxbase:4});assert.equal(next.support.removed,null);
 const old=world('planner');delete old.support;old.trust={value:3,history:[],removed:null};
 assert.equal(ensureSupport(old).groups.families,3);assert.equal(old.trust,undefined);
});
