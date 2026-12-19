/* Shared deterministic room simulation. Only direction, buttons and coat are
   accepted from a player. No client position, score or outcome is trusted.
   tools/build-room.cjs bundles this code and its exact game rules for the host. */
(function(){
'use strict';
const {Match,STEP,wrestlePose,items,clamp}=Paw;
const FIELDS='skin x y z face heading turn walk move vx vy vz score hits stolen casts jumps charge chain biggest combo air ground leap slam spin attack surge wind stagger ready iframe flare shield mint hand weaponCd refill bounce zone look grip grips pins bindCd traits'.split(' ');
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
function validate(m){
 if(!m||typeof m!=='object'||!Array.isArray(m.v)||(m.v.length!==7&&m.v.length!==8)||!m.v.every(Number.isSafeInteger))return null;
 const [seq,x,z,yaw,boost,mask,coat,traits=0]=m.v;
 if(seq<0||seq>3000000||Math.abs(x)>100||Math.abs(z)>100||Math.abs(yaw)>3142||boost<0||boost>1||mask<0||mask>7||coat<0||coat>5||traits<0||traits>134)return null;
 return {v:[seq,x,z,yaw,boost,mask,coat,traits]}
}
function persist(g){
 return {seed:g.seed,cats:g.cats,balls:g.balls,pairs:g.pairs,ballId:g.ballId,
  elapsed:g.elapsed,tick:g.tick,stop:g.stop,over:g.over,time:g.time,
  p:g.pickups.map(q=>[q.type,q.cd,q.serial])}
}
function rebuild(saved,controls,emit){
 const g=duel(emit);
 if(saved){
  for(const k of ['seed','cats','balls','pairs','ballId','elapsed','tick','stop','over','time'])g[k]=saved[k];
  for(let i=0;i<g.pickups.length;i++){
   const v=saved.p[i],q=g.pickups[i];q.type=v[0];q.cd=v[1];q.serial=v[2]
  }
 }
 g.player=g.cats[0];g.controls=controls;return g
}
function record(w,k,d){
 if(k==='step'||k==='end'||k==='zone')return;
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
 if(w.start==null||now<w.start||!w.joined[0]||!w.joined[1])return;
 const g=rebuild(w.save,w.control,(k,d)=>record(w,k,d));
 let span=clamp(now-w.last,0,300);w.last=now;
 w.carry+=span*.001;
 for(let i=0;i<2;i++){
  const a=w.control[i],c=g.cats[i];
  if(!g.tick){c.skin=i&&a.coat===w.control[0].coat?(a.coat+1)%6:a.coat;c.traits=a.traits}
  if(now-a.stamp>378){a.move.x=0;a.move.z=0;a.mask=0}
  if(a.mask){
   for(const [bit,action] of [[1,'attack'],[2,'jump'],[4,'item']])if(a.mask&bit&&!a.queue.some(q=>q.action===action)){
    a.queue.push({action,id:1-i,a:null,ttl:.207})
   }
   a.mask=0
  }
 }
 while(w.carry>=STEP&&!g.over){g.step();w.carry-=STEP}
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
  b:u.balls.map(b=>[b.id,b.owner,flag(b.x),flag(b.y),flag(b.z),flag(b.vx),flag(b.vz)]),
  events:w.events.map(row=>row.slice()),connected:w.joined[0]&&w.joined[1]}
}
const roomRef={
 seats:2,limit:()=>2,options:o=>o==null||typeof o==='object'?{}:null,
 create(_,now){
  return {start:null,now,last:now,carry:0,serial:0,save:persist(duel(()=>{})),control:[freshControl(0),freshControl(1)],joined:[false,false],done:false,events:[],pausedAt:null}
 },
 accepts:w=>!w.done,canJoin:(w,seats)=>!w.done&&seats.length<2,
 join(w,seats){
  const id=seats.includes(0)?1:0;
  w.joined[id]=true;
  if(w.joined[0]&&w.joined[1]){
   if(w.start==null)w.start=w.now+2550;
   if(w.pausedAt!==null){w.start+=Math.max(0,w.now-w.pausedAt);w.pausedAt=null}
   w.last=Math.max(w.now,w.start)
  }
  return id
 },
 leave(w,id){w.joined[id]=false;w.control[id]=freshControl(id);if(w.pausedAt==null&&w.start!=null)w.pausedAt=w.now},
 pause(w,id){if(w.control[id]){w.control[id].move.x=0;w.control[id].move.z=0;w.control[id].mask=0}},
 validate,
 apply(w,id,m){
  if(w.done||!w.joined[id]||!validate(m))return;
  const [seq,x,z,yaw,boost,mask,coat,traits=0]=m.v,a=w.control[id];
  if(seq<=a.seq)return;
  a.seq=seq;a.stamp=w.now;a.coat=coat;a.traits=traits;
  if(w.start==null||w.now<w.start)return;
  const len=Math.max(100,Math.hypot(x,z));
  a.move={x:x/len,z:z/len,yaw:yaw/1000,boost:!!boost};a.mask|=mask
 },
 advance,view,
 outcomes(w){
  if(!w.done)return null;
  const [p,q]=w.save.cats;
  return p.score===q.score?['draw','draw']:p.score>q.score?['win','loss']:['loss','win']
 }
};
Object.assign(Paw,{roomRef,duel,rowToCat,roomFieldCount:FIELDS.length});
})();
