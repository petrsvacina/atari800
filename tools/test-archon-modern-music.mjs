import assert from 'node:assert/strict';
import {TitleMusic} from '../archon-modern/music.mjs';
function host(){
 const track={paused:true,volume:1,muted:false,calls:0,pause(){this.paused=true;this.onpause?.();},play(){this.calls++;this.paused=false;return Promise.resolve();}};
 const player=new TitleMusic({file:'original-title.mp3',makeAudio:file=>{assert.equal(file,'original-title.mp3');return track;}});return{track,player};
}
{
 const {track,player}=host();assert.equal(track.calls,0);assert.equal(track.preload,'none');assert(track.loop);await player.toggle();assert(player.requested&&!player.pending&&!track.paused);player.sync({arena:true});const before=track.volume;player.tick(16);assert(track.volume<before&&track.volume>.35*.38,'Music must fade down rather than jump');for(let i=0;i<90;i++)player.tick(16);assert.equal(track.volume,.35*.38);player.setVolume(.8);assert.equal(track.volume,.8*.38);player.sync({arena:false});for(let i=0;i<90;i++)player.tick(16);assert.equal(track.volume,.8);player.sync({muted:true});assert(track.muted);player.sync({muted:false});assert(!track.muted);player.pause();assert(!player.requested&&track.paused);
}
{
 const {track,player}=host();let complete;track.play=()=>new Promise(resolve=>complete=()=>{track.paused=false;resolve();});const pending=player.toggle();player.pause();complete();await pending;assert(track.paused&&!player.requested,'A late play promise cannot restart cancelled music');
}
{
 const {track,player}=host();track.play=()=>Promise.reject(Error('Autoplay denied'));await player.toggle();assert(player.failed&&!player.pending&&!player.requested&&track.paused);track.play=()=>Promise.resolve();await player.toggle();assert(!player.failed&&player.requested,'A new user gesture can retry a failed play');
}
{
 const {track,player}=host();player.setVolume(NaN);assert.equal(track.volume,.35);player.setVolume(2);assert.equal(track.volume,1);player.setVolume(-1);assert.equal(track.volume,0);await player.toggle();track.paused=true;track.onpause();assert(!player.requested,'OS media pause must update the controls');await player.toggle();track.onerror();assert(!player.requested&&player.failed);
}
console.log('PASS original soundtrack: no autoplay, user play/pause, continuous playback, independent volume, smooth arena duck/restore, global mute, late-play cancellation, retry, external pause and media error.');
