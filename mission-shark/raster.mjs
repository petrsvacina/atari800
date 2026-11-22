// Original Mission Shark ANTIC4 characters, software sprites and PMG layers.
const bytes = value => typeof value === 'string'
  ? Uint8Array.from(atob(value), character => character.charCodeAt(0)) : Uint8Array.from(value);
const byte = value => value & 255;

export function decodeAssets(source = globalThis.SHARK_ASSETS) {
  if (!source) throw new Error('Mission Shark graphic data is missing');
  const title = source.title;
  return {...source,
    palette: bytes(source.palette), font: bytes(source.font), infoFont: bytes(source.infoFont),
    enemyFont: bytes(source.enemyFont), heroGraphics: bytes(source.heroGraphics),
    rooms: source.rooms.map(room => room === null ? null : bytes(room)),
    title: {...title, screen: bytes(title.screen), font: bytes(title.font),
      messages: title.messages.map(message => ({...message, screen: bytes(message.screen)}))},
  };
}

export function roomCharacters(cells) {
  const screen = new Uint8Array(256);
  for (let index = 0; index < 128; index++) {
    const code = ((cells[index] << 1) & 126) | (cells[index] & 128);
    screen[index * 2] = code;
    screen[index * 2 + 1] = code | 1;
  }
  return screen;
}

function characterRow(pixels, screen, offset, top, font, colors) {
  for (let row = 0; row < 16; row++) {
    for (let x = 0; x < 256; x++) {
      const code = screen[offset + (x >> 3)] ?? 0;
      const pattern = font[(row >> 3) * 1024 + (code & 127) * 8 + (row & 7)];
      const value = pattern >> (6 - ((x & 7) >> 1) * 2) & 3;
      const color = value === 0 ? colors[4]
        : value === 3 ? colors[code & 128 ? 3 : 2] : colors[value - 1];
      const y = top + row;
      if (y >= 0 && y < 240) pixels[y * 320 + x + 32] = color & 254;
    }
  }
}

function playerLine(pixels, players, positions, colors, y) {
  const row = y + 8;
  if (row < 0 || row > 255) return;
  const planes = [0, 1, 2, 3].map(index => players[(index + 1) * 256 + row]);
  const lefts = positions.map(position => position * 2 - 96);
  for (let x = 0; x < 320; x++) {
    const hits = planes.map((plane, index) => {
      const local = x - lefts[index];
      return local >= 0 && local < 16 && !!(plane & (128 >> (local >> 1)));
    });
    for (const first of [2, 0]) {
      if (!hits[first] && !hits[first + 1]) continue;
      const color = (hits[first] ? colors[first] : 0) | (hits[first + 1] ? colors[first + 1] : 0);
      pixels[y * 320 + x] = color & 254;
    }
  }
}

function missileLine(pixels, players, positions, color, y) {
  const pattern = players[y + 8];
  for (let missile = 0; missile < 4; missile++) {
    if (!(pattern & (3 << (missile * 2)))) continue;
    const left = positions[missile] * 2 - 96;
    for (let x = Math.max(0, left); x < Math.min(320, left + 2); x++) pixels[y * 320 + x] = color & 254;
  }
}

export function renderFrame(assets, state) {
  const screen = state.screen ?? roomCharacters(state.caveMap ?? assets.rooms[state.cave]);
  const font = state.font ?? assets.font;
  const infoFont = state.infoFont ?? assets.infoFont;
  const colors = state.colors?.length === 9 ? state.colors.slice(4) : state.colors ?? assets.colors.slice(4, 9);
  const playerColors = state.playerColors ?? (state.colors?.length === 9 ? state.colors.slice(0, 4) : assets.colors.slice(0, 4));
  const hudColors = state.hudColors ?? assets.colors.slice(13, 18);
  const pixels = new Uint8Array(320 * 240).fill(colors[4] & 254);
  for (let row = 0; row < 8; row++) characterRow(pixels, screen, row * 32, 24 + row * 16, font, colors);
  if (state.info) for (let row = 0; row < 3; row++)
    characterRow(pixels, state.info, row * 32, [161, 182, 202][row], infoFont, hudColors);
  if (state.players) {
    const positions = Array.from(state.ppos ?? [state.hx, state.hx, 191, 191]).slice(0, 4).map(value => byte(value + 64));
    const missiles = Array.from(state.mpos ?? [191, 191, 191, 191]).slice(0, 4).map(value => byte(value + 64));
    for (let y = 24; y < 152; y++) {
      missileLine(pixels, state.players, missiles, colors[3], y);
      playerLine(pixels, state.players, positions, playerColors, y);
    }
    const miniColors = state.hudPlayerColors ?? assets.colors.slice(9, 13);
    for (let y = 183; y < 218; y++) {
      playerLine(pixels, state.players, [176, 176, 184, 184], miniColors, y);
      missileLine(pixels, state.players, [175, 32, 192, 32], hudColors[3], y);
    }
  }
  return {width: 320, height: 240, pixels};
}

