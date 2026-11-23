import assert from 'node:assert/strict';
import {BOARD,boardPoint,cellCenter} from '../archon-modern/coordinates.mjs';

assert.deepEqual(BOARD,{x:72,y:72,cell:112,width:1152,height:1152,size:9});
const rects=[
  {name:'native',left:0,top:0,width:1152,height:1152},
  {name:'desktop',left:248,top:144,width:1008,height:1008},
  {name:'mobile portrait letterbox',left:12,top:212,width:366,height:580},
  {name:'desktop landscape letterbox',left:25,top:100,width:1440,height:800},
  {name:'fractional responsive box',left:16.375,top:98.25,width:397.75,height:327.125},
];
function client(rect,x,y){
  const scale=Math.min(rect.width/BOARD.width,rect.height/BOARD.height);
  return[rect.left+(rect.width-BOARD.width*scale)/2+x*scale,rect.top+(rect.height-BOARD.height*scale)/2+y*scale];
}
let hits=0,misses=0;
const epsilon=1e-4,far=BOARD.x+BOARD.size*BOARD.cell;
for(const rect of rects){
  for(let y=0;y<9;y++)for(let x=0;x<9;x++){
    const centre=cellCenter(x,y);
    assert.deepEqual(centre,{x:BOARD.x+(x+.5)*BOARD.cell,y:BOARD.y+(y+.5)*BOARD.cell});
    const points=[[centre.x,centre.y],
      [BOARD.x+x*BOARD.cell+epsilon,BOARD.y+y*BOARD.cell+epsilon],
      [BOARD.x+(x+1)*BOARD.cell-epsilon,BOARD.y+y*BOARD.cell+epsilon],
      [BOARD.x+x*BOARD.cell+epsilon,BOARD.y+(y+1)*BOARD.cell-epsilon],
      [BOARD.x+(x+1)*BOARD.cell-epsilon,BOARD.y+(y+1)*BOARD.cell-epsilon]];
    for(const p of points){assert.deepEqual(boardPoint(rect,...client(rect,...p)),{x,y},`${rect.name} square ${x},${y}`);hits++;}
  }
  const middle=BOARD.width/2;
  for(const p of [[BOARD.x-epsilon,middle],[far+epsilon,middle],[middle,BOARD.y-epsilon],[middle,far+epsilon],
    [0,0],[1152,1152],[-1,middle],[1153,middle],[middle,-1],[middle,1153]]){
    assert.equal(boardPoint(rect,...client(rect,...p)),null,`${rect.name} outside ${p}`);misses++;
  }
  // CSS object-fit:contain letterbox must never select a square.
  for(const p of [[rect.left+epsilon,rect.top+epsilon],[rect.left+rect.width-epsilon,rect.top+rect.height-epsilon]]){
    assert.equal(boardPoint(rect,...p),null,`${rect.name} CSS border/letterbox`);misses++;
  }
}
const native=rects[0];
assert.deepEqual(boardPoint(native,72,72),{x:0,y:0});
assert.deepEqual(boardPoint(native,1080-epsilon,1080-epsilon),{x:8,y:8});
assert.equal(boardPoint(native,1080,600),null);assert.equal(boardPoint(native,600,1080),null);
for(const [width,height] of [[0,1152],[1152,0],[-1,1152]])assert.equal(boardPoint({left:0,top:0,width,height},72,72),null);
assert.equal(boardPoint(native,NaN,600),null);assert.equal(boardPoint(native,600,Infinity),null);
console.log(`PASS all 81 squares at ${rects.length} desktop/mobile/letterboxed sizes: ${hits} centre/corner roundtrips, ${misses} outside-board rejections, half-open board edges and invalid rectangles.`);
