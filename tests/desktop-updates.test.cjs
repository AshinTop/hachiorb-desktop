'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const face=require('../src/face.js');
const {codexEvent,cursorBuffer}=require('../src/agent-replies.cjs');
const {createInbox,initial}=require('../src/inbox.cjs');
const {createBridge}=require('../src/bridge.cjs');

test('ten sizes, automatic facing across displays including negative coordinates and center jitter',()=>{
 assert.deepEqual(face.sizes,[96,120,140,160,180,220,260,300,360,420]);
 const a={x:-1920,width:1920};
 const direction=(x,previous,mode='auto')=>face.direction(mode,{x,width:180},a,previous);
 assert.equal(direction(-1890),'right');
 assert.equal(direction(-300),'left');
 assert.equal(direction(-1060,'left'),'left');
 assert.equal(direction(-1040,'right'),'right');
 assert.equal(direction(-300,null,'right'),'right');
 assert.equal(direction(-1880,null,'left'),'left');
 const el={dataset:{}};
 for(const body of ['classic','midnight','red']){
  assert.equal(face.orient(el,{direction:'left',body}),body!=='red');
 }
});
test('classic pose overrides are bounded and reversible on switching skins',()=>{
 const ids=['33','42','10'];
 const raw=new Map(ids.map(id=>[id,{id,sequence:{frames:[{eyes:{both:{scaleY:1.2}}}]}}]));
 const defs=new Map(raw);global.EB_RINGS={EXPRESSIONS:[],HEAD_C:114};
 global.GrokBall={config:{get:id=>({raw:defs.get(id)}),register:d=>defs.set(d.id,d)}};
 try{
  face.tune('classic');face.tune('midnight');
  for(const id of ids){
   const d=defs.get(id);if(id==='33'){
    assert(d.eyes.both.scaleY<=.5);
    assert(d.sequence.frames[0].eyes.both.scaleY<=.5);
   }else assert.equal(global.EB_RINGS.EXPRESSIONS[d.pool[0]][0].length,48);
   assert.equal(raw.get(id).eyes,undefined);
  }
  face.tune('red');assert.deepEqual(defs,raw);
 }finally{delete global.GrokBall;delete global.EB_RINGS;}
});
test('Codex consumes new event types and only the final reply, never a prompt or tool output',()=>{
 const row=(type,payload)=>JSON.stringify({timestamp:new Date(2000).toISOString(),type,payload});
 const finish=row('event_msg',{type:'task_complete',last_agent_message:'完成',prompt:'PRIVATE'});
 assert.equal(codexEvent(finish,3000),undefined);
 assert.deepEqual(codexEvent(finish,1500),{state:'done',at:2000,reply:'完成'});
 assert.deepEqual(codexEvent(row('response_item',{type:'function_call',arguments:'PRIVATE'}),0),{state:'working',at:2000});
 assert.equal(codexEvent(row('response_item',{type:'function_call_output',output:'PRIVATE'}),0),undefined);
 assert.equal(codexEvent(row('event_msg',{type:'user_message',message:'PRIVATE'}),0),undefined);
 assert.equal(codexEvent('{',0),undefined);
});
test('Cursor joins the last response to a successful stop, handles reordered events and excludes aborted text',()=>{
 const out=[],accept=cursorBuffer(v=>out.push(v.reply));
 const msg=(id,text)=>accept({event:'afterAgentResponse',id,text});
 const stop=(id,status='completed')=>accept({event:'stop',id,status});
 msg('1','draft');msg('2','private');msg('1','final');stop('2','aborted');stop('1');
 stop('3');msg('3','reverse');assert.deepEqual(out,['final','reverse']);
});
test('completion and simultaneous progress stay out of public state and model history',async()=>{
 const data=initial(),contexts=[];
 const mail=createInbox({data,status:()=>({}),transport:{chat:async(_,ctx)=>{contexts.push(ctx);return 'ok';}}});
 const bridge=createBridge(undefined,{mail});
 bridge.commit({agent:'codex',state:'done'},{reply:'PRIVATE'});
 assert(!JSON.stringify(data).includes('PRIVATE'));
 mail.action('capture',true);
 const commit=(state,session,reply)=>bridge.commit({agent:'codex',state},{session,reply});
 commit('thinking','abc');commit('working','abc');commit('done','abc','PRIVATE');
 commit('done','abc','PRIVATE');commit('done','def','second');
 assert.equal(mail.view().messages.filter(m=>m.reply).length,2);
 assert.equal(mail.view().messages.filter(m=>m.taskState==='working').length,1);
 assert(!JSON.stringify(bridge.getState()).includes('PRIVATE'));
 mail.configure({url:'https://example.org/v1/chat/completions',model:'test'});
 await mail.send('model','hello');assert(!JSON.stringify(contexts).includes('PRIVATE'));
 await assert.rejects(mail.send('codex','do not send'));
 mail.action('read','codex');assert(!mail.view().messages.some(m=>m.channel==='codex'&&m.unread));
 mail.action('clear','codex');assert(!JSON.stringify(data).includes('PRIVATE'));
});
test('Grok histories and deduplication cursors are isolated by both account and bot',async()=>{
 const data=initial(),status=()=>({}),transport={thread:async(target,account)=>[{id:'same',text:account+target,role:'assistant'}]};
 let mail=createInbox({data,status,transport});
 for(const [account,target] of [['a','1'],['a','2'],['b','1']]){
  mail.configure({account,target});await mail.sync(true);
  assert.deepEqual(mail.view().messages.map(m=>m.text),[account+target]);
 }
 mail=createInbox({data,status,transport});mail.configure({account:'a',target:'1'});
 await mail.sync(true);assert.deepEqual(mail.view().messages.map(m=>m.text),['a1']);
 assert.equal(mail.view().savedBots.length,2);
 assert(!JSON.stringify(mail.view().savedBots).includes('b1'));
});

