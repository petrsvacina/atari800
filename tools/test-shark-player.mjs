import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createPlayer} from '../mission-shark/player.mjs';

const fixture = JSON.parse(gunzipSync(fs.readFileSync(
  new URL('./fixtures/shark-player.json.gz', import.meta.url))));
let failed = 0;
for (const [index, item] of fixture.cases.entries()) {
  const state = {...item.state, caveMap: Uint8Array.from(item.map), ppos: Uint8Array.from(item.ppos)};
  const sounds = [], damages = [];
  let shoots = 0, randomReads = 0;
  const player = createPlayer({state, properties: item.properties,
    input: () => item.input, randomByte: () => item.random[randomReads++ % item.random.length],
    sound: id => sounds.push(id), damage: value => damages.push(value), shoot: () => shoots++});
  player.tick();
  const actual = {state: Object.fromEntries(Object.keys(item.state).map(key => [key, state[key]])),
    map: Array.from(state.caveMap), ppos: Array.from(state.ppos), sounds, damages, shoots, randomReads};
  try { assert.deepEqual(actual, item.expected); }
  catch (error) {
    failed++;
    if (failed <= 8) {
      console.log('case', index, 'input', item.input, 'initial', item.state);
      for (const key of Object.keys(actual)) {
        if (JSON.stringify(actual[key]) !== JSON.stringify(item.expected[key]))
          console.log(key, actual[key], 'expected', item.expected[key]);
      }
    }
  }
}
assert.equal(failed, 0);
console.log(`PASS ${fixture.cases.length} original Mission Shark hero states, movement, jumps, ladders, lifts, grenade throws and input latches.`);
