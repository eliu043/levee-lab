import {ecologyState,ECOLOGY_SPECIES,FEEDING_THRESHOLD} from './ecology.mjs';
import {effortCapacity,effortRecoveryMs,migrateEffort} from './effort-budget.mjs';
import {ensureClock,tickSimulation,restoreAction,SEASON_MS} from './simulation-clock.mjs';
import {ensureEconomy,applyGrant,grantAvailable,grantProgress,GRANTS} from './economy.mjs';
// The map is drawn in the field language (field-view.mjs). To return to the pixel-art map, import these four from './designed-view.mjs' instead.
import {drawField as drawDesigned,drawFieldSwatch as drawDesignedSwatch,fieldLegendItems as designedLegendItems,accents as designedAccents} from './field-view.mjs';
import {iconSVG,SPECIES_LABEL,roleIconSVG} from './species-icons.mjs';
import {drawAxon,axonIndex,axonPoint,HOME_RISK,depthColour,usesLandscapeArt} from './axon-view.mjs';
import {landscapeColours} from './axon-landscape.mjs';
import {sectionData} from './water-path.mjs';
import {drawSection,sectionNote} from './section-view.mjs';
import {designedSignature} from './designed-view.mjs';
import {READINGS,readings,changedTiles} from './readings.mjs';
import {drawReading,rampCSS} from './readings-view.mjs';
// Map view: the plan, or the axon (today, or the projected map 30 years on). The water-path section
// follows the selected tile in either view.
let mapView='axon',axonMode='now',rotation=0,railTab='season',sectionCache=null,planReading=null,readingCache=null;
import {levelText,depthText,deeperAt,habitatAt,WIDTH,HEIGHT,SEASONS,TYPES,ROLES,REVIEW_SEASON,WINTER_LEVEL,createPlaceWorld,roleDefinition,stats,roleProgress,fishable,floodOutlook,tileActions,performTileAction,landscapeIndices,decideDataCenter,dataCenterChoices,dataCenterAuthority,proposalOpen,previewChange,restorationOutlook,saltStressLimit,ensureHousingPressure,pendingHousing,sedimentReach,starvedEdge,project,refreshWater,households,householdsIn,inheritWorld,chronicleEntry,absSeason,roleProgressNow,PROJECTION_YEARS,SEA_RISE_PER_STEP,PROJECTION_STEPS,preserveSchedule} from './island-model.mjs';
import {storeMap,readMaps} from './scenario-archive.mjs';
import {familyLabel,blockLabel,STATUS_TEXT,sinceLabel,plural} from './families.mjs';
import {almanac,ONE_RULE,premise,briefing,evidence,reportLines,stewardshipStyle,reviewHeadline} from './season-dispatch.mjs';
import {prologue,seasonCard,storyStart,ecologistReach} from './narrative.mjs';
import {ensureSupport,supportTotal,supportSentence,groupSentence,GROUPS,GROUP_MAX,SUPPORT_MAX,REMOVED_AT} from './support.mjs';
import {drawScene,hasScene} from './event-art.mjs';
import {onNaturalLevee,ridgeText} from './natural-levee.mjs';
const $=s=>document.querySelector(s),canvas=$('#board'),ctx=canvas.getContext('2d');
const STORAGE='levee-lab-real-places-v1';
const nutriaCharterNote=`Clearing protects existing marsh. The charter counts marsh you restore that survives the ${PROJECTION_YEARS}-year projection.`;
const protectionLevels={winter:WINTER_LEVEL,rain:1.65,extreme:2.6};
let protectionScenario='forecast',protectionPreview=null;
let outlook=null,ecology=null,ecologySpecies='foodweb';
let lastDeltas={},habitatDeltas={},running=false,speed=1,lastTick=performance.now(),undoAfter=null;
let zoom=1,fitScale=1,res=1;
// The map is laid out in a fixed 1152×960 drawing space; the canvas holds as many pixels as the
// screen shows (up to a cap), so lines stay crisp when zoomed in.
const MAP_W=1152,MAP_H=960,MAX_MAP_PX=4608;

