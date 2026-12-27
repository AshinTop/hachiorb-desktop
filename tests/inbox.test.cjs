'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createInbox,initial}=require('../src/inbox.cjs');
const {createBridge}=require('../src/bridge.cjs');
const {checkEndpoint,createTransport}=require('../src/transport.cjs');
const status=()=>({agents:[]});

test('Grok baseline, send via stdin, unknown reply role and deduplication',async()=>{
 const calls=[],history=[{id:1,role:'assistant',text:'earlier'}];
 const transport=createTransport(async(args,body)=>{calls.push({args,body});return {messages:history};});
 const mail=createInbox({status,transport});
 mail.configure({target:'My Bot',sync:true});
 await mail.send('grok-bot','Hello & 你好!');
 assert.deepEqual(calls[1],{args:['send','My Bot','--stdin','--json'],body:'Hello & 你好!'});
 assert.equal(mail.view().messages.at(-1).state,'sent');
 assert.equal(mail.unread(),0);
 history.push({id:2,role:'user',text:'Hello & 你好!'},{id:3,role:'unknown',text:'Hello!'});
 await mail.sync(true);await mail.sync(true);
 assert.equal(mail.unread(),1);
 assert.equal(mail.view().messages.length,3);
 mail.action('clear','grok-bot');await mail.sync(true);
 assert.equal(mail.view().messages.length,0);
 mail.configure({target:'Another'});
 assert.equal(mail.view().lastSync,0);
});
test('first reply to an empty thread is unread and survives restart',async()=>{
 const data=initial(),history=[],transport={thread:async()=>history};
 const a=createInbox({status,data,transport});
 a.configure({target:'Test'});await a.sync(true);
 history.push({id:'1',role:'assistant',text:'Hello!'});
 const b=createInbox({status,data,transport});await b.sync(true);
 assert.equal(b.unread(),1);
 b.action('read','grok-bot');assert.equal(b.unread(),0);
});
test('a failed delivery is not automatically retried',async()=>{
 const data=initial();let calls=0;
 const transport={thread:async()=>[],send:async()=>{calls++;throw Error('timeout');}};
 const mail=createInbox({status,data,transport});
 mail.configure({target:'Bot'});
 await mail.send('grok-bot','start');await mail.sync(true);
 assert.equal(data.messages[0].state,'failed');assert.equal(calls,1);
 data.messages[0].state='sending';
 assert.equal(createInbox({status,data}).view().messages[0].state,'failed');
});
test('account change clears context, key and outbound context excludes other channels',async()=>{
 const contexts=[];
 const mail=createInbox({status,transport:{chat:async(config,rows)=>{contexts.push(rows);return 'reply';}}});
 mail.configure({url:'https://example.org/v1/chat/completions',key:'test-key',model:'test'});
 mail.push({id:'e',text:'private'});
 await mail.send('model','问候');
 assert.deepEqual(contexts[0],[{role:'user',content:'问候'}]);
 assert(!JSON.stringify(mail.view()).includes('test-key'));
 mail.configure({url:'https://example.net/v1/chat/completions',model:'test'});
 assert(!mail.view().config.hasKey);assert.equal(mail.view().messages.length,1);
 assert.throws(()=>checkEndpoint('http://example.org/v1'));
 assert.throws(()=>checkEndpoint('https://test@example.org'));
 assert.throws(()=>checkEndpoint('https://example.org/?key=oops'));
 assert.equal(checkEndpoint('http://127.0.0.1:5000/v1'),'http://127.0.0.1:5000/v1');
});
test('inbox, outbox and receipts use a revocable token, never leak via state',async t=>{
 const mail=createInbox({status});
 const bridge=createBridge(()=>{},{mail});
 const port=await bridge.listen(0);t.after(()=>bridge.close());
 const base='http://127.0.0.1:'+port+'/api/';
 const headers={'content-type':'application/json',authorization:'Bearer '+mail.token()};
 const post=(route,body,h=headers)=>fetch(base+route,{method:'POST',headers:h,body:JSON.stringify(body)});
 assert.equal((await fetch(base+'outbox')).status,403);
 assert.equal((await post('inbox',{}, {...headers,origin:'null'})).status,403);
 assert.equal((await post('inbox',{text:'hi'})).status,400);
 const event={id:'e',text:'private push'};
 assert.equal((await post('inbox',event)).status,200);
 assert.deepEqual(await (await post('inbox',event)).json(),{duplicate:true});
 assert.equal(mail.unread(),1);
 await mail.send('bridge','private answer');
 const out=async()=> (await (await fetch(base+'outbox',{headers})).json()).messages;
 const [item]=await out();assert.equal(item.text,'private answer');
 assert.equal((await post('receipt',{id:item.id,ok:true})).status,200);
 assert.deepEqual(await out(),[]);
 assert(!(await (await fetch(base+'state')).text()).includes('private'));
 mail.action('rotate');assert.equal((await fetch(base+'outbox',{headers})).status,403);
});
test('a permission request outranks new questions and animations',()=>{
 const b=createBridge();
 b.commit({state:'idle',agent:'codex',attention:'permission'});
 b.commit({state:'idle',agent:'cursor',attention:'input'});
 b.commit({state:'done',agent:'manual',emotionId:'22'});
 assert.equal(b.getState().agent,'codex');
});

test('pin account, ignore groups, clear on account change and wait for an ongoing sync',async()=>{
 const calls=[];let release;
 const tr=createTransport(async (args,body,account)=>{
  calls.push([args[0],account]);
  if(args.includes('accounts'))return {accounts:[{id:'a',label:'user@local.test',appActive:true,usable:true}]};
  if(args.includes('bots'))return [{kind:'group',name:'Never',id:'2'},{kind:'bot',name:'Me',id:'1'}];
  if(args.includes('thread')){await new Promise(r=>{release=r;});return {target:{name:'Me'},messages:[]};}
  return {ok:true};
 });
 const m=createInbox({transport:tr,status});
 assert.equal((await tr.accounts())[0].display.includes('user@'),false);
 assert.deepEqual(await tr.bots('a'),[{id:'1',name:'Me'}]);
 m.configure({target:'1',account:'a'});
 const sync=m.sync(true);
 const outgoing=m.send('grok-bot','hello');
 assert.equal(calls.length,3);
 release();await sync;await outgoing;
 assert.equal(m.view().config.botName,'Me');
 assert.deepEqual(calls.slice(2),[['--json','a'],['send','a']]);
 m.configure({target:'1',account:'b'});
 assert.equal(m.view().messages.length,0);assert.equal(m.view().lastSync,0);
 assert.throws(()=>m.configure({account:'--account=invalid'}));
});
