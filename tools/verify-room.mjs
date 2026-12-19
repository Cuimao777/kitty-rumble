import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {referee as r} from '../catcity-3d/dev/referee.mjs';
// Exercise the unmodified preview simulation beside the small server bundle.
// Only compare JSON the two clients can receive, including every audio event.
const source=['world','fight','wrestle','room-core'].map(k=>
 fs.readFileSync(new URL('../catcity-3d/'+k+'.js',import.meta.url),'utf8')).join('\n');
const preview=vm.runInNewContext('const window=globalThis;\n'+source+'\nPaw.roomRef',{}, {timeout:2000});
let packets=0;
const run=(winner,escape=false)=>{
 let w=r.create({},0);
 let local=preview.create({},0);
 preview.join(local,[]);preview.join(local,[0]);
 assert.equal(r.join(w,[]),0);assert.equal(r.join(w,[0]),1);assert(!r.canJoin(w,[0,1]));
 assert.equal(r.validate({v:[0,0,0,0,0,9,0]}),null);assert.equal(r.validate({x:9}),null);assert.equal(r.validate({v:[0,0,0,NaN,0,1,0]}),null);
 let max=0,maxS=0,pair=0,peakAwake=0;
 for(let i=0;i<1450&&!w.done;i++){
  let t=i*50;
  for(let seat=0;seat<2;seat++){
   const a=w.save.cats[seat],b=w.save.cats[1-seat];
   const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1,act=(!w.save.pairs.length&&w.now>=w.start&&(!seat||w.save.tick>200)&&i%4===0&&d<2.3)||(w.save.pairs.length&&i%4===0&&seat===winner);
   const jump=escape&&seat===1&&i%7===0&&w.save.pairs.length;
   const v=[i,Math.round(dx*80/d),Math.round(dz*80/d),Math.round(1000*Math.atan2(dx,-dz)),0,jump?2:act?1:i>115&&i%43===0?4:0,0];
   r.apply(w,seat,r.validate({v}));
   preview.apply(local,seat,preview.validate({v}))
  }
  r.advance(w,t);preview.advance(local,t);
  const a=r.view(w,0),b=r.view(w,1);max=Math.max(max,Buffer.byteLength(JSON.stringify(a)));maxS=Math.max(maxS,Buffer.byteLength(JSON.stringify(w)));
  assert.equal(a.you,0);assert.equal(b.you,1);assert.deepEqual(a.c,b.c);
  for(const frame of [a,b]){
   assert.equal(JSON.stringify(frame),JSON.stringify(preview.view(local,frame.you)),
    'Room mismatch at '+i+' for seat '+frame.you);
   packets++
  }
  assert.equal(a.left,b.left);if(a.h.length)pair++;
  if(w.save.tick>200&&!peakAwake){peakAwake=1;console.log('first',w.save.cats.map(c=>[c.pins,c.score]))}
  if(i%3===0){w=JSON.parse(JSON.stringify(w));local=JSON.parse(JSON.stringify(local))}
 }
 assert.deepEqual(r.outcomes(w),Array.from(preview.outcomes(local)));
 assert(w.done&&max<7850&&pair>4);console.log({winner,escape,max,maxS,pair,outcomes:r.outcomes(w),score:w.save.cats.map(c=>c.score),hits:w.save.cats.map(c=>c.hits)})
}
run(0);run(1);run(1,true);
console.log('Matching local and server views:',packets);

