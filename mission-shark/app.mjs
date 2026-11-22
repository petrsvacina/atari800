import {decodeAssets,renderFrame,renderTitle,rgbaImage} from './raster.mjs';
import {MissionShark,SharkRandom,PAL_HZ} from './engine.mjs';
import {SharkAudio} from './audio.mjs';
import {MissionTitle,EscapeScene,prepareEscape} from './title.mjs';

const $=id=>document.getElementById(id);
const en=new URLSearchParams(location.search).get('lang')==='en';
const text=en?{
  eyebrow:'1991 · ACTION PLATFORMER',intro:'Four charges. One way out.',start:'Start mission →',
  'start-hint':'Find the uranium, destroy the base and reach the helicopter.',
  paused:'PAUSED','pause-hint':'The mission can wait.',resume:'▶ Resume',restart:'↺ Restart · R',pause:'Ⅱ Pause · P',
  'sound-on':'♫ Sound on · M','sound-off':'♫ Sound off · M',fullscreen:'⛶ Fullscreen · F',
  mission:'BEHIND ENEMY LINES',guide:'Find four uranium canisters and take them to the centre of the base. Use switches to disable barriers and collect energy and ammunition. Once all four charges are in place, get back to the helicopter before time runs out.',
  controls:'CONTROLS',move:'Move · jump · ladder / lift',fire:'Fire · ↓ + FIRE throws a grenade',suicide:'Abort mission',
  shortcuts:'Pause · restart · sound · fullscreen',gamepad:'Gamepad and touch joystick supported.',
  journey:'EXPLORE THE BASE',checkpoint:'The map at the bottom right tracks the rooms you have visited. Press O (OPTION) to select the original music or sound effects.',
  footer:'Native HTML5 version · Original map, graphics and sound.',back:'← ALL GAMES',edition:'ATARI800 · WEB ARCADE',
  title:'SECRET UNDERGROUND BASE',room:'ROOM',music:'♫ Music · O',effects:'♫ Sound FX · O',escape:'ESCAPE',score:'Score',
}:{
  'sound-on':'♫ Zvuk zapnutý · M','sound-off':'♫ Zvuk vypnutý · M',back:'← VŠECHNY HRY',edition:'ATARI800 · WEBOVÁ HERNA',
  title:'TAJNÁ PODZEMNÍ ZÁKLADNA',room:'MÍSTNOST',music:'♫ Hudba · O',effects:'♫ Efekty · O',escape:'ÚNIK',score:'Skóre',
};
document.documentElement.lang=en?'en':'cs';
for(const node of document.querySelectorAll('[data-t]'))if(text[node.dataset.t])node.textContent=text[node.dataset.t];
$('back').textContent=text.back;
$('back').href=(document.body.dataset.portalHome||'../dist/')+(en?'en/':'');
$('edition-caption').textContent=text.edition;
$('brand').href=en?'?lang=en':'index.html';
$('language').textContent=en?'Česky →':'English →';$('language').href=en?'?lang=cs':'?lang=en';
const assets=decodeAssets(),audio=new SharkAudio(globalThis.MISSION_SHARK_AUDIO);
const random=new SharkRandom();
const escapeData=await prepareEscape(globalThis.SHARK_MEDIA.ending);
const canvas=$('game'),context=canvas.getContext('2d',{alpha:false});
const arcade=document.querySelector('.arcade'),screen=document.querySelector('.screen');
const keys=new Set(),suppressed=new Set();
let game=null,title=null,escape=null,paused=false,highScore=[0,0,0],touchBlocked=false,padBlocked=false,cheat=false,password='';
function unlock(){audio.unlock().catch(error=>{console.warn(error);$('error').hidden=false;$('error').textContent=en?'Audio could not start. Try the sound button again.':'Zvuk se nepodařilo spustit. Zkus znovu tlačítko zvuku.';});}
function clearInput(){
  for(const key of keys)suppressed.add(key);
  keys.clear();touch?.clear();touchBlocked=true;padBlocked=true;
}
function labels(){
  $('phase').textContent=escape?text.escape:game?`${text.room} ${game.state.cave.toString(16).toUpperCase().padStart(2,'0')}`:text.title;
  $('mute').textContent=text[audio.muted?'sound-off':'sound-on'];
  $('mute').setAttribute('aria-pressed',String(!audio.muted));
  $('sound-mode').textContent=text[audio.mode?'music':'effects'];
}
function showTitle(message=null){
  clearInput();game=null;escape=null;paused=false;audio.pause(false);audio.request(128);
  title=new MissionTitle(assets,{message,cheat});
  $('welcome').hidden=false;$('pause-overlay').hidden=true;
  arcade.classList.remove('is-playing');screen.classList.remove('is-playing');labels();draw();
}
function begin(){
  unlock();clearInput();paused=false;audio.pause(false);title=null;escape=null;
  game=new MissionShark(assets,{highScore,cheat,randomSource:random,sound:command=>audio.request(command)});
  $('welcome').hidden=true;$('pause-overlay').hidden=true;
  arcade.classList.add('is-playing');screen.classList.add('is-playing');canvas.focus();labels();draw();
}
function rememberScore(){
  const score=Array.from(game.state.score);
  for(let index=2;index>=0;index--){
    if(score[index]>highScore[index]){highScore=score;return;}
    if(score[index]<highScore[index])return;
  }
}
function pause(value=!paused){
  if(!game&&!escape)return;
  paused=value;clearInput();audio.pause(value);$('pause-overlay').hidden=!value;
  if(!value)canvas.focus();
}
function controls(){
  const value={left:keys.has('ArrowLeft')||keys.has('KeyA'),right:keys.has('ArrowRight')||keys.has('KeyD'),up:keys.has('ArrowUp')||keys.has('KeyW'),down:keys.has('ArrowDown')||keys.has('KeyS'),fire:keys.has('Space')||keys.has('ShiftLeft')||keys.has('ShiftRight')};
  const stick=touch?.read();if(!stick?.fire)touchBlocked=false;
  if(stick){for(const direction of ['up','down','left','right'])value[direction]||=stick[direction];value.fire||=stick.fire&&!touchBlocked;}
  const pad=Array.from(navigator.getGamepads?.()??[]).find(Boolean);
  if(pad){
    const fire=!!pad.buttons[0]?.pressed||!!pad.buttons[1]?.pressed;
    if(!fire)padBlocked=false;value.fire||=fire&&!padBlocked;
    value.left||=pad.axes[0]<-.4||!!pad.buttons[14]?.pressed;
    value.right||=pad.axes[0]>.4||!!pad.buttons[15]?.pressed;
    value.up||=pad.axes[1]<-.4||!!pad.buttons[12]?.pressed;
    value.down||=pad.axes[1]>.4||!!pad.buttons[13]?.pressed;
  }else padBlocked=false;
  return{stick:15&~(value.up?1:0)&~(value.down?2:0)&~(value.left?4:0)&~(value.right?8:0),fire:value.fire};
}
const touch=globalThis.AtariTouchJoystick?.mount({host:document.querySelector('.touch-controls'),action:'shoot',enabled:()=>!!game&&!paused&&!escape,onInteract:unlock});
function tick(){
  if(!game||escape)random.advance(35568);
  if(escape){escape.tick();if(escape.done)showTitle(6);return;}
  if(!game){
    if(controls().fire){begin();return;}
    title.tick();
    if(title.demoRequested){game=new MissionShark(assets,{highScore,cheat,randomSource:random,demo:true,sound:command=>audio.request(command)});title=null;}
    return;
  }
  const input=controls();
  if(game.state.demo&&input.fire){begin();return;}
  game.tick(input);
  for(const event of game.events.splice(0)){
    if(event.type==='demo-end'){showTitle();return;}
    if(event.type==='dead'||event.type==='timeout'){
      rememberScore();showTitle(event.type==='dead'?7:8);return;
    }
    if(event.type==='escaped'){
      rememberScore();escape=new EscapeScene(escapeData);escape.tick();clearInput();
      audio.request(128);audio.request(19);
    }
  }
  labels();
}
function draw(){
  const raster=escape?{width:320,height:240,pixels:escape.pixels}:game?renderFrame(assets,game.state):renderTitle(assets,title);
  const rgba=rgbaImage(assets,raster);context.putImageData(new ImageData(rgba.data,320,240),0,0);
}
async function fullscreen(){
  clearInput();
  if(document.fullscreenElement||document.webkitFullscreenElement){await(document.exitFullscreen?.()??document.webkitExitFullscreen?.());return;}
  if(arcade.classList.contains('is-fullscreen')){arcade.classList.remove('is-fullscreen');document.body.classList.remove('shark-fullscreen');return;}
  try{
    const request=arcade.requestFullscreen??arcade.webkitRequestFullscreen;
    if(request){await request.call(arcade);return;}
  }catch{/* Full-window view supports hosts without a fullscreen API. */}
  arcade.classList.add('is-fullscreen');document.body.classList.add('shark-fullscreen');
}
$('start').addEventListener('click',begin);
$('restart').addEventListener('click',()=>{if(game)rememberScore();showTitle();});
$('pause').addEventListener('click',()=>pause());$('resume').addEventListener('click',()=>{unlock();pause(false);});
$('mute').addEventListener('click',()=>{unlock();audio.mute();labels();});
$('sound-mode').addEventListener('click',()=>{unlock();audio.setMode(!audio.mode);labels();});
$('fullscreen').addEventListener('click',()=>fullscreen().catch(console.warn));
const gameKeys=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight']);
document.addEventListener('keydown',event=>{
  if(event.metaKey||event.ctrlKey||event.altKey||['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName))return;
  if(!game&&!escape&&!cheat&&!event.repeat&&event.key){
    const letter=event.key==='Enter'?'\n':event.key.length===1?event.key.toLowerCase():'';
    if(letter){
      const expected=assets.title.cheat.password,trial=password+letter;
      password=expected.startsWith(trial)?trial:letter===expected[0]?letter:'';
      if(password){
        event.preventDefault();
        if(password===expected){cheat=true;password='';unlock();showTitle();audio.request(13);audio.request(1);}
        return;
      }
    }
  }
  if(event.code==='KeyO'&&!event.repeat){event.preventDefault();unlock();audio.setMode(!audio.mode);labels();return;}
  if(gameKeys.has(event.code)){
    if(event.target?.tagName==='BUTTON'&&event.code==='Space')return;
    event.preventDefault();if(event.repeat||suppressed.has(event.code))return;
    if(event.target?.tagName==='BUTTON')canvas.focus();
    if((!game||game.state.demo)&&!escape&&['Space','ShiftLeft','ShiftRight'].includes(event.code)){begin();suppressed.add(event.code);return;}
    unlock();if(!paused)keys.add(event.code);return;
  }
  if(event.repeat)return;
  if(event.code==='KeyF'){event.preventDefault();fullscreen().catch(console.warn);}
  if(event.code==='KeyP'){event.preventDefault();pause();}
  if(event.code==='KeyM'){event.preventDefault();unlock();audio.mute();labels();}
  if(event.code==='KeyR'){event.preventDefault();if(game)rememberScore();showTitle();}
  if(event.code==='Escape'){
    if(arcade.classList.contains('is-fullscreen')){fullscreen();return;}
    if(game&&!escape){rememberScore();showTitle(9);}
  }
});
document.addEventListener('keyup',event=>{keys.delete(event.code);suppressed.delete(event.code);});
function background(){clearInput();if((game||escape)&&!paused)pause(true);}
globalThis.addEventListener('blur',background);
document.addEventListener('visibilitychange',()=>{if(document.hidden)background();});
document.addEventListener('fullscreenchange',clearInput);
let previous=performance.now(),accumulator=0;
function frame(now){
  const elapsed=Math.min(100,Math.max(0,now-previous));previous=now;
  if(!paused){
    accumulator+=elapsed;
    while(accumulator>=1000/PAL_HZ){accumulator-=1000/PAL_HZ;tick();}
    draw();
  }else accumulator=0;
  requestAnimationFrame(frame);
}
globalThis.sharkDebug={get game(){return game;},get title(){return title;},get escape(){return escape;},get audio(){return audio;},tick,draw};
showTitle();requestAnimationFrame(frame);
