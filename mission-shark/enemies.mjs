// Native translation of Mission's ENEM, movement and collision routines.
const byte = value => value & 255;
const INACTIVE = 0x80, PARACHUTE = 124, ROCK_SLOT = 112, SOLDIER_SLOT = 115;
const ROCK_LEFT = 60, ROCK_RIGHT = 62, ROCK_DEAD = 148;
const SOLDIER_LEFT = 30, SOLDIER_RIGHT = 31, SOLDIER_DEAD = 239;
const TANK_LEFT = 108, TANK_RIGHT = 114, TANK_SLOT = 116;

export function createEnemies(ctx) {
  const s = ctx.state;
  const random = () => ctx.randomByte() & 255;
  const sound = command => ctx.sound(command);
  const draw = (index, kind) => ctx.drawEnemy?.(index, kind);
  const award = (points, count) => { for (let n = 0; n < count; n++) ctx.addScore(points); };

  function terrain(index) {
    let x = s.ex[index], y = s.ey[index];
    if (x & 128) { if (x < 254) return {category:128, element:0, blocked:true, outside:true}; x = 0; }
    if (x >= 32) { if (x >= 34) return {category:128, element:0, blocked:true, outside:true}; x = 30; }
    x >>= 1;
    s.scratch=x;
    if (y >= 192) { if (y < 240) return {category:128, element:0, blocked:true, outside:true}; y = 0; }
    if (y >= 128) { if (y >= 144) return {category:128, element:0, blocked:true, outside:true}; y = 112; }
    const element = s.caveMap[(y | x) & 255] & 63;
    const category = ctx.properties[element] & 15;
    return {element, category, blocked:category >= 3, outside:false};
  }
  function animate(index, mask, direction = 1) {
    s.scratch=mask;
    s.eshp[index] = (s.eshp[index] & ~mask) | ((s.eshp[index] + direction) & mask);
  }
  function turnToRock(index) {
    const right = s.eshp[index] >= 4;
    s.eact[index] = right ? ROCK_RIGHT : ROCK_LEFT;
    s.eshp[index] = right ? 12 : 8;
  }
  function spawnPerson(x, y, right) {
    let index = 7;
    while (index >= 0 && s.eact[index] !== ROCK_SLOT) index--;
    if (index < 0) return false;
    s.ex[index] = byte(x); s.eshp[index] = right ? 4 : 0;
    s.eact[index] = PARACHUTE; s.ey[index] = byte(y + 16);
    const hit = terrain(index); s.ey[index] = byte(y);
    if (hit.category) turnToRock(index);
    sound(15); return true;
  }
  function parachute(index) {
    draw(index, 1);
    if ((s.eshp[index] & 3) === 3) {
      const y = s.ey[index]; s.ey[index] = byte(y + 32);
      const hit = terrain(index); s.ey[index] = byte(y + 16);
      if (hit.category || !(random() & 3)) { turnToRock(index); return; }
    }
    animate(index, 3);
  }
  function moveRock(index, right) {
    draw(index, 1);
    if (!(s.eshp[index] & 1)) { animate(index, 3); return null; }
    s.ex[index] = byte(s.ex[index] + (right ? 2 : -1));
    const hit = terrain(index);
    if (right) s.ex[index] = byte(s.ex[index] - 1);
    if (hit.blocked) { s.ex[index] = byte(s.ex[index] + (right ? -1 : 1)); return hit; }
    animate(index, 3); return null;
  }
  function soldierOut(index) { s.eact[index] = SOLDIER_SLOT; s.ey[index] = random() | 31; }
  function soldierIn(index) {
    if (s.dspf & 128) return;
    if (s.ey[index]) { s.ey[index]--; return; }
    if (s.nextSoldier[index]) { s.nextSoldier[index]--; return; }
    for (;;) {
      s.eshp[index] = 16 + (random() & 23);
      s.eact[index] = s.eshp[index] < 32 ? SOLDIER_LEFT : SOLDIER_RIGHT;
      s.ex[index] = s.eact[index] === SOLDIER_LEFT ? 32 : 254;
      let y;
      do { y = random() & 112; } while (y >= 112);
      s.ey[index] = y;
      for (;;) {
        s.ey[index] = byte(s.ey[index] + 16);
        if (s.ey[index] & 128) { soldierOut(index); return; }
        if (terrain(index).category) break;
      }
      s.ey[index] = byte(s.ey[index] - 16);
      if (terrain(index).blocked) continue;
      s.ey[index] = byte(s.ey[index] - 16);
      if (terrain(index).blocked) continue;
      s.nextSoldier.fill(21); return;
    }
  }
  function soldierShoot(index, right) {
    if (s.dspf & 128 || s.ex[index] >= 32 || s.eshp[index] & 7 || random() & 15) return;
    ctx.putMissile(right ? 2 : 6, byte((s.ex[index] + (right ? 2 : 0)) * 4), byte((s.ey[index] >> 1) + 9));
  }
  function moveSoldier(index, right) {
    draw(index, 2);
    // M2LR saves the high byte of its original continuation address here.
    s.scratch=0x8e;
    s.ey[index] = byte(s.ey[index] + 1);
    if (s.ey[index] & 1) return null;
    s.ey[index] &= 240;
    if ((s.eshp[index] & 3) !== 3) { animate(index, 7); return null; }
    const oldX = s.ex[index], oldY = s.ey[index];
    s.ex[index] = byte(oldX + (right ? 2 : -1));
    let hit = terrain(index);
    if (!hit.blocked) {
      s.ey[index] = byte(s.ey[index] + 16); hit = terrain(index);
      if (!hit.blocked && (hit.element & 63) !== 43) {
        s.ey[index] = byte(s.ey[index] + 16); hit = terrain(index);
        if (hit.category && hit.element !== 42) {
          s.ex[index] = byte(oldX + (right ? 1 : -1)); s.ey[index] = oldY;
          animate(index, 7); return null;
        }
      }
    }
    s.ex[index] = oldX; s.ey[index] = oldY; return hit;
  }
  function tankShoot(index) {
    if (s.dspf & 128 || random() & 7) return;
    const shape = s.eshp[index];
    if (shape >= 64) {
      if (random() & 7) return;
      const x = byte(s.ex[index] * 4);
      const right = !!(x & 128) || x < s.hx;
      s.eshp[index] = (right ? 56 : 48) | (shape & 3); return;
    }
    if ((shape & 3) !== 2) return;
    if (!spawnPerson(byte(s.ex[index] + 1), s.ey[index] & 240, shape >= 56)) return;
    s.eshp[index] = 64 | (shape & 3); sound(5);
  }
  function moveTank(index, right) {
    draw(index, 3); s.ey[index] = byte(s.ey[index] + 1);
    if (s.ey[index] & 1) return false;
    s.ey[index] &= 240;
    if ((s.eshp[index] & 3) !== (right ? 0 : 3)) { animate(index, 3, right ? -1 : 1); return false; }
    const x = s.ex[index], y = s.ey[index];
    s.ex[index] = byte(x + (right ? 4 : -1));
    let hit = terrain(index);
    const firstBlocked = hit.blocked;
    if (!firstBlocked) { s.ey[index] = byte(s.ey[index] + 16); hit = terrain(index); }
    if (!firstBlocked && hit.category && hit.element !== 42) {
      s.ex[index] = byte(x + (right ? 1 : -1)); s.ey[index] = y;
      animate(index, 3, right ? -1 : 1); return false;
    }
    s.ex[index] = x; s.ey[index] = y; return true;
  }
  function collision(index, x, y, kind) {
    const position = byte(s.ex[index] * 4);
    const left = position & 128 ? 0 : position;
    const top = (s.ey[index] & 240) + (kind === 'rock' ? 1 : 5);
    if (x < left || x >= left + (kind === 'rock' ? 9 : 10)) return {hit:false,x};
    if (y < top || y >= byte(top + (kind === 'rock' ? 5 : 26))) return {hit:false,x:top};
    s.eact[index] = kind === 'rock' ? ROCK_DEAD : SOLDIER_DEAD;
    sound(6); return {hit:true,x:top};
  }
  function killTest() {
    for (let i = 7; i >= 0; i--) {
      let kind;
      if ([ROCK_LEFT, ROCK_RIGHT].includes(s.eact[i])) kind = 'rock';
      else if ([SOLDIER_LEFT, SOLDIER_RIGHT].includes(s.eact[i])) kind = 'soldier';
      else continue;
      let hits = 0;
      const gy = byte(s.gy - 32);
      if (s.gact && s.gact < 3) {
        if (collision(i, s.gx, gy, kind).hit) { s.gact = 3; hits++; }
      } else if (s.gact >= 3) {
        const ey = byte(gy - 2);
        let collisionX=s.gx;
        let result=collision(i, collisionX, ey, kind);
        collisionX=result.x;
        if (result.hit) hits++;
        if (s.gshp >= 2 && s.gshp < 4) {
          result=collision(i, byte(collisionX - 1), ey, kind);
          collisionX=result.x;
          if (result.hit) hits++;
          if (collision(i, byte(collisionX + 3), ey, kind).hit) hits++;
        }
      }
      award(kind === 'rock' ? 0x12 : 0x50, hits);
      hits = 0;
      for (let missile = 3; missile >= 0; missile--) {
        if (!s.mdx[missile]) continue;
        if (collision(i, s.mx[missile], byte(s.my[missile] - 32), kind).hit) { s.mx[missile] = 191; hits++; }
      }
      award(kind === 'rock' ? 0x15 : 0x08, hits);
    }
  }
  function tick() {
    if (!(s.dspf & 128)) killTest();
    for (let i = 0; i < 8; i++) {
      s.enum = i;
      switch (s.eact[i] & 127) {
        case PARACHUTE: parachute(i); break;
        case ROCK_SLOT: break;
        case ROCK_DEAD & 127: draw(i, 1); s.ey[i] = byte(s.ey[i] + 1); if (!(s.ey[i] & 7)) s.eact[i] = ROCK_SLOT; break;
        case ROCK_LEFT: case ROCK_RIGHT: {
          const hit = moveRock(i, s.eact[i] === ROCK_RIGHT);
          if (hit) { if (!hit.outside) sound(6); s.eact[i] = ROCK_DEAD; } break;
        }
        case SOLDIER_SLOT: soldierIn(i); break;
        case SOLDIER_DEAD & 127: draw(i, 2); s.ey[i] = byte(s.ey[i] + 1); if (!(s.ey[i] & 7)) { s.eact[i] = SOLDIER_SLOT; s.ey[i] = 240; } break;
        case SOLDIER_LEFT: case SOLDIER_RIGHT: {
          const right = s.eact[i] === SOLDIER_RIGHT; soldierShoot(i, right);
          const hit = moveSoldier(i, right);
          if (hit) { if (hit.outside) soldierOut(i); else { s.eshp[i] = right ? 16 : 32; s.eact[i] = right ? SOLDIER_LEFT : SOLDIER_RIGHT; } } break;
        }
        case TANK_LEFT: case TANK_RIGHT: {
          const right = s.eact[i] === TANK_RIGHT; tankShoot(i);
          if (moveTank(i, right)) s.eact[i] = right ? TANK_LEFT : TANK_RIGHT; break;
        }
      }
    }
    s.enum = 8;
  }
  function initialize() { s.oldEnemies.fill(0,1,9);s.oldEnemies.fill(0,33,41); }
  function enterRoom() {
    s.tankPosition.fill(0); s.eact.fill(INACTIVE);
    for (let i = 7; i >= 0; i--) s.ey[i] = (random() & 15) | 16;
    const category = ctx.assets.enemySource[s.cave];
    if (category === 32) return;
    const offset = byte((category - 48) * 4);
    for (let i = 0; i < 8; i += 2) {
      const kind = ctx.assets.enemyKinds[offset + (i >> 1)];
      s.eact[i] = kind; if (kind === ROCK_SLOT) s.eact[i + 1] = kind;
    }
    let slot = 0;
    for (let at = 0; at < 128; at++) {
      const flags = ctx.properties[s.caveMap[at] & 63] & 240;
      if (flags !== 112 && flags !== 128) continue;
      while (slot < 8 && s.eact[slot] !== TANK_SLOT) slot += 2;
      if (slot >= 8) break;
      s.tankPosition[slot] = at; s.eact[slot] = flags === 112 ? TANK_LEFT : TANK_RIGHT;
      s.eshp[slot] = flags === 112 ? 48 : 56;
      s.caveMap[at] = s.caveMap[at + 1]; s.ex[slot] = (at & 15) * 2; s.ey[slot] = at & 240; slot += 2;
    }
    if (!s.oldEnemies[1] || s.cave !== s.oldEnemies[0] || s.previousRoomAge & 128) return;
    for (let i = 0; i < 8; i++) { s.eact[i] = s.oldEnemies[i+1]; s.eshp[i] = s.oldEnemies[i+9]; s.ex[i] = s.oldEnemies[i+17]; s.ey[i] = s.oldEnemies[i+25]; }
    let age = [12,13].includes(s.hact) ? 10 : s.previousRoomAge;
    age = Math.min(age,24); s.dspf = 128;
    for (let i = 0; i <= age; i++) tick();
    s.dspf = 0;
  }
  function leaveRoom(previous) {
    for (let i = 7; i >= 0; i--) if ([TANK_LEFT,TANK_RIGHT].includes(s.eact[i])) s.caveMap[s.tankPosition[i]] = 48;
    s.oldEnemies[0] = previous;
    s.oldEnemies.copyWithin(1,33,65);
    s.oldEnemies.set(s.eact,33);s.oldEnemies.set(s.eshp,41);s.oldEnemies.set(s.ex,49);s.oldEnemies.set(s.ey,57);
  }
  return {tick,initialize,enterRoom,leaveRoom,terrain,spawnPerson,killTest};
}
