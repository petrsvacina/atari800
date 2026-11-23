export const BOARD=Object.freeze({x:72,y:72,cell:112,width:1152,height:1152,size:9});
export function cellCenter(x,y){return{x:BOARD.x+(x+.5)*BOARD.cell,y:BOARD.y+(y+.5)*BOARD.cell};}
export function boardPoint(rect,clientX,clientY){
  if(!(rect.width>0&&rect.height>0))return null;
  const scale=Math.min(rect.width/BOARD.width,rect.height/BOARD.height);
  const x=(clientX-rect.left-(rect.width-BOARD.width*scale)/2)/scale;
  const y=(clientY-rect.top-(rect.height-BOARD.height*scale)/2)/scale;
  const column=Math.floor((x-BOARD.x)/BOARD.cell),row=Math.floor((y-BOARD.y)/BOARD.cell);
  return column>=0&&column<9&&row>=0&&row<9?{x:column,y:row}:null;
}
