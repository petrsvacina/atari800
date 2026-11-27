// Real classic frontend and native game; a DOM host complements visual QA.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const dir=new URL('../archon/',import.meta.url),read=name=>fs.readFileSync(new URL(name,dir),'utf8');
async function host(language){
  const ctx=new Proxy({measureText:text=>({width:String(text).length*6})},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
  class Element{
    constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.childNodes=[];this.listeners={};this.attributes={};this.style={};this.options=[];this.value='';this.hidden=false;this.disabled=false;this.textContent='';this.parentNode=null;const classes=new Set();this.classList={add:(...s)=>s.forEach(v=>classes.add(v)),remove:(...s)=>s.forEach(v=>classes.delete(v)),contains:s=>classes.has(s),toggle:(s,value)=>{value??=!classes.has(s);value?classes.add(s):classes.delete(s);return value;}};}
    append(...nodes){for(const node of nodes){if(node.parentNode)node.parentNode.children=node.parentNode.children.filter(n=>n!==node);node.parentNode=this;this.children.push(node);}}
    insertBefore(node,before){if(!before)return this.append(node);assert(this.children.includes(before));if(node.parentNode)node.parentNode.children=node.parentNode.children.filter(n=>n!==node);node.parentNode=this;this.children.splice(this.children.indexOf(before),0,node);}
    replaceChildren(...nodes){for(const child of this.children)child.parentNode=null;this.children=[];this.append(...nodes);}
    addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
    fire(name,event={}){event.target??=this;event.preventDefault??=()=>{};for(const fn of this.listeners[name]??[])fn(event);}
    setAttribute(name,value){this.attributes[name]=value;}getAttribute(name){return this.attributes[name];}hasAttribute(name){return name in this.attributes;}
    set innerHTML(value){this.html=value;if(value.includes('<span>')){this.span=new Element('span');this.span.textContent=value.match(/<span>(.*?)<\/span>/)?.[1]||'';}}get innerHTML(){return this.html||'';}
    querySelector(selector){return selector==='span'?this.span:null;}
    getContext(){return ctx;}focus(){}blur(){}setPointerCapture(){}
  }
  const nodes=new Map();for(const match of read('index.html').matchAll(/<([a-z][a-z0-9-]*)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const n=new Element(match[1]);n.hidden=/\bhidden\b/.test(match[0]);for(const name of ['width','height']){const value=match[0].match(new RegExp('\\b'+name+'="(\\d+)"'));if(value)n[name]=Number(value[1]);}nodes.set(match[2],n);}
  const $=id=>{assert(nodes.has(id),'Unknown DOM id '+id);return nodes.get(id);};
  const panel=new Element(),settings=new Element(),screen=$('screen'),canvas=$('arena'),home=$('sidebar'),unit=$('unit-panel'),magic=$('magic-panel'),message=$('message'),cancel=$('cancel'),controls=$('game-controls'),tools=$('game-tools');
  home.append(settings,unit,magic);panel.append(screen,message,controls);controls.append(cancel,tools);screen.append(canvas,$('board-spells'),$('board-info'),$('overlay'),$('touch'));
  const viewport={width:960,height:480},normal={left:100,top:80,width:960,height:480};
  screen.getBoundingClientRect=()=>document.fullscreenElement?{left:0,top:0,width:viewport.width,height:viewport.height}:normal;
  canvas.getBoundingClientRect=()=>({...screen.getBoundingClientRect()});
  const document=new Element();document.documentElement=new Element('html');document.getElementById=$;document.querySelector=()=>null;document.querySelectorAll=()=>[];document.createElement=tag=>{const node=new Element(tag);if(tag==='template')node.content=new Element();return node;};
  screen.requestFullscreen=async()=>{document.fullscreenElement=screen;document.fire('window:blur');document.fire('fullscreenchange');};document.exitFullscreen=async()=>{document.fullscreenElement=null;document.fire('fullscreenchange');};
  for(const [id,values]of [['mode',['light','dark','two']],['first-side',['light','dark']]]){$(id).options=values.map(value=>({value}));$(id).value=values[0];}
  let callback=null,now=0;const store=new Map();
  class Audio{constructor(){this.preview=false;}unlock(){}sync(){}event(){}togglePreview(){this.preview=!this.preview;}}
  const scope=vm.createContext({document,console,ArchonAudio:Audio,URLSearchParams,location:{search:language==='en'?'?lang=en':''},localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)},navigator:{getGamepads:()=>[]},requestAnimationFrame:fn=>{callback=fn;}});
  scope.window=scope;scope.addEventListener=(name,fn)=>document.addEventListener('window:'+name,fn);
  for(const name of ['i18n.js','assets/rules.js','assets/sprites.js','assets/palette.js','assets/audio.js','assets/mechanics.js','arena.js','board-ai.js','engine.js','board-panels.js','game.js'])vm.runInContext(read(name),scope,{filename:name});
  const advance=(ticks=1)=>{for(let i=0;i<ticks;i++){now+=1000/scope.ArchonEngine.HZ;callback(now);}};
  const click=(x,y)=>{const box=canvas.getBoundingClientRect(),s=Math.min(box.width/320,box.height/240);canvas.fire('pointerdown',{clientX:box.left+(box.width-320*s)/2+(88+(x+.5)*16)*s,clientY:box.top+(box.height-240*s)/2+(49+(y+.5)*16)*s,button:0});advance();};
  const key=(code,target=canvas)=>document.fire('keydown',{code,repeat:false,target});
  const left=$('board-spells'),right=$('board-info'),buttons=$('spell-list').children;
  assert(left.hidden&&right.hidden);assert.equal(buttons.length,7);
  $('mode').value='two';$('start').fire('click');advance();let game=scope.archon;
  assert(!left.hidden&&!right.hidden);assert.deepEqual(left.children,[message,magic,cancel]);assert.deepEqual(right.children,[unit]);assert.deepEqual(home.children,[settings]);
  click(1,0);assert.equal($('unit-name').textContent,scope.AtariI18n.t('Lučištník'));assert.equal($('unit-health').textContent,'5 / 5');assert.equal($('unit-damage').textContent,5);
  click(0,4);const mage=game.selectedUnit;key('Space',buttons[0]);advance(3);document.fire('keyup',{code:'Space'});assert.equal(game.selectedUnit,mage);assert.equal(game.spell,null,'Space on a dock button must not also move the mage');
  buttons[0].fire('click');advance();assert.equal(game.spell.key,'teleport');assert.equal(message.textContent,scope.AtariI18n.t(game.message));
  viewport.width=1920;viewport.height=1080;key('KeyF');await Promise.resolve();advance();assert.equal(document.fullscreenElement,screen);assert.equal($('overlay').hidden,true,'Entering fullscreen must not pause via blur');assert.equal(game.spell.key,'teleport');assert.equal(magic.parentNode,left);
  assert.equal(left.style.width,'280px');key('Escape');advance();assert.equal(game.spell.key,'teleport','Browser Escape must preserve a staged spell');await document.exitFullscreen();advance();assert.equal(game.spell.key,'teleport');
  cancel.fire('click');advance();assert.equal(game.spell,null);
  const dead=game.at(1,3);dead.alive=false;click(0,4);assert.equal(buttons[5].disabled,false);buttons[5].fire('click');advance();assert.equal(game.spell.key,'revive');assert.equal($('revive-list').hidden,false);$('revive-options').children[0].fire('click');advance();assert.equal(game.spell.stage,1);
  $('pause').fire('click');advance();assert(left.hidden&&right.hidden);assert.deepEqual(home.children,[settings,unit,magic]);assert.deepEqual(panel.children,[screen,message,controls]);assert.deepEqual(controls.children,[cancel,tools]);$('start').fire('click');advance();assert.equal(magic.parentNode,left);assert.equal(game.spell.stage,1);
  click(1,3);assert(dead.alive);assert(game.usedSpells.light.has('revive'));assert.equal(game.turn,'dark');click(8,4);assert.equal($('unit-name').textContent,scope.AtariI18n.t('Čarodějnice'));assert.equal($('unit-health').textContent,'10 / 10');assert(!buttons[5].classList.contains('used'),'Used spells belong to each side separately');
  buttons[2].fire('click');advance();assert(game.usedSpells.dark.has('shiftTime'));assert.equal(game.turn,'light');
  normal.width=390;normal.height=292.5;advance();assert(left.hidden&&right.hidden,'Narrow mobile keeps the original sidebar');assert.deepEqual(home.children,[settings,unit,magic]);normal.width=960;normal.height=480;advance();assert(!left.hidden&&!right.hidden);assert.deepEqual(buttons,$('spell-list').children,'Reuse the same native spell controls');
  $('menu').fire('click');advance();assert(left.hidden&&right.hidden);$('start').fire('click');advance();game=scope.archon;
  for(const [x,y]of [[1,4],[3,4],[7,4],[5,4],[3,4],[5,4]])click(x,y);
  assert.equal(game.phase,'arena-intro');assert(left.hidden&&right.hidden);advance(80);assert.equal(game.phase,'arena');assert(left.hidden&&right.hidden);game.arena.fighters[1].hp=0;game.resolveArena();advance();assert.equal(game.phase,'arena-result');assert(left.hidden&&right.hidden);advance(116);assert.equal(game.phase,'board');assert(!left.hidden&&!right.hidden);
  assert.equal(canvas.width,640);assert.equal(canvas.height,480,'Frontend must not resize the native picture');
  const layout=scope.ArchonBoardPanels.layout;
  let cases=0;for(const [width,height]of [[390,293],[640,480],[960,480],[1920,1080],[2880,1800],[844,244],[1024,568]])for(const touchHeight of [0,146,196]){
    const box={left:20,top:40,width,height:height+touchHeight},picture={left:20,top:40,width,height},plan=layout(box,picture);if(!plan)continue;
    const s=Math.min(width/320,height/240),boardLeft=(width-320*s)/2+88*s,boardRight=boardLeft+144*s;
    assert(12+plan.width<boardLeft);assert(width-12-plan.width>boardRight);assert(plan.top+plan.height<=height-12,'Panels must not cover a touch joystick below the picture');cases++;
  }
  console.log(`PASS classic ${language}: ${cases} panel layouts, seven reused native spells, Light/Dark selection, fullscreen + Escape, pause/mobile restoration, complete Revive and arena transitions.`);
}
await host('cs');await host('en');
