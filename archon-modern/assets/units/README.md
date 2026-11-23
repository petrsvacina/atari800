# Modern Archon unit art

Twenty transparent PNG animation strips, one for each original type ID 0–19.
Each strip is 2048 × 128 pixels: sixteen 128 × 128 frames, centre/baseline anchor
`[64, 120]`. Left-facing presentation is obtained by horizontal mirroring.
The game core remains the authority for animation timing, collision boxes,
movement and weapon direction.

The art was generated with the built-in ImageGen tool against the approved
modern pixel-art concept, in five four-character atlases. Generated originals
remain intact at the default generator location; exact source copies, prompts,
SHA-256 hashes, extraction evidence and review contact sheets are retained in
`research/archon-modern/unit-assets*`.

`manifest.json` describes all strips. `manifest.js` offers the same data as
`globalThis.ARCHON_MODERN_UNIT_ART` for a frontend without JSON fetch.
Each type's `bounds: [left, top, width, height]` is the union of all sixteen
alpha bounding boxes in local 128 × 128 cell coordinates. Cropping to these
bounds keeps animation scale stable; subtract `[left, top]` from the anchor.

## Visual limits

- These are new modern illustrations, not reconstructed Atari silhouettes.
- Walking frames, down/right/up presentation and cardinal attack poses were
  visually reviewed. Generated poses are not proof of exact original direction
  or animation semantics.
- Frames 11 and 13 were requested as recovery poses before the native diagonal
  attack contract was clarified. They are usable animation cells, but exact
  up-diagonal/down-diagonal attack drawings remain an art limitation.
- The dark humanoid source atlas inserted a fourth front-facing walk frame.
  Extraction reorders its rear walk and attack frames and uses the right attack
  for the recovery cell; this is recorded in `sourceFrameMap`.
- Shapeshifter has its own ethereal visual identity for menus and the board.
  Its original opponent-copying combat behaviour belongs to the game core.

## Extraction and checks

Run with the installed Pillow-enabled Python interpreter:

```sh
/opt/homebrew/bin/python3.11 tools/archon_modern_unit_assets.py \
  --source light-humanoids=research/archon-modern/unit-assets-source/light-humanoids.png \
  --source light-creatures=research/archon-modern/unit-assets-source/light-creatures.png \
  --source dark-humanoids=research/archon-modern/unit-assets-source/dark-humanoids.png \
  --source dark-creatures=research/archon-modern/unit-assets-source/dark-creatures.png \
  --source elementals=research/archon-modern/unit-assets-source/elementals.png
```

Whole connected alpha components are extracted before scaling. This preserves
weapons, tails and wings crossing mathematical cell divisions. Each source
cell contains exactly one major sprite body. Nearly invisible coloured noise
(alpha ≤ 12) is cleared. There are no opaque backgrounds, blank frames, source
edge clipping, or sprite overflow outside the final cells. Seventeen source
sprites cross nominal grid divisions and were recovered without clipping.
Every final frame has nonempty alpha and the common lower anchor at y=120.
