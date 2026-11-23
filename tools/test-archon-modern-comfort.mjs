import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
for(const name of ['assets/rules.js','assets/sprites.js','assets/mechanics.js','arena.js','board-ai.js','engine.js'])vm.runInThisContext(fs.readFileSync(path.join(root,'archon-modern/runtime',name),'utf8'),{filename:name});
const {ModernGame,obstacles,feet,DIFFICULTIES}=await import('../archon-modern/comfort.mjs');
function duel({difficulty='easy',mode='two',type=7,enemyType=15,humanSide='light',cells=new Uint8Array(240)}={}){
 let seed=37;const game=new ModernGame({difficulty,mode,humanSide,randomByte:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24)});
 const a=game.at(1,4),b=game.at(7,4);a.type=type;b.type=enemyType;a.health=game.rules.units[type].hp;b.health=game.rules.units[enemyType].hp;
 game.startArena(a,b,{cells});game.phase='arena';const n=game.arena.native;n.background=0;n.colors=[12,4,8];
 return{game,n,f:n.fighters[0],enemy:n.fighters[1]};
}
const index=6*20+8,cells=new Uint8Array(240);cells[index]=2;
{
 const {n,f}=duel({cells});f.x=110;f.by=123;
 for(let i=0;i<20;i++){const x=f.x,y=f.y;n.step([{x:1,y:0,fire:false}]);assert([0,2].includes(f.x-x));assert.equal(f.y,y);assert(Number.isInteger(f.hx)&&Number.isInteger(f.by));}
 assert.equal(f.x,126,'Rounded foot collider stops before the stone, with no Atari grid snap');
 for(let i=0;i<25;i++){n.step([{x:1,y:-1,fire:false}]);const p=feet(f),rock=obstacles(n)[0];assert(Math.hypot(p.x-rock.x,p.y-rock.y)>=p.r+rock.r-.001);}
 assert(f.x>136&&feet(f).y<123,'A blocked horizontal axis must not prevent sliding along the vertical axis');
 console.log('PASS predictive round-foot collision, axis sliding, sweep and integer native coordinates.');
}
{
 const {n,f}=duel({cells});n.colors[0]=2;n.clock=255;f.x=136;f.by=123;
 n.step([{x:1,y:0,fire:false}]);assert.equal(n.colors[0],4);assert(n.modern.actorState[0].grace.has(index));assert.equal(f.x,138);assert.equal(f.by,123);
 for(let i=0;i<12;i++)n.step([{x:1,y:0,fire:false}]);assert(!n.modern.actorState[0].grace.has(index));
 for(let i=0;i<25;i++)n.step([{x:-1,y:0,fire:false}]);assert(f.x>=146,'After leaving a newly solid rock, returning through it must be blocked');assert.equal(f.by,123);
 console.log('PASS colour cycle 256 materialisation under a fighter: leave without teleport, then no re-entry.');
}
{
 const {n,f}=duel({cells});n.colors[0]=2;n.clock=255;f.x=142;f.by=128;
 n.step([{x:1,y:-1,fire:false}]);assert.equal(f.x,144);assert.equal(f.by,128,'The second axis cannot re-enter after the first axis left a materialised stone');assert(!n.modern.actorState[0].grace.has(index));
}
{
 const fast=duel({cells}),slow=duel({cells});fast.n.colors[0]=0;slow.n.colors[0]=2;
 for(const test of [fast,slow]){test.f.x=110;test.f.by=123;for(let i=0;i<25;i++)test.n.step([{x:1,y:0,fire:false}]);}
 assert.equal(fast.f.x,160);assert(slow.f.x>136&&slow.f.x<fast.f.x,'Slow stones remain passable but slow the actor');
 const solid=duel({cells});const p={x:135,y:135,width:2,height:2,bitWidth:2,rows:[128,128]};assert.equal(solid.n.fieldContact(p),1);
 solid.n.cells[1]=196;assert.equal(solid.n.fieldContact({...p,x:16,y:32})&8,8);assert.equal(solid.n.collisionClass(8,true),255);
 console.log('PASS ghost/slow/solid states and matching round weapon contact; native border geometry is retained.');
}
for(const difficulty of Object.keys(DIFFICULTIES)){
 const {n,f}=duel({mode:'solo',difficulty}),seen=[];
 n.computer=function(i){seen.push(this.fighters[1-i].hx);};n.actorStep=function(i){if(i===1)n.ai(i);};
 const delay=DIFFICULTIES[difficulty].latency;
 for(let i=0;i<delay+5;i++){f.hx=80+i;n.step([]);assert.equal(seen.at(-1),80+Math.max(0,i-delay));}
 if(!delay){assert.equal(n.ai,ArchonArena.Arena.prototype.ai);assert.equal(n.aimAxis,ArchonArena.Arena.prototype.aimAxis);assert.equal(n.startWeapon,ArchonArena.Arena.prototype.startWeapon);}
 assert.equal(f.hx,80+delay+4,'Historical perception must not mutate the real player');
 console.log(`PASS ${difficulty}: exact ${delay}-tick AI perception latency and original AI fast path.`);
}
for(let type=0;type<20;type++){
 const {n,enemy}=duel({mode:'solo',enemyType:type});
 const picture=n.picture(enemy);assert.deepEqual(picture,ArchonArena.Arena.prototype.picture.call(n,enemy),'Unit hit silhouette must stay native');
 const hp=enemy.hp,damage=enemy.spec.damage,reload=enemy.spec.reload;n.startWeapon(1);const allowed=n.modern.actorState[1].nextShot;
 n.endWeapon(enemy);enemy.cooldown=0;enemy.firing=false;n.aimAxis(enemy,'x',-1);assert.equal(enemy.firing,false,`Early AI attack ${type}`);
 n.clock=allowed;n.aimAxis(enemy,'x',-1);assert.equal(enemy.firing,true,`Attack after rest ${type}`);
 assert.equal(enemy.hp,hp);assert.equal(enemy.spec.damage,damage);assert.equal(enemy.spec.reload,reload);
}
console.log('PASS all 20 types (including Phoenix/Banshee): AI rest applies without changing health, damage, native reload or unit hit masks.');
for(const humanSide of ['light','dark']){
 const {n}=duel({mode:'solo',humanSide,cells});const human=n.fighters[humanSide==='light'?0:1],ai=n.fighters[humanSide==='light'?1:0];
 for(const f of [human,ai]){f.x=110;f.by=123;f.moving=false;n.moveAxis(f,'x',1);assert.equal(f.x,112);}
}
console.log('PASS both factions and both input ownerships use the same movement collider.');
let simulations=0,updates=0;
for(const difficulty of Object.keys(DIFFICULTIES))for(let type=0;type<20;type++)for(const humanSide of ['light','dark']){
 let seed=17+type;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24);
 const field=ArchonArena.field(random),{n}=duel({mode:'solo',difficulty,type,enemyType:(type+8)%16,humanSide,cells:field});
 for(let tick=0;tick<900&&!n.finished;tick++){
  const old=n.fighters.map(f=>({hp:f.hp,hx:f.hx,by:f.by})),phase=Math.floor(tick/31)%8,directions=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]],direction=directions[phase];
  const input={x:direction[0],y:direction[1],fire:tick%79<18},inputs=humanSide==='light'?[input,null]:[null,input];n.step(inputs);updates++;
  for(let i=0;i<2;i++){const f=n.fighters[i];if(!f.hp)continue;assert(Number.isInteger(f.hx)&&Number.isInteger(f.by));assert(f.hx>=56&&f.hx<=192&&f.by>=35&&f.by<=204);if(old[i].hp){assert(Math.abs(f.hx-old[i].hx)<=1,'No horizontal snap');assert(Math.abs(f.by-old[i].by)<=1,'No vertical snap');}}
 }simulations++;
}
console.log(`PASS ${simulations} seeded combats / ${updates} updates across 20 types, 3 difficulties and both human factions: bounded positions, integer coordinates and no obstacle snaps.`);
