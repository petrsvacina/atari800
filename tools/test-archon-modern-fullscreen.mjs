import assert from 'node:assert/strict';
import {CombatFullscreen} from '../archon-modern/fullscreen.mjs';
class Classes{constructor(){this.values=new Set();}toggle(name,on){on?this.values.add(name):this.values.delete(name);}has(name){return this.values.has(name);}}
function host({native=false,gesture=false,deny=false,delay=false}={}){
 const events={},panel={classList:new Classes()},body={classList:new Classes()},scroll=[];
 let settle;const doc={body,fullscreenElement:null,addEventListener:(name,fn)=>events[name]=fn},view={scrollX:12,scrollY:260,navigator:{userActivation:{isActive:gesture}},scrollTo:value=>scroll.push(value)};
 if(native){panel.requestFullscreen=async()=>{if(deny)throw Error('Gesture denied');if(delay)await new Promise(resolve=>settle=resolve);doc.fullscreenElement=panel;events.fullscreenchange();};doc.exitFullscreen=async()=>{doc.fullscreenElement=null;events.fullscreenchange();};}
 const controller=new CombatFullscreen(panel,{doc,view});return{controller,panel,doc,scroll,settle:()=>settle?.()};
}
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
{
 const {controller:c,panel,scroll}=host();c.syncCombat(true);assert(c.active&&panel.classList.has('is-fullscreen'));await c.toggle();assert(!c.active);c.syncCombat(true);assert(!c.active,'Manual exit stays respected for this duel');c.syncCombat(false);c.syncCombat(true);assert(c.active);c.syncCombat(false);assert(!c.active);assert.equal(scroll.at(-1).top,260);
}
{
 const {controller:c}=host();await c.toggle();assert(c.active);c.syncCombat(true);c.syncCombat(false);assert(c.active,'Manual fullscreen before a fight is restored');await c.toggle();assert(!c.active);
}
{
 const {controller:c,doc}=host({native:true,gesture:true});c.syncCombat(true);await flush();assert(c.native&&c.ownsNative);c.syncCombat(false);await flush();assert(!c.active&&!doc.fullscreenElement);
 c.syncCombat(true);await flush();await doc.exitFullscreen();assert(!c.active,'Browser Escape must also clear CSS fullscreen');c.syncCombat(false);
}
{
 const {controller:c}=host({native:true,gesture:true,deny:true});c.syncCombat(true);await flush();assert(c.active&&!c.native,'Denied native fullscreen still expands in-window');c.syncCombat(false);assert(!c.active);
}
{
 const {controller:c,settle}=host({native:true,gesture:true,delay:true});c.syncCombat(true);c.syncCombat(false);settle();await flush();assert(!c.active&&!c.native,'Late native entry must not leave the board fullscreen');
}
{
 const h=host({native:true,gesture:true});let enter;
 // Safari's prefixed API returns void before its fullscreen event arrives.
 h.panel.requestFullscreen=undefined;h.panel.webkitRequestFullscreen=()=>{enter=()=>{h.doc.webkitFullscreenElement=h.panel;h.controller.changed();};};
 h.doc.webkitExitFullscreen=()=>{h.doc.webkitFullscreenElement=null;h.controller.changed();};h.doc.exitFullscreen=undefined;
 h.controller.syncCombat(true);await flush();enter();assert(h.controller.ownsNative);h.controller.syncCombat(false);await flush();assert(!h.controller.active&&!h.controller.native);
 h.controller.syncCombat(true);await flush();h.controller.syncCombat(false);enter();await flush();assert(!h.controller.active&&!h.controller.native,'Late void WebKit entry must return to the board too');
}
console.log('PASS automatic arena expansion/return, scroll restoration, manual override/pre-existing fullscreen, browser Escape, native denial and delayed-entry race.');
