// Public support: the three groups your appointment rests on, one for each landscape index.
//  - The families outside the line read flood risk: who flooded, who sold, whose water your fill deepened.
//  - The fishing families read the marsh: tiles drowned, marsh you planted taking hold, waters you cleared.
//  - The parish tax base reads property value: the index rising or falling over the season.
// Each group holds 0..10. Support moves at the end of each season of the scenario year, and the
// parish appoints someone else when the three together fall to REMOVED_AT. Every weight is a game
// setting. Pure rules on the world object: no imports from the model, so the model can call it with
// the season's readings (marsh lost and established, invasives cleared, the property index).
export const GROUP_START=6,GROUP_MAX=10,REMOVED_AT=6;
export const SUPPORT_MAX=3*GROUP_MAX;
export const SUPPORT_RULES={
 // Set for the Preserve's community outside the line, which doubled once the boards were sampled
 // 25 points a tile: a point of support per 12 families flooded and per 6 that sell.
 families:{floodedPer:12,fillPer:2,fillCap:3,soldPer:6,repairCap:2},
 fishers:{drownedPer:10,drownedCap:2,plantedPer:2,plantedCap:2,clearedCap:1},
 taxbase:{pointsPer:8,cap:2}
};
export const GROUPS=[
 {id:'families',name:'The families outside the line',short:'Families',reads:'flood risk'},
 {id:'fishers',name:'The fishing families',short:'Fishers',reads:'the marsh'},
 {id:'taxbase',name:'The parish tax base',short:'Tax base',reads:'property value',singular:true}
];

const plain=(n,one,many=`${one}s`)=>`${n} ${n===1?one:many}`;
const clamp=v=>Math.max(0,Math.min(GROUP_MAX,v));

export function ensureSupport(w){
 if(!w.support){
  // Saves from before support carried a single trust meter for the families.
  const families=w.trust?.value??GROUP_START;
  w.support={groups:{families,fishers:GROUP_START,taxbase:GROUP_START},history:[],removed:null};
  delete w.trust;
 }
 return w.support;
}
export function supportTotal(w){const g=ensureSupport(w).groups;return g.families+g.fishers+g.taxbase}

// The season's family events: history entries carry the absolute season in which they happened.
function familyEvents(w,season){
 const out={flooded:0,fill:0,outsideFill:0,sold:0,repaired:0,boughtOut:0};
 for(const t of w.tiles){
  // A family that sold this season is still on the tile until a newcomer replaces it.
  for(const f of [t.family,...(t.formerFamilies??[])]){
   if(!f)continue;
   for(const h of f.history){
    if(h.season!==season)continue;
    if(h.what==='flooded'){out.flooded++;if(h.cause){
     // Fill approved by someone else (the data center under outside approval) is not held against you.
     const src=w.tiles.find(s=>s.x===h.cause.x&&s.y===h.cause.y);
     if(src?.fillOutside)out.outsideFill++;else out.fill++}}
    if(h.what==='sold-outside')out.sold++;
    if(h.what==='repaired'||h.what==='raised'||h.what==='stayed')out.repaired++;
    if(h.what==='bought-out')out.boughtOut++;
   }
  }
 }
 return out;
}

function familyParts(w,season){
 const r=SUPPORT_RULES.families,e=familyEvents(w,season),parts=[];
 if(e.flooded)parts.push([-Math.ceil(e.flooded/r.floodedPer),`${plain(e.flooded,'family','families')} flooded`]);
 if(e.fill)parts.push([-Math.min(r.fillCap,Math.ceil(e.fill/r.fillPer)),`your fill made the water worse for ${plain(e.fill,'family','families')}`]);
 if(e.outsideFill)parts.push([0,`fill approved outside your authority made the water worse for ${plain(e.outsideFill,'family','families')}`]);
 if(e.sold)parts.push([-Math.ceil(e.sold/r.soldPer),`${plain(e.sold,'family','families')} sold to outside buyers`]);
 if(e.repaired)parts.push([Math.min(r.repairCap,e.repaired),`${plain(e.repaired,'house')} ${e.repaired===1?'was':'were'} repaired or raised`]);
 if(e.boughtOut)parts.push([e.boughtOut,`${plain(e.boughtOut,'family','families')} took a buyout`]);
 return parts;
}
// readings: {marshLost, planted (marsh the player restored that stands at the season's end and did not
// at its start), cleared (invasive tiles cleared)}
function fisherParts(readings){
 const r=SUPPORT_RULES.fishers,parts=[];
 if(readings.marshLost>0)parts.push([-Math.min(r.drownedCap,Math.ceil(readings.marshLost/r.drownedPer)),`${plain(readings.marshLost,'marsh tile')} of their fishing grounds drowned`]);
 if(readings.planted>0)parts.push([Math.min(r.plantedCap,Math.ceil(readings.planted/r.plantedPer)),`${plain(readings.planted,'tile')} of marsh you planted took hold`]);
 if(readings.cleared>0)parts.push([Math.min(r.clearedCap,readings.cleared),`you cleared nutria or hyacinth from ${plain(readings.cleared,'tile')}`]);
 return parts;
}
// readings: {propertyChange} — the property value index at the end of the season minus its start.
function taxParts(readings){
 const r=SUPPORT_RULES.taxbase,d=readings.propertyChange??0,steps=Math.min(r.cap,Math.floor(Math.abs(d)/r.pointsPer));
 if(!steps)return [];
 return [[d>0?steps:-steps,`property value ${d>0?'rose':'fell'} by ${Math.abs(Math.round(d))} points`]];
}

