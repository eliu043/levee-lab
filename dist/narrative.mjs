// The story layer: a prologue for a new run, and a card at the start of each season.
// Every number comes from the model; the places and storms named are real, the families and
// their words are invented. This module only reads the world (it records one baseline, story).
import {stats,floodOutlook,householdsIn,WINTER_LEVEL,SEASONS,REVIEW_SEASON,PROJECTION_YEARS,roleDefinition,roleProgress,landscapeIndices,absSeason,depthText,marshHelped} from './island-model.mjs';
import {plural,sinceLabel,ordinal} from './families.mjs';
import {supportSentence,supportTotal} from './support.mjs';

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
 ecologist:'You are the parish’s restoration ecologist, appointed for one term. Your work is the marsh. The fishing families will measure you by it, and the families outside the line by the water at their own doors.',
 planner:'You are the parish’s resiliency planner, appointed for one term to decide where the water may go and who it may reach.',
 developer:'You build homes in the parish. You have one term to show that new houses can still stand on this ground.'
};

export function prologue(w){
 const start=storyStart(w);
 const outside=start.households
  ?`Inside the line, homes stay dry through a hard winter. Outside it, on the old natural ridges of Crown Point and Barataria, ${plain(start.households,'household')} would stand in the water.`
  :'Inside the line, homes stay dry through a hard winter. Outside it, on the old natural ridges of Crown Point and Barataria, the water reaches the front steps.';
 return {
  title:'The line',
  lines:[
   'Barataria lies south of New Orleans, where the delta is slowly sinking and the Gulf of Mexico reaches a little further inland every year.',
   'After Hurricane Katrina, the Army Corps of Engineers closed a continuous federal levee around the suburbs of the West Bank.',
   'In 2021, the surge of Hurricane Ida overtopped the lower local levees that protect Jean Lafitte and Barataria.',
   outside,
   `Between those homes and the Gulf, ${plain(start.marsh,'tile')} of marsh slow the incoming water. The marsh is drowning a few tiles each season, because the levees that protect the city also keep the river’s sediment from reaching it.`,
   ROLE_LINE[w.role]??'You have one term here.',
   'Your appointment rests on three groups: the families outside the line, the fishing families who work the marsh, and the parish tax base. If they no longer stand behind your work, the parish will appoint someone else.',
   `In spring you will present your work to the parish, which will judge it on the map as it will look ${PROJECTION_YEARS} years from now.`
  ],
  note:w.generation>1
   ?`This is term ${w.generation}: the preserve is as term ${w.generation-1} left it. The places and storms are real; the households, numbers and rules are the game’s.`
   :'The places and storms are real. The households, numbers and rules are the game’s.'
 };
}

// Where each season's coming event lands.
const PLACE={
 'data-center':'The developed edge',
 tide:'The ridge road, outside the line',
 rain:'The ridge road, outside the line',
 'nutria-bank':'The marsh edge',
 nutria:'The marsh edge',
 'hyacinth-bloom':'The fresh ponds',
 hyacinth:'The fresh ponds',
 quiet:'The marsh',
 review:'The parish hall'
};
const AT={'data-center':'at the developed edge',tide:'on the ridge road',rain:'on the ridge road','nutria-bank':'along the marsh edge',nutria:'in the marsh','hyacinth-bloom':'in the fresh ponds',hyacinth:'in the fresh water',review:'at the parish hall'};

// A short site note on one family's house, from what happened to it last season. None if nothing did.
const PRIORITY={selling:0,flooded:1,'sold-outside':2};
export function familyVoice(w){
 const news=[...(w.familyNews??[])].sort((a,b)=>(PRIORITY[a.what]??9)-(PRIORITY[b.what]??9));
 for(const n of news){
  const t=w.tiles[n.i],f=t?.family;if(!f)continue;
  const who=`The ${plural(f.name)}, ${sinceLabel(f)}`;
  const flood=[...f.history].reverse().find(h=>h.what==='flooded');
  const cause=flood?.cause,last=f.history.at(-1);
  let text;
  if(n.what==='sold-outside')text='The family has sold the house. An outside buyer is raising it on new piers, for tenants who have not yet arrived.';
  else if(cause?.deeper!=null)text=`The water entered the house ${depthText(cause.deeper)} higher than it would have, because the lot next door was raised on fill during your term.`;
  else if(cause)text='This street had not flooded before the lot next door was raised on fill. This winter the water reached the house.';
  else if(n.what==='selling'&&last?.why==='unrepaired')text='The family waited through the season for repairs that did not come, and the house is now for sale.';
  else if(f.floods>=2)text=`This is the ${ordinal(f.floods)} time the water has entered the house, and each time the floors have had to be taken up.`;
  else if(n.what==='selling')text='After a season like this one, the family has decided not to stay, and the house is for sale.';
  else text='The water rose over the front step and into the house. The family is waiting for the floor to be repaired.';
  return {text,who};
 }
 return null;
}

