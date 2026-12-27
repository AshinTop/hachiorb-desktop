'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');

// No shell, no transcript on the command line and no parsing of login data.
function gbotBin(){
 const base=path.join(process.env.APPDATA||'','npm','node_modules','grok-bot-cli');
 try{
  const pkg=JSON.parse(fs.readFileSync(path.join(base,'package.json'),'utf8'));
  const rel=typeof pkg.bin==='string'?pkg.bin:pkg.bin.gbot;
  const bin=path.resolve(base,rel);
  if(bin.startsWith(base+path.sep)&&/\.[cm]?js$/i.test(bin)&&fs.existsSync(bin))return bin;
 }catch{}
 return '';
}
function cli(args,body='',file=gbotBin()){
 if(!file)return Promise.reject(Error('未找到 gbot。请按接入指南安装支持 --normalized 的版本。'));
 return new Promise((resolve,reject)=>{
  const env={...process.env,ELECTRON_RUN_AS_NODE:'1'};
  delete env.CODEX_THREAD_ID;
  const child=spawn(process.execPath,[file,...args],{shell:false,windowsHide:true,env,stdio:['pipe','pipe','ignore']});
  const chunks=[];
  let size=0,failed=false;
  function stop(reason){failed=true;child.kill();reject(Error(reason));}
  const timer=setTimeout(()=>stop('连接超时，请先核对原会话。'),45000);
  child.stdout.on('data',chunk=>{
   size+=chunk.length;
   if(size>4*1024*1024)return stop('回复过大，请在 Grok Bot 中查看。');
   chunks.push(chunk);
  });
  child.on('error',()=>{clearTimeout(timer);reject(Error('无法启动 gbot。'));});
  child.on('close',code=>{
   clearTimeout(timer);
   if(failed)return;
   if(code!==0)return reject(Error('gbot 调用失败，请检查登录、Bot 名称和版本。'));
   try{
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!data||data.ok===false||data.error||data.exitCode>0)throw Error();
    resolve(data);
   }catch{reject(Error('gbot 没有返回有效回执，请先核对原会话。'));}
  });
  child.stdin.on('error',()=>{});
  child.stdin.end(body,'utf8');
 });
}
function checkEndpoint(value){
 let url;
 try{url=new URL(value);}catch{throw Error('请填写完整的 Chat Completions 地址。');}
 if(url.username||url.password||url.search||url.hash||
    !(url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))))
  throw Error('仅支持 HTTPS 或本机 HTTP 地址，不接受网址中的凭证和参数。');
 return url.href;
}
async function chat(config,messages){
 const url=checkEndpoint(config.url);
 const headers={'Content-Type':'application/json'};
 if(config.key)headers.Authorization='Bearer '+config.key;
 let response;
 try{
  response=await fetch(url,{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(75000),
   body:JSON.stringify({model:config.model,messages,stream:false})});
 }catch{throw Error('模型连接失败或超时，请检查服务地址和网络。');}
 if(!response.ok)throw Error('模型请求失败 · HTTP '+response.status);
 const data=await response.json().catch(()=>null);
 const text=data?.choices?.[0]?.message?.content;
 if(typeof text!=='string'||!text.trim())throw Error('未收到文本，请核对模型和接口格式。');
 return text;
}
function createTransport(run=cli){
 return {
  chat,
  async thread(target){
   const data=await run(['--json','thread',target,'--normalized','--limit','50']);
   if(!Array.isArray(data.messages))throw Error('gbot 版本不兼容，需要支持 --normalized。');
   return data.messages.filter(m=>m&&m.id!=null&&typeof m.text==='string'&&m.text.trim());
  },
  async send(target,text){await run(['send',target,'--stdin','--json'],text);}
 };
}
module.exports={gbotBin,checkEndpoint,createTransport,cli};
