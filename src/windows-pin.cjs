'use strict';
// Electron and the Win32 WS_EX_TOPMOST flag can disagree after native window
// changes. Only read and repair the HWND of the pet that owns this controller.
function windowsPin(win){
 if(process.platform!=='win32')return null;
 const user32=require('koffi').load('user32.dll');
 const style=user32.func('int32_t __stdcall GetWindowLongW(uintptr_t hwnd, int index)');
 const setPosition=user32.func('int __stdcall SetWindowPos(uintptr_t hwnd, intptr_t after, int x, int y, int w, int h, uint32_t flags)');
 const GWL_EXSTYLE=-20,WS_EX_TOPMOST=8,HWND_TOPMOST=-1,HWND_NOTOPMOST=-2;
 const SWP_NOSIZE=1,SWP_NOMOVE=2,SWP_NOACTIVATE=16,SWP_NOOWNERZORDER=512;
 function handle(){
  const raw=win.getNativeWindowHandle();
  return raw.length===8?raw.readBigUInt64LE():raw.readUInt32LE();
 }
 return {
  pinned:()=>!!(style(handle(),GWL_EXSTYLE)&WS_EX_TOPMOST),
  set(value){
   return !!setPosition(handle(),value?HWND_TOPMOST:HWND_NOTOPMOST,0,0,0,0,
    SWP_NOSIZE|SWP_NOMOVE|SWP_NOACTIVATE|SWP_NOOWNERZORDER);
  }
 };
}
module.exports={windowsPin};