// The same public room must survive a guest, a dropped connection, a
// replacement for its opener and the final period with matchmaking closed.
{
 const open=r.options({op:'match'}),invite=r.options({op:'create'});
 let now=1700,peak=0;
 const w=r.create(open,now),local=preview.create(open,now);
 const both=(method,...args)=>{
  const a=r[method](w,...args),b=preview[method](local,...args);
  assert.equal(a,b);return a
 };
 const roof=()=>{const {tick,left,c,p,h,b}=r.view(w,0);return {tick,left,c,p,h,b}};
 function play(count){
  for(let i=0;i<count&&!w.done;i++){
   now+=50;
   for(const id of [0,1])if(w.joined[id]){
    const m=r.validate({v:[now,0,id?45:-45,0,0,i%9===0?1:i%29===0?4:0,id,0,-1,4000]});
    both('apply',id,m)
   }
   both('advance',now);
   const view=JSON.stringify(r.view(w,0));
   assert.equal(view,JSON.stringify(preview.view(local,0)),'Navigation or combat diverged at '+now);
   peak=Math.max(peak,Buffer.byteLength(view))
  }
 }
 assert(!r.accepts(r.create(invite,now),open));assert(!r.accepts(w,invite));
 assert.equal(r.validate({v:[2,0,0,0,0,1,0,0,6]}),null);
 assert.equal(both('join',[]),0);play(420);
 assert.equal(r.view(w,0).startsIn,0);assert.equal(w.save.cats.filter(c=>c.bot).length,5);
 assert(w.save.elapsed>18&&w.save.cats.some(c=>c.score>3));
 const prior=roof();assert(both('accepts',open));assert.equal(both('join',[0]),1);
 assert.deepEqual(roof(),prior);
 const guest=w.owners[1];assert(guest>0);assert.equal(r.view(w,1).personal,0);
 assert.equal(w.save.cats.filter(c=>c.bot).length,4);
 play(50);const seq=w.control[1].seq;
 both('pause',1);assert(w.save.cats[guest].bot);
 both('apply',1,{v:[seq,0,0,0,0,0,0]});assert(w.save.cats[guest].bot);
 play(50);assert(!w.save.cats[guest].bot);assert.equal(w.owners[1],guest);
 const before=roof();both('leave',0);assert.deepEqual(roof(),before);
 assert.equal(w.save.cats.filter(c=>c.bot).length,5);play(32);
 assert(w.save.tick>before.tick);assert.equal(both('join',[1]),0);
 assert.notEqual(w.owners[0],guest);assert(r.view(w,0).inherited);
 assert.equal(r.view(w,0).personal,0);assert.equal(r.view(w,1).cat,guest);
 play(32);both('leave',1);while(w.save.time>15)play(1);
 assert(!both('accepts',open));assert(!r.accepts(w,r.options({op:'join'})));
 play(500);assert(w.done&&w.save.time===0&&peak<8192);
 console.log('Full drop-in match, replacement, idle seat and cutoff OK', {peak})
}
// Only a grounded, unoccupied cat can be taken, including when a seat is
// reserved for a player who has lost the connection.
{
 const o=r.options({op:'match'}),w=r.create(o,1);r.join(w,[]);r.pause(w,0);
 const c=w.save.cats;
 c[1].grip=true;c[2].stagger=.3;c[3].ground=false;c[4].wind=.1;c[5].slam=.2;
 assert(!r.accepts(w,o));
 c[4].wind=0;assert(r.accepts(w,o));assert.equal(r.join(w,[0]),1);assert.equal(w.owners[1],4);
 const p=c[4];r.apply(w,1,{v:[1,100,0,0,0,2,0]});r.advance(w,51);
 assert.equal(p.jumps,1);assert.equal(c[0].jumps,0)
}

