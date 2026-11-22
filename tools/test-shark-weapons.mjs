import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createWeapons} from '../mission-shark/weapons.mjs';

const fixture = JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-weapons.json.gz', import.meta.url))));
let failed = 0;
for (const [index, item] of fixture.cases.entries()) {
  const state = {...item.state, caveMap: Uint8Array.from(item.map)};
  for (const [name, value] of Object.entries(item.arrays)) state[name] = Uint8Array.from(value);
  const sounds = [], score = [], draws = [];
  const weapons = createWeapons({state, properties: item.properties, sound: value => sounds.push(value),
    addScore: value => score.push(value), drawMissile: value => draws.push(value)});
  weapons[item.operation](...item.arguments);
  const actual = {state: Object.fromEntries(Object.keys(item.state).map(key => [key, state[key]])),
    arrays: Object.fromEntries(Object.keys(item.arrays).map(key => [key, Array.from(state[key])])),
    map: Array.from(state.caveMap), sounds, score, draws};
  try { assert.deepEqual(actual, item.expected); }
  catch {
    failed++;
    if (failed <= 8) {
      console.log('case', index, item.operation, 'initial', item.state);
      for (const key of Object.keys(actual)) if (JSON.stringify(actual[key]) !== JSON.stringify(item.expected[key]))
        console.log(key, actual[key], 'expected', item.expected[key]);
    }
  }
}
assert.equal(failed, 0);
console.log(`PASS ${fixture.cases.length} original Mission Shark weapon cases, bullets, ballistic missiles, grenades, trap blasts, shooting latches and cleanup.`);