const catalogRequest=new AbortController();
const catalogDeadline=setTimeout(()=>catalogRequest.abort(),10000);
let placeCatalog;
try{
 const response=await fetch('data/playable-places.json',{cache:'no-store',signal:catalogRequest.signal});
 if(!response.ok)throw Error(`Could not load playable places (HTTP ${response.status}).`);
 placeCatalog=await response.json();
}finally{
 clearTimeout(catalogDeadline);
}
const LAYOUTS=Object.fromEntries(placeCatalog.places.map(place=>[place.id,place]));
const preserve=LAYOUTS.preserve;
const scoreLabels={biodiversity:'Biodiversity',resiliency:'Resiliency',propertyValue:'Property value'};
let world=null,selectedRole='ecologist',setupPreview=null,layer='land',selected=-1,showEligible=false,undoState=null,risk=[],message='Select a tile to see what your role can do there.',error=false;
let archiveEntries=[],archiveSelection=null;
// A finished run a new run can inherit: the latest completed year in the archive, or one picked there.
let inheritable=null,inheritChosen=false;
let pendingChange=null,comparison=null,previewOrigin=null;
let tileMenuOpen=false,lastActionTiles=[];
let restorationSites=null,restorationSearch=null;
const actionPresentation={
 restore:['habitat','+'],clear:['habitat','−'],protect:['habitat','◇'],
 reinforce:['flood','+'],retrofit:['flood','↑'],remove:['remove','−'],
 build:['build','+'],repair:['build','+'],divert:['habitat','⇶'],
 buylot:['build','$'],buyout:['flood','↺']
};
const wildlifeInfo=[['oyster','🦪','Oysters'],['shrimp','🦐','Shrimp'],['alligator','🐊','Alligators'],['bird','🐦','Birds'],['crab','🦀','Crabs'],['raccoon','🦝','Raccoons'],['beetle','🪲','Water beetles'],['dragonfly','🦋','Dragonflies*'],['pollinator','🐝','Pollinators']];
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function islandName(w){return LAYOUTS[w.placeId??w.layout]?.name??'Unknown location'}
function seasonName(w){const a=absSeason(w);return `${SEASONS[a%4]} · Year ${Math.floor(a/4)+1}`}
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(world))}catch{message='Your browser could not save this landscape. Export it before closing the page.';error=true}}
function readSave(){
 try{
  const w=JSON.parse(localStorage.getItem(STORAGE));
  if(!w||w.version!==2||!roleDefinition(w.role)||!LAYOUTS[w.layout]||w.placeId!==w.layout||!w.geography||!Array.isArray(w.tiles)||w.tiles.length!==WIDTH*HEIGHT||!Array.isArray(w.log)||!w.initial||!w.forecast)return null;
  if(!Number.isInteger(w.season)||w.season<0||!Number.isFinite(w.funds)||w.funds<0||!Number.isFinite(w.effort)||!Number.isInteger(w.effort*2)||w.effort<0||w.effort>effortCapacity(w)||!Number.isFinite(w.rng))return null;
  if(!w.tiles.every((t,i)=>TYPES[t.type]&&t.x===i%WIDTH&&t.y===Math.floor(i/WIDTH)&&Number.isFinite(t.elevation)&&['fresh','brackish','salty'].includes(t.salt)))return null;
  w.indexBaseline??=createPlaceWorld(LAYOUTS[w.layout],w.seed,w.role).indexBaseline;
  w.runId??=crypto.randomUUID();
  if(!Object.hasOwn(ROLES,w.role))w.role=w.role==='engineer'?'planner':'ecologist';
  ensureHousingPressure(w);
  return w;
 }catch{return null}
}
function renderMap(map,w){
 drawDesigned(map.getContext('2d'),w,map.width,map.height,{showRisk:false});
}
function snapshotImpact(w){
 const s=stats(w);
 return {...s,...landscapeIndices(w,s),harvests:w.catches,funds:w.funds,effort:w.effort,feeding:ecologyState(w).feedingCount,buffered:floodOutlook(w).loweredHomes.length};
}
function archiveEntry(kind){
 const s=stats(world),indices=landscapeIndices(world,s),role=roleDefinition(world.role);
 return {
  id:kind==='Spring review'?`${world.runId}-review`:crypto.randomUUID(),date:Date.now(),kind,
  name:islandName(world),role:role.name,seed:world.seed,season:seasonName(world),scores:indices,
  charter:`${Math.max(0,roleProgress(world,s,indices))} / ${role.target}`,funds:world.funds,
  marsh:s.marsh,forest:s.forest,homes:s.homes,damaged:s.damaged,world:structuredClone(world)
 };
}
function renderArchiveDetail(){
 const entry=archiveSelection;
 $('#archiveDetail').hidden=!entry;
 $('#inheritMap').hidden=!entry?.world?.scenario||entry.world.placeId!==preserve.id;
 if(!entry)return;
 $('#archiveTitle').textContent=`${entry.name} · ${entry.season}`;
 renderMap($('#archiveMap'),entry.world);
 $('#archiveNumbers').textContent=`Charter ${entry.charter} · ${entry.funds} funds · ${entry.marsh} marsh · ${entry.forest} forest · ${entry.homes} undamaged homes · ${entry.damaged} damaged developed tiles · ${entry.scores.exposed} winter-exposed developed tiles`;
}
function renderArchive(){
 const sort=$('#archiveSort').value;
 const ordered=[...archiveEntries].sort((a,b)=>(sort==='recent'?0:b.scores[sort]-a.scores[sort])||b.date-a.date);
 if(!archiveSelection)archiveSelection=ordered[0]??null;
 $('#archiveList').replaceChildren(...ordered.map(entry=>{
  const button=document.createElement('button');
  button.className='archive-entry';
  button.setAttribute('aria-pressed',String(archiveSelection?.id===entry.id));
  button.innerHTML=`<strong>${escape(entry.role)} · ${escape(entry.kind)}</strong><span>${escape(entry.name)} · ${escape(entry.season)} · ${escape(entry.seed)}</span><small>${Object.entries(scoreLabels).map(([key,label])=>`${label} ${entry.scores[key]}`).join(' · ')}</small>`;
  button.onclick=()=>{archiveSelection=entry;renderArchive();$('#archiveList [aria-pressed="true"]').focus()};
  return button;
 }));
 $('#archiveNote').textContent=ordered.length?'Compare scenarios saved in this browser. Each score uses that map’s starting terrain as its 100-point baseline.':'No saved maps yet. Save a checkpoint during play or finish a spring review.';
 renderArchiveDetail();
}
async function loadArchive(id){
 archiveEntries=await readMaps();
 archiveSelection=archiveEntries.find(entry=>entry.id===id)??null;
 renderArchive();
}
async function showArchive(entry){
 if(!$('#archiveDialog').open)openDialog('#archiveDialog');
 $('#saveMap').disabled=!world;
 $('#archiveStatus').textContent=entry?'Saving the spring review…':'Loading saved maps…';
 try{
  if(entry)await storeMap(entry);
  await loadArchive(entry?.id);
  $('#archiveStatus').textContent=entry?'Spring review saved. Close the archive to keep playing.':'';
 }catch{
  $('#archiveStatus').textContent='The map archive could not be accessed. You can export the current map from the Journal.';
 }
}
function downloadMap(w,filename){
 const url=URL.createObjectURL(new Blob([JSON.stringify(w,null,2)],{type:'application/json'})),link=document.createElement('a');
 link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function deltaText(n){return n>0?'+'+n:String(n).replace('-','−')}
function changeBadge(n,cls='metric-change'){return n?`<em class="${cls}${n<0?' negative':''}">${deltaText(n)}</em>`:''}
function recordImpact(before){
 const after=snapshotImpact(world),labels={...scoreLabels,forest:'Forest',marsh:'Marsh',homes:'Dry developed tiles',damaged:'Damaged tiles',invasives:'Invasives',harvests:'Harvests',funds:'Funds',effort:'Effort',feeding:'Bird feeding areas',buffered:'Homes where marsh lowers the water'};
 lastDeltas={};habitatDeltas={};const changes=[],habitatChanges=[];
 for(const [key,label] of Object.entries(labels)){const delta=after[key]-before[key];lastDeltas[key]=delta;if(delta)changes.push(`${label} ${deltaText(delta)}`)}
 for(const [id,,label]of wildlifeInfo){const delta=after[id]-before[id];habitatDeltas[id]=delta;if(delta)habitatChanges.push(`${label.replace('*','')} habitat ${deltaText(delta)}`)}
 flashToast();$('#impactSummary').textContent='Last change: '+([...changes,...(habitatChanges.length?[`Habitat changed for ${habitatChanges.length} species (choose the Ecology lens to see them)`]:[])].join(' · ')||'No resource or habitat count changed.');$('#impactSummary').title=[...changes,...habitatChanges].join(' · ');
}
function draw(){
 if(!world)return;
 $('#mapActionResult').hidden=Boolean(comparison)||!lastActionTiles.length;
 const proposalTiles=comparison?.targets??(proposalOpen(world)?world.forecast.site:[]);
 // While previewing a change that moves sediment, show where it would reach.
 const sedimentShift=comparison?.sediment&&(comparison.sediment.diversion||comparison.sediment.starvedBefore!==comparison.sediment.starvedAfter);
 const options={layer:sedimentShift?'sediment':layer,risk:layer==='ecology'&&ecologySpecies==='protection'?protectionPreview.risk:risk,
  showRisk:!comparison&&$('#showRisk').checked,selected,proposalTiles,ecology,ecologySpecies,comparison,
  sediment:sedimentShift?{reach:comparison.sediment.reach,starved:[]}:layer==='sediment'?{reach:[...sedimentReach(world)].filter(i=>world.tiles[i].type==='marsh'),starved:starvedEdge(world)}:null,
  housingTiles:comparison?[]:pendingHousing(world),lastActionTiles:comparison?[]:lastActionTiles,
  restorationSites:comparison?null:restorationSites,
  eligibleTiles:showEligible&&!comparison?world.tiles.flatMap((_,i)=>!restorationSites?.has(i)&&tileActions(world,i).length?[i]:[]):[]};
 let axonInfo=null;
 ctx.setTransform(res,0,0,res,0,0);ctx.imageSmoothingEnabled=mapView==='axon';canvas.style.imageRendering=mapView==='axon'?'auto':'pixelated';
 if(mapView==='plan'&&planReading){const rd=readingState();drawReading(ctx,rd.shown,rd.data,planReading,MAP_W,MAP_H,{large:true,selected,changed:rd.changed?.[planReading],eligibleTiles:options.eligibleTiles})}
 else if(mapView==='axon'){const rd=planReading?readingState():null;axonInfo=drawAxon(ctx,world,MAP_W,MAP_H,{...options,scale:res,mode:axonMode,caption:false,rotation,lens:planReading?{key:planReading,values:rd.data.values[planReading],ramp:READINGS.find(r=>r.key===planReading).ramp}:null})}
 else drawDesigned(ctx,world,MAP_W,MAP_H,options);
 renderSection();
 renderRail();renderViewCaption(axonInfo);
 const backdrop=$('#mapBackdrop')?.getContext('2d');
 if(backdrop)backdrop.drawImage(canvas,0,0,backdrop.canvas.width,backdrop.canvas.height);
}
function tilePoint(i){
 if(mapView==='axon')return axonPoint(world,i,MAP_W,MAP_H,rotation);
 const t=world.tiles[i];
 return {x:(t.x+.5)*MAP_W/WIDTH,y:(t.y+.5)*MAP_H/HEIGHT};
}
function positionTileMenu(){
 const popover=$('#tilePopover'),tether=$('#tileTether');
 const open=(tileMenuOpen||comparison)&&selected>=0&&!$('#play').hidden;
 popover.hidden=!open;tether.hidden=!open;
 if(!open)return;

 const stage=$('#mapStage'),map=canvas.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
 const point=tilePoint(selected);
 const x=map.left-bounds.left+point.x*map.width/MAP_W;
 const y=map.top-bounds.top+point.y*map.height/MAP_H;
 const w=stage.clientWidth,h=stage.clientHeight;
 const visible=x>=0&&x<=w&&y>=0&&y<=h;
 popover.style.visibility=tether.style.visibility=visible||comparison?'visible':'hidden';
 if(!visible){
  tether.hidden=true;
  if(comparison){
   popover.style.maxHeight=`${h-16}px`;
   popover.style.left=`${Math.max(8,(w-popover.offsetWidth)/2)}px`;
   popover.style.top=`${Math.max(8,(h-popover.offsetHeight)/2)}px`;
  }
  return;
 }

 const gap=18,padding=8,width=popover.offsetWidth;
 popover.style.maxHeight=`${h-2*padding}px`;
 let left,top;
 if(x+gap+width<=w-padding||x-gap-width>=padding){
  left=x+gap+width<=w-padding?x+gap:x-gap-width;
  top=y-popover.offsetHeight/2;
 }else{
  const below=h-padding-y-gap,above=y-gap-padding;
  const openBelow=below>=popover.offsetHeight||below>=above;
  popover.style.maxHeight=`${Math.max(openBelow?below:above,88)}px`;
  left=x-width/2;
  top=openBelow?y+gap:y-gap-popover.offsetHeight;
 }
 const height=popover.offsetHeight;
 left=Math.max(padding,Math.min(left,w-width-padding));
 top=Math.max(padding,Math.min(top,h-height-padding));
 popover.style.left=`${left}px`;popover.style.top=`${top}px`;

 const dx=Math.max(left,Math.min(x,left+width))-x;
 const dy=Math.max(top,Math.min(y,top+height))-y;
 const distance=Math.hypot(dx,dy);
 tether.hidden=distance<4;
 tether.style.left=`${x}px`;tether.style.top=`${y}px`;
 tether.style.width=`${distance}px`;
 tether.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;
}
function closeTileMenu({focus=false}={}){
 tileMenuOpen=false;
 positionTileMenu();
 if(focus)canvas.focus({preventScroll:true});
}
function focusTileMenu(){
 ($('#tileActions button:not(:disabled)')??$('#tilePopoverTitle')).focus({preventScroll:true});
}
function centerSelectedTile(){
 const viewport=$('#mapViewport');
 const point=tilePoint(selected>=0?selected:15*WIDTH+18);
 const scale=canvas.getBoundingClientRect().width/MAP_W;
 viewport.scrollLeft=canvas.offsetLeft+point.x*scale-viewport.clientWidth/2;
 viewport.scrollTop=canvas.offsetTop+point.y*scale-viewport.clientHeight/2;
}
const ZOOM_MAX=4;
function zoomControls(){$('#zoomLabel').textContent=zoom===1?'Fit':`${Math.round(zoom*10)/10}×`;$('#zoomOut').disabled=zoom===1;$('#zoomIn').disabled=zoom>=ZOOM_MAX}
// Resize the canvas's pixel buffer to what the screen shows. Returns true when it changed.
function fitResolution(){
 const want=Math.min(MAX_MAP_PX/MAP_W,Math.max(1,fitScale*zoom*(window.devicePixelRatio||1)));
 const w=Math.round(MAP_W*want);if(w===canvas.width)return false;
 res=want;canvas.width=w;canvas.height=Math.round(MAP_H*want);return true;
}
function updateView(center=false){
 renderEcology();
 const viewport=$('#mapViewport');document.body.classList.add('designed-map');viewport.classList.toggle('zoomed',zoom>1);
 const maxHeight=Math.max(40,viewport.clientHeight-2),availableWidth=Math.max(40,viewport.clientWidth-2),fit=Math.min(availableWidth/MAP_W,maxHeight/MAP_H);
 fitScale=fit;fitResolution();canvas.style.width=`${Math.floor(MAP_W*fit*zoom)}px`;canvas.style.marginInline=zoom===1?'auto':'0';
 zoomControls();
 $('#viewNote').textContent='North ↑. Each tile is about 309 m. Corners are rounded and textures run across tiles, but each tile center keeps its sourced type. Yellow marks you, red marks threats, teal marks protection.';
 canvas.setAttribute('aria-label',`Interactive real-location landscape. Select a tile to open actions beside it. Use arrow keys to move and Enter to open the menu.`);
 if(world){draw();renderLegend()}
 if(zoom===1){viewport.scrollLeft=0;viewport.scrollTop=0}
 else if(center&&world)centerSelectedTile();
 positionTileMenu();
}
function renderStartFrom(){
 const box=$('#startFrom');box.hidden=!inheritable;if(!inheritable)return;
 const c=chronicleEntry(inheritable.world);
 box.innerHTML=`<p class="eyebrow">START FROM</p><button data-from="fresh" aria-pressed="${!inheritChosen}"><b>The preserve today</b><small>NOAA 2021 land cover, as it was mapped</small></button><button data-from="inherit" aria-pressed="${inheritChosen}"><b>As run ${c.generation} left it</b><small>Year ${Math.floor(c.toSeason/4)+1} · ${escape(c.role)} · charter ${c.progress} / ${c.target} · ${c.marsh} marsh · ${c.sold} families sold</small></button>`;
 box.querySelectorAll('[data-from]').forEach(b=>b.onclick=()=>{inheritChosen=b.dataset.from==='inherit';renderSetup();$(`#startFrom [data-from="${b.dataset.from}"]`).focus()});
}
async function findInheritable(){
 try{
  const done=(await readMaps()).filter(e=>e.world?.scenario&&e.world.placeId===preserve.id&&e.world.season>=REVIEW_SEASON).sort((a,b)=>b.date-a.date);
  if(!inheritable||!done.some(e=>e.id===inheritable.id))inheritable=done[0]??null;
 }catch{inheritable=null}
 if(!$('#setup').hidden)renderSetup();
}
function renderSetup(){
 clearRestorationFinder();
 if(inheritable===null&&!renderSetup.looked){renderSetup.looked=true;void findInheritable()}
 setRunning(false);
 closeTileMenu();
 document.body.classList.remove('playing');document.body.classList.add('title-screen');$('.title-row').hidden=false;
 $('#roles').innerHTML=Object.entries(ROLES).map(([id,r])=>`<button class="role-card" data-role="${id}" aria-pressed="${id===selectedRole}"><span class="role-emoji">${roleIconSVG(id,{size:30})||r.emoji}</span><b>${r.name}</b><p>${r.goal}</p><small>${r.actions}</small></button>`).join('');
 document.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{selectedRole=b.dataset.role;renderSetup();$('#roles [aria-pressed="true"]').focus()});
 // The start screen is the real map, previewed for the chosen role: yellow = where you could act on day one.
 const seed=$('#seed').value.trim()||'reed-001';
 const from=inheritChosen&&inheritable?inheritable:null;
 if(!setupPreview||setupPreview.role!==selectedRole||setupPreview.seed!==seed||setupPreview.fromEntry!==from?.id){
  setupPreview=from?inheritWorld(from.world,preserve,seed,selectedRole):createPlaceWorld(preserve,seed,selectedRole);setupPreview.fromEntry=from?.id;
 }
 renderStartFrom();
 const w=setupPreview,targets=project(w).exposed;
 // The Planner sees the homes the winter test would reach in 30 years if nobody acts; other roles see where they can act.
 const eligibleTiles=selectedRole==='planner'?targets:w.tiles.flatMap((_,i)=>tileActions(w,i).length?[i]:[]);
 const map=$('#preservePreview');
 drawDesigned(map.getContext('2d'),w,map.width,map.height,{eligibleTiles,showRisk:false});
 const backdrop=$('#titleBackdrop').getContext('2d');backdrop.drawImage(map,0,0,backdrop.canvas.width,backdrop.canvas.height);
 $('#setupGoal').textContent=premise(selectedRole);
 $('#setupPremise').textContent=briefing(selectedRole);
 $('#setupHint').textContent={ecologist:'On the map: yellow dots are where you could work today. Marsh beside open water drowns when no sediment reaches it, so choose where you restore with 30 years in mind.',planner:`On the map: the red wash is what the winter high water reaches today. The ${targets.length} yellow dots are the homes it would reach 30 years from now if nobody acts.`,developer:'On the map: yellow dots are where you could build today. A home only counts if the winter water still misses it 30 years from now.'}[selectedRole]??'';
 $('#setupSummary').textContent='';

}
let toastTimer=0;
function flashToast(){const bar=$('.feedback-bar');bar.classList.add('fresh');clearTimeout(toastTimer);toastTimer=setTimeout(()=>bar.classList.remove('fresh'),6000)}
function messageStatus(text,isError=false){if(text!==$('#actionMessage').textContent)flashToast();message=text;error=isError;$('#actionMessage').textContent=text;$('#actionMessage').classList.toggle('error',isError);$('#tileTip').textContent=text;$('#tileTip').classList.toggle('error',isError)}
function renderRestorationFinder(){
 const finder=$('#restorationFinder'),button=$('#findRestoration'),status=$('#restorationStatus');
 finder.hidden=world?.role!=='ecologist'||!world.scenario;
 if(finder.hidden)return;
 button.disabled=Boolean(restorationSearch)||(restorationSites?.size===0);
 button.textContent=restorationSearch?'Checking sites…':restorationSites?.size?'Find next restoration site':'Find restoration site';
 $('#hideRestoration').hidden=!restorationSites;
 $('#restorationKey').hidden=!restorationSites?.size;
 const counts=restorationSites?[...restorationSites.values()].filter(site=>site.counts).length:0;
 const message=restorationSearch?'Checking the 30-year projection…':restorationSites
  ?counts?`${counts} eligible ${counts===1?'site is':'sites are'} projected to count.`
   :restorationSites.size?'Eligible sites found. None are projected to count.':'No eligible restoration sites on this map.'
  :'';
 status.hidden=!message;
 status.textContent=message;
}
function clearRestorationFinder(){
 restorationSites=null;restorationSearch=null;
 renderRestorationFinder();
}
async function findRestorationSite(){
 if(!restorationSites){
  const search={};restorationSearch=search;renderRestorationFinder();
  const sites=new Map(),origin=selected>=0?world.tiles[selected]:{x:WIDTH/2,y:HEIGHT/2};
  const distance=tile=>Math.abs(tile.x-origin.x)+Math.abs(tile.y-origin.y);
  const candidates=world.tiles.filter((_,i)=>tileActions(world,i).some(option=>option.id==='restore')).sort((a,b)=>distance(a)-distance(b));
  for(let i=0;i<candidates.length;i+=4){
   await new Promise(requestAnimationFrame);
   if(search!==restorationSearch||$('#play').hidden)return;
   for(const tile of candidates.slice(i,i+4)){
    const index=tile.y*WIDTH+tile.x;
    const site=restorationOutlook(world,index);
    if(site)sites.set(index,site);
   }
  }
  restorationSites=sites;
  restorationSearch=null;renderRestorationFinder();draw();
  if(!restorationSites.size)return;
  const credited=[...sites.keys()].filter(index=>sites.get(index).counts);
  const affordable=credited.filter(index=>{
   const action=tileActions(world,index).find(option=>option.id==='restore');
   return world.effort>=action.effort&&world.funds>=action.cost;
  });
  const planting=affordable.find(index=>world.tiles[index].type!=='water');
  selectTile(planting??affordable[0]??credited[0]??sites.keys().next().value,{center:true,focus:true});
  return;
 }
 const entries=[...restorationSites];
 const credited=entries.filter(([,site])=>site.counts);
 const options=(credited.length?credited:entries).map(([index])=>index);
 if(!options.length)return;
 selectTile(options[(options.indexOf(selected)+1)%options.length],{center:true,focus:true});
}
function refreshRisk(){clearRestorationFinder();outlook=floodOutlook(world);risk=outlook.risk;ecology=ecologyState(world);refreshProtectionPreview()}
function refreshProtectionPreview(){protectionPreview=protectionScenario==='forecast'?outlook:floodOutlook(world,protectionLevels[protectionScenario]);ecology.protection=protectionPreview}
// What a change newly puts in the winter water, named by kind: homes are a risk; marsh and cypress
// swamp are meant to flood, and wetting them is how sediment and fresh water reach them.
const WET_NAMES={marsh:'marsh',swamp:'cypress swamp',mud:'mudflat',water:'open water'};
function wetHeadline(w,ground,development){
 const all=ground.length+development.length;
 if(development.length)return `${all} newly exposed in winter (${development.length} developed)`;
 const kind=t=>t.type==='forest'&&t.elevation<1.5?'swamp':WET_NAMES[t.type]?t.type:null;
 const kinds=new Set(),dry=ground.filter(i=>{const k=kind(w.tiles[i]);if(k)kinds.add(k);return !k}).length;
 if(dry)return `${all} tiles newly wet in winter · ${dry} of them dry ground or levee, no homes`;
 const names=[...kinds].map(k=>WET_NAMES[k]);
 return `${all} tiles of ${names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0]} newly wet in winter · no homes`;
}
function renderPreview(){
 const panel=$('#actionPreview');
 panel.hidden=!comparison;
 $('#tileActions').hidden=Boolean(comparison);
 $('#tileNotes').hidden=Boolean(comparison);
 $('#tilePopover').setAttribute('aria-labelledby',comparison?'previewTitle':'tilePopoverTitle');
 $('#previewKey').hidden=!comparison;
 if(!comparison){positionTileMenu();return}
 const {before,after,tiles,exposedDevelopment,exposedGround,protectedGround,funds,effort}=comparison;
 $('#previewTitle').textContent=pendingChange.title;
 const project=pendingChange.kind==='proposal';
 const options=project?dataCenterChoices(world):[];
 const chosen=options.find(option=>option.id===pendingChange.option);
 $('#previewAuthority').hidden=!project;
 $('#previewAuthority').textContent=project?dataCenterAuthority(world):'';
 const alternatives=$('#projectOptions');
 alternatives.hidden=options.length<2;
 alternatives.innerHTML=options.map(({id,label})=>`<button aria-pressed="${id===pendingChange.option}" data-project-option="${id}">${label}</button>`).join('');
 alternatives.querySelectorAll('button').forEach(button=>button.onclick=()=>changeProjectPreview(button.dataset.projectOption));
 const commit=$('#commitPreview');
 commit.hidden=pendingChange.kind==='housing'||(project&&!chosen);
 commit.disabled=Boolean(chosen&&world.effort<chosen.effort);
 commit.textContent=project?(chosen?.commit??'')+(commit.disabled?' · More effort needed':''):pendingChange.title;
 commit.dataset.actionTone=project?(chosen?.id==='decline'?'remove':world.role==='planner'?'flood':'build'):actionPresentation[pendingChange.id]?.[0]??'flood';
 const conversions=new Map();
 for(const {from,to} of tiles){
  if(from===to)continue;
  const label=`${TYPES[from]} → ${to==='dataCenter'?'Data center':TYPES[to]}`;
  conversions.set(label,(conversions.get(label)??0)+1);
 }
 $('#previewTiles').textContent=[...conversions].map(([label,n])=>`${n} ${label}`).join(' · ')||(!tiles.length?'The site stays undeveloped.':`${tiles.length} affected tile${tiles.length===1?'':'s'}`);
 $('#previewScores').innerHTML=Object.entries(scoreLabels).map(([key,label])=>{
  const delta=after[key]-before[key];
  return `<div><dt>${label}</dt><dd>${before[key]} → <b>${after[key]}</b> <span class="${delta<0?'loss':delta>0?'gain':''}">(${deltaText(delta)})</span></dd></div>`;
 }).join('');
 $('#previewResources').textContent=pendingChange.id==='protect'?`${deltaText(funds)} funds · ${deltaText(effort)} effort · Scheduled construction blocked`:[funds?`${deltaText(funds)} funds`:'',effort?`${deltaText(effort)} effort`:''].filter(Boolean).join(' · ');
 const clearsNutria=pendingChange.id==='clear'&&world.tiles[pendingChange.tile]?.nutria;
 $('#previewNutriaCharter').hidden=!clearsNutria;
 $('#previewNutriaCharter').textContent=clearsNutria?nutriaCharterNote:'';
 const exposed=exposedDevelopment.length+exposedGround.length;
 const exposure=exposed?`${exposed} newly exposed (${exposedDevelopment.length} developed)`:'No newly exposed tiles';
 $('#previewFlood').textContent=exposure+(protectedGround.length?` · ${protectedGround.length} no longer exposed`:'');
 $('#previewDryKey').hidden=!protectedGround.length;
 const charter=comparison.charter,charterShift=charter?charter.after-charter.before:0;
 $('#previewCharter').textContent=charter?`${Math.max(0,charter.before)} → ${Math.max(0,charter.after)} of ${roleDefinition(world.role).target}${charterShift?` (${deltaText(charterShift)})`:' · no change 30 years out'}`:'';
 $('#previewCharter').className=charterShift>0?'gain':charterShift<0?'loss':'';
 const next=comparison.neighbours;
 const deeper=next?.deeper?.homes?next.deeper:null;
 $('#previewNeighboursRow').hidden=!next?.now&&!deeper;
 const pushedIn=next?.now?`Puts ${next.now} established household${next.now===1?'':'s'} in the winter water${next.future?`, ${next.future} still there in 30 years`:', and they would flood within 30 years anyway: you bring it forward'}.`:'';
 const deepens=deeper?`${pushedIn?' ':''}Leaves the winter water up to ${depthText(deeper.by)} deeper in ${deeper.households} established household${deeper.households===1?'':'s'} already standing in it.`:'';
 $('#previewNeighbours').textContent=next?.now||deeper?`${pushedIn}${deepens} Your charter does not count them.`:'';
 const sed=comparison.sediment,shift=sed?sed.starvedBefore-sed.starvedAfter:0;
 // The sediment block is shown in the card, not in the details: a diversion is decided on where its sediment goes.
 $('#previewSedimentRow').hidden=true;
 const lostShift=sed?sed.lostBefore-sed.lostAfter:0,showSediment=Boolean(sed&&(sed.diversion||shift||lostShift));
 $('#previewSedimentBlock').hidden=!showSediment;
 if(showSediment){
  const n=sed.reach.length,row=(label,a,b)=>`<div><dt>${label}</dt><dd>${a} → <b>${b}</b> <span class="${b<a?'gain':b>a?'loss':''}">(${deltaText(b-a)})</span></dd></div>`;
  const lead=sed.diversion?(n?`Sediment reaches <b>${n}</b> marsh tile${n===1?'':'s'}${n<10?' · a dead end: levees and open water stop it':''}`:'Sediment reaches no marsh from here'):
   shift<0?`Cuts sediment off ${-shift} marsh-edge tile${shift===-1?'':'s'}`:`Sediment reaches <b>${n}</b> marsh tile${n===1?'':'s'}`;
  $('#previewSedimentBlock').innerHTML=`<p><i class="silt-key" aria-hidden="true"></i><span>${lead}</span></p><dl>${row('Starved marsh edge',sed.starvedBefore,sed.starvedAfter)}${row(`Marsh lost in ${PROJECTION_YEARS} yrs`,sed.lostBefore,sed.lostAfter)}</dl>${sed.diversion?'<small>−1 local funding each season (downstream fisheries)</small>':''}`;
 }
 const mainEffect=next?.now?`${next.now} established household${next.now===1?'':'s'} newly exposed`:
  deeper?`Water up to ${depthText(deeper.by)} deeper next door`:
  exposed?wetHeadline(world,exposedGround,exposedDevelopment):
  protectedGround.length?`${protectedGround.length} tiles stay dry in winter`:
  charterShift&&!comparison.restoration?`Charter in ${PROJECTION_YEARS} years: ${deltaText(charterShift)}`:'';
 $('#previewHeadline').hidden=!mainEffect;
 $('#previewHeadline').textContent=mainEffect;
 const restoration=comparison.restoration;
 $('#previewRestoration').hidden=!restoration;
 const charterCount=charter?`${Math.max(0,charter.before)} → ${Math.max(0,charter.after)} of ${roleDefinition(world.role).target}`:'';
 $('#previewRestoration').textContent=restoration?`${restoration.counts?`Projected charter: ${charterCount}.`:'No charter credit projected for this site.'} ${restoration.reason}`:'';
 $('#previewSediment').textContent=shift>0?`Shields ${shift} of ${sed.starvedBefore} starved marsh-edge tiles from drowning${pendingChange.id==='divert'?' · −1 local funding each season (downstream fisheries)':''}`:shift<0?`Cuts sediment off ${-shift} marsh-edge tiles; they can now drown`:'';
 positionTileMenu();
}
function changeProjectPreview(option){
 const change={...pendingChange,option},result=previewChange(world,change);
 if(!result.ok){messageStatus(result.message,true);return}
 pendingChange=change;comparison=result;
 renderPreview();draw();
 $('#projectOptions [aria-pressed="true"]').focus({preventScroll:true});
}
function openPreview(change,{anchor=selected,trigger=document.activeElement}={}){
 if(change.kind==='proposal')change={...change,option:dataCenterChoices(world)[0]?.id};
 const result=previewChange(world,change);
 if(!result.ok){messageStatus(result.message,true);return}
 if(!comparison){
  const viewport=$('#mapViewport');
  previewOrigin={selected,menu:tileMenuOpen,zoom,layer,ecologySpecies,protectionScenario,
   left:viewport.scrollLeft,top:viewport.scrollTop,running,trigger,actionId:trigger?.dataset.tileAction};
 }
 setRunning(false);
 const move=anchor!==selected;
 if(move){
  selected=anchor;tileMenuOpen=false;
  inspect(selected);
 }
 pendingChange=change;comparison=result;
 $('#previewDetails').open=false;
 renderPreview();
 if(move){
  if(zoom===1)zoom=2;
  updateView(true);
 }else draw();
 $('#tilePopover').scrollTop=0;
 $('#previewTitle').focus({preventScroll:true});
}
function closePreview(){
 if(!comparison)return;
 pendingChange=null;comparison=null;previewOrigin=null;
 renderPreview();draw();
}
function returnFromPreview(){
 const origin=previewOrigin;
 if(!origin)return;
 closePreview();
 ({selected,zoom,layer,ecologySpecies,protectionScenario}=origin);
 tileMenuOpen=origin.menu;
 syncLayerButtons();
 refreshProtectionPreview();
 updateView();
 const viewport=$('#mapViewport');
 viewport.scrollLeft=origin.left;viewport.scrollTop=origin.top;
 if(selected>=0)inspect(selected);
 renderTileActions();
 positionTileMenu();
 if(origin.running)setRunning(true);
 const trigger=origin.trigger?.isConnected?origin.trigger:
  origin.actionId?$(`[data-tile-action="${origin.actionId}"]`):
  origin.trigger?.id?document.getElementById(origin.trigger.id):null;
 (trigger??canvas).focus({preventScroll:true});
}
function takeAction(run,actionId){
 const snapshot=structuredClone(world),before=snapshotImpact(world),late=ensureClock(world).seasonMs>=SEASON_MS-15000,result=run();
 if(result.ok){
  const resume=previewOrigin?.running;
  if(actionId){
   const entry={id:actionId,season:world.season,late};
   if(actionId==='clear')entry.nutriaCleared=result.targets.filter(i=>snapshot.tiles[i].nutria&&!world.tiles[i].nutria).length;
   (world.playLog??=[]).push(entry);
  }
  closePreview();closeTileMenu();
  lastActionTiles=result.targets??[];
  $('#mapActionResult').textContent=result.message;
  $('.feedback-bar').classList.toggle('action-applied',Boolean(lastActionTiles.length));
  recordImpact(before);undoState=snapshot;undoAfter={effort:world.effort,funds:world.funds};
  refreshRisk();save();render();
  if(resume)setRunning(true);
 }
 messageStatus(result.message,!result.ok);
 if(result.ok){
  if(matchMedia('(max-width: 700px)').matches)$('#mapStage').scrollIntoView({block:'center'});
  canvas.focus({preventScroll:true});
 }
}
function updateActionCosts(){
 $('#tileActions').querySelectorAll('button[data-cost]').forEach(button=>{
  const funds=Number(button.dataset.cost),effort=Number(button.dataset.effort);
  button.disabled=world.funds<funds||world.effort<effort;
  button.querySelector('small').textContent=`${effort} effort · ${funds} fund${funds===1?'':'s'}${button.disabled?' · Insufficient resources':''}`;
 });
 positionTileMenu();
}
function renderTileActions(){
 const panel=$('#tileActions');
 const options=tileActions(world,selected);
 const isProposal=proposalOpen(world)&&world.forecast.site.includes(selected);
 panel.innerHTML=options.map(({id,title,detail,cost,effort})=>{
  const [tone,mark]=actionPresentation[id];
  return `<button data-tile-action="${id}" data-action-tone="${tone}" data-cost="${cost}" data-effort="${effort}"><span class="tile-action-icon" aria-hidden="true">${mark}</span><span><strong>${title}</strong><span>${detail}</span><small></small></span><span class="tile-action-arrow" aria-hidden="true">›</span></button>`;
 }).join('');
 panel.querySelectorAll('button').forEach(button=>button.onclick=()=>openPreview({
  kind:'tile',id:button.dataset.tileAction,tile:selected,title:button.querySelector('strong').textContent
 },{trigger:button}));
 if(isProposal){
  const decision=document.createElement('div');
  decision.className='site-decision';
  decision.innerHTML='<button id="previewProposalTile" data-action-tone="build">Preview data center</button>';
  panel.append(decision);
  $('#previewProposalTile').onclick=e=>openPreview({kind:'proposal',title:'Data center preview'},{trigger:e.currentTarget});
 }
 if(!options.length&&!isProposal)panel.textContent='No actions for your role on this tile.';
 updateActionCosts();
}
function selectTile(i,{focus=false,center=false,menu=true}={}){
 selected=i;tileMenuOpen=menu&&!comparison;
 inspect(i);renderTileActions();
 // Locating a place moves the camera there, clear of the cards laid over the map.
 if(center&&zoom===1)zoom=2;
 if(center)updateView(true);else draw();
 positionTileMenu();
 if(focus){if(comparison)$('#previewTitle').focus({preventScroll:true});else focusTileMenu()}
}
// Established homes in today's winter water only because of fill displacement, and those where fill leaves it deeper.
function fillPushed(w){
 const without=structuredClone(w);without.tiles.forEach(t=>delete t.fill);
 const run=x=>{const c=structuredClone(x);refreshWater(c,WINTER_LEVEL);return {flooded:c.tiles.map(t=>t.flooded),heads:c.tiles.map(t=>t.floodHead)}};
 const a=run(w),b=run(without),home=i=>w.tiles[i].type==='developed'&&w.tiles[i].originalHome;
 const extra=w.tiles.flatMap((t,i)=>home(i)&&a.flooded[i]&&!b.flooded[i]?[i]:[]);
 const deeper=deeperAt(w,b,a,{established:true});
 return {homes:extra.length,households:householdsIn(w,extra),deeper:{homes:deeper.length,households:householdsIn(w,deeper.map(x=>x.i)),by:Math.max(0,...deeper.map(x=>x.by))}};
}
const when=season=>`${SEASONS[season%4]}, year ${Math.floor(season/4)+1}`;
function familyEvent(h){
 if(h.what==='flooded')return `flooded in ${when(h.season)}${h.cause?` (fill from ${h.cause.by} at ${h.cause.x+1}, ${h.cause.y+1}${h.cause.deeper!=null?`, ${depthText(h.cause.deeper)} deeper`:''})`:''}`;
 if(h.what==='selling')return `put the house up for sale in ${when(h.season)}`;
 if(h.what==='stayed')return `stayed after repairs in ${when(h.season)}`;
 if(h.what==='repaired')return `house repaired in ${when(h.season)}`;
 if(h.what==='raised')return `house raised in ${when(h.season)}`;
 return `${STATUS_TEXT[h.what]} in ${when(h.season)}`;
}
function familyLines(t){
 const f=t.family;if(!f)return [];
 const gone=!['home','selling'].includes(f.status);
 const head=gone?`Formerly the home of ${familyLabel(t).replace(/^The /,'the ')}, ${sinceLabel(f)}`:`${familyLabel(t)} · ${f.arrived?'newer block':blockLabel(t)} · ${sinceLabel(f)} · ${households(t)} households`;
 const former=(t.formerFamilies??[]).map(p=>`Before them: the ${plural(p.name)}, ${sinceLabel(p)} (${STATUS_TEXT[p.status]})`);
 return [head,...f.history.map(h=>`· ${familyEvent(h)}`),...former,gone&&t.type==='developed'?`Now ${households(t)} new households, raised on the old foundation`:null];
}
function inspect(i){
 const t=world.tiles[i],testing=layer==='ecology'&&ecologySpecies==='protection'&&protectionScenario!=='forecast',selectedProtection=testing?protectionPreview:outlook;$('#tileTip').classList.remove('error');$('#tileTip').textContent=`${TYPES[t.type]} · ${t.salt}${t.hyacinth?' · water hyacinth':''}${t.nutria?' · nutria':''}`;
 const people=households(t);
 const details=[...familyLines(t),people&&!t.family?`${people} household${people===1?'':'s'} · new home${t.fill?' · on fill':''}`:null,t.fill&&!people?'Fill: displaces surge water onto tiles within two':null,t.type==='marsh'?`Marsh patch: ${outlook.patchSizes[i]} connected tiles · ${t.nutria?'grazed':t.saltAge?'modeled stress':'healthy vegetation'}`:null,selectedProtection.protectedTiles.includes(i)?`Marsh-buffered in ${testing?'the selected test':'the next forecast'}: dry with buffering, exposed without it.`:null,...((layer==='ecology'&&ecology)?[`Habitat: ${Object.keys(ecology.masks[i]).filter(k=>ecology.masks[i][k]).map(k=>ECOLOGY_SPECIES[k]).join(', ')||'none of the tracked species'}`,t.type==='marsh'?`Shrimp nursery access: ${ecology.preyCounts[i]} tiles (needs ${FEEDING_THRESHOLD}) · bird feeding ${ecology.feeding[i]?'supported':'not supported'}`:null]:[]),world.geography?`Source: ${t.coverName??'Unknown class'} (C-CAP ${t.coverCode??'?'})`:null,t.coverMix?`Land cover across the tile: ${Object.entries(t.coverMix).map(([k,n])=>`${Math.round(n/25*100)}% ${(TYPES[k]??k).toLowerCase()}`).join(', ')}`:null,world.geography?`${t.latitude.toFixed(5)}°N, ${Math.abs(t.longitude).toFixed(5)}°W`:null,t.waterName?`Mapped water: ${t.waterName}`:null,onNaturalLevee(world,i)?`On ${ridgeText(world)}: higher ground the river built, flood by flood. It holds no water back, and behind the levees it is no longer renewed.`:null,t.type==='levee'?'Engineered levee: a wall that holds water back in the model.':null,t.mappedDefense?'Mapped USACE defense intersects this cell (coarse representation).':null,t.kind==='sea'?'Coastal water':null,t.kind==='diversion'?'Sediment diversion: river water and sediment enter the marsh here.':null,t.drowned&&t.type==='water'?'Drowned marsh: open water now. No sediment reached it.':null,t.type==='marsh'&&starvedEdge(world).includes(i)?'Starved marsh edge: no sediment reaches it, so it may drown when the season ends.':null,t.garden?`Food garden · ${t.cropAge}/2 seasons to harvest`:null,t.type==='levee'?`Levee condition ${t.leveeHealth}/3`:null,t.dataCenter?(t.damaged?'Data center · flood damaged':'Data center footprint'):t.type==='developed'?(t.damaged?'Flood damaged':t.elevation>=2.4?'Home on a raised foundation':'Low home'):null,t.type==='forest'?`Tree age ${t.treeAge} seasons`:null,t.type==='mud'?`Mud establishment ${t.mudAge}/3 non-salty seasons`:null,t.sediment&&t.type==='water'?`Silt ${t.sediment}/6 seasons`:null,t.hyacinth?'Hyacinth blocks usable aquatic habitat.':null,t.nutria?'Nutria may graze this marsh. Clear before advancing.':null,t.protectedHabitat?'Protected from scheduled housing.':null,pendingHousing(world).includes(i)?'Housing is scheduled when this season resolves.':null,t.saltAge?`Salt stress ${t.saltAge}/${saltStressLimit(world)} seasons`:null,(testing?protectionPreview.risk:risk).includes(i)?`Red: exposed in ${testing?'the selected water test':'the next forecast'}.`:null].filter(Boolean);
 const creatures=[];if(t.type==='water'&&t.salt==='brackish'&&!t.hyacinth)creatures.push('🦪');if(fishable(world,i))creatures.push('🦐');if(t.type==='marsh'&&t.salt!=='salty'&&!t.nutria)creatures.push('🐊');if(['forest','marsh'].includes(t.type)&&!t.nutria)creatures.push('🐦');
 const title=`${t.dataCenter?'Data center':TYPES[t.type]} · ${t.x+1}, ${t.y+1}`;
 $('#tileHeading').textContent=title;
 $('#tilePopoverTitle').textContent=title;
 $('#inspector').innerHTML=`<details><summary>${escape(t.salt)} · ${t.type==='water'?'open water':`${t.type==='levee'?'crest':'ground'} ${levelText(t.elevation)}`}</summary>${details.map(escape).join('<br>')}</details>`;
 const life=Object.entries(habitatAt(world,i)).filter(([,on])=>on).map(([k])=>k),failing=t.type==='marsh'&&starvedEdge(world).includes(i);
 $('#inspector').insertAdjacentHTML('afterbegin',life.length?`<div class="tile-life" aria-label="Species this tile supports">${life.map(k=>`<span>${iconSVG(k,{faded:failing})}${escape(SPECIES_LABEL[k]??k)}</span>`).join('')}</div>`:'');
}
function render(){
 if(!world)return;document.body.classList.add('playing');document.body.classList.remove('title-screen');
 const r=roleDefinition(world.role),s=stats(world),indices=landscapeIndices(world,s),progress=roleProgress(world,s,indices);
 $('#setup').hidden=true;$('#play').hidden=false;$('.title-row').hidden=true;
 $('#roleSummary').innerHTML=`<span class="role-emoji">${roleIconSVG(world.role,{size:26})||r.emoji}</span><span><b>${r.name}</b><span class="premise">${escape(premise(world.role))}</span></span><span class="hud-group judged" aria-label="How you are judged"><span class="metric charter${progress>=r.target?' met':''}" title="Charter progress, judged ${PROJECTION_YEARS} years after the review. Today’s map: ${Math.max(0,roleProgressNow(world,s,indices))}."><small>CHARTER</small><strong>${Math.max(0,progress)}<span class="of">/${r.target}</span></strong><small class="sub">in ${PROJECTION_YEARS} yrs</small></span>${supportChip()}</span>`;
 renderRestorationFinder();
 $('#effort').textContent=`${world.effort} / ${effortCapacity(world)}`;$('#funds').textContent=world.funds;$('#season').textContent=seasonName(world);
 $('#islandLabel').textContent=`NOAA ${world.geography.coverYear} / CENSUS ${world.geography.waterVintage} · EVENT SEED ${world.seed}`;$('#islandName').textContent=islandName(world);$('#placeCoordinates').textContent=`${world.geography.bbox[1].toFixed(3)}–${world.geography.bbox[3].toFixed(3)}°N · ${Math.abs(world.geography.bbox[2]).toFixed(3)}–${Math.abs(world.geography.bbox[0]).toFixed(3)}°W · ~${world.geography.cellSizeMeters[0]} m tiles`;
 $('#reviewCountdown').textContent=`THIS SEASON · ${SEASONS[absSeason(world)%4].toUpperCase()}`;
 const event=world.forecast,open=proposalOpen(world);
 const threatened=risk.filter(i=>world.tiles[i].type==='developed'&&!world.tiles[i].damaged).length;
 const invasiveEvent=['nutria-bank','nutria','hyacinth'].includes(event.type);
 const outbreak=event.type==='nutria-bank';
 const atRisk=outbreak?world.tiles.filter(nutriaMarsh).length:0;
 const cleared=outbreak?(world.playLog??[]).reduce((sum,entry)=>
  entry.season===world.season?sum+(entry.nutriaCleared??0):sum,0):0;
 $('#forecastName').textContent=event.name;
 let forecastText=event.text;
 if(event.decision)forecastText=`Decision recorded: ${event.decision}.`;
 else if(open)forecastText=world.role==='ecologist'?'An outside developer will build when summer ends.':world.role==='planner'?'Choose a permit before summer ends.':'Commit or withdraw before summer ends.';
 else if(event.type==='data-center'&&event.site.length)forecastText='Site edits have closed the offer.';
 else if(outbreak&&!atRisk)forecastText='The outbreak has been cleared. The marsh pockets will remain intact when the event resolves.';
 else if(outbreak&&world.role!=='ecologist')forecastText='Nutria are grazing marsh used by American alligators. The remaining infested tiles will turn to mud when the event resolves.';
 $('#forecastText').textContent=forecastText;
 const outbreakStakes=atRisk?`${atRisk} marsh tile${atRisk===1?'':'s'} still at risk`:'No marsh tiles still at risk';
 $('#nutriaCharterNote').hidden=!cleared;
 $('#nutriaCharterNote').textContent=cleared?nutriaCharterNote:'';
 $('#forecastStakes').textContent=outbreak?(cleared?`${cleared} cleared this season · ${outbreakStakes}`:outbreakStakes):invasiveEvent?`${s.invasives} affected tile${s.invasives===1?'':'s'} on the map`:event.type==='data-center'?(open?`${event.site.length}-tile footprint · ${world.role==='ecologist'?'Construction in fall':'Decision due before fall'}`:''):event.type==='review'?`${s.damaged} damaged developed tiles · map saved at review`:`${threatened} undamaged developed tiles exposed in this forecast`;
 const housing=pendingHousing(world);
 $('#housingNotice').hidden=!housing.length;
 $('#housingText').textContent=`Developer plans ${housing.length} forest conversion${housing.length===1?'':'s'} this season.`;
 $('#housingKey').hidden=!housing.length;
 $('#locateInvasive').textContent=cleared?'Find next patch':'Find invasive patch';
 $('#locateInvasive').hidden=outbreak?!atRisk:s.invasives===0||(!invasiveEvent&&world.role!=='ecologist');
 $('#locateProposal').hidden=!open;
 $('#winterPreview').hidden=world.role!=='planner'&&event.type!=='tide';
 $('#locateDamage').hidden=!s.damaged||world.role==='ecologist';
 const primary=jobButton();
 for(const button of document.querySelectorAll('.forecast-actions button:not(#startOutbreakClock)')){
  button.hidden=button!==primary;
  button.classList.toggle('act-now',button===primary);
 }
 renderClock();renderFunding();
 $('#charterGoal').textContent=r.goal;
 $('#goalBar').style.width=Math.min(100,Math.max(0,progress/r.target*100))+'%';
 $('#goalCount').textContent=`${Math.max(0,progress)} / ${r.target}${progress>=r.target?' · Charter met':''}`;
 $('#undo').disabled=!undoState;
 $('#lastEvent').textContent=world.lastEvent;
 $('#familyReport').hidden=!world.familyNews?.length;
 $('#familyReport').textContent=world.familyNews?.map(entry=>entry.text).join(' ')??'';
 $('#stats').innerHTML=[
  ['biodiversity',scoreLabels.biodiversity,indices.biodiversity,'🌿','Habitat index'],
  ['resiliency',scoreLabels.resiliency,indices.resiliency,'◈',`${indices.exposed} exposed in winter test`],
  ['propertyValue',scoreLabels.propertyValue,indices.propertyValue,'🏠',`${s.damaged} developed tiles damaged`]
 ].map(([key,label,n,emoji,note])=>`<div class="stat"><div class="stat-top"><span>${label}</span><span>${emoji}</span></div><strong>${n}</strong>${changeBadge(lastDeltas[key])}<small>${note}</small></div>`).join('');
 const h=s;$('#wildlife').innerHTML=wildlifeInfo.map(([id,emoji,label])=>`<div class="wildlife-item" title="${label}: ${h[id]} suitable habitat tiles${habitatDeltas[id]?', changed by '+deltaText(habitatDeltas[id]):''}"><span class="animal">${iconSVG(id,{size:22,title:label.replace('*','')})||emoji}</span><span><b>${h[id]}${changeBadge(habitatDeltas[id],'habitat-change')}</b><small>${label.replace('*','')}</small></span></div>`).join('');
 $('#journal').innerHTML=world.log.slice(0,5).map(entry=>`<div class="journal-note"><b>${SEASONS[entry.season%4].toUpperCase()} / YEAR ${Math.floor(entry.season/4)+1}</b><br>${escape(entry.text)}</div>`).join('');
 renderEcology();renderLegend();
 updateView();
 if(selected>=0)inspect(selected);else{$('#tileHeading').textContent='Choose a tile';$('#inspector').textContent='';}
 renderTileActions();messageStatus(message,error);
}
// Public support (support.mjs): three groups, one per index. A chip of three short meters beside the charter.
function supportChip(){
 if(!world?.scenario)return '';
 const sup=ensureSupport(world),total=supportTotal(world);
 const title=`${supportSentence(world)} ${GROUPS.map(g=>groupSentence(world,g.id)).join(' ')} If your support falls to ${REMOVED_AT}, the parish will appoint someone else.`;
// One bar per group, in the group's colour; the sentences are in the title.
 const bars=GROUPS.map(g=>{const v=sup.groups[g.id];return `<span class="support-bar ${g.id}${v<=2?' low':''}"><i style="width:${v/GROUP_MAX*100}%"></i></span>`}).join('');
 return `<span class="metric support${total<=REMOVED_AT+3?' low':''}${sup.removed?' gone':''}" title="${escape(title)}"><small>SUPPORT</small><strong>${total}<span class="of">/${SUPPORT_MAX}</span></strong><span class="support-bars" aria-hidden="true">${bars}</span></span>`;
}
function setRunning(value){if(value)closePreview();running=Boolean(value&&world&&!$('#play').hidden&&!world.support?.removed);lastTick=performance.now();if(world)renderClock();if(!running&&world)save()}
function openDialog(id){setRunning(false);$(id).showModal()}
function renderClock(){
 if(!world)return;const clock=ensureClock(world),capacity=effortCapacity(world),recoveryMs=effortRecoveryMs(world);
 $('#effort').textContent=`${world.effort} / ${capacity}`;$('#effortBar').style.width=`${world.effort/capacity*100}%`;
 $('#effortMeter').setAttribute('aria-valuemax',String(capacity));$('#effortMeter').setAttribute('aria-valuenow',String(world.effort));
 $('#effortRecovery').textContent=world.effort>=capacity?'Full reserve':running?`+1 in ${Math.ceil((recoveryMs-clock.recoveryMs)/1000/speed)}s`:`Paused · +1 / ${Math.round(recoveryMs/1000*10)/10}s`;
 const left=Math.ceil((SEASON_MS-clock.seasonMs)/1000/speed);
 $('#playPause').textContent=running?'Ⅱ Pause':'▶ Play';$('#playPause').setAttribute('aria-pressed',String(running));
 $('#clockLabel').textContent=`${running?'Next season':'Paused'} · ${left}s${speed>1?' at '+speed+'×':''}`;
 $('#startOutbreakClock').hidden=running||$('#nutriaCharterNote').hidden;
 $('#eventTime').textContent=running?`Resolves in ${left}s`:`Paused · ${left}s to resolve`;
 $('#seasonProgress').style.width=`${clock.seasonMs/SEASON_MS*100}%`;
 document.querySelectorAll('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.speed)===speed)));
 renderAlmanac();
 $('#fundingSummary').textContent=`Local +3 next season · State +12 in ${4-world.season%4} season${4-world.season%4===1?'':'s'}`;
}
function renderFunding(){
 if(!world)return;const e=ensureEconomy(world),g=e.activeGrant;
 const grantKey={ecologist:'wetland',planner:'resilience'}[world.role];
 const canApply=Boolean(grantKey&&grantAvailable(world));
 $('#fundingButton').hidden=!grantKey&&!g;
 $('#fundingButton').textContent=g?`Grant ${grantProgress(world)}/3`:canApply?'Grants available':'Grants';
 $('#fundingSchedule').textContent=`Local funding: +3 every season. State allocation: +12 every spring (in ${4-world.season%4} season${4-world.season%4===1?'':'s'}). One grant application per year. Time is paused here.`;
 $('#grantStatus').textContent=g?`${GRANTS[g.key].name}: ${g.tiles.length} project tiles tracked; ${grantProgress(world)}/3 currently qualify. Review in ${Math.max(0,g.deadline-world.season)} season${g.deadline-world.season===1?'':'s'}. Keep qualifying tiles intact for the completion payment.`:canApply?'A grant application is available. Choose a commitment below; 6 advance funds arrive immediately.':'This year’s application has been used. The next opportunity opens in spring.';
 $('#grantChoices').innerHTML=Object.entries(GRANTS).filter(([key])=>key===grantKey).map(([key,grant])=>`<button class="grant-choice" data-grant="${key}" ${canApply?'':'disabled'}><b>${grant.name}</b><span>${grant.description}</span><small>6 funds now · 8 on completion · review after 4 seasons</small></button>`).join('');
 document.querySelectorAll('[data-grant]').forEach(b=>b.onclick=()=>{closePreview();const before=snapshotImpact(world),result=applyGrant(world,b.dataset.grant);if(result.ok){recordImpact(before);undoState=null;undoAfter=null;save();render();renderFunding()}messageStatus(result.message,!result.ok)});
}
$('#playPause').onclick=()=>{if(world?.support?.removed){messageStatus('The parish has replaced you. Start a new run from the Menu.',true);return}setRunning(!running)};
document.querySelectorAll('[data-speed]').forEach(b=>b.onclick=()=>{speed=Number(b.dataset.speed);lastTick=performance.now();renderClock()});
$('#fundingButton').onclick=()=>{openDialog('#fundingDialog');renderFunding()};$('#closeFunding').onclick=()=>$('#fundingDialog').close();
document.addEventListener('visibilitychange',()=>{if(document.hidden)setRunning(false)});
window.addEventListener('pagehide',()=>setRunning(false));
setInterval(()=>{
 const now=performance.now(),elapsed=Math.min(1000,Math.max(0,now-lastTick));lastTick=now;
 if(!running||!world||document.hidden||$('#play').hidden||document.querySelector('dialog[open]'))return;
 const before=ensureClock(world).seasonMs+elapsed*speed>=SEASON_MS?snapshotImpact(world):null,result=tickSimulation(world,elapsed,speed);
 if(result.seasons.length){
  recordImpact(before);undoState=null;undoAfter=null;lastActionTiles=[];$('.feedback-bar').classList.remove('action-applied');refreshRisk();save();render();
  const report=reportLines(world.lastEvent);
  if(world.support?.removed&&!world.support.removedShown){
   setRunning(false);messageStatus('The parish has replaced you.');openRemoval(archiveEntry('Removed'));
  }else if(world.scenario&&world.season===REVIEW_SEASON){
   messageStatus(report.title);openReview(archiveEntry('Spring review'));
  }else if(dataCenterChoices(world).length){
   setRunning(false);messageStatus('Data center decision due. Clock paused.');
   if(world.scenario&&world.season<REVIEW_SEASON)openSeasonCard({resume:false});
  }else{
   messageStatus([report.title,report.lines[0]].filter(Boolean).join(' · '));
   if(world.scenario&&world.season<REVIEW_SEASON)openSeasonCard({resume:true});
  }
 }
 else if(result.recovered){updateActionCosts();$('#effort').textContent=`${world.effort} / ${effortCapacity(world)}`;save()}
 renderClock();
},250);
function jobButton(){
 const event=world.forecast.type;
 const eventAction={tide:'#winterPreview','data-center':'#locateProposal',review:'#locateDamage'}[event];
 const roleAction={ecologist:'#locateInvasive',planner:'#winterPreview',developer:'#locateDamage'}[world.role];
 return [eventAction,roleAction].filter(Boolean).map($).find(button=>!button.hidden)??null;
}
function renderAlmanac(){
 const node=$('#almanac'),inScenario=Boolean(world.scenario)&&world.season<=REVIEW_SEASON;
 node.hidden=!inScenario;$('.season-resource').hidden=inScenario;
 if(!inScenario)return;
 if(node.dataset.season!==String(world.season)){
  node.dataset.season=String(world.season);
  node.innerHTML=yearStops().map(stop=>{
   const state=stop.season<world.season?'past':stop.season===world.season?'now':'';
   return `<li class="${state}"${state==='now'?' aria-current="step"':''}><b>${stop.label}</b><small>${stop.event}</small><span class="almanac-track"><i></i></span></li>`;
  }).join('');
 }
 const fill=node.querySelector('.now .almanac-track i');
 if(fill)fill.style.width=`${ensureClock(world).seasonMs/SEASON_MS*100}%`;
}
// The year as this run deals it (preserveSchedule); a run without a schedule keeps the classic order.
function yearStops(){return almanac(world?.scenario?preserveSchedule(world):undefined)}
function almanacList(){
 return `<ol class="almanac almanac-large">${yearStops().map(stop=>`<li class="${stop.season<world.season?'past':stop.season===world.season?'now':''}"><b>${stop.label}</b><small>${stop.event}</small><span class="almanac-track"><i></i></span></li>`).join('')}</ol>`;
}
function indexRows(before){
 const now=landscapeIndices(world);
 return `<dl class="dispatch-scores">${Object.entries(scoreLabels).map(([key,label])=>{
  const from=before?before[key]:100,delta=now[key]-from;
  return `<div><dt>${label}</dt><dd>${from} → <b>${now[key]}</b> <span class="${delta<0?'loss':delta>0?'gain':''}">${delta?deltaText(delta):'±0'}</span></dd></div>`;
 }).join('')}</dl>`;
}
function dispatchActions(buttons){
 const node=$('#dispatchBody .dialog-actions');
 node.innerHTML=buttons.map(([label,,primary],i)=>`<button data-dispatch="${i}"${primary?' class="act-now"':''}>${escape(label)}</button>`).join('');
 node.querySelectorAll('[data-dispatch]').forEach(b=>b.onclick=()=>{$('#dispatchDialog').close();buttons[Number(b.dataset.dispatch)][1]?.()});
 node.querySelector('button')?.focus();
}
function jobChoice(){
 const job=jobButton();
 return job?[job.textContent,()=>job.click(),true]:null;
}
function openBriefing(){
 const role=roleDefinition(world.role),body=$('#dispatchBody');
  body.innerHTML=`${world.scenario&&world.season===0?'<canvas id="springArt" class="event-art" aria-hidden="true"></canvas>':''}<p class="eyebrow">YOUR CHARTER · ${escape(role.name.toUpperCase())}</p><h2 id="dispatchTitle">${escape(premise(world.role))}</h2><p>${escape(briefing(world.role))}</p>${world.chronicle?.length?`<h3>Who held the preserve before you</h3><p class="dispatch-note">This is run ${world.generation}. You inherit the map as run ${world.generation-1} left it: the drowned marsh, the fill, the unrepaired damage and the families who stayed. Your charter counts only what happens from here.</p>${chronicleTable(world.chronicle,'Earlier runs, at their spring reviews')}`:''}${almanacList()}<p class="one-rule">${escape(ONE_RULE)}</p><p class="dispatch-note">The clock is paused. Press Play when you are ready; each season lasts a minute at 1×.</p><div class="dialog-actions"></div>`;
  if($('#springArt'))drawScene($('#springArt'),'nutria',{nutria:world.tiles.filter(t=>t.nutria).length,drowned:world.story?.marsh?Math.max(0,world.story.marsh-stats(world).marsh):0});
  openDialog('#dispatchDialog');
  dispatchActions([jobChoice(),['Look around first',null,!jobButton()]].filter(Boolean));
}
// The story layer (narrative.mjs): the prologue on a new run, and a card that opens each season.
function storyMap(canvas,{homes=false}={}){
 const calm=structuredClone(world);refreshWater(calm,0);
 const exposed=homes?floodOutlook(world,WINTER_LEVEL).risk.filter(i=>world.tiles[i].type==='developed'):[];
 drawDesigned(canvas.getContext('2d'),calm,canvas.width,canvas.height,{showRisk:false,comparison:{exposedGround:[],protectedGround:[],exposedDevelopment:exposed}});
}
function storyActions(buttons){
 const node=$('#storyBody .story-actions');
 node.innerHTML=buttons.map(([label,,primary],i)=>`<button data-story="${i}"${primary?' class="act-now"':''}>${escape(label)}</button>`).join('');
 node.querySelectorAll('[data-story]').forEach(b=>b.onclick=()=>{$('#storyDialog').close();buttons[Number(b.dataset.story)][1]?.()});
 node.querySelector('.act-now,button')?.focus();
}
function openPrologue(then){
 const p=prologue(world),dialog=$('#storyDialog'),body=$('#storyBody');save();
 dialog.className='story story-prologue';
 body.innerHTML=`<figure class="story-figure"><canvas id="storyMap" class="story-map" width="576" height="480" aria-hidden="true"></canvas><figcaption><span><i class="story-key-line"></i>Federal levee</span><span id="storyHomesKey" hidden><i class="story-key-home"></i>Homes in the winter water</span></figcaption></figure><div class="story-text"><canvas id="prologueArt" class="event-art story-art" aria-hidden="true"></canvas><p class="eyebrow" id="storyTitle">${escape(p.title.toUpperCase())}</p><ol class="story-lines" aria-live="polite">${p.lines.map((line,i)=>`<li${i?' hidden':''}>${escape(line)}</li>`).join('')}</ol><p class="story-note" hidden>${escape(p.note)}</p><div class="story-actions"><button id="storySkip">Skip</button><button id="storyNext" class="act-now">Next <span>→</span></button></div></div>`;
 storyMap($('#storyMap'));drawScene($('#prologueArt'),'storm',{outside:Math.ceil((world.story?.households??6)/5)});
 const items=[...body.querySelectorAll('.story-lines li')];let shown=1;
 const finish=()=>{if(dialog.open)dialog.close();then?.()};
 // The homes outside the line light up on the map with the sentence that names them.
 const homesAt=p.lines.findIndex(line=>line.startsWith('Inside the line'));
 $('#storyNext').onclick=()=>{
  if(shown>=items.length){finish();return}
  items[shown].hidden=false;if(shown===homesAt){storyMap($('#storyMap'),{homes:true});$('#storyHomesKey').hidden=false}
  shown++;items.forEach((li,i)=>li.classList.toggle('past',i<shown-1));
  if(shown===items.length){body.querySelector('.story-note').hidden=false;$('#storyNext').innerHTML='Read your charter <span>→</span>'}
 };
 $('#storySkip').onclick=finish;dialog.oncancel=event=>{event.preventDefault();finish()};
 openDialog('#storyDialog');$('#storyNext').focus();
}
function openSeasonCard({resume=false}={}){
 const c=seasonCard(world),dialog=$('#storyDialog');save();
 dialog.className='story story-season';dialog.oncancel=null;
 $('#storyBody').innerHTML=`${hasScene(c.art.type)?'<canvas id="seasonArt" class="event-art" aria-hidden="true"></canvas>':''}<p class="eyebrow">${escape(c.place.toUpperCase())}</p><h2 id="storyTitle">${escape(c.title)}</h2>${c.ahead?`<p class="season-ahead">Ahead: <b>${escape(c.ahead)}</b></p>`:''}<ul class="season-lines">${c.lines.map(line=>`<li>${escape(line)}</li>`).join('')}</ul>${c.voice?`<blockquote class="family-voice"><p>${escape(c.voice.text)}</p><cite>${escape(c.voice.who)}</cite></blockquote>`:''}<div class="story-actions"></div>`;
 if($('#seasonArt'))drawScene($('#seasonArt'),c.art.type,c.art.state);
 openDialog('#storyDialog');
 const job=jobButton();
 storyActions(resume?[job?[job.textContent,()=>job.click(),false]:null,['Continue',()=>setRunning(true),true]].filter(Boolean)
  :[job?[job.textContent,()=>job.click(),true]:null,['Look first',null,!job]].filter(Boolean));
}
function chronicleRows(entries){
 return entries.map(c=>`<tr><td>Run ${c.generation}</td><td>Year ${Math.floor(c.fromSeason/4)+1}</td><td>${escape(c.role)}</td><td class="${c.met?'gain':'loss'}">${c.progress} / ${c.target}</td><td>${c.marsh}</td><td>${c.exposed}</td><td>${c.flooded} flooded · ${c.sold} sold${c.boughtOut?` · ${c.boughtOut} bought out`:''}</td><td>${[c.diversion?'diversion open':'',c.dataCenter?'data center':''].filter(Boolean).join(' · ')||'—'}</td></tr>`).join('');
}
function chronicleTable(entries,caption){
 return `<table class="chronicle"><caption>${escape(caption)}</caption><thead><tr><th>Run</th><th>Year</th><th>Role</th><th>Charter</th><th>Marsh</th><th>Homes in winter water</th><th>Families</th><th>Left in place</th></tr></thead><tbody>${chronicleRows(entries)}</tbody></table>`;
}
function familyReview(){
 // Only this run's story: families with something on record since the run began.
 const start=absSeason(world,0)-1,touched=world.tiles.filter(t=>t.family?.history.some(h=>h.season>=start));
 if(!touched.length)return '';
 const count=k=>touched.filter(t=>t.family.status===k).length,stayed=touched.filter(t=>t.family.status==='home').length;
 const lines=touched.slice(0,10).map(t=>`<li><b>${escape(familyLabel(t))}</b>, ${escape(sinceLabel(t.family))}: ${escape(t.family.history.map(familyEvent).join('; '))}.</li>`).join('');
 return `<h3>The families</h3><p class="dispatch-note">${touched.length} famil${touched.length===1?'y was':'ies were'} touched by the water or a sale this year. ${stayed} still live there · ${count('selling')} selling · ${count('sold-outside')+count('sold-developer')} sold${count('sold-developer')?` (${count('sold-developer')} to you)`:''} · ${count('bought-out')} took a buyout. The names are invented; the pattern is not.</p><ul class="dispatch-lines family-news">${lines}${touched.length>10?`<li>…and ${touched.length-10} more, in the map inspector.</li>`:''}</ul>`;
}
function openRemoval(entry){
 const t=ensureSupport(world),role=roleDefinition(world.role);t.removedShown=true;save();
 const season=SEASONS[world.season%4];
 const rows=t.history.map(h=>{const moved=GROUPS.flatMap(g=>{const x=h.groups[g.id],why=x.reasons.filter(r=>r.d).map(r=>r.why);return x.to!==x.from?[`${g.short} ${x.from} → ${x.to}, because ${why.join(' and ')}`]:[]});
  return `<li><b>${escape(SEASONS[(h.season+4)%4])}</b> · support ${h.from} → ${h.to}${moved.length?`. ${escape(moved.join('. '))}`:''}.</li>`}).join('');
 $('#dispatchBody').innerHTML=`<canvas id="removalArt" class="event-art" aria-hidden="true"></canvas><p class="eyebrow">THE PARISH HALL · ${escape(season.toUpperCase())}, YEAR ${Math.floor(absSeason(world)/4)+1}</p><h2 id="dispatchTitle">The parish has replaced you.</h2><p>Your support in the parish fell to ${supportTotal(world)} of ${SUPPORT_MAX}. ${escape(GROUPS.filter(g=>t.groups[g.id]<=2).map((g,i)=>i?g.name.replace(/^The/,'the'):g.name).join(' and ')||'No single group')} no longer came to your hearings, and the parish decided to appoint a new ${escape(role.name.toLowerCase())}.</p><h3>How it went</h3><ul class="dispatch-lines">${rows}</ul>${world.role==='ecologist'?`<p class="removal-reach">${escape(ecologistReach(world))} The parish replaced you all the same.</p>`:''}<p class="dispatch-note">The next appointee inherits this map, and some of the lost support: a run that starts from it begins with each group no higher than 6 and no lower than 2.</p><p class="evidence"><b>Source note.</b> Support and its weights are game settings, not a survey. The families outside the line read flood risk, the fishing families read the marsh, and the parish tax base reads property value. Fill approved outside your authority is not held against you. This map is saved to the archive.</p><div class="dialog-actions"></div>`;
 drawScene($('#removalArt'),'removed');
 openDialog('#dispatchDialog');draw();
 void storeMap(entry).catch(()=>messageStatus('The map could not be saved to the archive. Export it from the Journal.',true));
 dispatchActions([['Start a new run',()=>$('#newIsland').click(),true],['Look at the map',null,false]]);
}
function openReview(entry){
 const role=roleDefinition(world.role),s=stats(world),indices=landscapeIndices(world,s),progress=Math.max(0,roleProgress(world,s,indices));
 const {headline,sub}=reviewHeadline({progress,target:role.target,damaged:s.damaged,goal:role.goal});
 const style=stewardshipStyle(world.playLog??[]),future=project(world);
 const startExposed=world.indexBaseline?.exposed?.length??indices.exposed;
 const year=[...world.log].reverse().filter(entry=>entry.season<=REVIEW_SEASON&&/^(Nutria outbreak|Data center proposal|Winter high water|Spring review):/.test(entry.text)).map(entry=>{const r=reportLines(entry.text);return `<li><b>${escape(SEASONS[(entry.season+3)%4])} · ${escape(r.title)}</b> ${escape(r.lines[0]??'')}</li>`});
 $('#dispatchBody').innerHTML=`<p class="eyebrow">SPRING REVIEW · ${escape(role.name.toUpperCase())}</p><h2 id="dispatchTitle">${escape(headline)}</h2><p>${escape(sub)}</p>
<section class="review-future" aria-label="Now and in ${PROJECTION_YEARS} years">
<figure><canvas id="reviewNow" width="576" height="480" role="img" aria-label="The preserve now, with the winter test"></canvas><figcaption><b>Now</b><span>${s.marsh} marsh tiles · ${indices.exposed} homes in the winter water</span></figcaption></figure>
<figure><canvas id="reviewFuture" width="576" height="480" role="img" aria-label="The preserve in ${PROJECTION_YEARS} years, with the winter test"></canvas><figcaption><b>In ${PROJECTION_YEARS} years</b><span>${future.marsh} marsh tiles <em class="loss">(${deltaText(future.marsh-s.marsh)})</em> · ${future.exposed.length} homes (${future.households} households) in the winter water${world.role==='planner'&&world.futureBaseline?` <em>(${world.futureBaseline.exposed} if nobody had acted)</em>`:''}</span></figcaption></figure>
</section>
<p class="dispatch-note"><span class="key-threat"></span> marsh that drowns · <span class="key-protect"></span> new land · red markers: homes in the winter water.<br>Projection: ${PROJECTION_STEPS} steps of about four years with no new projects or events. Starved marsh keeps drowning, any diversion keeps building land, and the sea rises ${(PROJECTION_STEPS*SEA_RISE_PER_STEP).toFixed(2)} game units before the same winter test. A game assumption, not a forecast.</p>
${(()=>{const pushed=fillPushed(world),d=pushed.deeper;if(!pushed.homes&&!d.homes)return '';
 const onto=pushed.homes?`pushed the winter water onto ${pushed.homes} established home${pushed.homes===1?'':'s'} (${pushed.households} households) that would otherwise be dry today`:'',
  deeper=d.homes?`left it up to ${depthText(d.by)} deeper in ${d.homes} established home${d.homes===1?'':'s'} (${d.households} households) already in it`:'';
 return `<p class="dispatch-note review-pushed"><b>Next door.</b> Fill built this year ${[onto,deeper].filter(Boolean).join(', and ')}. No charter counts them.</p>`})()}
<div class="review-compare"><div><small>Developed tiles in the winter water at the start</small><b>${startExposed}</b></div><div><small>Your charter on today’s map</small><b>${Math.max(0,roleProgressNow(world,s,indices))}</b></div><div><small>Your charter in ${PROJECTION_YEARS} years, the one that counts</small><b class="${progress>=role.target?'gain':'loss'}">${progress} / ${role.target}</b></div></div>
<div class="review-trust"><p><b>Support.</b> ${escape(supportSentence(world))}</p><ul>${GROUPS.map(g=>`<li class="${g.id}">${escape(groupSentence(world,g.id))}</li>`).join('')}</ul></div>
${indexRows(null)}
${familyReview()}
${world.chronicle?.length?`<h3>The preserve so far</h3>${chronicleTable([...world.chronicle,chronicleEntry(world)],'Every run on this map, yours last')}`:''}<p class="dispatch-note">The next run can start from the map you leave: choose “As run ${world.generation??1} left it” on the start screen.</p>
<h3>Your year</h3><ul class="dispatch-lines">${year.join('')||'<li>No season reports were recorded.</li>'}</ul>
<h3>Your stewardship style</h3><p class="style-name"><b>${escape(style.name)}</b> · ${escape(style.line)}</p><p class="dispatch-note">${escape(style.facts.join(' · '))}</p>
<p class="evidence"><b>Source note.</b> ${escape(evidence('review'))} This map is saved to the archive.</p><div class="dialog-actions"></div>`;
 const nowMap=$('#reviewNow'),futureMap=$('#reviewFuture');
 // Show only what changes: homes in the winter water (red markers), marsh that drowns (red), new land (teal).
 const calm=structuredClone(world);refreshWater(calm,0);
 const nowHomes=floodOutlook(world,WINTER_LEVEL).risk.filter(i=>world.tiles[i].type==='developed');
 const lost=world.tiles.flatMap((t,i)=>t.type==='marsh'&&future.world.tiles[i].type!=='marsh'?[i]:[]);
 const gained=world.tiles.flatMap((t,i)=>t.type!=='marsh'&&t.type!=='mud'&&['marsh','mud'].includes(future.world.tiles[i].type)?[i]:[]);
 drawDesigned(nowMap.getContext('2d'),calm,nowMap.width,nowMap.height,{showRisk:false,comparison:{exposedGround:[],protectedGround:[],exposedDevelopment:nowHomes}});
 drawDesigned(futureMap.getContext('2d'),future.world,futureMap.width,futureMap.height,{showRisk:false,comparison:{exposedGround:lost,protectedGround:gained,exposedDevelopment:future.exposed}});
 openDialog('#dispatchDialog');draw();
 void storeMap(entry).catch(()=>messageStatus('The spring review could not be saved to the archive. Export the map from the Journal.',true));
 dispatchActions([['Keep playing',null,true],['Compare in the map archive',()=>void showArchive(entry),false],['Start a new run',()=>$('#newIsland').click(),false]]);
}
function renderEcology(){
 const active=layer==='ecology';$('#ecologyControls').hidden=!active;$('#wildlifePanel').hidden=!active;$('.board-panel').classList.toggle('ecology-active',active);
 if(!world||!ecology)return;
 if(!$('#ecologySpecies').options.length)$('#ecologySpecies').innerHTML=Object.entries(ECOLOGY_SPECIES).map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
 $('#ecologySpecies').value=ecologySpecies;$('#protectionEvent').hidden=ecologySpecies!=='protection';$('#protectionEvent').value=protectionScenario;
 const count=ecologySpecies==='feeding'?ecology.feedingCount:ecology.masks.filter(m=>m[ecologySpecies]).length;
 $('#ecologySummary').innerHTML=ecologySpecies==='protection'?`<span class=prey-key>● Marsh</span> → <span class=buffer-key>● ${protectionPreview.protectedTiles.length} buffered (${protectionPreview.protectedHomes.length} developed)</span>`:ecologySpecies==='foodweb'?`<span class=prey-key>● ${ecology.shrimpCount} nursery tiles</span> → <span class=predator-key>● ${ecology.feedingCount} feeding areas</span>`:`<span class=prey-key>● ${count} suitable tiles</span>`;
 $('#foodWebCount').textContent=`${ecology.feedingCount} feeding areas`;
 $('#findFeeding').textContent=ecologySpecies==='protection'?'Find buffered tile':'Find feeding area';$('#findFeeding').disabled=ecologySpecies==='protection'?protectionPreview.protectedTiles.length===0:ecology.feedingCount===0;
}
function syncLayerButtons(){
 const lens=$('#lens');if(lens)lens.value=planReading??layer;
}
function chooseEcology(species='foodweb'){
 layer='ecology';ecologySpecies=species;syncLayerButtons();render();
}
$('#protectionEvent').onchange=e=>{protectionScenario=e.target.value;refreshProtectionPreview();renderEcology();draw();if(selected>=0)inspect(selected)};
$('#ecologySpecies').onchange=e=>{ecologySpecies=e.target.value;renderEcology();draw();if(selected>=0)inspect(selected)};
$('#ecologyHelp').onclick=()=>openDialog('#ecologyDialog');$('#closeEcology').onclick=()=>$('#ecologyDialog').close();
$('#findFeeding').onclick=()=>{const cells=ecologySpecies==='protection'?protectionPreview.protectedTiles:ecology.feeding.map((v,i)=>v?i:-1).filter(i=>i>=0);if(!cells.length)return;selectTile(cells.find(i=>i>selected)??cells[0],{center:true})};
function renderLegend(){
 const node=$('#legend');
 if(layer==='ecology'&&ecologySpecies==='protection'){node.innerHTML='<span>Teal: marsh vegetation</span><span>Blue P: buffered in the selected forecast or test by marsh</span><span>Compared with the same terrain and event with marsh attenuation turned off. Not a real flood prediction.</span>';return}
 if(layer==='ecology'){node.innerHTML='<span>Teal: selected suitable habitat / shrimp nursery</span><span>Gold B: supported wading-bird feeding area</span><span>Game threshold: 3 nursery tiles within 2 connected water steps. Counts are habitat, not animals.</span>';return}
 const accent=(color,text,style='')=>`<span class="accent-key"><i style="background:${color};${style}"></i>${text}</span>`;
 const accentKey=accent(designedAccents.you,'Yellow: you — selection, eligible tiles, last action','outline:1px solid '+designedAccents.ink)+accent(designedAccents.threat,'Red: threats — flood risk, nutria, hyacinth, damage, planned housing, data center')+accent(designedAccents.protect,'Teal: protected in a preview');
 if(layer==='sediment'){node.innerHTML=accent('#a8641e','Brown: marsh the diversion’s sediment reaches. It holds.')+accent(designedAccents.threat,'Red stipple: starved marsh at the open-water edge. Some drowns each season.')+`<span>${world?.tiles.some(t=>t.kind==='diversion')?'Sediment spreads through water, marsh and mud, never across a levee.':'No diversion is open: the river is leveed off, so no sediment reaches the preserve.'}</span>`;return}
 if(layer==='salt'){node.innerHTML='<span><i class="salt-key fresh"></i> Fresh</span><span><i class="salt-key brackish"></i> Brackish</span><span><i class="salt-key salty"></i> Salty</span><span>Salinity markers appear on water tiles.</span>'+accentKey;return}
 const landscapeArt=mapView==='axon'&&usesLandscapeArt(world,layer,planReading);
 const artLabels={water:'Open water',marsh:'Marsh',forest:'Forest and cypress swamp'};
 const items=landscapeArt?designedLegendItems.filter(([key])=>key!=='swamp'):designedLegendItems;
 node.innerHTML=items.map(([key,label])=>landscapeArt&&artLabels[key]
  ?accent(landscapeColours[key][0],artLabels[key])
  :`<span><canvas width="32" height="32" data-designed-key="${key}" aria-hidden="true"></canvas>${label}</span>`).join('')+accentKey
  +(landscapeArt?'':'<span>Each coloured pixel is one species the tile supports. Select a tile to meet them.</span>');
 for(const c of node.querySelectorAll('canvas'))drawDesignedSwatch(c,c.dataset.designedKey);
}
function canvasIndex(e){const rect=canvas.getBoundingClientRect(),px=(e.clientX-rect.left)/rect.width*MAP_W,py=(e.clientY-rect.top)/rect.height*MAP_H;
 if(mapView==='axon')return axonIndex(px,py);
 const x=Math.floor(px/MAP_W*WIDTH),y=Math.floor(py/MAP_H*HEIGHT);return x>=0&&x<WIDTH&&y>=0&&y<HEIGHT?y*WIDTH+x:-1;
}
canvas.onclick=e=>{
 if(dragMoved){dragMoved=false;return}
 if(comparison)return;
 const i=canvasIndex(e);
 if(i>=0)selectTile(i);
 else closeTileMenu();
};
$('#mapViewport').addEventListener('scroll',positionTileMenu,{passive:true});
// Click and hold to drag the landscape around when zoomed in.
let drag=null,dragMoved=false;
$('#mapViewport').addEventListener('pointerdown',e=>{if(e.button!==0||zoom===1||e.target.closest('#tilePopover,button,a,input'))return;const v=$('#mapViewport');drag={x:e.clientX,y:e.clientY,left:v.scrollLeft,top:v.scrollTop};dragMoved=false});
window.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!dragMoved&&Math.hypot(dx,dy)<6)return;dragMoved=true;const v=$('#mapViewport');v.scrollLeft=drag.left-dx;v.scrollTop=drag.top-dy;v.classList.add('dragging')});
window.addEventListener('pointerup',()=>{drag=null;$('#mapViewport').classList.remove('dragging')});
// Menu items that stand in for the header buttons, and close the menu after a choice.
document.querySelectorAll('[data-proxy]').forEach(b=>b.onclick=()=>$(b.dataset.proxy).click());
$('#gameMenu').addEventListener('click',e=>{if(e.target.closest('.hud-menu-buttons button'))$('#gameMenu').open=false});
$('#closeTilePopover').onclick=()=>comparison?returnFromPreview():closeTileMenu({focus:true});
$('#previewDetails').addEventListener('toggle',positionTileMenu);
document.addEventListener('pointerdown',event=>{
 for(const menu of ['#gameMenu','#mapLayers']){
  const details=$(menu);
  if(details.open&&!details.contains(event.target))details.open=false;
 }
});
document.addEventListener('pointerdown',e=>{
 if(tileMenuOpen&&!comparison&&!e.target.closest('#tilePopover,#board,.map-toolbar'))closeTileMenu();
});
canvas.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
 e.preventDefault();
 if(comparison){$('#previewTitle').focus({preventScroll:true});return}
 let i=selected<0?15*WIDTH+18:selected;
 const x=i%WIDTH,y=Math.floor(i/WIDTH);
 if(e.key==='ArrowLeft'&&x>0)i--;
 if(e.key==='ArrowRight'&&x<WIDTH-1)i++;
 if(e.key==='ArrowUp'&&y>0)i-=WIDTH;
 if(e.key==='ArrowDown'&&y<HEIGHT-1)i+=WIDTH;
 const confirm=e.key==='Enter'||e.key===' ';
 if(confirm){
  selectTile(i,{focus:true,center:true});
 }else{
  selectTile(i,{menu:false});
  const viewport=$('#mapViewport').getBoundingClientRect(),map=canvas.getBoundingClientRect(),point=tilePoint(i);
  const px=map.left+point.x*map.width/MAP_W,py=map.top+point.y*map.height/MAP_H;
  if(px<viewport.left||px>viewport.right||py<viewport.top||py>viewport.bottom)centerSelectedTile();
 }
};
function locateTile(test){
 const cells=world.tiles.flatMap((t,i)=>test(t)?[i]:[]);
 if(cells.length)selectTile(cells.find(i=>i>selected)??cells[0],{center:true,focus:true});
}
function nutriaMarsh(tile){return tile.type==='marsh'&&tile.nutria}
$('#locateInvasive').onclick=()=>locateTile(world.forecast.type==='nutria-bank'?nutriaMarsh:t=>t.hyacinth||t.nutria);
$('#startOutbreakClock').onclick=()=>{
 setRunning(true);
 $('#playPause').focus({preventScroll:true});
};
$('#locateDamage').onclick=()=>locateTile(t=>t.type==='developed'&&t.damaged);
$('#locateProposal').onclick=e=>openPreview({kind:'proposal',title:'Data center preview'},
 {anchor:world.forecast.site[0],trigger:e.currentTarget});