// Exercise the frontend against the same rules, including offline continuation.
let now=0;
const ctx={performance:{now:()=>now},setInterval:()=>1,clearInterval(){}};
ctx.window=ctx;
vm.runInNewContext(source+'\n'+fs.readFileSync(new URL('../catcity-3d/rooms.js',import.meta.url),'utf8'),ctx);
const {FriendRoom,roomRef}=ctx.Paw;
// Check the spatial lookup against a full map scan, including cell edges.
{
 const {map}=ctx.Paw;
 for(const p of map.pickups)for(const dx of [-.68,0,.68])for(const dz of [-.68,0,.68]){
  const sites=map.nearPickups(p.x+dx,p.z+dz);
  assert(sites.includes(p));
  assert(sites.every((q,i)=>!i||q.id>sites[i-1].id))
 }
 for(let x=-21;x<=21;x+=.5)for(let z=-18;z<=18;z+=.5){
  let top=map.decks[map.zone(x,z)].y;
  for(const ramp of map.ramps)if(map.contains(ramp,x,z,.173))top=Math.max(top,map.rampTop(ramp,x,z));
  assert.equal(map.height(x,z,.173),top)
 }
}
function client(){
 let opts;
 const log=[],sent=[];
 const realtime={open(o){
  opts=o;log.push(o.action);
  return {send(v){sent.push(v);return true},close(){log.push('close')}}
 }};
 const room=new FriendRoom({shell:{realtime}},0,{
  status(){},emit(){},exit(reason){log.push(reason)},enter(){log.push('enter')},finish(){log.push('finish')}
 });
 return {room,log,status:s=>opts.onStatus(s),frame:(v,meta)=>opts.onFrame(v,meta),
  flush(peer){for(const v of sent.splice(0))peer.frame(JSON.parse(JSON.stringify(v)),{local:true})}}
}
{
 const a=client(),b=client();
 a.room.open('create');b.room.open('join','FRIEND');
 for(const c of [a,b])c.status({state:'open',local:true,players:2});
 for(let i=0;i<80;i++){now+=53;a.room.tick();b.room.tick();a.flush(b);b.flush(a)}
 assert.equal(a.room.game.cats.length,2);assert.equal(b.room.game.cats.length,2);
 assert.equal(a.room.game.tick,b.room.game.tick);assert(a.room.game.tick>0);
 a.room.close();b.room.close()
}
// The client renders an arbitrary cat and continues the same round offline.
{
 const a=client(),opts=roomRef.options({op:'match'}),w=roomRef.create(opts,now);
 a.room.open('match');a.status({state:'ready'});
 roomRef.join(w,[]);w.save.cats[1].stagger=.25;
 roomRef.join(w,[0]);const cat=w.owners[1];assert(cat>1);
 const frame=()=>a.frame(roomRef.view(w,1),{seat:1});
 frame();assert.equal(a.room.game.player.id,cat);assert.equal(a.room.game.rival,0);
 const g=a.room.game;
 a.room.push('attack',0,.1);const input=a.room.command();
 assert.equal(input.v[8],0);assert.equal(input.v[9],100);
 roomRef.apply(w,1,input);roomRef.advance(w,now+=100);frame();
 assert.equal(g.cats.length,6);
 roomRef.leave(w,0);frame();assert.equal(g.rival,null);assert.equal(a.room.game,g);
 const tick=g.tick,score=g.player.score;
 a.status({state:'closed',code:'left'});assert.equal(a.log.at(-1),'left');
 a.room.continueSolo();assert.equal(g.player.id,cat);assert.equal(g.player.score,score);
 assert.equal(g.cats.filter(c=>c.bot).length,5);
 const copy=ctx.Paw.Match.resume(JSON.parse(JSON.stringify(g.pack())),()=>{});
 assert.equal(copy.player.id,cat);assert(copy.inherited);assert.equal(copy.tick,tick);
 copy.drive(1,0,0);copy.press('jump');
 for(let i=0;i<90;i++)copy.step();
 assert(copy.tick>tick&&copy.cats.every(c=>Number.isFinite(c.x+c.z+c.score)));
 assert(copy.player.jumps>0);assert.equal(copy.cats[0].jumps,0)
}
{
 const a=client();a.room.open('match');
 a.status({state:'waiting',local:true});
 assert(a.room.closed&&!a.room.game&&!a.room.clock);
 const b=client();b.room.open('match');
 now+=4100;b.room.tick();assert(b.room.closed&&!b.room.game)
}
console.log('Drop-in client, late cat, solo continuation and unavailable host OK');
