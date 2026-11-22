import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createEnemies} from '../mission-shark/enemies.mjs';
const fixture=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-enemies.json.gz',import.meta.url))));
let failures=0;
for(const [n,c] of fixture.cases.entries()){
 const s=structuredClone(c.state),sounds=[],shots=[];let reads=0;
 for(const [k,v]of Object.entries(s))if(Array.isArray(v))s[k]=Uint8Array.from(v);
 const engine=createEnemies({state:s,properties:fixture.properties,randomByte:()=>c.random[reads++%c.random.length],sound:v=>sounds.push(v),putMissile:(...v)=>shots.push(v),addScore:value=>{
  let carry=((value>>4)*100+(value&15)*10);
  for(let i=0;i<3;i++){const total=(s.score[i]>>4)*10+(s.score[i]&15)+carry;s.score[i]=((Math.floor(total%100/10)<<4)|(total%10));carry=Math.floor(total/100);}
 }});
 engine.tick();
 const actual={state:Object.fromEntries(Object.entries(c.state).map(([k,v])=>[k,Array.isArray(v)?Array.from(s[k]):s[k]])),sounds,shots,reads};
 if(JSON.stringify(actual)!==JSON.stringify(c.expected)){
  if(failures++<6)console.log(n,Object.keys(actual.state).filter(k=>JSON.stringify(actual.state[k])!==JSON.stringify(c.expected.state[k])).map(k=>[k,actual.state[k],c.expected.state[k]]),{sounds,expectedSounds:c.expected.sounds,shots,expectedShots:c.expected.shots,reads,expectedReads:c.expected.reads});
 }
}
assert.equal(failures,0,'Native enemy mismatch');console.log('PASS',fixture.cases.length,'actual XEX enemy cases, including bullets, grenades, score and RNG ordering; original drawing isolated.');
