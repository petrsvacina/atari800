// Presentation only: commit a legal move after its short board animation.
// The unchanged engine still owns the move, turn, spells and arena creation.
export function boardRoute(game,unit,x,y,forced=false){
 if(!unit?.alive||game.phase!=='board'||unit.side!==game.turn||!game.inBoard(x,y)||game.at(x,y)?.side===unit.side)return null;
 if(!forced&&!game.legalMoves(unit).some(p=>p.x===x&&p.y===y))return null;
 const start={x:unit.x,y:unit.y},end={x,y},mode=forced?'teleport':game.spec(unit).mode;
 if(mode!=='ground')return{mode,points:[start,end]};
 const queue=[{...start,path:[start]}],seen=new Set([start.x+','+start.y]);
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(p.path.length>game.spec(unit).move)continue;
  for(const[dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
   const next={x:p.x+dx,y:p.y+dy},key=next.x+','+next.y;
   if(!game.inBoard(next.x,next.y)||seen.has(key))continue;
   const occupant=game.at(next.x,next.y);if(occupant?.side===unit.side)continue;
   const path=[...p.path,next];if(next.x===x&&next.y===y)return{mode,points:path};
   seen.add(key);if(!occupant)queue.push({...next,path});
  }
 }return null;
}

export class BoardMotion{
 constructor(game,{onFinish=()=>{},reducedMotion=false}={}){
  this.game=game;this.onFinish=onFinish;this.reducedMotion=reducedMotion;this.active=null;this.originalMove=game.move;
  const self=this;
  this.wrappedMove=game.move=function(unit,x,y,forced=false){
   if(self.busy)return false;
   const route=boardRoute(game,unit,x,y,forced);
   if(!route||self.reducedMotion)return self.originalMove.call(game,unit,x,y,forced);
   const distance=route.mode==='ground'?route.points.length-1:Math.hypot(x-unit.x,y-unit.y);
   self.active={unit:{...unit},route,elapsed:0,duration:route.mode==='teleport'?340:Math.max(210,Math.min(780,distance*185)),commit:()=>self.originalMove.call(game,unit,x,y,forced)};
   return true;
  };
 }
 get busy(){return!!this.active;}
 tick(delta){
  const a=this.active;if(!a)return;
  a.elapsed=Math.min(a.duration,a.elapsed+Math.max(0,delta));
  if(a.elapsed>=a.duration){this.active=null;try{a.commit();}finally{this.onFinish();}}
 }
 get visual(){
  const a=this.active;if(!a)return null;
  const p=a.elapsed/a.duration,points=a.route.points,mode=a.route.mode;
  if(mode==='teleport'){
   const position=points[p<.5?0:1];return{unit:a.unit,...position,frame:0,mirror:a.unit.side==='dark',alpha:Math.abs(1-p*2),lift:0,glow:Math.sin(p*Math.PI)};
  }
  const travel=p*(points.length-1),index=Math.min(points.length-2,Math.floor(travel)),from=points[index],to=points[index+1],t=travel-index;
  const dx=to.x-from.x,dy=to.y-from.y,dir=dx?0:dy<0?8:4,phase=Math.floor(a.elapsed/80)&3;
  const frame=(globalThis.ARCHON_MECHANICS.frameOffsets[dir+phase]??0)/16;
  return{unit:a.unit,x:from.x+dx*t,y:from.y+dy*t,frame,mirror:dx?dx<0:a.unit.side==='dark',alpha:1,lift:mode==='fly'?Math.sin(p*Math.PI)*16:Math.abs(Math.sin(a.elapsed/80*Math.PI))*2,glow:0};
 }
 dispose(){this.active=null;if(this.game.move===this.wrappedMove)this.game.move=this.originalMove;}
}
