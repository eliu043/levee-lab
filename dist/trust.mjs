// Trust: what the families outside the federal levee think of you. One meter for every role, and
// the one way to lose a scenario run. It moves at the end of each season of the scenario year,
// from what happened to the established families that season; every weight is a game setting.
// Pure rules on the world object: no imports from the model, so the model can call it.
export const TRUST_START=6,TRUST_MAX=10;
export const TRUST_RULES={floodedPer:6,fillPer:2,fillCap:3,soldPer:4,repairCap:2};

const REMOVED_AT=0;
const plain=(n,one,many=`${one}s`)=>`${n} ${n===1?one:many}`;

export function ensureTrust(w){
 if(!w.trust)w.trust={value:TRUST_START,history:[],removed:null};
 return w.trust;
}

// The season's family events: history entries carry the absolute season in which they happened.
function seasonEvents(w,season){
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
    if(h.what==='repaired'||h.what==='stayed')out.repaired++;
    if(h.what==='bought-out')out.boughtOut++;
   }
  }
 }
 return out;
}

// Called by the model once a season has resolved. `season` is the absolute season that just ended.
export function settleTrust(w,season){
 const trust=ensureTrust(w);
 if(trust.removed)return null;
 const e=seasonEvents(w,season),parts=[];
 if(e.flooded)parts.push([-Math.ceil(e.flooded/TRUST_RULES.floodedPer),`${plain(e.flooded,'family','families')} flooded`]);
 if(e.fill)parts.push([-Math.min(TRUST_RULES.fillCap,Math.ceil(e.fill/TRUST_RULES.fillPer)),`fill made the water worse for ${plain(e.fill,'family','families')}`]);
 if(e.outsideFill)parts.push([0,`fill approved outside your authority made the water worse for ${plain(e.outsideFill,'family','families')}`]);
 if(e.sold)parts.push([-Math.ceil(e.sold/TRUST_RULES.soldPer),`${plain(e.sold,'family','families')} sold to outside buyers`]);
 if(e.repaired)parts.push([Math.min(TRUST_RULES.repairCap,e.repaired),`${plain(e.repaired,'house')} ${e.repaired===1?'was':'were'} repaired or raised`]);
 if(e.boughtOut)parts.push([e.boughtOut,`${plain(e.boughtOut,'family','families')} took a buyout`]);
 const delta=parts.reduce((sum,[d])=>sum+d,0);
 const from=trust.value;
 trust.value=Math.max(REMOVED_AT,Math.min(TRUST_MAX,from+delta));
 const entry={season,from,to:trust.value,reasons:parts.map(([d,why])=>({d,why}))};
 trust.history.push(entry);trust.history=trust.history.slice(-12);
 if(trust.value<=REMOVED_AT)trust.removed={season,reasons:entry.reasons};
 return entry;
}

// A sentence for the season card, Half-Earth style: how they feel, then why it moved.
export function trustSentence(w){
 const trust=ensureTrust(w),v=trust.value,last=trust.history.at(-1);
 const mood=v>=8?'have confidence in your work':v>=6?'are willing to work with you':v>=4?'are waiting to see what you do':v>=2?'are losing confidence in your work':v>=1?'have almost withdrawn their support':'have withdrawn their support';
 const why=last?.reasons.filter(r=>r.d).map(r=>r.why)??[];
 const list=why.length>1?`${why.slice(0,-1).join(', ')} and ${why.at(-1)}`:why[0];
 const moved=last&&last.to!==last.from?` It ${last.to>last.from?'rose':'fell'} by ${Math.abs(last.to-last.from)} this season, because ${list}.`:'';
 return `The families outside the line ${mood}, and their trust stands at ${v} of ${TRUST_MAX}.${moved}`;
}
