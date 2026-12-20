// Dithered pixel scenes for the story layer: one per season event, drawn from the model's numbers.
// Painted into a small buffer of palette indices (testable without a canvas), with 4×4 Bayer
// ordered dithering between two colours wherever a scene wants a gradient or a half-tone.
export const ART_W=192,ART_H=72;
export const PALETTE=['#10173a','#1f2a5c','#3a4a86','#cfe3ec','#9cc6d6','#5b9bb5','#2d6a86','#7cae5a','#3f7d4a','#8a6f4e','#f3efe2','#e2533d','#ffcf3f','#fbf8ec','#b9b6ab','#6b6a64'];
const [DEEP,NAVY,DUSK,SKY,HAZE,WATER,WATER_DK,MARSH,MARSH_DK,MUD,CREAM,RED,YELLOW,PAPER,GREY,SLATE]=PALETTE.keys();
const BAYER=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]].map(r=>r.map(v=>(v+.5)/16));

function canvas(){return {w:ART_W,h:ART_H,px:new Uint8Array(ART_W*ART_H)}}
function set(c,x,y,v){x|=0;y|=0;if(x>=0&&y>=0&&x<c.w&&y<c.h)c.px[y*c.w+x]=v}
// Fill a rectangle mixing colours a and b: t is the share of b (0..1), or a function of (x,y).
function fill(c,x0,y0,w,h,a,b=a,t=0){
 for(let y=Math.max(0,y0|0);y<Math.min(c.h,(y0+h)|0);y++)for(let x=Math.max(0,x0|0);x<Math.min(c.w,(x0+w)|0);x++){
  const share=typeof t==='function'?t(x,y):t;set(c,x,y,share>BAYER[y&3][x&3]?b:a);
 }
}
// A vertical gradient from a (top) to b (bottom).
const vgrad=(y0,h)=>(x,y)=>(y-y0)/Math.max(1,h-1);
function hash(n){n=Math.imul(n^0x9e3779b9,0x85ebca6b);n^=n>>>13;return ((n>>>0)%1000)/1000}

function house(c,x,ground,{raised=false,sale=false,wet=false}={}){
 const lift=raised?5:0,top=ground-9-lift;
 if(raised)for(const px of [x+1,x+8])fill(c,px,ground-lift,1,lift,SLATE);
 fill(c,x,top+3,10,6,CREAM);
 for(let i=0;i<4;i++)fill(c,x-1+i,top+3-i,12-2*i,1,RED);
 fill(c,x+6,top+5,2,4,SLATE);fill(c,x+2,top+5,2,2,wet?WATER_DK:NAVY);
 if(sale){fill(c,x+11,ground-6,1,6,SLATE);fill(c,x+10,ground-8,5,3,YELLOW);set(c,x+12,ground-7,RED)}
}
function person(c,x,ground,colour){fill(c,x,ground-5,2,3,colour);fill(c,x,ground-7,2,2,CREAM);fill(c,x,ground-2,1,2,DEEP);fill(c,x+1,ground-2,1,2,DEEP)}
function reeds(c,y0,h,seed){fill(c,0,y0,c.w,h,MARSH,MARSH_DK,(x,y)=>.25+.5*hash(x*31+seed));for(let x=0;x<c.w;x+=3)if(hash(x+seed)>.45)fill(c,x,y0-1-((hash(x*7+seed)*3)|0),1,2,MARSH_DK)}

// Summer, the developed edge: heat haze, the houses, and the data center's proposed footprint in red.
// outcome: null while it is a proposal, 'built' once it stands, 'not built' if it was withheld or lapsed.
function dataCenter(c,{homes=6,outcome=null}={}){
 fill(c,0,0,c.w,40,YELLOW,SKY,vgrad(0,40));fill(c,0,40,c.w,8,SKY,HAZE,.35);
 for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++)if(x*x+y*y<=26)set(c,155+x,13+y,x*x+y*y<=12?PAPER:YELLOW);
 fill(c,0,48,c.w,10,MUD,MARSH,.55);reeds(c,58,14,3);
 const n=Math.max(2,Math.min(7,homes));for(let i=0;i<n;i++)house(c,6+i*14,50);
 if(outcome==='built'){
  // The block as built: a solid grey hall on its pad, cooling units along the roof.
  fill(c,108,47,74,4,MUD,SLATE,.5);fill(c,112,26,66,22,GREY);fill(c,112,26,66,2,SLATE);
  for(let x=116;x<176;x+=6)fill(c,x,32,3,12,SLATE,GREY,.3);
  for(let i=0;i<4;i++)fill(c,118+i*15,21,8,5,SLATE);return}
 if(outcome==='not built'){
  // The site left as it was: the stakes still standing at the corners.
  for(const [x,y] of [[110,24],[179,24],[110,50],[179,50]]){fill(c,x,y,1,4,MUD);set(c,x,y,RED)}return}
 // The footprint: 12 tiles of proposal, dashed red, a grey block ghosted inside.
 fill(c,112,26,66,24,SKY,GREY,.45);
 for(let x=110;x<180;x++){if((x>>1)&1){set(c,x,24,RED);set(c,x,51,RED)}}
 for(let y=24;y<52;y++){if((y>>1)&1){set(c,110,y,RED);set(c,179,y,RED)}}
 for(let i=0;i<4;i++)fill(c,118+i*15,20,8,4,SLATE,GREY,.5);
}

