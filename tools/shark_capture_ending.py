#!/usr/bin/env python3
"""Capture the original helicopter escape as data-only PAL cinema."""
import base64,gzip,hashlib,json
from pathlib import Path
from neverstory_capture import Capture
ROOT=Path(__file__).resolve().parents[1];P=Path('/private/tmp/mission-shark-research');OUT=P/'escape';OUT.mkdir(exist_ok=True)
def main():
 m=Capture(Path('/private/tmp/robbo-research/atari800-7.2.1/src/atari800'),ROOT/'Mission Shark (CZ) (Font 1).xex')
 frames=[];atlas=[];indexes={}
 try:
  m.prompt(f'loadstate {P}/native-game-frame.a8s');m.prompt('bline 999');m.prompt('c 89 2d');m.prompt('c 84 00');m.prompt('c b9 34 75');m.prompt('c 0400 20 d3 76 4c 03 04');m.prompt('setpc 0400');m.prompt('bpc 0403');m.prompt('cont')
  m.prompt('c 0400 20 68 7c 4c 03 04');m.prompt('setpc 0400')
  done=False
  for frame in range(500):
   for line in [0,248]:
    m.prompt(f'bline {line}');output=m.prompt('cont')
    if 'PC=0403' in output:done=True;break
   if done:break
   f=OUT/f'{frame:04d}.screen';m.prompt(f'dumpscreen {f}');raw=f.read_bytes();raster=b''.join(raw[y*384+32:y*384+352]for y in range(240));digest=hashlib.sha256(raster).hexdigest()
   if digest not in indexes:indexes[digest]=len(atlas);atlas.append(raster)
   frames.append(indexes[digest])
  assert done and 300<len(frames)<500 and len(atlas)>20
 finally:m.close()
 payload={'width':320,'height':240,'frames':frames,'atlasImages':len(atlas),'atlasGzip':base64.b64encode(gzip.compress(b''.join(atlas),mtime=0)).decode()}
 (ROOT/'mission-shark/assets/ending.json').write_text(json.dumps(payload,separators=(',',':'))+'\n')
 (ROOT/'research/mission-shark/ending.json').write_text(json.dumps({'frames':len(frames),'uniqueImages':len(atlas),'hashes':list(indexes),'reference':'Original unmodified flyaway routine $7C68; PAL Atari800 snapshot initialized by NEWCAVE for the helicopter room'},indent=2)+'\n')
 print('Captured',len(frames),'original ending frames,',len(atlas),'unique images')
if __name__=='__main__':main()
