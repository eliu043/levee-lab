// Everything that stands on the land, drawn pixel by pixel at the landscape's own resolution: no outlines,
// light from the upper left, a few flat tones per material. Sprites are built once per size and cached;
// each is anchored at the middle of its foot.
export const rnd=(i,k)=>{let n=Math.imul(i+1,374761393)+Math.imul(k+7,668265263);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};

import {LOOKS} from './seasons.mjs';
// Colours shared by every season; setLook() adds the season's own greens, reeds, banks and windows.
export const C={
 plum:'#43304f',bark:'#a07a62',barkLight:'#e0c4a4',barkDark:'#5e4048',
 wall:'#fff1d8',wallShade:'#dcb99a',wallDark:'#b98d78',glass:'#6fb0c0',door:'#8c4a3c',
 roofDry:['#62a39c','#4b8583'],roofLater:['#f2a27b','#d58262'],roofNow:['#e5533c','#ba3a32'],
 gold:'#ffc83d',ochre:'#b3934f',straw:'#c9a84a',olive:'#8c8350',moss:'#5f6a45',deep:'#414b39',
 reed:'#a39277',reedHead:'#69425c',reedLight:'#8a5a75',
 bank:'#87804f',bankLight:'#a1955a',bankDark:'#655f42',crest:'#fbe6b8',crestEdge:'#cfa878',
 white:'#fffaf0',stake:'#e5533c'
};
const cache=new Map();
let look=0,FOLIAGE;
export function setLook(n){look=n;FOLIAGE=LOOKS[n].foliage.map(f=>f.map(c=>'#'+c));Object.assign(C,LOOKS[n].sprite)}
setLook(0);
function sprite(key,w,h,paint){
 key=look+key;let c=cache.get(key);if(c)return c;
 c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
 paint((x,y,col,ww=1,hh=1)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),ww,hh)},w,h);
 cache.set(key,c);return c;
}
export const stamp=(g,s,x,y)=>g.drawImage(s,Math.round(x-s.width/2),Math.round(y-s.height+1));
// The same sprite leaning by d pixels: the foot stays put, the crown moves most.
export function lean(g,s,x,y,d){
 if(!d)return stamp(g,s,x,y);
 const X=Math.round(x-s.width/2),Y=Math.round(y-s.height+1),w=s.width,a=Math.round(s.height*.42),b=Math.round(s.height*.72);
 g.drawImage(s,0,0,w,a,X+d,Y,w,a);g.drawImage(s,0,a,w,b-a,X+Math.round(d/2),Y+a,w,b-a);g.drawImage(s,0,b,w,s.height-b,X,Y+b,w,s.height-b);
}
// A slow breath: everything above the waist settles by one pixel.
export function breathe(g,s,x,y,d){
 if(!d)return stamp(g,s,x,y);
 const X=Math.round(x-s.width/2),Y=Math.round(y-s.height+1),w=s.width,a=Math.round(s.height*.55);
 g.drawImage(s,0,a,w,s.height-a,X,Y+a,w,s.height-a);g.drawImage(s,0,0,w,a,X,Y+1,w,a);
}
const step=s=>Math.max(.4,Math.round(s*8)/8);

