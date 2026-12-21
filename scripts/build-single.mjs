// Builds the game as one self-contained file, submission/index.html: the horizon page with its
// styles, font, scripts and data inline, so it opens from disk with no network requests.
//
//   node scripts/build-single.mjs
//
// The modules are joined without a bundler. They form no import cycles and export only functions,
// constants and lists, so each module runs once, in dependency order, inside its own function scope,
// and hands its exports on as an object. Node imports each module to learn its export names, so
// multi-name `export const` lines need no parsing. The entry module (horizon.mjs) runs last, at the
// top of an inline module script, which keeps its top-level await.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
const outDir=path.join(root,'submission');
const ENTRY='horizon.mjs';
const DATA=['data/playable-places.json','data/preserve-surroundings.json'];
const read=f=>fs.readFileSync(path.join(dist,f),'utf8');

// ---- Modules, in the order they must run ---------------------------------------------------------
const IMPORT=/^\s*import\s*\{([^}]*)\}\s*from\s*['"]\.\/([^'"]+)['"];?[ \t]*$/gm;
const order=[],seen=new Set();
function visit(file,trail=[]){
 if(trail.includes(file))throw Error(`Import cycle: ${[...trail,file].join(' > ')}`);
 if(seen.has(file))return;
 for(const [,,dep] of read(file).matchAll(IMPORT))visit(dep,[...trail,file]);
 seen.add(file);order.push(file);
}
visit(ENTRY);

function rewrite(file,src){
 // Imports become reads from modules that have already run.
 src=src.replace(IMPORT,(_,names,dep)=>`const {${names.replace(/\s+as\s+/g,':')}}=__M[${JSON.stringify(dep)}];`);
 // Any import left over is a form this build does not handle.
 const left=src.match(/^\s*import\s.*$/m);if(left)throw Error(`${file}: unhandled import: ${left[0].trim()}`);
 // Export lists are covered by the names Node reports; export keywords come off declarations.
 src=src.replace(/^\s*export\s*\{[^}]*\};?[ \t]*$/gm,'');
 src=src.replace(/^(\s*)export\s+(?=(?:async\s+)?function\b|const\b|let\b|class\b)/gm,'$1');
 const left2=src.match(/^\s*export\s.*$/m);if(left2)throw Error(`${file}: unhandled export: ${left2[0].trim()}`);
 return src;
}

const parts=[];
for(const file of order){
 const src=rewrite(file,read(file));
 if(file===ENTRY){parts.push(`// ---- ${file}\n${src}`);continue}
 const names=Object.keys(await import(pathToFileURL(path.join(dist,file)).href));
 parts.push(`// ---- ${file}\n__M[${JSON.stringify(file)}]=(()=>{\n${src}\nreturn {${names.join(',')}};\n})();`);
}

// The data the game fetches, answered from inline JSON blocks instead of the network.
const shim=`const __M=Object.create(null);
// The game's data files are inline below this script, in <script type="application/json"> blocks.
const __inlineFetch=name=>{const node=document.querySelector(\`script[data-file="\${name}"]\`);
 return Promise.resolve(node?{ok:true,status:200,json:async()=>JSON.parse(node.textContent)}:{ok:false,status:404,json:async()=>null})};`;
let js=[shim,...parts].join('\n\n');
for(const name of DATA){
 const call=`fetch('${name}')`;
 if(!js.includes(call))throw Error(`Expected ${call} in the scripts`);
 js=js.split(call).join(`__inlineFetch('${name}')`);
}
if(/\bfetch\(/.test(js.replace(/__inlineFetch\(/g,'')))throw Error('A fetch remains in the scripts');
const safe=s=>s.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--');

// ---- Styles, with the font as data -----------------------------------------------------------------
let css=read('horizon.css');
css=css.replace(/url\("fonts\/Jersey15\.ttf"\)/,()=>`url("data:font/ttf;base64,${fs.readFileSync(path.join(dist,'fonts/Jersey15.ttf')).toString('base64')}")`);
if(/url\((?!"data:)/.test(css))throw Error('A url() in the styles still points at a file');

// ---- The page -----------------------------------------------------------------------------------------
let html=read('index.html');
html=html.replace(/<link rel="stylesheet" href="horizon\.css">/,()=>`<style>\n${css}\n</style>`);
// Outside links become plain citations: the source is still named, but nothing leaves the page.
html=html.replace(/<a href="https?:[^"]*"[^>]*>([^<]*)<\/a>/g,'<cite>$1</cite>');
// The Barataria study is a separate page, not part of this file.
html=html.replace(/<a href="barataria\.html">[^<]*<\/a>/,'');
// The data files carry their source URLs for provenance. The game never reads them, and the
// submission must hold no web addresses, so they stay in dist/data/ and are left out here.
const noUrls=(k,v)=>typeof v==='string'&&/^https?:\/\//.test(v)?undefined:v;
const data=DATA.map(name=>`<script type="application/json" data-file="${name}">${safe(JSON.stringify(JSON.parse(read(name),noUrls)))}</script>`).join('\n');
html=html.replace(/<script type="module" src="horizon\.mjs"><\/script>/,()=>`${data}\n<script type="module">\n${safe(js)}\n</script>`);

// Nothing in the page may point anywhere else.
if(/https?:\/\//.test(html))throw Error('A web address is still in the page: '+html.match(/https?:\/\/\S{0,60}/)[0]);
const outside=[...html.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"/g)].map(m=>m[1]).filter(u=>!u.startsWith('#')&&!u.startsWith('data:'));
if(outside.length)throw Error(`The page still points at: ${outside.join(', ')}`);

fs.mkdirSync(outDir,{recursive:true});
fs.writeFileSync(path.join(outDir,'index.html'),html);
const bytes=Buffer.byteLength(html);
console.log(`submission/index.html: ${(bytes/1024/1024).toFixed(2)} MB, ${order.length} modules inline, ${DATA.length} data files inline.`);
