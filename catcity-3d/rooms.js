/* Online rooms use the platform referee. Nearby and local preview channels
   relay frames directly, so one peer runs the same rules for both players. */
(function(){
'use strict';
const {roomRef:ref,duel,rumble,rowToCat,roomFieldCount,clamp,turn,mix,map,items,wrestlePose}=Paw;
const isSeat=i=>i===0||i===1;
const statuses=new Set(['closed','error','unavailable']);
const button={attack:1,jump:2,item:4};
const numbers=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const isCat=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const isPair=(h,n)=>h&&isCat(h.a,n)&&isCat(h.b,n)&&h.a!==h.b&&[0,1,2].includes(h.style)&&
 [h.t,h.x,h.z,h.dir,h.sign,h.distance,h.floor,h.burst,h.decision].every(Number.isFinite)&&numbers(h.pressure,2);
const isView=v=>v&&v.room===1&&Number.isFinite(v.left)&&v.left>=0&&v.left<=(v.drop?90:60.05)&&Number.isSafeInteger(v.tick)&&
 typeof v.connected==='boolean'&&typeof v.done==='boolean'&&(v.startsIn===null||Number.isFinite(v.startsIn))&&
 Array.isArray(v.c)&&v.c.length===(v.drop?6:2)&&
 (!v.drop||isCat(v.cat,6)&&Number.isSafeInteger(v.personal)&&v.personal>=0&&
  Array.isArray(v.humans)&&v.humans.length<=2&&v.humans.every(i=>isCat(i,6)))&&v.c.every(a=>Array.isArray(a)&&a.length===roomFieldCount&&
  Number.isInteger(a[0])&&a[0]>=0&&a[0]<6&&a.slice(0,6).every(Number.isFinite)&&
  a.every(x=>x==null||Number.isFinite(x)||typeof x==='boolean'||items.includes(x)))&&
 Array.isArray(v.p)&&v.p.length<=map.pickups.length&&v.p.every(a=>numbers(a,3))&&
 Array.isArray(v.h)&&v.h.length<=v.c.length/2&&v.h.every(h=>isPair(h,v.c.length))&&Array.isArray(v.b)&&v.b.every(a=>numbers(a,11)&&isCat(a[1],v.c.length))&&
 Array.isArray(v.events)&&v.events.length<=10&&v.events.every(a=>Array.isArray(a)&&[14,17].includes(a.length)&&
  a.every((x,i)=>i===1||i===4?typeof x==='string':Number.isFinite(x)));
class FriendRoom{
 constructor(platform,coat,hooks,traits=0){
  this.traits=traits;
  this.platform=platform;this.coat=coat;this.hooks=hooks;
  this.seq=0;this.eventId=0;this.mask=0;this.clock=null;this.channel=null;
  this.view=null;this.game=null;this.code='';this.local=false;this.seat=null;this.targets=null;this.at=0;
  this.paired=false;this.suspended=false;this.closed=false;this.done=false;this.startsIn=null;this.status='connecting'
 }
 open(action,code,nearby=false,drop=false){
  this.drop=drop;this.target=-1;this.aim=4000;
  this.action=action;this.nearby=nearby;this.host=action==='create';this.at=performance.now();
  const transport=nearby?this.platform.shell.nearby:this.platform.shell.realtime;
  this.channel=transport.open({
   action,...(code?{code}:{}),...(action==='match'&&!drop?{mode:'duel'}:{}),
   onStatus:s=>this.onStatus(s),onFrame:(f,m)=>this.onFrame(f,m)
  });
  if(this.closed)this.channel?.close();
  else this.timer=setInterval(()=>this.tick(),53)
 }
 pair(host){
  this.host=host;this.paired=true;this.at=performance.now();
  if(host){
   this.clock=ref.create({},this.at);ref.join(this.clock,[]);ref.join(this.clock,[0])
  }
 }
 close(){
  this.closed=true;clearInterval(this.timer);this.timer=0;
  const ch=this.channel;this.channel=null;if(ch)ch.close()
 }
 stop(reason='closed'){
  if(this.closed||this.done)return;
  this.close();this.hooks.exit(reason)
 }
 onStatus(s){
  if(this.closed||this.done)return;
  if(statuses.has(s.state)){this.stop(s.code==='left'?'left':s.state);return}
  this.status=s.state;
  if(this.action!=='match'&&s.code&&typeof s.code==='string')this.code=s.code;
  if(this.nearby){
   if(s.state==='ready'&&!this.paired)this.pair(this.host)
  }else if(s.local){
   // The offline preview relay has no authoritative public room.
   if(this.drop){this.stop('unavailable');return}
   this.local=true;
   if(s.players>2){this.stop('fullroom');return}
   if(s.state==='waiting'&&this.paired){this.stop('closed');return}
   if(s.state==='open'&&!this.paired){
    this.at=performance.now();
    // Both preview windows requested "match". Neither created the room.
    if(this.action==='match')this.ticket=Math.random();
    else this.pair(this.host)
   }
  }
  this.hooks.status(s.state)
 }
 onFrame(frame,meta){
  if(this.closed||this.done||!frame||meta?.local&&!this.local)return;
  if(this.nearby||this.local){
   if(this.local&&!meta?.local)return;
   if(this.local&&this.ticket!=null&&Number.isFinite(frame.ticket)){
    if(!this.paired){
     if(frame.ticket===this.ticket){this.ticket=Math.random();return}
     this.pair(this.ticket>frame.ticket)
    }
    if(!frame.ack)this.channel.send({ticket:this.ticket,ack:true});
    return
   }
   if(!this.paired)return;
   if(this.host){
    const valid=ref.validate(frame);
    if(valid&&this.clock){this.at=performance.now();ref.apply(this.clock,1,valid)}
   }else if(isView(frame)&&!frame.drop&&frame.you===1){
    this.at=performance.now();this.accept(frame,1)
   }
  }else{
   const id=meta?.seat??frame.you;
   if(isSeat(id)&&isView(frame)&&frame.you===id&&
      (this.action==='join'||!!frame.drop===this.drop)){
    this.paired=true;this.at=performance.now();this.accept(frame,id)
   }
  }
 }
 push(k,id=-1,angle=null){
  if(this.done||this.status==='reconnecting')return;
  if(this.game?this.startsIn!==0:!this.drop)return;
  if(k==='attack'){
   this.target=id;this.aim=angle==null?4000:Math.round(Math.atan2(Math.sin(angle),Math.cos(angle))*1000)
  }
  this.mask|=button[k]||0
 }
 command(){
  const m=this.game?.input||{x:0,z:0,yaw:0},a=Math.atan2(Math.sin(m.yaw),Math.cos(m.yaw));
  const v=[++this.seq,Math.round(m.x*100),Math.round(m.z*100),Math.round(a*1000),+!!m.boost,this.mask,this.coat,this.traits];
  if(this.drop)v.push(this.target,this.aim);
  this.mask=0;return {v}
 }
 tick(){
  if(!this.channel||this.closed||this.done||this.suspended)return;
  const now=performance.now();
  if(this.drop&&now-this.at>(this.game?15000:4000)){this.stop('lost');return}
  if(this.local||this.nearby){
   if((this.paired||this.ticket!=null)&&now-this.at>7200){this.stop('lost');return}
   if(!this.paired){
    if(this.ticket!=null)this.channel.send({ticket:this.ticket});
    return
   }
   if(this.host){
    const w=this.clock;ref.apply(w,0,this.command());ref.advance(w,now);
    const peer=ref.view(w,1);
    // Reserve room for the platform's envelope on the 4 KiB nearby link.
    if(this.nearby&&JSON.stringify(peer).length>3900){this.stop('error');return}
    this.channel.send(peer);
    this.accept(ref.view(w,0),0)
   }else this.channel.send(this.command())
  }else if(this.paired||!this.drop&&this.status==='ready')this.channel.send(this.command())
 }
 accept(v,id){
  if(this.view&&this.view.tick>v.tick||!v.connected&&!this.game)return;
  if(this.seat!==null&&(this.seat!==id||!!v.drop!==this.drop||v.drop&&this.game.player.id!==v.cat))return;
  this.seat=id;
  const entering=!this.game;
  if(entering){
   this.drop=!!v.drop;
   this.game=this.drop?rumble(this.hooks.emit):duel(this.hooks.emit,id);
   if(this.drop){
    this.game.player=this.game.cats[v.cat];this.game.inherited=v.inherited;
    // A late arrival has no sound/animation history for earlier events.
    this.eventId=v.events.at(-1)?.[0]||0
   }
  }
  const g=this.game,previous=g.rival;
  this.startsIn=v.startsIn;this.status=v.connected?'open':'reconnecting';
  const first=!this.view||v.tick<=1;
  this.view=v;
  if(this.drop)g.rival=v.humans.find(i=>i!==v.cat)??null;
  this.targets=v.c.map((row,i)=>{
   const c=g.cats[i],x=c.x,y=c.y,z=c.z,head=c.heading,walk=c.walk;
   rowToCat(row,c);
   if(this.drop)c.bot=i!==v.cat&&i!==g.rival;
   const dst={x:c.x,y:c.y,z:c.z,head:c.heading,walk:c.walk};
   if(!first&&!c.grip&&Math.hypot(x-c.x,z-c.z)<1.3){
    Object.assign(c,{x,y,z,heading:head,walk})
   }
   c.pose=null;return dst
  });
  g.time=v.left;g.elapsed=g.duration-v.left;g.tick=v.tick;g.personal=this.drop?v.personal:g.player.score;
  for(let i=0;i<g.pickups.length;i++){
   const p=g.pickups[i];p.cd=0;p.type=map.pickups[i].type
  }
  for(const [i,j,cd] of v.p){
   const p=g.pickups[i];if(!p)continue;
   p.cd=cd;if(items[j])p.type=items[j]
  }
  g.pairs=v.h.map(h=>{
   const side=h.a===g.player.id?0:1;
   const q={...h,local:h.a===g.player.id||h.b===g.player.id};
   q.taps=q.pressure[side];q.need=q.pressure[1-side]+side;
   wrestlePose(g,q);return q
  });
  g.balls=v.b.map(([bid,owner,x,y,z,vx,vz,vy,life,bounces,age])=>{
   const old=g.balls.find(b=>b.id===bid);g.ballId=Math.max(g.ballId,bid);
   return {id:bid,owner,x,y,z,vx,vz,vy,life,bounces,age,trail:old?[[old.x,old.y,old.z],...old.trail.slice(0,6)]:[]}
  });
  if(entering){
   if(this.drop)g.yaw=Math.PI-g.player.face;
   this.hooks.enter(g)
  }
  if(this.drop&&previous!==g.rival&&(!entering||g.rival!==null))this.hooks.rival?.(g.rival);
  for(const [serial,kind,from,to,k,heavy,n,stolen,dx,dz,pi,thump,beat,air,x,y,z] of v.events){
   if(serial<=this.eventId)continue;
   this.eventId=serial;
   const c=g.cats[from],o=g.cats[to],p=g.pickups[pi],h=g.pairs.find(q=>q.a===from||q.b===from);
   if(!c||kind==='gain'&&!p||['bind','scrap','strain'].includes(kind)&&!h)continue;
   if(['guard','hit','bind'].includes(kind)&&!o)continue;
   if(kind==='bounce'&&![x,y,z].every(Number.isFinite))continue;
   const b=kind==='bounce'?{x,y,z}:undefined;
   this.hooks.emit(kind,{c,o,kind:k,heavy:!!heavy,n,stolen,dx,dz,p,b,h,thump:!!thump,beat,air:!!air})
  }
  if(v.done&&!this.done){
   g.over=true;g.win=this.drop?g.rank===1:g.player.score>g.cats[1-id].score;
   this.done=true;clearInterval(this.timer);this.hooks.finish()
  }
 }
 continueSolo(){
  const g=this.game;
  if(!this.drop||!g)return;
  g.rival=null;
  for(const c of g.cats){c.bot=c!==g.player;c.think=0;c.focus=-1;c.via=null}
  for(const h of g.pairs){h.pending=0;h.last=h.t}
  g.drive(0,0,g.yaw);g.queued.length=0
 }
 interpolate(dt){
  const g=this.game;if(!g||!this.targets)return;
  for(let i=0;i<g.cats.length;i++){
   const c=g.cats[i],p=this.targets[i],ease=1-Math.exp(-dt*27);
   if(c.grip)continue;
   c.x=mix(c.x,p.x,ease);c.y=mix(c.y,p.y,ease);c.z=mix(c.z,p.z,ease);
   c.heading+=turn(c.heading,p.head)*ease;
   c.walk=mix(c.walk,p.walk,ease)
  }
  for(let i=0;i<g.pairs.length;i++){
   const h=g.pairs[i];h.t=Math.min(this.view.h[i].t+.057,h.t+dt);wrestlePose(g,h)
  }
 }
}
Paw.FriendRoom=FriendRoom;
})();
