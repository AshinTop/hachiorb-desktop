'use strict';
const {app,BrowserWindow,Notification,ipcMain,safeStorage,clipboard,screen,shell,dialog}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
const {cursorSetup}=require('./cursor-setup.cjs');
const {startReaders}=require('./agent-replies.cjs');
const {initial}=require('./inbox.cjs');
const {createBotPool}=require('./bot-pool.cjs');
const {gbotBin,createTransport}=require('./transport.cjs');
const {webUrl}=require('./markdown.js');
const {BODIES}=require('./ball-catalog.cjs');
const {EMOTIONS}=require('./bridge.cjs');

function createDesk({record,pet,status,settings,port,tray,changeBody,changeEmotion,groups,update}){
 const file=path.join(app.getPath('userData'),'inbox.bin');
 let win=null,notifier,warning='',blocked=false;
 let data=initial();
 try{
  if(!safeStorage.isEncryptionAvailable())throw Error();
  if(fs.existsSync(file))data=JSON.parse(safeStorage.decryptString(fs.readFileSync(file)));
 }catch{
  blocked=true;warning='无法解密本机存档。本次仅使用内存，原文件保持不变。';
 }
 function persist(next){
  if(blocked)return;
  try{
   fs.writeFileSync(file+'.tmp',safeStorage.encryptString(JSON.stringify(next)));
   fs.renameSync(file+'.tmp',file);
   warning='';
  }catch{warning='本机保存失败，请检查磁盘和权限。当前更改可能丢失。';}
 }
 let cursorChecked=0,cursorState;
 function snapshot(){
  if(Date.now()-cursorChecked>5000){
   cursorState=cursorSetup();cursorChecked=Date.now();
  }
  return {...mail.view(),cursorSetup:cursorState,settings:settings(),port:port(),version:app.getVersion(),warning:warning||readerWarning,
   gbot:!!gbotBin(),bodies:BODIES,groups};
 }
 const tasks=require('./tasks.cjs').taskPanel(pet,status,()=>data.activity);
 function publish(event){
  tasks.update();
  const orb=pet();
  if(orb&&!orb.isDestroyed())orb.webContents.send('hachi:pulse',{event,count:mail.unread()});
  if(win&&!win.isDestroyed())win.webContents.send('desk:update',snapshot());
  if(event==='incoming'&&data.config.notify&&!win?.isFocused()&&Notification.isSupported()){
   notifier?.close();
   notifier=new Notification({title:'HachiOrb · 新消息',body:'有新消息，点击打开消息中心。',silent:true,
    icon:path.join(__dirname,'../assets/app.png')});
   notifier.on('click',open); notifier.show();
  }
  tray();
 }
 const mail=createBotPool({data,status,persist,emit:publish});
 let readerWarning='',stopReaders;
 function readers(){
  stopReaders?.();stopReaders=null;readerWarning='';
  if(blocked||!data.capture)return;
  stopReaders=startReaders(app.getPath('userData'),record,agent=>{
   readerWarning=agent+' 自动读取不可用，请检查本机配置。';publish();
  });
 }
 persist(data);
 app.once('before-quit',()=>stopReaders?.());
 function open(){
  if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.show();win.focus();return;}
  const bounds=pet().getBounds(),area=screen.getDisplayMatching(bounds).workArea;
  const w=Math.min(790,area.width),h=Math.min(710,area.height);
  const x=bounds.x-area.x>w?bounds.x-w-4:area.x+Math.round((area.width-w)/2);
  const y=Math.max(area.y,Math.min(bounds.y+bounds.height-h,area.y+area.height-h));
  win=new BrowserWindow({title:'HachiOrb · 消息中心',x:Math.max(area.x,x),y,width:w,height:h,minWidth:Math.min(w,420),
   minHeight:Math.min(h,500),show:false,autoHideMenuBar:true,backgroundColor:'#101527',
   icon:path.join(__dirname,'../assets/app.png'),
   webPreferences:{preload:path.join(__dirname,'desk-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,
    webSecurity:true,devTools:!app.isPackaged}});
  win.setMenu(null);
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.once('ready-to-show',()=>win?.show());
  win.once('closed',()=>{win=null;});
  win.loadFile(path.join(__dirname,'desk.html'));
 }
 ipcMain.on('hachi:open',e=>{if(e.sender===pet()?.webContents)open();});
 ipcMain.handle('desk:request',async(e,op,arg)=>{
  if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('Forbidden');
  try{
   switch(op){
    case 'accounts':return {value:await createTransport().accounts()};
    case 'bots':return {value:await createTransport().bots(arg)};
    case 'view':return {value:snapshot()};
    case 'send':return {value:await mail.send(arg.channel,arg.text,arg.clientId)};
    case 'capture':
     if(blocked)throw Error('本机加密存储不可用。');
     mail.action('capture',arg);readers();publish();break;
    case 'configure':mail.configure(arg);if(arg.allBots)void mail.discover();break;
    case 'sync':await mail.sync(true,arg);break;
    case 'discover':await mail.discover();break;
    case 'body':changeBody(arg);publish('style');break;
    case 'react':if(['hello','giggle','wow','curious','rain','love','nap','focus','cheer','magic','shy','wake'].includes(arg))publish(arg);break;
    case 'emotion':if(EMOTIONS.has(arg))changeEmotion(arg);break;
    case 'preference':update(arg);publish();break;
    case 'open-link':{
     const url=webUrl(arg);
     if(!url)throw Error('仅支持网页链接。');
     const {response}=await dialog.showMessageBox(win,{
      type:'question',message:'在默认浏览器打开此链接？',detail:url,
      buttons:['取消','打开网页'],defaultId:0,cancelId:0
     });
     if(response===1)await shell.openExternal(url);
     break;
    }
    case 'guide':await shell.openExternal('https://github.com/AshinTop/hachiorb-desktop/blob/main/INTEGRATIONS.md');break;
    case 'copy-token':{
     const token=mail.token();
     clipboard.writeText(token);
     setTimeout(()=>{if(clipboard.readText()===token)clipboard.clear();},60000).unref();
     break;
    }
    default:mail.action(op,arg);
   }
   return {value:true};
  }catch(err){return {error:err.message};}
 });
 const timer=setInterval(()=>mail.sync().catch(()=>{}),3500);
 app.once('before-quit',()=>{clearInterval(timer);notifier?.close();});
 return {mail,open,publish,readers,toggleTasks:tasks.toggle};
}
module.exports={createDesk};
