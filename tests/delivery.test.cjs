'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createInbox,initial}=require('../src/inbox.cjs');
const {webUrl}=require('../src/markdown.js');
const status=()=>({agents:[]});
const channel='grok-bot';
function blocked(){
 let resume;
 const promise=new Promise(resolve=>{resume=resolve;});
 return {promise,resume};
}
test('first send is visible before history arrives and rejects duplicate submissions',async()=>{
 const first=blocked(),delivered=blocked(),clientId=randomUUID();
 let calls=0;
 const mail=createInbox({status,transport:{
  thread:()=>first.promise,
  send:async()=>{calls++;await delivered.promise;}
 }});
 mail.configure({target:'Inbox'});
 const send=mail.send(channel,'hello',clientId);
 const during=mail.view();
 assert.deepEqual(during.busy,[channel]);
 assert.equal(during.messages.length,1);
 assert.equal(during.messages[0].state,'sending');
 assert.equal(during.messages[0].clientId,clientId);
 await assert.rejects(mail.send(channel,'second'),/仍在发送/);
 assert.equal(calls,0);
 first.resume([{id:'old',role:'assistant',text:'previous message'}]);
 await new Promise(r=>setImmediate(r));
 assert.equal(calls,1);
 assert.deepEqual(mail.view().messages.map(m=>m.text),['previous message','hello']);
 assert.equal(mail.unread(),0);
 await assert.rejects(mail.send(channel,'third'),/仍在发送/);
 delivered.resume();
 assert.equal((await send).state,'sent');
 assert.equal(mail.view().messages.length,2);
 assert.deepEqual(mail.view().busy,[]);
});
test('restored baseline avoids a redundant read and concurrent refresh does not stall sending',async()=>{
 const data=initial(),read=blocked();
 const order=[];
 const transport={thread:()=>{order.push('sync');return read.promise;},send:async()=>order.push('send')};
 const mail=createInbox({data,status,transport});
 mail.configure({target:'Inbox',sync:true});
 data.initialized=true;
 const afterRestart=createInbox({data,status,transport});
 await afterRestart.send(channel,'first');
 const sync=afterRestart.sync(true);
 const sent=afterRestart.send(channel,'second');
 assert.deepEqual(order,['send','sync','send']);
 read.resume([{id:1,text:'second',role:'unknown'}]);
 await Promise.all([sync,sent]);
 assert.equal(afterRestart.view().messages.length,2);
 assert.equal(afterRestart.unread(),0);
});
test('history failure keeps the pending text, unlocks the channel and does not send',async()=>{
 let calls=0;
 const mail=createInbox({status,transport:{thread:async()=>{throw Error('同步超时');},send:async()=>{calls++;}}});
 mail.configure({target:'Inbox'});
 assert.equal((await mail.send(channel,'**test**')).state,'failed');
 const {messages,busy}=mail.view();
 assert.equal(calls,0);assert.equal(messages[0].text,'**test**');
 assert.equal(messages[0].reason,'同步超时');assert.deepEqual(busy,[]);
});
test('message links only open explicit HTTP(S) addresses without credentials',()=>{
 assert.equal(webUrl('https://example.org/path?q=1'),'https://example.org/path?q=1');
 for(const value of ['file:///c:/temp','javascript:alert(1)','data:text/html,a','//example.org','https://name@example.org','https:foo','mailto:any@example.org',null]){
  assert.equal(webUrl(value),null);
 }
});