// Called by the model once a season has resolved. `season` is the absolute season that just ended.
export function settleSupport(w,season,readings={}){
 const sup=ensureSupport(w);
 if(sup.removed)return null;
 const from={...sup.groups},groups={};
 const all={families:familyParts(w,season),fishers:fisherParts(readings),taxbase:taxParts(readings)};
 for(const {id} of GROUPS){
  const parts=all[id],d=parts.reduce((s,[v])=>s+v,0);
  sup.groups[id]=clamp(from[id]+d);
  groups[id]={from:from[id],to:sup.groups[id],reasons:parts.map(([d,why])=>({d,why}))};
 }
 const total=supportTotal(w);
 const entry={season,from:GROUPS.reduce((s,{id})=>s+from[id],0),to:total,groups};
 sup.history.push(entry);sup.history=sup.history.slice(-12);
 if(total<=REMOVED_AT)sup.removed={season,groups};
 return entry;
}

// A run inherited from another keeps some of what that run left: each group no higher than the
// start and no lower than 2, so a replaced appointee's successor begins in a hole but not removed.
export function inheritSupport(prev){
 const p=ensureSupport(prev).groups,groups={};
 for(const {id} of GROUPS)groups[id]=Math.max(2,Math.min(GROUP_START,p[id]));
 return {groups,history:[],removed:null,inherited:{...p}};
}

const MOOD=(v,one)=>v>=8?`${one?'stands':'stand'} firmly behind your work`:v>=6?`${one?'is':'are'} willing to work with you`:v>=4?`${one?'is':'are'} waiting to see what you do`:v>=2?`${one?'is':'are'} losing confidence in your work`:v>=1?`${one?'has almost withdrawn its':'have almost withdrawn their'} support`:`${one?'has withdrawn its':'have withdrawn their'} support`;
const list=xs=>xs.length>1?`${xs.slice(0,-1).join(', ')} and ${xs.at(-1)}`:xs[0];

// One sentence per group, for the review and the chip's description.
export function groupSentence(w,id){
 const g=GROUPS.find(x=>x.id===id),v=ensureSupport(w).groups[id],last=ensureSupport(w).history.at(-1)?.groups[id];
 const why=last?.reasons.filter(r=>r.d).map(r=>r.why)??[];
 const moved=last&&last.to!==last.from?` ${g.singular?'Its':'Their'} support ${last.to>last.from?'rose':'fell'} by ${Math.abs(last.to-last.from)} this season, because ${list(why)}.`:'';
 return `${g.name} ${MOOD(v,g.singular)}, at ${v} of ${GROUP_MAX}.${moved}`;
}

// The season card's sentence: the total, and the group that moved most this season.
export function supportSentence(w){
 const sup=ensureSupport(w),total=supportTotal(w),last=sup.history.at(-1);
 let moved='';
 if(last){
  const ranked=GROUPS.map(g=>({...g,...last.groups[g.id]})).filter(g=>g.to!==g.from).sort((a,b)=>Math.abs(b.to-b.from)-Math.abs(a.to-a.from));
  if(ranked.length){const g=ranked[0],why=g.reasons.filter(r=>r.d).map(r=>r.why);
   moved=` ${g.name} ${g.to>g.from?'gained':'lost'} confidence this season, because ${list(why)}.`;}
 }
 return `Your support in the parish stands at ${total} of ${SUPPORT_MAX}.${moved}`;
}
