/* Shared deterministic room simulation. Only aim, direction, buttons and appearance are
   accepted from a player. No client position, score or outcome is trusted.
   tools/build-room.cjs bundles this code and its exact game rules for the host. */
(function(){
'use strict';
const {Match,STEP,items,clamp}=Paw;
const FIELDS='skin x y z face heading turn walk move vx vy vz score hits stolen casts jumps charge chain biggest combo air ground leap slam spin attack surge wind stagger ready iframe flare shield mint hand weaponCd refill bounce zone look grip grips pins bindCd traits kx kz coyote aim aid lock loft mask airHits zones used'.split(' ');
const flag=x=>typeof x==='number'?Math.round(x*1000)/1000:x;
const packetRow=c=>FIELDS.map(k=>flag(c[k]));
const rowToCat=(row,c)=>{for(let j=0;j<FIELDS.length;j++)c[FIELDS[j]]=row[j]};
const freshControl=i=>({move:{x:0,z:0,yaw:i?Math.PI:0,boost:false},queue:[],seq:-1,stamp:0,coat:i,mask:0,traits:0});
function duel(emit,seat=0){
 const g=new Match({stage:2,seed:1746117,emit});
 g.cats.length=2;g.duel=true;g.player=g.cats[seat];g.started=true;
 g.controls=[freshControl(0),freshControl(1)];
 for(const c of g.cats){
  c.bot=false;c.traits=0;c.score=3;c.ready=0;c.hand='ball';c.weaponCd=0;c.grips=0;c.move=0
 }
 g.cats[0].face=g.cats[0].heading=Math.PI+.43;
 g.yaw=seat?Math.PI-.43:-.43;g.pitch=.38;
 return g
}
function rumble(emit,seed){
 const g=new Match({stage:0,seed,emit});g.started=true;g.shared=true;
 return g
}
function available(w){
 // A paused seat still owns its cat while reconnecting.
 const cats=w.save.cats,other=cats[w.owners.find(id=>id!==null)];
 let best=null;
 for(const c of cats){
  if(!c.bot||w.owners.includes(c.id)||!c.ground||c.grip||c.stagger||c.wind||c.slam||c.attack||c.lock)continue;
  if(!other)return c;
  if(!best||Paw.dist(c,other)<Paw.dist(best,other))best=c
 }
 return best
}
function validate(m){
 if(!m||typeof m!=='object'||!Array.isArray(m.v)||(m.v.length<7||m.v.length>10)||!m.v.every(Number.isSafeInteger))return null;
 const [seq,x,z,yaw,boost,mask,coat,traits=0,target=-1,aim=4000]=m.v;
 if(seq<0||seq>3000000||Math.abs(x)>100||Math.abs(z)>100||Math.abs(yaw)>3142||boost<0||boost>1||mask<0||mask>7||coat<0||coat>5||traits<0||traits>134)return null;
 if(target< -1||target>5||(aim!==4000&&Math.abs(aim)>3142))return null;
 return {v:[seq,x,z,yaw,boost,mask,coat,traits,target,aim]}
}
function persist(g){
 return {seed:g.seed,cats:g.cats,balls:g.balls,pairs:g.pairs,ballId:g.ballId,
  elapsed:g.elapsed,tick:g.tick,stop:g.stop,over:g.over,time:g.time,
  p:g.pickups.map(q=>[q.type,q.cd,q.serial])}
}
function rebuild(w,emit){
 const saved=w.save,g=w.drop?rumble(emit,saved.seed):duel(emit);
 if(saved){
  for(const k of ['seed','cats','balls','pairs','ballId','elapsed','tick','stop','over','time'])g[k]=saved[k];
  for(let i=0;i<g.pickups.length;i++){
   const v=saved.p[i],q=g.pickups[i];q.type=v[0];q.cd=v[1];q.serial=v[2]
  }
 }
 g.player=g.cats[0];g.controls=[];
 for(let i=0;i<2;i++){
  const cat=g.cats[w.owners[i]];
  if(cat&&!cat.bot)g.controls[cat.id]=w.control[i]
 }
 return g
}
function record(w,k,d){
 if(k==='step'||k==='end'||k==='zone')return;
 if(w.drop&&k==='hit'){
  const victim=w.owners.indexOf(d.o.id);
  if(victim>=0)w.personal[victim]=Math.max(0,w.personal[victim]-d.stolen)
 }
 if(w.drop&&(k==='hit'||k==='gain')){
  const seat=w.owners.indexOf(d.c.id);
  if(seat>=0&&!d.c.bot)w.personal[seat]+=d.n
 }
 const row=[++w.serial,k,d.c?.id??-1,d.o?.id??-1,d.kind||'',+!!d.heavy,d.n||0,d.stolen||0,flag(d.dx||0),flag(d.dz||0),d.p?.id??-1,+!!d.thump,d.beat||0,+!!d.air];
 // A ball can disappear in the same step as a ricochet. Capture the contact
 // position rather than reconstructing the sound from the next snapshot.
 if(k==='bounce')row.push(flag(d.b.x),flag(d.b.y),flag(d.b.z));
 w.events.push(row);
 if(w.events.length>10)w.events.shift()
}
function advance(w,now){
 if(w.done||!Number.isFinite(now))return;
 w.now=Math.max(w.now,now);
 if(w.start==null||now<w.start||!w.drop&&(!w.joined[0]||!w.joined[1]))return;
 const g=rebuild(w,(k,d)=>record(w,k,d));
 const span=clamp(now-w.last,0,300);w.last=now;
 w.carry=Math.min(.3,w.carry+span*.001);
 for(let i=0;i<2;i++){
  const a=w.control[i],c=g.cats[w.owners[i]];if(!c||c.bot)continue;
  if(!w.drop&&!g.tick){c.skin=i&&a.coat===w.control[0].coat?(a.coat+1)%6:a.coat;c.traits=a.traits}
  if(now-a.stamp>378){a.move.x=0;a.move.z=0;a.mask=0}
  if(a.mask){
   for(const [bit,action] of [[1,'attack'],[2,'jump'],[4,'item']])if(a.mask&bit&&!a.queue.some(q=>q.action===action)){
    const tap=w.drop&&action==='attack';
    a.queue.push({action,id:w.drop?(tap?a.target:-1):1-i,a:tap?a.aim:null,ttl:.207})
   }
   a.mask=0
  }
 }
 // Bound catch-up work per sandbox invocation after a delayed update.
 const steps=w.drop?8:27;
 for(let i=0;i<steps&&w.carry>=STEP&&!g.over;i++){g.step();w.carry-=STEP}
 w.save=persist(g);w.done=g.over
}
function view(w,id){
 const u=w.save;
 const start=w.start==null?null:Math.max(0,Math.ceil(w.start-w.now));
 const delta=[];
 for(let i=0;i<u.p.length;i++){
  const a=u.p[i];if(a[1]>0||a[2]>0&&!Paw.map.pickups[i].value)delta.push([i,items.indexOf(a[0]),flag(a[1])])
 }
 return {room:1,you:id,tick:u.tick,left:flag(u.time),startsIn:start,done:w.done,c:u.cats.map(packetRow),
  p:delta,h:u.pairs.map(h=>({...h,t:flag(h.t),cx:flag(h.cx),cz:flag(h.cz)})),
  b:u.balls.map(b=>[b.id,b.owner,flag(b.x),flag(b.y),flag(b.z),flag(b.vx),flag(b.vz),flag(b.vy),flag(b.life),b.bounces,flag(b.age)]),
  events:w.events.map(row=>row.slice()),connected:w.drop||w.joined[0]&&w.joined[1],
  ...(w.drop?{drop:true,cat:w.owners[id]??-1,inherited:id!==0||!!w.replaced,personal:w.personal[id]||0,
   humans:w.owners.filter(i=>i!==null&&!u.cats[i].bot)}:{})}
}
const roomRef={
 seats:2,limit:()=>2,
 options(o){
  if(o!=null&&typeof o!=='object')return null;
  // The default public queue is also the one advertised by the room pool.
  return {drop:o?.op==='match'&&o.mode!=='duel',invite:o?.op==='join'}
 },
 create(o,now){
  const drop=!!o?.drop,g=drop?rumble(()=>{},now):duel(()=>{});
  if(drop)g.cats[0].bot=true;
  return {drop,start:drop?now:null,now,last:now,carry:0,serial:0,save:persist(g),
   control:[freshControl(0),freshControl(1)],owners:[null,null],personal:[0,0],
   joined:[false,false],done:false,events:[],pausedAt:null}
 },
 accepts(w,o){
  if(w.done||!o?.invite&&!!o?.drop!==w.drop)return false;
  return !w.drop||w.save.time>15&&!!available(w)
 },
 canJoin:(w,seats)=>!w.done&&seats.length<2&&(!w.drop||w.save.time>15&&!!available(w)),
 join(w,seats){
  const id=seats.includes(0)?1:0;
  if(w.drop){
   const c=available(w);if(!c||w.save.time<=15||w.done)return -1;
   w.owners[id]=c.id;w.joined[id]=true;c.bot=false;w.personal[id]=0;
   w.control[id].move.yaw=Math.PI-c.face;
   return id
  }
  w.joined[id]=true;w.owners[id]=id;
  if(w.joined[0]&&w.joined[1]){
   if(w.start==null)w.start=w.now+2550;
   if(w.pausedAt!==null){w.start+=Math.max(0,w.now-w.pausedAt);w.pausedAt=null}
   w.last=Math.max(w.now,w.start)
  }
  return id
 },
 leave(w,id){
  if(!w.joined[id])return;
  if(w.drop&&id===0)w.replaced=true;
  this.pause(w,id);
  w.joined[id]=false;w.control[id]=freshControl(id);w.owners[id]=null;
  if(!w.drop&&w.pausedAt==null&&w.start!=null)w.pausedAt=w.now
 },
 pause(w,id){
  if(!w.joined[id])return;
  const a=w.control[id];a.move.x=0;a.move.z=0;a.mask=0;a.queue.length=0;
  if(w.drop){
   const c=w.save.cats[w.owners[id]];c.bot=true;c.think=0;c.via=null;c.focus=-1
  }
 },
 validate,
 apply(w,id,m){
  if(w.done||!w.joined[id]||!validate(m))return;
  const [seq,x,z,yaw,boost,mask,coat,traits=0,target=-1,aim=4000]=m.v,a=w.control[id];
  if(seq<=a.seq)return;
  if(w.drop){
   const cat=w.save.cats[w.owners[id]];cat.bot=false;
   // Keep an inherited cat recognisable. Only the opener customises a fresh roof.
   if(a.seq<0&&id===0&&!w.replaced&&cat.id===0&&w.save.tick<90&&!w.joined[1]){
    const swap=w.save.cats.find(c=>c.skin===coat);
    if(swap)swap.skin=cat.skin;
    cat.skin=coat;cat.traits=traits
   }
   if(mask&1){a.target=target;a.aim=aim===4000?null:aim/1000}
  }
  a.seq=seq;a.stamp=w.now;a.coat=coat;a.traits=traits;
  if(w.start==null||w.now<w.start)return;
  const len=Math.max(100,Math.hypot(x,z));
  a.move={x:x/len,z:z/len,yaw:yaw/1000,boost:!!boost};a.mask|=mask
 },
 advance,view,
 outcomes(w){
  if(!w.done||w.drop)return null;
  const [p,q]=w.save.cats;
  return p.score===q.score?['draw','draw']:p.score>q.score?['win','loss']:['loss','win']
 }
};
Object.assign(Paw,{roomRef,duel,rumble,rowToCat,roomFieldCount:FIELDS.length});
})();
