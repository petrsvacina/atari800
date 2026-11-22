// Named native translations of the supplied Mission Shark hero routines.
// Original CPU execution is confined to tools/shark_player_oracle.py.
const byte = value => value & 255;
const JUMP_SPEED = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 3, 4];
const JUMP_UP_SHAPES = [2, 2, 2, 2, 2, 2, 1, 1, 1, 0, 0, 3, 3];
const IDLE_SHAPES = [0, 0, 0, 0, 0, 1, 1, 0, 0, 2, 0, 2, 0, 6, 3, 2,
  0, 4, 4, 0, 0, 5, 5, 0, 1, 2, 3, 2, 5, 2, 4, 2];

/** The original TEST_ includes its intentional above/below-room row aliases. */
export function testTerrain(state, properties, x, y) {
  x = byte(x); y = byte(y);
  const row = y >= 32 ? byte(y - 32) & 240 : 240;
  let index = byte(row + (x >>> 3));
  let lowerAlias = false;
  if (index & 128) {
    if (index >= 176) index = byte(index + 16);
    else { index = byte(index - 16); lowerAlias = true; }
  }
  const element = (state.caveMap[index] ?? 0) & 63;
  let category = (properties[element] ?? 0) & 15;
  if (lowerAlias && category === 2) category = 1;
  return { category, element, index };
}

