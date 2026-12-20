// Connect displayed embankments along the classified defense path. No physics changes.
export function leveeConnections(w,i,width=36){
 const t=w.tiles[i],height=w.tiles.length/width,isDefense=(x,y)=>x>=0&&x<width&&y>=0&&y<height&&((w.tiles[y*width+x].type==='levee')||(w.tiles[y*width+x].mappedDefense&&!w.tiles[y*width+x].defenseRemoved));
 const result=[];
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(isDefense(t.x+dx,t.y+dy))result.push([dx,dy]);
 for(const [dx,dy] of [[1,1],[1,-1],[-1,1],[-1,-1]])if(isDefense(t.x+dx,t.y+dy)&&!isDefense(t.x+dx,t.y)&&!isDefense(t.x,t.y+dy))result.push([dx,dy]);
 return result.length?result:[[1,0],[-1,0]];
}
function pixelLine(g,a,b,size,color){const steps=Math.max(1,Math.ceil(Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y))));g.fillStyle=color;for(let k=0;k<=steps;k++)g.fillRect(Math.round(a.x+(b.x-a.x)*k/steps-size/2),Math.round(a.y+(b.y-a.y)*k/steps-size/2),size,size)}
export function drawLevee(g,w,i,c,{isometric=false,size=32,context=false}={}){
 const t=w.tiles[i],scale=size/32,vectors=leveeConnections(w,i),segments=vectors.map(([dx,dy])=>({x:c.x+(isometric?(dx-dy)*size/4:dx*size/2),y:c.y+(isometric?(dx+dy)*size/8:dy*size/2)}));
 if(context){for(const end of segments)pixelLine(g,c,end,1,'#a8894e');return}
 for(const [width,color,offset] of [[9,'#817d54',3],[8,'#81905b',1],[5,'#b7bc7e',0],[3,'#efe2b6',-1]])for(const end of segments)pixelLine(g,{x:c.x,y:c.y+offset*scale},{x:end.x,y:end.y+offset*scale},Math.max(1,Math.round(width*scale)),color);
 if(t.leveeHealth<3){g.fillStyle='#92714b';g.fillRect(Math.round(c.x-2*scale),Math.round(c.y-2*scale),Math.round(5*scale),Math.round(4*scale));if(t.leveeHealth===1){g.fillStyle='#695c43';g.fillRect(Math.round(c.x-scale),Math.round(c.y-scale),Math.max(1,Math.round(2*scale)),Math.round(3*scale))}}
}

// The levee's centreline. The defense is rasterized to every cell it crosses, so a diagonal run is a
// staircase two cells thick, sometimes a 2×2 block; joining each cell to every neighbour draws loops and
// spurs. Instead each connected run is reduced to one path: the shortest 8-connected route between its
// ends (cells on the board edge, or dead ends), with stubs of two cells or fewer pruned. Returns
// polylines of tile indices; `out` gives, for an end on the board edge, the step off the board, so the
// line runs to the edge instead of stopping at a cell centre. Display only: the model's defense is unchanged.
export function leveeSkeleton(w,width=36,isLevee=t=>t.type==='levee'){
 const T=w.tiles,height=T.length/width,on=i=>i>=0&&isLevee(T[i]);
 const nb=i=>{const x=i%width,y=(i-x)/width,r=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=width||Y>=height)continue;const j=Y*width+X;if(on(j))r.push([j,dx&&dy?Math.SQRT2:1])}return r};
 const edge=i=>{const x=i%width,y=(i-x)/width;return x===0?[-1,0]:x===width-1?[1,0]:y===0?[0,-1]:y===height-1?[0,1]:null};
 const seen=new Set(),lines=[],out=new Map();
 for(let s=0;s<T.length;s++){if(!on(s)||seen.has(s))continue;
  const comp=[s];seen.add(s);for(let k=0;k<comp.length;k++)for(const [j] of nb(comp[k]))if(!seen.has(j)){seen.add(j);comp.push(j)}
  // Shortest paths from a start cell; ends are edge cells and dead ends, one per cluster of touching cells.
  const dijkstra=src=>{const dist=new Map([[src,0]]),prev=new Map(),todo=[src];while(todo.length){todo.sort((a,b)=>dist.get(a)-dist.get(b));const u=todo.shift();for(const [v,c] of nb(u)){const d=dist.get(u)+c;if(d<(dist.get(v)??Infinity)-1e-9){dist.set(v,d);prev.set(v,u);todo.push(v)}}}return {dist,prev}};
  let ends=comp.filter(i=>edge(i)||nb(i).length<=1);const kept=[];for(const e of ends)if(!kept.some(k=>nb(k).some(([j])=>j===e)))kept.push(e);ends=kept;
  if(ends.length<2){const a=dijkstra(comp[0]).dist,far=[...a].sort((p,q)=>q[1]-p[1])[0][0],b=dijkstra(far).dist,far2=[...b].sort((p,q)=>q[1]-p[1])[0][0];ends=far===far2?[far]:[far,far2]}
  if(ends.length===1){lines.push([ends[0]]);const o=edge(ends[0]);if(o)out.set(ends[0],o);continue}
  // The union of shortest paths from the first end to every other end: a tree with no loops.
  const {prev}=dijkstra(ends[0]),adj=new Map(),link=(a,b)=>{(adj.get(a)??adj.set(a,new Set()).get(a)).add(b);(adj.get(b)??adj.set(b,new Set()).get(b)).add(a)};
  for(const e of ends.slice(1)){let v=e;while(prev.has(v)){link(v,prev.get(v));v=prev.get(v)}}
  // Prune stubs: a branch of two cells or fewer ending away from the board edge.
  for(let again=true;again;){again=false;for(const [v,set] of adj){if(set.size!==1||edge(v))continue;const path=[v];let u=v,p=null;
   while(adj.get(u)?.size<=2&&path.length<=3){const nxt=[...adj.get(u)].find(x=>x!==p);if(nxt==null)break;p=u;u=nxt;if(adj.get(u).size!==2)break;path.push(u)}
   if(adj.get(u)?.size>=3&&path.length<=2){for(const q of path){for(const r of adj.get(q))adj.get(r)?.delete(q);adj.delete(q)}again=true;break}}}
  // Walk the tree into polylines between ends and junctions.
  const done=new Set(),key=(a,b)=>a<b?a+','+b:b+','+a,stop=v=>adj.get(v).size!==2;
  for(const [v] of adj){if(!stop(v))continue;for(const n of adj.get(v)){if(done.has(key(v,n)))continue;const line=[v];let p=v,u=n;done.add(key(v,n));
   while(true){line.push(u);if(stop(u))break;const nxt=[...adj.get(u)].find(x=>x!==p);done.add(key(u,nxt));p=u;u=nxt}lines.push(line)}}
  for(const e of ends){const o=edge(e);if(o&&adj.has(e))out.set(e,o)}
 }
 return {lines,out};
}
