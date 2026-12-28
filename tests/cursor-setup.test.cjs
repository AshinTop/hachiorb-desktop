'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {cursorSetup}=require('../src/cursor-setup.cjs');
test('Cursor connection diagnosis distinguishes absent, invalid, partial and configured without implying an event',t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'hachi-cursor-'));
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const config=path.join(home,'.cursor','hooks.json'),root=path.join(home,'HachiOrb','hooks');
 fs.mkdirSync(path.dirname(config));fs.mkdirSync(root,{recursive:true});
 assert.equal(cursorSetup(home),'missing');
 fs.writeFileSync(config,'{');
 assert.equal(cursorSetup(home),'invalid');
 const hooks={};
 for(const event of ['beforeSubmitPrompt','afterAgentResponse','stop','afterFileEdit']){
  hooks[event]=[{command:'powershell.exe -File "'+path.join(root,'agent-status.ps1')+'" -Event '+event}];
 }
 fs.writeFileSync(config,JSON.stringify({version:1,hooks}));
 assert.equal(cursorSetup(home),'missing');
 fs.writeFileSync(path.join(root,'agent-status.ps1'),'');
 assert.equal(cursorSetup(home),'partial');
 fs.writeFileSync(path.join(root,'cursor-reply.ps1'),'');
 assert.equal(cursorSetup(home),'ready');
});
