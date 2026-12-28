'use strict';
const {randomUUID}=require('node:crypto');
const {createInbox}=require('./inbox.cjs');
const {createTransport}=require('./transport.cjs');

// The original inbox stays the default recipient, including on a 1.5.1 upgrade.
// A secondary inbox never receives the model key, bridge queue or other chats.
function createBotPool({data,status,persist,emit,transport=createTransport(),now=Date.now}){
 const primary=createInbox({data,status,persist,emit,transport});
 const peers=new Map();
 let discovering=null,discoverAt=0,notice='',generation=0,round=0;
 const config=()=>data.config;
 function known(row){
  return row.account===config().account&&row.target!==config().target&&row.listed;
 }
 function attach(row){
  if(!row.channelId)row.channelId='bot-'+randomUUID();
  if(peers.has(row.channelId))return;
  row.config={account:row.account,target:row.target,botName:row.botName,sync:true};
  row.channel='grok-bot';
  const box=createInbox({data:row,status,transport,emit,persist:()=>persist(data)});
  peers.set(row.channelId,box);
 }
 function restore(){
  peers.clear();
  if(config().allBots&&config().account)for(const row of data.archives)if(known(row))attach(row);
  if(data.channel?.startsWith('bot-')&&!peers.has(data.channel))data.channel='grok-bot';
 }
 restore();
 async function discover(){
  const {account,target,allBots}=config();
  if(!allBots||!account||!target)return;
  if(discovering)return discovering;
  const epoch=generation;
  discoverAt=now()+5*60*1000;
  discovering=(async()=>{
   try{
    const rows=await transport.bots(account);
    if(generation!==epoch)return;
    const matches=rows.filter(r=>r.name===target);
    const current=rows.find(r=>r.id===target)||(matches.length===1?matches[0]:null);
    if(!current)throw Error('请选择当前账号的个人 Bot，再开启全部同步。');
    const allowed=new Set(rows.map(r=>r.id));
    for(const row of data.archives){
     if(row.account!==account)continue;
     row.listed=allowed.has(row.target)&&row.target!==current.id;
     if(!row.listed)peers.delete(row.channelId);
    }
    for(const bot of rows){
     if(!bot.id||bot.id===current.id)continue;
     let row=data.archives.find(r=>r.account===account&&r.target===bot.id);
     if(!row){
      row={account,target:bot.id,messages:[],cursor:[],initialized:false};
      data.archives.push(row);
     }
     row.botName=bot.name;row.listed=true;
     attach(row);row.config.botName=bot.name;
    }
    if(data.channel?.startsWith('bot-')&&!peers.has(data.channel))data.channel='grok-bot';
    notice='';persist(data);
   }catch(e){
    if(generation!==epoch)return;
    notice=e.message;discoverAt=now()+60000;
   }finally{if(generation===epoch){discovering=null;emit();}}
  })();
  return discovering;
 }
 function view(){
  const res=primary.view(),bots=[];
  for(const [channel,peer] of peers){
   const v=peer.view();
   bots.push({channel,account:v.config.account,target:v.config.target,botName:v.config.botName,
    lastSync:v.lastSync,syncing:v.syncing,error:v.error});
   if(v.busy.includes('grok-bot'))res.busy.push(channel);
   res.messages.push(...v.messages.map(m=>({...m,channel})));
   res.unread+=v.unread;
  }
  return {...res,bots,botNotice:notice,discovering:!!discovering};
 }
 function configure(next){
  if(next.allBots&&(!next.account||!next.target))throw Error('请先选择固定账号和一个个人 Bot。');
  if([...peers.values()].some(p=>p.view().busy.length))throw Error('请等待消息发送结束再切换。');
  const previous=config();
  const changed=previous.target!==next.target||previous.account!==next.account||!!previous.allBots!==!!next.allBots;
  if(changed&&[...peers.values()].some(p=>p.view().syncing))throw Error('正在同步其他 Bot，请稍后切换。');
  primary.configure(next);
  if(changed){
   generation++;discovering=null;notice='';discoverAt=0;restore();
   persist(data);emit();
  }
 }
 function action(op,arg){
  if(peers.has(arg)&&['read','clear','select'].includes(op)){
   if(op==='select'){data.channel=arg;persist(data);emit();return;}
   return peers.get(arg).action(op,'grok-bot');
  }
  return primary.action(op,arg);
 }
 async function sync(manual=false,channel='grok-bot'){
  if(manual){
   if(channel==='grok-bot')await primary.sync(true);
   else if(peers.has(channel))await peers.get(channel).sync(true);
   else throw Error('请重新选择会话。');
   if(config().allBots&&now()>=discoverAt)await discover();
   return;
  }
  if(!config().sync)return;
  if(config().allBots&&now()>=discoverAt)void discover();
  // Stagger CLI invocations so a slow account cannot spawn a process per bot.
  const boxes=[primary,...peers.values()];
  const index=round++%boxes.length;
  await boxes[index].sync();
 }
 function send(channel,text,clientId){
  if(peers.has(channel))return peers.get(channel).send('grok-bot',text,clientId);
  return primary.send(channel,text,clientId);
 }
 return {...primary,configure,action,sync,send,view,discover,
  unread:()=>primary.unread()+[...peers.values()].reduce((sum,p)=>sum+p.unread(),0)};
}
module.exports={createBotPool};
