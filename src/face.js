'use strict';
(function(root){
 const sizes=[96,120,140,160,180,220,260,300,360,420];
 const modes={auto:'自动朝屏幕中央',left:'始终朝左',right:'始终朝右'};
 const classic=body=>body==='classic'||body==='midnight';
 function direction(mode,bounds,area,previous){
  if(mode==='left'||mode==='right')return mode;
  const delta=bounds.x+bounds.width/2-area.x-area.width/2;
  // A small dead zone avoids flickering when dragging across the midpoint.
  if(previous&&Math.abs(delta)<area.width*.035)return previous;
  return delta>0?'left':'right';
 }
 function orient(mount,settings){
  const mirror=classic(settings.body)&&settings.direction==='left';
  mount.dataset.facing=mirror?'left':'right';
  return mirror;
 }
 // Each window owns one Grok Ball registry. Keep its original definitions
 // so that switching out of a classic skin also restores the original poses.
 const originals=new Map();
 let active,smile;
 // Grok Ball animates paired, clockwise 48-point contours. An arched
 // capsule keeps round ends even when the eye is almost closed.
 function smileEyes(){
  const {EXPRESSIONS:rings,HEAD_C:center}=root.EB_RINGS;
  const pair=[-1,1].map(side=>Array.from({length:48},(_,i)=>{
   const a=i*Math.PI/24;
   const x=18*Math.sin(a);
   return [center+side*31+x,center+6+10*(x/18)**2-5.6*Math.cos(a)];
  }));
  return rings.push(pair)-1;
 }
 function tune(body){
  const enable=classic(body);
  if(active===enable)return;
  const config=root.GrokBall.config;
  for(const id of ['33','42','10']){
   if(!originals.has(id))originals.set(id,config.get(id).raw);
   const source=originals.get(id);
   if(!enable){config.register(source);continue;}
   const done=id==='33';
   if(!done&&smile===undefined)smile=smileEyes();
   const eyes={both:done?{scaleX:.53,scaleY:.44,y:-44,x:-6}:{scaleX:1,scaleY:1,y:-8,x:0}};
   const def={...source,pool:[done?2:smile],eyes};
   if(source.sequence)def.sequence={...source.sequence,frames:source.sequence.frames.map(f=>
    f.eyes&&done?{...f,eyes:{both:{...eyes.both,y:-43,scaleY:.48}}}:f)};
   config.register(def);
  }
  active=enable;
 }
 const api={sizes,modes,classic,direction,orient,tune};
 if(typeof module!=='undefined')module.exports=api;
 else root.HachiFace=api;
})(globalThis);