export function createPlayer(ctx) {
  const s = ctx.state;
  const terrain = (x, y) => ctx.test ? ctx.test(byte(x), byte(y))
    : testTerrain(s, ctx.properties, x, y);
  const sound = id => ctx.sound?.(id);
  const joy = () => ((ctx.input?.().stick ?? 15) ^ 15) & 15;
  const trigger = () => ctx.input?.().fire ? 0 : 1;
  const damage = amount => ctx.damage?.(byte(amount));
  const random = () => ctx.randomByte?.() ?? 128;

  function downTest() {
    const y = byte(s.hy + 27);
    if (y & 15) return 0;
    const first = terrain(s.hx + 2, y).category;
    if (first >= 2) return first;
    const second = terrain(s.hx + 5, y).category;
    return second >= 2 ? second : 0;
  }

  function upTest() {
    const first = terrain(s.hx + 2, s.hy + 1).category;
    if (first >= 4) return first;
    const second = terrain(s.hx + 5, s.hy - 1).category;
    return second >= 4 ? second : 0;
  }

  function sideTest(x) {
    for (const y of [s.hy + 1, s.hy + 15, s.hy + 26]) {
      const category = terrain(x, y).category;
      if (category >= 4) return category;
    }
    return 0;
  }

  function ladderTest() {
    if (s.hx & 7) return s.hx & 7;
    const blocked = upTest();
    if (blocked) return blocked;
    const top = terrain(s.hx, s.hy + 12).category;
    const first = top > 0 && top < 3 ? 1 : 0;
    const bottom = terrain(s.hx, s.hy + 27).category;
    if (bottom >= 3) return 1;
    return ((bottom ? 1 : 0) | first) ^ 1;
  }

  function liftTest() {
    if (s.item !== 252) return false;
    const hit = terrain(s.hx, s.hy + 27);
    return hit.element === 42 && ((s.caveMap[hit.index + 1] ?? 0) & 63) === 42;
  }

  function setHorizontal() {
    const pressed = joy();
    let dx = 0;
    if (pressed & 4) dx = 255;
    if (pressed & 8) dx = 1;
    s.hdx = dx;
  }

  function horizontal() {
    if (!s.hdx) return false;
    if (s.hdx & 128) {
      s.hshp = 0;
      if (sideTest(s.hx + 1)) return true;
      s.hx = byte(s.hx - 1);
    } else {
      s.hshp = 16;
      if (sideTest(s.hx + 6)) return true;
      s.hx = byte(s.hx + 1);
    }
    return false;
  }

  const verticalDistance = () => s.hjmc < 13 ? JUMP_SPEED[s.hjmc] : s.hjmc >>> 1;

  function descend() {
    let remaining = verticalDistance();
    while (true) {
      if (!ladderTest()) {
        s.hy = byte(s.hy - 1);
        const previousSupport = downTest();
        s.hy = byte(s.hy + 1);
        const catchLadder = previousSupport || ((s.hy + 27) & 15)
          || terrain(s.hx, s.hy + 27).category !== 2;
        s.hact = catchLadder ? 8 : 0;
        return false;
      }
      if (downTest()) return true;
      if (!remaining) return false;
      s.hy = byte(s.hy + 1);
      remaining--;
      if (!remaining) return false;
    }
  }

  function ascend() {
    let remaining = verticalDistance();
    while (true) {
      if (!ladderTest()) { s.hact = 8; return false; }
      if (upTest()) return true;
      if (!remaining) return false;
      s.hy = byte(s.hy - 1);
      remaining--;
      if (!remaining) return false;
    }
  }

  function standing() {
    if (!downTest()) { s.hact = 7; return; }
    if (!s.nrvt && terrain(s.hx + 4, s.hy + 27).category >= 2) {
      s.hact = 10;
      s.oldShape = s.hshp;
      return;
    }
    s.hjmc = 0;
    s.hframe = 0;
    if (s.hdx) s.hshp = s.hdx & 128 ? 0 : 16;
  }

  function falling() {
    if (!(s.hjmc & 128)) s.hjmc = byte(s.hjmc + 1);
    if (descend()) {
      if (s.hjmc) sound(2);
      s.hact = 0;
      if (s.hjmc >= 19) { damage(byte((s.hjmc - 19) * 4)); return; }
    }
    s.hframe = 1;
  }

  function jumpDown() {
    const phase = byte(s.hjmc - 1);
    if (phase < 4) s.hframe = 3;
    if (!downTest() && !horizontal() && !descend()) {
      if (!(s.hjmc & 128)) s.hjmc = byte(s.hjmc + 1);
      return;
    }
    s.hact = 7;
    s.hframe = 0;
    falling();
  }

  function jumpUp() {
    if (!upTest() && s.hjmc) {
      if (s.hjmc < 10) s.hframe = JUMP_UP_SHAPES[s.hjmc];
      if (horizontal()) s.hdx = 0;
      if (!ascend()) { s.hjmc = byte(s.hjmc - 1); return; }
    }
    s.hjmc = 0;
    if (!ladderTest()) { s.hact = 8; return; }
    s.hact = 6;
    jumpDown();
  }

  function jumping() {
    if (joy() === 1 && liftTest() && (s.itemFlags & 128)) {
      s.hact = 12;
      s.hframe = 0;
      return;
    }
    if (downTest() && ((s.hx + 1) & 7) < 3) {
      const hit = terrain(s.hx + 1, s.hy + 8).category;
      if (hit > 0 && hit < 3) {
        s.hy = byte(s.hy - 1);
        s.hx = byte(s.hx + 1) & 248;
        s.hact = 8;
        return;
      }
    }
    s.hact = 5;
    setHorizontal();
    s.hjmc = 12;
    s.hframe = 0;
    s.hy = byte(s.hy - 1);
    jumpUp();
  }

  function moving() {
    s.hjmc = 0;
    setHorizontal();
    horizontal();
    if (!downTest()) s.hact = 7;
    if (!(s.cntr & 1)) return;
    s.hframe = byte(s.hframe + 1);
    if (!(s.hframe & 3)) sound(2);
  }

  function startThrow() {
    s.mdis = 255;
    if (!s.grns || s.hshp >= 32 || s.gact) return;
    const released = trigger();
    if (s.grenadeLatch) {
      if (released) s.grenadeLatch = 0;
      return;
    }
    if (released) return;
    s.grenadeLatch = 255;
    s.oldShape = s.hshp;
    s.hshp = s.hshp === 16 ? 80 : 64;
    s.hframe = 0;
    s.hact = 11;
    s.grns = byte(s.grns - 1);
  }

  function crouching() {
    if (!downTest()) { s.hact = 7; return; }
    s.hframe = 0;
    if (!trigger()) { startThrow(); return; }
    if (liftTest() && (s.itemFlags & 1)) { s.hact = 13; return; }
    if (((s.hx + 1) & 7) < 3 && terrain(s.hx + 1, s.hy + 27).category === 2) {
      s.hy = byte(s.hy + 1);
      s.hx = byte(s.hx + 1) & 248;
      s.hact = 8;
      s.hshp = 32;
      return;
    }
    startThrow();
  }

  function releaseLadder() { s.hact = 9; }

  function ladder() {
    s.hshp = 32;
    s.hdx = 0;
    s.hjmc = 0;
    if (ladderTest()) { releaseLadder(); return; }
    const pressed = joy();
    if (!pressed) return;
    if (pressed !== 1 && pressed !== 2) { releaseLadder(); return; }
    const delta = pressed === 1 ? -1 : 1;
    s.hy = byte(s.hy + delta);
    if (ladderTest()) { releaseLadder(); return; }
    s.hy = byte(s.hy + delta);
    s.hframe = byte(s.hframe + delta);
  }

  function releaseJump() {
    falling();
    s.hact = 9;
    if (joy() !== 1) s.hact = 0;
  }

  function nervous() {
    if (joy()) {
      s.hact = 0;
      s.hshp = s.oldShape;
      s.hframe = 0;
      return;
    }
    s.hshp = 48;
    if (s.cntr & 7) return;
    s.nervousClock = byte(s.nervousClock - 1);
    if (s.nervousClock & 128) {
      s.nervousClock = 3;
      s.nervousBits = random();
    }
    s.hframe = IDLE_SHAPES[(s.nervousBits & 28) | s.nervousClock];
  }

  function throwing() {
    if (s.cntr & 1) return;
    const previous = s.hframe;
    s.hframe = byte(s.hframe + 1);
    if (previous === 4) {
      s.gx = byte(s.hx + 3);
      s.gy = byte(s.hy + 16);
      s.gact = 1;
      s.grenadeTimer = 8;
      s.gshp = 0;
      s.gdx = s.hshp === 80 ? 1 : 255;
    }
    if (s.hframe >= 8) {
      s.hshp = s.oldShape;
      s.hact = 0;
      s.hframe = 0;
    }
  }

  const actions = [standing, moving, null, crouching, jumping, jumpUp,
    jumpDown, falling, ladder, releaseJump, nervous, throwing, () => {}, () => {}];

  function tick() {
    if (s.hact < 4) {
      const next = {4: 1, 8: 1, 1: 4, 2: 3, 9: 4, 5: 4, 0: 0}[joy()];
      if (next !== undefined) s.hact = next;
    }
    if (s.hact) s.nrvt = 2;
    actions[s.hact]?.();
    ctx.drawHero?.();
    s.previousY = s.hy;
    if (s.ppos) s.ppos[0] = s.ppos[1] = s.hx;
    const released = trigger();
    if (s.mdis) {
      if (released) s.mdis = 0;
      return;
    }
    if (released) return;
    s.grenadeLatch = 0;
    ctx.shoot?.();
  }

  return { tick, downTest, upTest, ladderTest, liftTest, horizontal, ascend, descend };
}
