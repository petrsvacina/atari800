import assert from 'node:assert/strict';
import {spellPanelLayout,boardPanelLayout,showFullscreenSpells,showFullscreenInfo} from '../archon-modern/spell-panel.mjs';
for(const [width,height]of [[1440,807],[1920,900],[2880,1700],[1024,900],[390,630],[320,480],[844,280]]){
 const layout=spellPanelLayout({width,height}),boardSide=Math.min(width-layout.paddingLeft,height),boardLeft=layout.paddingLeft+(width-layout.paddingLeft-boardSide)/2;
 assert(layout.width>0&&layout.width<=280);assert(12+layout.width<boardLeft,'Spells must not cover the playable board');assert(width-layout.paddingLeft>0);
 if((width-Math.min(width,height))/2>=192)assert.equal(layout.paddingLeft,0,'Wide desktop preserves board size and centering');
}
const game={phase:'board',turn:'light',aiTurn:false,selectedUnit:{side:'light',type:1}};
assert(showFullscreenSpells(game,{fullscreen:true}));
for(const flags of [{fullscreen:false},{fullscreen:true,paused:true},{fullscreen:true,moving:true}])assert(!showFullscreenSpells(game,flags));
for(const phase of ['arena-intro','arena','arena-result','over'])assert(!showFullscreenSpells({...game,phase},{fullscreen:true}));
assert(!showFullscreenSpells({...game,aiTurn:true},{fullscreen:true}));assert(!showFullscreenSpells({...game,selectedUnit:{side:'dark',type:9}},{fullscreen:true}));
assert(!showFullscreenSpells({...game,selectedUnit:{side:'light',type:7}},{fullscreen:true}));assert(!showFullscreenSpells({...game,selectedUnit:{side:'light',type:1,imprisoned:true}},{fullscreen:true}));
assert(showFullscreenSpells({...game,turn:'dark',selectedUnit:{side:'dark',type:9}},{fullscreen:true}));
assert(showFullscreenSpells({...game,selectedUnit:null,spell:{key:'revive',stage:1}},{fullscreen:true}));
assert(showFullscreenInfo({...game,aiTurn:true,selectedUnit:null},{fullscreen:true}));assert(!showFullscreenInfo(null,{fullscreen:true}));assert(!showFullscreenInfo(game,{fullscreen:false}));assert(!showFullscreenInfo(game,{fullscreen:true,paused:true}));for(const phase of ['arena-intro','arena','arena-result','over'])assert(!showFullscreenInfo({...game,phase},{fullscreen:true}));
let layouts=0;
for(const [width,height]of [[1440,807],[1920,900],[2880,1700],[1024,900],[390,630],[320,480],[700,700],[844,280]])for(const left of [false,true])for(const right of [false,true]){
 const layout=boardPanelLayout({width,height},{left,right}),w=width-layout.paddingLeft-layout.paddingRight,h=height-layout.paddingBottom,side=Math.min(w,h),x=layout.paddingLeft+(w-side)/2,y=(h-side)/2;
 assert(w>0&&h>0);if(left)assert(12+layout.leftWidth<x,'Left spells cover the board');
 if(right){if(layout.bottom){assert(height-12-layout.infoHeight>y+side,'Bottom information covers the board');assert.equal(layout.rightWidth,width-24);}else assert(width-12-layout.rightWidth>x+side,'Right information covers the board');}
 if((width-Math.min(width,height))/2>=192){assert.equal(layout.paddingLeft,0);assert.equal(layout.paddingRight,0);assert.equal(layout.paddingBottom,0);}layouts++;
}
console.log(`PASS mage/info visibility, both sides and pause/combat guards; 7 legacy left layouts plus ${layouts} two-sided/portrait layouts without covering board squares.`);
