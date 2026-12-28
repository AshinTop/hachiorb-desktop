'use strict';
const main=document.querySelector('main');
document.querySelector('button').onclick=()=>window.tasks.close();
document.addEventListener('keydown',e=>{if(e.key==='Escape')window.tasks.close();});
function node(tag,text,cls){
 const el=document.createElement(tag);el.textContent=text;
 if(cls)el.className=cls;return el;
}
function time(at){
 const t=new Date(at);
 const today=new Date().toDateString()===t.toDateString();
 return (today?'':(t.getMonth()+1)+'/'+t.getDate()+' ')+t.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
}
function section(title,list,cls,empty){
 const group=node('section','',cls);
 group.append(node('h2',title+'  ·  '+list.length));
 if(!list.length)group.append(node('div',empty,'row empty'));
 for(const item of list){
  const row=node('div','','row');row.title=item.name;
  row.append(node('span',item.name,'name'),node('small',item.detail||time(item.at)));
  group.append(row);
 }
 return group;
}
let previous;
window.tasks.listen(data=>{
 const key=JSON.stringify(data);
 if(key===previous)return;
 previous=key;
 const {busy,waiting,recent}=data;
 const groups=[section('进行中',busy,'busy','暂无正在进行的任务')];
 if(waiting.length)groups.push(section('待处理',waiting,'waiting'));
 groups.push(section('最近完成',recent,'recent','还没有完成记录'));
 main.replaceChildren(...groups);
});