$('#locateHousing').onclick=()=>{
 closePreview();
 const sites=pendingHousing(world);
 if(sites.length)selectTile(sites.find(i=>i>selected)??sites[0],{center:true,focus:true});
};
$('#previewHousing').onclick=e=>{
 const [site]=pendingHousing(world);
 if(site!==undefined)openPreview({kind:'housing',title:'Scheduled housing preview'},{anchor:site,trigger:e.currentTarget});
};
$('#cancelPreview').onclick=returnFromPreview;
$('#commitPreview').onclick=()=>{
 const change=pendingChange;
 if(!change)return;
 takeAction(()=>change.kind==='proposal'?decideDataCenter(world,change.option):performTileAction(world,change.id,change.tile),change.kind==='proposal'?`proposal:${change.option}`:change.id);
};
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
 if(comparison)$('#cancelPreview').click();
 else if(tileMenuOpen)closeTileMenu({focus:true});
 else for(const menu of ['#gameMenu','#mapLayers']){
  const details=$(menu);
  if(details.open){details.open=false;details.querySelector('summary').focus();break}
 }
});
$('#winterPreview').onclick=()=>{
 protectionScenario='winter';refreshProtectionPreview();chooseEcology('protection');
 if(matchMedia('(max-width: 700px)').matches)$('#mapViewport').scrollIntoView({block:'center'});
};
$('#findRestoration').onclick=()=>{
 closePreview();
 void findRestorationSite();
};
$('#hideRestoration').onclick=()=>{clearRestorationFinder();draw();$('#findRestoration').focus({preventScroll:true})};
$('#showEligible').onclick=()=>{
 showEligible=!showEligible;
 $('#showEligible').setAttribute('aria-pressed',String(showEligible));
 $('#showEligible').textContent=showEligible?'Hide eligible tiles':'Show eligible tiles';
 draw();
};
$('#undo').onclick=()=>{
 if(!undoState)return;closePreview();const before=snapshotImpact(world);
 world=restoreAction(undoState,undoAfter,world);lastActionTiles=[];$('.feedback-bar').classList.remove('action-applied');recordImpact(before);undoState=null;undoAfter=null;refreshRisk();save();render();messageStatus('Last action undone. Elapsed time and effort recovery are preserved.');
};
$('#showRisk').onchange=draw;
function setMapView(view){
 mapView=view;
 $('#viewPlan').setAttribute('aria-pressed',String(view==='plan'));$('#viewAxon').setAttribute('aria-pressed',String(view==='axon'));
 document.body.classList.toggle('axon-view',view==='axon');
 syncAxonButtons();draw();renderLegend();positionTileMenu();
}
// The axon draws this season's water unless asked for the winter test or the map 30 years out.
function setAxonMode(mode){axonMode=mode;syncAxonButtons();draw()}
function syncAxonButtons(){
 $('.axon-modes').hidden=mapView!=='axon';$('.rotate-controls').hidden=mapView!=='axon';
 document.querySelectorAll('[data-axon]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.axon===axonMode)));
}
document.body.classList.add('axon-view');syncAxonButtons();syncRailTabs();
$('#viewPlan').onclick=()=>setMapView('plan');
$('#viewAxon').onclick=()=>setMapView('axon');
document.querySelectorAll('[data-axon]').forEach(b=>b.onclick=()=>setAxonMode(b.dataset.axon));

// ---- The rail: this season, the water path for the selected tile, and six readings of the ground ----
// Readings of the world, and of the proposed world while a change is previewed.
function readingState(){
 const proposed=comparison?.proposed??null,sig=designedSignature(world);
 if(readingCache&&readingCache.world===world&&readingCache.sig===sig&&readingCache.comparison===comparison)return readingCache;
 const now=readings(world),after=proposed?readings(proposed):null;
 readingCache={world,sig,comparison,now,after,shown:proposed??world,data:after??now,changed:after?Object.fromEntries(READINGS.map(r=>[r.key,changedTiles(now,after,r.key)])):null};
 return readingCache;
}
function buildReadings(){
 const node=$('#readings');if(node.childElementCount)return;
 node.innerHTML=READINGS.map(r=>`<button class="reading" data-reading="${r.key}" aria-pressed="false" title="${r.about}"><span class="reading-name">${r.name}</span><span class="reading-ramp" style="background:${rampCSS(r.key)}"></span><b class="reading-total"></b></button>`).join('');
 node.querySelectorAll('[data-reading]').forEach(b=>b.onclick=()=>setLens(planReading===b.dataset.reading?'land':b.dataset.reading));
}
// The caption over the main view: what it shows.
function renderViewCaption(info){
 const c=$('#viewCaption'),on=READINGS.find(r=>r.key===planReading);
 if(info)c.innerHTML=`<b>${info.title}</b> <span class="threat">${info.households} household${info.households===1?'':'s'} in the water</span>`;
 else if(on)c.innerHTML=`<b>${on.name}</b>`;
 else{const level=world.forecast?.level;c.innerHTML=Number.isFinite(level)?`<b>This season</b> <span>water at ${levelText(level)}</span>`:''}
 renderLensLegend(on);
}
// The legend in the map's corner follows the lens: a ramp for a reading, the home key in the axon.
function renderLensLegend(on){
 const node=$('#lensLegend'),axon=mapView==='axon';
 const homes=axon?`<span class="lens-homes"><i style="background:${HOME_RISK.now}"></i>Wet this winter<i style="background:${HOME_RISK.later}"></i>Wet within 30 years<i style="background:${HOME_RISK.dry}"></i>Dry for 30 years</span>`:'';
 if(on){
  const ramp=axon&&on.key==='depth'?`linear-gradient(90deg,${[0,.05,.15,.35,.7,1.5].map(depthColour).join(',')})`:rampCSS(on.key);
  const ends=axon&&on.key==='depth'?['0 m','1.5 m deep']:on.ends;
  node.innerHTML=`<span class="lens-ramp"><span>${ends[0]}</span><i style="background:${ramp}"></i><span>${ends[1]}</span></span>${on.key==='depth'||on.key==='homes'?homes:''}`;return}
 if(layer==='sediment'){node.innerHTML='<span class="lens-homes"><i style="background:#a8641e"></i>Marsh the river’s sediment reaches</span>';return}
 if(layer==='ecology'){node.innerHTML='<span class="lens-homes"><i style="background:#24877d"></i>Suitable habitat<i style="background:#b27b25"></i>Bird feeding area</span>';return}
 node.innerHTML=homes;
}
function renderRail(){
 if(!world)return;buildReadings();
 const rd=readingState(),shown=rd.shown;
 // D · six readings, each drawn small; the one on the plan is pressed.
 for(const r of READINGS){
  const b=$(`[data-reading="${r.key}"]`),c=b.querySelector('canvas'),before=rd.now.totals[r.key],after=rd.after?.totals[r.key];
  if(c)drawReading(c.getContext('2d'),shown,rd.data,r.key,c.width,c.height,{selected,changed:rd.changed?.[r.key]});
  b.setAttribute('aria-pressed',String(planReading===r.key));
  b.querySelector('.reading-total').textContent=rd.after&&after!==before?`${r.total(before)} → ${after}`:r.total(before);
  b.classList.toggle('moved',Boolean(rd.after&&rd.changed[r.key].length));
 }
 const on=READINGS.find(r=>r.key===planReading);
 $('#readingsCap').textContent=rd.after?'Totals before → after the change you are previewing.':'Each reading counts one thing across the map. Choose one to draw it.';
}
function renderSection(){
 const show=Boolean(world&&selected>=0);$('#sectionStrip').classList.toggle('idle',!show);
 if(!show){if(world){$('#sectionTitle').textContent='Water path';$('#sectionAfterKey').hidden=$('#sectionAfterLabel').hidden=true;
  const c=$('#sectionCanvas');c.getContext('2d').clearRect(0,0,c.width,c.height);
  $('#sectionNote').innerHTML='<p>Select a tile on the plan or the axon to draw how the winter high water reaches it.</p>'}return}
 const proposed=comparison?.proposed??null,sig=designedSignature(world);
 if(!sectionCache||sectionCache.sig!==sig||sectionCache.i!==selected||sectionCache.comparison!==comparison)
  sectionCache={sig,i:selected,comparison,data:sectionData(world,selected,{proposed})};
 const t=world.tiles[selected];
 $('#sectionTitle').textContent=`Water path to ${t.x+1}, ${t.y+1}`;
 $('#sectionAfterKey').hidden=$('#sectionAfterLabel').hidden=!proposed;
 drawSection($('#sectionCanvas'),world,sectionCache.data,{preview:Boolean(proposed)});
 $('#sectionNote').innerHTML=sectionNote(world,sectionCache.data,{preview:Boolean(proposed)}).map(line=>`<p>${line}</p>`).join('');
}
$('#zoomIn').onclick=()=>{zoom=Math.min(ZOOM_MAX,Math.floor(zoom)+1);updateView(true)};
$('#zoomOut').onclick=()=>{zoom=Math.max(1,Math.ceil(zoom)-1);updateView(true)};
// Scroll to zoom about the cursor. Only the canvas's displayed size changes, so nothing redraws.
function zoomAt(next,clientX,clientY){
 next=Math.min(ZOOM_MAX,Math.max(1,next));if(next<1.03)next=1;if(next===zoom)return;
 const viewport=$('#mapViewport'),before=canvas.getBoundingClientRect(),fx=(clientX-before.left)/before.width,fy=(clientY-before.top)/before.height;
 zoom=next;viewport.classList.toggle('zoomed',zoom>1);
 canvas.style.width=`${Math.floor(MAP_W*fitScale*zoom)}px`;canvas.style.marginInline=zoom===1?'auto':'0';
 zoomControls();
 if(zoom===1){viewport.scrollLeft=0;viewport.scrollTop=0}
 else{const after=canvas.getBoundingClientRect();viewport.scrollLeft+=after.left+fx*after.width-clientX;viewport.scrollTop+=after.top+fy*after.height-clientY}
 positionTileMenu();
 clearTimeout(sharpenTimer);sharpenTimer=setTimeout(()=>{if(fitResolution())draw()},140);
}
let sharpenTimer=0;
$('#mapViewport').addEventListener('wheel',e=>{
 if(!world)return;
 if(e.target.closest('#tilePopover'))return;
 e.preventDefault();
 const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);
 zoomAt(zoom*Math.exp(-dy*(e.ctrlKey?0.01:0.0025)),e.clientX,e.clientY);
},{passive:false});
$('#fitMap').onclick=()=>{zoom=1;updateView()};
window.addEventListener('resize',()=>{if(world)updateView()});


