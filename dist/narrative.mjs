// The story layer: a prologue for a new run, and a card at the start of each season.
// Every number comes from the model; the places and storms named are real, the families and
// their words are invented. This module only reads the world (it records one baseline, story).
import {stats,floodOutlook,householdsIn,WINTER_LEVEL,SEASONS,REVIEW_SEASON,PROJECTION_YEARS,roleDefinition,roleProgress,landscapeIndices,absSeason,depthText,marshHelped} from './island-model.mjs';
import {plural,sinceLabel,ordinal} from './families.mjs';
import {trustSentence,ensureTrust} from './trust.mjs';

const plain=(n,one,many=`${one}s`)=>`${n} ${n===1?one:many}`;

// Households standing in the winter high-water test today: all of them sit outside the federal levee.
export function outsideTheLine(w){
 const homes=floodOutlook(w,WINTER_LEVEL).risk.filter(i=>w.tiles[i].type==='developed'&&!w.tiles[i].dataCenter);
 return {homes:homes.length,households:householdsIn(w,homes,{established:true})};
}

// The run's starting point, kept so later cards can say "down from" or "since spring".
export function storyStart(w){
 if(!w.story)w.story={households:outsideTheLine(w).households,marsh:stats(w).marsh,from:absSeason(w,0)};
 return w.story;
}

const ROLE_LINE={
 ecologist:'You are the parish’s restoration ecologist, for one year. Your work is the marsh; the families outside the line will judge you anyway.',
 planner:'You are the parish’s resiliency planner, for one year.',
 developer:'You build homes here. You have one year to show the parish it can still be done.'
};

export function prologue(w){
 const start=storyStart(w);
 const outside=start.households
  ?`Inside the line, homes stay dry in a hard winter. Outside it, on the old ridges of Crown Point and Barataria, ${plain(start.households,'household')} would stand in the water.`
  :'Inside the line, homes stay dry in a hard winter. Outside it, on the old ridges of Crown Point and Barataria, the water reaches the steps.';
 return {
  title:'The line',
  lines:[
   'Barataria, Louisiana. South of New Orleans, the land is sinking and the Gulf is coming in.',
   'After Hurricane Katrina, the Army Corps of Engineers closed a federal levee around the West Bank suburbs.',
   'In 2021, Hurricane Ida’s surge came over the lower, local levees of Jean Lafitte and Barataria.',
   outside,
   `Between those homes and the Gulf, ${plain(start.marsh,'tile')} of marsh slow the water. The marsh is drowning, a few tiles every season, because the levees keep the river’s mud out.`,
   ROLE_LINE[w.role]??'You have one year here.',
   'The families outside the line will be watching. If they stop trusting you, the parish will replace you.',
   `In spring the parish will hear you, and judge your work on the map as it will be ${PROJECTION_YEARS} years from now.`
  ],
  note:w.generation>1
   ?`This is run ${w.generation}: the preserve is as run ${w.generation-1} left it. The places and storms are real; the households, numbers and rules are the game’s.`
   :'The places and storms are real. The households, numbers and rules are the game’s.'
 };
}

// Where each season's coming event lands.
const PLACE={
 'data-center':'The developed edge',
 tide:'The ridge road, outside the line',
 review:'The parish hall'
};

// One line from a family, from what happened to them last season. None if nothing did.
const PRIORITY={selling:0,flooded:1,'sold-outside':2};
export function familyVoice(w){
 const news=[...(w.familyNews??[])].sort((a,b)=>(PRIORITY[a.what]??9)-(PRIORITY[b.what]??9));
 for(const n of news){
  const t=w.tiles[n.i],f=t?.family;if(!f)continue;
  const who=`The ${plural(f.name)}, ${sinceLabel(f)}`;
  const flood=[...f.history].reverse().find(h=>h.what==='flooded');
  const cause=flood?.cause,last=f.history.at(-1);
  let text;
  if(n.what==='sold-outside')text='We sold. Somebody from out of town is raising the house for people we’ve never met.';
  else if(cause?.deeper!=null)text=`The water came in ${depthText(cause.deeper)} higher than it should have. That fill went up next door this year.`;
  else if(cause)text='Our street never flooded. Then they filled the lot next door.';
  else if(n.what==='selling'&&last?.why==='unrepaired')text='We waited all season for repairs. Nobody came, so we’re selling.';
  else if(f.floods>=2)text=`That’s the ${ordinal(f.floods)} time. We can’t keep tearing out the floors.`;
  else if(n.what==='selling')text='We can’t do another winter like that. The house is for sale.';
  else text='It came up over the step. We’re waiting on someone to fix the floor.';
  return {text,who};
 }
 return null;
}

