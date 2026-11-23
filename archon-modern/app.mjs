import {mountReference} from './reference.mjs';
import {TitleMusic} from './music.mjs';
import {ModernGame} from './comfort.mjs';
import {CombatFullscreen} from './fullscreen.mjs';
import {boardPoint} from './coordinates.mjs';
import {Renderer,loadArt} from './renderer.mjs';
import {BoardMotion} from './board-motion.mjs';
import {arenaCanvasSize} from './arena-layout.mjs';
import {boardPanelLayout,showFullscreenSpells,showFullscreenInfo} from './spell-panel.mjs';

const $=id=>document.getElementById(id),E=globalThis.ArchonEngine,I=globalThis.AtariI18n;
const english=I.language==='en';
const labels={
 tipTerrain:['Vybírej si barvu bojiště: světlá pole přidají životy Světlu, tmavá Stínu. Na proměnlivých polích sleduj cyklus světla.','Choose the battlefield colour: light squares give Light extra health, dark squares favour Dark. Watch the light cycle on changing squares.'],
 tipPoints:['Drž magické body. Figury na nich získávají životy a ovládnutí všech pěti znamená vítězství.','Hold the power points. Pieces standing on them regain health, and capturing all five wins the game.'],
 tipSpells:['Kouzly šetři. Každé lze seslat jen jednou; chraň svého mága, aby ti zůstaly další možnosti.','Save your spells. Each can be cast only once; protect your mage to keep your options open.'],
 tipRange:['Se střelci si drž odstup. Rytíř a Goblin útočí zblízka, takže se k nim zbytečně nepřibližuj.','Keep your distance with ranged fighters. Knights and Goblins attack at close range, so avoid getting too close.'],
 tipCover:['Po výstřelu změň pozici a během nabíjení využij pevné kameny jako kryt. Průchozí obrysy střely nezastaví.','Move after firing and use solid stones as cover while recharging. Passable outlines do not stop projectiles.'],

 bestiaryNote:['Základní hodnoty figur. Barva pole přidává v aréně dočasné životy.','Base piece values. The square colour adds temporary health in the arena.'],modernGuide:['Pevné kameny blokují, jantarové zpomalují a průchozí poznáš podle přerušovaného obrysu. Aréna se při souboji zvětší automaticky.','Solid stones block movement, amber stones slow you down and dashed outlines are passable. The arena expands automatically for each battle.'],
 musicShort:['Hudba','Music'],musicOn:['Hudba hraje','Music playing'],musicEyebrow:['HUDBA ARCHONU','ARCHON SOUNDTRACK'],musicTitle:['Původní melodie. Nová partie.','Original melody. A new game.'],musicCopy:['Pusť si původní titulní hudbu i při hraní. Během souboje se ztiší, aby vynikly zvuky arény.','Play the original title music while you play. It fades down during combat so you can hear the arena effects.'],musicPlay:['Přehrát hudbu','Play music'],musicPause:['Pozastavit hudbu','Pause music'],musicVolume:['Hlasitost hudby','Music volume'],musicLoading:['Načítám původní hudbu…','Loading the original music…'],musicError:['Hudbu se nepodařilo spustit. Zkus tlačítko znovu.','Music could not be played. Try the button again.'],musicMuted:['Zvuk je ztlumený tlačítkem M.','Sound is muted with M.'],musicDucked:['V aréně hraje hudba tišeji.','Music plays more quietly in the arena.'],musicPlaying:['Hraje původní titulní hudba.','Playing the original title music.'],

 difficulty:['Obtížnost','Difficulty'],easy:['Pohodová','Relaxed'],normal:['Vyvážená','Balanced'],original:['Původní AI','Original AI'],solid:['Pevná','Solid'],slow:['Zpomaluje','Slows down'],ghost:['Průchozí','Passable'],difficultyHelp:['Obtížnost zvolíš před začátkem hry. Liší se reakcemi a pauzami soupeře v aréně; životy a síla útoku jsou stejné.','Choose difficulty before starting. Arena opponents differ in reaction time and pauses between attacks; health and damage stay the same.'],
 subtitle:['SVĚTLO A STÍN','THE LIGHT AND THE DARK'],edition:['NOVÁ PIXELARTOVÁ EDICE','NEW PIXEL ART EDITION'],classic:['Původní Atari verze','Classic Atari version'],
 cancel:['Zrušit výběr · Esc','Cancel selection · Esc'],pause:['Pauza · P','Pause · P'],sound:['Zvuk · M','Sound · M'],menu:['Nová hra · R','New game · R'],fullscreen:['Celá obrazovka · F','Fullscreen · F'],
 light:['SVĚTLO','LIGHT'],dark:['STÍN','DARK'],arenaPreview:['SOUBOJ V ARÉNĚ','ARENA BATTLE'],arenaNote:['Střet dvou figur otevře arénu.','A clash of two pieces opens the arena.'],health:['ŽIVOTY','HEALTH'],attack:['ÚTOK','ATTACK'],move:['POHYB','MOVE'],spells:['SEDM KOUZEL','SEVEN SPELLS'],revive:['Koho chceš oživit?','Who will you revive?'],
 spellHint:['Každé kouzlo jednou za hru. Magické body chrání před kouzly.','Each spell once per game. Power points protect against spells.'],cycle:['CYKLUS SVĚTLA','LIGHT CYCLE'],tips:['Herní tipy','Playing tips'],mode:['Režim','Mode'],first:['Začíná','First to move'],
 controls:['Deska: klikni na figuru a cíl. Aréna: šipky + mezerník. Druhý hráč: WASD + Q. Pro útok drž směr společně s FIRE.','Board: click a piece and destination. Arena: arrows + Space. Second player: WASD + Q. Hold a direction together with FIRE to attack.'],touchHelp:['Na mobilu použij levý joystick a pravé tlačítko FIRE. Podporované jsou i gamepady.','On mobile use the left joystick and right FIRE button. Gamepads are also supported.'],music:['Původní titulní hudba','Original title music'],footer:['Nová grafika · Původní herní jádro · NTSC','New graphics · Original game core · NTSC'],
 title:['Světlo proti Stínu.','The Light and the Dark.'],intro:['Strategie na desce. Reflexy v aréně.','Strategy on the board. Reflexes in the arena.'],play:['Rozehrát Archon','Play Archon'],loading:['Načítám grafiku…','Loading artwork…'],ready:['Vyber stranu a vstup do hry.','Choose your side and enter the game.'],resume:['Pokračovat','Resume'],paused:['Čas na rozmyšlenou.','Time to think.'],pauseCopy:['Deska i aréna počkají. Pokračuj, až budeš připravený.','The board and arena can wait. Resume when you are ready.'],board:['HERNÍ DESKA','GAME BOARD'],arenaHelp:['Směr + FIRE pro útok. Samotné FIRE spustí plošný útok Fénixe a Bánší.','Direction + FIRE to attack. FIRE alone triggers Phoenix and Banshee area attacks.'],soundOff:['Ztlumeno · M','Muted · M'],stopMusic:['Zastavit titulní hudbu','Stop title music'],newGame:['Hrát znovu','Play again'],draw:['Remíza.','Draw.'],selected:['VYBRANÁ FIGURA','SELECTED PIECE'],fullExit:['Zpět do okna · F','Exit fullscreen · F'],noArt:['Grafiku se nepodařilo načíst. Obnov stránku.','Artwork could not be loaded. Refresh the page.'],
};
const tr=key=>labels[key]?.[english?1:0]??I.t(key),set=(id,value)=>{$(id).textContent=value;};
for(const node of document.querySelectorAll('[data-t]'))node.textContent=tr(node.dataset.t);
document.title=english?'ARCHON — The Light and the Dark':'ARCHON — Světlo a Stín';
document.querySelector('meta[name="description"]')?.setAttribute('content',english?'Archon in a new pixel art style. Original strategy, spells and battles of Light and Dark.':'Archon v novém pixelartovém kabátě. Původní strategie, kouzla a souboje Světla a Stínu.');
$('language').textContent=english?'CZ':'EN';$('language').href=english?'?lang=cs':'?lang=en';
document.querySelector('.brand').href=english?'index.html?lang=en':'index.html';
const classicBase=document.querySelector('.classic-link').getAttribute('href')||'../archon/';
document.querySelector('.classic-link').href=classicBase+(english?'?lang=en':'');
for(const option of $('mode').options)option.textContent=option.value==='two'?(english?'Two players':'Dva hráči'):I.t(option.value==='light'?'Světlo proti počítači':'Stín proti počítači');
for(const option of $('difficulty').options)option.textContent=tr(option.value);
for(const option of $('first-side').options)option.textContent=I.t(E.sideName(option.value));
const storage={get(k,fallback){try{return localStorage.getItem('archon-modern-'+k)??fallback;}catch{return fallback;}},set(k,v){try{localStorage.setItem('archon-modern-'+k,v);}catch{}}};
for(const id of ['mode','first-side','difficulty']){const value=storage.get(id,$(id).value);if([...$(id).options].some(o=>o.value===value))$(id).value=value;$(id).addEventListener('change',()=>{storage.set(id,$(id).value);stamp='';updateUI();});}
const canvas=$('game'),panel=document.querySelector('.game-panel'),keys=new Set(),preview=new E.Game({mode:'two'});
const magicPanel=$('magic-panel'),magicHome=$('sidebar'),magicDock=$('fullscreen-spells');let spellsDocked=false;
const infoDock=$('fullscreen-info'),cyclePanel=$('cycle-panel'),unitPanel=$('unit-panel'),factionsPanel=$('factions-panel');let infoDocked=false;
infoDock.setAttribute('aria-label',english?'Light cycle and selected piece':'Cyklus světla a vybraná figura');
let game=null,renderer=null,boardMotion=null,boardRelease=false,paused=false,muted=storage.get('muted','false')==='true',last=0,accumulator=0,boardRepeat=0,boardFire=false,padPause=false,padFire=false,stamp='';
const storedMusicVolume=Number(storage.get('music-volume','35'));let musicStamp='';
const music=new TitleMusic({file:'runtime/'+ARCHON_AUDIO.title,volume:Number.isFinite(storedMusicVolume)?storedMusicVolume/100:.35,onChange:musicUI});
const reference=mountReference({t:I.t,paint:(icon,id,side)=>{if(!renderer)return;const context=icon.getContext('2d');context.clearRect(0,0,icon.width,icon.height);renderer.icon(context,id,0,side==='dark',0,0,icon.width,icon.height,true);}});
function musicUI(){
 const battle=!!game?.arena&&game.phase.startsWith('arena'),state=[music.requested,music.pending,music.failed,music.volume,muted,battle].join('|');if(state===musicStamp)return;musicStamp=state;
 set('music-preview',tr(music.requested?'musicPause':'musicPlay'));set('music-toggle',tr(music.requested?'musicOn':'musicShort'));$('music-toggle').setAttribute('aria-pressed',String(music.requested));$('music-toggle').title=tr(music.requested?'musicPause':'musicPlay');$('music-preview').setAttribute('aria-pressed',String(music.requested));$('music-volume').value=String(Math.round(music.volume*100));set('music-volume-value',Math.round(music.volume*100)+' %');
 set('music-status',music.failed?tr('musicError'):music.pending?tr('musicLoading'):music.requested?tr(muted?'musicMuted':battle?'musicDucked':'musicPlaying'):'');
}
$('music-volume').addEventListener('input',()=>{music.setVolume(Number($('music-volume').value)/100);storage.set('music-volume',String(Math.round(music.volume*100)));});
const audio=new ArchonAudio({assets:{...ARCHON_AUDIO,title:'runtime/'+ARCHON_AUDIO.title,result:'runtime/'+ARCHON_AUDIO.result},onStatus:message=>set('audio-status',I.t(message))});
const joystick=globalThis.AtariTouchJoystick?.mount({host:$('touch'),action:'confirm',enabled:()=>!!game&&!paused&&!boardMotion?.busy&&game.phase!=='over',onInteract:()=>audio.unlock()});
function clearInput(){keys.clear();joystick?.clear();boardFire=false;boardRepeat=0;}
function syncAudio(){audio.sync(!!game,paused,muted);music.sync({arena:!!game?.arena&&game.phase.startsWith('arena'),muted});if(game&&!paused&&!muted)game.arena?.native.syncSound();}
function audioUI(){set('mute',tr(muted?'soundOff':'sound'));$('mute').setAttribute('aria-pressed',String(muted));musicUI();}
function flush(){if(game)for(const event of game.drainEvents())audio.event(event);stamp='';}
function start(){
 if(!renderer)return;boardMotion?.dispose();boardRelease=false;clearInput();audio.unlock();audio.preview=false;
 game=new ModernGame({difficulty:$('difficulty').value,mode:$('mode').value==='two'?'two':'solo',humanSide:$('mode').value==='dark'?'dark':'light',firstSide:$('first-side').value});
 boardMotion=new BoardMotion(game,{reducedMotion:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,onFinish:()=>{clearInput();boardRelease=true;accumulator=0;stamp='';}});
 paused=false;accumulator=0;panel.classList.add('is-playing');syncAudio();flush();updateUI();canvas.focus({preventScroll:true});
}
function menu(){boardMotion?.dispose();boardMotion=null;boardRelease=false;clearInput();game=null;paused=false;accumulator=0;panel.classList.remove('is-playing');syncAudio();stamp='';updateUI();}
function pause(value){if(!game||game.phase==='over')return;paused=value;clearInput();accumulator=0;syncAudio();stamp='';updateUI();}
function toggleMute(){audio.unlock();muted=!muted;storage.set('muted',String(muted));syncAudio();audioUI();}
const fullView=new CombatFullscreen(panel,{onChange:active=>{set('fullscreen',tr(active?'fullExit':'fullscreen'));clearInput();stamp='';}});
function fullscreen(){return fullView.toggle();}
function confirm(){if(!game||paused||game.aiTurn||boardMotion?.busy)return;if(game.phase==='board')game.selectCell(game.cursor.x,game.cursor.y);flush();}
$('start').addEventListener('click',()=>paused?pause(false):start());$('pause').addEventListener('click',()=>pause(!paused));$('menu').addEventListener('click',menu);$('mute').addEventListener('click',toggleMute);$('fullscreen').addEventListener('click',fullscreen);
$('cancel').addEventListener('click',()=>{if(boardMotion?.busy)return;game?.cancel();flush();updateUI();canvas.focus({preventScroll:true});});
for(const id of ['music-preview','music-toggle'])$(id).addEventListener('click',()=>{music.sync({arena:!!game?.arena&&game.phase.startsWith('arena'),muted});music.toggle();});
const controls=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyW','KeyA','KeyS','KeyD','KeyQ']);
document.addEventListener('keydown',event=>{
 if(event.ctrlKey||event.metaKey||event.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName))return;
 if(event.code==='Space'&&/^(BUTTON|A|SUMMARY)$/.test(event.target.tagName))return;
 if(game&&!paused&&controls.has(event.code)){event.preventDefault();if(!boardMotion?.busy)keys.add(event.code);}
 if(event.repeat)return;
 if(event.code==='KeyF'){event.preventDefault();fullscreen();}
 else if(event.code==='KeyP'&&game){event.preventDefault();pause(!paused);}
 else if(event.code==='KeyM'){event.preventDefault();toggleMute();}
 else if(event.code==='KeyR'){event.preventDefault();menu();}
 else if(event.code==='Escape'){
  if(fullView.active){if(!fullView.native){event.preventDefault();fullscreen();}return;}
  if(game){event.preventDefault();if(!boardMotion?.busy&&!paused&&game.phase==='board'&&(game.selected||game.spell)){game.cancel();flush();}else pause(!paused);}
 }else if(event.code==='Enter'&&!/^(BUTTON|A|SUMMARY)$/.test(event.target.tagName)){
  event.preventDefault();if(!game||game.phase==='over')start();else if(paused)pause(false);else confirm();
 }
});
document.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',()=>{clearInput();if(!fullView.transitioning)pause(true);});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();pause(true);}});
canvas.addEventListener('pointerdown',event=>{
 if(!game||paused||boardMotion?.busy||event.button>0||game.phase!=='board')return;
 event.preventDefault();audio.unlock();canvas.focus({preventScroll:true});const cell=boardPoint(canvas.getBoundingClientRect(),event.clientX,event.clientY);
 if(cell){game.selectCell(cell.x,cell.y);flush();updateUI();}
});
function input(){
 const primary={x:Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),y:Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp')),fire:keys.has('Space')};
 const secondary={x:Number(keys.has('KeyD'))-Number(keys.has('KeyA')),y:Number(keys.has('KeyS'))-Number(keys.has('KeyW')),fire:keys.has('KeyQ')};joystick?.axes(primary);
 let pads=[];try{pads=Array.from(navigator.getGamepads?.()||[]).filter(Boolean);}catch{}
 let pressPause=false,pressFire=false;
 for(let i=0;i<Math.min(2,pads.length);i++){
  const p=pads[i],b=p.buttons,target=i?secondary:primary;
  const x=b[15]?.pressed?1:b[14]?.pressed?-1:Math.abs(p.axes[0]||0)>.3?Math.sign(p.axes[0]):0,y=b[13]?.pressed?1:b[12]?.pressed?-1:Math.abs(p.axes[1]||0)>.3?Math.sign(p.axes[1]):0;
  if(x||y){target.x=x;target.y=y;}target.fire ||=!!(b[0]?.pressed||b[1]?.pressed);pressPause ||=!!b[9]?.pressed;pressFire ||=!!b[0]?.pressed;
 }
 if(pressPause&&!padPause&&game)pause(!paused);if(pressFire&&!padFire&&!game)start();padPause=pressPause;padFire=pressFire;
 return{primary,inputs:game?.mode==='solo'&&game.humanSide==='dark'?[secondary,primary]:[primary,secondary]};
}
function boardInput(primary,delta){
 if(!game||paused||boardMotion?.busy||game.phase!=='board'||game.aiTurn){boardFire=primary.fire;return;}
 if(boardRelease){boardFire=primary.fire;if(primary.x||primary.y||primary.fire)return;boardRelease=false;}
 boardRepeat=Math.max(0,boardRepeat-delta);
 if((primary.x||primary.y)&&boardRepeat<=0){game.cursor.x=Math.max(0,Math.min(8,game.cursor.x+Math.sign(primary.x)));game.cursor.y=Math.max(0,Math.min(8,game.cursor.y+Math.sign(primary.y)));boardRepeat=135;stamp='';}
 if(primary.fire&&!boardFire)confirm();boardFire=primary.fire;
}
const spellButtons=new Map(),spellMarks=['↗','✚','☯','⇄','✧','↑','♜'];
for(const [index,[key,name]]of Object.entries(E.SPELLS).entries()){
 const button=document.createElement('button'),mark=document.createElement('span');button.type='button';button.append(document.createTextNode(I.t(name)));mark.textContent=spellMarks[index];button.append(mark);
 button.addEventListener('click',()=>{if(!game||paused||boardMotion?.busy)return;clearInput();game.beginSpell(key);flush();updateUI();button.blur();canvas.focus({preventScroll:true});});$('spell-list').append(button);spellButtons.set(key,button);
}
for(let i=5;i>=0;i--){const chip=document.createElement('i');chip.style.background=`rgb(${38+i*24},${38+i*22},${57+i*20})`;chip.setAttribute('aria-label',String(i));chip.dataset.level=String(i);$('cycle-track').append(chip);}
function overlay(kicker,title,copy,button){set('overlay-kicker',kicker);set('overlay-title',title);set('overlay-copy',copy);set('start',button);}
function syncSpellPanel(){
 const show=showFullscreenSpells(game,{fullscreen:fullView.active,paused,moving:boardMotion?.busy});
 if(show!==spellsDocked){(show?magicDock:magicHome).appendChild(magicPanel);spellsDocked=show;magicDock.hidden=!show;}
}
function syncInfoPanel(){
 const show=showFullscreenInfo(game,{fullscreen:fullView.active,paused});
 if(show!==infoDocked){
  if(show)infoDock.append(cyclePanel,factionsPanel,unitPanel);
  else{$('bottom-row').insertBefore(cyclePanel,$('playing-tips'));magicHome.insertBefore(unitPanel,magicPanel);magicHome.insertBefore(factionsPanel,unitPanel);}
  infoDocked=show;infoDock.hidden=!show;
 }
 if(!show&&!spellsDocked)for(const property of ['paddingLeft','paddingRight','paddingBottom'])$('screen').style[property]='';
}
function layoutFullscreenPanels(){
 if(!spellsDocked&&!infoDocked)return;
 const layout=boardPanelLayout($('screen').getBoundingClientRect(),{left:spellsDocked,right:infoDocked});
 for(const property of ['paddingLeft','paddingRight','paddingBottom']){const value=layout[property]+'px';if($('screen').style[property]!==value)$('screen').style[property]=value;}
 if(spellsDocked){magicDock.style.width=layout.leftWidth+'px';magicDock.style.bottom=(layout.paddingBottom+12)+'px';}
 if(infoDocked){infoDock.style.width=layout.rightWidth+'px';infoDock.style.height=layout.bottom?layout.infoHeight+'px':'';infoDock.classList.toggle('is-bottom',layout.bottom);infoDock.classList.toggle('is-slim',!layout.bottom&&layout.rightWidth<240);}
}
function updateUI(){
 const g=game||preview,battle=!!game?.arena&&game.phase.startsWith('arena');
 fullView.syncCombat(battle);music.sync({arena:battle,muted});syncSpellPanel();syncInfoPanel();
 const selected=battle?g.arena.fighters[g.turn==='light'?0:1]:g.selectedUnit||g.at(g.cursor.x,g.cursor.y);
 const key=[!!game,paused,spellsDocked,infoDocked,fullView.active,boardMotion?.busy,g.phase,g.turnNumber,g.turn,g.luminosity,g.cycleIndex,g.cursor.x,g.cursor.y,g.selected,g.message,g.spell?.key,g.spell?.stage,g.spell?.first,g.arena?.fighters.map(f=>f.hp).join(','),g.liveUnits.map(u=>u.id+':'+u.health+':'+u.imprisoned).join(',')].join('|');
 if(key===stamp)return;stamp=key;
 $('setup').hidden=!!game&&g.phase!=='over';
 const controlsLocked=!!game&&g.phase!=='over';$('mode').disabled=controlsLocked;$('first-side').disabled=controlsLocked;$('difficulty').disabled=controlsLocked||$('mode').value==='two';$('pause').disabled=!game||g.phase==='over';set('pause',paused?tr('resume')+' · P':tr('pause'));
 $('cancel').disabled=!game||paused||boardMotion?.busy||g.phase!=='board'||(!g.selected&&!g.spell);$('overlay').hidden=!!game&&!paused&&g.phase!=='over';
 if(!game){overlay('ARCHON',tr('title'),tr('intro'),tr(renderer?'play':'loading'));set('message',tr('ready'));set('phase-label',tr('subtitle'));set('turn-label',english?'STRATEGY & COMBAT':'STRATEGIE A SOUBOJ');}
 else if(paused)overlay('ARCHON',tr('paused'),tr('pauseCopy'),tr('resume'));
 else if(g.phase==='over')overlay(I.t('KONEC HRY'),g.winner?I.t(E.sideName(g.winner))+(english?' wins.':' vítězí.'):tr('draw'),I.t(g.endReason),tr('newGame'));
 if(game){set('message',I.t(g.message));set('phase-label',battle?I.t('SOUBOJ V ARÉNĚ'):I.t(E.sideName(g.turn)).toUpperCase()+(english?' TO MOVE':' JE NA TAHU'));set('turn-label',I.t(`TAH ${g.turnNumber} · KOLO ${g.round}`));}
 if(spellsDocked)set('fullscreen-spell-message',I.t(g.message));
 $('screen').classList.toggle('battle-mode',battle);if(!battle&&(canvas.width!==1152||canvas.height!==1152)){canvas.width=1152;canvas.height=1152;}
 canvas.setAttribute('aria-label',english?(battle?'Archon battle arena':'Archon game board'):(battle?'Soubojová aréna Archonu':'Herní deska Archonu'));$('arena-legend').hidden=!battle;
 for(const side of E.SIDES){set(side+'-count',String(g.liveUnits.filter(u=>u.side===side).length));set(side+'-points',g.powerControl[side]+' / 5');}
 const pair=battle?g.arena.fighters.map(f=>({type:f.type,unitType:f.unitType,side:f.side})):['light','dark'].map(side=>selected?.side===side?selected:g.liveUnits.find(u=>u.side===side&&u.type===(side==='light'?7:15))||g.liveUnits.find(u=>u.side===side));
 unitPanel.hidden=infoDocked&&!selected;unitPanel.dataset.side=selected?.side||'';
 for(const side of E.SIDES)$('portrait-'+side+'-wrap').hidden=infoDocked&&selected?.side!==side;
 if(renderer)for(const unit of pair){if(!unit)continue;renderer.portrait($('portrait-'+unit.side),unit.type);set('portrait-'+unit.side+'-name',I.t(E.NAMES[unit.unitType??unit.type]));}
 if(selected){
  const spec=battle?g.rules.units[selected.type]:g.spec(selected);set('unit-side',I.t(E.sideName(selected.side)).toUpperCase()+(selected.imprisoned?(english?' · IMPRISONED':' · UVĚZNĚNO'):''));
  set('unit-name',I.t(E.NAMES[selected.unitType??selected.type]));set('unit-health',battle?selected.hp+' / '+selected.maxHP:selected.health+' / '+spec.hp);set('unit-damage',spec.damage||I.t('Proměna'));set('unit-move',String(spec.move));
  const square=battle?g.arena.square:selected;set('terrain-note',I.t(`${g.isPower(square.x,square.y)?'Magický bod · ':''}${({light:'Světlé',dark:'Tmavé',cycle:'Proměnlivé'})[g.terrain(square.x,square.y)]} pole · Světlo +${g.lifeBonus('light',square.x,square.y)}, Stín +${g.lifeBonus('dark',square.x,square.y)} životů.`));
 }else{set('unit-side',tr('selected'));set('unit-name','—');for(const id of ['unit-health','unit-damage','unit-move'])set(id,'—');set('terrain-note',I.t('Světlé pole zvýhodňuje Světlo, tmavé Stín.'));}
 for(const [spell,button]of spellButtons){const reason=g.spellStatus(spell);button.disabled=!game||paused||boardMotion?.busy||g.phase!=='board'||g.aiTurn||!!reason;button.classList.toggle('used',g.usedSpells[g.turn].has(spell));button.classList.toggle('active',g.spell?.key===spell);button.title=I.t(reason||E.SPELLS[spell]);}
 const reviving=!!game&&!paused&&g.phase==='board'&&g.spell?.key==='revive'&&g.spell.stage===0;$('revive-list').hidden=!reviving;
 if(reviving){$('revive-options').replaceChildren();for(const unit of g.revivableUnits()){const button=document.createElement('button');button.textContent=I.t(E.NAMES[unit.type]);button.addEventListener('click',()=>{g.chooseRevive(unit.id);flush();updateUI();canvas.focus({preventScroll:true});});$('revive-options').append(button);}}
 for(const chip of $('cycle-track').children)chip.classList.toggle('active',Number(chip.dataset.level)===g.luminosity);
 const nextIndex=g.pendingEndpointFlip?(g.luminosity===0?5:0):(g.cycleIndex+g.cycleDirection+g.rules.luminosity.cycle.length)%g.rules.luminosity.cycle.length;
 set('cycle-label',I.t(g.rules.luminosity.cycle[nextIndex]>g.luminosity?'ROZEDNÍVÁ SE':'STMÍVÁ SE'));audioUI();
}
function draw(now){
 if(!renderer)return;const g=game||preview,battle=!!game?.arena&&game.phase.startsWith('arena');
 if(battle){const size=arenaCanvasSize($('screen').getBoundingClientRect(),globalThis.devicePixelRatio);if(canvas.width!==size.width||canvas.height!==size.height){canvas.width=size.width;canvas.height=size.height;}renderer.arena(canvas,g,{now});}
 else{layoutFullscreenPanels();renderer.board(canvas,g,{now,interactive:!!game&&!paused&&!boardMotion?.busy,motion:boardMotion?.visual});}
}
function frame(now){
 const delta=Math.min(100,Math.max(0,now-last||0));last=now;const current=input();boardInput(current.primary,delta);
 if(game&&!paused){
  if(boardMotion?.busy){boardMotion.tick(delta);accumulator=0;}
  else{accumulator+=delta;while(accumulator>=1000/E.HZ){game.tick(current.inputs);accumulator-=1000/E.HZ;if(boardMotion?.busy){accumulator=0;break;}}}
  for(const event of game.drainEvents())audio.event(event);
 }
 updateUI();music.tick(delta);draw(now);requestAnimationFrame(frame);
}
globalThis.archonModernDebug={get game(){return game;},get boardMotion(){return boardMotion;},get renderer(){return renderer;},get paused(){return paused;},get loaded(){return!!renderer;},get fullView(){return fullView;},start,menu};
updateUI();requestAnimationFrame(frame);
try{const art=await loadArt((loaded,total)=>set('load-status',`${loaded} / ${total}`));renderer=new Renderer(art);reference.redraw();$('start').disabled=false;set('load-status','');stamp='';updateUI();}
catch(error){$('error').hidden=false;set('error',tr('noArt')+' '+error.message);set('load-status',tr('noArt'));console.error(error);}
