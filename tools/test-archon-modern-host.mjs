// Real compiled frontend + real native game in a small DOM/Canvas host.
// Complements (does not substitute for) the visible Edge playthrough.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dir=path.join(root,'archon-modern');
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
async function host(language){
 const stats={draws:0,weapon:0,errors:[],audio:[],music:[]};
 class Classes{constructor(){this.values=new Set();}add(...names){names.forEach(n=>this.values.add(n));}remove(...names){names.forEach(n=>this.values.delete(n));}contains(n){return this.values.has(n);}toggle(n,force){const value=force??!this.contains(n);value?this.add(n):this.remove(n);return value;}}
 const context=new Proxy({measureText:text=>({width:String(text).length*10})},{get(target,key){if(key in target)return target[key];return(...args)=>{if(key==='drawImage'){assert(args[0],'Missing artwork');assert(args.slice(1).every(Number.isFinite),'Invalid draw geometry');stats.draws++;}if(key==='fillText')assert.notEqual(args[0],undefined,'Undefined label');};},set(target,key,value){target[key]=value;return true;}});
 class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.listeners={};this.children=[];this.childNodes=[];this.classList=new Classes();this.dataset={};this.style={};this.attributes={};this.textContent='';this.hidden=false;this.value='';this.options=[];this.width=1152;this.height=1152;}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}fire(name,event={}){event.target??=this;event.preventDefault??=()=>{};event.stopPropagation??=()=>{};for(const fn of this.listeners[name]??[])fn(event);}
  append(...nodes){for(const node of nodes){if(node.parentNode)node.parentNode.children=node.parentNode.children.filter(child=>child!==node);node.parentNode=this;this.children.push(node);}}appendChild(node){this.append(node);return node;}replaceChildren(...nodes){for(const old of this.children)old.parentNode=null;this.children=[];this.append(...nodes);}setAttribute(k,v){this.attributes[k]=v;}getAttribute(k){return this.attributes[k];}hasAttribute(k){return k in this.attributes;}
  focus(){}blur(){}getContext(){return context;}getBoundingClientRect(){return{left:100,top:100,width:576,height:576*this.height/this.width};}
 }
 const nodes=new Map();for(const match of html.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const n=new Element(match[1]);n.disabled=/\bdisabled\b/.test(match[0]);n.hidden=/\bhidden\b/.test(match[0]);nodes.set(match[2],n);}
 nodes.get('sidebar').append(nodes.get('magic-panel'));
 const translations=[...html.matchAll(/data-t="([^"]+)"/g)].map(m=>{const n=new Element();n.dataset.t=m[1];return n;});
 const panel=new Element(),brand=new Element('a'),classic=new Element('a'),document=new Element();brand.setAttribute('href','index.html');
 const viewport={width:1920,height:900};nodes.get('screen').getBoundingClientRect=()=>({left:0,top:0,width:panel.classList.contains('is-fullscreen')?viewport.width:576,height:panel.classList.contains('is-fullscreen')?viewport.height:345.6});
 document.documentElement=new Element('html');document.body=new Element('body');document.baseURI=new URL('file://'+dir+'/index.html').href;
 document.getElementById=id=>{assert(nodes.has(id),'Missing DOM id '+id);return nodes.get(id);};document.querySelector=q=>({'.game-panel':panel,'.brand':brand,'a.brand':brand,'.classic-link':classic})[q]??null;
 document.querySelectorAll=q=>q==='[data-t]'?translations:[];document.createElement=tag=>new Element(tag);document.createTextNode=value=>({textContent:value});
 for(const [id,values]of [['mode',['light','dark','two']],['first-side',['light','dark']],['difficulty',['easy','normal','original']]]){const n=nodes.get(id);n.options=values.map(value=>({value}));n.value=values[0];}
 let callback=null,now=0,seed=37;const store=new Map(),math=Object.create(Math);math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 class Image{set src(value){const file=fileURLToPath(value);const data=fs.readFileSync(file);assert.equal(data.subarray(1,4).toString(),'PNG');this.width=data.readUInt32BE(16);this.height=data.readUInt32BE(20);queueMicrotask(()=>this.onload());}}
 class MusicAudio{constructor(src){this.src=src;this.paused=true;this.playCount=0;this.volume=1;stats.music.push(this);}play(){this.paused=false;this.playCount++;return Promise.resolve();}pause(){this.paused=true;this.onpause?.();}}
 class Audio{constructor(options){this.assets=options.assets;this.preview=false;stats.audio.push(this);}unlock(){}sync(){}event(event){stats.weapon+=event.type==='weapon';}togglePreview(){this.preview=!this.preview;}}
 const scope=vm.createContext({document,Image,Math:math,Audio:MusicAudio,ArchonAudio:Audio,URL,URLSearchParams,location:{search:language==='en'?'?lang=en':''},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},navigator:{getGamepads:()=>[]},requestAnimationFrame:fn=>{callback=fn;},console:{log(){},error:error=>stats.errors.push(error)},setTimeout,clearTimeout,queueMicrotask});
 scope.window=scope;scope.addEventListener=(name,fn)=>document.addEventListener('window:'+name,fn);
 for(const file of ['runtime/i18n.js','runtime/assets/rules.js','runtime/assets/sprites.js','runtime/assets/mechanics.js','runtime/assets/audio.js','runtime/arena.js','runtime/board-ai.js','runtime/engine.js','assets/art.js'])vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),scope,{filename:file});
 await vm.runInContext(fs.readFileSync(path.join(dir,'game.js'),'utf8'),scope,{filename:'game.js'});
 assert.deepEqual(stats.errors,[]);assert(scope.archonModernDebug.loaded);assert.equal(scope.archonModernDebug.renderer.art.units.size,20);assert.equal(scope.archonModernDebug.renderer.art.portraits.size,20);
 assert.equal(stats.audio[0].assets.title,'runtime/'+scope.ARCHON_AUDIO.title);assert.equal(stats.audio[0].assets.result,'runtime/'+scope.ARCHON_AUDIO.result);
 assert.equal(stats.music.length,1);assert.equal(stats.music[0].src,'runtime/'+scope.ARCHON_AUDIO.title);assert.equal(stats.music[0].playCount,0,'Soundtrack must not autoplay');
 const list=nodes.get('bestiary');assert.equal(list.children.length,8);nodes.get('army-dark').fire('click');assert.equal(list.children.length,8);assert.equal(nodes.get('army-dark').attributes['aria-pressed'],'true');nodes.get('army-elemental').fire('click');assert.equal(list.children.length,4);assert.equal(list.children[0].children[1].children[0].textContent,language==='en'?'Air elemental':'Vzdušný elementál');assert.equal(list.children[0].children[1].children[1].textContent,language==='en'?'12 health · attack 5':'12 životů · útok 5');assert(list.children[0].children[1].children[2].textContent.length>25);nodes.get('army-light').fire('click');assert.equal(list.children.length,8);
 nodes.get('music-preview').fire('click');await Promise.resolve();assert.equal(stats.music[0].paused,false);assert.equal(nodes.get('music-toggle').attributes['aria-pressed'],'true');nodes.get('music-volume').value='60';nodes.get('music-volume').fire('input');assert.equal(stats.music[0].volume,.6);

 const advance=(ticks=1)=>{for(let i=0;i<ticks;i++){now+=1000/scope.ArchonEngine.HZ;callback(now);}};
 const click=(x,y)=>nodes.get('game').fire('pointerdown',{clientX:100+(72+(x+.5)*112)/2,clientY:100+(72+(y+.5)*112)/2,button:0});
 const key=(code,down=true)=>document.fire(down?'keydown':'keyup',{code,repeat:false,target:nodes.get('game')});
 nodes.get('mode').value='two';nodes.get('start').fire('click');advance();
 const game=scope.archonModernDebug.game;assert.equal(game.mode,'two');assert.equal(game.liveUnits.length,36);assert.equal(nodes.get('overlay').hidden,true);
 for(const [x,y,toX,toY]of [[1,4,3,4],[7,4,5,4],[3,4,5,4]]){
  click(x,y);click(toX,toY);assert(scope.archonModernDebug.boardMotion.busy);const moving=game.at(x,y),tick=game.totalTicks;advance(5);assert.equal(game.totalTicks,tick,'Native simulation waits for board movement');assert.equal(game.at(x,y),moving);assert(nodes.get('cancel').disabled);assert(nodes.get('spell-list').children.every(b=>b.disabled));
  click(0,0);assert.equal(game.cursor.x,toX,'Pointer actions cannot queue another move');key('Space');key('Space',false);
  if(x===1){const position=scope.archonModernDebug.boardMotion.visual.x;key('KeyP');advance(20);assert.equal(scope.archonModernDebug.boardMotion.visual.x,position,'Pause freezes walking too');nodes.get('start').fire('click');}
  advance(25);assert(!scope.archonModernDebug.boardMotion.busy);
 }
 assert.equal(game.phase,'arena-intro');assert.equal(nodes.get('game').width,1920);assert.equal(nodes.get('game').height,900);assert(nodes.get('screen').classList.contains('battle-mode'));advance(50);assert(stats.music[0].volume<.24&&stats.music[0].volume>.22,'Music ducks in the arena without stopping');assert(panel.classList.contains('is-fullscreen'),'Duel must automatically expand without a user gesture');assert.equal(nodes.get('arena-legend').hidden,false);assert(!nodes.has('overview'),'Removed overview must not occupy the sidebar');
 advance(77);assert.equal(game.phase,'arena');const light=game.arena.fighters[0],before=light.x;
 const originalPosition=[light.hx,light.by],originalTick=game.totalTicks;viewport.width=2560;viewport.height=1440;callback(now);assert.equal(nodes.get('game').width,2560);assert.equal(nodes.get('game').height,1440);assert.equal(game.totalTicks,originalTick);assert.deepEqual([light.hx,light.by],originalPosition,'Viewport resize changes presentation only');
 key('ArrowRight');advance(14);key('ArrowRight',false);assert(light.x>before,'Frontend arrows must move the real native fighter');
 key('Space');key('ArrowRight');advance(8);key('Space',false);key('ArrowRight',false);assert(stats.weapon>0,'Native weapon events must reach audio');
 key('KeyP');advance();assert(scope.archonModernDebug.paused);const tick=game.totalTicks;advance(20);assert.equal(game.totalTicks,tick);nodes.get('start').fire('click');advance(2);assert(game.totalTicks>tick);
 key('ArrowRight');advance(2);document.fire('window:blur');assert(scope.archonModernDebug.paused);nodes.get('start').fire('click');advance(2);const stopped=light.x;advance(12);assert.equal(light.x,stopped,'Blur must clear held movement');
 game.arena.fighters[1].hp=0;game.resolveArena();advance(116);assert.equal(game.phase,'board');assert.equal(nodes.get('game').width,1152);assert.equal(nodes.get('game').height,1152);assert(!panel.classList.contains('is-fullscreen'),'Completed fight restores the board automatically');assert.equal(nodes.get('arena-legend').hidden,true);advance(50);assert(Math.abs(stats.music[0].volume-.6)<.002,'Music returns to the selected volume on the board');nodes.get('music-toggle').fire('click');assert(stats.music[0].paused);nodes.get('music-toggle').fire('click');await Promise.resolve();nodes.get('mute').fire('click');assert.equal(stats.music[0].muted,true);nodes.get('mute').fire('click');assert.equal(stats.music[0].muted,false);
 nodes.get('menu').fire('click');assert(!panel.classList.contains('is-fullscreen'),'Returning from combat restores the board view');nodes.get('start').fire('click');advance();let fresh=scope.archonModernDebug.game;
 const buttons=nodes.get('spell-list').children;assert.equal(buttons.length,7);assert.equal(buttons[5].disabled,true,'Revive disabled until a piece dies');
 buttons[0].fire('click');assert.equal(fresh.spell.key,'teleport');nodes.get('cancel').fire('click');assert.equal(fresh.spell,null);
 buttons[2].fire('click');advance();assert(fresh.usedSpells.light.has('shiftTime'));assert.equal(fresh.turn,'dark');assert.equal(fresh.turnNumber,2);
 nodes.get('menu').fire('click');nodes.get('start').fire('click');advance();fresh=scope.archonModernDebug.game;
 key('KeyF');advance();assert(panel.classList.contains('is-fullscreen'));
 assert(nodes.get('fullscreen-spells').hidden,'Ordinary pieces do not open the mage panel');
 click(0,4);advance();assert.equal(fresh.selectedUnit.type,1);assert.equal(nodes.get('fullscreen-spells').hidden,false);assert.equal(nodes.get('magic-panel').parentNode,nodes.get('fullscreen-spells'));assert.equal(nodes.get('fullscreen-spells').style.width,'280px');assert.equal(nodes.get('screen').style.paddingLeft,'0px','Wide view uses the existing left gutter');
 viewport.width=390;viewport.height=630;callback(now);assert.equal(nodes.get('fullscreen-spells').style.width,'144px');assert.equal(nodes.get('screen').style.paddingLeft,'168px','Narrow view reserves space outside the board');viewport.width=1920;viewport.height=900;callback(now);assert.equal(nodes.get('screen').style.paddingLeft,'0px');
 const spellsBefore=buttons.slice();fresh.cursor={x:2,y:4};advance();
 document.fire('keydown',{code:'Space',repeat:false,target:buttons[0]});advance();document.fire('keyup',{code:'Space',target:buttons[0]});assert.equal(fresh.spell,null);assert.equal(scope.archonModernDebug.boardMotion.busy,false,'Space on a focused button must not also move the selected mage');assert.equal(fresh.selectedUnit.type,1);
 buttons[0].fire('click');advance();assert.equal(fresh.spell.key,'teleport');assert.equal(nodes.get('fullscreen-spells').hidden,false);assert.equal(nodes.get('fullscreen-spell-message').textContent,scope.AtariI18n.t(fresh.message));
 key('KeyF');advance();assert(!panel.classList.contains('is-fullscreen'));assert.equal(nodes.get('magic-panel').parentNode,nodes.get('sidebar'));assert.equal(fresh.spell.key,'teleport','Leaving fullscreen must preserve the staged spell');assert.equal(nodes.get('screen').style.paddingLeft,'');
 key('KeyF');advance();assert.equal(nodes.get('magic-panel').parentNode,nodes.get('fullscreen-spells'));assert.deepEqual(buttons,spellsBefore,'Reuse the same seven spell buttons, not copies');
 nodes.get('cancel').fire('click');advance();assert.equal(fresh.spell,null);assert(nodes.get('fullscreen-spells').hidden);
 const dead=fresh.at(1,4);dead.alive=false;click(0,4);advance();assert.equal(buttons[5].disabled,false);buttons[5].fire('click');advance();assert.equal(nodes.get('revive-list').hidden,false);assert(nodes.get('revive-options').children.length>0,'Revive choices remain inside the same fullscreen panel');nodes.get('revive-options').children[0].fire('click');advance();assert.equal(fresh.spell.stage,1);assert.equal(nodes.get('fullscreen-spells').hidden,false);
 nodes.get('pause').fire('click');advance();assert(nodes.get('fullscreen-spells').hidden);nodes.get('start').fire('click');advance();assert.equal(nodes.get('fullscreen-spells').hidden,false);
 click(1,4);advance();assert(dead.alive);assert(fresh.usedSpells.light.has('revive'));assert(panel.classList.contains('is-fullscreen'),'Complete Revive without leaving fullscreen');assert(nodes.get('fullscreen-spells').hidden);
 click(8,4);advance();assert.equal(fresh.selectedUnit.type,9);assert.equal(nodes.get('fullscreen-spells').hidden,false,'Dark mage has the same fullscreen controls');assert.equal(buttons[5].classList.contains('used'),false,'Each side keeps its own used spells');buttons[2].fire('click');advance();assert(nodes.get('fullscreen-spells').hidden,'Casting an immediate spell closes the mage panel for the next turn');assert(fresh.usedSpells.dark.has('shiftTime'));assert(panel.classList.contains('is-fullscreen'));
 click(0,4);advance();assert.equal(buttons[5].classList.contains('used'),true);assert.equal(buttons[2].classList.contains('used'),false);key('KeyF');advance();assert(!panel.classList.contains('is-fullscreen'));
 nodes.get('menu').fire('click');nodes.get('mode').value='dark';nodes.get('start').fire('click');advance(180);assert.equal(scope.archonModernDebug.game.humanSide,'dark');assert.equal(scope.archonModernDebug.game.difficulty,'easy');assert(scope.archonModernDebug.game.turnNumber>=2||scope.archonModernDebug.game.arena,'Native AI must make the first Light move or summon an arena opponent');
 assert(stats.draws>500);assert.deepEqual(stats.errors,[]);assert.equal(nodes.get('language').textContent,language==='en'?'CZ':'EN');
 console.log(`PASS ${language}: actual bundle/artwork/native duel, walking pause/input/resize, combat controls/fullscreen return, fullscreen mage spells and full Revive without exiting, used spells per side, focused-button Space, narrow/wide dock layout, Dark solo AI, guide tabs and soundtrack controls/ducking.`);
}
await host('cs');await host('en');
