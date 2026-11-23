> Pozdější schválená odchylka (23. 11. 2026): tento dokument popisuje zdrojové jádro. Moderní edice nyní navíc používá `archon-modern/comfort.mjs` pro pohodlnější kolize a tři obtížnosti; její skutečné chování už není totožné s klasikou. Viz `archon-modern/README.md`.

# Modern Archon: native core and presentation contract

The modern edition changes presentation only. `archon-modern/runtime/` copies eleven files from `archon/` byte for byte: rules, original sprite masks, mechanics, audio data/player, arena, board AI, engine, localization and the two original music tracks. Original sprite masks remain authoritative for contacts; modern image alpha, decorative rocks, portraits, animation easing and particles never enter simulation. The source of truth for existing conversion limits remains [the classic port report](../archon/PORTING.md#zbývající-rozdíly-a-nejistoty). This presentation work does not resolve those limits or establish a complete Atari 1:1 conversion.

## Clock, phases and events

`ArchonEngine.HZ = 1789790 / (114 * 262) = 59.92332931565555` updates per second (the user's selected NTSC variant). Drive `game.tick([lightInput,darkInput])` from a fixed-step accumulator; rendering may run at display refresh without changing the update rate. Each input is `{x:-1|0|1,y:-1|0|1,fire:boolean}`. Input slots are side indices, not attacker/defender indices. `mode:'two'` accepts both humans; in solo the original engine drives the other side.

Phases are `board`, `arena-intro` (75 ticks), `arena`, `arena-result` (115 ticks), and `over`. Pausing stops simulation updates. The native arena remains in 320×240 screen coordinates. The modern presentation crops only the old HUD margins to y32…223 (320×192), projects that complete field into the available screen rectangle, and draws live vertical energy in the original side rails. `arena-layout.mjs` owns this projection; fighter/collision coordinates stay native.

Drain `game.drainEvents()` after actions and updates. Forward every event to `ArchonAudio.event(event)`; handling only `fire` misses persistent sound state. Relevant events include `select`, `move`, `light`, `notice`, `challenge`, `fight`, `motion`, `fire`, `weapon`, `charged`, `impact`, `spell`, `result`, and `end`. Events carry `tick`; arena events include `side` and `unit`. `motion.active` controls movement loops. `weapon.active`, `restart`, `special`, and `parameter` control weapon loops/effects. Call `audio.sync(active,paused,muted)` and `arena.native.syncSound()` after resuming/unmuting, then drain those restored loop events. Audio unlock must follow a user gesture. The original MP3 references are relative to the modern page, so its audio asset options must resolve them inside `runtime/` without editing copied files.

## Actors and exact visual frames

Use `game.arena.fighters[0]` for Light and `[1]` for Dark. `unitType` is the original board piece type; `type` is the current arena form. A shapeshifter retains `unitType:12` but copies its enemy's `type` and `spec`. Render the arena form from `type`; use `unitType` when identifying the persistent board piece. Elementals use types16–19. `hp` and `maxHP` already include native terrain bonuses; `bonus` records that bonus. Do not apply an additional visible or logical shield.

Each actor has native `hx`, `by`, `dir`, `walkPhase`, `walkClock`, `moving`, `cooldown`, `hurt` and `weapon`. Native `hx` uses Atari horizontal color clocks. `f.x = (f.hx-48)*2+8` and `f.y = f.by+8` are **centre** coordinates. The original body is 16×16 screen pixels. Actor0 starts with `hx57/by104`, centre `(26,112)`; actor1 starts `hx192/by120`, centre `(296,128)`.

`const p = native.picture(f)` gives the authoritative mask geometry or `null` for an absent/dead body:

```js
{x:(f.hx-48)*2, y:f.by, width:16, height:16, bitWidth:2, rows:[/*16 bytes*/]}
```

Each bit in a row spans two horizontal pixels. `rows` already applies left mirroring; do not mirror those rows a second time. A modern actor image can be mapped inside or around this footprint, but its feet/centre must follow native position directly. Enlarged decoration and interpolation do not enlarge hit detection.

For a modern atlas matching the original frame indices:

```js
const frame = ARCHON_MECHANICS.frameOffsets[(f.dir+(f.walkPhase&3))&127] / 16;
const mirrored = Boolean(f.dir & 128);
```

| Action | Native direction | Frames for walkPhase0,1,2,3 |
| --- | --- | --- |
| Right/left walk | 0 / 128 | 0,1,2,3 |
| Down walk | 4 | 4,5,4,6 |
| Up walk | 8 | 7,8,7,9 |
| Up attack | 12 | 10 (phase0) |
| Up diagonal attack | 13 (+128 for left) | 11 (phase0) |
| Right/left attack | 14 / 142 | 12 (phase0) |
| Down diagonal attack | 15 (+128 for left) | 13 (phase0) |
| Down attack | 16 | 14 (phase0) |

`walkPhase` advances after every fourth successful movement update. Use actual fields, including phase when a native locked pose retains it, rather than wall-clock animation. `f.look` loses some diagonal/pose detail. Original shapeshifter artwork has ten frames; its actual arena form is copied from the opponent. `frameOffsets` also holds weapon byte offsets, some not divisible by16; never apply the actor-atlas formula to generic weapon artwork.

## Weapons and original contacts

`const p = native.picture(f,true)` returns `null` unless `f.weapon.active` and `hx` are nonzero. It provides actual native `x`, `y`, `width`, `height`, `bitWidth`, and `rows`. Use its dimensions rather than assuming a 16×8 projectile. Weapon fields include `hx`, `by`, `dx`, `dy`, `dir`, `phase`, `height`, `size`, `ownBitmap`, `contact` and `terrain`.

`dx`/`dy` are unsigned bytes storing signed native velocity; horizontal displacement scales by2. Ordinary projectiles use `ARCHON_ASSETS.units[f.type].projectile.raw`; `ownBitmap` switches to original actor-frame bytes. `dir &128` mirrors bitmap rows. `width=16*size`, `bitWidth=2*size`; height is the actual sliced row count. Melee uses an active countdown rather than a free projectile. Phoenix expands/contracts through original geometry stages; Banshee's area is 64×32 pixels. A dead actor's weapon can remain active and must still render. `game.arena.shots` is a convenience list and excludes special weapons; `picture(f,true)` covers them all.

`native.captureContacts()`, `overlap()` and `fieldContact()` operate exclusively on the original masks. The four pictures are ordered bodies0,1, weapons0,1. All collision timing, damage, terrain slow-down and AI remain inside copied core. Do not replace native contact fields with modern renderer bounds.

## Terrain and obstacle semantics

`native.cells` is a240-byte,20×12 field. Its origin is screen `(0,32)`; each field cell spans16×16 screen pixels, giving active terrain x0–319/y32–223. A cell byte uses `cell&63` as the8×8 original glyph, scaled2×2; `cell>>>6` is color group. Glyph0 is empty; glyphs1–3 form the18 generated interior obstacles. Border glyphs4–6 belong to color group3.

Interior color groups0,1,2 follow `native.colors`, initially `[0,4,12]`, and change by2 every256 native arena updates, reversing at0/14. `native.background` comes from the challenged board square. Class is recomputed with `native.collisionClass(1<<group)`:

| Class | Native rule | Meaning for presentation |
| --- | --- | --- |
| 0 | obstacle luma equals background | Passable; blend/fade terrain |
| 64 | absolute luma difference2 | Native movement/projectile slow-down |
| 128 | other difference | Solid obstacle |
| Group3 | fighters return0; weapons255 | Native arena border; body limits are separate |

An obstacle's decorative outline may differ, but its active mask remains the original glyph at the original cell. Make obstacle solidity readable using these classes; independently random decorative rocks must not suggest unimplemented collisions. Do not use rendered RGB to infer classes.

## Board interaction and spells

`game.selectCell(x,y)` is the authoritative action for mouse, touch and keyboard. `game.selectedUnit`, `game.legalMoves(unit)`, `game.spell`, and `game.spellTargets()` drive highlights. Ground legal moves search orthogonal paths and stop at enemies/allies; flying/teleport modes use native ranges. Do not manufacture movement by writing unit coordinates. `game.aiTurn` blocks manual actions for a computer side.

Supported spell keys are `teleport`, `heal`, `shiftTime`, `exchange`, `summonElemental`, `revive`, `imprison`. Use `spellStatus(key)` for availability and `beginSpell(key)` to begin. Let the engine choose immediate/time-shift versus staged targets. `spellTargets()` reflects the current stage, original power-point immunity and side rules. Revive requires a choice from `revivableUnits()` via `chooseRevive(id)` before a target square. `cancel()` clears a selection/spell without consuming the turn. Used spells are sets in `game.usedSpells[side]`; never decrement or spend them in the UI.

For a natural browser test, choose two-player mode and click **B5→D5, H5→F5, D5×F5** (zero-based pairs `(1,4)→(3,4)`, `(7,4)→(5,4)`, `(3,4)→(5,4)`). This legal opening starts Knight7 versus Goblin15 at F5 without altering state, forcing moves, invoking hidden test hooks or depending on AI choices. Use a varied RNG: a constant byte can make the original nonoverlapping obstacle rejection generator loop forever.

## Board coordinate contract

`coordinates.mjs` exports immutable `BOARD={x:72,y:72,cell:112,width:1152,height:1152,size:9}`, `cellCenter(x,y)`, and `boardPoint(rect,clientX,clientY)`. The latter inverts uniform `object-fit:contain` scaling and the associated letterboxing using the actual canvas client rectangle. Board extents are half-open `[72,1080)` in each axis. Canvas margins, letterbox pixels and off-board pointer positions return `null`. Use canvas height1152 for the board and864 for the arena; never apply the board coordinate transform to arena inputs.

## Reproducible bounded checks

```sh
node tools/test-archon-modern-core.mjs
node tools/test-archon-modern-coordinates.mjs
```

The core check verifies all eleven file hashes and byte equality, native frame geometry, a legal opening and introduction clock, then replays the existing functional/audio/Atari-derived original/raster fixture suites against the copied modern runtime. It adapts only the test loader in memory and leaves original source/tests/fixtures untouched. The coordinate check covers all81 cells at five desktop/mobile/letterboxed sizes, corner/centre roundtrips, invalid rectangles and outside-board/edge rejection. These checks verify unchanged native behavior and coordinate integration; they do not certify new visuals, browser audio permissions, physical mobile controls or complete original Atari raster timing.
