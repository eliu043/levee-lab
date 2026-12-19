import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,advanceSeason,floodOutlook,WINTER_LEVEL,performTileAction,tileActions,townDistance,roleProgress,project,residentsSafe,HOUSEHOLDS,RAISED_FLOOR,DEEPER_NOTICE} from '../dist/island-model.mjs';
import {familyLabel} from '../dist/families.mjs';
const preserve=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');
const world=(role,seed='reed-001')=>createPlaceWorld(preserve,seed,role);
const families=w=>w.tiles.flatMap((t,i)=>t.family?[i]:[]);
// Spring, summer, autumn: the autumn high water arrives as the season turns to winter.
const toWinter=w=>{for(let s=0;s<3;s++)advanceSeason(w)};
// Distance to the nearest low single-family block (NOAA low-intensity developed) just above the winter water.
const edgeHomes=w=>{const now=new Set(floodOutlook(w,WINTER_LEVEL).risk),higher=floodOutlook(w,WINTER_LEVEL+.2).risk;return higher.filter(j=>!now.has(j)&&w.tiles[j].originalHome&&w.tiles[j].coverCode===4).map(j=>w.tiles[j])};
const nearLowHome=(homes,t)=>Math.min(...homes.map(h=>Math.hypot(h.x-t.x,h.y-t.y)));
const selling=w=>w.tiles.flatMap((t,i)=>t.family?.status==='selling'?[i]:[]);

test('every established home has a named family; new runs name them the same way',()=>{
 const a=world('planner'),b=world('developer','heron');
 const homes=a.tiles.flatMap((t,i)=>t.originalHome?[i]:[]);
 assert.deepEqual(families(a),homes);
 assert.deepEqual(families(a).map(i=>a.tiles[i].family.name),families(b).map(i=>b.tiles[i].family.name));
 for(const i of families(a)){const f=a.tiles[i].family;assert.ok(f.since>=1948&&f.since<2016);assert.equal(f.status,'home');assert.equal(f.floods,0)}
 const dense=a.tiles.find(t=>t.family&&t.coverCode===2);
 if(dense)assert.match(familyLabel(dense),/and 5 other households/);
});

test('families remember the flood, and some cannot wait for repairs',()=>{
 const w=world('planner');toWinter(w);
 const flooded=families(w).filter(i=>w.tiles[i].family.floods>0);
 assert.ok(flooded.length>0);
 for(const i of flooded){const f=w.tiles[i].family;assert.ok(w.tiles[i].damaged);assert.equal(f.history[0].what,'flooded')}
 assert.ok(selling(w).length>0&&selling(w).length<flooded.length,'some list at once, some wait');
 assert.ok(w.familyNews.length>=flooded.length);
});

test('an unsold house goes to an outside buyer, and the Planner gets no credit for the family that left',()=>{
 const w=world('planner');toWinter(w);
 const listed=selling(w),before=roleProgress(w);
 advanceSeason(w);
 for(const i of listed){const t=w.tiles[i];assert.equal(t.family.status,'sold-outside');assert.ok(t.backgroundHome&&!t.originalHome&&!t.damaged&&t.elevation>=RAISED_FLOOR)}
 assert.ok(roleProgress(w)<=before);
});

test('repairs keep a family; waiting families sell if nobody comes',()=>{
 const w=world('planner');toWinter(w);
 const waiting=families(w).filter(i=>w.tiles[i].family.status==='home'&&w.tiles[i].damaged);
 const [keep,...rest]=waiting;
 assert.ok(performTileAction(w,'retrofit',keep).ok);
 const forSale=selling(w)[0];
 assert.ok(performTileAction(w,'retrofit',forSale).ok);
 assert.equal(w.tiles[forSale].family.status,'home');
 advanceSeason(w);
 assert.equal(w.tiles[keep].family.status,'home');
 assert.equal(w.tiles[forSale].family.status,'home');
 for(const i of rest)assert.equal(w.tiles[i].family.status,'selling');
});

test('a buyout moves the family out safely and counts for the Planner; the lot pays no tax',()=>{
 const w=world('planner');toWinter(w);
 const i=selling(w)[0],n=HOUSEHOLDS[w.tiles[i].coverCode],p=project(w),before=residentsSafe(p),wet=p.exposed.includes(i);
 assert.ok(tileActions(w,i).some(a=>a.id==='buyout'));
 assert.ok(performTileAction(w,'buyout',i).ok);
 assert.equal(w.tiles[i].type,'meadow');assert.equal(w.tiles[i].family.status,'bought-out');
 assert.equal(residentsSafe(project(w)),before+(wet?n:0),'counted as safe even though they left');
 const result=advanceSeason(w),lots=w.tiles.filter(t=>['selling','bought-out'].includes(t.family?.status)).length;
 assert.equal(result.funding.lostTax,Math.min(3,Math.floor(lots/2)));
 assert.equal(w.tiles[i].family.status,'bought-out');
});

test('fill that leaves a flooded street deeper names itself, the family sells at once, and the Developer can buy the lot',()=>{
 const w=world('developer');
 // Fill beside the low homes outside the levee, as the cheapest route to the charter: the first
 // affordable low site, nearest the homes in the winter water, whose fill leaves the water deeper in one.
 const wet=floodOutlook(w,WINTER_LEVEL).risk.filter(j=>w.tiles[j].originalHome).map(j=>w.tiles[j]);
 const sites=w.tiles.flatMap((t,i)=>{const a=tileActions(w,i).find(a=>a.id==='build'&&a.effort<=w.effort);return a&&t.elevation<2?[i]:[]}).sort((a,b)=>nearLowHome(wet,w.tiles[a])-nearLowHome(wet,w.tiles[b]));
 const pushes=i=>{const c=structuredClone(w);performTileAction(c,'build',i);toWinter(c);return families(c).some(j=>c.tiles[j].family.history.some(h=>h.cause))};
 const site=sites.find(pushes);assert.ok(site!=null,'a fill somewhere leaves a street deeper in the water');
 performTileAction(w,'build',site);
 toWinter(w);
 const pushed=families(w).filter(i=>w.tiles[i].family.history.some(h=>h.cause));
 assert.ok(pushed.length>0,'some street floods deeper because of the fill');
 for(const i of pushed){const f=w.tiles[i].family,cause=f.history.find(h=>h.cause).cause;assert.equal(f.status,'selling');assert.equal(cause.by,'new homes');assert.ok(cause.deeper>=DEEPER_NOTICE,'the street was in the water anyway: the fill made it deeper')}
 assert.ok(w.familyNews.some(n=>/Fill from new homes at \d+, \d+ left the water \d+ cm deeper/.test(n.text)));
 const before=roleProgress(w),lot=pushed[0];
 assert.ok(tileActions(w,lot).some(a=>a.id==='buylot'));
 assert.ok(performTileAction(w,'buylot',lot).ok);
 assert.equal(w.tiles[lot].family.status,'sold-developer');
 assert.ok(roleProgress(w)>=before);
});
