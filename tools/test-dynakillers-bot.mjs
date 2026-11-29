import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const env = vm.createContext({ Math, Set, Map });
for (const file of ['web/assets/original-data.js', 'web/engine.js']) vm.runInContext(fs.readFileSync(root + file, 'utf8'), env);
const { Game } = env.DynakillersEngine;
const seeded = initial => { let seed = initial; return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; };
const make = (options = {}) => {
  const g = new Game(env.DYNA_ASSETS, { bot: true, random: seeded(1), ...options });
  g.start(); g.state = 'playing'; g.terrain.fill(0);
  g.players[1].x = 168; g.players[1].y = 88;
  return g;
};
const tests = [];
function test(name, run) { run(); tests.push(name); }
test('Finish a corner at the tile center rather than stopping at its boundary', () => {
  const g = make(), p = g.players[1]; p.x = 200; p.y = 32;
  p.botPlan = [52]; p.botEscaping = true;
  g.bombs.push({ cell: 34, power: 4, fuse: 30, owner: 1, pass: new Set() });
  for (let i = 0; i < 8; i++) g.step();
  assert(p.y >= 39, 'must clear the adjacent row with the whole body');
  for (let i = 0; i < 42; i++) g.step();
  assert(p.alive);
});
test('A flame in the neighboring tile is dangerous even if the center is safe', () => {
  const g = make(), p = g.players[1]; p.x = 200; p.y = 32;
  g.flames.push({ cells: [32], until: g.tick + 10 });
  assert.equal(g.botSafe(p, g.botTimeline(), 0), false);
});
test('Chain explosions use the earlier fuse, not each bomb independently', () => {
  const g = make();
  g.bombs.push({ cell: 105, power: 4, fuse: 20, owner: 0, pass: new Set() }, { cell: 107, power: 4, fuse: 120, owner: 1, pass: new Set() });
  assert(g.botTimeline().get(110).some(h => h.from <= 20 && h.to >= 20));
});
test('A slow player refuses a bomb when the only refuge is too far away', () => {
  const g = make(), p = g.players[1]; p.effect = 2;
  g.terrain.fill(1);
  for (let x = 10; x <= 14; x++) g.terrain[5 * 20 + x] = 0;
  g.terrain[5 * 20 + 9] = 2; p.power = 3;
  const bomb = { ...g.botBomb(p), fuse: 55 };
  assert.equal(g.botEscape(p, bomb), undefined);
  p.effect = null; assert(g.botEscape(p, bomb), 'normal speed can reach the same refuge');
});
test('Do not plant a bomb in a dead end with no refuge at all', () => {
  const g = make(), p = g.players[1]; g.terrain.fill(1);
  for (let x = 10; x <= 12; x++) g.terrain[5 * 20 + x] = 0;
  g.terrain[5 * 20 + 9] = 2; p.power = 19;
  g.botInput(p); assert.equal(g.bombs.length, 0);
});
test('No-bombs pickup does not freeze the computer beside a rock', () => {
  const g = make(), p = g.players[1]; p.effect = 6; p.effectUntil = 2000;
  g.terrain[111] = 2;
  const positions = new Set();
  for (let i = 0; i < 400; i++) { g.step(); positions.add(`${p.x}/${p.y}`); }
  assert(p.alive); assert.equal(g.bombs.length, 0); assert(positions.size > 20);
});
test('Escape survives ordinary, fast and long-range bombs at each movement speed', () => {
  for (const effect of [null, 0, 1, 2, 3, 4, 7]) {
    const g = make(), p = g.players[1]; p.effect = effect; p.effectUntil = 1000;
    g.terrain[111] = 2;
    g.botInput(p); assert.equal(g.bombs.length, 1, `effect ${effect}`);
    for (let i = 0; i < 170; i++) g.step();
    assert(p.alive, `effect ${effect} must survive its own blast`);
  }
});
test('Normal and hard opponents pursue and bomb an idle enemy in an open arena', () => {
  for (const difficulty of ['normal', 'hard']) {
    const g = make({ difficulty });
    for (let i = 0; i < 1000 && g.state === 'playing'; i++) g.step();
    assert.equal(g.players[0].alive, false, difficulty);
    assert(g.players[1].alive, difficulty);
  }
});
test('The extra CPU does not take over either local human mode', () => {
  for (const players of [2, 3]) {
    const g = make({ players, bot: false }), before = g.players.map(p => [p.x, p.y]);
    for (let i = 0; i < 200; i++) g.step();
    g.players.forEach((p, i) => assert.deepEqual([p.x, p.y], before[i]));
    g.step([{}, { left: true }]); assert(g.players[1].x < before[1][0]);
  }
});
const before = performance.now();
const sweep = { matches: 0, cpuDeaths: 0, idleEnemyDefeats: 0, stalls: 0, ticks: 0 };
test('All eight maps and twelve seeds: no lasting movement stalls', () => {
  for (let arena = 0; arena < 8; arena++) for (let seed = 1; seed <= 12; seed++) {
    const g = new Game(env.DYNA_ASSETS, { bot: true, arena, random: seeded(seed) }); g.start(); g.state = 'playing';
    let still = 0, previous = '';
    for (let tick = 0; tick < 6000 && g.state === 'playing'; tick++) {
      g.step(); sweep.ticks++;
      const p = g.players[1], position = `${p.x}/${p.y}`;
      still = position === previous ? still + 1 : 0; previous = position;
      if (still === 250 && p.alive) sweep.stalls++;
      assert(Number.isFinite(p.x) && Number.isFinite(p.y));
      g.events.length = 0;
    }
    sweep.matches++; if (!g.players[1].alive) sweep.cpuDeaths++; if (!g.players[0].alive) sweep.idleEnemyDefeats++;
  }
  assert.equal(sweep.stalls, 0);
  assert(sweep.cpuDeaths < 24, 'must not routinely kill itself against an idle enemy');
  assert(sweep.idleEnemyDefeats > 48, 'must actively reach and attack an idle enemy');
});
console.log(JSON.stringify({ passed: tests.length, tests, sweep, sweepSeconds: (performance.now() - before) / 1000 }, null, 2));