// For the Ecologist: what the marsh they planted does for the families' water, measured, not assumed.
export function ecologistReach(w){
 const {planted,homes}=marshHelped(w);
 if(!planted)return 'Nothing in your charter reaches the families’ water this year.';
 if(!homes.length)return `The ${plain(planted,'tile')} of marsh you planted ${planted===1?'lowers':'lower'} no one’s water this year: the surge goes around ${planted===1?'it':'them'}.`;
 return `The marsh you planted lowers the winter water at ${plain(homes.length,'home')}. The families have not noticed yet.`;
}

// The card that opens a season, in plain sentences. Seasons 1 to REVIEW_SEASON of a scenario run.
export function seasonCard(w){
 const start=storyStart(w),s=stats(w),now=outsideTheLine(w);
 const role=roleDefinition(w.role),progress=Math.max(0,roleProgress(w,s,landscapeIndices(w,s)));
 const left=REVIEW_SEASON-w.season,sinceWhen=w.generation>1?'since you took over':'since spring';
 const lost=start.marsh-s.marsh;
 const gone=w.tiles.filter(t=>t.family&&['sold-outside','sold-developer','bought-out'].includes(t.family.status)&&t.family.history.some(h=>h.season>=start.from-1)).length;
 const flooded=w.tiles.filter(t=>t.family?.history.some(h=>h.what==='flooded'&&h.season>=start.from-1)).length;
 const selling=w.tiles.filter(t=>t.family?.status==='selling').length;
 const lines=[
  lost>0?`${plain(lost,'marsh tile')} ${lost===1?'has':'have'} drowned ${sinceWhen}.`:lost<0?`The marsh has grown by ${plain(-lost,'tile')} ${sinceWhen}.`:`The marsh has held ${sinceWhen}.`,
  `${now.households?`${plain(now.households,'household')} would stand`:'No household would stand'} in the winter water today${now.households<start.households?`, down from ${start.households}`:now.households>start.households?`, up from ${start.households}`:''}.`,
  [gone?`${plain(gone,'family','families')} ${gone===1?'has':'have'} sold or moved away`:flooded?`${plain(flooded,'family','families')} ${flooded===1?'has':'have'} flooded`:'No family has flooded or left yet',
   selling?`${selling} ${selling===1?'house is':'houses are'} for sale`:gone||!flooded?'':'none has left yet'].filter(Boolean).join('; ')+'.',
  trustSentence(w),
  ...(w.role==='ecologist'?[ecologistReach(w)]:[]),
  `Your charter stands at ${progress} of ${role.target}, counted ${PROJECTION_YEARS} years out.`,
  left===1?'One season until the parish hears you.':`${left} seasons until the parish hears you.`
 ];
 return {
  title:`${SEASONS[w.season%4]} · Year ${Math.floor(absSeason(w)/4)+1}`,
  place:PLACE[w.forecast?.type]??'Barataria Preserve',
  ahead:w.forecast?.name??'',
  lines,
  voice:familyVoice(w),
  // The scene for event-art.mjs: the houses, the for-sale signs, the water, and who still comes to the hall.
  art:{type:w.forecast?.type,state:{homes:now.homes,selling,level:Math.min(1,.4+Math.max(0,lost)/80),people:ensureTrust(w).value}}
 };
}
