'use strict';
// Only build the message elements we explicitly support. No arbitrary HTML,
// embedded resources, inline styles or renderer navigation.
(function(root){
 function webUrl(raw){
  if(typeof raw!=='string'||!/^https?:\/\//i.test(raw)||raw.length>4096)return null;
  try{
   const url=new URL(raw);
   return url.hostname&&!url.username&&!url.password?url.href:null;
  }catch{return null;}
 }
 if(typeof module!=='undefined'){module.exports={webUrl};return;}
 if(!root.markdownit)return;
 const parser=root.markdownit({html:false,linkify:true,breaks:true,maxNesting:24});
 const allowed=new Set(['p','h1','h2','h3','h4','h5','h6','strong','em','s','blockquote',
  'ul','ol','li','table','thead','tbody','tr','th','td']);
 function link(parent,raw,open){
  const address=webUrl(raw);
  const el=document.createElement(address?'a':'span');
  if(address){
   el.href=address;el.title=address;el.rel='noopener noreferrer';
   el.addEventListener('click',e=>{e.preventDefault();open(address);});
   el.addEventListener('auxclick',e=>e.preventDefault());
  }
  parent.append(el);return el;
 }
 function build(parent,tokens,open){
  const stack=[parent];
  for(const t of tokens){
   if(t.hidden)continue;
   const box=stack.at(-1);
   if(t.nesting===-1){stack.pop();continue;}
   if(t.nesting===1){
    if(t.type==='link_open'){stack.push(link(box,t.attrGet('href'),open));continue;}
    const el=document.createElement(allowed.has(t.tag)?t.tag:'span');
    if(t.tag==='ol'&&t.attrGet('start'))el.start=Number(t.attrGet('start'));
    box.append(el);stack.push(el);continue;
   }
   switch(t.type){
    case 'inline':build(box,t.children||[],open);break;
    case 'softbreak':case 'hardbreak':box.append(document.createElement('br'));break;
    case 'hr':box.append(document.createElement('hr'));break;
    case 'image':link(box,t.attrGet('src'),open).textContent='图片 · '+(t.content||'查看原图');break;
    case 'code_inline':case 'fence':case 'code_block':{
     const code=document.createElement('code');code.textContent=t.content;
     if(t.type==='code_inline'){box.append(code);break;}
     const pre=document.createElement('pre');pre.append(code);box.append(pre);break;
    }
    default:box.append(t.content||'');
   }
  }
 }
 function render(text,open){
  const el=document.createElement('div');el.className='content markdown';
  try{build(el,parser.parse(text,{}),open);}
  catch{el.className='content';el.textContent=text;}
  return el;
 }
 root.HachiMarkdown={render};
})(globalThis);
