// Daylight versions of the story panels' ink, reed greens and bayou blues.
export const landscapeColours = {
 marsh: ['#9eaf65', '#b5bb72', '#8eaa66'],
 forest: ['#67855b', '#758e60', '#587e59'],
 water: ['#75aabc', '#80afbf', '#70a4b9'],
 mud: ['#b49c70', '#bda47a', '#a9916a'],
};

const reed = [' ..+.', ' +.# ', '  #+ ', '. + .', '+### '];
const bankReed = ['    .  ', ' .  .+ ', ' . +#  ', ' + ## .', ' #+#+ +', ' .### #', ' .+####'];
const rush = [' .   ', ' #  .', ' +  #', ' # .+', ' # ##', '.####'];
const cypress = ['  ..   ', ' .++#. ', '.++++# ', '.++### ', ' +###  ', '  ##   ', '  .#   '];
const tupelo = ['  ..   ', ' .++#. ', '.++++#.', '++#+###', ' ##### ', '  .#   '];
const uprightCypress = ['   .   ', '  .+.  ', ' .++#  ', ' .++## ', ' .++## ', '.++### ', ' +#### ', '  ###  ', '   #   ', '   #   '];
const reedInk = {'.':'#c9c785', '+':'#84964d', '#':'#5d7647'};
const leafInk = {'.':'#8ca76c', '+':'#668d56', '#':'#3e654d'};

