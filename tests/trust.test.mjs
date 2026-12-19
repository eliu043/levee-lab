import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,advanceSeason,floodOutlook,WINTER_LEVEL,performTileAction,tileActions,inheritWorld,ensureTrust} from '../dist/island-model.mjs';
import {TRUST_START,trustSentence} from '../dist/trust.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role,seed='reed-001')=>createPlaceWorld(preserve,seed,role);
const year=w=>{for(let s=0;s<4;s++)advanceSeason(w)};
const toWinter=w=>{for(let s=0;s<3;s++)advanceSeason(w)};

test('doing nothing keeps the seat for every role, but only just',()=>{
 for(const seed of ['reed-001','heron','egret-7'])for(const role of ['ecologist','planner','developer']){
  const w=world(role,seed);year(w);const t=ensureTrust(w);
  assert.equal(t.removed,null,`${seed} ${role}`);
  assert.ok(t.value>=1&&t.value<=2,`${seed} ${role} ends at ${t.value}`);
  assert.equal(t.history.length,4,'one entry per season of the year, review included');
 }
});

test('trust moves only for what happened that season, and says why',()=>{
 const w=world('planner');advanceSeason(w);advanceSeason(w);
 assert.equal(ensureTrust(w).value,TRUST_START,'no family touched in spring or summer');
 advanceSeason(w);const winter=ensureTrust(w).history.at(-1);
 assert.ok(winter.to<winter.from);
 assert.ok(winter.reasons.some(r=>r.d<0&&/families flooded/.test(r.why)));
 assert.match(trustSentence(w),/^The families outside the line .+, and their trust stands at \d+ of 10\. It fell by \d this season, because .*families flooded.*\.$/);
});

test('repairing flooded homes and offering buyouts earns trust back',()=>{
 const idle=world('planner'),w=world('planner');toWinter(idle);toWinter(w);
 const damaged=w.tiles.flatMap((t,i)=>t.family?.status==='home'&&t.damaged&&tileActions(w,i).some(a=>a.id==='retrofit')?[i]:[]);
 const selling=w.tiles.flatMap((t,i)=>tileActions(w,i).some(a=>a.id==='buyout')?[i]:[]);
 assert.ok(damaged.length&&selling.length);
 w.effort=99;w.funds=99;
 assert.ok(performTileAction(w,'retrofit',damaged[0]).ok);
 assert.ok(performTileAction(w,'buyout',selling[0]).ok);
 advanceSeason(idle);advanceSeason(w);
 const last=ensureTrust(w).history.at(-1);
 assert.ok(last.reasons.some(r=>r.d>0&&/repaired or raised/.test(r.why)));
 assert.ok(last.reasons.some(r=>r.d>0&&/buyout/.test(r.why)));
 assert.ok(ensureTrust(w).value>ensureTrust(idle).value);
});

test('your own fill that deepens the neighbours’ water costs trust; outside approvals do not',()=>{
 const w=world('developer');
 const wet=floodOutlook(w,WINTER_LEVEL).risk.filter(j=>w.tiles[j].originalHome).map(j=>w.tiles[j]);
 const near=t=>Math.min(...wet.map(h=>Math.hypot(h.x-t.x,h.y-t.y)));
 const sites=w.tiles.flatMap((t,i)=>tileActions(w,i).some(a=>a.id==='build')&&t.elevation<2?[i]:[]).sort((a,b)=>near(w.tiles[a])-near(w.tiles[b]));
 const blamed=c=>c.trust?.history.some(h=>h.reasons.some(r=>r.d<0&&/^fill made/.test(r.why)));
 const site=sites.find(i=>{const c=structuredClone(w);performTileAction(c,'build',i);toWinter(c);return blamed(c)});
 assert.ok(site!=null,'some fill of yours deepens a flooded street');
 performTileAction(w,'build',site);toWinter(w);assert.ok(blamed(w));
 // The Ecologist cannot stop the data center; its pad deepening a street is named but not held against them.
 const e=world('ecologist','egret-7');toWinter(e);
 const winter=ensureTrust(e).history.at(-1).reasons;
 assert.ok(winter.some(r=>r.d===0&&/approved outside your authority/.test(r.why)));
 assert.ok(!winter.some(r=>/^fill made/.test(r.why)));
});

test('trust at zero removes you, and nothing moves it after that',()=>{
 const w=world('developer');ensureTrust(w).value=1;toWinter(w);
 const t=ensureTrust(w);
 assert.equal(t.value,0);assert.ok(t.removed);assert.ok(t.removed.reasons.length);
 const n=t.history.length;advanceSeason(w);assert.equal(t.history.length,n);
 assert.match(trustSentence(w),/have withdrawn their support/);
});

test('the next appointee inherits some of the distrust, never a removal',()=>{
 const w=world('developer');ensureTrust(w).value=1;year(w);
 const next=inheritWorld(w,preserve,'heron','planner');
 assert.equal(next.trust.value,2);assert.equal(next.trust.removed,null);assert.equal(next.trust.inherited,0);
 const fine=world('planner');year(fine);fine.trust.value=9;
 assert.equal(inheritWorld(fine,preserve,'heron','planner').trust.value,TRUST_START);
});
