import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlaceWorld,action,advanceSeason,stats,ROLES,REVIEW_SEASON,DATA_CENTER_FUNDS,DATA_CENTER_TILES,NUTRIA_OUTBREAK_TILES,WIDTH,landscapeIndices,roleProgress,roleProgressNow,dataCenterChoices,decideDataCenter,tileActions,performTileAction,previewChange,pendingHousing,setIndexBaseline,neighbors} from '../dist/island-model.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places.json',import.meta.url)));
test('all selectable boards are real georeferenced places with sourced cover classes',()=>{
 assert.deepEqual(catalog.places.map(p=>p.id),['preserve','cataouatche','lafitte']);
 for(const p of catalog.places){const w=createPlaceWorld(p);assert.equal(w.tiles.length,1080);assert.equal(p.sourceRasterId,83);assert.equal(p.coverYear,2021);
  for(let i=0;i<w.tiles.length;i++){const a=w.tiles[i],b=p.tiles[i];assert.equal(a.type,b.type);assert.equal(a.coverCode,b.coverCode);assert.equal(a.latitude,b.latitude);assert.equal(a.longitude,b.longitude);assert.ok(a.longitude>=p.bbox[0]&&a.longitude<=p.bbox[2]);assert.ok(a.latitude>=p.bbox[1]&&a.latitude<=p.bbox[3]);assert.equal(a.originalHome,b.type==='developed')}
 }
});
test('event seeds and role choices cannot alter real terrain or mapped features',()=>{
 for(const p of catalog.places){
  const a=createPlaceWorld(p,'first','ecologist'),b=createPlaceWorld(p,'different','planner');
  // Nutria and hyacinth are the year's opening event, dealt from the seed, not terrain.
  const terrain=tiles=>tiles.map(({nutria,hyacinth,marshDrag,...tile})=>tile);
  assert.deepEqual(terrain(a.tiles),terrain(b.tiles));assert.notEqual(a.rng,b.rng);assert.deepEqual(a.geography.bbox,p.bbox);
  assert.deepEqual(a.tiles,createPlaceWorld(p,'first','developer').tiles,'the role never changes the dealt year');
 }
});
test('real worlds have source boundary assumptions and remain playable through seasons',()=>{
 for(const p of catalog.places){let w=createPlaceWorld(p);assert.ok(w.freshSources.length);assert.ok(w.coastalSources.length);for(const i of [...w.freshSources,...w.coastalSources])assert.equal(w.tiles[i].type,'water');for(let season=0;season<8;season++)advanceSeason(w);assert.equal(w.season,8);assert.ok(Number.isFinite(stats(w).forest))}
});
test('removing a mapped levee restores the imported underlying terrain, without mutating the source',()=>{
 const p=catalog.places[0],before=structuredClone(p),w=createPlaceWorld(p),i=w.tiles.findIndex(t=>t.type==='levee');assert.ok(i>=0);const underlying=w.tiles[i].underlyingType;assert.ok(action(w,'remove',i).ok);assert.equal(w.tiles[i].type,underlying);assert.equal(w.tiles[i].defenseRemoved,true);assert.deepEqual(p,before);
});

