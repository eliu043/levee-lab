// The elevation view: the path the winter water takes to the selected tile (water-path.mjs),
// unrolled into a section. Ground and water are stacks of 0.05-unit pixels, the plan's beads seen
// from the side; the levee is the plan's one ink; each species is a pixel on the ground surface.
// Lines: without the marsh's drag (what the marsh is worth), in 30 years (sea higher, marsh lost),
// and after a previewed change. Long runs of open water are shortened to a break.
import {households,habitatAt,LEVEE_CREST,levelText,depthText,metres,gameHeight} from './island-model.mjs';
import {fieldPalette as P,band,isDefense} from './field-view.mjs';
import {SPECIES_COLOUR} from './species-icons.mjs';
import {bed} from './marsh-resilience.mjs';

// A levee is drawn to its crest (LEVEE_CREST), above the highest water the game tests, because the model
// stops water at any standing levee. Base and top frame every section and the axon.
export const SECTION={base:.8,top:3.2,q:.05};
const EARTH='#d9c9a3',EARTH2='#c8b58a',FUTURE='#1a3d9c',AFTER='#ffcf3f';
const wetland=t=>t.type==='marsh'||t.type==='water'||t.type==='mud'||(t.type==='forest'&&t.elevation<1.5);
const surface=t=>t.type==='water'?t.elevation:isDefense(t)?Math.min(SECTION.top,Math.max(LEVEE_CREST,t.elevation)):bed(t);
const fieldColour=t=>t.type==='marsh'?P.marsh:t.type==='forest'?(t.elevation<1.5?P.swamp:P.forest):P[t.type]??P.meadow;
const lv=levelText,dp=depthText;

// Columns to draw: open-water runs longer than five keep two tiles at each end around a break.
export function sectionColumns(world,data){
 const out=[],cols=data.columns;
 for(let k=0;k<cols.length;){
  let e=k;while(e<cols.length&&world.tiles[cols[e].i].type==='water'&&cols[e].i!==data.target)e++;
  if(e-k>5){out.push(cols[k],cols[k+1],{gap:e-k-4},cols[e-2],cols[e-1]);k=e;continue}
  if(e>k){out.push(...cols.slice(k,e));k=e;continue}
  out.push(cols[k]);k++;
 }
 return out;
}

export function drawSection(canvas,world,data,{preview=false}={}){
 const dpr=globalThis.devicePixelRatio||1,cw=canvas.clientWidth,ch=canvas.clientHeight;
 canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);
 const g=canvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,cw,ch);
 const {base,top,q}=SECTION,rows=Math.round((top-base)/q),left=40,bottom=ch-12;
 const p=Math.max(2,Math.floor((bottom-12)/rows)),cols=sectionColumns(world,data);
 const cwid=Math.max(p,Math.min(24,Math.floor((cw-left-6)/cols.length/p)*p)),cells=Math.max(1,Math.round(cwid/p));
 const Y=h=>bottom-(h-base)/q*p,X=k=>left+k*cwid,bead=.8;
 const fillRows=(k,from,to,colour)=>{const r0=Math.max(0,Math.round((from-base)/q)),r1=Math.min(rows,Math.round((to-base)/q));
  for(let r=r0;r<r1;r++)for(let c=0;c<cells;c++){g.fillStyle=typeof colour==='function'?colour(r,c,r1):colour;g.fillRect(X(k)+c*p,bottom-(r+1)*p,p*bead,p*bead)}};
 // Height scale.
 g.font='9px system-ui,sans-serif';g.textAlign='right';g.fillStyle='#8b8a83';
 // Ticks every 25 cm in metres above NAVD88; the top one carries the unit.
 const ticks=[];for(let m=Math.ceil(metres(base)*4)/4;gameHeight(m)<=top+1e-9;m+=.25)ticks.push(m);
 const shown=ticks.filter(m=>Y(gameHeight(m))>=8);
 shown.forEach((m,k)=>{const y=Y(gameHeight(m));g.fillText(m.toFixed(2)+(k===shown.length-1?' m':''),left-6,y+3);g.fillStyle='#ece9e0';g.fillRect(left-3,y,cw-left,1);g.fillStyle='#8b8a83'});
 const lines={noMarsh:[],future:[],after:[]};
 cols.forEach((col,k)=>{
  if(col.gap){g.strokeStyle='#8b8a83';g.lineWidth=1;g.beginPath();
   for(const dx of [.35,.65]){const x=X(k)+cwid*dx;g.moveTo(x-2,Y(base));for(let y=Y(base);y>Y(top);y-=6)g.lineTo(x+(((Y(base)-y)/6)%2?2:-2),y-6)}g.stroke();
   g.textAlign='center';g.fillStyle='#55575e';g.fillText(`${col.gap}`,X(k)+cwid/2,bottom+10);return}
  const t=world.tiles[col.i],ground=surface(t),lev=isDefense(t);
  const species=lev?[]:(()=>{try{const h=habitatAt(world,col.i);return Object.keys(h).filter(s=>h[s])}catch{return []}})();
  fillRows(k,base,ground,(r,c,r1)=>lev?P.ink:r===r1-1?(c<species.length?SPECIES_COLOUR[species[c]]:fieldColour(t)):r%3===0?EARTH2:EARTH);
  if(col.today!=null&&col.today>ground){const deep=col.today-Math.max(ground,0);
   fillRows(k,Math.max(ground,base),col.today,wetland(t)?P.sheet:band(deep))}
  if(t.type==='developed'&&!t.dataCenter){const n=households(t),wet=col.today!=null&&col.today>t.elevation,gr=Math.round((ground-base)/q),hw=4;
   for(let r=0;r<hw+2;r++)for(let c=0;c<cells;c++){const roof=r>=hw,inset=roof?r-hw:0;if(c<inset||c>=cells-inset)continue;
    g.fillStyle=roof?(wet?P.threat:P.ink):(r===1&&c<n?(wet?P.threat:P.ink):P.home);g.fillRect(X(k)+c*p,bottom-(gr+r+1)*p,p*bead,p*bead)}
   g.strokeStyle='#dcd8cc';g.lineWidth=.5;g.strokeRect(X(k)+.25,bottom-(gr+hw)*p+.25,cells*p-.5,hw*p-.5)}
  for(const key of Object.keys(lines))lines[key].push(col[key]==null?null:[X(k),X(k)+cwid,Y(col[key])]);
  if(col.i===data.target){g.fillStyle=P.ink;g.beginPath();g.moveTo(X(k)+cwid/2,Y(top)+7);g.lineTo(X(k)+cwid/2-4,Y(top));g.lineTo(X(k)+cwid/2+4,Y(top));g.fill();
   g.fillStyle=AFTER;g.fillRect(X(k),bottom+2,cwid-1,3)}
  if(col.i===data.barrier){g.fillStyle=P.threat;g.fillRect(X(k),bottom+2,cwid-1,3)}
 });
 const stroke=(segs,colour,width,dash,cased=false)=>{
  const path=()=>{g.beginPath();let pen=false;for(const s of segs){if(!s){pen=false;continue}const [x0,x1,y]=s;pen?g.lineTo(x0,y):g.moveTo(x0,y);g.lineTo(x1,y);pen=true}};
  g.setLineDash(dash);if(cased){g.strokeStyle=P.ink;g.lineWidth=width+2;path();g.stroke()}g.strokeStyle=colour;g.lineWidth=width;path();g.stroke();g.setLineDash([])};
 // The no-marsh line only where it differs from today's water; otherwise it would trace it.
 stroke(lines.noMarsh.map((s,k)=>{const c=cols[k];return s&&!c.gap&&(c.today==null||c.noMarsh-c.today>.005)?s:null}),P.ink,1,[1.5,2]);
 stroke(lines.future,FUTURE,1.5,[5,3]);
 if(preview)stroke(lines.after,AFTER,2,[],true);
}

