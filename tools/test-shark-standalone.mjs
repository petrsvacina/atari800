// Exercise the bundled file:// entry point, DOM controls and actual fallback PCM.
// Browser layout and physical input devices are checked separately.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
const source=read('../mission-shark/game.js');
const graphics=read('../mission-shark/assets/data.js'),audioData=read('../mission-shark/assets/audio.js');
for(const language of ['cs','en']){
  const events={},frames=[],nodes=new Map(),errors=[];let image,now=0,fullscreen=0;
  const canvasContext={putImageData:value=>{image=value.data;}};
  class Node{
    constructor(id){this.id=id;this.hidden=false;this.textContent='';this.dataset={};this.tagName='BUTTON';this.listeners={};this.classes=new Set();this.classList={add:(...v)=>v.forEach(x=>this.classes.add(x)),remove:(...v)=>v.forEach(x=>this.classes.delete(x)),contains:x=>this.classes.has(x)};}
    addEventListener(name,fn){this.listeners[name]=fn;}setAttribute(name,value){this[name]=value;}getContext(){return canvasContext;}focus(){}click(){this.listeners.click?.({});}
    async requestFullscreen(){fullscreen++;}
  }
  const node=id=>{if(!nodes.has(id))nodes.set(id,new Node(id));return nodes.get(id);};node('error').hidden=true;
  const doc={currentScript:{src:'file:///local/mission-shark/game.js'},documentElement:{lang:'cs'},body:node('body'),getElementById:node,querySelector:node,querySelectorAll:()=>[],addEventListener:(name,fn)=>events[name]=fn};
  class Audio{
    constructor(){this.sampleRate=48000;this.destination={};this.state='suspended';}
    createGain(){return{gain:{value:1},connect(){}};}createScriptProcessor(){return{connect(){}};}
    createBufferSource(){return{connect(){},start(){},stop(){}};}
    async decodeAudioData(){return{duration:620};}async resume(){this.state='running';}async suspend(){this.state='suspended';}
  }
  const touchState={left:false,right:false,up:false,down:false,fire:false};
  const context=vm.createContext({console:{log(){},warn(...v){errors.push(v);},error(...v){errors.push(v);}},document:doc,location:{search:language==='en'?'?lang=en':'',protocol:'file:'},URL,URLSearchParams,atob,Blob,Response,DecompressionStream,AudioContext:Audio,ImageData:class{constructor(data){this.data=data;}},navigator:{getGamepads:()=>[]},performance:{now:()=>now},requestAnimationFrame:fn=>frames.push(fn),addEventListener(){},AtariTouchJoystick:{mount:()=>({read:()=>touchState,clear:()=>Object.keys(touchState).forEach(k=>touchState[k]=false)})},fetch(){throw new Error('Standalone must not fetch assets');}});
  context.window=context;vm.runInContext(graphics,context);vm.runInContext(audioData,context);await vm.runInContext(source,context);
  assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(node('error').hidden,true);assert.equal(doc.documentElement.lang,language);assert.equal(image.length,320*240*4);
  const key=(type,code,repeat=false)=>events[type]({code,repeat,target:{tagName:'CANVAS'},preventDefault(){}});
  const advance=count=>{for(let i=0;i<count;i++)frames.shift()(now+=21);};
  node('start').click();await new Promise(resolve=>setTimeout(resolve,0));
  let game=context.sharkDebug.game;assert.ok(game);assert.equal(game.state.demo,0);advance(70);assert.equal(game.phase,'play');
  key('keydown','KeyD');advance(20);assert.equal(game.input.stick,7);key('keyup','KeyD');
  const audio=context.sharkDebug.audio;assert.ok(audio.music,'Original music source must start');
  key('keydown','KeyS');advance(2);assert.equal(game.input.stick,13);assert.equal(audio.mode,true,'WASD down must not switch audio');key('keyup','KeyS');
  key('keydown','KeyO');assert.equal(audio.mode,false);assert.equal(audio.music,null);
  audio.request(5);const samples=new Float32Array(4096);audio.node.onaudioprocess({outputBuffer:{getChannelData:()=>samples}});
  assert.ok(samples.some(x=>Math.abs(x)>.0001),'Original effect generator must produce nonzero PCM');
  touchState.left=true;advance(2);assert.equal(game.input.stick,11);touchState.left=false;
  touchState.fire=false;advance(2);touchState.fire=true;advance(2);assert.equal(game.input.fire,true);touchState.fire=false;
  node('pause').click();const ticks=game.ticks;advance(4);assert.equal(game.ticks,ticks);assert.equal(node('pause-overlay').hidden,false);
  node('resume').click();advance(2);assert.ok(game.ticks>ticks);assert.equal(node('pause-overlay').hidden,true);
  key('keydown','ArrowDown');node('pause').click();node('resume').click();key('keydown','ArrowDown',true);advance(2);assert.equal(game.input.stick,15);key('keyup','ArrowDown');
  key('keydown','KeyF');assert.equal(fullscreen,1);
  key('keydown','Escape');assert.equal(context.sharkDebug.game,null);assert.equal(context.sharkDebug.title.message,9);
  node('restart').click();let guard=0;
  while(!context.sharkDebug.game){context.sharkDebug.tick();assert.ok(++guard<2000);}
  assert.equal(context.sharkDebug.game.state.demo,128);
  game=context.sharkDebug.game;for(let i=0;i<4100&&context.sharkDebug.game===game;i++)context.sharkDebug.tick();
  assert.equal(game.demoRooms.length,8);assert.equal(new Set(game.demoRooms).size,8);assert.equal(context.sharkDebug.game,null);
  node('start').click();game=context.sharkDebug.game;game.finish('escaped');context.sharkDebug.tick();
  assert.ok(context.sharkDebug.escape);for(let i=0;i<329;i++)context.sharkDebug.tick();
  assert.equal(context.sharkDebug.escape,null);assert.equal(context.sharkDebug.title.message,6);
  for(let i=0;i<700;i++)context.sharkDebug.tick();assert.equal(context.sharkDebug.title.phase,'success');
  for(const letter of 'pomoc')events.keydown({key:letter,code:'Key'+letter.toUpperCase(),target:{tagName:'CANVAS'},preventDefault(){}});
  events.keydown({key:'Enter',code:'Enter',target:{tagName:'CANVAS'},preventDefault(){}});
  assert.equal(context.sharkDebug.title.cheat,true,'The supplied Czech original uses pomoc + RETURN');
  node('start').click();assert.equal(context.sharkDebug.game.state.cheat,true);
  assert.equal(errors.length,0,JSON.stringify(errors));
}
console.log('PASS CZ/EN standalone host: no asset fetch, music playback wiring, nonzero effect PCM, WASD, touch input, pause, held-key suppression, F, abort, eight-room attract loop and 330-frame original ending.');
