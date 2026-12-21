// What sits over the horizon landscape: the opening, the story cards, the spring review, and the
// menu's panels (journal, map archive, field guide, map key, grants). Every number comes from the model
// and the story modules; this file only arranges them. horizon.mjs passes in `app`, its live state.
import {ROLES,SEASONS,REVIEW_SEASON,PROJECTION_YEARS,stats,landscapeIndices,roleProgress,roleProgressNow,project,absSeason,chronicleEntry,winterFlood,householdsIn,preserveSchedule,termOver} from './island-model.mjs';
import {premise,briefing,almanac as yearStops,reportLines,reviewHeadline,stewardshipStyle,evidence} from './season-dispatch.mjs';
import {prologue,seasonCard,storyStart} from './narrative.mjs';
import {supportSentence,groupSentence,GROUPS} from './support.mjs';
import {drawScene,hasScene} from './event-art.mjs';
import {storeMap,readMaps} from './scenario-archive.mjs';
import {drawField} from './field-view.mjs';
import {ensureEconomy,applyGrant,grantAvailable,grantProgress,GRANTS} from './economy.mjs';
import {READINGS} from './readings.mjs';
import {rampCSS} from './readings-view.mjs';

const $=s=>document.querySelector(s);
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props))if(v!=null)k==='class'?n.className=v:k in n?n[k]=v:n.setAttribute(k,v);n.append(...kids.flat().filter(x=>x!=null&&x!==false));return n};
// A run or archive id. crypto.randomUUID only exists on secure pages (https, localhost), and this
// page may be opened straight from disk, so fall back to random bytes.
export function uid(){
 if(globalThis.crypto?.randomUUID)try{return crypto.randomUUID()}catch{}
 const b=globalThis.crypto?.getRandomValues?crypto.getRandomValues(new Uint8Array(16)):Uint8Array.from({length:16},()=>Math.random()*256|0);
 return [...b].map(x=>x.toString(16).padStart(2,'0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/,'$1-$2-$3-$4-');
}
const seasonName=w=>`${SEASONS[w.season%4]} · Term ${w.generation??1}`;
const SCORE={biodiversity:'Biodiversity',resiliency:'Resiliency',propertyValue:'Property value'};

// ---- Cards: one dialog, filled per use ---------------------------------------------------------
// opts: eyebrow, art {type,state}, body (nodes), wide. buttons: [label, action] pairs; the first is the main one.
export function showCard(title,{eyebrow,art,body=[],wide=false}={},buttons=[['Close']]){
 const d=$('#card');d.classList.toggle('wide',wide);d.oncancel=null;
 $('#cardEyebrow').textContent=eyebrow??'';$('#cardEyebrow').hidden=!eyebrow;
 $('#cardTitle').textContent=title;
 const nodes=[];
 if(art&&hasScene(art.type)){const c=el('canvas',{class:'art','aria-hidden':'true'});drawScene(c,art.type,art.state??{});nodes.push(c)}
 $('#cardBody').replaceChildren(...nodes,...body.filter(Boolean).map(x=>typeof x==='string'?el('p',{},x):x));
 $('#cardButtons').replaceChildren(...buttons.map(([label,go,keep],k)=>{const b=el('button',{class:k?'':'act'},label);b.onclick=()=>{if(!keep)d.close();go?.()};return b}));
 if(!d.open)d.showModal();
 $('#cardButtons button')?.focus({preventScroll:true});d.scrollTop=0;
}
const para=(bold,rest)=>el('p',{},el('b',{},bold),' ',rest);

// ---- The opening -----------------------------------------------------------------------------
// The landscape behind is the preserve for the chosen role, lit gold where that role could act today.
const HINT={
 ecologist:'Gold on the land is where you could work today. Marsh beside open water drowns when no sediment reaches it, so choose where you restore with 30 years in mind.',
 planner:'Gold on the land is where you could act today. The winter water reaches the low streets outside the federal levee, and it will reach further in 30 years if nobody acts.',
 developer:'Gold on the land is where you could build today. A home only counts if the winter water still misses it 30 years from now.'
};
// handedOver: the map a review just handed over. The new term starts from it unless the player picks the preserve today.
export function opening(app,handedOver=null){
 const box=$('#opening');let role=app.role,from=handedOver,inheritable=handedOver;
 document.body.classList.add('opening');box.hidden=false;
 const render=()=>{
  const saved=app.saved();
  $('#roles').replaceChildren(...Object.entries(ROLES).map(([id,r])=>{
   const b=el('button',{class:'role','aria-pressed':String(id===role)},el('b',{},r.name),el('span',{},r.goal));
   b.onclick=()=>{role=id;app.preview(role,seed(),from);render();$('#roles [aria-pressed=true]').focus()};return b}));
  $('#setupGoal').textContent=premise(role);$('#setupHint').textContent=HINT[role];
  const c=inheritable&&chronicleEntry(inheritable.world);
  $('#startFrom').hidden=!c;
  if(c)$('#startFrom').replaceChildren(el('p',{class:'eyebrow'},'Start from'),...[[false,'The preserve today','NOAA 2021 land cover, as it was mapped'],[true,`As term ${c.generation} left it`,`${c.role} · charter ${c.progress} of ${c.target} · ${c.marsh} marsh`]].map(([inherit,name,sub])=>{
   const b=el('button',{'aria-pressed':String(Boolean(from)===inherit)},el('b',{},name),el('small',{},sub));b.onclick=()=>{from=inherit?inheritable:null;app.preview(role,seed(),from);render()};return b}));
  $('#resume').hidden=!saved;
  if(saved)$('#resume').textContent=`Continue as the ${ROLES[saved.role]?.name??'steward'} · ${seasonName(saved)}`;
 };
 const seed=()=>$('#seed').value.trim()||'reed-001';
 $('#seed').onchange=()=>app.preview(role,seed(),from);
 $('#reroll').onclick=()=>{$('#seed').value=`reed-${Math.floor(Math.random()*900+100)}`;app.preview(role,seed(),from)};
 const close=()=>{box.hidden=true;document.body.classList.remove('opening');app.relayout()};
 $('#begin').onclick=()=>{close();app.begin(role,seed(),from)};
 $('#resume').onclick=()=>{close();app.resume()};
 app.preview(role,seed(),from);render();$('#begin').focus();
 // A run that reached its spring review can be carried on by the next one.
 readMaps().then(maps=>{if(handedOver)return;inheritable=maps.filter(e=>e.world?.scenario&&e.world.placeId==='preserve'&&e.world.season>=REVIEW_SEASON).sort((a,b)=>b.date-a.date)[0]??null;render()}).catch(()=>{});
}

// ---- The story: prologue, charter, the card that opens each season ------------------------------
// The whole story on one page, in three short beats that fade in one after another: the place and its
// levees, who stands outside the line, and the year ahead. One button goes on to the charter.
const BEATS=[['The place',0,3],['Outside the line',3,5],['Your term',5,Infinity]];
export function openPrologue(w,then){
 const p=prologue(w),note=el('p',{class:'note'},p.note);
 const beats=BEATS.map(([head,from,to],k)=>el('section',{class:'beat',style:`--k:${k}`},el('h3',{},head),el('p',{},p.lines.slice(from,to).join(' '))));
 const go=()=>{$('#card').close();then()};
 showCard(p.title,{eyebrow:'Barataria, Louisiana',wide:true,art:{type:'storm',state:{outside:Math.ceil((w.story?.households??6)/5)}},body:[el('div',{class:'beats'},beats),note]},[['Read your charter',go,true],['Skip',then]]);
 $('#card').oncancel=e=>{e.preventDefault();go()};
}
export function openCharter(w,then){
 const role=ROLES[w.role];
 const schedule=w.scenario?preserveSchedule(w):null;
 const almanac=el('ol',{class:'almanac'},yearStops(schedule??undefined).map(s=>el('li',{class:s.season===w.season?'now':''},el('b',{},s.label),el('span',{},s.event))));
 const before=w.chronicle?.length?`This is term ${w.generation}. You inherit the map as term ${w.generation-1} left it. Your charter counts only what happens from here.`:null;
 showCard(premise(w.role),{eyebrow:`Your charter · ${role.name}`,art:seasonCard(w).art,body:[briefing(w.role,schedule),before,almanac]},[['Begin',then]]);
}
// After End season: what happened, then the card for the season that opens.
export function openSeason(w,{onContinue}){
 const r=reportLines(w.lastEvent),c=seasonCard(w),news=w.familyNews??[];
 const lines=el('ul',{class:'lines'},c.lines.map(line=>el('li',{},line)));
 const voice=c.voice&&el('blockquote',{},el('p',{},c.voice.text),el('cite',{},c.voice.who));
 const more=news.length>1?el('p',{class:'note'},`${news.length} families have news this season. The Journal lists them.`):null;
 showCard(c.title,{eyebrow:c.place,art:c.art,body:[r.title&&para(`${r.title}.`,r.lines.join(' ')),lines,voice,more,c.ahead&&para('Ahead:',c.ahead)]},[['Continue',onContinue]]);
}
export function openRemoval(w,{again}){
 void storeMap(archiveEntry(w,'Replaced')).catch(()=>{});
 showCard('The parish has appointed someone else.',{eyebrow:`The parish hall · ${seasonName(w)}`,art:{type:'removed'},body:[supportSentence(w),...GROUPS.map(g=>groupSentence(w,g.id)),(w.familyNews??[])[0]?.text]},[['Start a new term',again],['Look at the map']]);
}
export function openReview(w,{handOver,archive}){
 const role=ROLES[w.role],s=stats(w),indices=landscapeIndices(w,s),progress=Math.max(0,roleProgress(w,s,indices)),future=project(w);
 const v=reviewHeadline({progress,target:role.target,damaged:s.damaged,goal:role.goal}),style=stewardshipStyle(w.playLog??[]);
 const entry=archiveEntry(w,'Spring review');void storeMap(entry).catch(()=>{});
 const table=el('table',{class:'compare'},el('thead',{},el('tr',{},el('th'),el('th',{},'Now'),el('th',{},`In ${PROJECTION_YEARS} years`))),el('tbody',{},
  el('tr',{},el('th',{},'Marsh'),el('td',{},`${s.marsh} tiles`),el('td',{},`${future.marsh} tiles`)),
  el('tr',{},el('th',{},'Households in winter water'),el('td',{},String(householdsIn(w,winterFlood(w).exposed))),el('td',{},String(future.households))),
  el('tr',{},el('th',{},'Your charter'),el('td',{},`${Math.max(0,roleProgressNow(w,s,indices))}`),el('td',{class:progress>=role.target?'good':'bad'},`${progress} of ${role.target}`))));
 showCard(v.headline,{eyebrow:`Spring review · ${role.name}`,wide:true,body:[v.sub,table,para('Support.',supportSentence(w)),el('ul',{class:'lines'},GROUPS.map(g=>el('li',{},groupSentence(w,g.id)))),
  para(`${style.name}.`,style.line),el('p',{class:'note'},`${evidence('review')} The map is saved to the archive.`)]},
  [['Hand over the preserve',handOver],['Compare in the map archive',()=>archive(entry.id)],['Look at the map']]);
}

// ---- The archive ------------------------------------------------------------------------------
function archiveEntry(w,kind){
 const s=stats(w),indices=landscapeIndices(w,s),role=ROLES[w.role];
 return {id:kind==='Spring review'?`${w.runId}-review`:uid(),date:Date.now(),kind,name:'Barataria Preserve',role:role.name,seed:w.seed,season:seasonName(w),scores:indices,
  charter:`${Math.max(0,roleProgress(w,s,indices))} / ${role.target}`,funds:w.funds,marsh:s.marsh,forest:s.forest,homes:s.homes,damaged:s.damaged,world:structuredClone(w)};
}
export async function openArchive(app,focusId){
 const list=el('div',{class:'archive-list'}),detail=el('div',{class:'archive-detail'}),status=el('p',{class:'note'},'Loading saved maps…');
 const saveButton=el('button',{},'Save the current map');
 saveButton.onclick=async()=>{saveButton.disabled=true;await storeMap(archiveEntry(app.world,'Checkpoint')).catch(()=>{});fill()};
 showCard('Map archive',{eyebrow:'Saved in this browser',wide:true,body:[app.world?saveButton:null,status,el('div',{class:'archive'},list,detail)]});
 let picked=focusId;
 async function fill(){
  let maps=[];try{maps=(await readMaps()).sort((a,b)=>b.date-a.date)}catch{status.textContent='The archive could not be opened in this browser.';return}
  status.textContent=maps.length?'Each score starts at 100 on that map’s own starting terrain.':'No saved maps yet. Save one here, or finish a spring review.';
  picked=maps.some(m=>m.id===picked)?picked:maps[0]?.id;
  list.replaceChildren(...maps.map(m=>{const b=el('button',{'aria-pressed':String(m.id===picked)},el('b',{},`${m.role} · ${m.kind}`),el('small',{},`${m.season} · charter ${m.charter}`));b.onclick=()=>{picked=m.id;fill()};return b}));
  const m=maps.find(x=>x.id===picked);if(!m){detail.replaceChildren();return}
  const map=el('canvas',{width:576,height:480,role:'img','aria-label':`The map saved at ${m.season}`});drawField(map.getContext('2d'),m.world,576,480,{showRisk:false});
  const carry=m.world?.scenario&&m.world.season>=REVIEW_SEASON?el('p',{class:'note'},'A new term can start from this map: choose “As term … left it” when you pick a role.'):null;
  detail.replaceChildren(map,el('p',{},`Charter ${m.charter} · ${m.funds} funds · ${m.marsh} marsh · ${m.homes} homes undamaged · ${m.damaged} damaged`),el('p',{class:'note'},Object.entries(SCORE).map(([k,label])=>`${label} ${m.scores?.[k]??'–'}`).join(' · ')),carry);
 }
 fill();
}

// ---- Journal, grants, field guide, map key -------------------------------------------------------
export function openJournal(app){
 const w=app.world,s=stats(w),indices=landscapeIndices(w,s);
 const scores=el('dl',{class:'scores'},Object.entries(SCORE).flatMap(([k,label])=>[el('dt',{},label),el('dd',{},String(indices[k]))]));
 const log=el('ul',{class:'lines'},[...w.log].slice(0,12).map(e=>el('li',{},el('b',{},`${SEASONS[e.season%4]}.`),' ',e.text)));
 const news=(w.familyNews??[]).map(n=>n.text);
 const out=el('button',{},'Export this landscape');
 out.onclick=()=>{const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(w)],{type:'application/json'})),download:`barataria-${w.seed}-${seasonName(w).replace(/\W+/g,'-').toLowerCase()}.json`});a.click();URL.revokeObjectURL(a.href)};
 showCard('The seasonal journal',{eyebrow:seasonName(w),wide:true,body:[para('Support.',supportSentence(w)),el('p',{class:'note'},'Indices start at 100 on the source map.'),scores,news.length&&el('h3',{},'The families this season'),news.length&&el('ul',{class:'lines'},news.map(t=>el('li',{},t))),el('h3',{},'What has happened'),log,out]});
}
export function openGrants(app){
 const w=app.world,e=ensureEconomy(w),g=e.activeGrant,key={ecologist:'wetland',planner:'resilience'}[w.role],can=Boolean(key&&grantAvailable(w)&&!termOver(w));
 const left=4-w.season%4;
 const choices=Object.entries(GRANTS).filter(([k])=>k===key).map(([k,grant])=>{
  const b=el('button',{class:'grant',disabled:!can},el('b',{},grant.name),el('span',{},grant.description),el('small',{},'6 funds now · 8 on completion · reviewed after 4 seasons'));
  b.onclick=()=>{const r=applyGrant(w,k);app.changed(r.message,r.ok);openGrants(app)};return b});
 const status=g?`${GRANTS[g.key].name}: ${g.tiles.length} project tiles tracked, ${grantProgress(w)} of 3 qualify. Reviewed in ${Math.max(0,g.deadline-w.season)} seasons. Keep the qualifying tiles intact for the completion payment.`
  :!key?`The ${ROLES[w.role].name} has no grant programme. Funds come from local taxes and the state.`
  :termOver(w)?'Your term is over. No applications are open.':can?'One application is open this term. Choose a commitment; 6 funds arrive at once.':'This term’s application has been used.';
 const earn={developer:'New homes that stay dry add up to 4 a season, and a data center you build adds 24 when it is committed.'}[w.role]??'';
 showCard('Funds and effort',{eyebrow:'Public funding · game policy',body:[
  para('Two budgets.',`Effort is your team’s time. It refills at the end of every season, and nothing else adds to it. Funds pay for materials and land. They carry over, and only grow when money comes in. You have ${w.funds} fund${w.funds===1?"":"s"} now.`),
  para('Where funds come from.',`Local taxes add 3 every season, less for empty lots and lost fisheries. The state adds 12 every spring (in ${left} season${left===1?'':'s'}). ${earn}`.trim()),
  el('h3',{},'Grants'),status,...choices,el('p',{class:'note'},'Grant terms and allocations are invented for the game. Only work done after applying counts.')]});
}
export function openGuide(){
 const t=$('#guideText').content.cloneNode(true);
 showCard('Barataria field guide',{eyebrow:'How the preserve works',wide:true,body:[...t.children]});
}
export function openKey(app){
 const rows=[['gold','Gold light','Where you can act, with Show where I can act'],['stake','Stakes','A proposed data center or a housing parcel marked this season'],['water','Pale water over marsh','Water standing on wetland, which is meant to flood'],['deep','Dark water over land','Water on ground that should be dry'],['levee','Green bank with a path','An engineered levee: the only thing that holds water back']];
 const key=el('dl',{class:'key'},rows.flatMap(([k,name,what])=>[el('dt',{},el('i',{class:k}),name),el('dd',{},what)]));
 const lenses=el('dl',{class:'key'},READINGS.flatMap(r=>[el('dt',{},el('i',{style:`background:${rampCSS(r.key)}`}),r.name),el('dd',{},r.about)]));
 showCard('Map key and sources',{eyebrow:'Reading the landscape',wide:true,body:[key,el('h3',{},'Lenses'),lenses,el('p',{class:'note'},'Terrain: NOAA C-CAP 2021 and Census water 2025. Defenses: USACE snapshot. Each tile is about 309 m across. Trees, reeds and houses stand for land-cover patches, not surveyed objects. Elevation, salt, events and the effects of actions are game settings. The plan view shows the same tiles from above, north at the top.')]});
}