// For the Ecologist: what the marsh they planted does for the families' water, measured, not assumed.
export function ecologistReach(w){
 const {planted,homes}=marshHelped(w);
 if(!planted)return 'Nothing in your charter changes how high the water rises at the families’ homes this winter.';
 if(!homes.length)return `The ${plain(planted,'tile')} of marsh you planted ${planted===1?'does':'do'} not lower the water at any home this winter, because the surge reaches each house by another path.`;
 return `The marsh you planted lowers the winter water at ${plain(homes.length,'home')}, although the families may not see the difference yet.`;
}

// The card that opens a season, in plain sentences. Seasons 1 to REVIEW_SEASON of a scenario run.
export function seasonCard(w){
 const start=storyStart(w),s=stats(w),now=outsideTheLine(w);
 const role=roleDefinition(w.role),progress=Math.max(0,roleProgress(w,s,landscapeIndices(w,s)));
 const past=w.lastEventType??w.forecast?.type;
 const left=REVIEW_SEASON-w.season,sinceWhen=w.generation>1?'since you took over':'since spring';
 const lost=start.marsh-s.marsh;
 const gone=w.tiles.filter(t=>t.family&&['sold-outside','sold-developer','bought-out'].includes(t.family.status)&&t.family.history.some(h=>h.season>=start.from-1)).length;
 const flooded=w.tiles.filter(t=>t.family?.history.some(h=>h.what==='flooded'&&h.season>=start.from-1)).length;
 const selling=w.tiles.filter(t=>t.family?.status==='selling').length;
 const lines=[
  lost>0?`${plain(lost,'marsh tile')} ${lost===1?'has':'have'} drowned ${sinceWhen}.`:lost<0?`The marsh has grown by ${plain(-lost,'tile')} ${sinceWhen}.`:`The marsh has held ${sinceWhen}.`,
  `${now.households?`${plain(now.households,'household')} would stand`:'No household would stand'} in the winter water today${now.households<start.households?`, down from ${start.households}`:now.households>start.households?`, up from ${start.households}`:''}.`,
  [gone?`${plain(gone,'family','families')} ${gone===1?'has':'have'} sold or moved away`:flooded?`${plain(flooded,'family','families')} ${flooded===1?'has':'have'} flooded`:'No family has flooded or left yet',
   selling?`${selling} ${selling===1?'house is':'houses are'} now for sale`:gone||!flooded?'':'none has left yet'].filter(Boolean).join(', and ')+'.',
  supportSentence(w),
  ...(w.role==='ecologist'?[ecologistReach(w)]:[]),
  `Counted ${PROJECTION_YEARS} years ahead, your charter stands at ${progress} of ${role.target}.`,
  left<=0?null:left===1?'The parish will hear your work at the end of this season.':`The parish will hear your work in ${left} seasons.`
 ];
 return {
  title:`${SEASONS[w.season%4]} · Term ${w.generation??1}`,
  // The card looks back at the season that just ended: its place and scene are that event's, and the
  // Ahead line names the next one and where it lands. (Saves from before lastEventType look ahead.)
  place:`End of ${SEASONS[(w.season+3)%4].toLowerCase()} · ${PLACE[past]??'Barataria Preserve'}`,
  ahead:w.forecast?`${w.forecast.name}${AT[w.forecast.type]?`, ${AT[w.forecast.type]}`:''}.`:'',
  lines:lines.filter(Boolean),
  voice:familyVoice(w),
  // The scene for event-art.mjs: the houses, the for-sale signs, the water, and who still comes to the hall.
  art:{type:past,state:{outcome:past===w.lastEventType?w.lastEventOutcome:null,homes:now.homes,selling,nutria:past==='nutria-bank'?(w.lastEventCount??0):w.tiles.filter(t=>t.nutria).length,mats:w.tiles.filter(t=>t.hyacinth).length,level:Math.min(1,.4+Math.max(0,lost)/80),people:Math.round(supportTotal(w)/3)}}
 };
}
