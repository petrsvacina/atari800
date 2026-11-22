import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import '../mission-shark/assets/data.js';
import {createItems} from '../mission-shark/items.mjs';
import {testTerrain} from '../mission-shark/player.mjs';
const fixture=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-items.json.gz',import.meta.url))));
let failed=0;
for(const [n,c]of fixture.cases.entries()){
 const s={...c.state};for(const [k,v]of Object.entries(fixture.common))s[k]=Uint8Array.from(c.state[k]??v);
 s.font=s.graphics.subarray(4096,6144);s.infoFont=s.graphics.subarray(2048,4096);
 let reads=0;const calls=[];
 const ctx={state:s,assets:globalThis.SHARK_ASSETS,properties:s.properties,test:(x,y)=>testTerrain(s,s.properties,x,y),randomByte:()=>c.random[reads++%c.random.length]};
 for(const name of ['sound','damage','pickup','addScore','putMissile'])ctx[name]=(...v)=>calls.push([name,...v]);
 ctx.spawnPerson=(x,y,right)=>{calls.push(['spawnPerson',Number(right),x,y]);return true;};
 const items=createItems(ctx);items.enterRoom();
 if(c.variant){items.copyFont();items.tick();items.tick();items.tick();items.leaveRoom();}
 const actual=Object.fromEntries(Object.keys(c.expected).map(k=>[k,s[k]instanceof Uint8Array?Array.from(s[k]):s[k]]));
 if(JSON.stringify(actual)!==JSON.stringify(c.expected)||JSON.stringify(calls)!==JSON.stringify(c.calls)||reads!==c.reads){
  if(failed++<8)console.log(n,'room',s.cave,'variant',c.variant,Object.keys(actual).filter(k=>JSON.stringify(actual[k])!==JSON.stringify(c.expected[k])).map(k=>Array.isArray(actual[k])?[k,actual[k].flatMap((v,i)=>v===c.expected[k][i]?[]:[[i,v,c.expected[k][i]]]).slice(0,20)]:[k,actual[k],c.expected[k]]),{calls,expected:c.calls,reads,expectedReads:c.reads});
 }
}
assert.equal(failed,0);console.log('PASS',fixture.cases.length,'actual XEX item cases across all144 rooms: traps, barriers, switches, pickups, font writes and persistent changes.');
