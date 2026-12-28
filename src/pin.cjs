'use strict';
// Never raise a healthy window on a timer or request keyboard focus.
function pinPet(win,enabled,native=null){
 function apply(){
  if(win.isDestroyed())return;
  const pin=enabled();
  if(win.isAlwaysOnTop()!==pin)win.setAlwaysOnTop(pin,'floating');
  if(native&&native.pinned()!==pin)native.set(pin);
 }
 function verify(){
  if(!win.isDestroyed()&&win.isVisible()&&enabled())apply();
 }
 function recover(){
  if(win.isDestroyed()||!win.isVisible()||!enabled())return;
  apply();
  win.moveTop();
 }
 function bringForward(){
  if(win.isDestroyed())return;
  if(!win.isVisible())win.showInactive();
  apply();
  win.moveTop();
 }
 win.on('show',recover);
 win.on('restore',recover);
 win.on('blur',verify);
 return {apply,recover,verify,bringForward};
}
module.exports={pinPet};
