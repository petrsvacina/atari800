// Native Mission item, lift, switch and trap routines from I.ASM.
const byte=value=>value&255;
const PLATFORM=42, SHAFT=43;
export function createItems(ctx){
  const s=ctx.state,properties=ctx.properties;
  const random=()=>ctx.randomByte()&255;
  const sound=command=>ctx.sound(command);
  let specification=null;
  function putScreen(tile,at){
    const code=((tile<<1)&126)|(tile&128);
    s.screenBack[at]=code;s.screenBack[byte(at+1)]=code|1;
  }
  function put(tile,index){
    const at=index&127;s.caveMap[at]=tile&255;putScreen(tile,at*2);
  }
  function touched(index){
    const points=[[s.hx+1,s.hy],[s.hx+6,s.hy],[s.hx+4,s.hy+19],[s.hx+3,s.hy+19]];
    return points.some(([x,y])=>ctx.test(byte(x),byte(y)).index===index);
  }
  function columnStep(index,direction,single){
    const next=(index+direction*16)&127,element=s.caveMap[next]&63;
    if(element===PLATFORM||(properties[element]&15))return null;
    s.caveMap[next]=128|SHAFT;
    if(!single)s.caveMap[next+1]=128|SHAFT;
    return next;
  }
  function displayShaft(){
    const [origin,position]=s.ipos;
    if(origin){s.caveMap[origin]=s.caveMap[origin+1]=SHAFT;}
    s.caveMap[position]=s.caveMap[position+1]=PLATFORM;
    let cursor=position;
    for(;;){const next=columnStep(cursor,1,false);if(next===null)break;cursor=next;}
    cursor=position;
    for(;;){const next=columnStep(cursor,-1,false);if(next===null)break;cursor=next;}
    s.itemFlags=0;
    if(s.cave>=16&&s.itemRooms[s.cave-16]===124)s.itemFlags|=128;
    if(s.cave<240&&s.itemRooms[s.cave+16]===124)s.itemFlags|=1;
  }
  function displayBarrier(){
    const barrier=byte(s.item-49);
    if(s.bars[barrier]){
      if(barrier>=7)s.caveMap[s.ipos[0]]=0;
      return;
    }
    let cursor=s.ipos[0];
    for(;;){const next=columnStep(cursor,1,true);if(next===null)break;cursor=next;}
  }
  function displaySwitch(){
    let cursor=s.ipos[0];
    for(;;){const next=columnStep(cursor,1,true);if(next===null)break;cursor=next;}
  }
  function setupItem(){
    specification=ctx.assets.itemSpecs.find(spec=>spec.id===s.item)??null;
    if(!specification)return;
    properties[PLATFORM]=specification.properties[0]|240;
    properties[SHAFT]=specification.properties[1];
    let index=1;
    while(index<128&&s.caveMap[index]!==PLATFORM)index++;
    if(index>=128)return;
    s.ipos[0]=index;
    if(s.hact!==12&&s.hact!==13){s.ipos[1]=index;s.ishp=0;}
  }
  function restoreTraps(){
    let flags=s.trapMap[s.cave],bit=1,count=0;
    s.traps.fill(0);
    for(let index=0;index<128&&count<7;index++){
      const kind=properties[s.caveMap[index]&63]&240;
      if(kind<16||kind>=208)continue;
      if(flags&128){
        if(!(flags&bit))s.caveMap[index]=kind>=80?22:16;
      }else flags|=bit;
      s.traps[count++]=index;bit=byte(bit<<1);
    }
    s.trapMap[s.cave]=flags|128;
  }
  function enterRoom(){
    restoreTraps();s.item=s.itemRooms[s.cave];
    // GETITMS leaves the patched IJSR procedure intact in an empty room.
    if(s.item===32)return;
    setupItem();
    if(specification?.kind==='lift')displayShaft();
    else if(specification?.kind==='barrier')displayBarrier();
    else if(specification?.kind==='switch')displaySwitch();
  }
  function leaveRoom(){
    let flags=s.trapMap[s.cave],mask=254;
    for(let index=0;index<7;index++){
      if(flags){
        const kind=properties[s.caveMap[s.traps[index]]&63]&240;
        if(!kind||kind>=208)flags&=mask;
        mask=byte((mask<<1)|1);
      }
      s.traps[index]=0;
    }
    s.trapMap[s.cave]=flags;
  }
  function initialize(){
    s.bars.fill(0);s.trapMap.fill(0);s.dynamiteSites.fill(0);
    s.itemRooms.set(ctx.assets.itemSource);
  }
  function copyItemGlyph(shape,destination){
    const source=shape*16;
    for(let row=15;row>=0;row--){
      s.font[0x2a0+destination-15+row]=s.infoFont[source+row];
      s.font[0x6a0+destination-15+row]=s.infoFont[source+1024+row];
    }
  }
  function copyFont(){
    if(s.item===32||!specification)return;
    copyItemGlyph(specification.shapes[s.ishp&1],15);
    if(s.item>=49&&s.item<=57){
      let phase=s.cntr;
      const patterns=[95,125,245,215];
      for(let row=15;row>=0;row--){
        let pattern=patterns[phase&3];
        pattern&=row>=8?252:63;
        s.font[0x2b0+row]=s.font[0x6b0+row]=pattern;
        phase=byte((phase&3)-1);
      }
    }else copyItemGlyph(specification.shapes[2],31);
  }
  function lift(){
    if(s.hact!==12&&s.hact!==13)return;
    s.ishp=byte(s.ishp+1);
    const moving=s.hact===12?!!(s.ishp&1):!(s.ishp&1);
    if(moving){
      put(SHAFT,s.ipos[1]);put(SHAFT,s.ipos[1]+1);
      s.ipos[1]=byte(s.ipos[1]+(s.hact===12?-16:16));
      if(!(s.ipos[1]&128)){put(PLATFORM,s.ipos[1]);put(PLATFORM,s.ipos[1]+1);}
    }
    s.hy=byte((s.ipos[1]&240)+((s.ishp&1)*8)+5);
    if(s.ipos[1]>=144){
      s.itemRooms[s.cave]=124;s.itemRooms[byte(s.cave+16)]=252;s.ipos[1]=(s.ipos[1]&15)|16;
    }else if(s.ipos[1]<16){
      s.itemRooms[s.cave]=124;s.itemRooms[byte(s.cave-16)]=252;s.ipos[1]=(s.ipos[1]&15)|112;
    }else if(s.ipos[1]===s.ipos[0]&&!(s.ishp&1))s.hact=0;
  }
  function itemTick(){
    if(specification?.kind==='lift'){if(specification.id===252)lift();return;}
    if(specification?.kind==='barrier'){
      const barrier=byte(s.item-49);
      // An empty room reached after a barrier still executes BARR. Its
      // wrapped index $EF reads $9F5B, inside the original item source table.
      const active=barrier===239?ctx.assets.itemSource[91]:s.bars[barrier];
      if(active)s.ishp=1;
      else if(!(s.cntr&15))s.ishp=byte(s.ishp+1);
      return;
    }
    if(specification?.kind==='switch'){
      const barrier=byte(s.item-177);
      if(barrier>=8)return;
      if(s.bars[barrier]){s.ishp=1;return;}
      if(!(s.cntr&7))s.ishp=byte(s.ishp+1);
      if(touched(s.ipos[0])){
        s.bars[barrier]=1;sound(10);ctx.addScore(0x99);ctx.addScore(1);
      }
    }
  }
  function laser(index){
    if(s.caveMap[index]&64){
      let at=byte(index*2+32);
      for(;;){
        const code=s.screenBack[at]&127;
        if(code!==44&&code!==50)break;
        s.screenBack[at]=code===44?208:209;
        at+=32;if(at>255)break;
      }
    }
    const x=index&15;
    const initial=byte(x-1),shifted=byte(initial*8),carry=(initial>>5)&1;
    if(!((shifted+s.cntr+carry)&63))s.caveMap[index]^=64;
  }
  function gun(index,kind){
    const x=index&15,y=index>>4;
    const coordinates={2:[4,4],3:[0,5],4:[7,3]}[kind];
    if(!((s.cntr+x+Number(x>=8))&7)&&!(random()&3))ctx.putMissile(coordinates[1],byte(x*8+coordinates[0]),byte(y*8+4));
    if((s.cntr&15)!==7)return;
    const difference=byte((s.hx>>3)+1-x),carry=(s.hx>>3)+1>=x;
    if(kind===2){
      if(!carry) s.caveMap[index]=162;
      else if(difference>=3)s.caveMap[index]=163;
    }else if(kind===3){if(carry)s.caveMap[index]=161;}
    else if(!carry||difference<3)s.caveMap[index]=161;
  }
  function cannon(index,right){
    if(s.cntr&7||random()&7)return;
    ctx.putMissile(right?1:7,byte((index&15)*8+(right?6:1)),byte((index>>4)*8+3));
  }
  function collect(index){
    const tile=s.caveMap[index];
    let visible=tile;
    const x=index&15;
    const sum=s.cntr+x+Number(x>=8);
    const phase=(sum&255)+(index>>4)+Number(sum>255);
    if(!(phase&8))visible=22;
    putScreen(visible,index*2);
    const first=ctx.test(byte(s.hx+1),byte(s.hy+26)).index;
    const second=ctx.test(byte(s.hx+6),byte(s.hy+26)).index;
    if(first===index||second===index||touched(index)){
      s.caveMap[index]=22;ctx.pickup(tile);
    }
  }
  function base(index){
    let position=3;
    while(position>=0&&s.dynamiteSites[position]&&s.dynamiteSites[position]!==index)position--;
    if(position<0)return;
    if(s.dynamiteSites[position]===index){
      s.caveMap[94]=s.caveMap[110]=30;
      putScreen(187,byte(index*2-32));return;
    }
    s.caveMap[94]=15;s.caveMap[110]=31;
    if(!touched(index)||!s.dyns)return;
    s.dyns=byte(s.dyns-1);s.dynamiteSites[position]=index;
    s.dynamiteSites[4]=byte(s.dynamiteSites[4]+1);
    if(s.dynamiteSites[4]>=4)s.time[0]=byte(s.time[0]-1);
    sound(12);for(let i=0;i<3;i++)ctx.addScore(0x80);
  }
  function trapsTick(){
    for(let index=0;index<128;index++){
      const category=properties[s.caveMap[index]&63]&240;
      if(category<16)continue;
      switch(category>>4){
        case 1:laser(index);break;
        case 2:case 3:case 4:gun(index,category>>4);break;
        case 5:
          if(touched(index)){
            s.exac[0]=0;s.caveMap[index]=38;s.hdx=0;s.hact=5;s.hjmc=10;
            sound(1);ctx.damage(18);
          }break;
        case 6:
          if(!(random()&63))ctx.spawnPerson((index&15)*2,index&112,!!(random()&1));
          break;
        case 9:cannon(index,false);break;
        case 10:cannon(index,true);break;
        case 11:base(index);break;
        case 12:collect(index);break;
        case 13:if(s.exac[0]>=2)put(22,index);break;
        case 14:if(s.exac[1]>=2){laser(index);put(16,index);}break;
      }
      if((properties[s.caveMap[index]&63]&240)!==192)put(s.caveMap[index],index);
    }
  }
  function copyExplosion(shape,last){
    const source=(shape&127)*16;
    for(let row=15;row>=0;row--){
      s.font[0x260+last-15+row]=s.graphics[source+row];
      s.font[0x660+last-15+row]=s.graphics[source+1024+row];
    }
  }
  function tick(){
    trapsTick();
    copyExplosion(s.exac[0]+32,15);copyExplosion(s.exac[1]+48,31);
    itemTick();
    if(s.cntr&1){s.exac[0]=byte(s.exac[0]+1);s.exac[1]=byte(s.exac[1]+1);}
  }
  return {initialize,enterRoom,leaveRoom,copyFont,tick,touched,put,putScreen,restoreTraps,setupItem,displayShaft,displayBarrier,itemTick,trapsTick};
}
