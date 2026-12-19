/* Standalone game, input routing and TapTap Play bridge. All resources are local. */
(function(){
'use strict';
const {$,tr,icon,face,el,clamp,px,clock,colors,items,dist,TAU,project,layout,angle,turn,radar,tapGoal,Match,STEP,Camera,Stage,Hud,Effects,RooftopAudio}=Paw;
const inFeed=window.parent!==window,i18n=window.xdI18n,KEY='city.paws.3';
const send=(type,p={})=>{if(inFeed)parent.postMessage({__g:1,type,...p},'*')};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const media=window.PAW_FILES||{},file=name=>media[name]||name;
async function picture(k){
 const img=new Image();if(!media[k+'.webp'])img.crossOrigin='anonymous';img.src=file(k+'.webp');
 try{await img.decode()}catch(e){if(!img.naturalWidth)throw e}
 return [k,img]
}
async function geometry(f){
 const response=await fetch(file(f+'.bin'));if(!response.ok)throw Error(f);
 const bytes=await response.arrayBuffer();
 if(new Uint8Array(bytes)[0]!==31)return bytes;
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
const pref={skin:0,traits:0,stage:0,dropIn:true,mute:false,quiet:matchMedia('(prefers-reduced-motion:reduce)').matches,zoom:2.34,pitch:.383,rounds:0,wins:0,won:0,stamps:0,live:null,records:[0,0,0]};
let store={};
try{
 if(inFeed)store=JSON.parse(window.name||'{}').feedStore||{};
 const d=JSON.parse((inFeed?store[KEY]:localStorage.getItem(KEY))||'{}');
 for(const k of ['skin','traits','stage','rounds','wins','won','stamps'])if(Number.isSafeInteger(d[k])&&d[k]>=0)pref[k]=d[k];
 if(pref.skin>5)pref.skin=0;if(pref.traits>134)pref.traits=0;if(pref.stage>2)pref.stage=0;
 for(const k of ['mute','quiet','dropIn'])if(typeof d[k]==='boolean')pref[k]=d[k];
 if(d.mix&&typeof d.mix==='object')pref.mix=d.mix;
 if(d.gyro&&typeof d.gyro==='object')pref.gyro=d.gyro;
 if(Number.isFinite(d.pitch))pref.pitch=clamp(d.pitch,-.08,1.135);
 if(Number.isFinite(d.zoom))pref.zoom=clamp(d.zoom,1.32,4.56);
 if(Array.isArray(d.records)&&d.records.length===3&&d.records.every(n=>Number.isInteger(n)&&n>=0))pref.records=d.records;
 if(d.live)pref.live=d.live
}catch(_){}
const sound=new RooftopAudio(pref.mix),hud=new Hud(),fx=new Effects(pref.quiet),camera=new Camera();
pref.mix=sound.mix;
sound.mute=pref.mute;
const canvas=$('scene'),safeEl=$('safe'),panel=$('panel'),veil=$('veil'),field=$('play');
let safe={},v,stage,g,cam,ready=false,initialized=!inFeed,mode=inFeed?'ai':'human',resume=!inFeed,running=!inFeed,seed=0,visit=null;
let frame=0,prev=0,carry=0,visual=0,lastFeedFrame=-100,demoAt=0,demoStep=0,demoTurns=0,beat=0,saveAt=0,inputAt=0,simRate=1;
let page='',returnPage='',result=null,lastZone=0,waitingTap=null,endAt=0,lastSecond=0,playAt=0,firstControl=false,idleTime=0;
let pressed=new Set(),pointers=new Map(),joy=null,zoomPair=null,lastVoice=0;
const voiceOrder=['warn','roar','duel','hurt','soft','purr'];
const announce=(s,sec)=>{if(!g.demo&&!page)hud.notify(s,sec)};
const timeNow=()=>performance.now();
const platform=window.xdPlay.connect({api:2});
// Only standalone browser builds provide a native motion source. TapTap
// already supplies screen-aligned radians, so never rotate its samples again.
const browserMotion=!inFeed&&Paw.browserMotion?.(motionStatus,motionSample);
const gyro=new Paw.GyroCamera(browserMotion||send,()=>announce(tr('gyroUnavailable'),2.8),pref.gyro);
pref.gyro=gyro.settings;
let gyroSupported=inFeed||!!browserMotion;
function motionStatus(m){
 if(!gyro.active)return;
 if(m.ok===true)gyro.grant();
 else if(m.ok===false){
  if(m.permission==='unsupported')gyroSupported=false;
  gyro.fail()
 }
}
function motionSample(sample){
 if(ready&&mode==='human'&&running&&!document.hidden&&!page&&!g.over)gyro.sample(sample,g)
}
let friend=null,beforeRoom=null,liveCap=false;
platform.ready.then(()=>{liveCap=platform.capabilities.has('realtime');if(ready&&page==='pause'&&!friend)show('pause')});
function inviteText(state){
 if(!friend||page!=='invite')return;
 el('inviteCode',friend.code);
 el('roomInfo',tr(state==='waiting'?(friend.local?'waitingLocal':'waiting'):state==='open'||state==='ready'?'connected':state==='reconnecting'?'reconnecting':'connecting'))
}
function tryDropIn(){
 // Only a new, foreground player round can enter matchmaking. Resuming a
 // save, returning from a duel or closing a channel must never enqueue again.
 if(!ready||!running||!inFeed||mode!=='human'||document.hidden||page||friend||
    !liveCap||!pref.dropIn||g.demo||g.over||g.stage!==0||g.triedRoom||g.elapsed>.6||hud.reenter)return;
 g.triedRoom=true;
 openFriend('match')
}
function leaveFriend(reason=''){
 if(!friend)return;
 const prior=beforeRoom,room=friend;
 room.close();friend=null;beforeRoom=null;
 if(room.drop){
  if(reason==='left')pref.dropIn=false;
  if(!room.game){if(reason==='left')save();return}
  // Keep the last authoritative rooftop, including the guest's own cat.
  room.continueSolo();g.triedRoom=true;carry=0;prev=timeNow();
  clearInput();closePage();save();state(true);
  if(reason&&reason!=='left')announce(tr('soloFallback'),2);
  return
 }
 if(prior){
  g=prior.game;result=prior.result;firstControl=prior.control;hud.reenter=prior.resume;
  visual=prior.visual;endAt=prior.endAt;lastSecond=0;saveAt=timeNow();carry=0
 }
 clearInput();closePage();camera.reset();fx.reset();hud.banner=null;$('notice').hidden=true;
 hud.locale(g,sound);resize();sound.silence();state(true);
 if(reason)hud.notify(tr(['fullroom','lost'].includes(reason)?reason:reason==='closed'?'roomClosed':'errorRoom'),2.16);
 if(g.over)show('over')
}
function openFriend(action,code){
 const drop=action==='match';
 if(!liveCap||friend||g.demo||mode!=='human'||!running||document.hidden)return;
 if(!drop){
  save();beforeRoom={game:g,result,control:firstControl,resume:hud.reenter,visual,endAt}
 }
 friend=new Paw.FriendRoom(platform,pref.skin,{
  emit:event,status:inviteText,exit:leaveFriend,
  rival:id=>announce(tr(id===null?'botBack':'rivalIn'),1.65),
  enter:match=>{
   if(match.shared){
    match.triedRoom=true;match.zoom=g.zoom;match.pitch=g.pitch;
    if(drop&&match.player.id===0&&match.tick<90)match.yaw=g.yaw;
    beforeRoom=null
   }
   g=match;result=null;firstControl=!!g.shared;hud.reenter=false;closePage();
   if(!drop)clearInput();
   camera.reset();fx.reset();hud.banner=null;$('notice').hidden=true;
   hud.locale(g,sound);resize();state(true)
  },
  finish:()=>{
   sound.event('end',{},g,g.yaw);
   if(g.shared){
    friend.close();friend=null;beforeRoom=null;closePage();complete();show('over');return
   }
   clearInput();show('versus');state(true)
  }
 },pref.traits);
 if(!drop)show('invite');
 try{friend.open(action,code)}catch(_){leaveFriend('error')}
}
function roomStatus(){
 const f=friend;
 if(!f?.game||f.done)return;
 f.interpolate(Math.max(0,Math.min(.106,(timeNow()-f.lastDraw||0)*.001)));f.lastDraw=timeNow();
 if(f.status==='reconnecting')hud.notify(tr('reconnecting'),.23);
 else if(f.startsIn===null||f.startsIn>0){
  hud.notify(tr('ready')+' · '+Math.max(1,Math.ceil(f.startsIn/1000)),.102)
 }
}
function renderRooms(){
 if(page==='rooms')return header(tr('rooms'),true)+'<p>'+tr('duelInfo')+'</p>'+
  button('host','cat',tr('host'),'fill main')+'<h3>'+tr('join')+'</h3>'+
  '<input id="code" type="text" maxlength="53" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="'+esc(tr('enterCode'))+'" aria-label="'+esc(tr('enterCode'))+'">'+
  '<p id="codeIssue"></p>'+button('join','next',tr('join'),'fill')+'<p class="space">'+tr('remain')+'</p>';
 if(page==='invite')return '<h2>'+tr('rooms')+'</h2><div id="inviteCode" class="invite"></div><p class="roomStatus" id="roomInfo">'+tr('connecting')+'</p>'+button('leave','back',tr('cancel'),'fill');
 const actions=page==='live'&&friend?.drop?
  button('solo','back',tr('goSolo'),'fill')+'<p class="space">'+tr('soloHint')+'</p>':
  button('leave','back',tr('leave'),'fill'+(page==='versus'?' main':''));
 return '<div id="roomSummary">'+roomSummary()+'</div>'+
  (page==='live'?button('close','play',tr('playRoom'),'main fill'):'')+actions
}
function roomSummary(){
 if(page==='live'&&friend?.drop){
  return header(tr('stages.0')+' · '+clock(g.time),false)+
   '<p>'+tr(g.rival==null?'openRoof':'liveRoof')+'</p>'
 }
 const p=g.player,b=g.cats.find(o=>o!==p);
 const a=page==='versus'?(p.score===b.score?'draw':p.score>b.score?'matchWon':'lose'):'duel';
 const line=(c,name)=>'<div class="standing '+(c===p?'me':'')+'">'+face(c.skin)+'<b>'+tr(name)+'</b>'+icon('fish')+'<strong>'+c.score+'</strong></div>';
 return '<h2>'+tr(a)+'</h2><p class="space">'+tr(friend?.local?'isLocal':'duel')+'</p>'+
 line(p,'me')+line(b,'opponent')+(page==='live'?'<p class="space">'+tr('liveHint')+'</p>':'')
}

let lastClinch=null;
function applyCat(k,traits){
 const q=g.cats.find(c=>c.skin===k);
 if(q)q.skin=g.player.skin;
 g.player.skin=pref.skin=k;g.player.traits=pref.traits=traits;save()
}
const studio=new Paw.Studio(sound,()=>{
 const next=returnPage;
 if(next)show(next);else closePage()
},applyCat,haptic,()=>show('mix','drill'));
function save(live=true){
 if(!ready||g.demo||mode!=='human'||friend)return;
 pref.zoom=g.zoom;pref.pitch=g.pitch;
 if(live&&g.started&&!g.over&&g.time>0&&firstControl)pref.live=JSON.parse(JSON.stringify(g.pack()));
 persistPreferences();
 saveAt=timeNow()
}
// A live room may change camera preferences, never the solo checkpoint.
function persistPreferences(){
 const s=JSON.stringify(pref);
 if(inFeed){store[KEY]=s;send('store',{data:store})}else try{localStorage.setItem(KEY,s)}catch(_){}
}
function snapshot(){
 return {score:g.player.score,personalScore:g.demo?0:g.personal,best:pref.records[g.stage],round:g.stage+1,label:tr('battle',{stage:tr(g.duel?'duel':'stages.'+g.stage),time:Math.ceil(g.time)}),over:g.over,audio:sound.state}
}
function state(force=false){
 if(!ready||!inFeed||!running||document.hidden)return;
 if(force||timeNow()-beat>535){beat=timeNow();send('state',snapshot())}
}
function activity(){
 if(g.demo||!running)return;
 if(timeNow()-inputAt>185||!inputAt){inputAt=timeNow();send('activity')}
 sound.on=true;sound.sync(true);idleTime=0
}
function haptic(style){
 if(navigator.maxTouchPoints>0&&!g.demo&&running&&!document.hidden&&!pref.quiet&&navigator.userActivation?.hasBeenActive)send('haptic',{kind:'impact',style})
}
function complete(){
 if(g.demo||result)return;
 const p=g.player,old=pref.stamps,rec=pref.records[g.stage],ok=g.win&&g.personal>0;
 if(ok&&!g.inherited){pref.wins++;pref.won|=1<<g.stage}
 pref.rounds++;pref.stage=g.stage;pref.records[g.stage]=Math.max(rec,g.personal);
 if(!g.inherited)for(const [j,f]of [p.hits>0,p.airHits>0,p.biggest>=5,p.zones===31,p.used===15,pref.won===7].entries())if(f)pref.stamps|=1<<j;
 pref.live=null;result={newStamps:pref.stamps&~old,record:g.personal>rec};
 endAt=visual;clearInput();save(false);send('round',{score:g.shared?g.personal:p.score,visit});state(true)
}
function event(k,d){
 fx.event(k,d,g);sound.event(k,d,g,g.yaw+(camera.orbit||0));
 const local=d.c===g.player||d.o===g.player;
 if(local){
  if(k==='hit'||k==='guard')haptic(d.heavy?'heavy':'medium');
  if(k==='bind'&&!g.demo){
   lastClinch={first:d.c.skin,second:d.o.skin,aLook:d.c.traits||0,bLook:d.o.traits||0,
    style:d.h.style,sign:d.h.sign,distance:d.h.distance,winner:0,beats:[],a:d.c.id}
  }
  if(lastClinch&&!g.demo){
   if(k==='strain'&&d.h)lastClinch.beats.push(d.h.t);
   if(k==='scrap'&&d.h?.decision>=0)lastClinch.winner=d.h.decision===lastClinch.a?0:1;
   if(k==='escape'&&d.h)lastClinch.duration=d.h.t
  }
  if(k==='bind'){hud.banner=null;$('notice').hidden=true;haptic('medium')}
  if(k==='scrap'&&d.thump)haptic('light');
  if(k==='escape')announce(tr('broke'),.73);
  if(k==='full'&&d.c===g.player)announce(tr('full'));
  if(k==='take'){announce(tr('caught',{item:tr('items.'+d.kind)}),1.1);haptic('light')}
  if(k==='guard'&&d.o===g.player)announce(tr('guard'),.8);
  if(k==='zone'&&visual-lastZone>4.25){lastZone=visual;announce(tr('zones.'+d.zone),.92)}
 }
 if(k==='end')complete()
}
function clearInput(){
 pressed.clear();pointers.clear();joy=null;zoomPair=null;
 hud.stick();hud.dot(null);field.classList.remove('moving');
 document.querySelectorAll('.push').forEach(n=>n.classList.remove('push'));
 if(g){g.drive(0,0,g.yaw);g.queued.length=0}
}
function fresh(demo=mode==='ai',stageId=pref.stage,restore=false){
 clearInput();closePage();fx.reset();camera.reset();hud.banner=null;$('notice').hidden=true;
 let old=null;
 if(restore&&!demo)try{old=Match.resume(pref.live,event)}catch(_){}
 g=old||new Match({seed:demo?(seed||273163):(Date.now()+Math.floor(Math.random()*1e6))>>>0,stage:demo?0:stageId,skin:demo?0:pref.skin,demo,emit:event});
 if(!demo&&!old){g.pitch=pref.pitch;g.zoom=pref.zoom;g.player.traits=pref.traits}
 result=null;hud.reenter=!!old;g.triedRoom=!!old;firstControl=false;
 demoAt=0;demoStep=0;demoTurns=0;endAt=0;lastZone=0;lastSecond=0;carry=0;visual=0;idleTime=0;playAt=0;
 hud.locale(g,sound);
 if(ready){resize();state(true)}
}
function restart(stageId=pref.stage){
 if(g.demo)return;
 pref.stage=stageId;pref.live=null;fresh(false,stageId);save(false);sound.tick()
}
function setMode(next,restore=false){
 if(!ready){mode=next;resume=restore;return}
 if(next==='ai'){
  if(friend)leaveFriend();save();mode='ai';fresh(true);return
 }
 if(mode==='human')return;
 // Demo actions and scores are local. A public round starts from the
 // referee's roof, while a saved round always resumes on this device.
 mode='human';hud.dot(null);fresh(false,pref.stage,restore);tryDropIn()
}
function resize(){
 v=layout(innerWidth,innerHeight,safe);
 const d=Math.min(devicePixelRatio||1,2),limit=(v.width<600?1040000:1810000)*simRate;
 const scale=Math.min(d,Math.sqrt(limit/(v.w*v.h)));
 const w=Math.round(v.w*scale),h=Math.round(v.h*scale);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 hud.size(v,d,g.demo);
 cam=camera.follow(g,v,fx,1/60);
 studio.layout=null;
 // Resizing a canvas clears its pixels even while the simulation is paused.
 if(ready&&(!frame||page))render()
}
function locale(){
 document.documentElement.lang=i18n.lang;document.title=i18n.t('_meta.title');
 if(ready){hud.locale(g,sound);if(page)show(page,returnPage);resize()}
}
function render(){
 if(studio.open)return studio.draw(stage,v,0);
 stage.draw(g,cam,visual,fx);hud.paint(g,cam,fx,visual)
}
function pressStart(){
 if(!g.started)playAt=visual;
 firstControl=true;hud.reenter=false;g.started=true;idleTime=0
}
function perform(k,id=-1,a=null){
 if(g.over||page||!running)return;
 if(!g.demo)tryDropIn();
 if(friend){friend.push(k,id,a);if(friend.game)return}
 if(!g.demo){
  if(k==='item'&&!g.player.hand&&!g.pair){announce(tr('nada'),1.21);return}
  pressStart()
 }
 g.press(k,id,a)
}
function tapWorld(x,y){
 if(g.over||page)return;
 const id=tapGoal(g,cam,x,y,1.21);
 const theta=Math.atan2((x-cam.cx)/cam.focal,1);
 // A tap can arrive while recovering, before the next attack can be queued.
 // Distinguish the touch from a hit so a cooldown never feels like input loss.
 const mark=$('pawPing'),blocked=!g.pair&&(g.player.ready>.23||g.player.stagger>.23);
 mark.hidden=false;mark.style.left=px(x);mark.style.top=px(y-v.safe.top);
 mark.style.color=blocked?'#f7dfb2':id>=0?'#61ffe0':'#ffdd8b';
 mark.classList.toggle('held',blocked);
 if(hud.touchEcho)hud.touchEcho.cancel();
 const duration=blocked?clamp(Math.max(g.player.ready,g.player.stagger)*1000+85,440,650):445;
 hud.touchEcho=mark.animate([{opacity:.96,transform:pref.quiet?'none':'scale(.84)'},{opacity:.81,offset:.67},{opacity:0,transform:pref.quiet?'none':'scale(1.18)'}],{duration,fill:'forwards'});
 hud.touchEcho.onfinish=()=>{mark.hidden=true};
 if(blocked&&sound.ctx&&sound.gate('blocked',.16))sound.fx('grip',.19,0,1.32);
 perform('attack',id,id>=0?null:Math.PI-(g.yaw+theta*.94))
}
function toggleAudio(){
 if(sound.hostMute){hud.notify(tr('muted'));return}
 pref.mute=!pref.mute;sound.mute=pref.mute;sound.sync(true);hud.audio(sound);if(!pref.mute)sound.speak('soft',.91,0,2);save();
 if(page==='mix')paintMix();
 else if(page&&!studio.open)show(page,returnPage)
}
function center(){
 gyro.recenter();g.yaw=Math.PI-g.player.face;g.pitch=.383;g.zoom=2.34;camera.reset();sound.tick()
}
function action(id){
 if(friend?.game&&['score','radar','pause'].includes(id)){show('live');return}
 switch(id){
  case 'pause':show('pause');return;
  case 'score':show('coats');return;
  case 'radar':show('map');return;
  case 'sound':toggleAudio();return;
  case 'recenter':center();return;
  default:perform(id)
 }
}
function replayTap(ev){
 if(g.demo)return;
 activity();
 const x=ev.x*v.w,y=ev.y*v.h;
 for(const id of ['attack','item','jump','recenter','pause','sound','score','radar']){
  const a=$(id).getBoundingClientRect();
  if(x>=a.left&&x<=a.right&&y>=a.top&&y<=a.bottom){action(id);return}
 }
 tapWorld(x,y)
}
function updateDrive(){
 let x=(+pressed.has('KeyD')-pressed.has('KeyA')+ +pressed.has('ArrowRight')-pressed.has('ArrowLeft'));
 let y=(+pressed.has('KeyS')-pressed.has('KeyW')+ +pressed.has('ArrowDown')-pressed.has('ArrowUp'));
 if(joy){x+=joy.x;y+=joy.y}
 const any=Math.abs(x)+Math.abs(y)>.04;
 if(any)pressStart();
 const c=Math.cos(g.yaw),s=Math.sin(g.yaw);
 g.drive(x*c-y*s,x*s+y*c,g.yaw,pressed.has('ShiftLeft')||pressed.has('ShiftRight')||!!joy&&Math.hypot(joy.x,joy.y)>.93);
 if(!joy)hud.stick(clamp(x,-1,1),clamp(y,-1,1),any)
}
function joystick(p,x,y){
 const dx=x-p.ox,dy=y-p.oy,r=Math.max(1,Math.hypot(dx,dy));
 const k=clamp((r-3)/Math.max(30,p.radius),0,1)/r;
 joy={id:p.id,x:dx*k,y:dy*k};hud.stick(joy.x,joy.y,true)
}
function pointerDown(e){
 if(!ready||mode==='ai'||!running||page||g.over||e.button>2)return;
 activity();const x=e.clientX,y=e.clientY,id=e.pointerId;
 if(e.target.closest('button')||e.target.closest('#veil'))return;
 e.preventDefault();
 const r=hud.rect('stick'),ds=Math.hypot(x-r.x,y-r.y),stick=ds<r.w*.609;
 const candidate=!joy&&e.pointerType!=='mouse'&&x<v.width*.412&&y>v.safe.top+v.height*.427;
 const p={id,x,y,ox:x,oy:y,start:timeNow(),moved:false,kind:stick||candidate?'move':'look',radius:r.w*.338};
 if(e.pointerType==='mouse'&&e.button===2)p.kind='turn';
 if(stick){p.ox=r.x;p.oy=r.y}
 if(p.kind==='move'&&joy)p.kind='look';
 pointers.set(id,p);
 if(p.kind==='move')joystick(p,x,y);
 if(pointers.size===2&&!joy){
  const [a,b]=pointers.values();
  zoomPair={d:Math.max(28,Math.hypot(a.x-b.x,a.y-b.y)),zoom:g.zoom};a.moved=b.moved=true
 }
 try{field.setPointerCapture(id)}catch(_){}
}
function pointerMove(e){
 const p=pointers.get(e.pointerId);if(!p||page||g.demo)return;
 e.preventDefault();
 const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;
 if(Math.hypot(x-p.ox,y-p.oy)>6)p.moved=true;
 p.x=x;p.y=y;
 if(zoomPair&&pointers.size===2){
  const [a,b]=pointers.values();
  g.zoom=clamp(zoomPair.zoom*zoomPair.d/Math.max(28,Math.hypot(a.x-b.x,a.y-b.y)),1.32,4.56);
 }else if(p.kind==='move')joystick(p,x,y);
 else if(p.moved){
  const width=clamp(v.w,485,1300);
  if(g.pair){g.yaw+=camera.orbit||0;camera.bias=0;camera.orbit=0}
  g.yaw+=dx*(e.pointerType==='mouse'?4.13:4.759)/width;
  g.pitch=clamp(g.pitch+dy*2.142/clamp(v.h,401,1000),-.08,1.135);
  field.classList.add('moving')
 }
 if(timeNow()-inputAt>830)activity()
}
function pointerEnd(e){
 const p=pointers.get(e.pointerId);if(!p)return;
 pointers.delete(e.pointerId);
 if(joy?.id===p.id){joy=null;hud.stick()}
 if(pointers.size<2)zoomPair=null;if(!pointers.size)field.classList.remove('moving');
 if(e.type==='pointerup'&&!p.moved&&p.kind!=='turn'&&timeNow()-p.start<485&&!page){
  tapWorld(e.clientX,e.clientY)
 }
}
function button(key,ico,text,cls=''){
 return '<button type="button" class="'+cls+'" data-go="'+key+'" aria-label="'+esc(text)+'">'+(ico?icon(ico):'')+esc(text)+'</button>'
}
function closePage(){
 if(studio.open)studio.close();
 if(page==='voices'||page==='mix')sound.silence();
 page='';returnPage='';veil.hidden=true;$('hud').hidden=false;
 if(ready){prev=timeNow();carry=0}
}
function header(title,back){
 const key=back?'back':'close';
 return '<div class="hdr"><div><h2>'+esc(title)+'</h2></div><button type="button" class="round" data-go="'+key+'" aria-label="'+tr(key)+'">'+icon(key)+'</button></div>'
}
function mixPanel(){
 const k=sound.mix;
 const segments=['start','chase','last'].map(key=>button('cue-'+key,'',tr('cues.'+key))).join('');
 const strips=Object.keys(k).map(key=>'<label class="mixline"><span>'+tr('levels.'+key)+'</span>'+
  '<input type="range" min="0" max="100" value="'+k[key]+'" data-bus="'+key+'" aria-label="'+tr('levels.'+key)+'">'+
  '<output id="lvl-'+key+'">'+k[key]+'</output></label>').join('');
 return '<div id="deck"><div class="trackHead">'+
  '<button type="button" class="listenSong" data-go="musicPlay" aria-label="'+tr('playScore')+'">'+icon('play')+'</button>'+
  '<div><small>'+tr('scoreKind')+'</small><b>'+tr('song')+'</b></div>'+
  '<div class="vu" aria-hidden="true">'+'<i></i>'.repeat(12)+'</div></div>'+
  '<div class="cues">'+segments+'</div></div><div class="mixlines">'+strips+'</div>'+
  '<div class="grid" id="samples">'+button('try-brawl','paw',tr('tryBrawl'))+button('try-items','ball',tr('tryItems'))+'</div>'+
  '<p id="mixNote" role="status"></p><div class="mixFoot">'+
  button('sound','mute',tr('mute'))+button('mixReset','retry',tr('resetMix'))+'</div>'
}
let lastPanel='',mixKey='';
function paintMix(){
 const n=$('deck');if(!n)return;
 const muted=pref.mute||sound.hostMute;
 const playing=!muted&&sound.audible&&!!sound.buffers.music&&!!sound.preview&&!!sound.mix.music;
 const sample=sound.sample?.name;
 const key=[muted,playing,sample,sound.preview,sound.state,sound.mix.music>0,sound.mix.fx>0,sound.mix.cats>0,
   ...Object.keys(sound.buffers),sound.hostMute].join('/');
 if(playing&&!pref.quiet&&innerWidth>369&&innerHeight>654)sound.meter(n.querySelector('.vu').children);
 if(lastPanel===n&&key===mixKey)return;
 lastPanel=n;mixKey=key;
 const play=n.querySelector('[data-go="musicPlay"]');
 const name=tr(playing?'pauseScore':'playScore');
 play.setAttribute('aria-label',name);play.title=name;
 play.innerHTML=icon(playing?'pause':'play');n.classList.toggle('playing',playing);
 for(const btn of n.querySelectorAll('[data-go^="cue-"]')){
  const state=btn.dataset.go==='cue-'+sound.preview;
  btn.classList.toggle('chosen',state);btn.setAttribute('aria-pressed',state)
 }
 for(const btn of panel.querySelectorAll('[data-go^="try-"]')){
  const state=btn.dataset.go==='try-'+sample;
  btn.classList.toggle('chosen',state);btn.setAttribute('aria-pressed',state)
 }
 const mute=panel.querySelector('[data-go="sound"]');
 mute.innerHTML=icon(muted?'sound':'mute')+tr(muted?'sound':'mute');
 mute.setAttribute('aria-label',tr(muted?'sound':'mute'));
 const bad=Object.values(sound.buffers).some(a=>a===null);
 el('mixNote',tr(sound.hostMute?'muted':pref.mute?'mixMuted':bad?'sounderror':
  sample==='brawl'?'brawlLine':sample==='items'?'itemLine':!sound.audible?'mixStart':
  !sound.mix.music?'noScore':sound.preview&&!sound.buffers.music?'mixLoading':'mixTip'))
}
function mixAction(go){
 if(go==='mixReset'){
  sound.setMix(RooftopAudio.defaults);
  for(const input of panel.querySelectorAll('[data-bus]')){
   const k=input.dataset.bus;input.value=sound.mix[k];el('lvl-'+k,input.value)
  }
  sound.tick();save();paintMix();return
 }
 if(sound.hostMute)return;
 const before=sound.audible&&sound.preview&&sound.buffers.music&&sound.mix.music;
 if(pref.mute){pref.mute=false;sound.mute=false;sound.sync(true);hud.audio(sound);save()}
 if(go==='musicPlay'||go.startsWith('cue-')){
  const k=go==='musicPlay'?(before?'':sound.recentCue||'start'):go.slice(4);
  if(k){
   sound.recentCue=k;
   if(!sound.mix.music){
    sound.setMix({music:RooftopAudio.defaults.music});save();
    panel.querySelector('[data-bus="music"]').value=sound.mix.music;
    el('lvl-music',String(sound.mix.music))
   }
  }
  if(sound.preview===k)sound.score?.stop(.094);
  sound.preview=k;sound.silence()
 }
 if(go.startsWith('try-')){
  const k=go.slice(4);
  if(sound.sample?.name===k)sound.silence();else sound.demoSound(k)
 }
 paintMix()
}
panel.addEventListener('input',e=>{
 if(e.target.id==='gyroSpeed'){
  gyro.speed=e.target.valueAsNumber;paintGyro();return
 }
 const k=e.target.dataset.bus;
 if(page!=='mix'||!Object.hasOwn(sound.mix,k))return;
 activity();sound.setMix({[k]:Number(e.target.value)});el('lvl-'+k,e.target.value);paintMix()
});
panel.addEventListener('change',e=>{
 if(e.target.closest('.gyroSettings')){
  const axis=e.target.dataset.axis;
  if(['flat','flipX','flipY'].includes(axis))gyro.settings[axis]=e.target.checked;
  paintGyro();persistPreferences();return
 }
 const k=e.target.dataset.bus;
 if(page!=='mix'||!Object.hasOwn(sound.mix,k))return;
 if(!sound.sample&&sound.mix[k]){
  if(k==='cats')sound.speak('soft',.79,0,3,0);
  if(k==='fx')sound.fx('strike',.78)
 }
 save()
});
function gyroControls(){
 const label=tr('gyro')+' · '+tr(gyro.enabled?'on':'off');
 const axes=[['flat','gyroFlat'],['flipX','gyroFlipX'],['flipY','gyroFlipY']];
 return button('gyro','camera',label,gyro.enabled?'fill chosen':'fill')+
  '<div class="gyroSettings"><div class="gyroLine"><label for="gyroSpeed">'+tr('gyroSpeed')+'</label>'+
  '<input id="gyroSpeed" type="range" min="0.2" max="3" step="0.1"><output id="gyroValue" for="gyroSpeed"></output>'+
  button('gyroReset','',tr('gyroReset'))+'</div>'+
  '<details><summary>'+tr('gyroAxes')+'</summary><div class="gyroAxes">'+
  axes.map(([k,key])=>'<label><input type="checkbox" data-axis="'+k+'">'+tr(key)+'</label>').join('')+
  '</div></details></div>'
}
function paintGyro(){
 const slider=$('gyroSpeed');
 if(!slider)return;
 slider.value=gyro.speed;
 const value=gyro.speed.toFixed(1)+'×';
 el('gyroValue',value);slider.setAttribute('aria-valuetext',value);
 for(const box of panel.querySelectorAll('[data-axis]')){
  box.checked=gyro.settings[box.dataset.axis];
  box.disabled=box.dataset.axis==='flipY'&&gyro.settings.flat
 }
}
function renderPanel(html){
 panel.innerHTML=html;
 if((page!=='pause'&&page!=='live')||!gyroSupported||(inFeed&&!platform.connected)||!(hud.touch||navigator.maxTouchPoints))return;
 panel.querySelector('button.fill[data-go="close"]')?.insertAdjacentHTML('afterend',gyroControls());
 paintGyro()
}
function show(next,via=''){
 if(g.demo)return;
 if(friend?.drop&&!friend.game)leaveFriend();
 if(friend?.game&&next==='pause')next='live';
 if(studio.open&&next==='mix'&&via==='drill'){
  if(page!=='mix')studio.via=returnPage;
  $('studio').inert=true;$('studio').style.visibility='hidden'
 }else if(studio.open)studio.close();
 if(page==='voices')sound.silence();
 gyro.stop();page=next;returnPage=via;clearInput();save();
 const p=g.player,stats=tr('status',{hits:p.hits,chain:p.biggest}),stageName=tr('stages.'+g.stage);
 if(next==='coats'||next==='review'||next==='drill'){
  veil.hidden=true;$('hud').hidden=true;sound.silence();
  const ctx=$('overlay').getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,$('overlay').width,$('overlay').height);
  studio.begin(next,g.player,lastClinch);
  return
 }
 let s='';
 if(['rooms','invite','live','versus'].includes(page))s=renderRooms();
 else if(page==='pause'){
  s=header(tr('home'),false)+'<div class="group">'+face(p.skin)+'<div><b>'+stageName+' · '+clock(g.time)+'</b><small>'+stats+'</small></div><strong>'+tr('tally',{n:p.score})+'</strong></div>'+
  button('close','play',tr(g.started?'play':'start'),'main fill')+(liveCap?button('rooms','cat',tr('rooms'),'fill friend'):'')+
  (liveCap?button('toggleDrop','paw',tr('dropNext')+' · '+tr(pref.dropIn?'on':'off'),'fill'):'')+'<div class="grid">'+
  [['coats','cat','mycat'],['voices','mic','voices'],['help','help','help'],['modes','stage','modes'],['awards','award','awards'],['map','map','map']].map(a=>button(a[0],a[1],tr(a[2]))).join('')+
  button('mix','mix',tr('mix'))+button('retry','retry',tr('restart'))+'</div>'+
  '<div class="grid">'+button('drill','paw',tr('drill'),'friend')+button('review','play',tr('review'),'friend')+'</div>'+
  button('reduce','',tr('reduced')+' · '+tr(pref.quiet?'on':'off'),'fill')+'<p class="space">'+tr('info')+'</p>'
 }else if(page==='over'){
  let tag='';for(let i=0;i<6;i++)if(result?.newStamps&(1<<i)){tag=tr('earned',{name:tr('stamp.'+i)});break}
  s='<div class="hdr"><div><small>'+stageName+' · '+tr('summary')+'</small><h2>'+tr(g.win?'victory':'place',{n:g.rank})+'</h2></div>'+face(p.skin)+'</div>'+
  '<p>'+(tag||(result?.record?tr('record'):tr('stageBest',{n:pref.records[g.stage]})))+'</p>'+
  '<div class="kv">'+[[p.hits,'hits'],[p.pins,'pins'],[p.biggest,'biggest']].map(([n,t])=>'<div><strong>'+n+'</strong><small>'+tr(t)+'</small></div>').join('')+'</div>'+
  g.leaders.map((c,j)=>'<div class="standing '+(c!==p?'':'me')+'"><span>'+(j+1)+'</span>'+face(c.skin)+'<b>'+tr('coats.'+c.skin)+(c!==p?'':' · '+tr('me'))+'</b>'+icon('fish')+'<strong>'+c.score+'</strong></div>').join('')+
  button('retry','retry',tr('retry'),'main fill')+'<div class="grid">'+button('modes','stage',tr('modes'))+button('coats','cat',tr('mycat'))+'</div>'+button('review','play',tr('review'),'fill friend')
 }else{
  s=header(tr(page==='coats'?'mycat':page),!!via);
  if(page==='mix'){
   s+=mixPanel()
  }else if(page==='voices'){
   s+='<p>'+tr('listen')+'</p><div class="grid">'+voiceOrder.map(k=>'<button class="aud" data-go="voice-'+k+'">'+icon('sound')+tr('voice.'+k)+'<small>'+tr('nclips',{n:CatSongs[k].length})+'</small></button>').join('')+
    '</div><p id="playing" class="space">'+(sound.hostMute?tr('muted'):'')+'</p>'+button('stop','mute',tr('stop'),'fill')+'<h3>'+tr('credits')+'</h3><small>'+tr('sourceInfo')+'</small>'
  }else if(page==='modes'){
   s+='<p>'+tr('replace')+'</p>'+[0,1,2].map(i=>'<button class="row '+(g.stage===i?'chosen':'')+'" data-go="mode-'+i+'">'+icon(['paw','fish','ball'][i])+'<span><b>'+tr('stages.'+i)+'</b><small>'+tr('rules.'+i)+'</small><small>'+tr('stageBest',{n:pref.records[i]})+'</small></span>'+icon('next')+'</button>').join('')
  }else if(page==='map'){
   s+='<canvas class="bigmap" id="big" width="672" height="578"></canvas><p class="space">'+tr('mapHelp')+'</p>'+button('close','play',tr(g.started?'play':'start'),'main fill')
  }else if(page==='help'){
   s+='<p>'+tr('info')+'</p>'+[['camera',hud.touch?'touchHelp':'keyHelp'],['cat','paired'],['paw','moves'],['empty','pickupHelp'],...items.map(k=>[k,'itemHelp.'+k])].map(([k,n])=>'<div class="rule">'+icon(k)+'<p>'+tr(n)+'</p></div>').join('')+
    '<h3>'+tr('credits')+'</h3><small>'+tr('sourceInfo')+'</small>'
  }else if(page==='awards'){
   s+='<p>'+tr('collection',pref)+'</p><div class="grid">'+Array.from({length:6},(_,i)=>'<div class="stamp '+(pref.stamps&(1<<i)?'in':'')+'"><b>'+icon(pref.stamps&(1<<i)?'star':'lock')+tr('stamp.'+i)+'</b><small>'+tr('goal.'+i)+'</small></div>').join('')+'</div>'
  }
 }
 panel.classList.toggle('isMix',page==='mix');
 renderPanel(s);veil.hidden=false;$('hud').hidden=true;
 if(page==='map')radar(g,$('big'),true);
 panel.scrollTop=0;panel.focus({preventScroll:true});
 if(page!=='over'&&page!=='versus')sound.silence();
 if(page==='mix')paintMix()
}
async function menu(go){
 activity();
 if(page==='versus'&&go!=='leave')return;
 if(go==='leave'||page==='invite'&&go==='back'){leaveFriend();return}
 if(go==='solo'){leaveFriend('left');show('pause');return}
 if(go==='toggleDrop'){pref.dropIn=!pref.dropIn;save();show('pause');return}
 if(go==='host'){openFriend('create');return}
 if(go==='join'){
  const code=$('code').value.trim();
  if(!/^(?:[A-Za-z0-9]{1,16}|[a-z0-9-]{2,20}\.[\w-]{32})$/.test(code)){el('codeIssue',tr('invalidCode'));return}
  openFriend('join',code);return
 }
 if(go==='back'){
  if(page==='mix'&&returnPage==='drill'&&studio.open){
   page='drill';returnPage=studio.via||'';veil.hidden=true;$('studio').inert=false;$('studio').style.visibility='';
   sound.silence();studio.layout=null;prev=timeNow();return
  }
  if(returnPage)show(returnPage);else closePage();return
 }
 if(go==='close'){if(g.over)show('over');else closePage();return}
 if(go==='gyroReset'){
  Object.assign(gyro.settings,{speed:1,flat:false,flipX:false,flipY:false});
  paintGyro();persistPreferences();return
 }
 if(go==='gyro'){
  if(!running||document.hidden||mode!=='human'||g.demo||!gyroSupported)return;
  gyro.enabled=!gyro.enabled;closePage();
  if(gyro.enabled){announce(tr('gyroHint'),2.2);gyro.start()}
  return
 }
 if(go==='sound'){toggleAudio();return}
 if(page==='mix'){mixAction(go);return}
 if(go==='retry'){restart(g.stage);return}
 if(go==='reduce'){pref.quiet=!pref.quiet;fx.reduced=pref.quiet;show(page,returnPage);return}
 if(go==='stop'){sound.silence();lastVoice++;el('playing','');return}
 if(go.startsWith('mode-')){restart(+go.split('-')[1]);return}
 if(go.startsWith('voice-')){
  const key=go.slice(6),id=++lastVoice;
  if(sound.hostMute){el('playing',tr('muted'));return}
  if(pref.mute){pref.mute=false;sound.mute=false;hud.audio(sound);save()}
  sound.sync(true);
  const ok=await sound.decode;
  if(id!==lastVoice||page!=='voices')return;
  if(!ok){el('playing',tr('sounderror'));return}
  const i=sound.choose(key);
  sound.speak(key,1,0,3,i);
  el('playing',tr('current',{k:tr('voice.'+key),at:i+1,n:CatSongs[key].length}));return
 }
 show(go,page)
}
panel.addEventListener('click',e=>{const n=e.target.closest('[data-go]');if(n)menu(n.dataset.go)});
veil.addEventListener('click',e=>{if(e.target===veil&&!g.over)menu('back')});
for(const id of ['attack','jump','item','recenter','sound','pause','score','radar']){
 const n=$(id);
 n.addEventListener('pointerdown',e=>{
  if(!ready||g.demo||page||!running)return;
  activity();
  if(['attack','jump','item'].includes(id)){e.preventDefault();action(id)}
 });
 n.addEventListener('click',e=>{
  if(!ready||g.demo||page||!running)return;
  if(['attack','jump','item'].includes(id)&&e.detail!==0)return;
  activity();action(id)
 })
}
field.addEventListener('pointerdown',pointerDown);field.addEventListener('pointermove',pointerMove);
for(const k of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(k,pointerEnd);
field.addEventListener('wheel',e=>{
 if(!ready||page||g.demo||!running)return;
 e.preventDefault();activity();g.zoom=clamp(g.zoom*Math.exp(e.deltaY*.001),1.32,4.56)
},{passive:false});
addEventListener('contextmenu',e=>e.preventDefault());
const keyMap={KeyJ:'attack',KeyE:'item',Space:'jump',KeyR:'recenter',KeyP:'pause',KeyM:'sound',KeyC:'score',Tab:'radar'};
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||!ready)return;
 if(e.target.tagName==='INPUT'&&e.target.type!=='range'){
  if(e.code==='Enter'){e.preventDefault();menu('join')}
  else if(e.code==='Escape'){e.preventDefault();menu('back')}
  return
 }
 if(inFeed&&(['Escape','PageUp','PageDown'].includes(e.key)||g.demo&&['ArrowDown','ArrowUp'].includes(e.key))){
  e.preventDefault();send('key',{key:e.key});return
 }
 if(g.demo||!running)return;
 if(page&&e.code==='KeyM'&&!e.repeat){e.preventDefault();activity();toggleAudio();return}
 if(page){
  if(page==='drill'&&['KeyJ','Space'].includes(e.code)){
   e.preventDefault();if(!e.repeat){activity();studio.act(e.code==='KeyJ'?'swipe':'leap')}return
  }
  if(page==='drill'&&studio.prior&&!e.repeat&&['Escape','KeyP','Tab'].includes(e.code)){
   e.preventDefault();studio.act('back');return
  }
  if(!e.repeat&&['Escape','KeyP','Tab'].includes(e.code)&&page!=='over'){e.preventDefault();menu('back')}
  if(!e.repeat&&e.code==='Enter'&&page==='over'&&e.target===panel)menu('retry');return
 }
 if(!keyMap[e.code]&&!/^(Arrow|Shift|Key[WADS]$|Escape)/.test(e.code))return;
 e.preventDefault();activity();
 if(e.repeat)return;
 pressed.add(e.code);
 if(e.key==='Escape')show('pause');
 else if(keyMap[e.code])action(keyMap[e.code])
});
addEventListener('keyup',e=>{pressed.delete(e.code)});
function demo(dt){
 demoAt+=dt;
 if(demoAt>=13.22||g.over){fresh(true);return}
 const p=g.player;
 function tap(id){
  const v=hud.rect(id);
  hud.dot(v,.344);perform(id)
 }
 if(g.pair){
  g.drive(0,0,g.yaw);hud.stick();
  if(g.pair.t>g.pair.taps*.31+.19&&g.pair.taps<3)tap('attack');return
 }
 if(!g.started){
  if(demoAt>.036){
   const o=g.cats[1];const q=project(cam,o.x,o.y+.41,o.z);
   hud.dot(q,.366);perform('attack',o.id);demoStep=1
  }
  return
 }
 const q=g.cats.slice(1).filter(c=>!c.grip).sort((a,b)=>dist(p,a)-dist(p,b))[0]||g.cats[1];
 const d=dist(q,p),goal=Math.atan2(q.x-p.x,p.z-q.z),delta=turn(g.yaw,goal);
 g.yaw+=clamp(delta,-dt*1.79,dt*1.79);
 const go=d>1.98&&Math.abs(delta)<1.21;
 if(go){
  const r=hud.rect('stick');hud.stick(0,-.93,true);
  if(!hud.ghost||hud.ghost.ttl<.05)hud.dot({x:r.x,y:r.y-r.h*.29},.178);
  g.drive(Math.sin(g.yaw),-Math.cos(g.yaw),g.yaw)
 }else{g.drive(0,0,g.yaw);hud.stick()}
 if(demoStep===1&&g.elapsed>2.215&&p.hand){tap('item');demoStep=2}
 else if(!p.stagger&&!p.ready&&d<2.02&&Math.abs(delta)<1.09&&g.elapsed>2.69&&demoAt>demoTurns){
  if(p.hand&&g.elapsed>5)tap('item');else tap('attack');demoTurns=demoAt+.51
 }else if(p.wall>.06&&p.ground&&demoAt>demoTurns){tap('jump');demoTurns=demoAt+.39}
}
function startLoop(){
 if(friend)friend.suspended=!running||document.hidden;
 sound.on=running&&!document.hidden;sound.sync();
 if(ready&&running&&!frame&&!document.hidden){prev=timeNow();frame=requestAnimationFrame(loop)}
}
function stopLoop(){
 if(friend){friend.suspended=true;friend.mask=0}
 if(frame)cancelAnimationFrame(frame);frame=0;clearInput();sound.on=false;sound.sync()
 gyro.stop()
}
function loop(ms){
 frame=0;if(!running||document.hidden||!ready)return;
 const span=Math.max(0,(ms-prev)*.001),dt=Math.min(.11,span);prev=ms;
 if(gyro.enabled&&!page&&!g.demo&&!g.over)gyro.update();else gyro.stop();
 if(!page){
  visual+=dt;hud.update(dt);
  if(g.demo)demo(span);
  else if(!g.over){
   // Never replace an established local round with a delayed first snapshot.
   if(friend?.drop&&!friend.game&&g.elapsed>.6)leaveFriend();
   tryDropIn();updateDrive()
  }
  if(friend?.game){roomStatus();fx.update(dt)}
  else if(!hud.reenter&&g.started&&!g.over){
   carry+=dt;
   for(let n=0;carry>=STEP&&n<12;n++){
    g.step(STEP);fx.update(STEP*(g.stop?.36:1));carry-=STEP
   }
   if(!g.demo&&timeNow()-saveAt>2450)save()
  }else fx.update(dt);
  if(!g.demo&&sound.audible&&!g.started&&!hud.reenter){
   idleTime+=dt;if(idleTime>4.8){idleTime=-12;sound.speak('purr',.63)}
  }
  if(g.over&&!g.demo&&!friend&&visual-endAt>.47)show('over');
  if(!g.demo&&Math.ceil(g.time)!==lastSecond){
   lastSecond=Math.ceil(g.time);if(lastSecond===10)announce(tr('last'),1.34)
  }
  cam=camera.follow(g,v,fx,dt);
  // A phone may be drawing the feed as well as the game. Keep simulating
  // all ticks, but save GPU work during passive playback on small screens.
  if(!g.demo||!stage.low||ms-lastFeedFrame>=31){
   render();lastFeedFrame=ms
  }
 }else if(studio.open&&page!=='mix'){studio.draw(stage,v,dt)}
 else if(friend?.game&&!friend.done&&page==='live'){
  visual+=dt;roomStatus();fx.update(dt);cam=camera.follow(g,v,fx,dt);render();
  // Keep the settings DOM mounted while a player drags the speed slider.
  if(Math.ceil(g.time)!==lastSecond){lastSecond=Math.ceil(g.time);$('roomSummary').innerHTML=roomSummary()}
 }
 sound.update(g,page,studio,hud.reenter||!!friend?.startsIn,camera.orbit||0);
 if(page==='mix')paintMix();
 state();frame=requestAnimationFrame(loop)
}
addEventListener('message',e=>{
 const m=e.data;
 if(!inFeed||!m||m.__h!==1||e.source!==parent)return;
 if((m.type==='mode'||m.type==='init')&&m.mode==='ai'){gyro.enabled=false;gyro.stop()}
 switch(m.type){
  case 'motion.status':
   motionStatus(m);
   break;
  case 'motion':
   motionSample(m.sample);
   break;
  case 'init':
   safe=m.safe||{};seed=m.seed>>>0;resume=!!m.resume;sound.hostMute=!!m.muted;
   if(!initialized||ready&&mode!==m.mode){
    if(friend)leaveFriend();
    initialized=true;mode=m.mode||'ai';
    if(ready)fresh(mode==='ai',pref.stage,resume)
   }
   sound.sync();if(ready){resize();hud.audio(sound);send('ready',snapshot())}
   break;
  case 'run':
   running=!!m.on;if(m.visit!=null)visit=m.visit;
   if(running){startLoop();state(true)}else{save();stopLoop()}break;
  case 'mode':setMode(m.mode,!!m.resume);break;
  case 'safe':safe=m.safe||{};if(ready)resize();break;
  case 'mute':sound.hostMute=!!m.muted;sound.sync();if(ready){hud.audio(sound);if(page==='pause')show(page)}break;
  case 'unlock':sound.sync(true);break;
  case 'input':if(m.ev?.type==='tap'&&mode==='human'){if(ready)replayTap(m.ev);else waitingTap=m.ev}break;
  case 'restart':if(mode==='ai')setMode('ai');break
 }
});
addEventListener('resize',()=>{if(ready)resize()});
addEventListener('blur',()=>{clearInput();save()});
addEventListener('pagehide',()=>{if(friend)leaveFriend();save();stopLoop()});
addEventListener('pageshow',()=>{if(ready)startLoop()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){save();stopLoop()}else{startLoop();state(true)}
});
if(inFeed)setInterval(()=>state(),660);
i18n.onLocaleChange(locale);
async function boot(){
 try{
  const tex=Promise.all('city tabby floor brick wood paint roof cracks bump'.split(' ').map(picture));
  const [small,images]=await Promise.all([geometry('cat-light'),tex,i18n.ready]);
  stage=new Stage(canvas,Object.fromEntries(images),small);
  locale();fresh(mode==='ai',pref.stage,resume);resize();
  ready=true;safeEl.hidden=false;render();$('load').hidden=true;
  if(!inFeed){
   const query=new URLSearchParams(location.search);
   if(query.get('practice')==='1')show('drill');
   else if(query.get('mix')==='1')show('mix')
  }
  beat=timeNow();send('ready',snapshot());startLoop();
  if(waitingTap&&mode==='human'){replayTap(waitingTap);waitingTap=null}
  geometry('cat').then(data=>stage.upgrade(data)).catch(()=>{});
  if(!inFeed||mode==='human')sound.warm()
 }catch(e){
  console.error(e);$('load').innerHTML='<p>'+esc(tr('error'))+'</p><button>'+esc(tr('again'))+'</button>';
  $('load').querySelector('button').onclick=()=>location.reload()
 }
}
boot();
})();