test('Barataria’s wildlife and planning choices affect the live indices before spring review',()=>{
 assert.deepEqual(Object.keys(ROLES),['ecologist','planner','developer']);
 const w=createPlaceWorld(catalog.places[0],'reed-004','ecologist');
 const infested=w.tiles.flatMap((tile,i)=>tile.nutria?[i]:[]);
 assert.equal(infested.length,NUTRIA_OUTBREAK_TILES);
 const beforeClear=landscapeIndices(w);
 const clear=performTileAction(w,'clear',infested[0]);
 assert.ok(clear.ok);
 assert.ok(clear.targets.length>1&&clear.targets.length<=3);
 assert.ok(landscapeIndices(w).biodiversity>beforeClear.biodiversity);
 advanceSeason(w);
 assert.ok(clear.targets.every(i=>w.tiles[i].type==='marsh'));
 assert.ok(infested.filter(i=>!clear.targets.includes(i)).every(i=>w.tiles[i].type==='mud'));
 assert.equal(w.forecast.type,'data-center');
 const original=structuredClone(w),site=w.forecast.site;
 const preview=previewChange(w,{kind:'proposal'});
 assert.ok(preview.ok);
 assert.deepEqual(w,original);
 assert.deepEqual(preview.targets,site);
 assert.ok(preview.tiles.every(tile=>tile.to==='dataCenter'));
 assert.ok(preview.exposedDevelopment.length>0);
 // The footprint floods, and its fill pushes the winter water into homes next to it: those are the
 // neighbours the card counts, and every one of them is established.
 assert.ok(preview.exposedDevelopment.some(i=>site.includes(i)));
 const outside=preview.exposedDevelopment.filter(i=>!site.includes(i));
 assert.ok(outside.every(i=>w.tiles[i].originalHome));
 assert.ok(preview.neighbours.now>=outside.length);
 assert.equal(preview.funds,0);
 assert.equal(preview.effort,0);
 assert.equal(site.length,DATA_CENTER_TILES);
 assert.ok(site.slice(1).every((i,n)=>neighbors(i).some(j=>site.slice(0,n+1).includes(j))));
 assert.deepEqual(dataCenterChoices(w),[]);
 for(const decision of ['standard','raised','decline'])assert.equal(decideDataCenter(w,decision).ok,false);
 assert.deepEqual(w,original);
 advanceSeason(w);
 assert.ok(site.every(i=>w.tiles[i].dataCenter));
 assert.equal(stats(w).newHomes,0);
 assert.match(w.lastEvent,/outside approval/);
});

test('contextual actions enforce roles and each counts toward today’s charter progress',()=>{
 for(const [role,id] of [['ecologist','restore'],['planner','retrofit'],['developer','build']]){
  const w=createPlaceWorld(catalog.places[0],'reed-004',role);
  const wrongAction=role==='developer'?'restore':'build';
  const unchanged=structuredClone(w);
  assert.equal(performTileAction(w,wrongAction,10).ok,false);
  assert.deepEqual(w,unchanged);
  const indices=[];
  const steps=3;
  for(let step=0;step<steps;step++){
   if(role==='developer'&&w.effort<8)advanceSeason(w);
   const i=role==='planner'?w.indexBaseline.exposed[step]:w.tiles.findIndex((tile,index)=>
    tile.type!=='water'&&tileActions(w,index).some(option=>option.id===id));
   assert.ok(performTileAction(w,id,i).ok);
   indices.push(i);
  }
  assert.equal(roleProgressNow(w),steps);
  assert.equal(w.abilityReady,0);
  if(role==='ecologist')assert.ok(indices.every(i=>w.tiles[i].type==='marsh'));
  else assert.ok(indices.every(i=>w.tiles[i].elevation>=2.4));
 }
});

test('sediment establishes marsh through the same restoration action by spring review',()=>{
 const w=createPlaceWorld(catalog.places[0],'reed-004','ecologist');
 const saltyMarsh=w.tiles.findIndex(tile=>tile.type==='marsh'&&tile.salt==='salty');
 const site=w.tiles.findIndex((tile,i)=>tile.type==='water'&&tileActions(w,i).some(option=>option.id==='restore'));
 assert.ok(performTileAction(w,'restore',site).ok);
 assert.equal(w.tiles[site].type,'mud');
 while(w.season<REVIEW_SEASON)advanceSeason(w);
 assert.equal(w.tiles[site].type,'marsh');
 assert.equal(roleProgressNow(w),1);
 assert.equal(w.tiles[saltyMarsh].type,'marsh');
});

