'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desk',Object.freeze({
 request:(op,arg)=>ipcRenderer.invoke('desk:request',op,arg),
 subscribe:cb=>ipcRenderer.on('desk:update',(_e,value)=>cb(value))
}));
