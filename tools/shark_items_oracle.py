#!/usr/bin/env python3
"""Offline actual-XEX references for persistent traps, items and lifts."""
import base64,gzip,hashlib,json,random,sys
from pathlib import Path
sys.path.insert(0,'/private/tmp/robbo-deps')
from py65.devices.mpu6502 import MPU
ROOT=Path(__file__).resolve().parents[1];BASE=Path('/private/tmp/mission-shark-research')
ARRAYS={'caveMap':(0xba00,256),'properties':(0x1200,256),'graphics':(0x4000,8192),'screenBack':(0xaf00,256),'trapMap':(0xb000,256),'itemRooms':(0xb100,256),'traps':(0x9d81,8),'bars':(0x9e6c,8),'dynamiteSites':(0x9c9e,5),'ipos':(0x90,2),'exac':(0x92,2),'time':(0xea,2)}
FIELDS={'cave':0x89,'hx':0xb9,'hy':0xba,'hact':0xcb,'hdx':0xcc,'hjmc':0xcd,'cntr':0xd6,'item':0x8d,'itemFlags':0x8e,'ishp':0x8f,'dyns':0xe9}
class Bus:
 def __init__(self,data,rnd):self.data=bytearray(data);self.random=rnd;self.reads=0
 def __getitem__(self,k):
  if k==0xd20a:r=self.random[self.reads%len(self.random)];self.reads+=1;return r
  return self.data[k]
 def __setitem__(self,k,v):self.data[k]=v

def invoke(cpu,bus,entry,calls):
 cpu.pc=entry;cpu.sp=0xfd;bus.data[0x1fe:0x200]=bytes([0xfe,0xff])
 for i in range(100000):
  if cpu.pc==0xffff:return
  if cpu.pc in [0x7000,0x7403,0x7406,0x7409,0x86f9,0x8bff]:
   name={0x7000:'sound',0x7403:'damage',0x7406:'pickup',0x7409:'addScore',0x86f9:'putMissile',0x8bff:'spawnPerson'}[cpu.pc]
   calls.append([name,*([cpu.a,cpu.x,cpu.y]if name in ['putMissile','spawnPerson']else[cpu.a])])
   if name=='spawnPerson':cpu.p&=~1
   cpu.pc=(cpu.stPopWord()+1)&65535
  else:cpu.step()
 raise RuntimeError(f'Itemloop {cpu.pc:04X}')

def main():
 base=(BASE/'native-game-entry.bin').read_bytes();rng=random.Random(0x4954454d53)
 assets=json.loads((ROOT/'mission-shark/assets/data.js').read_text().split('globalThis.SHARK_ASSETS=')[1].rstrip(';\n'))
 common={k:list(base[a:a+n])for k,(a,n)in ARRAYS.items()};cases=[]
 for cave,room in enumerate(assets['rooms']):
  if room is None:continue
  cells=list(base64.b64decode(room)); interesting=[i for i,v in enumerate(cells)if (v&63)in [32,33,34,35,36,42,56,57,58,59,60]]
  for variant in range(9 if assets['itemSource'][cave]==252 else 5):
   s={k:base[a]for k,a in FIELDS.items()};s.update(cave=cave,hact=0,cntr=rng.randrange(256),hx=40,hy=100,hdx=1,hjmc=0,item=32,itemFlags=0,ishp=0,dyns=4)
   s['caveMap']=cells+common['caveMap'][128:];s['trapMap']=[0]*256;s['itemRooms']=assets['itemSource'].copy();s['bars']=[rng.randrange(2)if variant==3 else 0 for _ in range(8)];s['dynamiteSites']=[0]*5;s['exac']=[rng.randrange(4),rng.randrange(4)];s['ipos']=[0,0];s['time']=[101,0]
   if interesting:
    at=interesting[variant%len(interesting)];s['hx']=max(0,(at%16)*8-1);s['hy']=min(156,(at//16)*16+32)
   if variant>=5:
    origin=cells.index(42);s['hact']=12 if variant<7 else 13;s['ipos']=[origin,[16+(origin&15),origin,112+(origin&15),origin][variant-5]];s['ishp']=variant&1
   if variant==4:s['trapMap'][cave]=128|rng.randrange(128)
   b=Bus(base,[rng.randrange(256)for _ in range(256)])
   for k,a in FIELDS.items():b.data[a]=s[k]
   for k,(a,n)in ARRAYS.items():b.data[a:a+n]=bytes(s.get(k,common[k]))
   b.data[0x94:0x96]=bytes([0,0xaf]);cpu=MPU(memory=b);calls=[]
   sequence=[0x9699]
   if variant:sequence += [0x969c,0x9690,0x9690,0x9690,0x9696]
   for entry in sequence:invoke(cpu,b,entry,calls)
   expected={**{k:b.data[a]for k,a in FIELDS.items()},**{k:list(b.data[a:a+n])for k,(a,n)in ARRAYS.items()}}
   cases.append({'state':s,'variant':variant,'random':b.random,'expected':expected,'calls':calls,'reads':b.reads})
 output={'common':common,'cases':cases};(ROOT/'tools/fixtures/shark-items.json.gz').write_bytes(gzip.compress(json.dumps(output,separators=(',',':')).encode(),mtime=0));print('Captured',len(cases),'actual item/room cases')
if __name__=='__main__':main()
