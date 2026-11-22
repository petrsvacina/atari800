// Original W module semantics, with drawing supplied by the raster service.
import {testTerrain} from './player.mjs';

const byte = value => value & 255;
const MISSILE_DX = [2, 2, 0, 254, 254];
const MISSILE_DY = [0, 2, 2, 2, 0];
const MISSILE_ARC = [254, 254, 255, 255, 255, 255, 255, 0, 0, 0, 0, 0, 0,
  0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4];

export function createWeapons(ctx) {
  const s = ctx.state;
  const properties = ctx.properties;
  const terrain = (x, y) => ctx.test ? ctx.test(byte(x), byte(y))
    : testTerrain(s, properties, x, y);
  const sound = id => ctx.sound?.(id);

  function testMissile(index) {
    const x = s.mipx[index], y = s.mipy[index];
    if ((x & 128) || (y & 64)) { s.miac[index] = 0; return false; }
    const at = ((y << 1) & 112) + (x >>> 3);
    const element = s.caveMap[at] & 127;
    if (((properties[element] ?? 0) & 15) >= 3) {
      s.miac[index] = 0;
      return false;
    }
    return true;
  }

  function putMissile(kind, x, y) {
    s.scratch=byte(x);
    const index = s.miac.findIndex(value => !value);
    if (index < 0) return false;
    s.mipx[index] = byte(x);
    s.mipy[index] = byte(y);
    s.miac[index] = byte(kind);
    s.micn[index] = 0;
    s.mnum = index;
    if (testMissile(index)) sound(9);
    return true;
  }

  function moveMissile(index) {
    const kind = s.miac[index];
    if (kind === 1 || kind === 7) {
      s.mipx[index] = byte(s.mipx[index] + (kind === 1 ? 2 : -2));
      const old = s.micn[index];
      s.micn[index] = byte(old + 1);
      const sum=s.mipy[index] + MISSILE_ARC[Math.min(old, 26)] + Number(old >= 26);
      s.mipy[index] = byte(sum);
      return sum>255;
    } else if (kind) {
      s.mipx[index] = byte(s.mipx[index] + MISSILE_DX[kind - 2]);
      const sum=s.mipy[index] + MISSILE_DY[kind - 2];
      s.mipy[index] = byte(sum);
      return sum>255;
    }
  }

  function moveMissiles() {
    // MDSP's final LSR leaves C=1. The demo uses the final WEAP carry
    // in its ADC #miny, so retain the carry left by the last active missile.
    let carry=true;
    for (let index = 7; index >= 0; index--) {
      s.mnum = index;
      if (!s.miac[index]) continue;
      const movedCarry=moveMissile(index),x=s.mipx[index],y=s.mipy[index];
      carry=(x&128)?movedCarry:(y&64)?!!(y&128):((properties[s.caveMap[((y<<1)&112)+(x>>>3)]&127]&15)>=3);
      if (testMissile(index)) ctx.drawMissile?.(index);
    }
    s.mnum = 255;
    return carry;
  }

  function destroyTrap(x, y) {
    const hit = terrain(x, y);
    const kind = properties[hit.element] & 240;
    const previous = s.caveMap[hit.index];
    let next = previous;
    if (kind === 16) next = 39;
    if (kind === 144 || kind === 160 || kind === 80) next = 38;
    if (next !== previous) {
      ctx.addScore?.(0x25);
    }
    s.caveMap[hit.index] = next;
    s.exac[0] = s.exac[1] = 0;
  }

  function explodeTraps() {
    destroyTrap(s.gx - 3, s.gy - 1);
    destroyTrap(s.gx + 3, s.gy - 1);
  }

  function grenadeMotion(dy) {
    let remaining = (s.grenadeTimer >>> 1) + 1;
    do {
      s.gy = byte(s.gy + dy);
      const category = terrain(s.gx, s.gy).category;
      if (!(s.gy & 15)) {
        const threshold = byte(((s.gact - 1) << 1) ^ 2);
        const difference = byte(category - threshold);
        if (!(difference & 128) && difference >= 2) { s.gact = 3; return true; }
      }
    } while (--remaining);
    s.gx = byte(s.gx + s.gdx * 2);
    if (terrain(s.gx, s.gy).category >= 4) { s.gact = 3; return true; }
    return false;
  }

  function grenade() {
    if (s.gx < 2 || s.gx >= 125 || s.gy >= 160) { s.gact = 0; return; }
    if (s.gact === 1) {
      if (grenadeMotion(-1)) return;
      s.grenadeTimer = byte(s.grenadeTimer - 1);
      if (!s.grenadeTimer) s.gact = 2;
      return;
    }
    if (s.gact === 2) {
      if (!grenadeMotion(1)) s.grenadeTimer = byte(s.grenadeTimer + 1);
      return;
    }
    if (s.cntr & 1) return;
    if (!s.gshp) { explodeTraps(); sound(1); }
    s.gshp = byte(s.gshp + 1);
    if (s.gshp >= 6) { s.gact = 0; s.gx = 191; }
  }

  function moveBullets() {
    for (let index = 3; index >= 0; index--) {
      if (!s.mdx[index]) continue;
      let category = 0;
      if (s.mx[index] < 4 || s.mx[index] >= 125) {
        s.mx[index] = 191;
        s.mdx[index] = 0;
      } else category = terrain(s.mx[index], s.my[index]).category;
      const carry = Number(category >= 4);
      if (carry) { s.mdx[index] = 0; s.mx[index] = 191; }
      s.mx[index] = byte(s.mdx[index] + s.mx[index] + carry);
    }
    if (s.mpos) for (let index = 3; index >= 0; index--) s.mpos[index] = s.mx[index];
  }

  function shoot() {
    s.nrvt = 2;
    if (!s.ammo || s.hact >= 12) return;
    s.mdis = 3;
    let index = 3;
    while (index >= 0 && s.mdx[index]) index--;
    if (index < 0 || s.hshp >= 32) return;
    s.mx[index] = byte(s.hx + (s.hshp === 0 ? 0 : 7));
    const y = byte(s.hy + 12);
    if (y < 32) return;
    s.my[index] = y;
    s.mdx[index] = s.hshp === 0 ? 252 : 4;
    s.ammo = byte(s.ammo - 1);
    sound(8);
  }

  function clear() {
    ctx.clearGrenade?.();
    s.gact = 0;
    s.mdx.fill(0);
    if (s.mpos) s.mpos.fill(191, 0, 4);
    s.miac.fill(0);
  }

  function tick() {
    grenade();
    ctx.drawGrenade?.();
    s.gyPrevious = s.gy;
    if (s.ppos) s.ppos[2] = s.ppos[3] = byte(s.gx - 3);
    ctx.clearPlayerMissiles?.();
    moveBullets();
    ctx.drawPlayerMissiles?.();
    return moveMissiles();
  }

  return {tick, shoot, putMissile, clear, moveMissiles, moveBullets, grenade};
}
