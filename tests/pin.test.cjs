'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {pinPet}=require('../src/pin.cjs');

function fixture(){
 const win=Object.assign(new EventEmitter(),{
  visible:true,enabled:true,pinned:true,raises:0,updates:0,
  isDestroyed(){return false;},isVisible(){return this.visible;},
  isAlwaysOnTop(){return this.pinned;},
  setAlwaysOnTop(flag){this.pinned=flag;this.updates++;},
  showInactive(){this.visible=true;this.emit('show');},
  moveTop(){this.raises++;}
 });
 return {win,pin:pinPet(win,()=>win.enabled)};
}
test('pin checks leave a healthy window alone, and repair a lost pin on blur or refresh',()=>{
 const {win,pin}=fixture();
 win.emit('blur');pin.verify();pin.apply();
 assert.equal(win.raises+win.updates,0);
 win.pinned=false;win.emit('blur');assert(win.pinned);
 win.pinned=false;pin.verify();pin.verify();
 assert(win.pinned);assert.equal(win.updates,2);assert.equal(win.raises,0);
});
test('respect hide and explicit unpin even on a display change or wake',()=>{
 const {win,pin}=fixture();
 win.visible=false;pin.recover();assert.equal(win.raises,0);assert(!win.visible);
 win.enabled=false;pin.apply();
 pin.bringForward();assert(win.visible);assert(!win.pinned);
 win.emit('restore');pin.verify();pin.recover();
 assert(!win.pinned);assert.equal(win.raises,1);
 win.enabled=true;pin.apply();assert(win.pinned);
});
test('repair only native drift, even when Electron reports pinned, without stealing focus',()=>{
 const {win}=fixture();
 let flag=false,calls=0;
 const pin=pinPet(win,()=>win.enabled,{pinned:()=>flag,set:value=>{flag=value;calls++;}});
 pin.verify();pin.verify();assert(flag);assert.equal(calls,1);assert.equal(win.raises+win.updates,0);
 win.enabled=false;pin.apply();pin.verify();assert(!flag);assert.equal(calls,2);
 win.enabled=true;win.visible=false;pin.verify();assert(!flag);
});
