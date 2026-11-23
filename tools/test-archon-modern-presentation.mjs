import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {BoardMotion,boardRoute} from '../archon-modern/board-motion.mjs';
import {ARENA_VIEW,energyMeter,arenaCanvasSize} from '../archon-modern/arena-layout.mjs';
for(const name of ['assets/rules.js','assets/sprites.js','assets/mechanics.js','arena.js','board-ai.js','engine.js'])vm.runInThisContext(fs.readFileSync(new URL('../archon-modern/runtime/'+name,import.meta.url),'utf8'),{filename:name});
const {ModernGame}=await import('../archon-modern/comfort.mjs');
const make=()=>{let seed=37;return new ModernGame({mode:'two',random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)});};
let routes=0;
{
 const game=make();
 for(const unit of game.liveUnits){game.turn=unit.side;for(const target of game.legalMoves(unit)){
  const route=boardRoute(game,unit,target.x,target.y);assert(route);assert.deepEqual(route.points[0],{x:unit.x,y:unit.y});assert.deepEqual(route.points.at(-1),target);
  if(route.mode==='ground'){
   assert(route.points.length-1<=game.spec(unit).move);
   for(let i=1;i<route.points.length;i++){const a=route.points[i-1],b=route.points[i];assert.equal(Math.abs(a.x-b.x)+Math.abs(a.y-b.y),1);if(i<route.points.length-1)assert.equal(game.at(b.x,b.y),null);}
  }routes++;
 }}
 game.turn='light';const route=boardRoute(game,game.at(1,4),2,3);assert.deepEqual(route.points,[{x:1,y:4},{x:2,y:4},{x:2,y:3}]);
 const enemy=game.at(7,4);enemy.x=2;enemy.y=4;assert.equal(boardRoute(game,game.at(1,4),3,4),null,'A ground route must never pass through an enemy');
}
{
 const game=make(),unit=game.at(1,4);let completed=0;const motion=new BoardMotion(game,{onFinish:()=>completed++});game.drainEvents();
 assert.equal(game.move(unit,8,8),false);assert(!motion.busy);assert(game.drainEvents().some(e=>e.type==='notice'));
 assert(game.move(unit,3,4));assert(motion.busy);assert.equal(game.turn,'light');assert.equal(unit.x,1);assert.equal(game.turnNumber,1);
 motion.tick(120);const first=motion.visual;assert(first.x>1&&first.x<2);assert.equal(first.y,4);assert.equal(first.alpha,1);assert(Number.isInteger(first.frame));
 assert.equal(game.move(game.at(1,3),3,3),false,'Never queue a second move');assert.equal(game.drainEvents().length,0);
 motion.tick(249);assert.equal(unit.x,1);motion.tick(1);assert(!motion.busy);assert.equal(unit.x,3);assert.equal(game.turn,'dark');assert.equal(game.turnNumber,2);assert.equal(completed,1);
 const events=game.drainEvents();assert.equal(events.filter(e=>e.type==='move').length,1);assert.equal(events.filter(e=>e.type==='turn').length,1);motion.tick(1000);assert.equal(completed,1);
 motion.dispose();assert.equal(game.move,motion.originalMove);
}
{
 const game=make();game.move(game.at(1,4),3,4);game.move(game.at(7,4),5,4);
 const motion=new BoardMotion(game),attacker=game.at(3,4),defender=game.at(5,4);assert(game.move(attacker,5,4));motion.tick(369);
 assert.equal(game.phase,'board');assert.equal(game.arena,null);assert.equal(defender.alive,true);assert.equal(attacker.x,3);
 motion.tick(1);assert.equal(game.phase,'arena-intro');assert.equal(game.phaseTicks,75);assert.equal(game.arena.attacker,attacker);assert.equal(game.arena.defender,defender);assert(game.arena.native.modern);
}
{
 const game=make(),mage=game.at(0,4),motion=new BoardMotion(game);assert(game.move(mage,2,2));motion.tick(100);assert.equal(motion.visual.x,0);assert.equal(motion.visual.y,4);assert(motion.visual.alpha<1);
 motion.tick(150);assert.equal(motion.visual.x,2);assert.equal(motion.visual.y,2);assert(motion.visual.alpha<1);assert.equal(motion.visual.frame,0);motion.tick(90);assert.equal(mage.x,2);assert.equal(mage.y,2);
}
{
 const game=make(),flyer=game.at(0,5),motion=new BoardMotion(game);assert.equal(game.spec(flyer).mode,'fly');assert(game.move(flyer,3,4));motion.tick(200);assert(motion.visual.lift>0);assert(motion.visual.x>0&&motion.visual.x<3);motion.dispose();assert.equal(flyer.x,0);assert.equal(game.turnNumber,1);
 const reduced=new BoardMotion(game,{reducedMotion:true});assert(game.move(game.at(1,4),3,4));assert(!reduced.busy);assert.equal(game.at(3,4).type,7);
}
{
 const game=make(),motion=new BoardMotion(game);assert(game.move(game.at(1,4),5,6,true));assert.equal(motion.active.route.mode,'teleport');motion.tick(340);assert.equal(game.at(5,6).type,7);
}
for(const index of [0,1])for(const hp of [-2,0,2,5,12]){
 const meter=energyMeter({hp,maxHP:5},index);assert.equal(meter.x,index?308:4);assert.equal(meter.fillY+meter.fillHeight,216);assert(meter.fillHeight>=0&&meter.fillHeight<=176);assert.equal(meter.ratio,Math.max(0,Math.min(1,hp/5)));
}
assert.equal(energyMeter({hp:0,maxHP:0},0).ratio,0);
assert.equal(ARENA_VIEW.y,32);assert.equal(ARENA_VIEW.y+ARENA_VIEW.height,224);
for(const rect of [{width:2880,height:1500},{width:1920,height:900},{width:390,height:600},{width:600,height:260}])for(const dpr of [1,2,3]){
 const size=arenaCanvasSize(rect,dpr);assert(Math.max(size.width,size.height)<=2560);assert(Math.abs(size.width/size.height-rect.width/rect.height)<.01,'Battle canvas must occupy the complete available aspect ratio');
}
console.log(`PASS ${routes} native legal routes, ground corners/blockers, deferred single commits and arena challenges, flight/teleport, no queued moves, reduced motion and disposal; vertical energy bounds and full viewport projection.`);
