#!/usr/bin/env python3
"""Offline coupled original MAIN/H/W/I/E flow, with VBI waits/hits isolated."""
import gzip,json,sys,hashlib,random
from pathlib import Path
sys.path.insert(0,'/private/tmp/robbo-deps')
from py65.devices.mpu6502 import MPU
from shark_player_oracle import FIELDS as HERO
ROOT=Path(__file__).resolve().parents[1];P=Path('/private/tmp/mission-shark-research')
FIELDS={**HERO,'cave':0x89,'previousRoom':0x96,'previousRoomAge':0x97,'dspf':0xb8,'mnum':0x88,'enum':0xd7,'ammo':0xe7,'dyns':0xe9,'ishp':0x8f,'oldMapRow':0x7e77,'demo':0xf2,'gyPrevious':0xca}
ARRAYS={'caveMap':(0xba00,256),'properties':(0x1200,256),'graphics':(0x4000,8192),'players':(0xbb00,1280),'enemyBuffer':(0xad00,256),'enemyMask':(0xb200,2048),'eact':(0x98,8),'eshp':(0xa0,8),'ex':(0xa8,8),'ey':(0xb0,8),'nextSoldier':(0x9544,8),'tankPosition':(0x954c,8),'oldEnemies':(0x9554,65),'mx':(0xbc,4),'my':(0xc0,4),'mdx':(0xc4,4),'mipx':(0x8892,8),'mipy':(0x889a,8),'miac':(0x88a2,8),'micn':(0x88aa,8),'ppos':(0x740c,8),'mpos':(0x7414,8),'energy':(0xe4,3),'time':(0xea,2),'score':(0xef,3),'highScore':(0xec,3),'ipos':(0x90,2),'exac':(0x92,2),'trapMap':(0xb000,256),'itemRooms':(0xb100,256),'traps':(0x9d81,8),'bars':(0x9e6c,8),'dynamiteSites':(0x9c9e,5),'colors':(0x2c0,9),'fontKinds':(0x78b5,3)}
class Bus:
 def __init__(self,base,rnd):self.data=bytearray(base);self.rnd=rnd;self.reads=0;self.cpu=None
 def __getitem__(self,k):
  if k==0xd20a:v=self.rnd[self.reads%len(self.rnd)];self.reads+=1;return v
  if k==0xd40b:return self.cpu.a
  if k in [0xd004,0xd005,0x21c]:return 0
  return self.data[k]
 def __setitem__(self,k,v):self.data[k]=v

def state(b):
 m=b.data;out={k:m[a]for k,a in FIELDS.items()}
 for k,(a,n)in ARRAYS.items():out[k]=list(m[a:a+n])
 for k,p in [('screen',0x58),('screenBack',0x94)]:
  a=m[p]+256*m[p+1];out[k]=list(m[a:a+256])
 return out

def main():
 rng=random.Random(1991);rnd=[rng.randrange(256)for _ in range(4096)]
 b=Bus((P/'native-title-visible.bin').read_bytes(),rnd);m=b.data;c=MPU(memory=b);b.cpu=c
 m[0x7e6d]=128;m[0x17]=255;m[0x2fc]=255;m[0xd20f]=255;m[0xd300]=255;m[0xd010]=m[0xd011]=1
 c.pc=0x747f;c.p=0x30;c.sp=0xfd;sounds=[]
 def run(start=False):
  for i in range(1000000):
   if c.pc==0x7600 and i>0:return
   if c.pc in [0x7000,0x77ca]:
    if c.pc==0x7000:sounds.append(c.a)
    c.pc=(c.stPopWord()+1)&65535
   else:c.step()
  raise RuntimeError(f'Loop {c.pc:04x}')
 run();initial=state(b);initialReads=b.reads;initialMemory=bytes(m);frames=[]
 for i in range(300):
  stick=15 if i<40 else [7,7,6,7,15,11,10,15][(i//20)%8]
  fire=i%60>40;m[0xd300]=240|stick;m[0xd010]=m[0xd011]=int(not fire);m[0x14]=(i*2)&255
  c.pc=0x7600;sounds.clear();run();frames.append({'input':{'stick':stick,'fire':fire},'clock':m[0x14],'expected':state(b),'sounds':sounds.copy(),'reads':b.reads})
  if not m[0xe4]:break
 rooms=[]
 for cave in range(256):
  if not initialMemory[0xac00+cave]:continue
  b=Bus(initialMemory,rnd);b.reads=initialReads;m=b.data;c=MPU(memory=b);b.cpu=c
  sequence=[]
  for room in [cave,0,cave]:
   m[0x84]=m[0x89];m[0x89]=room;m[0xb9]=40;m[0xba]=100;m[0xcb]=0
   c.pc=0x76d3;c.sp=0xfd;m[0x1fe:0x200]=bytes([0xfe,0xff]);sounds.clear()
   for guard in range(1000000):
    if c.pc==0xffff:break
    if c.pc in [0x7000,0x77ca]:
     if c.pc==0x7000:sounds.append(c.a)
     c.pc=(c.stPopWord()+1)&65535
    else:c.step()
   else:raise RuntimeError(f'Room {cave:02x} at {c.pc:04x}')
   sequence.append({'room':room,'expected':state(b),'sounds':sounds.copy(),'reads':b.reads})
  rooms.append(sequence)
 b=Bus((P/'native-title-visible.bin').read_bytes(),rnd);m=b.data;c=MPU(memory=b);b.cpu=c
 m[0x7e6d]=128;m[0x17]=255;m[0x2fc]=255;m[0xd20f]=255;m[0xd300]=255;m[0xd010]=m[0xd011]=1
 c.pc=0x747f;c.p=0x31;c.sp=0xfd;sounds.clear();run();demoInitial={'expected':state(b),'reads':b.reads,'sounds':sounds.copy()};demoFrames=[]
 for i in range(1800):
  m[0x14]=(i*2)&255;c.pc=0x7600;sounds.clear();run();demoFrames.append({'clock':m[0x14],'expected':state(b),'sounds':sounds.copy(),'reads':b.reads})
 result={'random':rnd,'initial':initial,'initialReads':initialReads,'frames':frames,'rooms':rooms,'demoInitial':demoInitial,'demoFrames':demoFrames}
 (ROOT/'tools/fixtures/shark-engine.json.gz').write_bytes(gzip.compress(json.dumps(result,separators=(',',':')).encode(),mtime=0));print('Captured initial state,',len(frames),'coupled original loops and',len(rooms)*3,'room transitions')
if __name__=='__main__':main()