export function renderTitle(assets, title = assets.title) {
  const data = assets.title, screen = title.screen ?? data.screen, font = title.font ?? data.font;
  const colors = title.colors ?? data.colors, rowColors = title.rowColors ?? data.rowColors;
  const pixels = new Uint8Array(320 * 240).fill(colors[4] & 254);
  for (let row = 0; row < 11; row++) {
    const palette = [colors[0], colors[1], colors[2], rowColors[row] ?? 0, colors[4]];
    characterRow(pixels, screen, row * 32, row < 8 ? 24 + row * 16 : 166 + (row - 8) * 16, font, palette);
  }
  for (const y of [163, 216]) pixels.fill(colors[2] & 254, y * 320 + 32, y * 320 + 288);
  return {width: 320, height: 240, pixels};
}

export function rgbaImage(assets, raster) {
  const data = new Uint8ClampedArray(raster.pixels.length * 4);
  for (let index = 0; index < raster.pixels.length; index++) {
    const color = (raster.pixels[index] & 254) * 3;
    data.set(assets.palette.subarray(color, color + 3), index * 4);
    data[index * 4 + 3] = 255;
  }
  return {width: raster.width, height: raster.height, data};
}

function playerShape(state, assets, index, firstPlane, y, length = 16) {
  for (let row = 0; row < length; row++) {
    const target = byte(y + row);
    state.players[(firstPlane + 1) * 256 + target] = assets.heroGraphics[index * 16 + row];
    state.players[(firstPlane + 2) * 256 + target] = assets.heroGraphics[1024 + index * 16 + row];
  }
}

export function drawHero(state, assets) {
  for (let row = 0; row < 35; row++) {
    const target = byte(state.previousY - 8 + row);
    state.players[256 + target] = state.players[512 + target] = 0;
  }
  const at = (state.hshp ?? 0) + ((state.hframe ?? 0) & 7) * 2;
  const top = byte(state.hy - 5);
  playerShape(state, assets, assets.heroShapes[at + 1], 0, top);
  playerShape(state, assets, assets.heroShapes[at], 0, byte(top + 16));
}

export function drawGrenade(state, assets) {
  for (let row = 0; row < 16; row++) {
    const target = byte(state.gyPrevious - 8 + row);
    state.players[768 + target] = state.players[1024 + target] = 0;
  }
  if (state.gact) playerShape(state, assets, [58, 60, 62, 59, 61, 63][state.gshp], 2, byte(state.gy - 8));
}

export function clearPlayerMissiles(state) {
  for (const y of state.my) state.players[y] = 0;
}

export function drawPlayerMissiles(state) {
  for (let index = 3; index >= 0; index--)
    if (state.mdx[index]) state.players[state.my[index]] |= 3 << (index * 2);
}

export function drawMissile(state, assets, index) {
  const x = state.mipx[index], y = state.mipy[index];
  const at = ((y << 2) & 224) + (x >> 2);
  const source = (state.screen[at] & 127) * 8;
  const target = 0x2c0 + index * 8;
  for (let row = 0; row < 8; row++) {
    state.font[target + row] = state.font[source + row];
    state.font[target + 1024 + row] = state.font[source + 1024 + row];
  }
  const bank = (y & 7) >= 4 ? 1024 : 0;
  const row = (y & 3) * 2;
  const clearMask = [63, 207, 243, 252][x & 3], ink = [192, 48, 12, 3][x & 3];
  state.font[target + bank + row] = state.font[target + bank + row] & clearMask | ink;
  state.font[target + bank + row + 1] = state.font[target + bank + row + 1] & clearMask | ink;
  state.screen[at] = 216 + index;
}

