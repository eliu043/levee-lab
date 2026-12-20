// Natural levees: the ridges a river builds along its own banks, flood by flood, out of the silt it
// drops first. Found in the lidar, not drawn by hand, by height above the surrounding ground (the
// median within BACKGROUND_RADIUS cells), since a ridge sinks as it runs downstream: a cell RIDGE_SEED
// metres above its surroundings seeds a ridge, which grows through neighbours RIDGE_GROW above theirs,
// and a ridge must run at least RIDGE_MIN cells to count. Its crest is the cells higher than the ground on either side of them.
// In the model a natural levee is only higher ground: it holds nothing back, and water goes around
// or over it. It is drawn as a landform, not as an embankment. Ridges are named only where the bayou
// that built them is on record (RIDGE_NAMES); elsewhere they are drawn unnamed.
import {leveeSkeleton} from './levee-art.mjs';
import {WIDTH,HEIGHT} from './island-model.mjs';

export const RIDGE_SEED=.3,RIDGE_GROW=.15,RIDGE_MIN=6,RIDGE_CELLS=10,BACKGROUND_RADIUS=4;
// NPS: Bayou des Familles, once a distributary of the Mississippi, built the ridges through the
// Barataria Preserve; the town of Jean Lafitte stands on the banks of Bayou Barataria.
export const RIDGE_NAMES={preserve:'Bayou des Familles',lafitte:'Bayou Barataria'};

const heightOf=t=>t&&t.type!=='water'&&t.type!=='levee'&&t.ground?.median!=null?t.ground.median:null;
let memo=null;

export function naturalLevees(w){
 const key=w.tiles.map(t=>t.type[0]).join('');
 if(memo&&memo.w===w&&memo.key===key)return memo.out;
 const T=w.tiles,m=T.map(heightOf),at=(x,y)=>x<0||y<0||x>=WIDTH||y>=HEIGHT?-1:y*WIDTH+x;
 const rel=m.map((h,i)=>{if(h==null)return null;const x=i%WIDTH,y=(i-x)/WIDTH,n=[];
  for(let dy=-BACKGROUND_RADIUS;dy<=BACKGROUND_RADIUS;dy++)for(let dx=-BACKGROUND_RADIUS;dx<=BACKGROUND_RADIUS;dx++){const j=at(x+dx,y+dy);if(j>=0&&m[j]!=null)n.push(m[j])}
  n.sort((a,b)=>a-b);return h-n[n.length>>1]});
 const ridge=new Uint8Array(T.length),comp=new Int32Array(T.length).fill(-1);
 let id=0;const keep=[];
 for(let s=0;s<T.length;s++){if(comp[s]>=0||rel[s]==null||rel[s]<RIDGE_SEED)continue;
  const cells=[s];comp[s]=id;
  for(let k=0;k<cells.length;k++){const i=cells[k],x=i%WIDTH,y=(i-x)/WIDTH;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=at(x+dx,y+dy);if(j>=0&&comp[j]<0&&rel[j]!=null&&rel[j]>=RIDGE_GROW){comp[j]=id;cells.push(j)}}}
  const xs=cells.map(i=>i%WIDTH),ys=cells.map(i=>Math.floor(i/WIDTH)),span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))+1;
  if(span>=RIDGE_MIN&&cells.length>=RIDGE_CELLS){keep.push(cells);for(const i of cells)ridge[i]=1}
  id++}
 // Crest: higher than (or level with) the ground on both sides along one of the four axes, so the
 // line follows the ridge's spine rather than filling its whole width.
 const crest=new Set();
 for(let i=0;i<T.length;i++){if(!ridge[i])continue;const x=i%WIDTH,y=(i-x)/WIDTH;
  for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){const a=at(x-dx,y-dy),b=at(x+dx,y+dy),ha=a>=0&&ridge[a]?m[a]:-Infinity,hb=b>=0&&ridge[b]?m[b]:-Infinity;
   if(m[i]>=ha&&m[i]>=hb&&(ha!==-Infinity||hb!==-Infinity)){crest.add(i);break}}}
 const {lines}=leveeSkeleton(w,WIDTH,t=>crest.has(t.y*WIDTH+t.x));
 const out={cells:ridge,height:m,above:rel,crest,lines:lines.filter(l=>l.length>=3),name:RIDGE_NAMES[w.placeId]??null,count:keep.length};
 memo={w,key,out};return out;
}
export const onNaturalLevee=(w,i)=>Boolean(naturalLevees(w).cells[i]);
export const ridgeText=w=>{const n=naturalLevees(w).name;return n?`the ${n} natural levee`:'a natural levee'};

// Drawing. A natural levee is a soft, warm rise with a dashed, curving crest line: no wall, no
// hachures, since it holds nothing back. The engineered levee is the straight, hard line.
export const RIDGE={tint:'#d9bd7c',line:'#94702f',label:'#6f531f'};
// How strongly a ridge cell is tinted, 0–1, by its height above the surrounding ground.
export const ridgeWeight=(r,i)=>r.cells[i]?Math.min(1,Math.max(.25,(r.above[i]??0)/.6)):0;
// A curve through the crest cells: straight to the first midpoint, then quadratic through each
// cell centre to the next midpoint, so the line bends like a bank, not like the grid.
export function ridgeCurve(g,pts){if(pts.length<2)return;g.moveTo(...pts[0]);
 for(let k=1;k<pts.length-1;k++){const m=[(pts[k][0]+pts[k+1][0])/2,(pts[k][1]+pts[k+1][1])/2];g.quadraticCurveTo(pts[k][0],pts[k][1],m[0],m[1])}
 g.lineTo(...pts.at(-1))}
export const ridgeLabel=r=>r.name?`${r.name} · natural levee`:'Natural levee';
// Where the name goes: the middle of the run with the most open ground (not under the town), so it
// sits on the ridge where it can be read. Returns [this cell, the next] along that run.
export function ridgeLabelCells(w,r){let best=null,score=-1;
 for(const l of r.lines){const n=l.filter(i=>w.tiles[i].type!=='developed').length;if(n>score){score=n;best=l}}
 if(!best)return null;const k=Math.max(0,Math.min(best.length-2,Math.floor(best.length/2)));return [best[k],best[k+1]]}
