#!/usr/bin/env python3
"""Offline checks against the supplied XEX. Requires py65 and unpacked RAM.

Only a development oracle: neither this tool nor a CPU is part of the web game.
Use extract_assets.unpack() to obtain the RAM without changing exported assets.
"""
import argparse
import hashlib
import json
from pathlib import Path

from py65.devices.mpu6502 import MPU

ROOT = Path(__file__).resolve().parents[1]
SOURCE_HASH = "f9844de98945ba3f047292c5640031394d68cb5af4f4766f196566250dd8569f"


def execute(cpu, address, stop=0x600):
    cpu.sp = 0xFD
    cpu.stPushWord(stop - 1)
    cpu.pc = address
    trace = set()
    for _ in range(50000):
        if cpu.pc == stop:
            return trace
        trace.add(cpu.pc)
        cpu.step()
    raise RuntimeError(f"Original routine ${address:04X} failed to return")


def machine(ram, players=2):
    cpu = MPU(memory=list(ram) + [0] * (65536 - len(ram)))
    cpu.y = 0
    execute(cpu, 0xA523 if players == 3 else 0xA399, 0xA560 if players == 3 else 0xA3C4)
    for player in range(3):
        cpu.x = player
        execute(cpu, 0xAA21)
        cpu.memory[0x2E31 + player] = 0
        cpu.memory[0x2E70 + player] = 1
        cpu.memory[0x278 + player] = 15
        cpu.memory[0x284 + player] = 1
    cpu.memory[0x2A00:0x2AF0] = [0] * 240
    cpu.memory[0x91] = int(players == 3)
    cpu.memory[0x2FC] = 255
    cpu.memory[0xD01F] = 7
    return cpu


def audit(ram):
    source_hash = hashlib.sha256((ROOT / "Dynakillers.xex").read_bytes()).hexdigest()
    if source_hash != SOURCE_HASH or len(ram) != 49152:
        raise ValueError("Unexpected XEX or unpacked memory; do not reuse old addresses")
    spawns = {}
    for players in (2, 3):
        cpu = machine(ram, players)
        spawns[str(players)] = [[cpu.memory[0x2E4C + i], cpu.memory[0x2E4F + i]] for i in range(players)]
    assert spawns == {"2": [[0, 0], [19, 11]], "3": [[0, 0], [19, 0], [19, 11]]}
    inputs = {}
    for mode, players, keyboard in (("two_joysticks", 2, 0), ("third_keyboard", 3, 0), ("third_console_keys", 3, 1)):
        cpu = machine(ram, players)
        cpu.memory[0x2E09] = keyboard
        for i in range(players):
            cpu.memory[0x2E70 + i] = 0
        trace = execute(cpu, 0xA6D4)
        inputs[mode] = {f"${addr:04X}": addr in trace for addr in (0xA6EC, 0xA771, 0xA7F8)}
    assert inputs == {
        "two_joysticks": {"$A6EC": True, "$A771": False, "$A7F8": False},
        "third_keyboard": {"$A6EC": True, "$A771": True, "$A7F8": False},
        "third_console_keys": {"$A6EC": True, "$A771": False, "$A7F8": True},
    }
    movement = {}
    for name, joystick, tile_addr, fine_addr, scale in (("right", 7, 0x2E4C, 0x2E52, 2), ("down", 13, 0x2E4F, 0x2E55, 1)):
        cpu = machine(ram)
        cpu.memory[0x278] = joystick
        positions = []
        for _ in range(8):
            execute(cpu, 0xA6D4)
            positions.append(cpu.memory[tile_addr] * 16 + cpu.memory[fine_addr] * scale)
        assert positions == [0, 2, 2, 4, 4, 6, 6, 8]
        movement[name] = positions
    return {"source": "Dynakillers.xex", "sha256": source_hash, "spawn_tiles": spawns,
            "original_input_dispatch": inputs, "original_movement_pixels_after_each_pal_tick": movement,
            "scope": "Selected original routines only; not proof of whole-game equivalence."}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--memory", type=Path, required=True)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    report = json.dumps(audit(args.memory.read_bytes()), ensure_ascii=False, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(report)
    print(report, end="")
