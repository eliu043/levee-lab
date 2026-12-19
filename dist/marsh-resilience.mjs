// Deliberately uncalibrated game attenuation. Units are the existing elevation/game units.
export const MARSH_RULES={baseDrag:.08,patchBonus:.12,fullPatch:9,maxReduction:.7};
function near(i,width,length){const x=i%width;return [x?i-1:-1,x<width-1?i+1:-1,i-width,i+width].filter(j=>j>=0&&j<length)}
export function marshCapacity(tiles,width=36){
 const health=tiles.map(t=>t.type==='marsh'?Math.max(.2,1-Math.min(4,t.saltAge??0)*.18)*(t.nutria?.35:1):0),patchSize=tiles.map(()=>0),drag=tiles.map(()=>0),seen=new Set();
 for(let i=0;i<tiles.length;i++){if(!health[i]||seen.has(i))continue;const patch=[i];seen.add(i);for(let a=0;a<patch.length;a++)for(const j of near(patch[a],width,tiles.length))if(health[j]&&!seen.has(j)){seen.add(j);patch.push(j)}
  const effective=patch.reduce((sum,j)=>sum+health[j],0);for(const j of patch){patchSize[j]=patch.length;drag[j]=(MARSH_RULES.baseDrag+MARSH_RULES.patchBonus*Math.min(1,effective/MARSH_RULES.fullPatch))*health[j]}
 }
 return {health,patchSize,drag};
}
// Water passes a home raised on piers at the ground beneath it (pierGround), not at its floor:
// a raised house keeps itself dry but is no wall for its neighbours. Fill raises the ground itself.
export const bed=t=>t.type==='developed'&&t.pierGround!=null&&!t.fill?t.pierGround:t.elevation;
export function propagateFlood(tiles,sources,level,{width=36,marshProtection=true}={}){
 const capacity=marshCapacity(tiles,width),heads=tiles.map(()=>-Infinity),queue=[];
 for(const i of sources){heads[i]=level;queue.push(i)}
 // Keep the strongest arriving path. A less-buffered bypass must override a marsh route.
 for(let a=0;a<queue.length;a++){const i=queue[a],out=Math.max(level-MARSH_RULES.maxReduction,heads[i]-(marshProtection?capacity.drag[i]:0));
  for(const j of near(i,width,tiles.length)){const t=tiles[j];if(t.type==='levee'||t.type==='water'||out<=bed(t)+1e-9||out<=heads[j]+1e-9)continue;heads[j]=out;queue.push(j)}
 }
 return {...capacity,heads,flooded:tiles.map((t,i)=>t.type!=='water'&&t.type!=='levee'&&heads[i]>t.elevation+1e-9)};
}

// The preserve's winter high water is a surge from the Gulf. It starts at the coastal edge and
// loses height on every tile it crosses: a little over open water (channels carry surge inland),
// more over land, and most over healthy, connected marsh. Deliberately uncalibrated game units.
export const SURGE_RULES={water:.004,land:.025,marshScale:1.2};
// `rise` (optional, per tile) is extra water height where nearby fill has displaced the surge.
export function propagateSurge(tiles,sources,level,{width=36,marshProtection=true,rise=null}={}){
 const capacity=marshCapacity(tiles,width),heads=tiles.map(()=>-Infinity),heap=[];
 const push=i=>{heap.push(i);for(let c=heap.length-1;c;){const p=(c-1)>>1;if(heads[heap[p]]>=heads[heap[c]])break;[heap[p],heap[c]]=[heap[c],heap[p]];c=p}};
 const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;for(let p=0;;){const l=2*p+1,r=l+1;let m=p;if(l<heap.length&&heads[heap[l]]>heads[heap[m]])m=l;if(r<heap.length&&heads[heap[r]]>heads[heap[m]])m=r;if(m===p)break;[heap[p],heap[m]]=[heap[m],heap[p]];p=m}}return top};
 for(const i of sources)if(tiles[i]?.type==='water'){heads[i]=level;push(i)}
 const done=new Uint8Array(tiles.length);
 while(heap.length){
  const i=pop();if(done[i])continue;done[i]=1;const t=tiles[i];
  const loss=t.type==='water'?SURGE_RULES.water:SURGE_RULES.land+(t.type==='marsh'&&marshProtection?capacity.drag[i]*SURGE_RULES.marshScale:0);
  const out=heads[i]-loss;
  for(const j of near(i,width,tiles.length)){const u=tiles[j];if(done[j]||u.type==='levee'||(u.type!=='water'&&out<=bed(u)+1e-9)||out<=heads[j]+1e-9)continue;heads[j]=out;push(j)}
 }
 // Displaced water raises the level locally. It is added where the surge arrives and is not passed on.
 if(rise)for(let j=0;j<tiles.length;j++){const u=tiles[j];if(!rise[j]||u.type==='water'||u.type==='levee')continue;
  let arrive=heads[j];for(const n of near(j,width,tiles.length)){if(!Number.isFinite(heads[n]))continue;const v=tiles[n];arrive=Math.max(arrive,heads[n]-(v.type==='water'?SURGE_RULES.water:SURGE_RULES.land+(v.type==='marsh'&&marshProtection?capacity.drag[n]*SURGE_RULES.marshScale:0)))}
  if(Number.isFinite(arrive)&&arrive+rise[j]>u.elevation+1e-9)heads[j]=Math.max(heads[j],arrive+rise[j]);}
 return {...capacity,heads,flooded:tiles.map((t,i)=>t.type!=='water'&&t.type!=='levee'&&heads[i]>t.elevation+1e-9)};
}
