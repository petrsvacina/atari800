import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import '../mission-shark/assets/data.js';
import {decodeAssets} from '../mission-shark/raster.mjs';
import {MissionShark} from '../mission-shark/engine.mjs';
const fixture=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-engine.json.gz',import.meta.url))));
let reads=0;const sounds=[];
const game=new MissionShark(decodeAssets(),{randomByte:()=>fixture.random[reads++%fixture.random.length],sound:v=>sounds.push(v),collisionTest:()=>false});
function check(expected,label,target=game){
 const differences=[];
 for(const [key,value]of Object.entries(expected)){
  const actual=Array.isArray(value)?Array.from(target.state[key]??[]):target.state[key];
  if(JSON.stringify(actual)!==JSON.stringify(value))differences.push(Array.isArray(value)?[key,actual.flatMap((v,i)=>v===value[i]?[]:[[i,v,value[i]]]).slice(0,12)]:[key,actual,value]);
 }
 if(differences.length)console.log(label,differences);
 assert.equal(differences.length,0,label);
}
check(fixture.initial,'Original initialization');assert.equal(reads,fixture.initialReads);
for(const [i,frame]of fixture.frames.entries()){
 game.state.clock=frame.clock;sounds.length=0;game.step(frame.input);check(frame.expected,'Original coupled loop '+i);
 assert.deepEqual(sounds,frame.sounds,'Sound loop '+i);assert.equal(reads,frame.reads,'Random loop '+i);
}
for(const sequence of fixture.rooms){
 reads=0;sounds.length=0;
 const target=new MissionShark(decodeAssets(),{randomByte:()=>fixture.random[reads++%fixture.random.length],sound:v=>sounds.push(v),collisionTest:()=>false});
 for(const item of sequence){
  target.state.hx=40;target.state.hy=100;target.state.hact=0;sounds.length=0;target.enterRoom(item.room);
  check(item.expected,'Room transition '+item.room,target);assert.deepEqual(sounds,item.sounds);assert.equal(reads,item.reads);
 }
}
console.log('PASS original initialization and',fixture.frames.length,'coupled MAIN/H/W/I/E loops: all shared fields, maps, fonts, PMG, inventory, score, sound and RANDOM consumption. VBI wait interleaving/hardware hits are isolated.');
console.log('PASS',fixture.rooms.length*3,'original NEWCAVE transitions including all 144 rooms and return visits.');
reads=0;sounds.length=0;
const demo=new MissionShark(decodeAssets(),{demo:true,randomByte:()=>fixture.random[reads++%fixture.random.length],sound:v=>sounds.push(v),collisionTest:()=>false});
demo.step();check(fixture.demoInitial.expected,'Demo initialization',demo);assert.equal(reads,fixture.demoInitial.reads);assert.deepEqual(sounds,fixture.demoInitial.sounds);
for(const [i,item]of fixture.demoFrames.entries()){
 demo.state.clock=item.clock;sounds.length=0;demo.step();check(item.expected,'Original demo loop '+i,demo);assert.equal(reads,item.reads,'Demo RANDOM '+i);assert.deepEqual(sounds,item.sounds,'Demo SOUND '+i);
}
console.log('PASS original demo initialization and',fixture.demoFrames.length,'coupled attract loops including the next room.');
