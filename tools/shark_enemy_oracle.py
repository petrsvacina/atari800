#!/usr/bin/env python3
"""Offline reference for original Mission enemy routines, with drawing isolated."""
import gzip, hashlib, json, random, sys
from pathlib import Path
sys.path.insert(0,'/private/tmp/robbo-deps')
from py65.devices.mpu6502 import MPU
ROOT=Path(__file__).resolve().parents[1]
P=Path('/private/tmp/mission-shark-research')
SYMS=json.loads((P/'symbols.json').read_text())
FIELDS={'hx':0xb9,'hy':0xba,'hact':0xcb,'cntr':0xd6,'cave':0x89,'previousRoomAge':0x97,'dspf':0xb8,'gact':0xd0,'gx':0xc8,'gy':0xc9,'gshp':0xd2,'enum':0xd7}
ARRAYS={'eact':(0x98,8),'eshp':(0xa0,8),'ex':(0xa8,8),'ey':(0xb0,8),'mx':(0xbc,4),'my':(0xc0,4),'mdx':(0xc4,4),'nextSoldier':(0x9544,8),'tankPosition':(0x954c,8),'oldEnemies':(0x9554,65),'score':(0xef,3),'caveMap':(0xba00,256)}
class Bus:
 def __init__(self,base,rnd):self.data=bytearray(base);self.rnd=rnd;self.reads=0
 def __getitem__(self,k):
  if k==0xd20a:v=self.rnd[self.reads%len(self.rnd)];self.reads+=1;return v
  return self.data[k]
 def __setitem__(self,k,v):self.data[k]=v

def original(base,case):
 b=Bus(base,case['random']);m=b.data
 for k,a in FIELDS.items():m[a]=case['state'][k]
 for k,(a,n)in ARRAYS.items():m[a:a+n]=bytes(case['state'][k])
 c=MPU(memory=b);c.pc=0x8bf0;c.sp=0xfd;m[0x1fe:0x200]=bytes([0xfe,0xff]);sounds=[];shots=[]
 stubs=[SYMS[k]for k in ['disp1','disp2','disp3']]
 for i in range(1000000):
  if c.pc==0xffff:break
  if c.pc in stubs or c.pc in [0x7000,0x86f9]:
   if c.pc==0x7000:sounds.append(c.a)
   if c.pc==0x86f9:shots.append([c.a,c.x,c.y])
   c.pc=(c.stPopWord()+1)&65535
  else:c.step()
 else:raise RuntimeError(f'Enemy did not return {c.pc:04X}')
 return {'state':{**{k:m[a]for k,a in FIELDS.items()},**{k:list(m[a:a+n])for k,(a,n)in ARRAYS.items()}},'sounds':sounds,'shots':shots,'reads':b.reads}

def main():
 base=(P/'native-game-entry.bin').read_bytes();rng=random.Random(1990);cases=[]
 assert hashlib.sha256((ROOT/'Mission Shark (CZ) (Font 1).xex').read_bytes()).hexdigest()=='7769c9f6c422616a6654fb1403b3d0d14746972e93d66d008a13ddd4ae73bcba'
 for i in range(2000):
  s={k:base[a]for k,a in FIELDS.items()};s.update({k:list(base[a:a+n])for k,(a,n)in ARRAYS.items()})
  s.update(hx=rng.randrange(128),hy=rng.randrange(21,157),cntr=rng.randrange(256),dspf=128 if i%9==0 else 0,gact=rng.randrange(5),gx=rng.randrange(128),gy=rng.randrange(32,160),gshp=rng.randrange(6),enum=0)
  for j in range(8):
   s['eact'][j]=rng.choice([128,112,124,60,62,148,115,30,31,239,108,114]);s['eshp'][j]=rng.randrange(72);s['ex'][j]=rng.randrange(34);s['ey'][j]=rng.randrange(128);s['nextSoldier'][j]=rng.randrange(3)
  if i%5==0:s['ey'][i%8]=0;s['eact'][i%8]=115
  for j in range(4):s['mdx'][j]=rng.choice([0,0,0,1,255]);s['mx'][j]=rng.randrange(128);s['my'][j]=rng.randrange(32,160)
  c={'state':s,'random':[rng.randrange(256)for _ in range(1024)]};c['expected']=original(base,c);cases.append(c)
 out={'properties':list(base[0x1200:0x1240]),'cases':cases};(ROOT/'tools/fixtures/shark-enemies.json.gz').write_bytes(gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0));print('Captured',len(cases),'enemy cases')
if __name__=='__main__':main()
