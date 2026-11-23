// Crop only the old HUD margins. Native fighter/collision coordinates stay intact.
export const ARENA_VIEW=Object.freeze({x:0,y:32,width:320,height:192});
export function arenaCanvasSize(rect,pixelRatio=1){
 const width=Number(rect.width),height=Number(rect.height);
 if(!(width>0&&height>0))return{width:1152,height:691};
 const scale=Math.min(Math.max(1,Math.min(2,pixelRatio||1)),2560/Math.max(width,height));
 return{width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export function energyMeter(fighter,index){
 const x=index?308:4,y=40,width=8,height=176;
 const ratio=fighter.maxHP>0?Math.max(0,Math.min(1,fighter.hp/fighter.maxHP)):0;
 return{x,y,width,height,ratio,fillY:y+height*(1-ratio),fillHeight:height*ratio};
}
