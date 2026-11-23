// Use the existing letterbox gutter when it fits; reserve space on narrow views.
export function spellPanelLayout(rect){
 const width=Math.max(1,Number(rect.width)||1),height=Math.max(1,Number(rect.height)||1);
 const gutter=(width-Math.min(width,height))/2;
 const floating=gutter>=192;
 const panelWidth=Math.floor(floating?Math.min(280,gutter-24):Math.min(248,Math.max(144,width*.26),Math.max(80,width*.45-24)));
 return{width:panelWidth,paddingLeft:floating?0:panelWidth+24,floating};
}
export function boardPanelLayout(rect,{left=false,right=false}={}){
 const width=Math.max(1,Number(rect.width)||1),height=Math.max(1,Number(rect.height)||1),gutter=(width-Math.min(width,height))/2;
 const bottom=right&&width<760&&gutter<192;
 const infoHeight=bottom?Math.min(220,Math.max(120,Math.round(height*.34))):0,paddingBottom=bottom?infoHeight+24:0;
 const rail=spellPanelLayout({width,height:Math.max(1,height-paddingBottom)});
 return{leftWidth:left?rail.width:0,rightWidth:right?(bottom?Math.max(1,width-24):rail.width):0,
  paddingLeft:left?rail.paddingLeft:0,paddingRight:right&&!bottom?rail.paddingLeft:0,
  paddingBottom,infoHeight,bottom};
}
export function showFullscreenInfo(game,{fullscreen=false,paused=false}={}){
 return!!game&&fullscreen&&!paused&&game.phase==='board';
}
export function showFullscreenSpells(game,{fullscreen=false,paused=false,moving=false}={}){
 if(!game||!fullscreen||paused||moving||game.phase!=='board'||game.aiTurn)return false;
 const mage=game.selectedUnit;
 return!!game.spell||!!(mage?.side===game.turn&&(mage.type===1||mage.type===9)&&!mage.imprisoned);
}
