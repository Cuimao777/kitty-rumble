/* Rotate a live 3D coat preview, or scrub a two-cat movement reconstruction.
   The match is frozen until the player explicitly returns to it. */
(function(){
'use strict';
const {$,tr,icon,face,el,clamp,TAU,traits,viewAt,duel,wrestlePose,wrestleLength,Effects}=Paw;
const main=$('studio'),top=$('studioTop'),area=$('studioView'),options=$('studioOptions');
const rows=[['shape','base','slim','round'],['ears','base','prick','fold'],['tail','base','curl','plume'],['eyes','base','jade','ice','amber','odd']];
const b=(go,title,cls='',ico='')=>'<button data-st="'+go+'" class="'+cls+'" aria-label="'+tr(title)+'">'+(ico?icon(ico):'')+tr(title)+'</button>';
const only=(go,title,ico,cls='')=>'<button data-st="'+go+'" class="'+cls+'" aria-label="'+tr(title)+'" title="'+tr(title)+'">'+icon(ico)+'</button>';
// A repeatable, unranked encounter. Run the room rules locally at 90 Hz
// with the second seat driven by two or three timed button presses.
class Drill{
 constructor(host,player){
  this.host=host;this.coat=player.skin;this.traits=player.traits||0;
  this.wins=0;this.tries=0;this.last=null;this.reset(0)
 }
 reset(id){
  const s=this.host;
  s.sound.silence();s.fx.reset();
  this.id=id;this.state='waiting';this.outcome='';this.elapsed=0;this.after=0;
  this.idle=0;this.h=null;this.sent=0;this.count=0;this.record=null;this.carry=0;this.pulse=false;
  this.need=id+2;this.lead=id===0?0:1;
  this.g=s.scene=duel((k,d)=>this.receive(k,d));
  const g=this.g;g.pickups=[];g.stage=0;
  for(const c of g.cats){
   const first=c.id===this.lead;
   Object.assign(c,{skin:c.id?([0,2,5].includes(this.coat)?1:2):this.coat,traits:c.id?0:this.traits,
    x:0,y:0,z:3.69+(first?-1:1)*.731,face:first?0:Math.PI,heading:first?0:Math.PI,hand:null});
   g.controls[c.id].move.yaw=Math.PI-c.face
  }
  s.zoom=1;s.pitch=.344;s.yaw=id===2?-1.86:1.86;
  this.x=0;this.z=3.69;this.width=2.778;this.build();
  if(s.sound.audible)s.sound.speak('warn',.73,this.id===2?-.23:.23,4)
 }
 build(){
  const s=this.host;
  top.innerHTML=only('back','back','back','round')+'<div class="stTitle"><b>'+tr('drill')+'</b><small>'+tr('trainHelp')+'</small></div>'+only('mix','mix','mix','round');
  area.innerHTML=b('side','rollView')+b('top','topView')+b('rear','backView');
  const tabs=['trainPin','trainCounter','trainRoll'];
  options.innerHTML='<div class="grouping">'+tabs.map((name,i)=>b('lesson-'+i,name,this.id===i?'chosen':'')).join('')+'</div>'+
   '<div class="chips"><strong id="drillPrompt"></strong><small id="trainScore"></small></div>'+
   '<div class="powerLine"><i id="trainTime"></i></div>'+
   '<div class="grouping practiceKeys">'+b('swipe','startDrill','main','paw')+b('leap','unhook','','jump')+'</div>'+
   '<div class="chips"><small id="drillTip"></small>'+b('study','review','','play')+'</div>';
  this.attack=options.querySelector('[data-st="swipe"]');
  this.jump=options.querySelector('[data-st="leap"]');
  this.review=options.querySelector('[data-st="study"]');
  this.drawn='';this.update();s.layout=null
 }
 receive(kind,d){
  const s=this.host,g=this.g;
  if(kind==='bind'){
   const h=d.h;h.style=this.id;h.sign=this.id===2?1:-1;wrestlePose(g,h);
   this.record={first:d.c.skin,second:d.o.skin,aLook:d.c.traits||0,bLook:d.o.traits||0,style:h.style,sign:h.sign,
    distance:h.distance,a:h.a,winner:0,beats:[]};
   this.h=h;
   if(this.pulse)this.queue(0,'attack');
   if(this.flee)this.queue(0,'jump')
  }
  if(kind==='strain'){this.record.beats.push(d.h.t);this.count=d.h.pressure[0];if(!d.c.id){this.attack.classList.remove('pop');void this.attack.offsetWidth;this.attack.classList.add('pop')}}
  if(kind==='hit'||kind==='escape'){
   if(this.record){
    this.record.winner=this.h.decision===this.h.b?1:0;
    if(kind==='escape')this.record.duration=this.h.t;
    this.last=this.record
   }
   this.state='done';this.outcome=kind==='escape'?'escaped':d.c===g.player?'trainWin':'trainLoss';
   if(kind!=='escape')this.tries++;if(this.outcome==='trainWin')this.wins++
  }
  s.fx.event(kind,d,g);s.sound.event(kind,d,g,s.yaw);
  if(kind==='hit'||kind==='bind'||kind==='scrap'&&d.thump)s.buzz(kind==='hit'?'heavy':kind==='bind'?'medium':'light')
 }
 queue(id,action){
  const a=this.g.controls[id].queue;
  if(!a.some(v=>v.action===action))a.push({action,id:1-id,a:null,ttl:.188})
 }
 act(k){
  const s=this.host;
  if(k.startsWith('lesson-')){this.reset(+k.slice(7));return}
  if(k==='study'){
   if(this.last&&this.state!=='go')s.begin('review',this.g.player,this.last,this);
   return
  }
  if(k==='side'||k==='rear'||k==='top'){
   s.yaw=k==='side'?(this.id===2?-1.48:1.48):k==='top'?-.33:(this.lead?0:Math.PI);
   s.pitch=k==='top'?1.38:k==='side'?.317:.44;s.zoom=1;return
  }
  if(k==='swipe'&&this.state!=='go'){
   if(this.state==='done')this.reset(this.id);
   this.flee=false;
   for(const c of this.g.cats){c.wind=0;c.meow=0}
   this.state='go';this.queue(this.lead,'attack');this.update();return
  }
  if(this.state==='go'&&this.elapsed<1.37){
   if(this.g.pair)this.queue(0,k==='leap'?'jump':'attack');
   else if(k==='leap')this.flee=true;else this.pulse=true
  }
 }
 update(){
  const running=this.state==='go',done=this.state==='done',h=this.g.pair;
  const remain=running&&h?clamp(1-h.t/1.229,0,1):running?1:done?0:1;
  $('trainTime').style.transform='scaleX('+remain+')';
  const token=this.state+':'+this.count+':'+(h?.decision??-1);
  if(token===this.drawn)return;
  this.drawn=token;
  this.jump.disabled=!running||!!(h&&h.t>=1.29);
  this.review.disabled=running||!this.last;
  const closed=running&&h&&h.decision>=0;
  this.attack.disabled=!!closed;
  this.attack.innerHTML=icon(done?'retry':'paw')+tr(done?'againDrill':closed?'settle':running?'fastTap':this.lead?'defendDrill':'startDrill');
  el('trainScore',tr('trainScore',{n:this.wins,t:this.tries}));
  el('drillPrompt',done?tr(this.outcome):tr('trainGoal',{k:tr('coats.'+this.coat),n:this.count,t:this.need}));
  el('drillTip',tr(done?'trainReplay':navigator.maxTouchPoints||innerWidth<630?'trainTouch':'trainKeys'))
 }
 step(dt){
  const s=this.host,g=this.g;
  if(this.state==='waiting'){
   this.idle+=dt;
   const c=g.cats[1],pressure=Math.sin(Math.PI*clamp(this.idle/.917,0,1));
   c.wind=pressure*.172;c.meow=.36*pressure
  }
  this.carry+=dt;
  while(this.carry>=Paw.STEP){
   this.carry-=Paw.STEP;
   if(this.state==='go'){
    this.elapsed+=Paw.STEP;
    const h=g.pair;
    if(h&&this.sent<2+(this.id===2?1:0)&&h.t>=[.268,.655,.986][this.sent]){
     this.queue(1,'attack');this.sent++
    }
    if(this.elapsed>2.6){this.state='done';this.outcome='trainLoss'}
   }else if(this.state==='done')this.after+=Paw.STEP;
   if(this.state==='go'||this.state==='done'&&this.after<1.179)g.step();
   if(this.after>.536&&this.after<1.2){
    for(const c of g.cats){
     const o=g.cats[1-c.id];
     c.face+=Paw.turn(c.face,Paw.angle(o.x-c.x,o.z-c.z))*.158;
     g.controls[c.id].move.yaw=Math.PI-c.face
    }
   }
   s.fx.update(Paw.STEP)
  }
  this.update();
  const [a,b]=g.cats,h=g.pair;
  const blend=1-Math.exp(-dt*(this.state==='done'?32:14));
  this.x+=((h?h.cx:(a.x+b.x)*.5)-this.x)*blend;
  this.z+=((h?h.cz:(a.z+b.z)*.5)-this.z)*blend;
  const span=h?1.843:Math.max(1.74,Math.hypot(a.x-b.x,a.z-b.z)+(this.state==='done'?1.59:1.316));
  this.width=span>this.width?span:this.width+(span-this.width)*(1-Math.exp(-dt*14));
  return [this.x,.342+Math.max(a.y,b.y)*.33,this.z]
 }
}
class Studio{
 constructor(sound,back,apply,buzz,mixer){
  this.mixer=mixer;
  this.buzz=buzz;
  this.sound=sound;this.back=back;this.apply=apply;
  this.fx=new Effects(true);this.track=new Map();this.open=false;
  main.addEventListener('click',e=>{
   const n=e.target.closest('[data-st]');if(n&&(!this.practice||!['swipe','leap'].includes(n.dataset.st)||!e.detail))this.act(n.dataset.st)
  });
  options.addEventListener('pointerdown',e=>{
   const n=e.target.closest('[data-st]');
   if(!this.practice||!n||n.disabled||!['swipe','leap'].includes(n.dataset.st)||e.button>0)return;
   e.preventDefault();this.act(n.dataset.st)
  });
  options.addEventListener('input',e=>{
   if(e.target.id==='scrub'){
    this.play=false;this.sound.silence();this.time=+e.target.value/1000;this.updateControl()
   }
  });
  area.addEventListener('pointerdown',e=>{
   if(e.target.closest('button'))return;
   e.preventDefault();this.track.set(e.pointerId,{x:e.clientX,y:e.clientY});area.setPointerCapture(e.pointerId);
   area.classList.add('grabbing');this.pinch=0
  });
  area.addEventListener('pointermove',e=>{
   const p=this.track.get(e.pointerId);if(!p)return;
   const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
   if(this.track.size===2){
    const [a,b]=this.track.values(),d=Math.max(20,Math.hypot(a.x-b.x,a.y-b.y));
    if(this.pinch)this.zoom=clamp(this.zoom*this.pinch/d,.55,2.1);this.pinch=d
   }else{
    this.yaw+=dx*.009;this.pitch=clamp(this.pitch+dy*.0055,-.135,1.44)
   }
  });
  const release=e=>{this.track.delete(e.pointerId);this.pinch=0;if(!this.track.size)area.classList.remove('grabbing')};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(name,release);
  area.addEventListener('wheel',e=>{e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(e.deltaY*.0012),.55,2.1)},{passive:false})
 }
 begin(mode,player,last,prior=null){
  this.prior=prior;this.practice=null;
  this.open=true;main.hidden=false;this.mode=mode;this.isReview=mode==='review';this.last=last;
  this.tab=-1;this.zoom=1;this.near=false;
  this.skin=player.skin;this.traits=player.traits||0;
  this.pitch=this.isReview?.302:.176;this.yaw=this.isReview?1.266:Math.PI+.336;
  this.time=0;this.voiceAt=-10;this.play=true;this.speed=.5;this.example=last?-1:0;
  if(mode==='drill'){
   this.practice=new Drill(this,player);return
  }
  this.configure();this.build()
 }
 configure(){
  const g=this.scene=duel(()=>{});
  g.pickups=[];g.stage=0;g.balls=[];
  const a=g.cats[0],b=g.cats[1];
  if(this.isReview){
   const record=this.example===-1?this.last:null;
   a.skin=record?.first??this.skin;a.traits=record?.aLook??this.traits;
   b.skin=record?.second??([0,2,5].includes(a.skin)?1:2);b.traits=record?.bLook??0;
   const style=record?.style??this.example;
   const h=this.hold={a:0,b:1,x:0,z:3.69,dir:0,distance:record?.distance||1.156,sign:record?.sign||(style===2?1:-1),
    style,decision:record?.winner??(style===1?1:0),burst:0,floor:0,t:0,local:true};
   this.duration=record?.duration||wrestleLength;this.beats=record?.beats||[];
   this.yaw=h.sign<0?1.91:-1.91;this.pitch=.478;this.zoom=1;
   g.pairs=[h];a.grip=b.grip=true;
   this.time=0;this.play=true;
  }else{
   g.cats=[a];a.skin=this.skin;a.traits=this.traits;
   a.heading=a.face=Math.PI;a.x=0;a.z=4.11;a.y=0
  }
  this.fx.reset()
 }
 build(){
  const review=this.isReview;
  top.innerHTML=only('back','back','back','round')+'<div class="stTitle"><b>'+tr(review?'review':'studio')+'</b><small>'+tr(review?(this.example===-1?'lastMove':'example'):navigator.maxTouchPoints&&innerWidth<700?'rotateTouch':'rotateHint')+'</small></div>';
  if(review){
   area.innerHTML=b('side','rollView')+b('top','topView')+b('rear','backView');
   options.innerHTML='<div class="chips"><strong id="phaseName"></strong><small id="nowFrame"></small></div>'+
    '<input id="scrub" type="range" min="0" step="1" max="'+Math.round(this.duration*1000)+'" value="'+Math.round(this.time*1000)+'" aria-label="'+tr('frameTime')+'">'+
    '<div class="grouping">'+only('stepdown','rewind','back')+only('play','pauseAnim','pause','main')+only('stepup','forward','next')+only('rewind','retry','retry')+'</div>'+
    '<div class="grouping">'+[.25,.5,1].map(n=>'<button class="'+(this.speed===n?'chosen':'')+'" data-st="rate-'+n+'">'+n+'×</button>').join('')+b('change','change')+'</div>'+
    '<div class="chips"><small>'+tr('actionHelp')+'</small><small id="slowHint"></small></div>';
   this.updateControl()
  }else{
   area.innerHTML=b('distance',this.near?'fullView':'headView','','cat')+b('speak','voiceCue','','sound');
   let s='<div class="tabs">'+['coat','shape','ears','tail','eyes'].map((k,i)=>b('tab-'+i,k,this.tab===i-1?'chosen':'')).join('')+'</div>';
   if(this.tab<0){
    s+='<div class="coats">'+Array.from({length:6},(_,i)=>'<button class="'+(this.skin===i?'chosen':'')+'" data-st="skin-'+i+'">'+face(i)+tr('coats.'+i)+'</button>').join('')+'</div>'
   }else{
    const vals=traits({traits:this.traits});
    s+='<div class="grouping">'+rows[this.tab].slice(1).map((k,i)=>b('trait-'+i,k,vals[this.tab]===i?'chosen':'')).join('')+'</div>'
   }
   options.innerHTML=s+b('back','saveCat','main','check')
  }
  this.layout=null
 }
 close(){main.hidden=true;main.inert=false;main.style.visibility='';this.open=false;this.track.clear();this.sound.silence()}
 updateControl(){
  const n=options.querySelector('[data-st="play"]');
  if(!n)return;
  n.innerHTML=icon(this.play?'pause':'play');n.title=tr(this.play?'pauseAnim':'resumeAnim');
  n.setAttribute('aria-label',n.title);
  el('slowHint',this.speed===1?'':tr('muteSlow'))
 }
 act(k){
  this.sound.sync(true);
  if(k==='mix'){this.mixer();return}
  if(k==='back'){
   if(this.prior){
    this.practice=this.prior;this.prior=null;this.isReview=false;this.mode='drill';
    this.scene=this.practice.g;this.practice.reset(this.practice.id);return
   }
   this.close();this.back();return
  }
  if(this.practice){this.practice.act(k);return}
  if(k==='play'){this.play=!this.play;if(!this.play)this.sound.silence();if(this.time>=this.duration)this.time=0;this.updateControl();return}
  if(k==='rewind'){this.time=0;this.play=true;this.sound.silence();this.updateControl();return}
  if(k==='stepup'||k==='stepdown'){this.play=false;this.sound.silence();this.time=clamp(this.time+(k==='stepup'?1:-1)/60,0,this.duration);this.updateControl();return}
  if(k.startsWith('rate-')){this.speed=+k.split('-')[1];this.play=true;this.sound.silence();this.build();return}
  if(k==='change'){this.example=this.example===2?(this.last?-1:0):this.example+1;this.sound.silence();this.configure();this.build();return}
  if(['side','top','rear'].includes(k)){
   this.yaw=k==='side'?-1.36*this.hold.sign:k==='rear'?Math.PI:-2.97;
   this.pitch=k==='top'?1.25:k==='rear'?.441:.32;this.zoom=1;return
  }
  if(k==='distance'){this.near=!this.near;this.zoom=1;this.build();return}
  if(k==='speak'){this.voiceAt=this.time;this.sound.speak('soft',1,0,3);return}
  if(k.startsWith('tab-')){
   this.tab=+k.split('-')[1]-1;this.near=this.tab===1||this.tab===3;
   this.yaw=this.tab===2?1.32:this.tab===0?2.09:Math.PI+.153;this.pitch=this.near?.104:.18;
   this.zoom=1;this.build();return
  }
  if(k.startsWith('skin-'))this.skin=+k.split('-')[1];
  else if(k.startsWith('trait-')){
   const old=traits({traits:this.traits})[this.tab];
   this.traits+=(+k.split('-')[1]-old)*[1,3,9,27][this.tab]
  }else return;
  this.scene.cats[0].skin=this.skin;this.scene.cats[0].traits=this.traits;this.apply(this.skin,this.traits);
  this.sound.tick();this.build()
 }
 draw(stage,v,dt){
  const g=this.scene,a=g.player;
  let x=0,y=.368,z=4.11;
  if(this.practice){this.time+=dt;[x,y,z]=this.practice.step(dt)}
  else if(this.isReview){
   const h=this.hold;
   if(this.play){
    const old=this.time;this.time+=dt*this.speed;
    if(this.time>this.duration+.23*this.speed)this.time=0;
    if(this.speed===1){
     const data={c:g.cats[0],o:g.cats[1],h};
     if(old<.038&&this.time>=.038)this.sound.event('bind',data,g,this.yaw);
     const beats=Paw.wrestleBeats[h.style];
     for(let i=0;i<beats.length;i++)if(old<beats[i]&&this.time>=beats[i]&&beats[i]<this.duration){
      this.sound.event('scrap',{...data,beat:i,thump:i===2||i===6||i===9},g,this.yaw)
     }
     if(old<this.duration&&this.time>=this.duration)this.sound.event(this.duration<wrestleLength?'escape':'hit',{...data,kind:'wrestle',heavy:true},g,this.yaw)
    }
   }
   h.t=Math.min(this.time,this.duration);
   h.burst=0;
   for(const t of this.beats)if(t<h.t)h.burst=Math.max(h.burst,1-(h.t-t)*7.2);
   wrestlePose(g,h);x=h.cx;y=.336;z=h.cz;
   const time=h.t;
   const k=time<.26?'attackHold':time<.51?'duckHold':h.style===2&&time>.707&&time<1.159?'trainRoll':time<.892?'kickHold':time<1.094?'braceHold':time<1.278?'kickHold':time<1.55?(h.decision?'pushHold':'attackHold'):'breakHold';
   el('phaseName',tr(k));el('nowFrame',time.toFixed(2)+' / '+this.duration.toFixed(2)+' s');$('scrub').value=Math.round(time*1000)
  }else{
   this.time+=dt;
   a.look=clamp(turnFace(this.yaw),-.53,.53);
   a.meow=Math.sin(Math.PI*clamp((this.time-this.voiceAt)/.623,0,1))*.814;
   if(this.near){y=.509;z-=.259}
  }
  if(!this.layout)this.layout=area.getBoundingClientRect();
  const rect=this.layout,hh=Math.max(77,rect.height-46),ww=Math.max(96,rect.width-16);
  const w=v.w,h=v.h,tan=.552,focus=h/(2*tan);
  const rectH=this.practice?1.164:this.isReview?1.051:this.near?.381:.982,rectW=this.practice?this.practice.width:this.isReview?1.715:this.near?.39:1.13;
  const dist=clamp(Math.max(rectH*focus/hh,rectW*focus/ww)*this.zoom,.478,5.6);
  const yaw=this.yaw,pitch=this.practice?Math.max(this.pitch,Math.min(.729,dist*.121)):this.pitch;
  const eye=[x-Math.sin(yaw)*Math.cos(pitch)*dist,y+Math.sin(pitch)*dist,z+Math.cos(yaw)*Math.cos(pitch)*dist];
  let cam=viewAt(w,h,eye,yaw,pitch,tan,rect.left+rect.width*.5,rect.top+hh*.508);
  if(this.practice&&this.practice.state==='done'&&this.zoom===1){
   for(let i=0;i<2;i++){
    let extra=0;
    for(const c of g.cats){
     const u=Paw.project(cam,c.x,c.y+.33,c.z);
     extra=Math.max(extra,(Math.abs(u.x-cam.cx)+u.s*.614)/(rect.width*.476)-1)
    }
    if(extra<=.002)break;
    const push=Math.min(.94,extra*dist);
    for(let j=0;j<3;j++)eye[j]-=cam.F[j]*push;
    cam=viewAt(w,h,eye,yaw,pitch,tan,cam.cx,cam.cy)
   }
  }
  stage.draw(g,cam,this.time,this.fx)
 }
}
const turnFace=a=>Math.atan2(Math.sin(Math.PI-a),Math.cos(Math.PI-a))*.54;
Paw.Studio=Studio;
})();
