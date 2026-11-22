#!/usr/bin/env python3
"""Offline original W module fixtures. CPU/graphics hooks are development only."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import random
from shark_player_oracle import Bus, MPU, ROOT, SHA256, SOURCE

FIELDS = {'gx': 0xc8, 'gy': 0xc9, 'gyPrevious': 0xca, 'hact': 0xcb, 'hx': 0xb9,
          'hy': 0xba, 'hshp': 0xce, 'gact': 0xd0, 'grenadeTimer': 0xd1,
          'gshp': 0xd2, 'gdx': 0xd3, 'mdis': 0xd4, 'cntr': 0xd6,
          'ammo': 0xe7, 'nrvt': 0x21f, 'mnum': 0x88}
ARRAYS = {'mx': (0xbc, 4), 'my': (0xc0, 4), 'mdx': (0xc4, 4),
          'mipx': (0x8892, 8), 'mipy': (0x889a, 8), 'miac': (0x88a2, 8),
          'micn': (0x88aa, 8), 'ppos': (0x740c, 8), 'mpos': (0x7414, 8), 'exac': (0x92, 2)}
ENTRIES = {'tick': 0x86f0, 'shoot': 0x86f6, 'putMissile': 0x86f9, 'clear': 0x86f3}
DRAW = (0x898d, 0x89a2, 0x8abf, 0x8acc, 0x8799)


def original(base, case):
    bus = Bus(base, [128])
    memory = bus.data
    cpu = MPU(memory=bus)
    for name, address in FIELDS.items():
        memory[address] = case['state'][name]
    for name, (address, count) in ARRAYS.items():
        memory[address:address + count] = bytes(case['arrays'][name])
    memory[0xba00:0xbb00] = bytes(case['map'])
    memory[0x1200:0x1280] = bytes(case['properties'])
    cpu.pc = ENTRIES[case['operation']]
    cpu.a, cpu.x, cpu.y = case['arguments']
    cpu.sp = 0xfd
    memory[0x1fe:0x200] = bytes([0xfe, 0xff])
    sounds, score, draws = [], [], []
    for _ in range(300000):
        if cpu.pc == 65535:
            break
        if cpu.pc in (*DRAW, 0x7000, 0x7409):
            if cpu.pc == 0x7000:
                sounds.append(cpu.a)
            elif cpu.pc == 0x7409:
                score.append(cpu.a)
            elif cpu.pc == 0x8799:
                draws.append(memory[0x88])
            cpu.pc = (cpu.stPopWord() + 1) & 65535
        else:
            cpu.step()
    else:
        raise RuntimeError(f'Weapons did not return at ${cpu.pc:04x}')
    return {'state': {key: memory[address] for key, address in FIELDS.items()},
            'arrays': {key: list(memory[address:address + count]) for key, (address, count) in ARRAYS.items()},
            'map': list(memory[0xba00:0xbb00]), 'sounds': sounds, 'score': score, 'draws': draws}


def generate(base):
    rng = random.Random(0x534841524b)
    cases = []
    for number in range(4200):
        operation = ['tick', 'tick', 'shoot', 'putMissile', 'clear'][number % 5]
        arrays = {key: list(base[address:address + count]) for key, (address, count) in ARRAYS.items()}
        arrays.update(mx=[rng.randrange(128) for _ in range(4)], my=[rng.randrange(20, 190) for _ in range(4)],
                      mdx=[rng.choice([0, 0, 4, 252]) for _ in range(4)],
                      mipx=[rng.randrange(256) for _ in range(8)], mipy=[rng.randrange(256) for _ in range(8)],
                      miac=[rng.randrange(8) for _ in range(8)], micn=[rng.randrange(36) for _ in range(8)],
                      exac=[rng.randrange(256), rng.randrange(256)])
        state = {key: base[address] for key, address in FIELDS.items()}
        state.update(gx=rng.randrange(128), gy=rng.randrange(20, 190), gyPrevious=rng.randrange(256),
                     hact=rng.randrange(14), hx=rng.randrange(121), hy=rng.randrange(18, 160),
                     hshp=rng.choice([0, 16, 32, 48, 64, 80]), gact=rng.randrange(4),
                     grenadeTimer=rng.randrange(16), gshp=rng.randrange(6), gdx=rng.choice([1, 255]),
                     mdis=rng.choice([0, 3, 255]), cntr=rng.randrange(256), ammo=rng.choice([0, 1, 80]),
                     nrvt=rng.randrange(3), mnum=rng.randrange(256))
        board = list(base[0xba00:0xbb00])
        if number % 3:
            board[:128] = [rng.choice([0, 0, 0, 1, 2, 3, 4, 38, 39, 42, 43, 64, 96, 127])
                           for _ in range(128)]
        case = {'operation': operation, 'arguments': [rng.randrange(1, 8), rng.randrange(128), rng.randrange(64)],
                'state': state, 'arrays': arrays, 'map': board, 'properties': list(base[0x1200:0x1280])}
        case['expected'] = original(base, case)
        cases.append(case)
    return cases


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ram', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'tools/fixtures/shark-weapons.json.gz')
    args = parser.parse_args()
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SHA256
    base = args.ram.read_bytes()
    assert len(base) == 65536 and base[0x86f0:0x86f3] == bytes.fromhex('4cb288')
    payload = {'sourceSha256': SHA256, 'fields': FIELDS, 'arrays': ARRAYS, 'cases': generate(base)}
    args.output.write_bytes(gzip.compress(json.dumps(payload, separators=(',', ':')).encode(), mtime=0))
    print('Captured', len(payload['cases']), 'original weapon cases')


if __name__ == '__main__':
    main()
