// User-authorised modern rules, separate from the unchanged Atari-derived core.
export const DIFFICULTIES=Object.freeze({
 easy:Object.freeze({latency:28,reaction:12,rest:35}),
 normal:Object.freeze({latency:12,reaction:6,rest:12}),
 original:Object.freeze({latency:0,reaction:0,rest:0}),
});
export const ROCK_SHAPES=Object.freeze([null,{x:6,y:6,r:5.5},{x:8,y:8,r:5.5},{x:10,y:10,r:5.5}]);
export function obstacleClass(n,value){
 if(value>>>6===3)return 255;
 const delta=Math.abs(n.background-n.colors[value>>>6]);return delta===0?0:delta===2?64:128;
}
export function obstacles(n){
 const out=[];for(let index=0;index<n.cells.length;index++){
  const value=n.cells[index],shape=ROCK_SHAPES[value&63];if(!value||!shape||value>>>6===3)continue;
  out.push({index,value,x:(index%20)*16+shape.x,y:32+Math.floor(index/20)*16+shape.y,r:shape.r,kind:obstacleClass(n,value)});
 }return out;
}
export function feet(f,hx=f.hx,by=f.by){return{x:(hx-48)*2+8,y:by+13,r:3.5};}
const touches=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r-.001;

export function installComfort(n,difficulty='easy'){
 if(n.modern)return n;
 const config=DIFFICULTIES[difficulty]??DIFFICULTIES.easy;
 const original={step:n.step,actorStep:n.actorStep,moveAxis:n.moveAxis,ai:n.ai,aimAxis:n.aimAxis,startWeapon:n.startWeapon,fieldContact:n.fieldContact};
 const actorState=n.fighters.map(()=>({grace:new Set(),solid:new Set(),nextShot:0}));
 const history=[];let currentObstacles=obstacles(n);
 n.modern={difficulty:DIFFICULTIES[difficulty]?difficulty:'easy',config,actorState,history,get obstacles(){return currentObstacles;}};
 function updateGrace(i){
  const state=actorState[i],position=feet(n.fighters[i]),solid=new Set();
  for(const rock of currentObstacles)if(rock.kind>=128){
   solid.add(rock.index);
   if(touches(position,rock)&&!state.solid.has(rock.index))state.grace.add(rock.index);
   if(!touches(position,rock))state.grace.delete(rock.index);
  }
  for(const index of state.grace)if(!solid.has(index))state.grace.delete(index);
  state.solid=solid;
 }
 n.fieldContact=function(p){
  // Keep the original border geometry, and test weapon pixels against the same
  // rounded rocks the player sees. Unit-vs-weapon masks/picture() stay native.
  let bits=original.fieldContact.call(n,p)&8;if(!p)return bits;
  for(const rock of currentObstacles){
   if(p.x>=rock.x+rock.r||p.x+p.width<=rock.x-rock.r||p.y>=rock.y+rock.r||p.y+p.height<=rock.y-rock.r)continue;
   let hit=false;
   for(let y=0;y<p.rows.length&&!hit;y++)for(let bit=0;bit<8&&!hit;bit++)if(p.rows[y]&(128>>bit)){
    for(let x=0;x<p.bitWidth;x++)if(Math.hypot(p.x+bit*p.bitWidth+x+.5-rock.x,p.y+y+.5-rock.y)<=rock.r){hit=true;break;}
   }
   if(hit)bits|=1<<(rock.value>>>6);
  }return bits;
 };
 n.collisionClass=function(bits,weapon=false){
  if(weapon&&(bits&8))return 255;let result=0;
  for(let color=0;color<3;color++)if(bits&(1<<color))result=Math.max(result,obstacleClass(n,1|(color<<6)));
  return result;
 };
 n.moveAxis=function(f,axis,direction){
  const hx=f.hx,by=f.by,wasMoving=f.moving,index=n.fighters.indexOf(f),state=actorState[index];
  original.moveAxis.call(n,f,axis,direction);
  const dx=f.hx-hx,dy=f.by-by,steps=Math.max(Math.abs(dx*2),Math.abs(dy));
  for(let step=1;step<=steps;step++){
   const point=feet(f,hx+dx*step/steps,by+dy*step/steps);
   if(currentObstacles.some(rock=>rock.kind>=128&&!state.grace.has(rock.index)&&touches(point,rock))){f.hx=hx;f.by=by;break;}
  }
  f.moving=wasMoving||f.hx!==hx||f.by!==by;
  for(const id of state.grace){const rock=currentObstacles.find(rock=>rock.index===id);if(!rock||!touches(feet(f),rock))state.grace.delete(id);}
  // Clear completed native AI movement plans at an actual collision, so its
  // next decision can choose another route instead of pushing for eight ticks.
  if(f.hx===hx&&f.by===by&&n.game.mode==='solo'&&f.side!==n.game.humanSide){if(axis==='x')f.aiHorizontal=0;else f.aiVertical=0;}
 };
 n.actorStep=function(i,input){
  // cycleColors() runs after captureContacts(); use the current colour here.
  currentObstacles=obstacles(n);updateGrace(i);
  const f=n.fighters[i],point=feet(f);
  f.terrainContact=currentObstacles.some(rock=>rock.kind===64&&touches(point,rock))?64:0;
  return original.actorStep.call(n,i,input);
 };
 const isAI=f=>n.game.mode==='solo'&&f.side!==n.game.humanSide;
 if(config.latency){
  for(const f of n.fighters)if(isAI(f))f.aiReaction+=config.reaction;
  n.ai=function(i){
   const facade=Object.create(n);facade.fighters=n.fighters.slice();
   facade.fighters[1-i]=history[0]?.[1-i]??n.fighters[1-i];
   return original.ai.call(facade,i);
  };
  n.aimAxis=function(f,axis,direction){
   if(isAI(f)&&n.clock<actorState[n.fighters.indexOf(f)].nextShot)return;
   return original.aimAxis.call(n,f,axis,direction);
  };
  n.startWeapon=function(i){
   const f=n.fighters[i];original.startWeapon.call(n,i);
   if(isAI(f))actorState[i].nextShot=n.clock+f.spec.reload+config.rest;
  };
 }
 n.step=function(inputs){
  history.push(n.fighters.map(f=>({hx:f.hx,by:f.by,cooldown:f.cooldown,aiRange:f.aiRange,weapon:{active:f.weapon.active}})));
  while(history.length>config.latency+1)history.shift();
  currentObstacles=obstacles(n);return original.step.call(n,inputs);
 };
 return n;
}
export class ModernGame extends globalThis.ArchonEngine.Game{
 constructor(options={}){super(options);this.difficulty=DIFFICULTIES[options.difficulty]?options.difficulty:'easy';}
 startArena(...args){super.startArena(...args);installComfort(this.arena.native,this.difficulty);}
}
