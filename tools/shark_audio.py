#!/usr/bin/env python3
"""Offline references for the supplied Mission Shark sound driver and song.

Atari CPU execution stays in this development tool. Browser assets contain
only the effect envelopes and a recording of the original composition.
"""
import argparse
import array
import base64
import gzip
import hashlib
import json
import math
from pathlib import Path
import random
import subprocess
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'Mission Shark (CZ) (Font 1).xex'
SHA = '7769c9f6c422616a6654fb1403b3d0d14746972e93d66d008a13ddd4ae73bcba'
FPS = 1773447 / (312 * 114)


def processor(memory):
    try:
        from py65.devices.mpu6502 import MPU
    except ImportError:
        sys.path.insert(0, '/private/tmp/robbo-deps')
        from py65.devices.mpu6502 import MPU
    return MPU(memory=memory)


def validate(path):
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SHA
    memory = bytearray(path.read_bytes())
    assert len(memory) == 65536
    assert memory[0x7000:0x7004] == bytes.fromhex('1041a900')
    assert memory[0xa000:0xa006] == bytes.fromhex('4c46a04c13a2')
    return memory


def invoke(cpu, pc, a=0, x=0, y=0, irq=False):
    cpu.pc = pc
    cpu.a, cpu.x, cpu.y = a, x, y
    cpu.p = (cpu.p & 127) | (a & 128)
    cpu.sp = 253
    cpu.stPushWord(0x05fe)
    for _ in range(50000):
        if cpu.pc == (0xe462 if irq else 0x05ff):
            return
        cpu.step()
    raise RuntimeError(f'Original routine did not return at ${cpu.pc:04x}')


def music_period(memory):
    memory = bytearray(memory)
    cpu = processor(memory)
    invoke(cpu, 0xa000, 0x70, 0, 0x0a)
    invoke(cpu, 0xa000)
    seen = {}
    for frame in range(100000):
        state = (bytes(memory[0xa000:0xab00]) + bytes(memory[0x0a00:0x10a9])
                 + bytes(memory[0xfc:0x100]) + bytes(memory[0xd200:0xd209]))
        digest = hashlib.sha256(state).hexdigest()
        if digest in seen:
            return {'first': seen[digest], 'repeat': frame,
                    'period': frame - seen[digest], 'stateSha256': digest}
        seen[digest] = frame
        invoke(cpu, 0xa003)
    raise RuntimeError('Original composition did not repeat within 100000 VBIs')


class Bus:
    def __init__(self, memory):
        self.memory = bytearray(memory)
        self.writes = []

    def __getitem__(self, key):
        return self.memory[key]

    def __setitem__(self, key, value):
        self.memory[key] = value
        if 0xd200 <= key <= 0xd208:
            self.writes.append([key - 0xd200, value])


def effect_references(memory):
    cases = []
    rng = random.Random(0x534841524b)
    schedules = [[([effect] if frame == 0 else []) for frame in range(100)]
                 for effect in range(16)]
    schedules += [
        [[0x13], [], [0x13], [], [3], [], [], [7]],
        [[0x11, 0x12, 0x13, 0x14], [0x15], [6], [0x16], [1], [0x80]],
        [[1, 2, 3, 4], [5], [], [5], [0x17], [], [0x17], [7]],
        [[0x80], [1, 2, 3], [], [0x11], [], [1], [0x80]],
    ]
    for _ in range(48):
        schedules.append([[rng.choice(list(range(32)) + [128]) for _ in range(rng.randrange(4))]
                          if rng.randrange(3) == 0 else [] for _ in range(160)])
    for number, schedule in enumerate(schedules):
        bus = Bus(memory)
        bus.memory[0x70dc] = 1
        bus.memory[0x70dd] = 4
        bus.memory[0xd01f] = 7
        cpu = processor(bus)
        invoke(cpu, 0x7000, 128)
        records = []
        for commands in schedule:
            bus.writes = []
            for command in commands:
                invoke(cpu, 0x7000, command)
            invoke(cpu, 0x70de, irq=True)
            m = bus.memory
            records.append({'commands': commands, 'registers': list(m[0xd200:0xd209]),
                            'pointers': list(m[0x71bb:0x71bf]), 'remaining': list(m[0x71bf:0x71c3]),
                            'periods': list(m[0x71c3:0x71c7]), 'writes': bus.writes.copy(),
                            'envelopes': list(m[0x71d7:0x73d7])})
        cases.append({'name': f'original-{number}', 'records': records})
    output = ROOT / 'tools/fixtures/shark-sound.json.gz'
    output.write_bytes(gzip.compress(json.dumps({'sourceSha256': SHA, 'cases': cases}, separators=(',', ':')).encode(), mtime=0))
    return {'scenarios': len(cases), 'vbis': sum(len(c['records']) for c in cases),
            'pokeyWrites': sum(len(r['writes']) for c in cases for r in c['records'])}