// Autumn, the ridge road outside the line: the same ground on both sides of the federal levee,
// dry behind it, the low houses outside it standing in the water.
function ridgeRoad(c,{homes=6,selling=0,level=.5}={}){
 const ground=50;
 fill(c,0,0,c.w,ground,DUSK,HAZE,vgrad(0,ground));
 fill(c,0,ground,c.w,c.h-ground,MUD,MARSH,.45);
 for(let i=0;i<3;i++)house(c,3+i*13,ground);
 // The embankment: a navy mound, crest flat, slopes on both sides.
 for(let x=42;x<78;x++){const rise=Math.min(x-42,77-x,10)*1.4,top=(ground-rise)|0;fill(c,x,top,1,(rise|0)+2,MARSH,MARSH_DK,.35+.3*(x>60));set(c,x,top,NAVY);set(c,x,top+1,NAVY)}
 const n=Math.max(2,Math.min(7,homes));
 for(let i=0;i<n;i++)house(c,84+i*15,ground,{sale:i<selling,wet:true});
 const water=Math.round(ground+1-level*5);
 for(let y=water;y<c.h;y++)for(let x=70;x<c.w;x++){if(x<78&&y<ground+2&&[NAVY,MARSH,MARSH_DK].includes(c.px[y*c.w+x]))continue;set(c,x,y,(y-water)/(c.h-water)>BAYER[y&3][x&3]?WATER_DK:WATER)}
 for(let x=80;x<c.w;x+=5)set(c,x+((hash(x)*3)|0),water,HAZE);
}

// The parish hall: the people at the door are the families who still come to your hearings.
function parishHall(c,{people=6,night=true}={}){
 fill(c,0,0,c.w,50,night?DEEP:DUSK,NAVY,vgrad(0,50));
 for(let i=0;i<14;i++)set(c,(hash(i*13)*c.w)|0,(hash(i*29)*26)|0,PAPER);
 fill(c,0,56,c.w,16,SLATE,DEEP,.35);
 // Hall: pediment, columns, a lit door.
 fill(c,60,24,72,32,CREAM,GREY,.25);
 for(let i=0;i<10;i++)fill(c,56+i*4,23-i,80-i*8,1,GREY);
 for(let x=64;x<130;x+=10)fill(c,x,28,3,26,PAPER);
 fill(c,92,40,10,16,YELLOW);fill(c,90,56,14,2,YELLOW,SLATE,.5);
 // The queue, from the door to the right.
 const colours=[RED,WATER,MARSH,YELLOW,DUSK,MUD];
 for(let i=0;i<Math.max(0,Math.min(10,people));i++)person(c,138+i*5,58,colours[i%colours.length]);
}

// Spring, the marsh edge: the reeds thinning into open water, eat-outs where nutria have grazed
// the roots away, and one nutria for each marsh tile they occupy (up to ten).
function marshEdge(c,{nutria=3,drowned=0}={}){
 fill(c,0,0,c.w,30,SKY,HAZE,vgrad(0,30));
 fill(c,0,30,c.w,c.h-30,WATER,WATER_DK,vgrad(30,c.h-30));
 // The marsh platform, breaking up toward the right: solid reeds, then islands, then open water.
 const breakup=Math.min(.6,.25+drowned/120);
 for(let x=0;x<c.w;x++){
  const edge=x/c.w;
  for(let y=34;y<c.h;y++){
   const solid=hash(((x>>3)*97)+((y>>2)*13))>edge*1.1+breakup*(edge>.4?1:.3);
   if(solid)set(c,x,y,.35+.4*hash(x*31+y)>BAYER[y&3][x&3]?MARSH_DK:MARSH);
  }
  if(edge<.65&&hash(x*5)>.35)fill(c,x,30-((hash(x*11)*5)|0),1,5,MARSH_DK,MARSH,.3);
 }
 // Eat-outs: brown mud holes in the platform.
 for(let k=0;k<Math.min(8,2+nutria);k++){const x=(10+hash(k*41)*110)|0,y=(42+hash(k*17)*20)|0;fill(c,x,y,7,3,MUD,WATER_DK,.25)}
 // The nutria: brown bodies, a cream muzzle, a slate tail.
 for(let k=0;k<Math.max(0,Math.min(10,nutria));k++){
  const x=(8+k*17+hash(k*7)*6)|0,y=(44+hash(k*23)*16)|0;
  fill(c,x,y,6,3,MUD);fill(c,x+5,y-1,3,3,MUD);set(c,x+7,y,CREAM);set(c,x+6,y-1,DEEP);fill(c,x-3,y+2,3,1,SLATE);
 }
}

