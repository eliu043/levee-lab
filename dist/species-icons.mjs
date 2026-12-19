// The nine species the habitat model counts, as item icons: 12×12 pixels in three tones
// (base, shade, highlight), shown for a chosen tile — never scattered across the map. On the
// map each species is a single pixel in its colour (SPECIES_COLOUR). Keys match habitatAt().
export const ICON_SIZE=12;
export const SPECIES_LABEL={bird:'wading birds',shrimp:'shrimp & redfish',alligator:'alligator',oyster:'oysters',crab:'blue crabs',dragonfly:'dragonflies',pollinator:'pollinators',beetle:'water beetles',raccoon:'raccoons'};
export const SPECIES_COLOUR={bird:'#ff4f9a',shrimp:'#ff7a1a',alligator:'#0e5a30',oyster:'#c4a15f',crab:'#2f6fd6',dragonfly:'#13b5df',pollinator:'#ffc21a',beetle:'#8a4fd0',raccoon:'#6b6760'};
export const ICONS={
 bird:{px:['......ccc...','.....cakaa..','......aaggg.','.....aa...gg','....aa......','..caaaaa....','.caaaaaab...','cbbaaaabb...','..bbbbbb....','....r..r....','....r..r....','...rr.rr....'],
  pal:{a:'#ff7fb0',b:'#e0508a',c:'#ffc2dc',k:'#23262e',g:'#8f8b80',r:'#d9475f'}},
 shrimp:{px:['............','............','............','....ccccc...','..ccaaaaaa.b','.caaaaaaaabb','akaaaaaaakbb','.aaaaaaaaabb','..bbbbbbbb.b','....bbbb....','............','............'],
  pal:{a:'#ff8a3d',b:'#c95a1c',c:'#ffc08f',k:'#23262e'}},
 alligator:{px:['............','............','............','............','...c.c.c....','..caaaaaaccc','aaaaaaaaakaa','.bbaaaaaaaaa','..bbbbbbwbwb','...b..b.....','............','............'],
  pal:{a:'#3f9b3a',b:'#24662a',c:'#7ccf5a',k:'#23262e',w:'#ffffff'}},
 oyster:{px:['............','............','............','....cc......','...caac.....','..caabaac...','.caabaabaac.','.abaabaabaa.','abaabaabaaab','.bbbbbbbbbb.','............','............'],
  pal:{a:'#e9dcc0',b:'#a89878',c:'#fff6e2'}},
 crab:{px:['............','............','.rr......rr.','r.r......r.r','.aa......aa.','..a.k..k.a..','..caaaaaac..','.caaaaaaaac.','aabbbbbbbbaa','a.b.b..b.b.a','.b.b....b.b.','............'],
  pal:{a:'#3d8fd6',b:'#1f5fa8',c:'#8cc8f2',k:'#23262e',r:'#e0303a'}},
 dragonfly:{px:['............','.....kk.....','.....aa.....','cccc.aa.cccc','ccccbaabcccc','cccc.aa.cccc','.cc..aa..cc.','.....aa.....','.....bb.....','.....bb.....','.....b......','............'],
  pal:{a:'#13b5df',b:'#0b7fa3',c:'#cfeffa',k:'#23262e'}},
 pollinator:{px:['............','............','....cc.cc...','....cccccc..','..yykyyk.k..','.yykyykyykk.','.yykyykyykk.','..yykyykyk..','...k.k.k....','............','............','............'],
  pal:{y:'#ffc21a',k:'#23262e',c:'#dff1f8'}},
 beetle:{px:['............','............','............','....kkkk....','...baacab...','k.baaaabab.k','.baacaabaab.','k.baaaabab.k','..baaaabab..','...bbbbbb...','............','............'],
  pal:{a:'#8a4fd0',b:'#5a2f93',c:'#c9a6f2',k:'#23262e'}},
 raccoon:{px:['............','............','.bb......bb.','.bab....bab.','..aaaaaaaa..','.aakkaakkaa.','aakwkaakwkaa','aakkkaakkkaa','.aaaaccaaaa.','..aaakkaaa..','...aaaaaa...','............'],
  pal:{a:'#9a958a',b:'#5f5b53',c:'#e9e5da',k:'#2c2a27',w:'#ffffff'}}
};
const FADED='#b9b6ad';
// An icon as an SVG string. `faded` greys it (habitat that is failing); outlines stay dark.
export function iconSVG(key,{size=24,faded=false,title=SPECIES_LABEL[key]??key}={}){
 const ic=ICONS[key];if(!ic)return '';
 const rects=ic.px.flatMap((row,r)=>[...row].flatMap((ch,c)=>ch==='.'?[]:[`<rect x="${c}" y="${r}" width="1" height="1" fill="${faded&&ch!=='k'?FADED:ic.pal[ch]}"/>`])).join('');
 return `<svg class="species-icon" viewBox="0 0 ${ICON_SIZE} ${ICON_SIZE}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="${title}">${rects}</svg>`;
}

// The three roles, drawn as what each works on: marsh reeds, a levee holding water, a house.
export const ROLE_ICONS={
 ecologist:{px:['....bb......','....bb..bb..','....bb..bb..','....g...bb..','.a..g...g..a','.aa.g..g..aa','..a.g.g..a..','..aag.g.aa..','...agggga...','...agggga...','..cccccccc..','............'],
  pal:{a:'#8fd14f',g:'#3f9b3a',b:'#8a5a2b',c:'#cdb88e'}},
 planner:{px:['............','............','............','............','.....hhhhh..','rrrrkkkkkkk.','wwwkkkkkkkkk','wwkkkkkkkkkk','wkkkkkkkkkkk','eeeeeeeeeeee','eeeeeeeeeeee','............'],
  pal:{k:'#1f2a5c',h:'#5a6694',w:'#46a9e0',r:'#9ad7ef',e:'#cdb88e'}},
 developer:{px:['............','.....kk.....','....kkkk....','...kkkkkk...','..kkkkkkkk..','.kkkkkkkkkk.','..owwwwwws..','..oyywwwws..','..oyywddws..','..owwwddws..','.eeeeeeeeee.','............'],
  pal:{k:'#1f2a5c',w:'#f6f4ee',s:'#dcd8cc',o:'#8b8a83',y:'#ffcf3f',d:'#1f2a5c',e:'#cdb88e'}}
};
export function roleIconSVG(role,{size=24,title=role}={}){
 const ic=ROLE_ICONS[role];if(!ic)return '';
 const rects=ic.px.flatMap((row,r)=>[...row].flatMap((ch,c)=>ch==='.'?[]:[`<rect x="${c}" y="${r}" width="1" height="1" fill="${ic.pal[ch]}"/>`])).join('');
 return `<svg class="role-icon" viewBox="0 0 ${ICON_SIZE} ${ICON_SIZE}" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}
