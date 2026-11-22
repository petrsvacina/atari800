#!/usr/bin/env python3
"""Capture actual software-sprite compositing, including overlapped enemies."""
import gzip,json,random,sys
from pathlib import Path
sys.path.insert(0,'/private/tmp/robbo-deps')
from py65.devices.mpu6502 import MPU
ROOT=Path(__file__).resolve().parents[1];BASE=Path('/private/tmp/mission-shark-research')
from shark_enemy_oracle import Bus
def main():
 base=(BASE/'native-game-frame.bin').read_bytes();symbols=json.loads((BASE/'symbols.json').read_text());rng=random.Random(0x44535045)
 common={k:list(base[a:a+n])for k,a,n in [('font',0x5000,2048),('enemyFont',0x4000,2048),('enemyMask',0xb200,2048)]};cases=[]
 for kind,shapes in [(1,range(16)),(2,[*range(16,24),*range(32,40)]),(3,range(48,68))]:
  for shape in shapes:
   for variant in range(12):
    b=Bus(base,[rng.randrange(256)for _ in range(128)]);m=b.data;index=rng.choice(range(8)if kind==1 else [0,2,4,6]);x=rng.choice([0,1,15,28,30,31,32,255]);y=rng.choice([0,16,112,120,127,128,255])
    # Original KILLTAB includes rocks and soldiers; parachutists never enter DDED.
    active=128 if shape>=8 and variant%3==0 else 124 if shape<8 else 30
    m[0xa8+index]=x;m[0xb0+index]=y;m[0xa0+index]=shape;m[0x98+index]=active;m[0xd7]=index;m[0xb8]=128 if variant==11 else 0;m[0x94:0x96]=bytes([0,0xaf])
    screen=[rng.randrange(256)for _ in range(256)];buffer=[rng.randrange(256)for _ in range(256)];m[0xaf00:0xb000]=bytes(screen);m[0xad00:0xae00]=bytes(buffer)
    c=MPU(memory=b);c.pc=symbols['disp'+str(kind)];c.sp=0xfd;m[0x1fe:0x200]=bytes([0xfe,0xff])
    for guard in range(10000):
     if c.pc==0xffff:break
     c.step()
    else:raise RuntimeError(hex(c.pc))
    cases.append({'index':index,'x':x,'y':y,'shape':shape,'active':active,'disabled':m[0xb8],'kind':kind,'screen':screen,'buffer':buffer,'random':b.rnd,'expectedScreen':list(m[0xaf00:0xb000]),'expectedBuffer':list(m[0xad00:0xae00]),'reads':b.reads})
 result={'common':common,'cases':cases};(ROOT/'tools/fixtures/shark-sprites.json.gz').write_bytes(gzip.compress(json.dumps(result,separators=(',',':')).encode(),mtime=0));print('Captured',len(cases),'original software sprite compositions')
if __name__=='__main__':main()
