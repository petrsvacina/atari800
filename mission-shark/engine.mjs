import {createPlayer,testTerrain} from './player.mjs';
import {createWeapons} from './weapons.mjs';
import {createEnemies} from './enemies.mjs';
import {createItems} from './items.mjs';
import {createHud} from './hud.mjs';
import * as raster from './raster.mjs';

export const PAL_HZ=1773447/(312*114);
const byte=value=>value&255;

// The POKEY polynomial is advanced independently of requestAnimationFrame.
export class SharkRandom {
  constructor(seed=0){
    this.bits=new Uint8Array(16385);
    let value=131071;
    for(let i=0;i<this.bits.length;i++){
      value=((((value>>>5)^value)&255)<<9)+(value>>>8);
      this.bits[i]=(value>>>1)&255;
    }
    this.phase=((seed%131071)+131071)%131071;
  }
  advance(cycles){this.phase=(this.phase+cycles)%131071;}
  next(){
    this.advance(9);
    const index=this.phase>>>3,shift=this.phase&7;
    return((this.bits[index]>>>shift)|(this.bits[index+1]<<(8-shift)))&255;
  }
}

export function createState(assets,{highScore=[0,0,0]}={}){
  const graphics=new Uint8Array(0x2000);
  graphics.set(assets.enemyFont,0);
  graphics.set(assets.infoFont,0x800);
  graphics.set(assets.font,0x1000);
  graphics.set(assets.title.font,0x1800);
  const caveMap=new Uint8Array(256),properties=Uint8Array.from(assets.stat);
  const state={
    cave:0,previousRoom:0,previousRoomAge:0,cntr:0,clock:0,enum:0,dspf:0,scratch:0,
    hx:40,hy:32,previousY:0,hact:7,hdx:0,hjmc:0,hshp:16,hframe:0,
    oldShape:0,nervousClock:0,nervousBits:0,nrvt:0,nrvLow:0,mdis:0,grenadeLatch:0,
    gx:0,gy:0,gyPrevious:0,gact:0,grenadeTimer:0,gshp:0,gdx:0,mnum:0,
    ammo:80,grns:9,dyns:0,item:32,itemFlags:0,ishp:0,oldMapRow:0,cheat:false,demo:0,
    energy:Uint8Array.from([0,119,0]),time:Uint8Array.from([101,0]),
    highScore:Uint8Array.from(highScore),score:new Uint8Array(3),
    properties,caveMap,info:caveMap.subarray(128,224),statBuffer:caveMap.subarray(224,256),
    graphics,font:graphics.subarray(0x1000,0x1800),infoFont:graphics.subarray(0x800,0x1000),
    enemyFont:graphics.subarray(0,0x800),enemyMask:new Uint8Array(2048),enemyBuffer:new Uint8Array(256),
    screen:new Uint8Array(256),screenBack:new Uint8Array(256),players:new Uint8Array(1280),
    eact:new Uint8Array(8),eshp:new Uint8Array(8),ex:new Uint8Array(8),ey:new Uint8Array(8),
    nextSoldier:new Uint8Array(8),tankPosition:new Uint8Array(8),oldEnemies:new Uint8Array(65),
    mx:new Uint8Array(4),my:new Uint8Array(4),mdx:new Uint8Array(4),
    mipx:new Uint8Array(8),mipy:new Uint8Array(8),miac:new Uint8Array(8),micn:new Uint8Array(8),
    ppos:new Uint8Array(8).fill(191),mpos:new Uint8Array(8).fill(191),
    exac:new Uint8Array(2),ipos:new Uint8Array(2),trapMap:new Uint8Array(256),
    itemRooms:Uint8Array.from(assets.itemSource),traps:new Uint8Array(8),bars:new Uint8Array(8),
    dynamiteSites:new Uint8Array(5),colors:Uint8Array.from(assets.colors.slice(0,9)),
    fontKinds:[0,1,2],fontAddresses:[0x1080,0x880,0x800],
  };
  state.info.fill(0x54);
  for(const [name,values]of Object.entries(assets.initialBuffers))state[name].set(values);
  state.statBuffer.set(properties.subarray(0,32));
  for(let row=192;row<224;row++){
    state.players[0x100+row]=state.players[0x300+row]=255;
    state.players[row]=170;
  }
  state.players[191]=state.players[224]=170;
  for(let i=0;i<2048;i++){
    const spread=(state.enemyFont[i]|(state.enemyFont[i]<<1))&170;
    state.enemyMask[i]=byte(~(spread|(spread>>1)));
  }
  return state;
}

