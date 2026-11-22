#!/usr/bin/env python3
"""Export Mission Shark graphic/map data from an original offline RAM capture."""
import argparse
import base64
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'Mission Shark (CZ) (Font 1).xex'
SHA = '7769c9f6c422616a6654fb1403b3d0d14746972e93d66d008a13ddd4ae73bcba'
BASE = Path('/private/tmp/mission-shark-research')


def encode(data):
    return base64.b64encode(bytes(data)).decode('ascii')


def rooms(memory):
    records = [None] * 256
    address = 0x1240
    while memory[address + 1]:
        room, length = memory[address:address + 2]
        packed = memory[address + 2:address + length]
        cells = []
        cursor = 0
        while len(cells) < 128:
            code = packed[cursor]
            cursor += 1
            count = 1
            if code & 1:
                count = packed[cursor]
                cursor += 1
            cells.extend([((code & 127) >> 1) | (code & 128)] * count)
        assert len(cells) == 128 and cursor == len(packed)
        assert records[room] is None
        records[room] = encode(cells)
        address += length
    assert sum(room is not None for room in records) == 144
    return records, address


def call(memory, address, accumulator=0, x=0, y=0):
    try:
        from py65.devices.mpu6502 import MPU
    except ImportError:
        sys.path.insert(0, '/private/tmp/robbo-deps')
        from py65.devices.mpu6502 import MPU
    cpu = MPU(memory=memory)
    cpu.pc = address
    cpu.a = accumulator
    cpu.x = x
    cpu.y = y
    cpu.sp = 0xfd
    memory[0x1fe:0x200] = [0xfe, 0xff]
    for _ in range(1000000):
        if cpu.pc == 0xffff:
            return
        cpu.step()
    raise RuntimeError(f'Original routine ${address:04X} failed to return at ${cpu.pc:04X}')


def title_data(entry, initialized):
    # This Czech build changes the archive's j.pelc password to pomoc + RETURN.
    assert initialized[0x6b82] == 0xdd and initialized[0x6b90] == 0x8d
    password_address=int.from_bytes(initialized[0x6b83:0x6b85],'little')
    patch_address=int.from_bytes(initialized[0x6b91:0x6b93],'little')
    cheat=list(initialized);cheat[patch_address]=0x26;call(cheat,0x6a00,0,0,1)
    patch=[[i,cheat[0xae00+i]]for i in range(352)if cheat[0xae00+i]!=initialized[0xae00+i]]
    messages = []
    for number in range(10):
        memory = list(initialized)
        call(memory, 0x69e5)
        call(memory, 0x6a29, number)
        messages.append({
            'screen': encode(memory[0xae00:0xaf60]),
            'targetColors': list(memory[0xaf70:0xaf78]),
            'fixedColors': list(memory[0xaf68:0xaf70]),
        })
    return {'screen': encode(initialized[0xae00:0xaf60]),
            'cheat': {'password': ''.join('\n'if v==155 else chr(v)for v in initialized[password_address:password_address+6]),'patch':patch},
            'font': encode(entry[0x5800:0x6000]),
            'colors': list(entry[0x6821:0x6826]),
            'rowColors': list(initialized[0xaf60:0xaf70]),
            'messages': messages}


def extract(memory_path, title_path, palette_path):
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SHA
    memory = memory_path.read_bytes()
    title = title_path.read_bytes()
    palette = palette_path.read_bytes()
    assert len(memory) == len(title) == 65536 and len(palette) == 768
    maps, end = rooms(memory)
    hero_shape_address = memory.find(bytes.fromhex('2c2a2e2a302a322a'))
    assert hero_shape_address == 0x85c9
    item_specs = []
    for index in range(19):
        record = memory[0x9dab + index * 10:0x9dab + (index + 1) * 10]
        kind = 'lift' if index < 2 else 'barrier' if index < 10 else 'switch' if index < 18 else 'empty'
        item_specs.append({'id': record[0], 'shapes': list(record[1:4]),
                           'properties': list(record[4:6]), 'kind': kind})
    data = {
        'sourceSha256': SHA,
        'palette': encode(palette),
        'rooms': maps,
        'font': encode(memory[0x5000:0x5800]),
        'infoFont': encode(memory[0x4800:0x5000]),
        'enemyFont': encode(memory[0x4000:0x4800]),
        'heroGraphics': encode(memory[0x6000:0x6800]),
        'heroShapes': list(memory[hero_shape_address:hero_shape_address + 96]),
        'stat': list(memory[0x1200:0x1300]),
        'enemySource': list(memory[0x6f00:0x7000]),
        'itemSource': list(memory[0x9f00:0xa000]),
        'enemyShapeTable': list(memory[0x94fc:0x9544]),
        'enemyKinds': list(memory[0x94b3:0x94db]),
        'itemSpecs': item_specs,
        'colors': list(memory[0x6807:0x6821]),
        'helicopterRoom': memory[0x6804],
        'centerRooms': list(memory[0x6805:0x6807]),
        'initialBuffers': {
            'enemyBuffer': list(memory[0xad00:0xae00]),
            'oldEnemies': list(memory[0x9554:0x9595]),
            'nextSoldier': list(memory[0x9544:0x954c]),
            'mipx': list(memory[0x8892:0x889a]),
            'mipy': list(memory[0x889a:0x88a2]),
            'micn': list(memory[0x88aa:0x88b2]),
        },
        'title': title_data(memory, title),
    }
    target = ROOT / 'mission-shark/assets/data.js'
    target.write_text('// Original Mission Shark graphic, map and text data.\n'
                      'globalThis.SHARK_ASSETS=' + json.dumps(data, separators=(',', ':')) + ';\n')
    report = {
        'source': SOURCE.name, 'sourceSha256': SHA,
        'memorySha256': hashlib.sha256(memory).hexdigest(),
        'titleStateSha256': hashlib.sha256(title).hexdigest(),
        'paletteSha256': hashlib.sha256(palette).hexdigest(),
        'assetSha256': hashlib.sha256(target.read_bytes()).hexdigest(),
        'rooms': sum(room is not None for room in maps),
        'roomShape': [16, 8], 'roomRecords': ['$1240', f'${end:04X}'],
        'graphics': {'font': ['$5000', '$57FF'], 'infoFont': ['$4800', '$4FFF'],
                     'enemyFont': ['$4000', '$47FF'], 'heroGraphics': ['$6000', '$67FF']},
        'raster': {'canvas': [320, 240], 'field': [32, 24, 256, 128],
                   'hudRows': [161, 182, 202], 'titleFieldTop': 24, 'titleTextTop': 166},
    }
    (ROOT / 'research/mission-shark/assets.json').write_text(json.dumps(report, indent=2) + '\n')
    print(f'Exported {report["rooms"]} original rooms, original fonts/sprites and ten title message states.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--memory', type=Path, default=BASE / 'native-title-entry.bin')
    parser.add_argument('--title', type=Path, default=BASE / 'native-title-visible.bin')
    parser.add_argument('--palette', type=Path, default=BASE / 'palette.act')
    args = parser.parse_args()
    extract(args.memory, args.title, args.palette)
