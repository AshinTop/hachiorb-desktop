'use strict';
(() => {
 const mount=document.getElementById('orb');
 const thinkingBulb=document.getElementById('thinking-bulb');
 const load=document.getElementById('loading');
 if(!window.GrokBall){load.textContent='原版 Grok Ball 未安装';return;}
 let ball,mirror=false;
 HachiFace.tune('classic');
 try{ball=window.GrokBall.create(mount,{emotion:'02',body:'classic'});}catch(e){load.textContent='动画初始化失败';console.error(e);return;}
 load.remove();
 let current={state:'idle',emotionId:'02',task:'等待新任务',agent:'manual'};
 let gazeEnabled=true,locked=false,showStatus=true,selectedBody='classic',dragging=false,moved=false,downX=0,downY=0,lastMove=0;
 const mail=document.getElementById('letters'),fx=document.getElementById('sparkles');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let timer,tick=0;
 const cues={
  incoming:['45','22','✦'],sending:['31','39','⋯'],sent:['19','23','✓'],failed:['46','11','!'],
  style:['25','23','♥'],wake:['01','03','☀'],done:['33','42','✧'],error:['34','18','!'],
  rain:['12','46','☂'],love:['14','25','♥'],nap:['15','00','z'],focus:['30','24','✧'],
  cheer:['22','47','✷'],magic:['05','23','✦'],shy:['13','14','♡'],
  hello:['23','25','♥'],giggle:['47','10','✦'],wow:['24','22','★'],curious:['03','45','?'],
 };
 function react(name){
  if(!cues[name]||current.attention||reduce.matches||document.hidden)return;
  clearTimeout(timer);
  const [first,second,symbol]=cues[name];
  ball.setEmotion(first);
  fx.dataset.reaction=name;
  fx.replaceChildren();
  for(let i=0;i<4;i++){
   const star=document.createElement('i');
   star.textContent=symbol;fx.append(star);
  }
  timer=setTimeout(()=>{
   ball.setEmotion(second);
   timer=setTimeout(()=>{ball.setEmotion(current.emotionId);fx.replaceChildren();},1450);
  },850);
 }
 function updateMail({event,count}){
  const badge=mail.querySelector('b');badge.hidden=!count;
  badge.textContent=count>99?'99+':String(count);
  mail.setAttribute('aria-label',count?'打开消息中心，'+count+' 条未读':'打开消息中心');
  if(event)react(event);
 }
 window.hachi.onPulse(updateMail);
 thinkingBulb.onclick=()=>window.hachi.openTasks();
 mail.onclick=()=>window.hachi.openInbox();
 setInterval(()=>{
  if(current.state==='idle'&&current.agent==='manual'&&current.emotionId==='02'&&!dragging&&!mail.matches(':hover'))
   react(['curious','hello','wake'][tick++%3]);
 },48000);
 function applyBody(settings){
  const next=settings?.body;
  if(typeof next!=='string'||next===selectedBody)return;
  if(typeof ball.setBody!=='function'){console.error('Grok Ball Pro setBody API unavailable');return;}
  if(ball.setBody(next)){
   selectedBody=next;
   HachiFace.tune(next);
   ball.setEmotion(current.emotionId);
  }
 }
 function updateStatus(status){
  if(!status||typeof status.emotionId!=='string')return;
  const changed=status.state!==current.state||status.emotionId!==current.emotionId||current.attention!==status.attention;
  if(changed){
   clearTimeout(timer);fx.replaceChildren();
   ball.setEmotion(status.emotionId);
  }
  current=status;
  if(changed && status.agent!=='manual' && ['done','error'].includes(status.state))react(status.state);
  const busy=HachiStatus.running(status);
  const count=busy.length;
  thinkingBulb.hidden=!showStatus;
  thinkingBulb.classList.toggle('lit',count>0);
  const badge=thinkingBulb.querySelector('b');
  badge.hidden=!count;badge.textContent=String(count);
  const tip=count?count+' 个 Agent 进行中 · '+busy.map(a=>HachiStatus.agentName(a.agent)).join('、'):'任务动态 · 查看最近完成';
  thinkingBulb.title=tip;thinkingBulb.setAttribute('aria-label',tip);
 }
 window.hachi.onState(updateStatus);
 window.hachi.onCursor(point=>{
  if(!gazeEnabled || dragging || !point || typeof point.nx!=='number')return;
  const gain=HachiFace.classic(selectedBody) ? .7 : 1;
  ball.setGaze(point.nx*gain*(mirror?-1:1),point.ny*gain);
 });
 window.addEventListener('resize',()=>updateStatus(current));
 function applySettings(settings){
  mirror=HachiFace.orient(mount,settings);
  applyBody(settings);
  gazeEnabled=!!settings.followCursor;
  locked=!!settings.locked;
  showStatus=settings.showStatus!==false;
  updateStatus(current);
  if(!gazeEnabled)ball.clearGaze();
 }
 window.hachi.onSettings(applySettings);
 window.hachi.ready().then(({state,settings,unread=0})=>{updateMail({count:unread});applySettings(settings);updateStatus(state);});
 mount.addEventListener('pointerdown',e=>{
  if(e.button!==0 || locked)return;
  downX=e.screenX;downY=e.screenY;moved=false;dragging=true;lastMove=0;
  mount.classList.add('dragging');mount.setPointerCapture(e.pointerId);
  window.hachi.moveBegin();
 });
 mount.addEventListener('pointermove',e=>{
  if(!dragging)return;
  if(Math.abs(e.screenX-downX)+Math.abs(e.screenY-downY)>6)moved=true;
  if(moved && performance.now()-lastMove>16){lastMove=performance.now();window.hachi.moveTick();}
 });
 function endDrag(e){
  if(!dragging)return;
  dragging=false;mount.classList.remove('dragging');window.hachi.moveEnd();
  if(e && e.pointerId!=null && mount.hasPointerCapture(e.pointerId))mount.releasePointerCapture(e.pointerId);
  if(e&&!moved){if(!reduce.matches)ball.spin(1);react(['hello','giggle','wow','curious'][tick++%4]);}
 }
 mount.addEventListener('pointerup',endDrag);
 mount.addEventListener('pointercancel',()=>endDrag(null));
 mount.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();window.hachi.openInbox();}else if(e.key===' '){e.preventDefault();react('giggle');}});
 mount.addEventListener('contextmenu',e=>{e.preventDefault();window.hachi.showMenu();});
 mount.addEventListener('dblclick',e=>{e.preventDefault();window.hachi.openInbox();});
})();
