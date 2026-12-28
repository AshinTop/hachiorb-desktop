'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('tasks',Object.freeze({
 listen:fn=>ipcRenderer.on('tasks:list',(_e,data)=>fn(data)),
 close:()=>ipcRenderer.send('tasks:close')
}));
