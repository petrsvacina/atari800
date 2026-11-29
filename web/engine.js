/* Native game simulation. No CPU, ROM, XEX loader or Atari hardware emulation. */
(function (root) {
  'use strict';
  const W = 20, H = 12, TILE = 16, FPS = 50;
  const DIRS = [[0, 1], [0, -1], [-1, 0], [1, 0]];
  const EFFECTS = ['Rychlé nohy', 'Rychlé nohy', 'Pomalé nohy', 'Maxi plamen',
    'Mini plamen', 'Automatické bomby', 'Zákaz bomb', 'Rychlé bomby'];
  const CPU_LEVELS = {
    easy: { attack: 90, hunt: 0, rock: 4 },
    normal: { attack: 24, hunt: 14, rock: 3 },
    hard: { attack: 8, hunt: 24, rock: 2 },
  };
  class Game {
    constructor(assets, options = {}) {
      this.assets = assets;
      this.options = { players: 2, bot: true, difficulty: 'normal', arena: 0, rotate: true, rounds: 8, ...options };
      this.random = options.random || Math.random;
      this.players = [];
      this.state = 'menu';
      this.tick = 0;
      this.events = [];
    }
    emit(type, data = {}) { this.events.push({ type, ...data }); }
    start() {
      this.scores = Array(this.options.players).fill(0);
      this.round = 0;
      this.nextRound();
    }
    nextRound() {
      this.round++;
      this.arena = (this.options.arena + (this.options.rotate ? this.round - 1 : 0)) % 8;
      this.terrain = this.assets.maps[this.arena].map(c => c ? 1 : (this.random() < .5 ? 2 : 0));
      // A191-A1B7: the original clears all four corners, including in two-player mode.
      for (const i of [0, 1, 20, 18, 19, 39, 200, 220, 221, 219, 238, 239]) this.terrain[i] = 0;
      // Original XEX: A399-A3C1 (two players), A523-A55D (three players).
      const spawns = this.options.players === 3 ? [[8, 8], [312, 8], [312, 184]] : [[8, 8], [312, 184]];
      this.players = spawns.slice(0, this.options.players).map(([x, y], id) => ({
        id, x, y, alive: true, direction: 0, moving: false, animation: 0,
        bombs: 1, power: 3, effect: null, effectUntil: 0, deathTick: 0, botPlan: [],
      }));
      this.bombs = [];
      this.flames = [];
      this.pendingItems = [];
      this.tick = 0;
      this.finishTick = null;
      this.winner = null;
      this.state = 'ready';
      this.countdown = 75;
      this.emit('ready');
    }
    cell(x, y) { return Math.floor(y / TILE) * W + Math.floor(x / TILE); }
    inside(x, y) { return x >= 0 && x < W && y >= 0 && y < H; }
    at(x, y) { return this.inside(x, y) ? this.terrain[y * W + x] : 1; }
    bombAt(cell) { return this.bombs.find(b => b.cell === cell); }
    intersects(p, cell, radius = 5) {
      const cx = cell % W * TILE, cy = Math.floor(cell / W) * TILE;
      return p.x + radius > cx && p.x - radius < cx + TILE && p.y + radius > cy && p.y - radius < cy + TILE;
    }
    blocked(p, x, y) {
      const r = 5.8;
      if (x - r < 0 || y - r < 0 || x + r > W * TILE || y + r > H * TILE) return true;
      for (const yy of [y - r, y + r]) for (const xx of [x - r, x + r]) {
        const cell = this.cell(xx, yy), terrain = this.terrain[cell];
        if (terrain === 1 || terrain === 2) return true;
        const bomb = this.bombAt(cell);
        if (bomb && !bomb.pass.has(p.id)) return true;
      }
      return false;
    }
    move(p, input) {
      p.moving = false;
      const speed = p.effect === 0 || p.effect === 1 ? 2 : p.effect === 2 ? .5 : 1;
      const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      // One native pixel per 50-Hz tick; free movement inside the map.
      for (const [axis, amount] of [['x', dx * speed], ['y', dy * speed]]) {
        if (!amount) continue;
        const x = p.x + (axis === 'x' ? amount : 0), y = p.y + (axis === 'y' ? amount : 0);
        if (!this.blocked(p, x, y)) { p[axis] += amount; p.moving = true; }
      }
      if (dy) p.direction = dy > 0 ? 0 : 1;
      if (dx) p.direction = dx > 0 ? 3 : 2;
      if (p.moving) p.animation = (p.animation + 1) % 32;
    }
    placeBomb(p) {
      if (!p.alive || p.effect === 6 || this.bombs.filter(b => b.owner === p.id).length >= p.bombs || this.bombs.length >= 30) return false;
      const cell = this.cell(p.x, p.y);
      if (this.terrain[cell] !== 0 || this.bombAt(cell)) return false;
      const bomb = { cell, owner: p.id, fuse: p.effect === 7 ? 55 : 130,
        power: p.effect === 3 ? 19 : p.effect === 4 ? 3 : p.power,
        pass: new Set(this.players.filter(other => this.intersects(other, cell, 6)).map(other => other.id)) };
      this.bombs.push(bomb);
      this.emit('place');
      return true;
    }
    blastCells(bomb, terrain = this.terrain, bombs = this.bombs) {
      const cells = [bomb.cell], x = bomb.cell % W, y = Math.floor(bomb.cell / W);
      for (const [dx, dy] of DIRS) for (let n = 1; n < bomb.power; n++) {
        const xx = x + dx * n, yy = y + dy * n;
        if (!this.inside(xx, yy)) break;
        const cell = yy * W + xx;
        if (terrain[cell] === 1) break;
        cells.push(cell);
        if (terrain[cell] === 2 || bombs.some(b => b.cell === cell && cell !== bomb.cell)) break;
      }
      return cells;
    }
    explode(bomb) {
      if (!this.bombs.includes(bomb)) return;
      const cells = this.blastCells(bomb);
      this.bombs.splice(this.bombs.indexOf(bomb), 1);
      for (const cell of cells) {
        if (this.terrain[cell] === 2) {
          this.terrain[cell] = 0;
          if (this.random() < .5) this.pendingItems.push({ cell, type: 3 + Math.floor(this.random() * 4), time: this.tick + 21 });
        } else if (this.terrain[cell] >= 3) this.terrain[cell] = 0;
      }
      this.flames.push({ cells, until: this.tick + 20 });
      this.emit('explode');
      for (const cell of cells) {
        const chain = this.bombAt(cell);
        if (chain) this.explode(chain);
      }
    }
    clearEffect(p) { p.effect = null; p.effectUntil = 0; }
    collect(p) {
      const cell = this.cell(p.x, p.y), type = this.terrain[cell];
      if (type < 3 || type > 6) return;
      this.terrain[cell] = 0;
      if (type === 5) p.bombs = Math.min(10, p.bombs + 1);
      if (type === 6) p.power = Math.min(19, p.power + 1);
      if (type === 4) this.clearEffect(p);
      if (type === 3) { p.effect = Math.floor(this.random() * 8); p.effectUntil = this.tick + 30 * FPS; }
      this.emit(type === 3 ? 'random' : 'pickup', { player: p.id, item: type });
    }
    // Computer opponents are a web-only addition; they use ordinary movement,
    // pickups and bombs. No changes to the human players' simulation below.
    botSpeed(p) { return p.effect === 0 || p.effect === 1 ? 2 : p.effect === 2 ? .5 : 1; }
    botSteer(p, cell) {
      const dx = cell % W * TILE + 8 - p.x, dy = Math.floor(cell / W) * TILE + 8 - p.y;
      const tolerance = this.botSpeed(p) / 2;
      if (Math.abs(dx) <= tolerance && Math.abs(dy) <= tolerance) return {};
      // Finish aligning the perpendicular axis before turning a corner.
      const vertical = Math.abs(dx) <= tolerance || (Math.abs(dy) > tolerance && Math.abs(dx) > Math.abs(dy));
      return vertical ? { up: dy < 0, down: dy > 0 } : { left: dx < 0, right: dx > 0 };
    }
    botTimeline(extra = null) {
      const hazards = new Map(), terrain = this.terrain.slice();
      const add = (cell, from, to) => {
        if (!hazards.has(cell)) hazards.set(cell, []);
        hazards.get(cell).push({ from, to });
      };
      for (const f of this.flames) for (const cell of f.cells) add(cell, 0, f.until - this.tick);
      const pending = [...this.bombs, ...(extra ? [extra] : [])].map(b => ({ ...b, fuse: Math.max(0, b.fuse) }));
      while (pending.length) {
        pending.sort((a, b) => a.fuse - b.fuse);
        const bomb = pending[0], time = bomb.fuse;
        const cells = this.blastCells(bomb, terrain, pending);
        pending.shift();
        for (const cell of cells) {
          add(cell, Math.max(0, time - 1), time + 21);
          if (terrain[cell] !== 1) terrain[cell] = 0;
          const chain = pending.find(b => b.cell === cell);
          if (chain) chain.fuse = Math.min(chain.fuse, time);
        }
      }
      return hazards;
    }
    botSafe(p, hazards, time, until = time) {
      // Use the same body/flame overlap as step(), including neighboring tiles.
      for (const y of [p.y - 4, p.y + 4 - .001]) for (const x of [p.x - 4, p.x + 4 - .001]) {
        const periods = hazards.get(this.cell(x, y));
        if (periods?.some(h => h.from <= until && h.to >= time)) return false;
      }
      return true;
    }
    botSegment(p, cell, hazards, start = 0) {
      const position = { id: p.id, x: p.x, y: p.y, effect: p.effect }, speed = this.botSpeed(p), tolerance = speed / 2;
      const dx = cell % W * TILE + 8 - p.x, dy = Math.floor(cell / W) * TILE + 8 - p.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= TILE + tolerance && (Math.abs(dx) <= tolerance || Math.abs(dy) <= tolerance)) {
        const vertical = Math.abs(dx) <= tolerance, distance = vertical ? dy : dx;
        const steps = Math.max(0, Math.ceil((Math.abs(distance) - tolerance) / speed));
        const end = { ...position };
        end[vertical ? 'y' : 'x'] += Math.sign(distance) * steps * speed;
        // Most edges are a clear corridor between adjacent centers. Check the
        // complete occupancy interval in both cells without simulating 16 steps.
        if (!this.blocked(end, end.x, end.y) && this.botSafe(position, hazards, start, start + steps) && this.botSafe(end, hazards, start, start + steps)) return { position: end, time: start + steps };
      }
      let time = start;
      for (let n = 0; n < 80; n++) {
        if (!this.botSafe(position, hazards, time)) return null;
        const input = this.botSteer(position, cell);
        if (!Object.keys(input).length) return { position, time };
        const x = position.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * speed;
        const y = position.y + ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * speed;
        if (this.blocked(position, x, y)) return null;
        position.x = x; position.y = y; time++;
      }
      return null;
    }
    botRoutes(p, hazards, extra = null) {
      const start = this.cell(p.x, p.y), first = this.botSegment(p, start, hazards);
      if (!first) return [];
      const queue = [{ cell: start, ...first, path: Object.keys(this.botSteer(p, start)).length ? [start] : [] }];
      const visited = new Set([start]);
      for (let i = 0; i < queue.length; i++) {
        const node = queue[i];
        for (const [dx, dy] of DIRS) {
          const x = node.cell % W + dx, y = Math.floor(node.cell / W) + dy, cell = y * W + x;
          if (!this.inside(x, y) || visited.has(cell) || [1, 2].includes(this.terrain[cell]) || this.bombAt(cell) || extra?.cell === cell) continue;
          const next = this.botSegment(node.position, cell, hazards, node.time);
          if (!next) continue;
          visited.add(cell); queue.push({ cell, ...next, path: [...node.path, cell] });
        }
      }
      return queue;
    }
    botBomb(p, cell = this.cell(p.x, p.y)) {
      return { cell, power: p.effect === 3 ? 19 : p.effect === 4 ? 3 : p.power, fuse: p.effect === 7 ? 55 : 130 };
    }
    botEscape(p, bomb) {
      const hazards = this.botTimeline(bomb);
      const route = this.botRoutes(p, hazards, bomb).find(n => n.path.length && this.botSafe(n.position, hazards, n.time, Infinity));
      return route?.path;
    }
    botInput(p) {
      const difficulty = CPU_LEVELS[this.options.difficulty] || CPU_LEVELS.normal;
      const hazards = this.botTimeline();
      while (p.botPlan.length && !Object.keys(this.botSteer(p, p.botPlan[0])).length) p.botPlan.shift();
      // A route is retained until the next tile center, instead of being cut
      // short as soon as the sprite's center crosses a tile boundary.
      if (p.botPlan.length) {
        const next = this.botSegment(p, p.botPlan[0], hazards);
        if (next && (p.botEscaping || this.botSafe(next.position, hazards, next.time, Infinity))) return this.botSteer(p, p.botPlan[0]);
        p.botPlan = [];
      }
      const routes = this.botRoutes(p, hazards);
      if (!routes.length) return {};
      if (!this.botSafe(p, hazards, 0, Infinity)) {
        const escape = routes.find(n => this.botSafe(n.position, hazards, n.time, Infinity));
        p.botPlan = escape?.path || []; p.botEscaping = true;
        return p.botPlan.length ? this.botSteer(p, p.botPlan[0]) : {};
      }
      p.botEscaping = false;
      const current = this.cell(p.x, p.y), enemies = this.players.filter(other => other.id !== p.id && other.alive);
      const enemyCells = new Set(enemies.map(other => this.cell(other.x, other.y)));
      const blast = this.blastCells(this.botBomb(p));
      const canAttack = p.effect !== 6 && this.terrain[current] === 0 && !this.bombAt(current) && this.bombs.filter(b => b.owner === p.id).length < p.bombs;
      const useful = blast.some(c => this.terrain[c] === 2 || enemyCells.has(c));
      if (canAttack && useful && this.tick >= (p.botBombAt || 0) && !Object.keys(this.botSteer(p, current)).length) {
        const escape = this.botEscape(p, this.botBomb(p));
        if (escape && this.placeBomb(p)) {
          p.botPlan = escape; p.botEscaping = true; p.botBombAt = this.tick + difficulty.attack;
          return this.botSteer(p, p.botPlan[0]);
        }
      }
      // Prefer useful pickups and attack positions. Rock clearing also favors
      // the opponent's direction, so the computer eventually pursues a player.
      let best = null, bestScore = -Infinity;
      for (const node of routes) {
        if (!node.path.length || !this.botSafe(node.position, hazards, node.time, Infinity)) continue;
        const item = this.terrain[node.cell];
        let score = 0;
        if (item === 4 && p.effect !== null) score += 180;
        if (item === 5 || item === 6) score += 130;
        if (item === 3) score += 15;
        const cells = this.blastCells(this.botBomb(p, node.cell));
        const rocks = cells.filter(c => this.terrain[c] === 2).length;
        const distance = Math.min(...enemies.map(other => Math.abs(other.x - node.position.x) + Math.abs(other.y - node.position.y))) / TILE;
        if (p.effect !== 6 && this.bombs.filter(b => b.owner === p.id).length < p.bombs) {
          score += rocks * difficulty.rock * 10;
          if (cells.some(c => enemyCells.has(c))) score += 180 + difficulty.hunt * 5;
        }
        score -= node.time * 1.1 + distance * difficulty.hunt;
        // With no bomb capacity or the no-bombs pickup, keep moving between
        // reachable centers; do not repeatedly select the current rock tile.
        if (node.cell === p.botPrevious) score -= 35;
        if (score > bestScore) { best = node; bestScore = score; }
      }
      if (best) { p.botPrevious = current; p.botPlan = best.path; }
      return p.botPlan.length ? this.botSteer(p, p.botPlan[0]) : {};
    }
    step(inputs = []) {
      if (this.state === 'ready') {
        if (--this.countdown <= 0) { this.state = 'playing'; this.emit('go'); }
        return;
      }
      if (this.state !== 'playing') return;
      this.tick++;
      this.flames = this.flames.filter(f => f.until > this.tick);
      this.pendingItems = this.pendingItems.filter(item => {
        if (item.time > this.tick) return true;
        if (!this.bombAt(item.cell) && !this.flames.some(f => f.cells.includes(item.cell))) this.terrain[item.cell] = item.type;
        return false;
      });
      for (const bomb of [...this.bombs]) {
        for (const id of bomb.pass) if (!this.intersects(this.players[id], bomb.cell, 6)) bomb.pass.delete(id);
        if (--bomb.fuse <= 0) this.explode(bomb);
      }
      for (const p of this.players) {
        if (!p.alive) continue;
        if (p.effect !== null && this.tick >= p.effectUntil) this.clearEffect(p);
        const input = this.options.bot && p.id === 1 ? this.botInput(p) : (inputs[p.id] || {});
        this.move(p, input);
        this.collect(p);
        if (input.bomb || p.effect === 5) this.placeBomb(p);
      }
      // Resolve all deaths before choosing a winner, preserving simultaneous draws.
      for (const p of this.players) {
        if (p.alive && this.flames.some(f => f.cells.some(c => this.intersects(p, c, 4)))) {
          p.alive = false; p.deathTick = this.tick; this.emit('death', { player: p.id });
        }
      }
      if (this.players.filter(p => p.alive).length <= 1 && this.finishTick === null) this.finishTick = this.tick + 35;
      if (this.finishTick !== null && this.tick >= this.finishTick) {
        const survivor = this.players.find(p => p.alive);
        this.winner = survivor ? survivor.id : null;
        if (survivor) this.scores[survivor.id]++;
        this.state = this.round >= this.options.rounds ? 'matchOver' : 'roundOver';
        this.emit('roundEnd');
      }
    }
    effectName(p) { return p.effect === null ? '' : EFFECTS[p.effect]; }
  }
  root.DynakillersEngine = { Game, W, H, TILE, FPS, EFFECTS };
})(globalThis);
