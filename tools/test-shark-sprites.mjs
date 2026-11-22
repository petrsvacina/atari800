import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import '../mission-shark/assets/data.js';
import {decodeAssets,drawEnemy} from '../mission-shark/raster.mjs';
const fixture=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-sprites.json.gz',import.meta.url))));
const assets=decodeAssets();let failures=0;
for(const [n,c]of fixture.cases.entries()){
 const s=Object.fromEntries(Object.entries(fixture.common).map(([k,v])=>[k,Uint8Array.from(v)]));
 Object.assign(s,{dspf:c.disabled,ex:new Uint8Array(8),ey:new Uint8Array(8),eshp:new Uint8Array(8),eact:new Uint8Array(8),screenBack:Uint8Array.from(c.screen),enemyBuffer:Uint8Array.from(c.buffer)});
 s.ex[c.index]=c.x;s.ey[c.index]=c.y;s.eshp[c.index]=c.shape;s.eact[c.index]=c.active;
 let reads=0;drawEnemy(s,assets,c.index,c.kind,()=>c.random[reads++%c.random.length]);
 const dif=[];for(const [key,expected]of [['screenBack',c.expectedScreen],['enemyBuffer',c.expectedBuffer]])for(let i=0;i<expected.length;i++)if(s[key][i]!==expected[i])dif.push([key,i,s[key][i],expected[i]]);
 if(dif.length||reads!==c.reads){if(failures++<10)console.log(n,{...Object.fromEntries(['x','y','shape','index','kind','active'].map(k=>[k,c[k]])),reads,expectedReads:c.reads},dif.slice(0,10));}
}
assert.equal(failures,0);console.log('PASS',fixture.cases.length,'original person, soldier, rock and tank compositions, clipping, overlaps, disintegration and RANDOM ordering.');
