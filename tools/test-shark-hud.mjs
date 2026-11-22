import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createHud } from '../mission-shark/hud.mjs';

const fixture = JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-hud.json.gz', import.meta.url))));
const hash = data => createHash('sha256').update(data).digest('hex');
for (const [index, original] of fixture.cases.entries()) {
  const state = { ...original.state };
  for (const [name, values] of Object.entries(fixture.common)) state[name] = Uint8Array.from(original.state[name] || values);
  const sounds = [], hud = createHud({ state, sound: id => sounds.push(id) });
  for (const [kind, value] of original.operations) hud[kind](value);
  const result = { ...state };
  delete result.scratch; // Private continuation scratch is checked by the coupled demo oracle.
  for (const name of Object.keys(fixture.common)) result[name] = ['players', 'infoFont'].includes(name) ? hash(state[name]) : Array.from(state[name]);
  assert.deepEqual({ state: result, sounds }, original.expected, `Original HUD case ${index}`);
}
console.log(`PASS ${fixture.cases.length} original DSPINFO/DECEN/ASCOR/PIKUP cases: complete HUD, minimap players, mutable font, energy smoothing, BCD score, inventory, countdown, demo and cheat behavior.`);
