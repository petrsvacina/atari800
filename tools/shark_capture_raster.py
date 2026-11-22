#!/usr/bin/env python3
"""Export data-only original scanouts and CAVSBU expectations for native QA."""
import base64,gzip,json,sys
from pathlib import Path
sys.path.insert(0,'/private/tmp/robbo-deps')
from py65.devices.mpu6502 import MPU
ROOT=Path(__file__).resolve().parents[1];P=Path('/private/tmp/mission-shark-research')
b64=lambda b:base64.b64encode(b).decode()
def call(memory,pc):
 c=MPU(memory=memory);c.pc=pc;c.sp=0xfd;memory[0x1fe:0x200]=bytes([0xfe,0xff])
 for n in range(100000):
  if c.pc==0xffff:return
  c.step()
 raise RuntimeError(hex(c.pc))
def main():
 m=(P/'native-game-frame.bin').read_bytes();a=int.from_bytes(m[0x58:0x5a],'little')
 state={k:b64(m[x:x+n])for k,x,n in [('screen',a,256),('font',0x5000,2048),('infoFont',0x4800,2048),('info',0xba80,96),('players',0xbb00,1280),('ppos',0x740c,8),('mpos',0x7414,8),('colors',0x2c0,9)]}
 crop=lambda b:b''.join(b[y*384+32:y*384+352]for y in range(240))
 result={'game':{'state':state,'pixels':b64(crop((P/'native-game.screen').read_bytes()))},'title':{'pixels':b64(crop((P/'native-title-visible.screen').read_bytes()))},'rooms':[]}
 for cave in range(256):
  if not m[0xac00+cave]:continue
  ram=bytearray(m);ram[0x89]=cave;ram[0x94:0x96]=bytes([0,0xaf]);call(ram,0x7737);call(ram,0x7781)
  result['rooms'].append({'id':cave,'map':b64(ram[0xba00:0xba80]),'characters':b64(ram[0xaf00:0xb000])})
 (ROOT/'tools/fixtures/shark-raster.json.gz').write_bytes(gzip.compress(json.dumps(result,separators=(',',':')).encode(),mtime=0))
 print('Captured',len(result['rooms']),'original room maps and full game/title scanouts')
if __name__=='__main__':main()
