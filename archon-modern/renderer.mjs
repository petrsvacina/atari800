import {BOARD,cellCenter} from './coordinates.mjs';
import {ROCK_SHAPES,obstacleClass} from './comfort.mjs';
import {ARENA_VIEW,energyMeter} from './arena-layout.mjs';

const colors={light:'#f6d89a',dark:'#c5a0ee'};
const imageFile=(file,retried=false)=>new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>retried?reject(new Error('Image could not be loaded: '+file)):imageFile(file+(file.includes('?')?'&':'?')+'retry=1',true).then(resolve,reject);
  image.src=new URL(file,document.baseURI).href;
});
export async function loadArt(progress=()=>{}){
  const data=globalThis.ARCHON_MODERN_ART;
  if(!data?.units||data.units.length!==20)throw new Error('Chybí úplná sada grafiky Archonu. Spusť tools/build_archon_modern.py.');
  let loaded=0;const total=data.units.length+data.scenery.portraits.length+1;
  const version=entry=>entry.file+(entry.sha256?'?v='+entry.sha256.slice(0,12):'');
  const read=async file=>{const image=await imageFile(file);progress(++loaded,total);return image;};
  const units=new Map(),portraits=new Map();
  await Promise.all([
    ...data.units.map(async entry=>units.set(entry.id,{...entry,image:await read('assets/units/'+version(entry))})),
    ...data.scenery.portraits.map(async entry=>portraits.set(entry.id,await read('assets/scenery/'+version(entry)))),
  ]);
  const floor=await read('assets/scenery/'+version(data.scenery.arenaFloor));
  return{units,portraits,floor};
}

