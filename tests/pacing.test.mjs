import test from 'node:test';
import assert from 'node:assert/strict';
import {generateIsland,action,advanceSeason,eligibility,stats} from '../dist/island-model.mjs';
import {tickSimulation,ensureClock,restoreAction,SEASON_MS} from '../dist/simulation-clock.mjs';
import {applyGrant,grantProgress,grantAvailable} from '../dist/economy.mjs';
import {leveeConnections} from '../dist/levee-art.mjs';
const find=(w,tool)=>w.tiles.findIndex((_,i)=>!eligibility(w,tool,i));
test('continuous recovery is capped and independent of frame batching',()=>{
 const a=generateIsland('clock'),b=structuredClone(a);a.effort=b.effort=.5;
 tickSimulation(a,25000);for(let i=0;i<100;i++)tickSimulation(b,250);assert.deepEqual(a,b);assert.equal(a.effort,3.5);tickSimulation(a,8000);assert.equal(a.effort,4);
});
test('one minute commits the forecast and local funding without resetting effort',()=>{
 const w=generateIsland('season');w.effort=0;const event=w.forecast.type;tickSimulation(w,59000);w.effort=0;const funds=w.funds,result=tickSimulation(w,1000);assert.equal(w.season,1);assert.equal(w.effort,0);assert.equal(result.seasons[0].event,event);assert.equal(w.funds,funds+3);assert.equal(w.clock.seasonMs,0);
});
test('4x speed advances four seasons with one annual state allocation',()=>{
 const a=generateIsland('annual'),b=structuredClone(a),initial=a.funds;
 tickSimulation(a,SEASON_MS,4);for(let i=0;i<4;i++)tickSimulation(b,SEASON_MS);assert.deepEqual(a,b);assert.equal(a.season,4);assert.equal(a.funds,initial+4*3+12);assert.equal(a.economy.lastFunding.state,12);
});
test('zero elapsed time is a pause, and bad elapsed inputs are rejected',()=>{
 const w=generateIsland();ensureClock(w);const before=structuredClone(w);tickSimulation(w,0);assert.deepEqual(w,before);assert.throws(()=>tickSimulation(w,-1));assert.throws(()=>tickSimulation(w,100,3));
});
test('timber is cheaper in effort, earns cash and immediately removes habitat',()=>{
 const w=generateIsland(),i=find(w,'timber'),s=stats(w);w.effort=.5;assert.ok(action(w,'timber',i).ok);assert.equal(w.effort,0);assert.equal(w.funds,27);assert.equal(stats(w).bird,s.bird-1);assert.equal(stats(w).forest,s.forest-1);const before=structuredClone(w);assert.equal(action(w,'tree',i).ok,false);assert.deepEqual(w,before);
});
test('undo preserves clock progress and recovery while restoring the action',()=>{
 const w=generateIsland(),i=find(w,'timber'),before=structuredClone(w);action(w,'timber',i);const after={effort:w.effort,funds:w.funds};tickSimulation(w,9000);const undone=restoreAction(before,after,w);assert.equal(undone.tiles[i].type,'forest');assert.equal(undone.funds,before.funds);assert.equal(undone.effort,4);assert.deepEqual(undone.clock,w.clock);
});
test('grants track distinct work after application, with a delayed completion payment',()=>{
 const w=generateIsland();assert.ok(applyGrant(w,'forest').ok);assert.equal(w.funds,30);const duplicate=structuredClone(w);assert.equal(applyGrant(w,'forest').ok,false);assert.deepEqual(w,duplicate);
 for(let k=0;k<3;k++)assert.ok(action(w,'tree',find(w,'tree')).ok);assert.equal(grantProgress(w),0);
 for(let k=0;k<4;k++){w.forecast={type:'quiet',name:'Quiet',text:'test',level:0};advanceSeason(w)}
 assert.equal(w.economy.lastFunding.grant,8);assert.equal(w.economy.activeGrant,null);assert.ok(grantAvailable(w));assert.equal(w.funds,24+6-6+12+12+8);
});
test('an undelivered grant keeps its advance but receives no completion award',()=>{
 const w=generateIsland();applyGrant(w,'wetland');for(let k=0;k<4;k++)advanceSeason(w);assert.equal(w.economy.lastFunding.grant,0);assert.equal(w.funds,24+6+12+12);assert.ok(w.economy.lastFunding.review.includes('not earned'));
});
test('levee travel follows cardinal paths, bends and diagonal continuations',()=>{
 const world={tiles:Array.from({length:9},(_,i)=>({x:i%3,y:Math.floor(i/3),type:'meadow'}))};
 for(const i of [1,4,7])world.tiles[i].type='levee';assert.deepEqual(leveeConnections(world,4,3),[[0,1],[0,-1]]);
 world.tiles[7].type='meadow';world.tiles[5].type='levee';assert.deepEqual(leveeConnections(world,4,3),[[1,0],[0,-1]]);
 world.tiles[1].type=world.tiles[5].type='meadow';world.tiles[0].type=world.tiles[8].type='levee';assert.deepEqual(leveeConnections(world,4,3),[[1,1],[-1,-1]]);
});

test('effort capacity and recovery scale with actual map cell count',async()=>{
 const {effortCapacity,effortRecoveryMs}=await import('../dist/effort-budget.mjs');
 assert.equal(effortCapacity({version:2,tiles:Array(1080)}),24);assert.equal(effortRecoveryMs({version:2,tiles:Array(1080)}),5000);
 assert.equal(effortCapacity({version:2,tiles:Array(2160)}),48);assert.equal(effortRecoveryMs({version:2,tiles:Array(2160)}),2500);assert.equal(effortCapacity({version:2,tiles:Array(90)}),8);
});
test('real-place effort replenishes over two game minutes and is capped at capacity',()=>{
 const w=generateIsland('large reserve');w.version=2;w.effortPolicy=2;w.effort=0;
 tickSimulation(w,60000);assert.equal(w.effort,12);tickSimulation(w,60000);assert.equal(w.effort,24);tickSimulation(w,5000);assert.equal(w.effort,24);
});
test('old saved effort migrates once, preserving proportion and clock phase',async()=>{
 const {migrateEffort}=await import('../dist/effort-budget.mjs');
 const w=generateIsland('migration');w.version=2;w.effort=2;w.clock={seasonMs:10000,recoveryMs:4000};const funds=w.funds;
 assert.equal(migrateEffort(w),true);assert.equal(w.effort,12);assert.equal(w.funds,funds);assert.deepEqual(w.clock,{seasonMs:10000,recoveryMs:2500});const before=structuredClone(w);assert.equal(migrateEffort(w),false);assert.deepEqual(w,before);
});
test('undo respects the larger reserve after recovery',()=>{
 const w=generateIsland('reserve undo');w.version=2;w.effortPolicy=2;w.effort=23;const before=structuredClone(w);action(w,'timber',find(w,'timber'));const after={effort:w.effort,funds:w.funds};tickSimulation(w,5000);const restored=restoreAction(before,after,w);assert.equal(restored.effort,24);assert.deepEqual(restored.clock,w.clock);
});
