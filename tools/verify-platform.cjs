/* Local clock and paired channels. No network, browser permissions or hardware. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../catcity-3d');
const manifest=require(path.join(root,'game.json'));
assert(manifest.inputs.includes('gyro')&&manifest.nearby&&manifest.multiplayer.matchmaking);
let now=0;
const ctx={performance:{now:()=>now},setInterval:()=>1,clearInterval(){}};
ctx.window=ctx;
for(const f of ['world','fight','wrestle','room-core','rooms','gyro']){
 vm.runInNewContext(fs.readFileSync(path.join(root,f+'.js'),'utf8'),ctx,{filename:f+'.js'})
}
const {GyroCamera,FriendRoom,roomRef}=ctx.Paw;
const events=[],gyro=new GyroCamera((type,o)=>events.push(type+'.'+o.action),()=>events.push('fallback'));
const camera={yaw:0,pitch:.4};
const sample=(t,rotX,rotY)=>gyro.sample({t,rotX,rotY},camera);
gyro.update();assert.equal(events.length,0);
gyro.enabled=true;gyro.update();gyro.update();
sample(100,1,1);sample(120,.015,-.01);sample(120,1,1);sample(140,NaN,1);
assert.deepEqual(camera,{yaw:0,pitch:.4});
sample(160,1,-1);assert(camera.yaw>0&&camera.pitch<.4);
const start={...camera};
sample(800,-1,1);gyro.recenter();sample(820,-1,1);
assert.deepEqual(camera,start);
gyro.stop();sample(840,1,1);assert.deepEqual(camera,start);
gyro.update();now+=2600;gyro.update();assert(!gyro.enabled);
assert.deepEqual(events,['motion.start','motion.recenter','motion.stop','motion.start','motion.stop','fallback']);

function client(){
 const log=[],received=[];
 let opts;
 const transport=kind=>({open(o){
  opts=o;log.push([kind,o.action,o.code]);
  return {send(v){received.push(JSON.parse(JSON.stringify(v)));return true},close(){log.push('close')}}
 }});
 const room=new FriendRoom({shell:{realtime:transport('online'),nearby:transport('nearby')}},0,{
  status(){},emit(){},exit(reason){log.push(reason)},enter(){log.push('enter')},finish(){log.push('finish')}
 });
 return {room,log,status:s=>opts.onStatus(s),frame:(v,meta)=>opts.onFrame(v,meta),
  flush(peer,local){
   for(const f of received.splice(0)){
    assert(Buffer.byteLength(JSON.stringify({frame:f}))<4096);
    peer.frame(f,local?{local:true}:{seat:room.seat})
   }
  }}
}
// A match on the server must never start a second referee in the game.
{
 const a=client(),w=roomRef.create({},now);
 a.room.open('match');a.status({state:'ready',code:'private'});
 assert.equal(a.room.code,'');assert.equal(a.room.clock,null);
 roomRef.join(w,[]);a.frame(roomRef.view(w,0),{seat:0});assert.equal(a.room.game,null);
 roomRef.join(w,[0]);a.frame(roomRef.view(w,1),{seat:0});assert.equal(a.room.game,null);
 a.frame(roomRef.view(w,0),{seat:0});assert.equal(a.room.seat,0);
 a.status({state:'closed'});assert(a.room.closed);
 assert.deepEqual(a.log,[['online','match',undefined],'enter','close','closed'])
}
for(const nearby of [true,false]){
 const a=client(),b=client(),code=nearby?'123456789':'MATCH',local=!nearby;
 a.room.open(nearby?'create':'match',undefined,nearby);
 b.room.open(nearby?'join':'match',nearby?code:undefined,nearby);
 for(const c of [a,b]){
  c.status({state:'waiting',local,code});c.room.tick();assert.equal(c.room.game,null);
  c.status({state:nearby?'ready':'open',local,players:2})
 }
 if(nearby){
  assert.deepEqual(b.log,[['nearby','join',code]]);
  a.room.suspended=true;a.room.tick();assert.equal(a.room.game,null);a.room.suspended=false;
  b.frame({...roomRef.view(a.room.clock,1),p:[null]},{seat:0});assert.equal(b.room.game,null);
  a.frame({v:[9,999,0,0,0,0,0]},{seat:1});assert.equal(a.room.clock.control[1].seq,-1)
 }
 for(let i=0;i<1300&&!b.room.done;i++){
  now+=53;
  if(i%4===0)a.room.push('attack');
  if(i%7===0)b.room.push('item');
  a.room.tick();b.room.tick();a.flush(b,local);b.flush(a,local);
  if(i>2){
   assert.notEqual(a.room.host,b.room.host);
   assert.notEqual(a.room.seat,b.room.seat);
   assert.equal(a.room.game.tick,b.room.game.tick);
   assert.equal(a.room.game.time,b.room.game.time)
  }
 }
 assert(a.room.done&&b.room.done);
 assert(a.room.game.cats.some(c=>c.grips>0));
 assert.equal(JSON.stringify(a.room.view.c),JSON.stringify(b.room.view.c));
 for(const c of [a,b]){assert.equal(c.log.at(-1),'finish');c.room.close()}
}
console.log('Gyro, server authority, nearby and preview duels OK');

// The client renders an arbitrary cat and continues the same round offline.
{
 const a=client(),opts=roomRef.options({op:'match'}),w=roomRef.create(opts,now);
 a.room.open('match',undefined,false,true);a.status({state:'ready'});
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
 const a=client();a.room.open('match',undefined,false,true);
 a.status({state:'waiting',local:true});
 assert(a.room.closed&&!a.room.game&&!a.room.clock);
 const b=client();b.room.open('match',undefined,false,true);
 now+=4100;b.room.tick();assert(b.room.closed&&!b.room.game)
}
console.log('Drop-in client, late cat, solo continuation and unavailable host OK');
