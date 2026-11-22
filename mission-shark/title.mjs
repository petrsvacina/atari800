// Original message screens and two-VBI palette fade from SHOWMES.
export class MissionTitle {
  constructor(assets,{message=null,cheat=false}={}){
    this.data=assets.title;this.screen=new Uint8Array(this.data.screen);
    this.cheat=cheat;this.applyCheat();
    this.font=this.data.font;this.colors=this.data.colors;
    this.rowColors=Array.from(this.data.rowColors);
    this.message=message??1;this.special=message!==null;
    this.phase=message===null?'initial':'in';this.wait=message===null?10:0;
    this.age=0;this.level=0;this.demoRequested=false;
    if(this.special)this.load(this.message);
  }
  load(message){
    this.message=message;const data=this.data.messages[message];
    this.screen.set(data.screen);this.rowColors.fill(0,0,8);
    this.applyCheat();
    for(let i=0;i<8;i++)this.rowColors[i+8]=data.fixedColors[i];
    this.target=data.targetColors;this.level=0;this.age=0;this.phase='in';
  }
  applyCheat(){if(this.cheat)for(const [at,value]of this.data.cheat.patch)this.screen[at]=value;}
  tick(){
    if(this.demoRequested)return;
    if(this.phase==='initial'){
      if(--this.wait<=0)this.load(1);
      return;
    }
    this.age++;
    if(this.phase==='success'){
      this.rowColors[6]=(this.rowColors[6]+1)&255;return;
    }
    if(this.phase==='hold'){
      if(this.age>=256){this.phase='out';this.age=0;this.level=15;}
      return;
    }
    if(this.age&1)return;
    for(let i=0;i<8;i++){
      if(this.phase==='in'){
        let color=(this.target[i]&240)|this.rowColors[i];
        if((this.target[i]&15)>=this.level)color++;
        this.rowColors[i]=color&255;
      }else if(this.rowColors[i]&15)this.rowColors[i]--;
    }
    if(this.phase==='in'){
      if(++this.level>=16){this.phase=this.message===6?'success':'hold';this.age=0;}
    }else if(--this.level<0){
      if(this.special){this.special=false;this.load(1);}
      else if(this.message===5)this.demoRequested=true;
      else this.load(this.message+1);
    }
  }
}

export async function prepareEscape(data){
  const packed=Uint8Array.from(atob(data.atlasGzip),c=>c.charCodeAt(0));
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const atlas=new Uint8Array(await new Response(stream).arrayBuffer());
  if(atlas.length!==data.atlasImages*320*240)throw new Error('Invalid original escape graphics');
  return{...data,atlas};
}
export class EscapeScene {
  constructor(data){this.data=data;this.frame=0;this.done=false;this.pixels=new Uint8Array(320*240);}
  tick(){
    if(this.done)return;
    const index=this.data.frames[this.frame++];
    this.pixels=this.data.atlas.subarray(index*76800,(index+1)*76800);
    this.done=this.frame>=this.data.frames.length;
  }
}