function surface(width,height){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;return canvas;}
function hash(x,y,seed=0){let value=Math.imul(x+seed*13,374761393)^Math.imul(y+seed*7,668265263);value=Math.imul(value^(value>>>13),1274126177);return(value^(value>>>16))>>>0;}
function shade(rgb,amount){return'#'+rgb.map(v=>Math.max(0,Math.min(255,v+amount)).toString(16).padStart(2,'0')).join('');}
function stone(kind,light){
  const canvas=surface(112,112),ctx=canvas.getContext('2d');
  const rgb=kind==='light'?[174,164,146]:kind==='dark'?[42,42,55]:[38+light*11,39+light*8,60+light*9];
  for(let y=0;y<112;y+=2)for(let x=0;x<112;x+=2){
    ctx.fillStyle=shade(rgb,(hash(x>>1,y>>1,kind==='cycle'?6:3)%21)-10);ctx.fillRect(x,y,2,2);
  }
  ctx.strokeStyle=shade(rgb,29);ctx.lineWidth=2;ctx.strokeRect(2,2,108,108);
  ctx.strokeStyle=shade(rgb,-30);ctx.strokeRect(5,5,103,103);
  const cracks=[[[0,36],[18,38],[25,48],[23,59],[41,68]],[[65,0],[61,22],[73,36],[68,49]],[[112,88],[97,84],[89,71],[77,74]]];
  for(const points of cracks){ctx.beginPath();for(const [i,[x,y]]of points.entries())i?ctx.lineTo(x,y):ctx.moveTo(x,y);ctx.stroke();}
  if(kind==='cycle'){
    ctx.strokeStyle=shade([75+light*10,79+light*9,138+light*9],20);ctx.lineWidth=2;
    for(let i=0;i<9;i++){const x=10+hash(i,0,23)%92,y=12+hash(i,1,23)%88;ctx.fillStyle='#a6b6df65';ctx.fillRect(x,y,2,2);}
    ctx.beginPath();ctx.moveTo(20,93);ctx.lineTo(39,75);ctx.lineTo(31,56);ctx.lineTo(55,37);ctx.lineTo(70,43);ctx.lineTo(94,17);ctx.stroke();
  }
  return canvas;
}
function text(ctx,value,x,y,size=20,color='#dfd1b9',align='center'){
  ctx.font=`500 ${size}px Georgia,serif`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(value,x,y);
}
function sigil(ctx,x,y,size=34,alpha=1){
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.strokeStyle='#e9bdff';ctx.lineWidth=3;
  ctx.shadowColor='#a76eff';ctx.shadowBlur=16;ctx.beginPath();ctx.arc(0,0,size*.56,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,r=i&1?size*.24:size;const xx=Math.cos(a)*r,yy=Math.sin(a)*r;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.closePath();ctx.stroke();
  ctx.fillStyle='#ffe6ff';ctx.fillRect(-3,-3,6,6);ctx.restore();
}

export class Renderer{
  constructor(art){this.art=art;this.tiles=new Map();this.obstacles=new Map();}
  tile(kind,light){const key=kind+light;if(!this.tiles.has(key))this.tiles.set(key,stone(kind,light));return this.tiles.get(key);}
  icon(ctx,type,frame,mirror,x,y,width,height,fit=false){
    const unit=this.art.units.get(type);if(!unit)return;
    const cell=unit.cell??128,index=Math.min(unit.frames-1,Math.max(0,frame));
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.translate(x+(mirror?width:0),y);if(mirror)ctx.scale(-1,1);
    if(fit&&unit.bounds){const [left,top,w,h]=unit.bounds,scale=Math.min(width/w,height/h);ctx.drawImage(unit.image,index*cell+left,top,w,h,width/2-(unit.anchor[0]-left)*scale,height-(unit.anchor[1]-top)*scale,w*scale,h*scale);}
    else ctx.drawImage(unit.image,index*cell,0,cell,cell,0,0,width,height);ctx.restore();
  }
  portrait(canvas,type){
    const ctx=canvas.getContext('2d'),image=this.art.portraits.get(type);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;
    if(image)ctx.drawImage(image,0,0,canvas.width,canvas.height);
  }
  board(canvas,game,{now=0,interactive=true,motion=null}={}){
    const ctx=canvas.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#100e17';ctx.fillRect(0,0,canvas.width,canvas.height);
    const scale=Math.min(canvas.width/BOARD.width,canvas.height/BOARD.height);
    ctx.setTransform(scale,0,0,scale,(canvas.width-BOARD.width*scale)/2,(canvas.height-BOARD.height*scale)/2);ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#75624b';ctx.fillRect(47,47,1058,1058);ctx.fillStyle='#1f1822';ctx.fillRect(55,55,1042,1042);
    ctx.strokeStyle='#b99a68';ctx.lineWidth=3;ctx.strokeRect(49,49,1054,1054);
    const selected=motion?null:game.selectedUnit,targets=new Set((motion?[]:game.spell?game.spellTargets():selected?game.legalMoves(selected):[]).map(p=>p.x+','+p.y));
    for(let y=0;y<9;y++)for(let x=0;x<9;x++){
      const xx=BOARD.x+x*BOARD.cell,yy=BOARD.y+y*BOARD.cell,kind=game.terrain(x,y);
      ctx.drawImage(this.tile(kind,game.luminosity),xx,yy);
      if(game.isPower(x,y))sigil(ctx,xx+56,yy+56,33,.75+Math.sin(now/1100)*.2);
      if(targets.has(x+','+y)){
        ctx.fillStyle=game.at(x,y)?'#d99e6c32':'#d0c5a516';ctx.fillRect(xx+4,yy+4,104,104);
        ctx.strokeStyle=game.at(x,y)?'#efa36b':'#ecd19b';ctx.lineWidth=3;ctx.strokeRect(xx+5,yy+5,102,102);
        if(!game.at(x,y)){ctx.fillStyle='#f9e0ac';ctx.fillRect(xx+52,yy+52,8,8);}
      }
      const unit=game.at(x,y);
      if(unit&&unit.id!==motion?.unit.id){
        this.icon(ctx,unit.type,0,unit.side==='dark',xx+2,yy-1,108,112);
        if(unit.imprisoned){ctx.strokeStyle='#c9b3e9';ctx.lineWidth=3;for(let i=20;i<110;i+=23){ctx.beginPath();ctx.moveTo(xx+i,yy+8);ctx.lineTo(xx+i,yy+104);ctx.stroke();}}
        const hp=unit.health/game.spec(unit).hp;
        if(hp<1){ctx.fillStyle='#17121c';ctx.fillRect(xx+13,yy+101,86,6);ctx.fillStyle=colors[unit.side];ctx.fillRect(xx+13,yy+101,86*hp,6);}
      }
      if(selected?.x===x&&selected?.y===y){ctx.strokeStyle='#ffe4a8';ctx.lineWidth=4;ctx.strokeRect(xx+2,yy+2,108,108);}
    }
    if(motion){
      const xx=BOARD.x+motion.x*BOARD.cell,yy=BOARD.y+motion.y*BOARD.cell;
      if(motion.glow)sigil(ctx,xx+56,yy+86,25,motion.glow);
      ctx.globalAlpha=motion.alpha;this.icon(ctx,motion.unit.type,motion.frame,motion.mirror,xx+2,yy-1-motion.lift,108,112);ctx.globalAlpha=1;
    }
    for(let i=0;i<9;i++){
      const centre=cellCenter(i,i);text(ctx,String.fromCharCode(65+i),centre.x,27,25);text(ctx,String.fromCharCode(65+i),centre.x,1126,25);
      text(ctx,String(9-i),27,centre.y,25);text(ctx,String(9-i),1127,centre.y,25);
    }
    if(interactive&&!game.aiTurn){const{ x,y}=game.cursor;ctx.strokeStyle='#f5db9c';ctx.lineWidth=3;ctx.setLineDash([12,9]);ctx.strokeRect(BOARD.x+x*112+8,BOARD.y+y*112+8,96,96);ctx.setLineDash([]);}
    ctx.setTransform(1,0,0,1,0,0);
  }
  rock(glyph,kind,border){
    const key=[glyph,kind,border].join(':');if(this.obstacles.has(key))return this.obstacles.get(key);
    const canvas=surface(64,64),ctx=canvas.getContext('2d'),shape=ROCK_SHAPES[glyph];
    if(border||!shape){
      const rows=globalThis.ARCHON_MECHANICS.glyphs[glyph];
      for(let y=0;y<64;y+=2)for(let x=0;x<64;x+=2)if((rows?.[y>>3]??0)&(128>>(x>>3))){ctx.fillStyle=shade([118,112,128],hash(x,y,glyph)%25-12);ctx.fillRect(x,y,2,2);}
    }else{
      const cx=shape.x*4,cy=shape.y*4,r=shape.r*4;
      if(kind===0){
        ctx.strokeStyle='#aeb2df';ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc(cx,cy,r-1,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle='#6d6caa28';ctx.beginPath();ctx.arc(cx,cy,r-2,0,Math.PI*2);ctx.fill();
      }else{
        ctx.fillStyle='#06070ed9';ctx.beginPath();ctx.ellipse(cx+1,cy+5,r,r*.8,0,0,Math.PI*2);ctx.fill();
        const rgb=kind===64?[134,101,57]:[141,150,173];
        for(let y=0;y<64;y+=2)for(let x=0;x<64;x+=2){
          const distance=Math.hypot(x+1-cx,y+1-cy);if(distance>r)continue;
          const rim=distance>r-3,light=(cx-x+cy-y)*.48+(rim?(y<cy?55:-44):0);
          ctx.fillStyle=shade(rgb,Math.round(light)+hash(x,y,glyph)%25-12);ctx.fillRect(x,y,2,2);
        }
        ctx.save();ctx.beginPath();ctx.arc(cx,cy,r-4,0,Math.PI*2);ctx.clip();
        ctx.strokeStyle=kind===64?'#f3c873':'#384055';ctx.lineWidth=kind===64?3:2;
        ctx.beginPath();ctx.moveTo(cx-16,cy-11);ctx.lineTo(cx-3,cy-5);ctx.lineTo(cx-8,cy+9);ctx.lineTo(cx+9,cy+17);ctx.stroke();
        ctx.beginPath();ctx.moveTo(cx+18,cy-16);ctx.lineTo(cx+4,cy-4);ctx.lineTo(cx+12,cy+4);ctx.stroke();ctx.restore();
      }
    }
    this.obstacles.set(key,canvas);return canvas;
  }
  floor(ctx,game,width,height){
    ctx.imageSmoothingEnabled=false;ctx.drawImage(this.art.floor,0,0,width,height);
    const kind=game?.arena?game.terrain(game.arena.square.x,game.arena.square.y):'cycle';
    ctx.fillStyle=kind==='light'?'#11131aac':kind==='dark'?'#0c0d17cb':'#13101fb8';ctx.fillRect(0,0,width,height);
  }
  arena(canvas,game,{now=0}={}){
    const ctx=canvas.getContext('2d'),arena=game.arena,n=arena.native,sx=canvas.width/ARENA_VIEW.width,sy=canvas.height/ARENA_VIEW.height;
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#111019';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.setTransform(sx,0,0,sy,0,-ARENA_VIEW.y*sy);
    ctx.save();ctx.translate(0,32);this.floor(ctx,game,320,192);ctx.restore();
    for(let row=0;row<12;row++)for(let column=0;column<20;column++){
      const value=n.cells[row*20+column];if(!value)continue;
      const border=value>>>6===3,kind=obstacleClass(n,value);
      ctx.globalAlpha=kind===0?.7:1;ctx.drawImage(this.rock(value&63,kind,border),column*16,32+row*16,16,16);
    }
    ctx.globalAlpha=1;
    for(let i=0;i<2;i++){
      const fighter=arena.fighters[i],picture=n.picture(fighter);if(!picture)continue;
      const frame=(globalThis.ARCHON_MECHANICS.frameOffsets[(fighter.dir+(fighter.walkPhase&3))&127]??0)/16;
      ctx.globalAlpha=fighter.hurt&&Math.floor(now/65)%2?.48:1;
      this.icon(ctx,fighter.type,Math.floor(frame),!!(fighter.dir&128),picture.x,picture.y,picture.width,picture.height,true);
    }
    ctx.globalAlpha=1;
    for(const fighter of arena.fighters){
      const picture=n.picture(fighter,true);if(!picture)continue;
      const color=[6,17].includes(fighter.type)?'#ffbc69':fighter.type===19?'#84d6ec':fighter.type===14?'#d4a4fa':colors[fighter.side];
      ctx.fillStyle=color;
      for(let y=0;y<picture.rows.length;y++)for(let bit=0;bit<8;bit++)if(picture.rows[y]&(128>>bit)){
        ctx.fillRect(picture.x+bit*picture.bitWidth,picture.y+y,picture.bitWidth,1);
      }
    }
    for(let i=0;i<2;i++){
      const f=arena.fighters[i],meter=energyMeter(f,i),name=globalThis.AtariI18n?.t(globalThis.ArchonEngine.NAMES[f.unitType])??globalThis.ArchonEngine.NAMES[f.unitType];
      ctx.fillStyle='#090811';ctx.fillRect(meter.x-1,meter.y-1,meter.width+2,meter.height+2);
      ctx.fillStyle='#302936';ctx.fillRect(meter.x,meter.y,meter.width,meter.height);
      ctx.fillStyle=colors[f.side];ctx.fillRect(meter.x,meter.fillY,meter.width,meter.fillHeight);
      ctx.strokeStyle='#ddd3eb55';ctx.lineWidth=.5;
      for(let step=1;step<10;step++){const y=meter.y+meter.height*step/10;ctx.beginPath();ctx.moveTo(meter.x,y);ctx.lineTo(meter.x+meter.width,y);ctx.stroke();}
      ctx.save();ctx.translate(meter.x+meter.width/2,meter.y+meter.height/2);ctx.rotate(-Math.PI/2);
      const label=name+' · '+Math.max(0,f.hp)+' / '+f.maxHP;
      ctx.font='500 5.1px Georgia,serif';const labelWidth=ctx.measureText(label).width+8;
      ctx.fillStyle='#100d18e8';ctx.fillRect(-labelWidth/2,-3.8,labelWidth,7.6);text(ctx,label,0,0,5.1,colors[f.side]);ctx.restore();
    }
    if(game.phase==='arena-intro')this.banner(ctx,globalThis.AtariI18n?.t('SOUBOJ')??'SOUBOJ');
    if(game.phase==='arena-result')this.banner(ctx,globalThis.AtariI18n?.t(arena.resultText)??arena.resultText);
    ctx.setTransform(1,0,0,1,0,0);
  }
  banner(ctx,label){ctx.fillStyle='#110d1bdd';ctx.fillRect(27,108,266,40);text(ctx,label,160,128,9,'#f8dfb1');}
}
