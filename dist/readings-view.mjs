// Drawing a reading: each tile one colour on its reading's ramp, ground it does not apply to left
// pale. Small (a thumbnail) each tile is a solid block; large (the plan) it is nine beads, as on
// the field map, and homes and species show one bead per household or kind. In a preview, the
// tiles the change moves stay strong and everything else fades back.
import {WIDTH} from './island-model.mjs';
import {accents,defenseLine} from './field-view.mjs';
import {READINGS} from './readings.mjs';

const hex=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));
export const mix=(a,b,f)=>{const A=hex(a),B=hex(b);return `rgb(${A.map((v,k)=>Math.round(v*(1-f)+B[k]*f)).join(',')})`};
const GROUND={water:'#e2edf0',levee:'#1f2a5c',land:'#ece9df'};
const ground=(t,large)=>t.type==='water'?GROUND.water:t.type==='levee'?(large?'#c9ccd9':GROUND.levee):GROUND.land;

export function drawReading(g,world,data,key,width,height,{large=false,selected=-1,valid=true,changed=null,eligibleTiles=[],urgentTiles=[]}={}){
 const r=READINGS.find(x=>x.key===key),vals=data.values[key],counts=data.counts[key],S=width/WIDTH;
 const focus=changed?.length?new Set(changed):null;
 g.save();g.imageSmoothingEnabled=false;g.fillStyle='#f6f4ee';g.fillRect(0,0,width,height);
 world.tiles.forEach((t,i)=>{
  const v=vals[i],x=t.x*S,y=t.y*S;g.globalAlpha=focus&&!focus.has(i)?.28:1;
  if(!large){const gap=S>=3?1:0;g.fillStyle=v===null?ground(t):mix(r.ramp[0],r.ramp[1],v);g.fillRect(x,y,S-gap,S-gap);return}
  const p=S/3,b=p*.78,o=(p-b)/2,n=v===null?0:counts?.[i]??9;
  for(let k=0;k<9;k++){g.fillStyle=k<n?mix(r.ramp[0],r.ramp[1],v):ground(t,true);g.fillRect(x+(k%3)*p+o,y+Math.floor(k/3)*p+o,b,b)}
 });
 g.globalAlpha=1;
 if(large){
  defenseLine(g,world,S,width,accents.ink);
  for(const i of eligibleTiles){const t=world.tiles[i],x=t.x*S+S*.3,y=t.y*S+S*.3;g.fillStyle=accents.ink;g.fillRect(x,y,S*.4,S*.4);g.fillStyle=accents.you;g.fillRect(x+S*.08,y+S*.08,S*.24,S*.24)}
 // This season's event tiles: the whole tile in coral with an ink frame, above the gold squares.
 for(const i of urgentTiles){const t=world.tiles[i],x=t.x*S,y=t.y*S,b=Math.max(1,Math.round(S*.12));g.fillStyle=accents.ink;g.fillRect(x,y,S,S);g.fillStyle='#ff6a4d';g.fillRect(x+b,y+b,S-2*b,S-2*b)}
  if(focus){g.strokeStyle=accents.ink;g.lineWidth=Math.max(1,S*.06);for(const i of focus){const t=world.tiles[i];g.strokeRect(t.x*S+S*.05,t.y*S+S*.05,S*.9,S*.9)}}
 }
 if(selected>=0){const t=world.tiles[selected];
  if(large){const ring=(c,w,inset)=>{g.strokeStyle=c;g.lineWidth=w;g.strokeRect(t.x*S+inset+w/2,t.y*S+inset+w/2,S-2*inset-w,S-2*inset-w)};ring(accents.ink,S*.14,-S*.04);ring(valid?accents.you:accents.threat,S*.07,S*.03)}
  else{g.strokeStyle=accents.ink;g.lineWidth=1;g.strokeRect(t.x*S-1.5,t.y*S-1.5,S+2,S+2);g.strokeStyle=accents.you;g.strokeRect(t.x*S-.5,t.y*S-.5,S,S)}}
 g.restore();
}

// The ramp beneath a reading, as CSS.
export const rampCSS=key=>{const r=READINGS.find(x=>x.key===key);return `linear-gradient(90deg,${r.ramp[0]},${r.ramp[1]})`};