test('a levee offers repair and removal, and removal previews newly exposed development',()=>{
 const w=createPlaceWorld(catalog.places[0],'reed-004','planner');
 for(const tile of w.tiles)Object.assign(tile,{type:'meadow',elevation:10});
 const source=0,levee=WIDTH,home=2*WIDTH;
 // The preserve's high water enters from the coast, so the test source is a coastal one.
 w.freshSources=[];w.coastalSources=[source];
 Object.assign(w.tiles[source],{type:'water',elevation:0});
 Object.assign(w.tiles[levee],{type:'levee',underlyingType:'meadow',mappedDefense:true,elevation:0.5,leveeHealth:2});
 Object.assign(w.tiles[home],{type:'developed',elevation:0.5,originalHome:true});
 setIndexBaseline(w);
 assert.deepEqual(tileActions(w,levee).map(({id})=>id),['reinforce','remove','divert']);
 const unchanged=structuredClone(w);
 const preview=previewChange(w,{kind:'tile',id:'remove',tile:levee});
 assert.ok(preview.ok);
 assert.deepEqual(w,unchanged);
 assert.deepEqual(preview.targets,[levee]);
 assert.deepEqual(preview.exposedDevelopment,[home]);
 assert.equal(preview.after.resiliency-preview.before.resiliency,-2);
 assert.ok(performTileAction(w,'remove',levee).ok);
 assert.deepEqual(landscapeIndices(w),preview.after);
 assert.equal(w.tiles[levee].type,'meadow');
 assert.equal(w.tiles[levee].defenseRemoved,true);
});

test('scheduled development competes with an ecologist and protecting a parcel keeps its forest',()=>{
 const w=createPlaceWorld(catalog.places[0],'reed-004','ecologist');
 const [protectedSite,builtSite]=pendingHousing(w);
 const before=structuredClone(w);
 const housing=previewChange(w,{kind:'housing'});
 assert.deepEqual(w,before);
 assert.deepEqual(housing.targets,[protectedSite,builtSite]);
 assert.equal(housing.after.biodiversity-housing.before.biodiversity,-2);
 assert.equal(housing.after.propertyValue-housing.before.propertyValue,4);
 const protection=previewChange(w,{kind:'tile',id:'protect',tile:protectedSite});
 assert.ok(protection.ok);
 assert.equal(protection.funds,-2);
 assert.deepEqual(w,before);
 assert.ok(performTileAction(w,'protect',protectedSite).ok);
 assert.deepEqual(pendingHousing(w),[builtSite]);
 advanceSeason(w);
 assert.equal(w.tiles[protectedSite].type,'forest');
 assert.ok(w.tiles[protectedSite].protectedHabitat);
 assert.equal(w.tiles[builtSite].type,'developed');
 assert.ok(w.tiles[builtSite].backgroundHome);
 assert.equal(stats(w).newHomes,0);
 assert.ok(pendingHousing(w).length);
 assert.deepEqual(pendingHousing(createPlaceWorld(catalog.places[0],'reed-004','developer')),[]);
});

test('planner permit conditions and developer construction have distinct authority, costs and consequences',()=>{
 const planner=createPlaceWorld(catalog.places[0],'reed-004','planner');
 advanceSeason(planner);
 assert.deepEqual(dataCenterChoices(planner).map(({id,effort})=>[id,effort]),[['standard',3],['raised',5],['decline',2]]);
 const standard=previewChange(planner,{kind:'proposal',option:'standard'});
 const raised=previewChange(planner,{kind:'proposal',option:'raised'});
 assert.ok(standard.exposedDevelopment.length>0);
 // Raised pads keep the project itself dry, but their fill still pushes water next door.
 const footprint=planner.forecast.site;
 assert.ok(raised.exposedDevelopment.every(i=>!footprint.includes(i)));
 assert.ok(standard.exposedDevelopment.some(i=>footprint.includes(i)));
 assert.equal(raised.neighbours.now,standard.neighbours.now);
 assert.ok(raised.after.resiliency>standard.after.resiliency);
 assert.equal(raised.after.biodiversity,standard.after.biodiversity);
 assert.equal(raised.funds,0);
 const withheld=structuredClone(planner);
 assert.ok(decideDataCenter(withheld,'decline').ok);
 assert.equal(withheld.effort,22);
 assert.equal(withheld.forecast.decision,'permit withheld');
 advanceSeason(withheld);
 assert.ok(withheld.tiles.every(tile=>!tile.dataCenter));
 assert.ok(decideDataCenter(planner,'raised').ok);
 assert.deepEqual(landscapeIndices(planner),raised.after);
 assert.equal(planner.effort,19);
 assert.equal(decideDataCenter(planner,'standard').ok,false);
 const developer=createPlaceWorld(catalog.places[0],'reed-004','developer');
 advanceSeason(developer);
 assert.deepEqual(dataCenterChoices(developer).map(({id,effort})=>[id,effort]),[['standard',12],['decline',2]]);
 assert.equal(decideDataCenter(developer,'raised').ok,false);
 const site=developer.forecast.site[0];
 assert.deepEqual(tileActions(developer,site),[]);
 assert.ok(decideDataCenter(developer,'standard').ok);
 assert.equal(developer.effort,12);
 assert.equal(developer.funds,27+DATA_CENTER_FUNDS);
});

