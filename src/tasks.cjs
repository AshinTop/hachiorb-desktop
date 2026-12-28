'use strict';
const {BrowserWindow,ipcMain,screen}=require('electron');
const path=require('node:path');
const {taskGroups}=require('./status-display.js');
function taskPanel(pet,status,history){
 let win,ready=false,blurred=0;
 const finished=new Map();
 const model=()=>taskGroups(status(),history(),finished);
 function update(){
  const owner=pet();
  if(!owner||owner.isDestroyed())return;
  for(const a of status().agents||[]){
   if(a.agent==='manual'||a.state!=='done')continue;
   if(finished.size>=16&&!finished.has(a.agent))finished.delete(finished.keys().next().value);
   finished.set(a.agent,Date.parse(a.reportedAt));
  }
  if(!win||win.isDestroyed()||!ready)return;
  const data=model(),b=owner.getBounds(),area=screen.getDisplayMatching(b).workArea;
  const width=Math.min(274,area.width);
  const height=Math.min(436,area.height,152+Math.max(1,data.busy.length)*35+
   Math.max(1,data.recent.length)*35+(data.waiting.length?32+35*data.waiting.length:0));
  const right=b.x+b.width+6;
  const left=right+width<=area.x+area.width?right:b.x-width-6;
  win.setBounds({width,height,x:Math.max(area.x,Math.min(area.x+area.width-width,left)),
    y:Math.max(area.y,Math.min(area.y+area.height-height,b.y))},false);
  win.webContents.send('tasks:list',data);
 }
 function close(){if(win&&!win.isDestroyed())win.close();}
 ipcMain.on('tasks:close',e=>{if(e.sender===win?.webContents)close();});
 ipcMain.on('hachi:tasks',e=>{
  const owner=pet();
  if(owner&&e.sender===owner.webContents&&Date.now()-blurred>=220)toggle();
 });
 function toggle(){
  const owner=pet();
  if(!owner||owner.isDestroyed()||!owner.isVisible())return;
  if(win&&!win.isDestroyed()){close();return;}
  const panel=win=new BrowserWindow({parent:owner,width:274,height:238,show:false,
   frame:false,resizable:false,skipTaskbar:true,maximizable:false,minimizable:false,
   alwaysOnTop:owner.isAlwaysOnTop(),backgroundColor:'#121a2a',autoHideMenuBar:true,
   webPreferences:{preload:path.join(__dirname,'tasks-preload.cjs'),nodeIntegration:false,
    contextIsolation:true,sandbox:true,webSecurity:true,devTools:!require('electron').app.isPackaged}});
  panel.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  panel.webContents.on('will-navigate',event=>event.preventDefault());
  panel.once('ready-to-show',()=>{
   if(panel.isDestroyed()||win!==panel||!owner.isVisible())return;
   ready=true;update();panel.show();
  });
  panel.on('blur',()=>{blurred=Date.now();close();});
  owner.on('hide',close);owner.on('move',close);
  panel.once('closed',()=>{
   owner.removeListener('hide',close);owner.removeListener('move',close);
   if(win===panel){win=null;ready=false;}
  });
  panel.loadFile(path.join(__dirname,'tasks.html')).catch(()=>close());
 }
 return {update,toggle};
}
module.exports={taskPanel};
