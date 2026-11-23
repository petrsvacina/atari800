// Separate optional soundtrack. The original ArchonAudio still owns SFX.
export class TitleMusic{
 constructor({file,volume=.35,onChange=()=>{},makeAudio=src=>new Audio(src)}={}){
  this.track=makeAudio(file);this.track.loop=true;this.track.preload='none';this.volume=Number.isFinite(volume)?Math.max(0,Math.min(1,volume)):.35;this.gain=1;this.targetGain=1;this.requested=false;this.pending=false;this.failed=false;this.attempt=0;this.onChange=onChange;
  this.track.onpause=()=>{if(!this.pending&&this.requested){this.requested=false;this.attempt++;this.onChange();}};
  this.track.onerror=()=>{this.requested=false;this.pending=false;this.failed=true;this.attempt++;this.onChange();};
  this.track.volume=this.volume;
 }
 pause(){this.requested=false;this.pending=false;this.attempt++;this.track.pause();this.onChange();}
 async toggle(){
  if(this.requested){this.pause();return;}
  const attempt=++this.attempt;this.requested=true;this.pending=true;this.failed=false;this.onChange();
  try{
   await this.track.play();
   if(attempt!==this.attempt){if(!this.requested)this.track.pause();return;}
   this.pending=false;this.onChange();
  }catch{if(attempt===this.attempt){this.requested=false;this.pending=false;this.failed=true;this.track.pause();this.onChange();}}
 }
 setVolume(value){if(!Number.isFinite(value))return;this.volume=Math.max(0,Math.min(1,value));this.track.volume=this.volume*this.gain;this.onChange();}
 sync({arena=false,muted=false}={}){this.targetGain=arena ? .38:1;this.track.muted=muted;}
 tick(delta){this.gain+=(this.targetGain-this.gain)*Math.min(1,Math.max(0,delta)/150);if(Math.abs(this.targetGain-this.gain)<.001)this.gain=this.targetGain;this.track.volume=this.volume*this.gain;}
}
