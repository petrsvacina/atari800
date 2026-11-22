#!/usr/bin/env python3
"""Capture isolated original Mission Shark hero states for native differential tests."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import random
import sys

try:
    from py65.devices.mpu6502 import MPU
except ImportError:
    sys.path.insert(0, '/private/tmp/robbo-deps')
    from py65.devices.mpu6502 import MPU

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'Mission Shark (CZ) (Font 1).xex'
SHA256 = '7769c9f6c422616a6654fb1403b3d0d14746972e93d66d008a13ddd4ae73bcba'
FIELDS = {
    'hx': 0xb9, 'hy': 0xba, 'previousY': 0xbb,
    'gx': 0xc8, 'gy': 0xc9, 'hact': 0xcb, 'hdx': 0xcc,
    'hjmc': 0xcd, 'hshp': 0xce, 'hframe': 0xcf,
    'gact': 0xd0, 'grenadeTimer': 0xd1, 'gshp': 0xd2, 'gdx': 0xd3,
    'mdis': 0xd4, 'grenadeLatch': 0xd5, 'cntr': 0xd6,
    'grns': 0xe8, 'nrvt': 0x21f, 'item': 0x8d, 'itemFlags': 0x8e,
    'oldShape': 0x85c8, 'nervousClock': 0x8631, 'nervousBits': 0x8632,
}


class Bus:
    def __init__(self, base, values):
        self.data = bytearray(base)
        self.values = values
        self.reads = 0

    def __getitem__(self, index):
        if index == 0xd20a:
            value = self.values[self.reads % len(self.values)]
            self.reads += 1
            return value
        return self.data[index]

    def __setitem__(self, index, value):
        self.data[index] = value


def invoke(base, case, routine=0x7f60):
    bus = Bus(base, case['random'])
    memory = bus.data
    cpu = MPU(memory=bus)
    for name, address in FIELDS.items():
        memory[address] = case['state'][name]
    memory[0xba00:0xbb00] = bytes(case['map'])
    memory[0x1200:0x1240] = bytes(case['properties'])
    memory[0x740c:0x7414] = bytes(case['ppos'])
    memory[0xd300] = 0xf0 | case['input']['stick']
    memory[0xd010] = memory[0xd011] = int(not case['input']['fire'])
    cpu.pc = routine
    cpu.sp = 0xfd
    memory[0x1fe:0x200] = bytes([0xfe, 0xff])
    sounds, damages, shoots = [], [], 0
    for _ in range(200000):
        if cpu.pc == 0xffff:
            break
        if cpu.pc in (0x851f, 0x8534, 0x7000, 0x7403, 0x86f6):
            if cpu.pc == 0x7000:
                sounds.append(cpu.a)
            elif cpu.pc == 0x7403:
                damages.append(cpu.a)
            elif cpu.pc == 0x86f6:
                shoots += 1
            cpu.pc = (cpu.stPopWord() + 1) & 65535
        else:
            cpu.step()
    else:
        raise RuntimeError(f'Hero did not return at ${cpu.pc:04X}')
    return {
        'state': {name: memory[address] for name, address in FIELDS.items()},
        'map': list(memory[0xba00:0xbb00]), 'ppos': list(memory[0x740c:0x7414]),
        'sounds': sounds, 'damages': damages, 'shoots': shoots, 'randomReads': bus.reads,
    }


def generate(base):
    rng = random.Random(0x4d495353494f4e)
    properties = list(base[0x1200:0x1240])
    ids = {}
    for index, category in enumerate(properties):
        ids.setdefault(category & 15, []).append(index)
    cases = []
    for number in range(5200):
        board = list(base[0xba00:0xbb00])
        if number % 3:
            board[:128] = [rng.choice(ids[rng.choice([0, 0, 0, 1, 2, 3, 4])])
                           for _ in range(128)]
        state = {name: 0 for name in FIELDS}
        state.update(hx=rng.randrange(121), hy=rng.randrange(18, 160),
                     previousY=rng.randrange(256), hact=rng.choice([0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
                     hdx=rng.choice([0, 1, 255]), hjmc=rng.choice(list(range(32)) + [128, 255]),
                     hshp=rng.choice([0, 16, 32, 48, 64, 80]), hframe=rng.randrange(8),
                     gact=rng.choice([0, 0, 1, 2, 3]), grenadeTimer=rng.randrange(12),
                     gx=rng.randrange(128), gy=rng.randrange(128), gdx=rng.choice([1, 255]),
                     mdis=rng.choice([0, 0, 3, 255]), grenadeLatch=rng.choice([0, 0, 255]),
                     cntr=rng.randrange(256), grns=rng.choice([0, 1, 9]), nrvt=rng.choice([0, 1, 2]),
                     oldShape=rng.choice([0, 16]), nervousClock=rng.randrange(4), nervousBits=rng.randrange(256),
                     item=rng.choice([0, 32, 252]), itemFlags=rng.choice([0, 1, 128, 129]))
        case = dict(state=state, map=board, properties=properties,
                    ppos=[rng.randrange(256) for _ in range(8)],
                    input={'stick': rng.choice([15, 14, 13, 11, 7, 10, 6, 9, 5, 0]),
                           'fire': bool(rng.randrange(2))},
                    random=[rng.randrange(256) for _ in range(16)])
        case['expected'] = invoke(base, case)
        cases.append(case)
    return cases


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ram', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'tools/fixtures/shark-player.json.gz')
    args = parser.parse_args()
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SHA256
    base = args.ram.read_bytes()
    assert len(base) == 65536 and base[0x7f60:0x7f63] == bytes.fromhex('4c6c7f')
    cases = generate(base)
    payload = {'sourceSha256': SHA256, 'fields': FIELDS, 'cases': cases,
               'isolated': ['hero bitmap drawing', 'SOUND', 'DECENER', 'SHOOT']}
    args.output.write_bytes(gzip.compress(json.dumps(payload, separators=(',', ':')).encode(), mtime=0))
    print(f'Captured {len(cases)} original Mission Shark hero cases')


if __name__ == '__main__':
    main()
