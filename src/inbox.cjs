'use strict';
const {randomUUID,randomBytes}=require('node:crypto');
const {createTransport,checkEndpoint}=require('./transport.cjs');
const {agentName,stateName}=require('./status-display.js');

const READERS=['codex','cursor','workbuddy'];
const CHANNELS=['hachi','grok-bot','model','bridge'];
const newToken=()=>randomBytes(24).toString('hex');
function initial(){
 return {token:newToken(),config:{account:'',target:'',sync:false,notify:true,url:'',model:'',key:''},
  messages:[],seen:[],cursor:[],channel:'hachi'};
}
function clean(value,max=4096){
 if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('请填写 1–'+max+' 个字符。');
 return value.trim();
}
function createInbox({data=initial(),persist=()=>{},emit=()=>{},status,transport=createTransport()}){
 const pending=new Set();
 data.activity??=[];
 for(const item of data.activity)if(!item.reply)item.unread=false;
 data.archives??=[];
 const getKey=(account,target)=>JSON.stringify([account||'',target]);
 function swap(account,target){
  const c=data.config;
  const index=data.archives.findIndex(a=>getKey(a.account,a.target)===getKey(account,target));
  const restored=index<0?null:data.archives.splice(index,1)[0];
  if(c.target){
   data.archives.push({target:c.target,account:c.account||'',botName:c.botName||'',
    cursor:data.cursor,initialized:!!data.initialized,messages:data.messages.filter(m=>m.channel==='grok-bot'),listed:!!c.allBots});
  }
  data.messages=data.messages.filter(m=>m.channel!=='grok-bot').concat(restored?.messages||[]);
  data.cursor=restored?.cursor||[];data.initialized=!!restored?.initialized;lastSync=0;
  return restored?.botName||'';
 }
 function activity(agent,{state,attention,session,reply,at=Date.now()}){
  if(!READERS.includes(agent))return;
  const text=agent!=='workbuddy'&&data.capture&&typeof reply==='string'?reply.trim().slice(0,65536):'';
  const items=data.activity;
  const prev=items.findLast(m=>m.channel===agent&&(!session||!m.session||m.session===session));
  const busy=['thinking','working'].includes(state);
  const label=attention?'等待'+(attention==='permission'?'授权':'回答'):state==='idle'?'已停止或结束会话':stateName({state});
  const recent=prev&&Math.abs(at-prev.at)<30000;
  if(recent&&prev.taskState===state&&!text&&prev.label===label)return;
  if(recent&&state==='done'&&prev.taskState==='done'&&prev.reply&&prev.text===text)return;
  const merge=recent&&((busy&&['thinking','working'].includes(prev.taskState))||
   (state==='done'&&prev.taskState==='done'&&!prev.reply&&text));
  const row=merge?prev:{id:randomUUID(),channel:agent,role:'in',state:'received'};
  if(!merge)items.push(row);
  Object.assign(row,{at,session:session||row.session,taskState:state,reply:!!text,label,
   text:text||label,unread:!!text});
  if(items.length>160)items.splice(0,items.length-160);
  commit();
 }
 let afterSync;
 let syncing=false,error='',lastSync=0,backoff=0;
 for(const m of data.messages)if(m.state==='sending'){m.state='failed';m.reason='上次退出时未确认，请先核对原会话。';}
 const unread=()=>data.messages.filter(m=>m.unread).length+data.activity.filter(m=>m.unread).length;
 function view(){
  const {key,...config}=data.config;
  return {messages:data.messages.concat(data.activity),capture:!!data.capture,
   savedBots:data.archives.map(({account,target,botName})=>({account,target,botName})),config:{...config,hasKey:!!key},channel:data.channel,
   unread:unread(),syncing,error,lastSync,busy:[...pending],status:status()};
 }
 function commit(event){
  while(data.messages.length>300){
   const i=data.messages.findIndex(m=>!['sending','queued'].includes(m.state));
   if(i<0)break;
   data.messages.splice(i,1);
  }
  persist(data);emit(event);
 }
 function add(channel,role,text,state,extra={}){
  const record={id:randomUUID(),channel,role,text,at:Date.now(),unread:role==='in',state,...extra};
  data.messages.push(record);
  return record;
 }
 function push(input){
  const id=clean(input?.id,128),text=clean(input?.text,16384);
  if(data.seen.includes(id))return {duplicate:true};
  data.seen=[...data.seen.slice(-511),id];
  add('bridge','in',text,'received');
  commit('incoming');return {accepted:true};
 }
 function receipt({id,ok}){
  const row=data.messages.find(m=>m.channel==='bridge'&&m.role==='out'&&m.id===id);
  if(!row||typeof ok!=='boolean')throw Error('Invalid receipt');
  if(row.state==='queued'){
   row.state=ok?'sent':'failed';
   if(!ok)row.reason='接收端拒绝了这条消息。';
   commit(ok?'sent':'failed');
  }
  return {id,state:row.state};
 }
 function configure(next){
  if(syncing||pending.size)throw Error('请等待当前请求结束再修改连接。');
  const account=String(next.account||'').trim();
  if(account&&!/^[a-zA-Z0-9_-]{1,128}$/.test(account))throw Error('请重新选择账号。');
  const target=String(next.target||'').trim();
  if(target.length>128||/^[-]|[\x00-\x1f]/.test(target))throw Error('请检查 Bot 名称。');
  if(next.sync&&!target)throw Error('同步前请填写 Grok Bot 名称。');
  const url=next.url?checkEndpoint(next.url):'';
  const model=String(next.model||'').trim().slice(0,150);
  if(url&&!model)throw Error('请填写模型名称。');
  const changeHost=url!==data.config.url;
  const key=next.clearKey?'':String(next.key||'').trim()||(!changeHost?data.config.key:'');
  if(key&&!url)throw Error('保存密钥前请填写服务地址。');
  const botName=target!==data.config.target||account!==(data.config.account||'')?swap(account,target):data.config.botName;
  if(changeHost||model!==data.config.model||key!==data.config.key)
   data.messages=data.messages.filter(m=>m.channel!=='model');

  data.config={url,model,key,target,account,botName,allBots:!!next.allBots,sync:!!next.sync,notify:!!next.notify};
  error='';backoff=0;commit();
 }
 async function sync(manual=false,forFirstSend=false){
  const {target}=data.config;
  if(!target||syncing||(!forFirstSend&&pending.has('grok-bot')))return;
  if(!manual&&(!data.config.sync||Date.now()<backoff))return;
  syncing=true;let finish;afterSync=new Promise(resolve=>{finish=resolve;});emit();
  let event;
  try{
   const messages=await transport.thread(target,data.config.account,name=>{data.config.botName=name.slice(0,128);});
   const seen=new Set(data.cursor);
   const first=!data.initialized;
   for(const m of messages){
    const id=String(m.id);
    if(seen.has(id))continue;
    seen.add(id);
    if(['user','human','self','system','tool'].includes(m.role))continue;
    // Unknown is a documented gbot reply role. Ignore a reflected outgoing message.
    if(m.role==='unknown'&&data.messages.some(x=>x.channel==='grok-bot'&&x.role==='out'&&x.text===m.text))continue;
    add('grok-bot','in',m.text.slice(0,16384),'received',{unread:!first,history:first});
    if(!first)event='incoming';
   }
   // The history fetched during the first send predates the outgoing bubble.
   if(first){
    const i=data.messages.findIndex(m=>m.channel==='grok-bot'&&m.state==='sending');
    if(i>=0)data.messages.push(...data.messages.splice(i,1));
   }
   data.initialized=true;data.cursor=[...seen].slice(-512);
   lastSync=Date.now();error='';backoff=lastSync+15000;
  }catch(e){error=e.message;backoff=Date.now()+60000;}
  finally{syncing=false;finish();commit(event);}
  if(manual&&error)throw Error(error);
 }
 function local(text){
  const s=status();
  if(/状态|任务|进度|授权|status/i.test(text)){
   const items=s.agents.filter(a=>!a.stale);
   return items.length?'最近上报\n'+items.sort((a,b)=>Number(!!b.attention)-Number(!!a.attention))
    .map(a=>agentName(a.agent)+' · '+stateName(a)).join('\n')+'\n授权操作请回到对应工具处理。':'暂无最近上报。接入 Hook 后，开始一项新任务即可查看进度。';
  }
  if(/未读|消息|unread/.test(text))return '其他会话有 '+unread()+' 条未读消息。切到对应会话即可查看。';
  if(/时间|几点|time/i.test(text))return new Date().toLocaleString('zh-CN');
  return '我是本地小助手，可以查「任务状态」「未读消息」和「时间」。要自由对话，请切换到 Grok Bot 或模型。';
 }
 async function send(channel,raw,clientId){
  if(!CHANNELS.includes(channel))throw Error('未知会话');
  const text=clean(raw);
  const {target,url,model}=data.config;
  if(pending.has(channel))throw Error('上一条消息仍在发送。');
  if(channel==='grok-bot'&&!target)throw Error('先在连接设置中填写 Bot 名称。');
  if(channel==='model'&&(!url||!model))throw Error('先在连接设置中配置模型。');
  if(channel==='bridge'&&outbox().length>=30)throw Error('发件箱已满，请连接接收端或取消排队。');
  // Reserve the channel before any async work, including initial history.
  pending.add(channel);
  const id=typeof clientId==='string'&&/^[a-f0-9-]{36}$/i.test(clientId)?clientId:undefined;
  const row=add(channel,'out',text,'sending',id?{clientId:id}:{});
  let event='sent';
  try{
   commit('sending');
   if(channel==='bridge')row.state='queued';
   else if(channel==='grok-bot'){
    // Once a baseline exists an unrelated background read need not delay a send.
    if(!data.initialized){
     if(syncing)await afterSync;
     else await sync(true,true);
     if(!data.initialized)throw Error(error||'未能载入会话，消息未发出。');
    }
    await transport.send(target,text,data.config.account);
    backoff=Date.now()+1500;
    row.state='sent';
   }else{
    const context=data.messages.filter(m=>m.channel===channel&&m.state!=='failed').slice(-12)
     .map(m=>({role:m.role==='out'?'user':'assistant',content:m.text}));
    const reply=channel==='model'?await transport.chat({...data.config},context):local(text);
    row.state='sent';
    add(channel,'in',reply.slice(0,16384),'received');event='incoming';
   }
  }catch(e){row.state='failed';row.reason=e.message;event='failed';}
  finally{pending.delete(channel);commit(event);}
  return {id:row.id,state:row.state};
 }
 function outbox(){return data.messages.filter(m=>m.channel==='bridge'&&m.state==='queued').map(({id,text,at})=>({id,text,at}));}
 function action(name,arg){
  switch(name){
   case 'capture':
    data.capture=arg===true;break;
   case 'select':
    if(!CHANNELS.includes(arg)&&!READERS.includes(arg))throw Error('未知会话');
    data.channel=arg;break;
   case 'read':
    for(const m of data.messages.concat(data.activity))if(m.channel===arg)m.unread=false;
    break;
   case 'clear':
    if(pending.has(arg)||(arg==='grok-bot'&&syncing))throw Error('当前会话仍在处理。');
    data.activity=data.activity.filter(m=>m.channel!==arg);
    data.messages=data.messages.filter(m=>m.channel!==arg||m.state==='queued');break;
   case 'cancel':{
    const m=data.messages.find(m=>m.id===arg&&m.state==='queued');
    if(!m)throw Error('消息已不在队列。');
    m.state='cancelled';break;
   }
   case 'rotate':data.token=newToken();break;
   default:throw Error('未知操作');
  }
  commit();
 }
 return {view,send,configure,action,sync,activity,token:()=>data.token,unread,push,receipt,outbox};
}
module.exports={createInbox,initial};