// One lens for both views: the landscape, ecology or sediment layer, or one of the six readings.
function setLens(key){
 if(READINGS.some(r=>r.key===key)){planReading=key;layer='land'}else{planReading=null;layer=key==='salt'?'land':key}
 syncLayerButtons();render();
}
$('#lens').onchange=e=>setLens(e.target.value);
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{railTab=b.dataset.tab;syncRailTabs()});
function syncRailTabs(){
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===railTab)));
 document.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==railTab);
}
const turnBy=d=>{rotation=(rotation+d+4)%4;draw();positionTileMenu()};
$('#rotateLeft').onclick=()=>turnBy(-1);$('#rotateRight').onclick=()=>turnBy(1);
$('#reroll').onclick=()=>{$('#seed').value='events-'+Math.floor(Math.random()*999999).toString(36);renderSetup()};
$('#seed').onchange=()=>renderSetup();
$('#start').onclick=async()=>{
 setRunning(false);
 $('#start').disabled=true;
 try{
  if(world)await storeMap(archiveEntry('Previous run'));
 }catch{
  $('#setupSummary').textContent='The previous map could not be archived. Return to it to export a copy.';
  return;
 }finally{
  $('#start').disabled=false;
 }
 lastDeltas={};habitatDeltas={};$('#impactSummary').textContent='The indices update as you act and when the seasons change.';
 const seed=$('#seed').value.trim()||'reed-001';
 world=inheritChosen&&inheritable?inheritWorld(inheritable.world,preserve,seed,selectedRole):createPlaceWorld(preserve,seed,selectedRole);world.runId=crypto.randomUUID();
 inheritChosen=false;setupPreview=null;renderSetup.looked=false;
 selected=-1;undoState=null;undoAfter=null;lastActionTiles=[];$('.feedback-bar').classList.remove('action-applied');
 ensureClock(world);ensureEconomy(world);refreshRisk();save();render();
 messageStatus('Select a tile to see its actions. Press Play when you’re ready to start the clock.');
 if(world.scenario){storyStart(world);save();openPrologue(openBriefing)}else openBriefing();
 $('#play').scrollIntoView({block:'start',behavior:'instant'});
};
$('#openArchive').onclick=()=>void showArchive();
$('#closeArchive').onclick=()=>$('#archiveDialog').close();
$('#archiveSort').onchange=renderArchive;
$('#saveMap').onclick=async()=>{
 const entry=archiveEntry('Checkpoint');
 $('#saveMap').disabled=true;
 try{
  await storeMap(entry);await loadArchive(entry.id);
  $('#archiveStatus').textContent='Checkpoint saved.';
 }catch{
  $('#archiveStatus').textContent='The checkpoint could not be saved. Export the map from the Journal.';
 }finally{
  $('#saveMap').disabled=false;
 }
};
$('#downloadMap').onclick=()=>downloadMap(archiveSelection.world,'barataria-archived-map.json');
$('#inheritMap').onclick=()=>{if(!archiveSelection?.world?.scenario)return;inheritable=archiveSelection;inheritChosen=true;$('#archiveDialog').close();$('#chooseNew').click()};
$('#newIsland').onclick=()=>{closePreview();openDialog('#replaceDialog')};$('#keepPlaying').onclick=()=>$('#replaceDialog').close();$('#chooseNew').onclick=()=>{$('#replaceDialog').close();$('#play').hidden=true;$('#setup').hidden=false;renderSetup();if(!$('#resume')){const b=document.createElement('button');b.id='resume';b.textContent='Return to current landscape';b.onclick=()=>{render();$('#play').scrollIntoView({block:'start',behavior:'instant'})};$('.start-row').append(b)}$('#setup').scrollIntoView({block:'start',behavior:'instant'})};
$('#openJournal').onclick=()=>openDialog('#journalDialog');$('#closeJournal').onclick=()=>$('#journalDialog').close();
$('#openMapKey').onclick=()=>openDialog('#mapKeyDialog');$('#closeMapKey').onclick=()=>$('#mapKeyDialog').close();
$('#rulesButton').onclick=()=>openDialog('#rules');$('#closeRules').onclick=()=>$('#rules').close();
$('#export').onclick=()=>downloadMap(world,'wetland-commons-map.json');
world=readSave();if(world){migrateEffort(world);ensureClock(world);ensureEconomy(world);refreshRisk();render();messageStatus('Welcome back. Your game is paused; press Play when ready. No offline time has elapsed.')}else renderSetup();
updateView();

// Title screen: the role list ends below the title card, whatever its height at this window size.
{const row=$('.title-row');if(row&&'ResizeObserver'in window)new ResizeObserver(()=>document.body.style.setProperty('--title-h',row.offsetHeight+'px')).observe(row)}
