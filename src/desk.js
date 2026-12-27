'use strict';
const $=id=>document.getElementById(id);
const channels={
 hachi:['H','小助手','离线可用 · 本机指令','我能查看本机最近上报的任务、未读消息和当前时间。选择一句试试。'],
 'grok-bot':['G','Grok Bot','尚未连接','指定目标 Bot 后，可以收取新消息，也可以从这里回复。授权仍在原工具处理。'],
 model:['✦','模型对话','尚未连接','连接本地模型或远程 API。模型对话和 Grok Bot 的消息分开保存。'],
 bridge:['↔','消息桥','本机程序收发','用本机接口向小球推送消息。你的回复会进入队列，接收程序确认后显示已送达。']
};
const drafts=new Map();
let data,tab='chat',channel,toastTimer,mini,lastBody,lastFace,signature='',reading=false,inFlight=false;
function node(name,text,cls){
 const el=document.createElement(name);if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
function toast(text){
 $('toast').textContent=text;$('toast').hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3900);
}
async function request(op,arg){
 const result=await window.desk.request(op,arg);
 if(result.error)throw Error(result.error);
 return result.value;
}
function run(op,arg){return request(op,arg).catch(e=>toast(e.message));}
function button(text,fn){
 const b=node('button',text);b.type='button';b.onclick=fn;return b;
}
function panel(next){
 tab=next;
 for(const b of document.querySelectorAll('[data-panel]')){
  $(b.dataset.panel).hidden=b.dataset.panel!==next;
  b.setAttribute('aria-pressed',String(b.dataset.panel===next));
 }
 if(next==='looks')appearance();
 if(next==='chat'){$('message').focus();readVisible();}
}
function select(next){
 if(channel===next)return;
 drafts.set(channel,$('message').value);
 channel=next;$('message').value=drafts.get(next)||'';
 run('select',next);render();$('message').focus();
}
function readVisible(){
 const feed=$('feed');
 if(!data||tab!=='chat'||!document.hasFocus()||reading||feed.scrollHeight-feed.scrollTop-feed.clientHeight>35)return;
 if(data.messages.some(m=>m.channel===channel&&m.unread)){
  reading=true;run('read',channel).finally(()=>{reading=false;});
 }
}
function render(){
 const {messages,config,status}=data;
 $('warning').textContent=data.warning;$('warning').hidden=!data.warning;
 $('total').textContent=data.unread||'';
 for(const b of $('channels').children){
  b.setAttribute('aria-pressed',String(channel===b.dataset.channel));
  b.querySelector('b').textContent=messages.filter(m=>m.unread&&m.channel===b.dataset.channel).length||'';
 }
 const ids=['codex','cursor','workbuddy','grok-bot'];
 ids.sort((a,b)=>Number(status.agent===b)-Number(status.agent===a));
 $('agents').replaceChildren(...ids.map(id=>{
  const a=status.agents.find(x=>x.agent===id);
  const row=node('div',HachiStatus.agentName(id),'agent');
  row.append(node('small',!a?'未上报':a.stale?'历史记录':HachiStatus.stateName(a)));
  if(a&&!a.stale)row.classList.add(a.attention?'attention':'active');
  return row;
 }));
 $('recipient').textContent=channel==='grok-bot'&&config.target?(config.botName||config.target):channels[channel][1];
 let connection=channels[channel][2];
 const isGrok=channel==='grok-bot';
 if(isGrok&&config.target)connection=data.syncing?'正在同步…':data.error||((config.sync?'自动同步':'手动同步')+(data.lastSync?' · '+new Date(data.lastSync).toLocaleTimeString():' · 尚未同步'));
 if(channel==='model'&&config.model)connection=config.model+' · '+new URL(config.url).host;
 $('connection').textContent=connection;
 $('refresh').hidden=!isGrok||!config.target;
 $('refresh').disabled=data.syncing||data.busy.includes('grok-bot');
 $('submit').disabled=data.busy.includes(channel)||inFlight;
 $('submit').textContent=$('submit').disabled?'发送中…':'发送 ↑';
 const rows=messages.filter(m=>m.channel===channel);
 $('delete').hidden=!rows.length;
 const key=JSON.stringify([channel,rows.map(m=>[m.id,m.state])]);
 if(key!==signature){
  const feed=$('feed');
  const bottom=feed.scrollHeight-feed.clientHeight-feed.scrollTop<35||feed.dataset.channel!==channel;
  signature=key;feed.dataset.channel=channel;
  feed.replaceChildren(...rows.map(bubble));
  if(!rows.length){
   const block=node('div',null,'empty'),logo=node('img');
   logo.src='../assets/app.png';logo.alt='';
   block.append(logo,node('h2',channels[channel][1]),node('p',channels[channel][3]));
   if(channel==='hachi')for(const word of ['任务状态','未读消息','现在几点'])block.append(button(word,()=>{$('message').value=word;$('send').requestSubmit();}));
   else block.append(button('连接设置',()=>panel('settings')));
   feed.append(block);
  }
  if(bottom||rows.at(-1)?.role==='out')feed.scrollTop=feed.scrollHeight;
 }
 if(tab==='looks')appearance();
 requestAnimationFrame(readVisible);
}
function bubble(m){
 const row=node('article',null,'bubble '+m.role+' '+m.state);
 const state={queued:'排队中',sent:m.channel==='grok-bot'?'已提交':'已送达',failed:'未确认',sending:'发送中',received:'收到',cancelled:'已取消'}[m.state];
 const time=new Date(m.at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 row.append(node('div',m.text),node('small',(m.history?'历史同步':time)+' · '+state+(m.reason?' · '+m.reason:'')));
 if(m.state==='failed')row.append(button('重新编辑',()=>{$('message').value=m.text;$('message').focus();}));
 if(m.state==='queued')row.append(button('取消排队',()=>{if(confirm('已被接收端取走的指令可能仍会执行。取消排队？'))run('cancel',m.id);}));
 return row;
}
function appearance(){
 if(!mini){
  mini=window.GrokBall.create($('mini'),{body:data.settings.body,emotion:data.status.emotionId});
  for(const b of data.bodies){
   const item=button(b.name,()=>run('body',b.id));item.dataset.body=b.id;$('bodies').append(item);
  }
  $('combos').append(node('h3','连贯反应 · 在桌面小球上播放'));
  const reactions={hello:'眨眼问好',giggle:'笑到流泪',wow:'星星眼',curious:'探头',rain:'淋雨了',love:'比心',nap:'打盹',focus:'灵感来了',cheer:'庆祝',magic:'变魔术',shy:'脸红',wake:'早安'};
  for(const [key,label] of Object.entries(reactions)){
   $('combos').append(button(label,()=>data.status.attention?toast('当前有待处理的提醒'):run('react',key)));
  }
  for(const [name,items] of Object.entries(data.groups)){
   $('groups').append(node('h3',name));
   for(const [id,title] of items){
    const item=button(title,()=>run('emotion',id));item.dataset.face=id;$('groups').append(item);
   }
  }
 }
 const {body}=data.settings,face=data.status.emotionId;
 if(lastBody!==body)mini.setBody(body);
 if(lastFace!==face)mini.setEmotion(face);
 lastBody=body;lastFace=face;
 $('current').textContent=data.bodies.find(b=>b.id===body).name+' · '+Object.values(data.groups).flat().find(a=>a[0]===face)?.[1];
 for(const b of document.querySelectorAll('[data-body]'))b.setAttribute('aria-pressed',String(b.dataset.body===body));
 for(const b of document.querySelectorAll('[data-face]'))b.setAttribute('aria-pressed',String(b.dataset.face===face));
 for(const input of document.querySelectorAll('[data-pref]')){
  if(input.tagName==='SELECT')input.value=data.settings.size;
  else input.checked=data.settings[input.dataset.pref];
 }
}
function populate(id,rows,value=''){
 const el=$(id);
 el.replaceChildren(new Option(id==='account'?'使用 gbot 默认账号':'也可在下方输入',''));
 for(const row of rows)el.add(new Option(row.name||row.display+(row.active?' · 当前':''),row.id));
 if(value&&![...el.options].some(o=>o.value===value))el.add(new Option('已绑定 · '+value.slice(-4),value));
 el.value=value;
}
async function findLogin(accounts){
 const id=accounts?'account':'bots', button=$(accounts?'listAccounts':'listBots');
 const current=$('account').value;
 if(!accounts&&!current)return toast('请先读取并选择账号。');
 button.disabled=true;$('loginHint').textContent='正在从本机 Grok Bot 读取…';
 try{
  const rows=await request(accounts?'accounts':'bots',current);
  if($('account').value!==current)return;
  populate(id,rows,accounts?current:'');
  $(id).disabled=false;
  $('loginHint').textContent=accounts?'已读取 '+rows.length+' 个可用账号，选择后可查找个人 Bot。':'找到 '+rows.length+' 个个人 Bot，选择后使用唯一 ID 连接。';
 }catch(err){$('loginHint').textContent=err.message;}
 finally{button.disabled=false;}
}
function configForm(){
 const c=data.config;
 populate('account',[],c.account);
 populate('bots',c.botName?[{id:c.target,name:c.botName}]:[],c.botName?c.target:'');$('bots').disabled=true;
 $('loginHint').textContent=c.account?'账号已固定，切换 Grok Bot 登录不会改变收件人。':'本机有多个账号时，请读取并选择一个。';
 for(const k of ['target','url','model'])$(k).value=c[k];
 for(const k of ['sync','notify'])$(k).checked=c[k];
 $('key').value='';$('key').placeholder=c.hasKey?'已加密保存，留空保留':'本地服务可留空';
 $('clearKey').checked=false;
 $('endpoint').textContent='http://127.0.0.1:'+data.port+' · /api/inbox · /api/outbox · /api/receipt';
 $('installed').textContent=data.gbot?'已检测到 gbot，账号和版本以同步结果为准。':'未检测到 gbot。请按接入指南安装兼容版本，再重启应用。';
}
async function start(){
 data=await request('view');channel=data.channel;$('version').textContent='v'+data.version;
 for(const [key,[symbol,name]] of Object.entries(channels)){
  const b=button('',()=>select(key));b.dataset.channel=key;
  b.append(node('span',symbol,'icon'),node('span',name),node('b'));$('channels').append(b);
 }
 for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>panel(b.dataset.panel);
 for(const el of document.querySelectorAll('[data-pref]'))el.onchange=()=>run('preference',{key:el.dataset.pref,value:el.tagName==='SELECT'?Number(el.value):el.checked});
 $('message').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();$('send').requestSubmit();}
 };
 $('send').onsubmit=async e=>{
  e.preventDefault();
  const value=$('message').value,target=channel;
  if(inFlight||!value.trim())return;
  inFlight=true;render();
  try{
   const res=await request('send',{channel:target,text:value});
   if(channel===target&&$('message').value===value)$('message').value='';
   if(drafts.get(target)===value)drafts.delete(target);
   if(res.state==='failed')toast('未确认送达，请核对会话后再试。');
  }catch(err){toast(err.message);}
  finally{inFlight=false;render();}
 };
 $('listAccounts').onclick=()=>findLogin(true);
 $('listBots').onclick=()=>findLogin(false);
 $('account').onchange=()=>{populate('bots',[]);$('bots').disabled=true;$('target').value='';$('loginHint').textContent='请选择此账号的 Bot。';};
 $('bots').onchange=()=>{$('target').value=$('bots').value;};
 $('config').onsubmit=async e=>{
  e.preventDefault();
  const arg={};
  for(const k of ['url','model','key','target','account'])arg[k]=$(k).value.trim();
  for(const k of ['notify','sync','clearKey'])arg[k]=$(k).checked;
  const changes=[];
  if(arg.target!==data.config.target||arg.account!==(data.config.account||''))changes.push('grok-bot');
  if(arg.url!==data.config.url||arg.model!==data.config.model||arg.key||arg.clearKey)changes.push('model');
  if(changes.some(k=>data.messages.some(m=>m.channel===k))&&!confirm('更换接收方会清除对应的本机会话，避免把历史记录发给其他人。继续？'))return;
  try{
   await request('configure',arg);
   for(const k of changes){drafts.delete(k);if(k===channel)$('message').value='';}
   data=await request('view');configForm();toast(data.warning||'已保存连接');
   if(changes.includes('grok-bot')&&arg.target)select('grok-bot');
   else if(changes.includes('model')&&arg.model)select('model');
   panel('chat');
  }catch(err){toast(err.message);}
 };
 $('delete').onclick=()=>{if(confirm('清空当前会话的本机记录？排队中的指令会保留，远程记录不受影响。'))run('clear',channel);};
 $('refresh').onclick=()=>run('sync').then(ok=>{if(ok)toast('同步完成');});
 $('token').onclick=()=>run('copy-token').then(ok=>{if(ok)toast('令牌已复制，60 秒后清除');});
 $('rotate').onclick=()=>{if(confirm('旧令牌将立即失效，重置？'))run('rotate').then(ok=>{if(ok)toast('已重置，请重新复制令牌');});};
 $('guide').onclick=()=>run('guide');
 $('feed').onscroll=readVisible;
 window.addEventListener('focus',readVisible);
 window.desk.subscribe(next=>{data=next;render();});
 configForm();render();panel('chat');
}
start().catch(e=>toast(e.message));
