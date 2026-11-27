// Presentation only. Reuse the native spell buttons and unit card inside the
// screen's empty margins; never cover or resize the original 320 x 240 picture.
(function(root){
  'use strict';
  function layout(screen,canvas){
    if(!(screen.width>0&&screen.height>0&&canvas.width>0&&canvas.height>0))return null;
    const scale=Math.min(canvas.width/320,canvas.height/240);
    const boardLeft=canvas.left-screen.left+(canvas.width-320*scale)/2+88*scale;
    const boardRight=boardLeft+144*scale;
    const width=Math.floor(Math.min(280,boardLeft-24,screen.width-boardRight-24));
    const top=Math.max(12,canvas.top-screen.top+12),height=Math.min(canvas.height-24,screen.height-top-12);
    return width>=176&&height>=200?{width,top,height}:null;
  }
  class Panels{
    constructor(doc){
      const get=id=>doc.getElementById(id);
      this.screen=get('screen');this.canvas=get('arena');this.home=get('sidebar');
      this.magic=get('magic-panel');this.unit=get('unit-panel');this.message=get('message');this.cancel=get('cancel');
      this.controls=get('game-controls');this.tools=get('game-tools');this.left=get('board-spells');this.right=get('board-info');
      this.docked=false;this.layoutKey='';
    }
    sync(active){
      const plan=active?layout(this.screen.getBoundingClientRect(),this.canvas.getBoundingClientRect()):null,show=!!plan;
      if(show!==this.docked){
        if(show){this.left.append(this.message,this.magic,this.cancel);this.right.append(this.unit);}
        else{this.home.append(this.unit,this.magic);this.controls.parentNode.insertBefore(this.message,this.controls);this.controls.insertBefore(this.cancel,this.tools);}
        this.docked=show;this.left.hidden=this.right.hidden=!show;
      }
      if(plan){
        const key=[plan.width,plan.top,plan.height].join('|');
        if(key!==this.layoutKey){
          for(const dock of [this.left,this.right]){dock.style.width=plan.width+'px';dock.style.top=plan.top+'px';dock.style.height=plan.height+'px';dock.classList.toggle('is-compact',plan.width<240);}
          this.layoutKey=key;
        }
      }
      return show;
    }
  }
  root.ArchonBoardPanels={layout,Panels};
})(globalThis);