test('four distinct bots on one account, multiple unread badges and explicit per-bot routing',async()=>{
 const {createBotPool}=require('../src/bot-pool.cjs');
 const data=initial(),calls=[];
 let incoming=false;
 const transport={
  bots:async account=>{assert.equal(account,'pinned');return ['1','2','3','4'].map(id=>({id,name:'same'}));},
  thread:async (target,account,name)=>{
   calls.push([account,target]);name('same');
   return [{id:'base',role:'assistant',text:'only '+target},...(incoming?[{id:'next',text:'new '+target,role:'assistant'}]:[])];
  },
  send:async(target,text,account)=>calls.push([account,target,text])
 };
 const start=()=>createBotPool({data,status:()=>({}),persist:()=>{},emit:()=>{},transport});
 let mail=start();
 mail.configure({account:'pinned',target:'1',sync:true,allBots:true});
 await mail.discover();
 const peers=mail.view().bots;
 assert.equal(peers.length,3);
 for(const {channel} of peers)await mail.sync(true,channel);
 assert.equal(mail.unread(),0);
 incoming=true;
 for(const {channel} of peers)await mail.sync(true,channel);
 assert.equal(mail.unread(),3);
 mail.action('read',peers[0].channel);assert.equal(mail.unread(),2);
 await mail.send(peers[2].channel,'test');assert.deepEqual(calls.at(-1),['pinned','4','test']);
 const saved=mail.view().messages.filter(m=>m.channel===peers[1].channel);
 assert.deepEqual(saved.map(m=>m.text),['only 3','new 3']);
 mail=start();assert.equal(mail.view().bots.length,3);
 assert.equal(mail.unread(),2);
 mail.configure({account:'other',target:'5',sync:false,allBots:false});
 assert.equal(mail.view().bots.length,0);assert.equal(mail.view().messages.length,0);
 await assert.rejects(mail.send(peers[0].channel,'wrong account'));
});