export function copyEnemyFont(state) {
  state.font.set(state.enemyBuffer.subarray(0, 128), 0x300);
  state.font.set(state.enemyBuffer.subarray(128, 256), 0x700);
}

export function clearGrenade(state) {
  for (let row=0;row<16;row++) {
    const at=byte(state.gyPrevious-8+row);
    state.players[768+at]=state.players[1024+at]=0;
  }
}

// The original reads P0PF/P1PF bit 3 after display. Inspect the actual
// character bits under the two hero planes to retain pixel-level collisions.
export function heroCollision(assets,state) {
  for (let y=24;y<152;y++) {
    for (let plane=0;plane<2;plane++) {
      const pattern=state.players[(plane+1)*256+y+8];
      if (!pattern) continue;
      for (let bit=0;bit<8;bit++) {
        if (!(pattern&(128>>bit))) continue;
        for (let offset=0;offset<2;offset++) {
          const x=state.ppos[plane]*2+bit*2+offset;
          if (x<0||x>=256) continue;
          const localY=y-24;
          const code=state.screen[(localY>>4)*32+(x>>3)];
          if (!(code&128)) continue;
          const glyph=state.font[((localY&8)?1024:0)+(code&127)*8+(localY&7)];
          if (((glyph>>(6-((x&7)>>1)*2))&3)===3) return true;
        }
      }
    }
  }
  return false;
}

export function makeEnemyMask(font) {
  return Uint8Array.from(font, value => {
    const filled = ((value << 1 | value) & 170);
    return (filled | filled >> 1) ^ 255;
  });
}

export function drawEnemy(state, assets, index, kind = 1, randomByte = () => 255) {
  if (state.dspf & 128) return;
  let pointer = index * 2;
  function piece(x, y, shape) {
    if ((y & 128) || x >= 32) return;
    const at = ((y & 240) << 1) | (x & 31);
    const code = state.screenBack[at];
    state.screenBack[at] = byte(224 + pointer);
    const backgroundEnemy = (code & 127) >= 96 && (code & 127) < 112;
    const background = backgroundEnemy ? state.enemyBuffer : state.font;
    const offset = backgroundEnemy ? (code & 15) * 8 : (code & 127) * 8;
    const nextHalf = backgroundEnemy ? 128 : 1024;
    const glyph = (assets.enemyShapeTable[shape] * 2 + (pointer & 1)) * 8;
    state.scratch=glyph&255;
    const destination = pointer * 8;
    if (shape < 8 && !(state.eact[index] & 128)) {
      for (let row = 7; row >= 0; row--) {
        state.enemyBuffer[destination + row] = background[offset + row];
        state.enemyBuffer[destination + 128 + row] = background[offset + nextHalf + row];
      }
      const first = destination + [4, 8, 132, 136][shape & 3];
      for (let row = 3; row >= 0; row--)
        state.enemyBuffer[first - 3 + row] = state.enemyBuffer[first - 3 + row]
          & state.enemyMask[glyph + row] | state.enemyFont[glyph + row];
      return;
    }
    for (const half of [0, 1]) for (let row = 7; row >= 0; row--) {
      let ink = state.enemyFont[glyph + half * 1024 + row];
      if (state.eact[index] & 128) {
        ink &= randomByte();
        // DDED writes this scratch byte before reading the background. When
        // the old character points at this same slot, that write is visible.
        state.enemyBuffer[destination + half * 128 + row] = ink;
      }
      state.enemyBuffer[destination + half * 128 + row] = background[offset + half * nextHalf + row]
        & state.enemyMask[glyph + half * 1024 + row] | ink;
    }
  }
  const x = state.ex[index], y = state.ey[index], shape = state.eshp[index];
  piece(x, y, shape);
  pointer++;
  piece(byte(x + 1), y, shape);
  if (kind === 1) return;
  pointer++;
  if (kind === 2) {
    piece(x, byte(y + 16), byte(shape + 8));
    pointer++;
    piece(byte(x + 1), byte(y + 16), byte(shape + 8));
  } else {
    piece(byte(x + 2), y, byte(shape + 4));
    pointer++;
    piece(byte(x + 3), y, byte(shape + 4));
  }
}
