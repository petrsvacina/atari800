import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import '../mission-shark/assets/audio.js';
import { Effects } from '../mission-shark/sound.mjs';
import { Wave } from '../mission-shark/wave.mjs';

const data = globalThis.MISSION_SHARK_AUDIO;
const fixture = JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/shark-sound.json.gz', import.meta.url))));
assert.equal(data.sourceSha256, fixture.sourceSha256);
let ticks = 0, writes = 0;
for (const scenario of fixture.cases) {
  const effects = new Effects(data, { trace: true });
  effects.reset();
  for (const original of scenario.records) {
    effects.writes = [];
    for (const command of original.commands) effects.request(command);
    effects.tick();
    const actual = {
      registers: Array.from(effects.registers),
      pointers: effects.voices.map(voice => voice.value),
      remaining: effects.voices.map(voice => voice.remaining),
      periods: effects.voices.map(voice => voice.period),
      writes: effects.writes,
      envelopes: Array.from(effects.envelopes),
    };
    for (const [field, value] of Object.entries(actual)) {
      assert.deepEqual(value, original[field], `${scenario.name} VBI ${ticks} ${field}`);
    }
    ticks++;
    writes += effects.writes.length;
  }
}

for (const rate of [44100, 48000, 96000]) {
  for (let id = 0; id < 16; id++) {
    const effects = new Effects(data), wave = new Wave(rate);
    effects.request(id);
    const output = new Float32Array(Math.ceil(rate / data.vbiHz));
    let peak = 0, squares = 0, samples = 0;
    for (let frame = 0; frame < 100; frame++) {
      wave.set(effects.tick());
      wave.process(output);
      for (const sample of output) {
        assert.ok(Number.isFinite(sample));
        peak = Math.max(peak, Math.abs(sample));
        squares += sample * sample;
        samples++;
      }
    }
    if (id) assert.ok(peak > 0.001 && Math.sqrt(squares / samples) > 0.0001, `Inaudible effect ${id} at ${rate}`);
    else assert.equal(peak, 0, 'Original effect zero is silent');
  }
}
assert.ok(data.music.data.length > 100000);
assert.ok(data.music.loopStart > 0 && data.music.loopEnd > data.music.loopStart);
assert.ok(Math.abs(data.music.loopStart * data.vbiHz - 1281) < 1e-7);
assert.ok(Math.abs(data.music.loopEnd * data.vbiHz - 30721) < 1e-7);
console.log(`PASS Mission Shark sound: ${fixture.cases.length} original scenarios, ${ticks} VBIs, ${writes} ordered POKEY writes, repeat/stop/priority/reset aliases and all effect PCM at three sample rates.`);
