'use strict';
// Inspect only HachiOrb's Cursor registrations. Never execute commands from the config.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
function cursorSetup(home=os.homedir()){
 const file=path.join(home,'.cursor','hooks.json');
 let hooks;
 try{
  if(fs.statSync(file).size>1024*1024)return 'invalid';
  hooks=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')).hooks;
 }catch(e){return e.code==='ENOENT'?'missing':'invalid';}
 if(!hooks||typeof hooks!=='object')return 'invalid';
 const installed=event=>Array.isArray(hooks[event])&&hooks[event].some(item=>{
  if(typeof item?.command!=='string')return false;
  const m=/-File\s+"([^"]*[\\/]HachiOrb[\\/]hooks[\\/]agent-status\.ps1)"\s+-Event\s+(\w+)\s*$/i.exec(item.command);
  if(!m||m[2]!==event||!path.isAbsolute(m[1])||/^[/\\]{2}/.test(m[1]))return false;
  return fs.existsSync(m[1])&&(!['stop','afterAgentResponse'].includes(event)||fs.existsSync(path.join(path.dirname(m[1]),'cursor-reply.ps1')));
 });
 if(!installed('beforeSubmitPrompt'))return 'missing';
 return ['stop','afterAgentResponse','afterFileEdit'].every(installed)?'ready':'partial';
}
module.exports={cursorSetup};