import assert from 'node:assert/strict';
import {spellPanelLayout,showFullscreenSpells} from '../archon-modern/spell-panel.mjs';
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
console.log('PASS fullscreen mage/spell visibility for both sides, pause/combat/movement guards, and 7 wide/narrow layouts without covering board squares.');