// Bald cypress: a flared, banded trunk under separate ragged pads of foliage.
export function tree(v,size){
 const s=step(size),H=Math.round(36*s),W=Math.round(21*s)|1;
 return sprite(`tree${v}:${s}`,W,H,put=>{
  const mid=(W-1)/2,tw=Math.max(1,Math.round(1.8*s)),top=Math.round(H*.22),tones=FOLIAGE[v%7===0?2:v%2];
  for(let y=top;y<H;y++){
   const flare=y>H-4*s?Math.round((y-(H-4*s))*.55):0;
   for(let x=-flare;x<tw+flare;x++)put(mid-tw/2+x,y,x<=0?C.barkLight:C.bark);
   if(rnd(v*31+y,3)>.74)put(mid-tw/2,y,C.barkDark,Math.max(1,tw-1));
  }
  const pads=[[0,.15,.27,.12],[-.2,.27,.28,.1],[.2,.34,.28,.1],[-.1,.46,.36,.1],[.14,.57,.3,.07]].map(([a,b,c,d],k)=>[mid+(a+(rnd(v,k)-.5)*.12)*W,b*H,c*W*(.9+.3*rnd(v,k+9)),d*H]);
  for(let y=0;y<H*.72;y++)for(let x=0;x<W;x++)for(const [cx,cy,rx,ry] of pads){
   const dx=(x-cx)/rx,dy=(y-cy)/ry,n=rnd(v*997+(y>>1)*61+(x>>1),21);
   if(dx*dx+dy*dy+n*.5>1.1)continue;
   const light=-dx*.35-dy*.75+(rnd(v*13+y*W+x,5)-.5)*.5;put(x,y,tones[light<-.6?0:light<-.1?1:light<.35?2:light<.75?3:4]);
  }
  // Spanish moss hanging from the undersides of the pads.
  if(s>.6&&v%7)for(const [k,[cx,cy,rx,ry]] of pads.entries())for(let q=0;q<3;q++)if(rnd(v*7+k,q+50)>.35){const x=cx+(rnd(v+k,q+60)-.5)*rx*1.5,len=2+Math.round(4*s*rnd(v+k,q+70));for(let y=0;y<len;y++)put(x,cy+ry*.7+y,y<len-1?'#a9bf95':'#c9d8b0')}
 });
}
// A tussock: blades fanning from a dark root, some tipped with gold.
export function tuft(v,size,gold=true){
 const s=step(size),W=Math.round(15*s)|1,H=Math.max(4,Math.round(10*s));
 return sprite(`tuft${v}${gold}:${s}`,W,H,put=>{
  const mid=(W-1)/2,n=Math.max(5,Math.round(11*s));
  for(let k=0;k<n;k++){const a=(k/(n-1)-.5)*2,len=H*(.55+.45*rnd(v,k))*(1-.35*a*a);
   for(let q=0;q<len;q++){const f=q/len;put(mid+a*(W*.2+W*.3*f*f),H-1-q,f<.35?C.deep:f<.65?C.moss:gold&&rnd(v,k+40)>.45&&f>.72?C.gold2:f<.85?C.olive:gold?C.straw:C.tip)}}
 });
}
export function reeds(v,size){
 const s=step(size),W=Math.round(15*s)|1,H=Math.round(19*s);
 return sprite(`reed${v}:${s}`,W,H,put=>{
  for(let k=0;k<4;k++){const x=Math.round((.12+.76*(k+.6*rnd(v,k))/4)*W),h=H*(.5+.5*rnd(v,k+8)),y0=H-h,lean=rnd(v,k+16)>.5?1:-1;
   for(let y=y0+2;y<H;y++)put(x,y,C.reed);
   for(let q=0;q<Math.max(3,5*s);q++)put(x+(q<2?lean:0),y0+q,q%3?C.reedHead:C.reedLight);
   if(s>.7){put(x-lean,y0+5*s,C.reedHead);put(x-lean,y0+5*s+1,C.reedHead)}}
 });
}
// A raised-cottage front: ridge lit, battens, deep eave, porch posts, shutters and a chimney.
export function house(risk,size,raised){
 const s=step(size),w=Math.max(8,Math.round(19*s)),side=Math.max(2,Math.round(4*s)),wall=Math.max(4,Math.round(8*s)),roof=Math.max(3,Math.round(8*s)),legs=raised?Math.max(2,Math.round(6*s)):1,up=Math.round(2*s);
 return sprite(`house${risk}:${s}:${legs}`,w+side+3,up+roof+wall+legs,put=>{
  const [lit,dim]=risk==='now'?C.roofNow:risk==='later'?C.roofLater:C.roofDry,glow=risk==='now'?'#ff8460':risk==='later'?'#ffc7a3':'#8cc7bb',y=up+roof,foot=y+wall;
  for(let k=0;k<=3;k++)put(1+k*(w-1)/3,foot,C.barkDark,1,legs);put(w+side,foot,C.barkDark,1,legs);
  put(1,y,C.wall,w,wall);put(1+w,y,C.wallShade,side,wall);
  if(wall>5)for(let q=y+2;q<foot;q+=2)put(1,q,'#f3dcbc',w,1);
  put(1,y,C.wallDark,w+side,1);put(1,foot-1,C.barkLight,w,1);put(1+w,foot-1,C.wallDark,side,1);
  for(let r=0;r<roof;r++){const o=Math.round((1-r/(roof-1))*side*.75);for(let x=0;x<w+2;x++)put(o+x,up+r,r===0?glow:r===roof-1||(x+o)%4===0?dim:lit);put(o+w+2,up+r,dim,Math.max(0,Math.round(r/(roof-1)*side*.8)),1)}
  if(s>.6){const cx=Math.round(w*.72),cw=Math.max(2,Math.round(2.4*s));put(cx,0,C.door,cw,up+2);put(cx,0,C.barkLight,cw,1)}
  const dh=Math.max(2,wall-2),dw=Math.max(1,Math.round(2.4*s)),dx=1+Math.round(w*.42),q=Math.max(1,Math.round(2.6*s)),wy=y+Math.max(1,Math.round(2*s));
  put(dx,foot-dh,C.door,dw,dh);
  for(const f of [.14,.7]){const x=1+Math.round(w*f);put(x,wy,C.glass,q,q+1);if(q>1){put(x,wy,C.glint);put(x-1,wy,'#4b8583',1,q+1);put(x+q,wy,'#4b8583',1,q+1)}}
  if(s>.7){put(1,y,C.white,1,wall);put(w,y,C.white,1,wall)}
 });
}
export function block(tall,risk,size){
 const s=step(size),w=Math.max(8,Math.round(18*s)),side=Math.max(2,Math.round(4*s)),h=Math.max(6,Math.round((tall?25:14)*s)),top=Math.max(2,Math.round(3*s));
 return sprite(`block${tall}${risk}:${s}`,w+side,h+top,put=>{
  const [lit,dim]=risk==='now'?C.roofNow:risk==='later'?C.roofLater:C.roofDry;
  for(let r=0;r<top;r++){const o=Math.round((1-r/top)*side);put(o,r,r?lit:dim,w,1);put(o+w,r,dim,side-o,1)}
  put(0,top,C.wall,w,h);put(w,top,C.wallShade,side,h);put(0,top+h-1,C.wallDark,w+side,1);
  for(let y=top+2;y<top+h-2;y+=3){for(let x=2;x<w-1;x+=3)put(x,y,rnd(x*7+y,tall?4:2)>.86?'#ffd56b':C.glass);if(side>2)put(w+1,y,C.wallDark,1,1)}
 });
}
const ART={
 person:["...hhh...","..hhhhj..","..jfffj..","...ffe...","..ssssz..",".sspppzz.",".sspppzz.",".s.ppp.z.",".f.ttt.e.","...ttt...","...t.l...","...t.l...","..kk.kk.."],
 personSmall:["..hh..",".hhhj.","..fe..",".sspz.",".sppz.","..tt..","..tl..","..k.k."],
 wadingSmall:["..hh..",".hhhj.","..fe..",".sspz.",".sppz.","wwwwww"],
 egretSmall:["..w.","..w.","www.",".k.."],
 wading:["...hhh...","..hhhhj..","..jfffj..","...ffe...","..ssssz..",".sspppzz.",".sspppzz.",".f.ppp.e.","wwwwwwwww",".ww...ww."],
 egret:["...ww..","..o.w..","....w..","...ww..","..www..",".wwww..","wwwg...","..k....","..k....","..k...."],
 egretDip:["...www..",".wwwww..","wwwg.ww.",".k....w.",".k....o.",".k......"],
 nutria:["....bb..",".bbbbbbk","bbbbbbb.","t.d..d.."],
 gator:["...m..m.....","mmmmmmmmmmg.",".dmmmmmmmggg","..d....d...."]
};
const INKS={j:'#d08a2a',e:'#a5623f',l:'#4a3a66',h:'#ffc23d',f:'#cf8a5c',p:'#4a3d66',k:'#43304f',w:C.white,o:'#ff9f3a',g:'#c9c3d6',b:'#95603c',d:'#5e4038',t:'#5f4c82',m:'#4f7a46'};
const SHIRTS=['#ff9440','#d9608c','#3fa7a8','#f2694b'],SHADE=['#cf6c2c','#a8436c','#2c7f86','#bd4737'];
export function figure(name,v=0){
 const art=ART[name];return sprite(`${name}${v}`,art[0].length,art.length,put=>art.forEach((row,y)=>[...row].forEach((c,x)=>{if(c!=='.')put(x,y,c==='s'?SHIRTS[v%4]:c==='z'?SHADE[v%4]:name.startsWith('wading')&&c==='w'?'#e2f4ee':name==='gator'&&c==='g'?'#79a255':INKS[c])})));
}