// The prologue: Ida, August 2021, at night. Behind the federal levee the houses have their lights on;
// outside it, the water is in the houses. One lit window per house that stays dry, and the number
// of houses outside the line follows the households the winter test finds (up to eight).
function storm(c,{outside=6}={}){
 fill(c,0,0,c.w,56,DEEP,NAVY,vgrad(0,56));
 for(let x=0;x<c.w;x++)for(let y=0;y<52;y++)if((x+y*2)%9===0&&hash(x*13+y)>.55)set(c,x,y,DUSK);
 const ground=50;
 fill(c,0,ground,92,c.h-ground,MARSH_DK,DEEP,.4);
 for(let i=0;i<4;i++){house(c,3+i*14,ground);set(c,5+i*14,ground-4,YELLOW);set(c,6+i*14,ground-4,YELLOW)}
 for(let x=60;x<92;x++){const rise=Math.min(x-60,91-x,10)*1.4,top=(ground-rise)|0;fill(c,x,top,1,(rise|0)+2,MARSH_DK,DEEP,.3);set(c,x,top,NAVY);set(c,x,top+1,NAVY)}
 const n=Math.max(1,Math.min(7,outside));
 for(let i=0;i<n;i++)house(c,98+i*13,ground,{wet:true});
 const water=ground-3;
 for(let y=water;y<c.h;y++)for(let x=88;x<c.w;x++){if(x<92&&y<ground+2&&[NAVY,MARSH_DK,DEEP].includes(c.px[y*c.w+x]))continue;set(c,x,y,(y-water)/(c.h-water)*.8+.1>BAYER[y&3][x&3]?DEEP:WATER_DK)}
 for(let x=90;x<c.w;x+=4)set(c,x+((hash(x)*3)|0),water,HAZE);
}

// The hyacinth bloom: a still fresh pond in the cypress-tupelo swamp, with floating green mats
// and pale flower spikes. One mat per mat on the map, up to eight.
function hyacinthPond(c,{mats=6}={}){
 fill(c,0,0,c.w,34,SKY,HAZE,vgrad(0,34));
 // Tree line behind the pond: dark trunks under a ragged canopy.
 // Tree line behind the pond: rounded cypress and tupelo crowns, lit on top, over dark trunks.
 for(let x=0;x<c.w;x++){const k=Math.floor(x/14),u=(x%14)/14,crown=Math.sin(u*Math.PI);
  const top=(22-crown*(6+hash(k*5)*6)-hash(x*3)*1.5)|0;
  fill(c,x,top,1,34-top,MARSH_DK,DEEP,(x2,y)=>y>29?.55:.1);set(c,x,top,MARSH);if(hash(x*7)>.5)set(c,x,top+1,MARSH)}
 for(let x=6;x<c.w;x+=14)fill(c,x+((hash(x)*3)|0),24,2,10,DEEP);
 fill(c,0,34,c.w,c.h-34,WATER_DK,WATER,vgrad(34,c.h-34));
 for(let y=36;y<c.h;y+=3)for(let x=0;x<c.w;x+=11)if(hash(x*7+y)>.6)fill(c,x+((hash(y)*6)|0),y,4,1,HAZE);
 const n=Math.max(1,Math.min(8,mats));
 for(let k=0;k<n;k++){
  const cx=(14+k*(c.w-28)/Math.max(1,n-1)+hash(k*19)*8-4)|0,cy=(42+hash(k*29)*20)|0,rw=(9+hash(k*5)*9)|0;
  for(let y=-3;y<=3;y++){const half=Math.round(rw*Math.sqrt(1-(y/3.6)**2));fill(c,cx-half,cy+y,half*2,1,MARSH,MARSH_DK,.3)}
  for(let f=0;f<3;f++){const fx=cx-rw/2+hash(k*13+f)*rw;fill(c,fx,cy-6,1,3,MARSH_DK);fill(c,fx-1,cy-8,3,2,HAZE,CREAM,.5)}
 }
}

const SCENES={nutria:marshEdge,'nutria-bank':marshEdge,'hyacinth-bloom':hyacinthPond,hyacinth:(c,s)=>hyacinthPond(c,{...s,mats:Math.max(1,s.mats??1)}),rain:ridgeRoad,quiet:(c,s)=>marshEdge(c,{...s,nutria:0}),storm,'data-center':dataCenter,tide:ridgeRoad,review:parishHall,removed:(c,s)=>parishHall(c,{...s,people:0})};

// Paint a scene into palette indices. type: a forecast type, or 'removed'.
export function paintScene(type,state={}){
 const c=canvas();(SCENES[type]??parishHall)(c,state);return c;
}
export function hasScene(type){return Boolean(SCENES[type])}

// Draw onto a canvas element (ART_W×ART_H; scale it up in CSS with image-rendering: pixelated).
export function drawScene(target,type,state){
 const c=paintScene(type,state),g=target.getContext('2d'),img=g.createImageData(c.w,c.h);
 const rgb=PALETTE.map(h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)));
 c.px.forEach((v,i)=>{const [r,gr,b]=rgb[v];img.data.set([r,gr,b,255],i*4)});
 target.width=c.w;target.height=c.h;g.putImageData(img,0,0);
}