function noise(seed) {
 const bits = Math.imul(seed ^ (seed >>> 13), 0x85ebca6b);
 return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

export function landscapeGround(tile) {
 const colours = landscapeColours[tile.type];
 if (!colours) return null;
 const variation = Math.sin(tile.x * .72 + tile.y * .36) + Math.cos(tile.y * .91 - tile.x * .25);
 return colours[variation > .65 ? 1 : variation < -.65 ? 2 : 0];
}

function stamp(g, x, y, px, rows, ink) {
 const left = Math.round(x - rows[0].length * px / 2);
 const top = Math.round(y - (rows.length - 1) * px);
 rows.forEach((row, dy) => {
  for (let dx = 0; dx < row.length; dx++) {
   const colour = ink[row[dx]];
   if (!colour) continue;
   g.fillStyle = colour;
   g.fillRect(left + dx * px, top + dy * px, px, px);
  }
 });
}

export function landscapeMarks(g, tile, project, pixel, flooded) {
 const {type, x, y} = tile;
 const seed = x * 1877 + y * 6553;
 const px = Math.max(1, Math.round(pixel));
 const place = n => project(.16 + .68 * noise(seed + n * 43), .16 + .68 * noise(seed + n * 79 + 701));
 const flecks = type === 'water' ? (noise(seed + 30) < .56 ? 1 : 2) : type === 'marsh' ? 9 : 6;
 for (let n = 1; n <= flecks; n++) {
  const [sx, sy] = place(n);
  const light = noise(seed + n * 167) > .49;
  g.fillStyle = type === 'water' ? (light ? '#a6c9d0' : '#5e97ad') : (light ? '#d2cd90' : '#405e44');
  g.globalAlpha = type === 'water' ? .7 : flooded ? .25 : .46;
  const width = type === 'water' && light ? (n === 1 ? 5 : 2) : n % 3 === 0 ? 2 : 1;
  g.fillRect(Math.round(sx - px * width / 2), Math.round(sy), px * width, px);
 }
 g.globalAlpha = 1;

 if (type === 'marsh') {
  const count = noise(seed + 76) > .42 ? 2 : 1;
  g.globalAlpha = flooded ? .59 : .92;
  for (let n = 0; n < count; n++) {
   const [sx, sy] = place(n + 12);
   stamp(g, sx, sy, px, reed, reedInk);
  }
  g.globalAlpha = 1;
 }
}

// Across is positive on the bank and negative on the water. Stepped profiles cut across
// the surveyed cell edge while keeping the actual land cover and hit surface intact.
export function landscapeShore(g, water, bank, project, pixel, {flooded, waterRoom}) {
 const seed = water.x * 1877 + water.y * 6553 + bank.x * 181 + bank.y * 149;
 const marshBank = bank.type === 'marsh' || bank.type === 'mud';
 const muddy = bank.type === 'mud' || noise(seed + 112) > (marshBank ? .18 : .56);
 const shoal = noise(seed + 197);
 const step = 1 / 8;
 const px = Math.max(1, Math.round(pixel));
 const profile = (offset, core, range, side) => Array.from({length: 8}, (_, i) => {
  const taper = i === 0 || i === 7 ? .38 : 1;
  const depth = (core + range * noise(seed + offset + Math.floor(i / 2) * 43)) * taper;
  return side * Math.round(depth * 24) / 24;
 });
 const strip = (edges, inner, colour, opacity, trim = 0) => {
  g.beginPath();
  g.moveTo(...project(trim * step, inner));
  for (let i = trim; i < edges.length - trim; i++) {
   g.lineTo(...project(i * step, edges[i]));
   g.lineTo(...project((i + 1) * step, edges[i]));
  }
  g.lineTo(...project((edges.length - trim) * step, inner));
  g.closePath();
  g.fillStyle = colour;
  g.globalAlpha = opacity;
  g.fill();
  g.globalAlpha = 1;
 };
 strip(profile(13, .13 * waterRoom, (.24 + .21 * shoal) * waterRoom, -1), .015, '#a4c4bb', .88);
 if (shoal > .38) {
  const trim = shoal > .7 ? 1 : 2;
  strip(profile(29, .073 * waterRoom, .22 * waterRoom, -1), -.025, '#cfdbbf', .9, trim);
 }
 if (muddy) {
  strip(profile(110, .11, .23, 1), -.045, flooded ? '#8d9c80' : '#a99569', .94);
  strip(profile(205, .035, .085, 1), -.055, '#736f53', flooded ? .42 : .66);
 }
 if (marshBank && noise(seed + 90) > .32) {
  const start = .12 + .64 * noise(seed + 128);
  const count = noise(seed + 208) > .5 ? 5 : 3;
  for (let i = 0; i < count; i++) {
   const along = Math.max(.02, Math.min(.98, start + (i - 1) * .09));
   const across = -.10 + .25 * noise(seed + 371 + i * 47);
   const [sx, sy] = project(along, across);
   g.fillStyle = '#586651';
   g.globalAlpha = .4;
   g.fillRect(Math.round(sx - 2 * px), Math.round(sy), 5 * px, px);
   g.globalAlpha = flooded ? .70 : 1;
   stamp(g, sx, sy, px, i % 3 === 1 ? rush : bankReed, reedInk);
  }
  g.globalAlpha = 1;
 }
}

export function landscapeHouseShadow(g, x, y, pixel) {
 const px = Math.max(1, Math.round(pixel));
 g.globalAlpha = .44;
 stamp(g, x + 4 * px, y + 4 * px, px, [
  '   #######   ',
  ' ############',
  '#############',
  '  ###########',
  '    #######  ',
  '       ##    ',
 ], {'#':'#484b39'});
 g.globalAlpha = 1;
}

export function landscapeCanopy(g, tile, project, pixel, upright = false) {
 const px = Math.max(1, Math.round(pixel));
 const seed = tile.x * 1877 + tile.y * 6553;
 const count = noise(seed + 22) > .31 ? 2 : 1;
 for (let n = 0; n < count; n++) {
  const u = (n === 0 ? .27 : .69) + .18 * noise(seed + 70 + n);
  const v = (n === 0 ? .26 : .58) + .22 * noise(seed + 33 + n);
  const [x, y] = project(u, v);
  g.fillStyle = '#405e44';
  g.globalAlpha = .35;
  g.fillRect(Math.round(x - px * 2), Math.round(y), px * 6, px * 2);
  g.globalAlpha = 1;
  const crown = noise(seed + n * 53) > .42 ? (upright ? uprightCypress : cypress) : tupelo;
  stamp(g, x, y, px, crown, leafInk);
 }
}

// Straight-on gable and façade; the doorstep anchors the sprite to its plan location.
export function landscapeHouseElevation(g, hit, x, y, groundY, pixel, risk, hitColour) {
 const px = Math.max(1, Math.round(pixel));
 const left = Math.round(x - 6.5 * px), base = Math.round(y);
 const rect = (dx, dy, width, height, colour) => {
  const box = [left + dx * px, base + dy * px, width * px, height];
  g.fillStyle = colour;
  g.fillRect(...box);
  hit.fillStyle = hitColour;
  hit.fillRect(...box);
 };
 const posts = Math.round(groundY) - base;
 if (posts > 0) {
  rect(2, 0, 1, posts, '#6f654f');
  rect(10, 0, 1, posts, '#6f654f');
 }
 rect(1, -7, 11, 7 * px, '#f8eed7');
 rect(1, -1, 11, px, '#b9ab8c');
 rect(3, -5, 2, 2 * px, '#52645f');
 rect(8, -5, 2, 2 * px, '#52645f');
 rect(6, -4, 1, 4 * px, '#756952');
 for (let row = 0; row < 5; row++) rect(5 - row, row - 13, 3 + row * 2, px, risk);
 rect(0, -8, 13, 2 * px, risk);
 rect(0, -6, 13, px, '#796659');
}
