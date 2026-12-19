import test from 'node:test';
import assert from 'node:assert/strict';
import {generateIsland,WIDTH,refreshWater,floodOutlook,advanceSeason} from '../dist/island-model.mjs';
import {marshCapacity} from '../dist/marsh-resilience.mjs';
function corridor(){
 const w=generateIsland('marsh resilience');for(const t of w.tiles){t.type='meadow';t.kind='land';t.elevation=10;t.nutria=false;t.saltAge=0}
 for(const i of [18,WIDTH+18])Object.assign(w.tiles[i],{type:'water',kind:'river',elevation:0});
 const marsh=[2*WIDTH+18,3*WIDTH+18,4*WIDTH+18],home=5*WIDTH+18;
 for(const i of marsh)Object.assign(w.tiles[i],{type:'marsh',elevation:.1});Object.assign(w.tiles[home],{type:'developed',elevation:1.35,damaged:false});
 w.forecast={type:'rain',name:'Rain',text:'test',level:1.65};return {w,marsh,home};
}
test('marsh can flood while preventing downstream development from flooding',()=>{
 const {w,marsh,home}=corridor();refreshWater(w,1.65);assert.ok(marsh.every(i=>w.tiles[i].flooded));assert.equal(w.tiles[home].flooded,false);
 const baseline=structuredClone(w);refreshWater(baseline,1.65,{marshProtection:false});assert.equal(baseline.tiles[home].flooded,true);
 const forecast=floodOutlook(w);assert.ok(forecast.protectedHomes.includes(home));assert.ok(!forecast.risk.includes(home));
});
test('larger healthy patches have more buffering, but severe events overwhelm it',()=>{
 const {w,marsh,home}=corridor(),small=marshCapacity(w.tiles).drag[marsh[0]];
 for(let y=2;y<=4;y++)for(const x of [17,19])Object.assign(w.tiles[y*WIDTH+x],{type:'marsh',elevation:.1});
 assert.ok(marshCapacity(w.tiles).drag[marsh[0]]>small);refreshWater(w,2.6);assert.equal(w.tiles[home].flooded,true);
});
test('grazing, stress and marsh loss weaken protection without treating salinity alone as damage',()=>{
 for(const change of ['grazing','stress','loss']){const {w,marsh,home}=corridor();for(const i of marsh){if(change==='grazing')w.tiles[i].nutria=true;if(change==='stress')w.tiles[i].saltAge=3}if(change==='loss')w.tiles[marsh[1]].type='mud';refreshWater(w,1.65);assert.equal(w.tiles[home].flooded,true,change)}
 const {w,marsh}=corridor();const before=marshCapacity(w.tiles).drag;for(const i of marsh)w.tiles[i].salt='salty';assert.deepEqual(marshCapacity(w.tiles).drag,before);
});
test('a less-buffered bypass wins over the marsh route',()=>{
 const {w,home}=corridor();for(let y=1;y<=5;y++)Object.assign(w.tiles[y*WIDTH+17],{type:'meadow',elevation:.1});refreshWater(w,1.65);assert.equal(w.tiles[home].flooded,true);
});
test('open water behind a patch bypasses attenuation; levees still block a sole path',()=>{
 const {w,home}=corridor();for(let y=1;y<=5;y++)Object.assign(w.tiles[y*WIDTH+19],{type:'water',kind:'channel',elevation:0});refreshWater(w,1.65);assert.equal(w.tiles[home].flooded,true);
 const c=corridor();c.w.tiles[c.marsh[0]].type='levee';refreshWater(c.w,3);assert.equal(c.w.tiles[c.home].flooded,false);
});
test('forecast comparison is pure and agrees with actual event damage',()=>{
 const {w,home}=corridor(),before=structuredClone(w),outlook=floodOutlook(w);assert.deepEqual(w,before);assert.ok(outlook.protectedTiles.includes(home));advanceSeason(w);assert.equal(w.tiles[home].damaged,false);
 const c=corridor();for(const i of c.marsh)c.w.tiles[i].type='mud';advanceSeason(c.w);assert.equal(c.w.tiles[c.home].damaged,true);
});

test('a different event preview leaves the forecast, clock and landscape untouched',()=>{
 const {w,home}=corridor();w.forecast.level=1.1;w.clock={seasonMs:12000,recoveryMs:3000};const before=structuredClone(w);
 assert.equal(floodOutlook(w).protectedHomes.length,0);assert.ok(floodOutlook(w,1.65).protectedHomes.includes(home));assert.ok(floodOutlook(w,2.6).risk.includes(home));assert.deepEqual(w,before);
});
