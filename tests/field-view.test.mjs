import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPlaceWorld,households,habitatAt} from '../dist/island-model.mjs';
import {cellBeads,fieldPalette,accents,isDefense} from '../dist/field-view.mjs';
import {SPECIES_COLOUR,ICONS,iconSVG} from '../dist/species-icons.mjs';
const preserve=JSON.parse(readFileSync(new URL('../dist/data/playable-places.json',import.meta.url))).places.find(p=>p.id==='preserve');

test('a healthy marsh cell is nine pixels; starved marsh thins to five',()=>{
 assert.equal(cellBeads({type:'marsh'}).length,9);
 assert.equal(cellBeads({type:'marsh'},{starved:true}).length,5);
 assert.ok(cellBeads({type:'marsh'},{starved:true}).every(b=>b.c===fieldPalette.marshStarved));
});

test('each species is one pixel in its colour, from the centre out, never more than the cell holds',()=>{
 const beads=cellBeads({type:'marsh'},{species:['bird','alligator']});
 assert.equal(beads.length,9);
 assert.deepEqual(beads.filter(b=>b.species).map(b=>[b.k,b.c]),[[4,SPECIES_COLOUR.bird],[0,SPECIES_COLOUR.alligator]]);
 const crowded=cellBeads({type:'marsh'},{species:Object.keys(SPECIES_COLOUR),starved:true});
 assert.equal(crowded.length,5,'a starved cell has room for five species at most');
});

test('one white pixel per household, red in the winter water; levees carry no pixels',()=>{
 const w=createPlaceWorld(preserve,'field-check','planner');
 const i=w.tiles.findIndex(t=>t.type==='developed'&&!t.dataCenter),t=w.tiles[i],n=households(t);
 assert.equal(cellBeads(t).filter(b=>b.home&&b.c===fieldPalette.home).length,n);
 assert.equal(cellBeads(t,{wet:true}).filter(b=>b.home&&b.c===accents.threat).length,n);
 const lev=w.tiles.find(t=>isDefense(t));
 assert.deepEqual(cellBeads(lev),[]);
});

test('every species the habitat model can name has a colour and an icon',()=>{
 const w=createPlaceWorld(preserve,'field-check','ecologist');
 const keys=new Set(w.tiles.flatMap((_,i)=>Object.keys(habitatAt(w,i))));
 for(const k of keys){assert.ok(SPECIES_COLOUR[k],`${k} colour`);assert.ok(ICONS[k],`${k} icon`);assert.match(iconSVG(k),/<svg/)}
 for(const k of Object.keys(ICONS))assert.ok(ICONS[k].px.length===12&&ICONS[k].px.every(r=>r.length===12),`${k} is 12×12`);
});

test('each playable role has a 12×12 pixel icon',async()=>{
 const {ROLE_ICONS,roleIconSVG}=await import('../dist/species-icons.mjs');
 for(const role of ['ecologist','planner','developer']){
  const ic=ROLE_ICONS[role];assert.ok(ic.px.length===12&&ic.px.every(r=>r.length===12),`${role} is 12×12`);
  for(const row of ic.px)for(const ch of row)if(ch!=='.')assert.ok(ic.pal[ch],`${role} colour ${ch}`);
  assert.match(roleIconSVG(role),/<svg/);
 }
});
