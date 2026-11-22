#!/usr/bin/env python3
"""Offline differential references for Mission Shark's original HUD routines."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import random

from shark_audio import ROOT, SHA, SOURCE, processor, invoke

RANGES = {'energy': (0xe4, 3), 'time': (0xea, 2), 'highScore': (0xec, 3), 'score': (0xef, 3),
          'players': (0xbb00, 1280), 'info': (0xba80, 96), 'infoFont': (0x4800, 2048), 'colors': (0x2c0, 9)}
FIELDS = {'ammo': 0xe7, 'grns': 0xe8, 'dyns': 0xe9, 'demo': 0xf2, 'clock': 0x14,
          'cave': 0x89, 'oldMapRow': 0x7e77}
ENTRIES = {'tick': 0x7902, 'damage': 0x7b05, 'addScore': 0x7b32, 'pickup': 0x7b56}


def reference(base, state, operations):
    memory = bytearray(base)
    for name, address in FIELDS.items(): memory[address] = state[name]
    for name, (address, length) in RANGES.items():
        if name in state: memory[address:address + length] = bytes(state[name])
    memory[0x6803] = int(state['cheat'])
    cpu = processor(memory)
    sounds = []
    for kind, value in operations:
        cpu.pc = ENTRIES[kind]
        cpu.a = value
        cpu.p = 0x30 | (value & 128)
        cpu.sp = 253
        cpu.stPushWord(0x05fe)
        for _ in range(50000):
            if cpu.pc == 0x05ff: break
            if cpu.pc == 0x7000:
                sounds.append(cpu.a)
                cpu.pc = (cpu.stPopWord() + 1) & 65535
            else: cpu.step()
        else: raise RuntimeError(f'HUD {kind} stopped at ${cpu.pc:04x}')
    result = {name: memory[address] for name, address in FIELDS.items()}
    result['cheat'] = bool(memory[0x6803])
    for name, (address, length) in RANGES.items():
        data = bytes(memory[address:address + length])
        result[name] = hashlib.sha256(data).hexdigest() if name in ('players', 'infoFont') else list(data)
    return {'state': result, 'sounds': sounds}


def capture(memory_file):
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SHA
    base = memory_file.read_bytes()
    assert len(base) == 65536 and base[0x7902:0x7905] == bytes.fromhex('a5eac9')
    rng = random.Random(0x534841524b485544)
    common = {name: list(base[address:address + length]) for name, (address, length) in RANGES.items()}
    cases = []
    for number in range(1400):
        state = {name: base[address] for name, address in FIELDS.items()}
        state.update(cheat=bool(number % 11 == 0), energy=[rng.randrange(120), rng.choice([0, 1, 0x38, 0x4f, 0xcf, 0xfe, 0xff]), rng.randrange(4)],
                     time=[rng.choice([0, 1, 99, 100, 101, 255]), rng.choice([0, 1, 49, 50, 255])],
                     highScore=[rng.choice([0, 0x12, 0x99]) for _ in range(3)],
                     score=[rng.choice([0, 0x45, 0x99]) for _ in range(3)],
                     ammo=rng.randrange(256), grns=rng.randrange(256), dyns=rng.randrange(6), demo=rng.choice([0, 0, 128]),
                     clock=rng.randrange(256), cave=rng.randrange(256), oldMapRow=rng.choice([0, *range(0xc0, 0xe0, 2)]),
                     colors=[rng.randrange(256) for _ in range(9)])
        kind = ['tick', 'damage', 'pickup', 'addScore'][number % 4]
        value = {'tick': 0, 'damage': rng.choice([0, 1, 2, 16, 47, 48, 49, 127, 255]),
                 'pickup': rng.choice([0x38, 0x39, 0x3a, 0x3b, 0x78, 0x79, 0xfa]),
                 'addScore': rng.randrange(256)}[kind]
        operations = [[kind, value]]
        if number % 5 == 0: operations.extend([['tick', 0]] * 4)
        case = {'state': state, 'operations': operations}
        case['expected'] = reference(base, state, operations)
        cases.append(case)
    data = {'sourceSha256': SHA, 'common': common, 'cases': cases}
    output = ROOT / 'tools/fixtures/shark-hud.json.gz'
    output.write_bytes(gzip.compress(json.dumps(data, separators=(',', ':')).encode(), mtime=0))
    print('Captured', len(cases), 'original HUD/inventory/score cases')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--memory', type=Path, default=Path('/private/tmp/mission-shark-research/native-game-entry.bin'))
    capture(parser.parse_args().memory)
