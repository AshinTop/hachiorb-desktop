'use strict';
// Local, opt-in reply readers. No message text goes through the public status port.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const {randomUUID,createHash}=require('node:crypto');
const shortId=value=>createHash('sha256').update(String(value)).digest('hex').slice(0,8);
const MAX=1024*1024;
function codexEvent(line,since){
 const header=line.slice(0,180);
 if(!header.includes('"event_msg"')&&!header.includes('"response_item"'))return;
 if(!/"(?:task_started|task_complete|turn_aborted|function_call|custom_tool_call)"/.test(header))return;
 let record;
 try{record=JSON.parse(line);}catch{return;}
 const {type,payload:p,timestamp}=record;
 const at=Date.parse(timestamp);
 if(!p||!Number.isFinite(at)||at<since)return;
 if(type==='response_item'&&['function_call','custom_tool_call'].includes(p.type))return {state:'working',at};
 if(type!=='event_msg')return;
 switch(p.type){
  case 'task_started':return {state:'thinking',at};
  case 'turn_aborted':return {state:'idle',at};
  case 'task_complete':return {state:'done',at,reply:typeof p.last_agent_message==='string'?p.last_agent_message:''};
 }
}
// Read only the new tail of active sessions. Never replay old conversations on restart.
function watchCodex(root,onEvent,onError){
 const since=Date.now(),files=new Map();
 let watcher,closed=false;
 async function drain(file,state){
  if(state.busy){state.dirty=true;return;}
  state.busy=true;
  try{
   const stat=await fs.promises.lstat(file);
   if(!stat.isFile()||stat.isSymbolicLink())return;
   if(state.offset>stat.size){state.offset=0;state.tail='';}
   const start=Math.max(state.offset,stat.size-2*MAX);
   if(start>state.offset)state.tail='';
   if(stat.size===start)return;
   const stream=fs.createReadStream(file,{start,end:stat.size-1,encoding:'utf8'});
   for await(const chunk of stream){
    if(closed)return;
    const rows=(state.tail+chunk).split('\n');
    state.tail=rows.pop();
    if(state.tail.length>MAX)state.tail='';
    for(const line of rows){
     const event=codexEvent(line,since);
     if(!event)continue;
     if(event.state==='working'&&state.lastWork>event.at-30000)continue;
     state.lastWork=event.state==='working'?event.at:0;
     onEvent({...event,session:shortId(path.basename(file))});
    }
   }
   state.offset=stat.size;
  }catch(e){if(e.code!=='ENOENT'&&!closed)onError();}
  finally{
   state.busy=false;
   if(state.dirty&&!closed){state.dirty=false;void drain(file,state);}
  }
 }
 try{
  watcher=fs.watch(root,{recursive:true,persistent:false},(_event,relative)=>{
   if(closed||!relative||!/^\d{4}[\\/]\d\d[\\/]\d\d[\\/]rollout-[\da-fT-]+\.jsonl$/i.test(relative))return;
   const file=path.join(root,relative);
   if(!files.has(file)){
    if(files.size>=64)files.delete(files.keys().next().value);
    files.set(file,{offset:0,tail:''});
   }
   void drain(file,files.get(file));
  });
  watcher.on('error',onError);
 }catch{onError();}
 return ()=>{closed=true;watcher?.close();files.clear();};
}
function cursorBuffer(emit){
 const pending=new Map();
 return function receive({id,event,text,status}){
  if(typeof id!=='string'||!id||id.length>300)return;
  const now=Date.now();
  for(const [key,item] of pending)if(now-item.at>20*60*1000)pending.delete(key);
  if(pending.size>=50&&!pending.has(id))pending.delete(pending.keys().next().value);
  const item=pending.get(id)||{at:now};
  if(event==='afterAgentResponse'&&typeof text==='string'&&text.trim())item.reply=text.slice(0,65536);
  else if(event==='stop'){
   if(status!=='completed'){pending.delete(id);return;}
   item.done=true;
  }else return;
  if(item.done&&item.reply){
   pending.delete(id);
   emit({state:'done',session:shortId(id),reply:item.reply});
  }else pending.set(id,item);
 };
}
// The per-launch Windows pipe descriptor contains only a random pipe name.
// Stop and response can arrive out of order. Only the final successful text is persisted.
function listenCursor(dir,onEvent,onError){
 const file=path.join(dir,'cursor.link'),name='hachiorb-'+randomUUID();
 const receive=cursorBuffer(onEvent);
 let closed=false;
 const server=net.createServer(socket=>{
  socket.setTimeout(2000,()=>socket.destroy());
  socket.on('error',()=>{});
  let body='';
  socket.setEncoding('utf8');
  socket.on('data',chunk=>{body+=chunk;if(body.length>MAX)socket.destroy();});
  socket.on('end',()=>{if(!closed)try{receive(JSON.parse(body));}catch{/* incomplete */}});
 });
 server.on('error',onError);
 server.listen('\\\\.\\pipe\\'+name,()=>{
  if(closed)return;
  try{fs.writeFileSync(file,name,{mode:0o600});}catch{onError();}
 });
 return ()=>{
  closed=true;server.close();
  try{if(fs.readFileSync(file,'utf8')===name)fs.unlinkSync(file);}catch{}
 };
}
function startReaders(dir,receive,onError){
 const root=path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'sessions');
 const a=watchCodex(root,e=>receive('codex',e),()=>onError('Codex'));
 const b=listenCursor(dir,e=>receive('cursor',e),()=>onError('Cursor'));
 return ()=>{a();b();};
}
module.exports={startReaders,codexEvent,watchCodex,cursorBuffer,listenCursor};