// The reading for the selected tile: where the water stands, what the marsh is worth, and the future.
export function sectionNote(world,data,{preview=false}={}){
 const t=world.tiles[data.target],col=data.columns.at(-1),ground=surface(t),name=j=>`${j%36+1}, ${Math.floor(j/36)+1}`;
 const homes=t.type==='developed'&&!t.dataCenter?households(t):0,above=homes?`above the floors of ${homes} household${homes===1?'':'s'}`:'above the ground';
 const out=[];
 if(col.today!=null&&col.today>ground)out.push(`<b>Winter high water ${lv(col.today)}</b> here, ${dp(col.today-ground)} ${above}.`);
 else if(data.barrier===data.target&&isDefense(t)){const entry=data.columns.find(c=>c.i===data.entry)?.today;
  out.push(`<b>This levee holds the water back.</b> On its Gulf side the winter water stands at ${lv(entry??0)}.`)}
 else if(data.barrier>=0){const b=world.tiles[data.barrier],entry=data.columns.find(c=>c.i===data.entry)?.today;
  out.push(isDefense(b)?`<b>Held off by the levee</b> at ${name(data.barrier)}.`:`<b>The water stops</b> at ${name(data.barrier)}: it is down to ${lv(entry??0)}, below ground at ${lv(surface(b))}.`)}
 else out.push(`<b>Dry:</b> ground ${lv(ground)} stands above the winter water.`);
 const marshOnPath=data.columns.some(c=>world.tiles[c.i].type==='marsh');
 if(col.noMarsh!=null&&col.noMarsh>ground){
  if(col.today!=null&&col.today>ground){const saved=col.noMarsh-col.today;if(saved>.005)out.push(`The marsh on its way takes <b>${dp(saved)}</b> off it.`);else if(!marshOnPath)out.push('No marsh on its way slows it.')}
  else out.push(`<b>The marsh keeps it dry:</b> without it the water would stand ${dp(col.noMarsh-ground)} here.`);
 }else if(!marshOnPath&&col.today!=null)out.push('No marsh on its way slows it.');
 const drowned=t.type==='marsh'&&col.futureType!=='marsh'?' The marsh here has drowned by then.':'';
 if(col.future!=null&&col.future>ground)out.push(col.today!=null&&col.today>ground?`In 30 years: ${lv(col.future)} (${col.future>=col.today?'+':'−'}${dp(Math.abs(col.future-col.today))}).${drowned}`:`<b>In 30 years it arrives:</b> ${dp(col.future-ground)} ${above}.${drowned}`);
 else out.push(isDefense(t)?`It still holds in 30 years, with the sea ${dp(data.rise)} higher.`:`Still dry in 30 years.${drowned}`);
 if(preview&&col.after!==undefined){const a=col.after,wetA=a!=null&&a>ground,wetT=col.today!=null&&col.today>ground;
  out.push(wetA&&wetT?(Math.abs(a-col.today)<.005?'<b>After this change:</b> no change here.':`<b>After this change:</b> ${lv(a)} (${a>col.today?'+':'−'}${dp(Math.abs(a-col.today))}).`):wetA?`<b>After this change</b> the water reaches here, ${dp(a-ground)} deep.`:wetT?'<b>After this change</b> it stays dry.':'<b>After this change:</b> still dry.')}
 return out;
}
