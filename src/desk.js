'use strict';
const $=id=>document.getElementById(id);
const channels={
 hachi:['H','小助手','离线可用 · 本机指令','我能查看本机最近上报的任务、未读消息和当前时间。选择一句试试。'],
 'grok-bot':['G','Grok Bot','尚未连接','指定目标 Bot 后，可以收取新消息，也可以从这里回复。授权仍在原工具处理。'],
 codex:['C','Codex','本机任务','等待 Codex 新任务。启用自动接收后，进度和最终回复会出现在这里。'],
 cursor:['↗','Cursor','本机任务','等待 Cursor Agent 事件。安装或更新 Hook 后，在 Cursor 中开始一轮新任务。'],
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
 if(next==='chat'){focusThread();readVisible();}
}
const reader=()=>['codex','cursor'].includes(channel);
function focusThread(){$(reader()?'feed':'message').focus();}
function botLabel(c){
 return (c.account?'账号 …'+c.account.slice(-5):'默认账号')+' · Bot …'+c.target.slice(-6);
}
function select(next){
 if(channel===next)return;
 drafts.set(channel,$('message').value);
 revealChannel(next);
 channel=next;$('message').value=drafts.get(next)||'';
 run('select',next);render();focusThread();
}
function readVisible(){
 const feed=$('feed');
 if(!data||tab!=='chat'||!document.hasFocus()||reading||feed.scrollHeight-feed.scrollTop-feed.clientHeight>35)return;
 if(data.messages.some(m=>m.channel===channel&&m.unread)){
  reading=true;run('read',channel).finally(()=>{reading=false;});
 }
}
const compact=matchMedia('(max-width:630px)');
function filterBots(){
 const search=$('botFilter').value.trim().toLowerCase();
 const list=document.querySelectorAll('#groks button');
 for(const b of list){
  const bot=b.dataset.channel==='grok-bot'?data.config:data.bots.find(x=>x.channel===b.dataset.channel);
  b.hidden=!!search&&!(b.textContent+' '+bot?.target).toLowerCase().includes(search);
 }
 $('noBots').hidden=[...list].some(b=>!b.hidden);
}
function revealChannel(key){
 const btn=[...document.querySelectorAll('#channels button')].find(b=>b.dataset.channel===key);
 if(!btn)return;
 const group=btn.closest('details');
 if(btn.hidden){$('botFilter').value='';filterBots();}
 group.open=true;
 if(compact.matches)for(const other of document.querySelectorAll('aside details'))if(other!==group)other.open=false;
 if(tab==='chat')requestAnimationFrame(()=>btn.scrollIntoView({block:'nearest',inline:'nearest'}));
}
function groupPrefs(){
 const groups=[...document.querySelectorAll('aside details')];
 for(const group of groups){
  const saved=localStorage.getItem('group-'+group.id);
  if(saved!==null)group.open=saved==='open';
  group.addEventListener('toggle',()=>{
   if(compact.matches&&group.open)for(const other of groups)if(other!==group)other.open=false;
   if(!compact.matches)localStorage.setItem('group-'+group.id,group.open?'open':'closed');
  });
 }
 $('botFilter').addEventListener('input',filterBots);
 compact.addEventListener('change',()=>{
  if(compact.matches)revealChannel(channel);
  else for(const g of groups){
   const saved=localStorage.getItem('group-'+g.id);
   g.open=saved===null?g.id!=='recent':saved==='open';
  }
 });
 if(compact.matches)revealChannel(channel);
}
let botSignature='';
function updateBotList(config){
 const sig=JSON.stringify([config.account,config.target,config.botName,data.bots.map(b=>[b.channel,b.botName,b.target])]);
 if(sig===botSignature)return;
 botSignature=sig;
 const main=document.querySelector('[data-channel="grok-bot"]');
 main.children[1].textContent=config.botName||config.target||'Grok Bot';
 main.title=config.target?botLabel(config):'Grok Bot';
 for(const b of document.querySelectorAll('[data-channel^="bot-"]')){
  if(b.tagName==='BUTTON')b.remove();
 }
 for(const key of Object.keys(channels))if(key.startsWith('bot-'))delete channels[key];
 let previous=main;
 for(const bot of data.bots){
  const name=bot.botName||bot.target;
  channels[bot.channel]=['G',name,'','等待同步当前 Bot 的回复。'];
  const b=button('',()=>select(bot.channel));b.dataset.channel=bot.channel;b.title=botLabel(bot);
  b.append(node('span','G','icon'),node('span',name),node('b'));
  previous.after(b);previous=b;
 }
 const names=[main,...document.querySelectorAll('button[data-channel^="bot-"]')];
 for(const b of names){
  const target=b===main?config:data.bots.find(t=>t.channel===b.dataset.channel);
  if(!target.target)continue;
  const detail=node('small','Grok · …'+target.target.slice(-6));b.children[1].append(detail);
 }
 if(!channels[channel]){channel='grok-bot';$('message').value='';}
 $('botCount').textContent=config.target?String(names.length):'';
 $('botFilter').hidden=names.length<5;
 if($('botFilter').hidden)$('botFilter').value='';
 filterBots();
}
function render(){
 const {messages,config,status}=data;
 updateBotList(config);
 $('botNotice').textContent=data.botNotice||(config.allBots?(data.discovering?'正在查找个人 Bot…':'当前账号 · '+(1+data.bots.length)+' 个个人 Bot'):'');
 $('warning').textContent=data.warning;$('warning').hidden=!data.warning;
 $('total').textContent=data.unread||'';
 for(const b of document.querySelectorAll('#channels button')){
  b.setAttribute('aria-pressed',String(channel===b.dataset.channel));
  b.querySelector('b').textContent=messages.filter(m=>m.unread&&m.channel===b.dataset.channel).length||'';
 }
 for(const group of document.querySelectorAll('#channels details')){
  const total=[...group.querySelectorAll('button b')].reduce((n,b)=>n+Number(b.textContent),0);
  group.querySelector('summary b').textContent=total||'';
  group.classList.toggle('current',!!group.querySelector('[aria-pressed=true]'));
 }
 const notice=status.agents.find(a=>!a.stale&&a.attention);
 $('activityHint').textContent=notice?HachiStatus.stateName(notice):'';
 const ids=['codex','cursor','workbuddy','grok-bot'];
 ids.sort((a,b)=>Number(status.agent===b)-Number(status.agent===a));
 $('agents').replaceChildren(...ids.map(id=>{
  const a=status.agents.find(x=>x.agent===id);
  const supported=['codex','cursor','grok-bot'].includes(id);
  const row=supported?button(HachiStatus.agentName(id),()=>select(id)):node('div',HachiStatus.agentName(id));
  row.className='agent';
  const grok=id==='grok-bot'&&config.target;
  const recent=messages.findLast(m=>m.channel===id);
  row.append(node('small',grok?(data.error?'同步异常':data.lastSync?'已同步':'待同步'):
   !a?(recent?'有记录':'未上报'):a.stale?'上次 · '+HachiStatus.stateName(a):HachiStatus.stateName(a)));
  if(a)row.title='最近上报 '+new Date(a.reportedAt).toLocaleString('zh-CN');
  if(a&&!a.stale)row.classList.add(a.attention?'attention':'active');
  return row;
 }));
 $('recipient').textContent=channel==='grok-bot'&&config.target?(config.botName||config.target):channels[channel][1];
 let connection=channels[channel][2];
 const peer=data.bots.find(b=>b.channel===channel);
 const isGrok=channel==='grok-bot'||!!peer;
 const bot=peer||config,info=peer||data;
 if(isGrok&&bot.target)connection=info.syncing?'正在同步…':info.error||((config.sync?'自动同步':'手动同步')+(info.lastSync?' · '+new Date(info.lastSync).toLocaleTimeString():' · 尚未同步'));
 if(channel==='model'&&config.model)connection=config.model+' · '+new URL(config.url).host;
 if(isGrok&&bot.target)connection=botLabel(bot)+' · '+connection;
 if(reader())connection=data.capture?'自动接收 · 仅本机加密保存':'仅状态上报 · 可在连接中开启回复';
 $('readOnly').hidden=!reader();$('send').hidden=reader();
 $('connection').textContent=connection;
 $('refresh').hidden=!isGrok||!config.target;
 $('refresh').disabled=info.syncing||data.busy.includes(channel);
 $('submit').disabled=data.busy.includes(channel)||inFlight;
 $('submit').textContent=$('submit').disabled?'发送中…':'发送 ↑';
 const rows=messages.filter(m=>m.channel===channel);
 $('delete').hidden=!rows.length;
 const key=JSON.stringify([channel,rows.map(m=>[m.id,m.state,m.at,m.label,m.reply])]);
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
 if(m.taskState){
  if(!m.reply)row.classList.add('progress');
  row.append(node('div',m.text),node('small',[new Date(m.at).toLocaleString('zh-CN'),m.reply?'最终回复':'任务状态',m.session&&'会话 '+m.session].filter(Boolean).join(' · ')));
  return row;
 }
 const state={queued:'排队中',sent:(m.channel==='grok-bot'||m.channel.startsWith('bot-'))?'已提交':'已送达',failed:'未确认',sending:'发送中',received:'收到',cancelled:'已取消'}[m.state];
 const time=new Date(m.at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 row.append(node('div',m.text),node('small',(m.history?'历史同步':time)+' · '+state+(m.reason?' · '+m.reason:'')));
 if(m.state==='failed')row.append(button('重新编辑',()=>{$('message').value=m.text;$('message').focus();}));
 if(m.state==='queued')row.append(button('取消排队',()=>{if(confirm('已被接收端取走的指令可能仍会执行。取消排队？'))run('cancel',m.id);}));
 return row;
}
function appearance(){
 if(!mini){
  for(const n of HachiFace.sizes)document.querySelector('[data-pref=size]').add(new Option(n,n));
  for(const [k,v] of Object.entries(HachiFace.modes))document.querySelector('[data-pref=facing]').add(new Option(v,k));
  HachiFace.tune(data.settings.body);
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
 HachiFace.orient($('mini'),data.settings);
 if(lastBody!==body){HachiFace.tune(body);mini.setBody(body);}
 if(lastBody!==body||lastFace!==face)mini.setEmotion(face);
 lastBody=body;lastFace=face;
 $('current').textContent=data.bodies.find(b=>b.id===body).name+' · '+Object.values(data.groups).flat().find(a=>a[0]===face)?.[1];
 for(const b of document.querySelectorAll('[data-body]'))b.setAttribute('aria-pressed',String(b.dataset.body===body));
 for(const b of document.querySelectorAll('[data-face]'))b.setAttribute('aria-pressed',String(b.dataset.face===face));
 for(const input of document.querySelectorAll('[data-pref]')){
  if(input.tagName==='SELECT')input.value=data.settings[input.dataset.pref];
  else input.checked=data.settings[input.dataset.pref];
 }
}
function populate(id,rows,value=''){
 const el=$(id);
 el.replaceChildren(new Option(id==='account'?'使用 gbot 默认账号':'也可在下方输入',''));
 for(const row of rows)el.add(new Option(row.name?row.name+' · …'+row.id.slice(-6):row.display+(row.active?' · 当前':''),row.id));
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
 $('capture').checked=data.capture;
 $('savedLabel').hidden=!data.savedBots.length;
 $('savedBots').replaceChildren(new Option('选择后点保存切换',''),...data.savedBots.map((bot,i)=>
   new Option((bot.botName||bot.target)+' · '+botLabel(bot),String(i))));
 populate('account',[],c.account);
 populate('bots',c.botName?[{id:c.target,name:c.botName}]:[],c.botName?c.target:'');$('bots').disabled=true;
 $('loginHint').textContent=c.account?'账号已固定，切换 Grok Bot 登录不会改变收件人。':'本机有多个账号时，请读取并选择一个。';
 for(const k of ['target','url','model'])$(k).value=c[k];
 for(const k of ['sync','notify','allBots'])$(k).checked=c[k];
 $('key').value='';$('key').placeholder=c.hasKey?'已加密保存，留空保留':'本地服务可留空';
 $('clearKey').checked=false;
 $('endpoint').textContent='http://127.0.0.1:'+data.port+' · /api/inbox · /api/outbox · /api/receipt';
 $('installed').textContent=data.gbot?'已检测到 gbot，账号和版本以同步结果为准。':'未检测到 gbot。请按接入指南安装兼容版本，再重启应用。';
}
async function start(){
 data=await request('view');channel=data.channel;$('version').textContent='v'+data.version;
 for(const [key,[symbol,name]] of Object.entries(channels)){
  const b=button('',()=>select(key));b.dataset.channel=key;
  b.append(node('span',symbol,'icon'),node('span',name),node('b'));const id=key==='grok-bot'?'groks':['codex','cursor'].includes(key)?'tasks':'tools';
  $(id).querySelector('.items').append(b);
 }
 for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>panel(b.dataset.panel);
 for(const el of document.querySelectorAll('[data-pref]'))el.onchange=()=>run('preference',{key:el.dataset.pref,value:el.dataset.pref==='size'?Number(el.value):el.tagName==='SELECT'?el.value:el.checked});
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
 $('manage').onclick=()=>panel('settings');
 $('capture').onchange=async()=>{
  try{await request('capture',$('capture').checked);toast($('capture').checked?'将接收新任务和回复':'已停止接收回复');}
  catch(e){$('capture').checked=data.capture;toast(e.message);}
 };
 $('savedBots').onchange=()=>{
  if(!$('savedBots').value){configForm();return;}
  const bot=data.savedBots[Number($('savedBots').value)];
  populate('account',[],bot.account);populate('bots',[{id:bot.target,name:bot.botName||bot.target}],bot.target);
  $('target').value=bot.target;$('bots').disabled=true;
  $('loginHint').textContent='保存后切回 '+botLabel(bot);
 };
 $('listAccounts').onclick=()=>findLogin(true);
 $('listBots').onclick=()=>findLogin(false);
 $('account').onchange=()=>{$('allBots').checked=false;populate('bots',[]);$('bots').disabled=true;$('target').value='';$('loginHint').textContent='请选择此账号的 Bot。';};
 $('bots').onchange=()=>{$('target').value=$('bots').value;};
 $('config').onsubmit=async e=>{
  e.preventDefault();
  const arg={};
  for(const k of ['url','model','key','target','account'])arg[k]=$(k).value.trim();
  for(const k of ['notify','sync','allBots','clearKey'])arg[k]=$(k).checked;
  const changes=[];
  if(arg.target!==data.config.target||arg.account!==(data.config.account||''))changes.push('grok-bot');
  if(arg.url!==data.config.url||arg.model!==data.config.model||arg.key||arg.clearKey)changes.push('model');
  if(arg.allBots&&(!arg.account||!arg.target)){toast('先读取账号并选择一个个人 Bot。');return;}
  if (changes.includes('model')&&data.messages.some(m=>m.channel==='model')&&!confirm('更换模型连接会清除模型对话。继续？'))return;
  try{
   await request('configure',arg);
   if(changes.includes('grok-bot')){
    for(const key of drafts.keys())if(key.startsWith('bot-'))drafts.delete(key);
    if(channel.startsWith('bot-'))$('message').value='';
   }
   for(const k of changes){drafts.delete(k);if(k===channel)$('message').value='';}
   data=await request('view');configForm();toast(data.warning||'已保存连接');
   if(changes.includes('grok-bot')&&arg.target)select('grok-bot');
   else if(changes.includes('model')&&arg.model)select('model');
   panel('chat');
  }catch(err){toast(err.message);}
 };
 $('delete').onclick=()=>{if(confirm('清空当前会话的本机记录？排队中的指令会保留，远程记录不受影响。'))run('clear',channel);};
 $('refresh').onclick=()=>run('sync',channel).then(ok=>{if(ok)toast('同步完成');});
 $('token').onclick=()=>run('copy-token').then(ok=>{if(ok)toast('令牌已复制，60 秒后清除');});
 $('rotate').onclick=()=>{if(confirm('旧令牌将立即失效，重置？'))run('rotate').then(ok=>{if(ok)toast('已重置，请重新复制令牌');});};
 $('guide').onclick=()=>run('guide');
 $('feed').onscroll=readVisible;
 window.addEventListener('focus',readVisible);
 window.desk.subscribe(next=>{data=next;render();});
 configForm();render();groupPrefs();panel('chat');
}
start().catch(e=>toast(e.message));
