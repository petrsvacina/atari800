import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import '../mission-shark/assets/data.js';
import {decodeAssets,roomCharacters,renderFrame,renderTitle} from '../mission-shark/raster.mjs';
const bytes=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
const data=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-raster.json.gz',import.meta.url))));
const assets=decodeAssets();
for(const room of data.rooms){assert.deepEqual(assets.rooms[room.id],bytes(room.map),'Original room '+room.id);assert.deepEqual(roomCharacters(assets.rooms[room.id]),bytes(room.characters),'Original CAVSBU '+room.id);}
for(const [name,frame]of [['game',renderFrame(assets,Object.fromEntries(Object.entries(data.game.state).map(([k,v])=>[k,bytes(v)])))],['title',renderTitle(assets)]]){
 const native=bytes(data[name].pixels);const dif=[];
 for(let i=0;i<native.length;i++)if(native[i]!==frame.pixels[i])dif.push([i%320,Math.floor(i/320),frame.pixels[i],native[i]]);
 if(dif.length)console.log(name,'pixel differences',dif.length,dif.slice(0,24));assert.equal(dif.length,0,name);
}
console.log('PASS all144 actual original room maps/character buffers and two complete320×240 original game/title scanouts pixel for pixel.');