def signal(path):
    count, squares, peak = 0, 0, 0
    with wave.open(str(path), 'rb') as source:
        assert source.getsampwidth() == 2 and source.getnchannels() == 1
        duration = source.getnframes() / source.getframerate()
        while block := source.readframes(65536):
            values = array.array('h', block)
            count += len(values)
            squares += sum(value * value for value in values)
            peak = max(peak, max(map(abs, values), default=0))
    rms = math.sqrt(squares / max(1, count))
    assert peak > 1024 and rms > 128, ('Silent original recording', peak, rms)
    return {'duration': duration, 'samples': count, 'peak': peak, 'rms': rms,
            'rmsDbfs': 20 * math.log10(rms / 32768)}


def capture_music(emulator, output, period):
    from neverstory_capture import Capture
    output.mkdir(parents=True, exist_ok=True)
    monitor = Capture(emulator, SOURCE, audio=True)
    try:
        # Fresh audio-enabled boot retains the original VBI sound engine.
        monitor.prompt('bpc 6800')
        monitor.prompt('cont')
        monitor.prompt('bpc ffff')
        monitor.prompt('bline 999')
        monitor.prompt('c 70dc 00 04')
        monitor.prompt('c 0600 a9 70 a2 00 a0 0a 20 00 a0 a9 00 a2 00 20 00 a0 4c 10 06')
        monitor.prompt('setpc 0600')
        monitor.prompt('bpc 0610')
        monitor.prompt('cont')
        monitor.prompt('bpc ffff')
        frames = period['repeat'] + 2
        code = [0xa9, frames & 255, 0x85, 0xfa, 0xa9, frames >> 8, 0x85, 0xfb,
                0xad, 0x0b, 0xd4, 0xc9, 0x7c, 0xb0, 0xf9, 0xad, 0x0b, 0xd4,
                0xc9, 0x7c, 0x90, 0xf9, 0xa5, 0xfa, 0xd0, 0x02, 0xc6, 0xfb,
                0xc6, 0xfa, 0xa5, 0xfa, 0x05, 0xfb, 0xd0, 0xe4, 0x4c, 0x25, 0x06]
        monitor.prompt('c 0600 ' + ' '.join(f'{value:02x}' for value in code))
        monitor.prompt('setpc 0600')
        monitor.prompt('bpc 0625')
        wav = output / 'music.wav'
        record_output = monitor.prompt(f'record {wav}')
        assert 'Record: 1' in record_output, record_output
        monitor.prompt('cont')
        monitor.prompt('stoprecord')
        monitor.prompt(f'write 70dc 70dd {output}/music-mode.bin')
        assert (output / 'music-mode.bin').read_bytes() == bytes([0, 4])
    finally:
        monitor.close()
    measured = signal(wav)
    assert measured['duration'] > period['repeat'] / FPS
    assert abs(measured['duration'] - frames / FPS) < 0.15
    mp3 = output / 'music.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', str(mp3)], check=True)
    decoded = output / 'decoded-music.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(mp3), '-ac', '1', '-c:a', 'pcm_s16le', str(decoded)], check=True)
    decoded_signal = signal(decoded)
    assert decoded_signal['duration'] > period['repeat'] / FPS
    return {'encoding': 'mp3', 'data': base64.b64encode(mp3.read_bytes()).decode(),
            'loopStart': period['first'] / FPS, 'loopEnd': period['repeat'] / FPS}, {
            'recordedVbis': frames, 'signal': measured, 'decodedSignal': decoded_signal,
            'wavSha256': hashlib.sha256(wav.read_bytes()).hexdigest(),
            'mp3Sha256': hashlib.sha256(mp3.read_bytes()).hexdigest()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--memory', type=Path, default=Path('/private/tmp/mission-shark-research/native-title-entry.bin'))
    parser.add_argument('--emulator', type=Path, default=Path('/private/tmp/mission-shark-research/audio-emulator/src/atari800'))
    parser.add_argument('--output', type=Path, default=Path('/private/tmp/mission-shark-research/audio'))
    parser.add_argument('--effects-only', action='store_true')
    args = parser.parse_args()
    memory = validate(args.memory)
    metrics = effect_references(memory)
    period = music_period(memory)
    asset = {'sourceSha256': SHA, 'clockHz': 1773447, 'vbiHz': FPS,
             'timing': list(memory[0x71c7:0x71d7]),
             'envelopes': [list(memory[0x71d7 + index * 32:0x71f7 + index * 32]) for index in range(16)]}
    report = {'sourceSha256': SHA, 'driver': {'sound': '$7000', 'vbi': '$70DE', 'mode': '$70DC',
              'amp': '$A000', 'ampVbi': '$A003', 'song': '$0A00', 'envelopes': '$71D7..$73D6'},
              'period': period, 'effects': metrics}
    if not args.effects_only:
        asset['music'], recorded = capture_music(args.emulator, args.output, period)
        report.update(recorded)
        report['loopStart'] = asset['music']['loopStart']
        report['loopEnd'] = asset['music']['loopEnd']
    target = ROOT / 'mission-shark/assets/audio.js'
    target.write_text('// Original composition recorded offline, plus semantic POKEY effect envelopes.\n'
                      + 'globalThis.MISSION_SHARK_AUDIO=' + json.dumps(asset, separators=(',', ':')) + ';\n')
    report['assetSha256'] = hashlib.sha256(target.read_bytes()).hexdigest()
    (ROOT / 'research/mission-shark/sound.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({**metrics, 'period': period, 'recorded': 'music' in asset}), flush=True)


if __name__ == '__main__':
    main()
