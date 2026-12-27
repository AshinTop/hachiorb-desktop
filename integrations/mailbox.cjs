#!/usr/bin/env node
'use strict';
// Standalone adapter. Only the environment carries the bearer token.
const {randomUUID}=require('node:crypto');
const [op,arg,...rest]=process.argv.slice(2);
const token=process.env.HACHI_TOKEN;
const port=Number(process.env.HACHI_PORT||4173);
async function main(){
 if(!token||!Number.isInteger(port)||port<1||port>65535)throw Error('Set HACHI_TOKEN and HACHI_PORT first.');
 let route,body;
 if(op==='push'){
  const chunks=[];
  for await(const chunk of process.stdin)chunks.push(chunk);
  route='inbox';body={id:arg||randomUUID(),text:Buffer.concat(chunks).toString('utf8').trim()};
 }else if(op==='pull')route='outbox';
 else if(op==='ack'&&arg&&['ok','fail'].includes(rest[0])){
  route='receipt';body={id:arg,ok:rest[0]==='ok'};
 }else throw Error('Usage: push [uniqueId] < message.txt | pull | ack messageId ok|fail');
 const res=await fetch('http://127.0.0.1:'+port+'/api/'+route,{
  method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  signal:AbortSignal.timeout(5000),redirect:'error',body:body?JSON.stringify(body):undefined
 });
 if(!res.ok)throw Error('HTTP '+res.status+' — check port, token and payload');
 console.log(JSON.stringify(await res.json()));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