export class MissionShark {
  constructor(assets,{seed=0,highScore=[0,0,0],sound=()=>{},randomByte=null,randomSource=null,collisionTest=null,demo=false,cheat=false}={}){
    this.assets=assets;this.state=createState(assets,{highScore});
    this.state.demo=demo?128:0;this.state.cheat=cheat;this.demoRooms=[];
    this.random=randomSource??new SharkRandom(seed);this.randomByte=randomByte??(()=>this.random.next());
    this.collisionTest=collisionTest??(()=>raster.heroCollision(assets,this.state));
    this.input={stick:15,fire:false};this.events=[];this.phase='play';this.ticks=0;this.steps=0;
    const s=this.state;
    this.ctx={state:s,assets,properties:s.properties,input:()=>this.input,
      randomByte:()=>this.randomByte(),sound,
      test:(x,y)=>testTerrain(s,s.properties,x,y),
      damage:amount=>this.hud.damage(amount),pickup:element=>this.hud.pickup(element),
      addScore:points=>this.hud.addScore(points),
      shoot:()=>this.weapons.shoot(),putMissile:(...args)=>this.weapons.putMissile(...args),
      spawnPerson:(...args)=>this.enemies.spawnPerson(...args),
      drawHero:()=>raster.drawHero(s,assets),
      drawGrenade:()=>raster.drawGrenade(s,assets),
      clearGrenade:()=>raster.clearGrenade(s,assets),
      clearPlayerMissiles:()=>raster.clearPlayerMissiles(s,assets),
      drawPlayerMissiles:()=>raster.drawPlayerMissiles(s,assets),
      drawMissile:index=>raster.drawMissile(s,assets,index),
      drawEnemy:(index,kind)=>raster.drawEnemy(s,assets,index,kind,()=>this.randomByte()),
    };
    this.player=createPlayer(this.ctx);this.weapons=createWeapons(this.ctx);
    this.enemies=createEnemies(this.ctx);this.items=createItems(this.ctx);this.hud=createHud(this.ctx);
    this.items.initialize();this.enemies.initialize();this.enterRoom(0);
    this.hud.tick();s.screenBack.set(s.screen);this.timer=2;
    if(demo)this.nextDemoRoom();
  }
  copyRoomCharacters(){
    const s=this.state;
    for(let i=0;i<128;i++){
      const tile=s.caveMap[i],character=((tile<<1)&126)|(tile&128);
      s.screenBack[i*2]=character;s.screenBack[i*2+1]=character|1;
    }
  }
  swapScreen(){
    const s=this.state,old=s.screen;s.screen=s.screenBack;s.screenBack=old;
    if(s.cave===this.assets.helicopterRoom)for(const at of [134,136,144])s.screen[at]=16;
  }
  selectFont(){
    const s=this.state,centers=this.assets.centerRooms;
    const wanted=s.cave===this.assets.helicopterRoom?1:(s.cave>=centers[0]&&s.cave<centers[1])?2:0;
    if(wanted===s.fontKinds[0])return;
    const slot=s.fontKinds.indexOf(wanted),old=s.fontKinds[0];
    const from=s.fontAddresses[slot],to=s.fontAddresses[0];
    s.fontKinds[0]=wanted;s.fontKinds[slot]=old;
    s.fontAddresses[0]=from;s.fontAddresses[slot]=to;
    for(const offset of [0,256,1024,1280])for(let i=0;i<128;i++){
      const temp=s.graphics[from+offset+i];
      s.graphics[from+offset+i]=s.graphics[to+offset+i];s.graphics[to+offset+i]=temp;
    }
    if(!wanted)s.properties.set(s.statBuffer,0);
    else{
      s.properties.fill(0,24,32);s.properties.fill(0,8,16);
      if(wanted!==1)s.properties[15]=s.properties[31]=4;
    }
  }
  clearHero(){
    const s=this.state;
    for(let row=0;row<35;row++){
      const at=byte(s.previousY-8+row);
      s.players[256+at]=s.players[512+at]=0;
    }
  }
  enterRoom(room,{from=this.state.cave}={}){
    const s=this.state;
    const old=s.cave;s.cave=from;
    this.enemies.leaveRoom(s.previousRoom);this.items.leaveRoom();
    s.previousRoom=from;s.cave=byte(room);s.cntr=0;
    if(!this.assets.rooms[s.cave])s.cave=old;
    s.caveMap.set(this.assets.rooms[s.cave],0);
    this.items.enterRoom();this.enemies.enterRoom();this.copyRoomCharacters();
    this.clearHero();this.weapons.clear();s.previousRoomAge=0;
    const centers=this.assets.centerRooms;
    const color=s.cave===this.assets.helicopterRoom?22:(s.cave>=centers[0]&&s.cave<centers[1])?18:4;
    s.colors.set(this.assets.colors.slice(color,color+4),4);
    this.swapScreen();this.items.copyFont();this.selectFont();
    this.events.push({type:'room',room:s.cave});
  }
  roomEdges(){
    const s=this.state;
    if(s.hx===0){s.hx=119;this.enterRoom((s.cave&240)|((s.cave-1)&15));}
    else if(s.hx===120){s.hx=1;this.enterRoom((s.cave&240)|((s.cave+1)&15));}
    else if(s.hy<21&&s.hact>=8){s.hy=156;this.enterRoom(s.cave-16);}
    else if(s.hy>=157){s.hy=22;this.enterRoom(s.cave+16);}
  }
  animateLaser(){
    const s=this.state;
    let phase=s.cntr&7;
    for(let row=7;row>=0;row--){
      const bits=phase===3||phase===7?2:3;
      for(const offset of [0x280,0x288,0x680,0x688])s.font[offset+row]=(s.font[offset+row]&252)|bits;
      phase=(phase+1)&7;
    }
  }
  finish(reason){
    if(this.phase!=='play')return;
    this.phase=reason==='escaped'?'escape':'gameover';
    this.events.push({type:reason,score:Array.from(this.state.score)});
  }
  nextDemoRoom(){
    if(this.demoRooms.length===8){this.phase='title';this.events.push({type:'demo-end'});return;}
    const [start,end]=this.assets.centerRooms;
    let room;
    do{room=this.randomByte();}while(!room||!this.assets.rooms[room]||(room>=start&&room<end)||this.demoRooms.includes(room));
    // DEM calls NEWCAVE without HECATS' usual cave-to-HLP save. Preserve
    // that original scratch-byte alias when the attract view changes rooms.
    this.enterRoom(room,{from:this.state.scratch});this.demoRooms.push(room);this.demoFirst=true;
  }
  step(input=this.input){
    if(this.phase!=='play')return;
    this.input=input;const s=this.state;this.steps++;
    if(!this.demoFirst){
      this.swapScreen();raster.copyEnemyFont(s);this.items.copyFont();
      if(!s.demo){this.player.tick();this.roomEdges();}
      const weaponCarry=this.weapons.tick();
      if(s.demo&&!s.energy[1]){s.hx=this.randomByte()&127;s.hy=(this.randomByte()&127)+21+Number(weaponCarry);}
    }
    this.demoFirst=false;
    this.copyRoomCharacters();this.hud.tick();this.items.tick();this.enemies.tick();this.animateLaser();
    if(s.demo){if(s.cntr===255){this.ctx.sound(128);this.nextDemoRoom();if(this.phase==='play')this.step(input);return;}}
    else{
      if(s.cave===this.assets.helicopterRoom&&s.hx===52){this.finish('escaped');return;}
      if(!s.energy[0]){this.finish('dead');return;}
      if(!s.time[0]){this.finish('timeout');return;}
    }
    s.cntr=byte(s.cntr+1);
    if(!(s.previousRoomAge&128))s.previousRoomAge=byte(s.previousRoomAge+1);
    if(this.collisionTest())this.hud.damage(1);
  }
  tick(input=this.input){
    if(this.phase!=='play')return;
    this.input=input;this.ticks++;const s=this.state;
    s.clock=byte(s.clock+1);this.random.advance(35568);
    const idle=(s.nrvt<<8)|s.nrvLow;
    if(idle){s.nrvLow=byte(idle-1);s.nrvt=(idle-1)>>>8;}
    if(--this.timer>0)return;
    this.step(input);this.timer=2;
  }
}
