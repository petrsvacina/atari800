#!/usr/bin/env python3
"""Normalize the generated portrait cells; preserve all original raster assets.

Uses FFmpeg only for deterministic crop/nearest-neighbour normalization. No
artwork is synthesized by this script. Run from any working directory.
"""
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "archon-modern/assets/scenery"
ORIGINALS = Path("/Users/gmork/.codex/generated_images/01a2099c-9832-7460-a2aa-206226249b23")
SOURCES = {
    "background.png": ORIGINALS / "exec-b3a0ef05-6a5d-419e-988a-a20143bc9678.png",
    "portraits.png": ORIGINALS / "exec-cb0d4123-458f-46e8-ba61-9ad093fd1247.png",
    "arena-floor.png": ORIGINALS / "exec-d5ca4e31-89b4-4338-8d7d-a1ff39316ce5.png",
}
NAMES = ["unicorn", "wizard", "archer", "golem", "valkyrie", "djinni",
         "phoenix", "knight", "basilisk", "sorceress", "manticore", "troll",
         "shapeshifter", "dragon", "banshee", "goblin", "air", "fire",
         "earth", "water"]


def metadata(path):
    content = path.read_bytes()
    assert content[:8] == b"\x89PNG\r\n\x1a\n"
    width, height = struct.unpack(">II", content[16:24])
    return {"file": path.name, "width": width, "height": height,
            "sha256": hashlib.sha256(content).hexdigest()}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for filename, source in SOURCES.items():
        shutil.copyfile(source, OUT / filename)
    atlas = metadata(OUT / "portraits.png")
    atlas.update(columns=5, rows=4)
    portraits = []
    for unit_id, name in enumerate(NAMES):
        col, row = unit_id % 5, unit_id // 5
        left = round(col * atlas["width"] / 5)
        top = round(row * atlas["height"] / 4)
        right = round((col + 1) * atlas["width"] / 5)
        bottom = round((row + 1) * atlas["height"] / 4)
        # Remove two edge pixels to avoid any adjacent-cell colour, then take
        # an exact square. This avoids stretching the generated subjects.
        side = min(right - left, bottom - top) - 4
        x = left + ((right - left - side) // 2)
        y = top + ((bottom - top - side) // 2)
        target = OUT / f"portrait-{unit_id:02d}.png"
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-i", str(OUT / "portraits.png"),
            "-vf", f"crop={side}:{side}:{x}:{y},scale=192:192:flags=neighbor",
            "-frames:v", "1", "-update", "1", str(target),
        ], check=True)
        item = {"id": unit_id, "name": name, **metadata(target),
                "atlasRect": {"x": x, "y": y, "width": side, "height": side}}
        assert item["width"] == item["height"] == 192
        portraits.append(item)
    manifest = {
        "version": 1,
        "generator": "built-in imagegen",
        "style": "modern-pixel-art",
        "background": metadata(OUT / "background.png"),
        "arenaFloor": metadata(OUT / "arena-floor.png"),
        "portraitAtlas": atlas,
        "portraits": portraits,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    provenance = {
        "generator": "built-in imagegen",
        "reference": "research/archon-modern/previews/02-modern-pixel-art.png",
        "prompts": "research/archon-modern/scenery-prompts.md",
        "originalFiles": {k: str(v) for k, v in SOURCES.items()},
        "retainedOriginals": [str((OUT / k).relative_to(ROOT)) for k in SOURCES],
        "normalization": "Square cell crop with two pixel inset; FFmpeg nearest-neighbour to192×192. Original atlas retained.",
        "manifest": "archon-modern/assets/scenery/manifest.json",
        "visualReview": {
            "background": "Inspected: side-anchored Light and Dark figures/castles, restrained empty central stone atmosphere, no text/board/UI.",
            "portraits": "Inspected original20-cell sheet and normalized192px contact sheet: all original subjects in exact5×4 row-major order; isolated cells, no text/borders/gutters.",
            "arenaFloor": "Inspected: overhead neutral stone across full image, no figures, obstacles or UI. Suitable for runtime tint and original obstacle masks.",
        },
        "contactSheet": "research/archon-modern/scenery-portraits-contact.png",
        "limitations": ["New decorative artwork is an interpretation of the selected concept, not original Atari graphics.", "Arena floor is seamless-looking; its opposite edges are not mathematically matched."]
    }
    (ROOT / "research/archon-modern/scenery-assets.json").write_text(json.dumps(provenance, indent=2) + "\n")
    print(json.dumps({"background": manifest["background"], "arenaFloor": manifest["arenaFloor"], "atlas": atlas,
                      "portraits": len(portraits), "cellSize": 192}, indent=2))


if __name__ == "__main__":
    main()
