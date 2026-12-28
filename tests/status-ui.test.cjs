'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('only the original bulb and mail remain and have separate click targets',()=>{
 const html=read('src/index.html'),renderer=read('src/renderer.js');
 assert.ok(html.includes('<button id="thinking-bulb"')&&html.includes('<button id="letters"'));
 assert.doesNotMatch(html,/id="(?:icon-working|signals|team|label)"/);
 assert.match(renderer,/thinkingBulb\.onclick=.*openTasks/);
 assert.match(renderer,/mail\.onclick=.*openInbox/);
 assert.match(renderer,/HachiStatus\.running/);
 assert.match(read('src/main.cjs'),/显示任务灯泡/);
});
test('running count excludes prompts, manual previews, stale and done tasks and the board strips private text',()=>{
 const {running,taskGroups}=require('../src/status-display.js');
 const state={agents:[{agent:'codex',state:'working',task:'private',progress:42},{agent:'cursor',state:'thinking'},
  {agent:'manual',state:'working'},{agent:'other',state:'working',stale:true},
  {agent:'workbuddy',state:'idle',attention:'permission'},{agent:'bot',state:'done'}]};
 assert.equal(running(state).length,2);
 const groups=taskGroups(state,[{channel:'cursor',taskState:'done',text:'private',at:5}],new Map([['cursor',4]]));
 assert.deepEqual(groups.busy,[{name:'Codex',detail:'工作中 42%'},{name:'Cursor',detail:'思考中'}]);
 assert.equal(groups.waiting.length,1);assert.deepEqual(groups.recent,[{name:'Cursor',at:5}]);
 assert.equal(JSON.stringify(groups).includes('private'),false);
});
test('progress or completion without a reply never increases unread mail',()=>{
 const {createInbox,initial}=require('../src/inbox.cjs');
 const data=initial();data.capture=true;
 data.activity=[{channel:'cursor',taskState:'done',unread:true}];
 const box=createInbox({data,status:()=>({})});
 box.activity('codex',{state:'working'});box.activity('codex',{state:'done'});
 assert.equal(box.unread(),0);
 box.activity('codex',{state:'done',reply:'final'});assert.equal(box.unread(),1);
 box.action('read','codex');assert.equal(box.unread(),0);
});
test('PowerShell fallback and Node adapter both tag WorkBuddy permission / answer',()=>{
 const ps=read('integrations/agent-status.ps1');
 const node=read('integrations/agent-events.cjs');
 assert.match(ps,/\$attention='permission'/);
 assert.match(ps,/\$attention='input'/);
 assert.match(ps,/\$statusPayload\.attention=\$attention/);
 assert.match(node,/attention:'permission'/);
 assert.match(node,/attention:'input'/);
});
test('Windows release remains manual-only and does not use Actions artifacts',()=>{
 const workflow=read('.github/workflows/windows-portable.yml');
 assert.match(workflow,/workflow_dispatch:/);
 assert.doesNotMatch(workflow,/^\s+push:/m);
 assert.doesNotMatch(workflow,/upload-artifact/);
 assert.match(workflow,/default: 'v1\.4\.0'/);
});
test('the lamp lists active names in stable order and excludes stale and manual sources',()=>{
 const {activeAgents,running}=require('../src/status-display.js');
 const agents=[{agent:'other',state:'working',stale:true},{agent:'manual',state:'thinking'},
  {agent:'workbuddy',state:'idle',attention:'permission'},{agent:'grok-bot',state:'done'},
  {agent:'cursor',state:'thinking'},{agent:'codex',state:'working',progress:42},{agent:'other-2',state:'idle'}];
 const all=activeAgents({agents});
 assert.deepEqual(running({agents}).map(a=>a.agent),['codex','cursor']);
 assert.deepEqual(activeAgents({agents:agents.reverse()}),all);
});
test('WorkBuddy never accepts final text even when Codex and Cursor capture is enabled',()=>{
 const {createInbox,initial}=require('../src/inbox.cjs');
 const data=initial();data.capture=true;
 const box=createInbox({data,status:()=>({})});
 box.activity('workbuddy',{state:'working'});
 box.activity('workbuddy',{state:'done',reply:'NOT_FOR_STORAGE'});
 box.action('select','workbuddy');
 assert.equal(box.unread(),0);
 assert.deepEqual(data.activity.map(m=>m.taskState),['working','done']);
 assert.equal(JSON.stringify(data).includes('NOT_FOR_STORAGE'),false);
});
