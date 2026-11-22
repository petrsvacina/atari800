/** Native DSPINFO, DECEN, ASCOR and PIKUP from the supplied Mission Shark. */
function decimalAdd(left, right, carry = 0) {
  const low = (left & 15) + (right & 15) + carry;
  const lowCarry = low > 9 ? 1 : 0;
  const high = (left >>> 4) + (right >>> 4) + lowCarry;
  return {
    value: (((high + (high > 9 ? 6 : 0)) & 15) << 4) | ((low + (lowCarry ? 6 : 0)) & 15),
    carry: high > 9 ? 1 : 0,
  };
}

export function createHud(ctx) {
  const s = ctx.state;
  const parameters = ctx.assets?.parameters || {};
  const centerStart = parameters.centerStart ?? 0x86;
  const centerEnd = parameters.centerEnd ?? 0x8b;
  const energyMasks = [0xd5, 0xf5, 0xfd, 0xff, 0x80, 0xa0, 0xa8, 0xaa];
  s.oldMapRow ??= 0;

  function addScore(encodedPoints) {
    if (s.demo & 128) return;
    const low = decimalAdd(s.score[0], (encodedPoints << 4) & 255);
    s.score[0] = low.value;
    const middle = decimalAdd(s.score[1], (encodedPoints & 255) >>> 4, low.carry);
    s.score[1] = middle.value;
    s.score[2] = decimalAdd(s.score[2], 0, middle.carry).value;
  }

  function damage(amount) {
    amount &= 255;
    if (s.cheat) return;
    if (amount === 1 && s.energy[2]) return;
    s.energy[2] = 3;
    if (s.energy[1] && s.energy[1] !== 255) return;
    const pending = (255 - amount) & 255;
    if (pending >= 0xcf) s.energy[1] = pending;
    else s.energy[0] = 0;
  }

  function pickup(tile) {
    const item = ((tile & 63) - 0x38) & 255;
    if (item === 0) { s.ammo = 80; ctx.sound(14); return; }
    if (item === 1) {
      s.grns = Math.min(99, (s.grns + 9) & 255);
      ctx.sound(11);
      return;
    }
    if (item === 2) {
      const current = s.energy[1] & 128 ? 0 : s.energy[1];
      s.energy[1] = Math.min(0x4f, current + 0x38);
      ctx.sound(13);
      return;
    }
    s.dyns = (s.dyns + 1) & 255;
    ctx.sound(12);
    addScore(0x80);
    addScore(0x80);
  }

  function displayHex(value, position) {
    s.info[position - 1] = ((value & 15) + 32) * 2;
    s.info[position] = s.info[position - 1] | 1;
    position -= 2;
    s.info[position - 1] = (((value >>> 4) & 15) + 32) * 2;
    s.info[position] = s.info[position - 1] | 1;
  }

  function displayDecimal(value, position) {
    s.scratch=0;
    const decimal = value % 100;
    displayHex((Math.floor(decimal / 10) << 4) | (decimal % 10), position);
  }

  function minimap() {
    for (let index = 0; index < 4; index++) {
      s.info[60 + index] = 0xd6;
      s.info[92 + index] = 0xd7;
    }
    const previous = s.oldMapRow;
    s.players[512 + previous] = 0;
    s.players[512 + previous + 1] = 0;
    s.players[1024 + previous] = 0;
    s.players[1024 + previous + 1] = 0;
    const page = s.cave & 8 ? 512 : 0;
    s.scratch=(s.cave&8)>>>2;
    const row = 0xc0 + ((s.cave & 240) >>> 3);
    const mask = 128 >>> (s.cave & 7);
    s.oldMapRow = row;
    s.players[512 + page + row] = mask;
    s.players[512 + page + row + 1] = mask;
    if (!(s.demo & 128)) {
      const visited = s.players[256 + page + row] & (mask ^ 255);
      s.players[256 + page + row] = visited;
      s.players[256 + page + row + 1] = visited;
    }
  }

  function energyBar() {
    if (s.energy[2]) s.energy[2]--;
    if (s.energy[1] & 128) {
      s.energy[1] = (s.energy[1] + 1) & 255;
      if (s.energy[0]) {
        s.energy[0]--;
        if (s.energy[0] < 32 && !(s.demo & 128)) ctx.sound(0x17);
      }
    } else if (s.energy[1]) {
      s.energy[1]--;
      if (s.energy[0] >= 0x77) s.energy[1] = 0;
      else {
        s.energy[0]++;
        if (s.energy[0] === 32 && s.energy[1] < 0x50 && !(s.demo & 128)) ctx.sound(7);
      }
    }
    s.info[31] = 0x5f;
    s.info[0] = 0x55;
    const length = s.energy[0] >>> 2;
    const blink = length < 8 && (!s.energy[1] || (s.energy[1] & 128));
    const inverse = blink ? (((s.clock << 3) & 128) ^ 128) : 128;
    const fraction = s.energy[0] & 3;
    for (let row = 0; row <= 4; row++) {
      s.infoFont[0x2eb + row] = energyMasks[fraction];
      s.infoFont[0x6e8 + row] = energyMasks[fraction];
    }
    s.infoFont[0x2eb] = energyMasks[fraction + 4];
    s.info[1 + length] = 0x5d | inverse;
    for (let cell = length + (s.energy[0] ? 1 : 0); cell < 30; cell++) s.info[1 + cell] = 0x5e;
    for (let cell = length - 1; cell >= 0; cell--) s.info[1 + cell] = 0x5c | inverse;
  }

  function tick() {
    if (s.time[0] < 101) {
      if (!s.time[1]) {
        s.time[1] = 50;
        s.time[0] = (s.time[0] - 1) & 255;
        ctx.sound(4);
      }
      s.time[1] = (s.time[1] - 1) & 255;
    }
    let position = 90;
    for (let index = 0; index < 6; index++) {
      displayHex(index < 3 ? s.highScore[index] : s.score[index - 3], position);
      position -= index === 2 ? 6 : 4;
    }
    s.info[32] = 0xe2; s.info[33] = 0xe3;
    displayDecimal(s.ammo, 37);
    s.info[40] = 0xe0; s.info[41] = 0xe1;
    displayDecimal(s.grns, 45);
    if (s.time[0] >= 101) {
      for (let index = 3, offset = 7; index >= 0; index--, offset -= 2) {
        const glyph = index < s.dyns ? 0xda : 0xd8;
        s.info[48 + offset] = glyph;
        s.info[49 + offset] = glyph | 1;
      }
    } else {
      if (s.cave >= centerStart && s.cave <= centerEnd - 2) s.colors[7] = (s.colors[7] + 1) & 255;
      s.info[48] = 0x54; s.info[49] = 0x54; s.info[56] = 0x54;
      s.info[50] = s.clock & 16 ? 0xe4 : 0x54;
      s.info[51] = s.clock & 16 ? 0xe5 : 0x54;
      displayDecimal(s.time[0], 55);
    }
    minimap();
    energyBar();
  }

  return { tick, damage, pickup, addScore };
}
