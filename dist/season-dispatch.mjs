// Presentation layer for the four-season scenario: premise, calendar, season reports and the spring review.
// It reads game state; it never changes the rules in island-model.mjs.

// The scenario year. Each stop names what resolves when that season ends.
// The year's stops, from the schedule the model deals from the seed (preserveSchedule).
const STOP={'nutria-bank':'Nutria graze','hyacinth-bloom':'Hyacinth bloom','data-center':'Data center',tide:'High water'};
const SEASON_LABEL=['Spring','Summer','Autumn','Winter','Spring'];
export function almanac(schedule=['nutria-bank','data-center','tide']){
 return [...schedule.map((kind,season)=>({season,label:SEASON_LABEL[season],event:kind==='tide'&&season===1?'Tropical storm':STOP[kind]})),
  {season:3,label:'Winter',event:'Last repairs'},{season:4,label:'Spring',event:'Review'}];
}
export const ALMANAC=almanac();

export const ONE_RULE='Water connects everything here. Marsh slows it, levees stop it, and homes sit in its path. Every action draws on one effort reserve that refills slowly, so you cannot do everything.';

export function premise(role){
 return {
  ecologist:'Restore 8 marsh tiles that will still be standing 30 years from now.',
  planner:'Keep 8 more of today’s households safe 30 years from now than if nobody acted.',
  developer:'Build 10 new homes that will still be dry 30 years from now.'
 }[role]??'Steward this landscape through your term.';
}

const WHAT={
 'nutria-bank':'nutria graze the marsh',
 'hyacinth-bloom':'water hyacinth mats the fresh water',
 'data-center':'a data center is decided',
 tide:'high water tests the developed edge'
};
const WHEN=['at the end of spring','in summer','at the end of autumn'];
// schedule: the model's preserveSchedule(world). Without one (before a run is dealt), the year is described in general.
export function briefing(role,schedule=null){
 const year=schedule
  ?schedule.map((kind,season)=>`${kind==='tide'&&season===1?'a tropical storm surge tests the developed edge':WHAT[kind]} ${kind==='data-center'?WHEN[season].replace('at the end of','by the end of'):WHEN[season]}`)
  :null;
 const told=year?`${year[0][0].toUpperCase()}${year[0].slice(1)}, ${year[1]}, and ${year[2]}.`
  :'Each term deals the same three trials in a different order: an invasive outbreak, a data center decision and a high-water test.';
 return `You have four seasons at Barataria Preserve. ${told} Spring brings the review, and the review looks 30 years ahead: your charter is judged on that future map.`;
}

// Honest footnotes: what is sourced and what is a game setting, shown where the event lands.
const EVIDENCE={
 'nutria-bank':'Nutria are an introduced rodent documented at the Preserve (National Park Service). Outbreak size and grazing timing are game settings.',
 nutria:'Nutria are documented at the Preserve (National Park Service). Where and when they appear is a game setting.',
 'hyacinth-bloom':'Water hyacinth is an invasive floating plant documented in the Preserve’s bayous (National Park Service). Where the mats appear, and that they grow only in the water this map marks as fresh, are game settings.',
 hyacinth:'Water hyacinth is an invasive floating plant in Louisiana waterways. Its arrival and spread rates here are game settings.',
 'data-center':'The data center is a fictional proposal. Its footprint sits on real NOAA C-CAP 2021 land-cover tiles beside existing development.',
 tide:'Levee lines come from a USACE snapshot and terrain from NOAA C-CAP 2021. Marsh slowing a surge is documented, though by how much varies widely; here the water level, elevations and loss rates are game assumptions, not a flood forecast.',
 rain:'Terrain and water bodies are sourced (NOAA, Census). Rain levels and how far water spreads are game assumptions.',
 review:'Every index starts at 100 on this map before events. Higher is better; the numbers are game points.',
 quiet:'Terrain is sourced. Season events are game settings.'
};
export function evidence(type){return EVIDENCE[type]??EVIDENCE.quiet}

// world.lastEvent is a run of sentences; the first carries the event name.
export function reportLines(lastEvent=''){
 const [head,...rest]=String(lastEvent).split(/:\s/);
 const body=rest.join(': ');
 return {title:body?head:'The season turned',lines:(body||head).split(/(?<=\.)\s+/).map(s=>s.trim()).filter(Boolean)};
}

const STYLES={
 restore:['Marsh Builder','You answered most problems by growing new ground.'],
 clear:['Invasive Hunter','You spent your term pulling out what did not belong.'],
 protect:['Parcel Guardian','You kept the developer’s plans off the forest.'],
 reinforce:['Wall Builder','You met the water with levees.'],
 remove:['River Opener','You took walls down and let the water spread out.'],
 retrofit:['Home Raiser','You lifted what was already there instead of walling it off.'],
 repair:['Fixer','You kept putting things back together.'],
 build:['Builder','You put new homes on the ground.']
};
// actions: [{id, season, late}] recorded by the app after successful tile actions and project decisions.
export function stewardshipStyle(actions=[]){
 const count={};for(const a of actions)count[a.id]=(count[a.id]??0)+1;
 const ranked=Object.entries(count).filter(([id])=>STYLES[id]).sort((a,b)=>b[1]-a[1]);
 const late=actions.filter(a=>a.late).length;
 const facts=[`${actions.length} action${actions.length===1?'':'s'}`];
 if(ranked.length)facts.push(`most often: ${STYLES[ranked[0][0]][0].toLowerCase()} work (${ranked[0][1]})`);
 if(late)facts.push(`${late} in the last 15 seconds of a season`);
 let style;
 if(actions.some(a=>a.id==='proposal:decline'))style=['Gatekeeper','When the data center came, you said no.'];
 else if(actions.length<3)style=['Light Touch','You let the landscape do most of the work.'];
 else if(late/actions.length>=.5)style=['Deadline Diver','Most of your work happened just before the season turned.'];
 else style=ranked.length?STYLES[ranked[0][0]]:['Steady Hand','No single tool defined your term.'];
 return {name:style[0],line:style[1],facts};
}

export function reviewHeadline({progress,target,damaged,goal}){
 const met=progress>=target;
 if(met&&!damaged)return {headline:'The review board has nothing to add.',sub:`Charter met: ${goal}`};
 if(met)return {headline:'Charter met. The flood repairs are still on the table.',sub:`${damaged} developed tile${damaged===1?' is':'s are'} still damaged.`};
 if(progress>0)return {headline:`Partway there: ${progress} of ${target}.`,sub:`The charter asked you to ${goal.charAt(0).toLowerCase()}${goal.slice(1)}`};
 return {headline:'The charter came back blank.',sub:`It asked you to ${goal.charAt(0).toLowerCase()}${goal.slice(1)}`};
}
