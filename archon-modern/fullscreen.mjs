// CSS fullscreen always works at an AI-triggered transition. Native fullscreen
// is requested only while a browser user gesture is available.
export class CombatFullscreen{
 constructor(panel,{doc=document,view=window,onChange=()=>{}}={}){
  this.panel=panel;this.doc=doc;this.view=view;this.onChange=onChange;this.manual=false;this.combat=false;this.auto=false;this.ownsNative=false;this.autoNativePending=false;this.lastNative=false;this.transitionUntil=0;
  this.changed=()=>{
   const active=this.native;
   if(active&&this.autoNativePending){
    this.autoNativePending=false;
    if((!this.combat||!this.auto)&&!this.manual){this.lastNative=true;this.exitNative().finally(()=>this.restoreScroll());return;}
    this.ownsNative=!this.manual;
   }
   if(this.lastNative&&!active){this.manual=false;this.auto=false;this.ownsNative=false;}
   this.lastNative=active;this.apply();
  };
  doc.addEventListener('fullscreenchange',this.changed);doc.addEventListener('webkitfullscreenchange',this.changed);
 }
 get native(){return(this.doc.fullscreenElement||this.doc.webkitFullscreenElement)===this.panel;}
 get active(){return this.manual||this.auto||this.native;}
 get transitioning(){return Date.now()<this.transitionUntil;}
 apply(){this.panel.classList.toggle('is-fullscreen',this.manual||this.auto);this.doc.body.classList.toggle('full-window',this.active);this.onChange(this.active);}
 async enterNative(){
  const request=this.panel.requestFullscreen||this.panel.webkitRequestFullscreen;if(!request||this.native)return false;
  this.transitionUntil=Date.now()+1000;
  try{await request.call(this.panel);this.lastNative=this.native;return true;}catch{return false;}finally{this.transitionUntil=Date.now()+180;this.apply();}
 }
 restoreScroll(){if(this.savedScroll)this.view.scrollTo?.({...this.savedScroll,behavior:'instant'});}
 async exitNative(){
  const exit=this.doc.exitFullscreen||this.doc.webkitExitFullscreen;if(!this.native||!exit)return;
  this.transitionUntil=Date.now()+1000;
  try{await exit.call(this.doc);}catch{}finally{this.transitionUntil=Date.now()+180;this.apply();}
 }
 syncCombat(active){
  if(active===this.combat)return;this.combat=active;
  if(active){
   this.savedScroll={left:this.view.scrollX||0,top:this.view.scrollY||0};this.auto=true;this.apply();
   if(!this.native&&!this.manual&&this.view.navigator?.userActivation?.isActive){
    this.ownsNative=true;this.autoNativePending=true;this.enterNative().then(entered=>{if(!entered){this.ownsNative=false;this.autoNativePending=false;}else if(!this.combat&&!this.manual){this.ownsNative=false;this.exitNative().finally(()=>this.restoreScroll());}});
   }
  }else{
   const exit=this.ownsNative;this.ownsNative=false;this.auto=false;this.apply();
   const restore=()=>this.restoreScroll();
   if(exit)this.exitNative().finally(restore);else restore();
  }
 }
 async toggle(){
  if(this.active){this.manual=false;this.auto=false;this.ownsNative=false;this.apply();await this.exitNative();}
  else{this.manual=true;this.apply();await this.enterNative();}
 }
}