// ---- The lens legend, in the corner ------------------------------------------------------------
import {ECOLOGY_SPECIES} from './ecology.mjs';
const swatch=c=>el('i',{class:'swatch',style:`background:${c}`});
const keyLine=(c,text)=>el('p',{class:'key-line'},swatch(c),text);
export function legend(lens,scene,{species,setSpecies}){
 const box=$('#legend');box.hidden=!lens||lens==='land';if(box.hidden)return;
 if(scene.reading){const r=READINGS.find(x=>x.key===lens),data=scene.reading;
  box.replaceChildren(el('b',{},r.name),el('span',{class:'ramp',style:`background:${rampCSS(r.key)}`}),el('span',{class:'ends'},el('small',{},r.ends[0]),el('small',{},r.ends[1])),el('p',{},r.total(data.totals[lens])),el('p',{class:'about'},r.about));return}
 if(scene.sediment){const s=scene.sediment;
  box.replaceChildren(el('b',{},'Sediment'),keyLine('#a8641e',`${s.reach.length} marsh tiles the river’s sediment reaches. They hold.`),keyLine('#ff4f5e',`${s.starved.length} starved marsh tiles at the open-water edge. Some drown each season.`),
   el('p',{class:'about'},s.diversion?'Sediment spreads through water, marsh and mud, never across a levee.':'No diversion is open: the river is leveed off, so no sediment reaches the preserve.'));return}
 if(scene.ecology){const e=scene.ecology,pick=el('select',{'aria-label':'Habitat shown'},Object.entries(ECOLOGY_SPECIES).map(([k,name])=>el('option',{value:k,selected:k===species},name)));
  pick.onchange=()=>setSpecies(pick.value);
  const count=k=>e.masks.filter(m=>m[k]).length;
  const lines=species==='protection'?[keyLine('#24877d','Marsh'),keyLine('#497cbd',`${e.protection?.protectedTiles.length??0} tiles the marsh keeps out of this season’s water`)]
   :species==='foodweb'?[keyLine('#24877d',`${e.shrimpCount} shrimp nursery tiles`),keyLine('#e0a530',`${e.feedingCount} wading-bird feeding areas they support`)]
   :species==='feeding'?[keyLine('#e0a530',`${e.feedingCount} wading-bird feeding areas`)]:[keyLine('#24877d',`${count(species)} suitable tiles`)];
  box.replaceChildren(el('b',{},'Ecology'),pick,...lines,el('p',{class:'about'},'Suitable habitat, not animal counts. A marsh tile without nutria feeds wading birds when 3 shrimp nursery tiles are within reach.'))}
}
export {storyStart};