test('effort grows with the intervention size and an unaffordable action leaves the map intact',()=>{
 const ecologist=createPlaceWorld(catalog.places[0],'reed-004','ecologist');
 const site=ecologist.tiles.findIndex((tile,i)=>tile.nutria&&tileActions(ecologist,i).some(choice=>choice.id==='clear'&&choice.targets.length===3));
 const clearing=tileActions(ecologist,site).find(choice=>choice.id==='clear');
 assert.equal(clearing.effort,6);
 ecologist.effort=5;
 const before=structuredClone(ecologist);
 assert.equal(performTileAction(ecologist,'clear',site).ok,false);
 assert.deepEqual(ecologist,before);
 const planner=createPlaceWorld(catalog.places[0],'reed-004','planner');
 const levee=planner.tiles.findIndex((tile,i)=>tile.type==='levee'&&!catalog.places[0].tiles[i].pumpedCanal&&tileActions(planner,i).some(a=>a.id==='divert'));
 planner.tiles[levee].leveeHealth=1;
 assert.deepEqual(tileActions(planner,levee).map(({id,effort})=>[id,effort]),[['reinforce',3],['remove',6],['divert',10]]);
 const water=ecologist.tiles.findIndex((tile,i)=>tile.type==='water'&&tileActions(ecologist,i).some(choice=>choice.id==='restore'));
 assert.equal(tileActions(ecologist,water).find(choice=>choice.id==='restore').effort,6);
});
test('ground heights come from sampled USGS 3DEP lidar, mapped through two stated anchors',async()=>{
 const M=await import('../dist/island-model.mjs');
 const prov=JSON.parse(fs.readFileSync(new URL('../dist/data/playable-places-provenance.json',import.meta.url)));
 assert.equal(prov.elevation.datum,'NAVD88');assert.match(prov.elevation.source,/3DEP/);
 for(const p of catalog.places){
  assert.ok(p.tiles.every(t=>t.ground&&Number.isFinite(t.ground.median)&&t.ground.min<=t.ground.median&&t.ground.median<=t.ground.max),p.id);
  const w=createPlaceWorld(p);
  w.tiles.forEach((t,i)=>{const g=p.tiles[i].ground;
   if(t.type==='water')return assert.equal(t.elevation,0);
   const m=t.type==='levee'?g.max:t.type==='developed'&&g.built!=null?g.built:g.median;
   assert.ok(Math.abs(t.elevation-Math.min(4.5,Math.max(.05,M.gameHeight(m))))<=.026,`${p.id} tile ${i}`)});
 }
 // The anchors: typical marsh is the game's marsh height; 1.0 m of water is the winter test.
 assert.ok(Math.abs(M.gameHeight(M.GROUND_METRES.marsh)-M.MARSH_HEIGHT)<1e-9);
 assert.ok(Math.abs(M.gameHeight(M.GROUND_METRES.winter)-M.WINTER_LEVEL)<1e-9);
 assert.ok(Math.abs(M.SEA_RISE_PER_STEP*8/M.GAME_PER_METRE-M.GROUND_METRES.rise30)<.01,'30-year rise is 0.27 m');
 // A raised floor clears today's winter test but not the full 30-year water.
 assert.ok(M.RAISED_FLOOR>M.WINTER_LEVEL&&M.RAISED_FLOOR<M.WINTER_LEVEL+8*M.SEA_RISE_PER_STEP);
});
