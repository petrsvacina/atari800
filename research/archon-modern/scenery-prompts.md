# Archon modern — scenery image prompts

Mode: built-in imagegen. Reference: `research/archon-modern/previews/02-modern-pixel-art.png` (style reference only).

## background

```text
Use case: stylized-concept
Asset type: production decorative full-screen backdrop for a browser fantasy strategy game.
Input image: style reference only, not an edit target and not a UI to preserve. Create a standalone new scene asset.
Sophisticated high-detail pixel art matching the reference game's modern pixel-art direction. Coherent crisp pixel clusters, controlled small colour ramps, sharp nearest-neighbour-style edges. Light uses ivory, silver and warm sun-gold; Dark uses obsidian and cooler violet shadows. Avoid smooth painted concept-art brushwork, vector icons, 3D CGI, blur and typography.
Create a wide 16:9 pixel-art background. A majestic white-haired Light wizard and an ivory castle with warm sunlight occupy only the outer left 15 percent. A hooded Dark sorceress and distant obsidian/violet fortress occupy only the outer right 15 percent. Keep their silhouettes near the edges so a game board and side panels can cover the centre. The middle 70 percent is restrained, dark stone and subtle empty atmospheric space, almost neutral, with very low detail and contrast. Make the whole composition feel like the same world as the reference, especially its left/right faction illustrations.
The decorative figures may be partly cropped at the bottom and outside edge; keep heads and distinctive faces intact. The centre must not contain figures, eye-catching focal points or a horizon dividing the intended UI. No game board, no UI panels, no frames, no icons, no HUD, no text, no lettering, no logo, no watermark. This is an opaque background asset.
```

## portraits

```text
Use case: stylized-concept
Asset type: production portrait atlas for twenty Archon unit types.
Input image: style reference only. Create a new atlas, not a screenshot or a game interface.
Sophisticated high-detail pixel art matching the reference game's modern pixel-art direction. Coherent crisp pixel clusters, controlled small colour ramps, sharp nearest-neighbour-style edges. Light uses ivory, silver and warm sun-gold; Dark uses obsidian and cooler violet shadows. Avoid smooth painted concept-art brushwork, vector icons, 3D CGI, blur and typography.
Create a perfectly regular contact sheet of EXACTLY FIVE columns and FOUR rows, 20 portraits total, all in equally sized square cells. Prefer a 1280 by 1024 image, each cell 256 by 256. No spacing, no margins, no gutters, no drawn grid lines, no borders and no labels. Every cell is an independent face/bust portrait, centred and contained inside its own square with some breathing room. No face, horn, weapon or wing may cross a cell boundary. Each cell has a simple dark atmospheric background, never transparent.
The twenty cells MUST appear in this exact row-major order:
ROW 1, left to right:
0 WHITE UNICORN: graceful white horse head, one long ivory-gold horn, no rider.
1 LIGHT WIZARD: elderly white-bearded male mage with a light hood and warm sun-gold staff accents.
2 LIGHT ARCHER: fair-haired human archer with an elegant pale hood, a visible bow edge.
3 LIGHT GOLEM: massive constructed stone guardian with carved geometric blocks and amber rune eyes.
4 LIGHT VALKYRIE: female silver-armoured winged warrior with a spear and golden hair.
ROW 2:
5 LIGHT DJINNI: regal airborne spirit with a turban, warm gold jewellery and a pale swirling lower form.
6 LIGHT PHOENIX: brilliant golden-orange firebird head and upper wings, distinctly a bird.
7 LIGHT KNIGHT: handsome young blond male human fighter, silver armour with sun emblem and white-blue cloak, unhelmeted face like the reference.
8 DARK BASILISK: low reptilian monstrous lizard head with sharp crests and yellow eyes, not a dragon and not a human.
9 DARK SORCERESS: pale female mage with a purple hood or dark crown and a violet magical glow.
ROW 3:
10 DARK MANTICORE: monstrous leonine head with a sinister mane, bat-wing edges and hints of scorpion spikes.
11 DARK TROLL: broad grey-purple brutish hornless face, heavy brow and lower tusks.
12 DARK SHAPESHIFTER: eerie shadowy humanoid mimic with a shifting reflective silver face, clearly distinct from the banshee.
13 DARK DRAGON: long-snouted purple-black dragon with horns, scales and wings.
14 DARK BANSHEE: ghostly pale female spirit with flowing white hair, open wailing mouth and violet aura.
ROW 4:
15 DARK GOBLIN: small green sharp-eared goblin with yellow eyes and ragged purple hood, matching the reference goblin.
16 AIR ELEMENTAL: clearly nonhuman living white-blue wind and clouds with a subtly readable spirit face.
17 FIRE ELEMENTAL: clearly nonhuman living orange-red flame being with bright molten eyes.
18 EARTH ELEMENTAL: rugged living mountain made of rough rocks and moss, not the block-built golem.
19 WATER ELEMENTAL: translucent blue water spirit with foamy waves and watery eyes.
All twenty portraits must share the same scale, view, pixel density, illumination and level of finish. Make each unit immediately distinguishable at 128px. Only the 20 ordered portrait cells; no extra figures, no duplicate row, no text or watermark.
```

## arena-floor

```text
Use case: stylized-concept
Asset type: production top-down arena ground texture for a modern pixel-art remake of Archon.
Input image: style reference only. Generate a new ground-only texture.
Sophisticated high-detail pixel art matching the reference game's modern pixel-art direction. Coherent crisp pixel clusters, controlled small colour ramps, sharp nearest-neighbour-style edges. Light uses ivory, silver and warm sun-gold; Dark uses obsidian and cooler violet shadows. Avoid smooth painted concept-art brushwork, vector icons, 3D CGI, blur and typography.
Create a wide 4:3 overhead pixel-art stone arena floor, with a flat readable movement plane. Cover the entire image with worn irregular flagstones, compact natural grit, tiny restrained cracks and occasional muted moss between stones. Use neutral desaturated brown-grey stone with moderate low contrast so the game can tint the image to a light or dark board square. Small carefully crafted pixel clusters; coherent texture density, no smooth brushwork.
Strict overhead orthographic camera, no perspective convergence, no visible walls and no horizon. Soft even ambient illumination, no cast shadows, no bright hotspot or vignette. Keep the middle and all four edges equally suitable for gameplay. No scenery obstacles, no big rocks, no pillars, no plants sticking up, no characters, no weapons, no items, no banners, no flames, no magic symbols, no text, no board grid, no frames and no UI. Gameplay objects and exact collision masks will be added by code. Opaque background.
```
