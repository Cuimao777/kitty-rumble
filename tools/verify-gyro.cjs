/* Test motion samples with a local clock and no hardware permissions. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../catcity-3d');
const manifest=require(path.join(root,'game.json'));
assert(manifest.inputs.includes('gyro'));
let now=0;
const ctx={performance:{now:()=>now}};
ctx.window=ctx;
for(const f of ['world','gyro']){
 vm.runInNewContext(fs.readFileSync(path.join(root,f+'.js'),'utf8'),ctx,{filename:f+'.js'})
}
const {GyroCamera}=ctx.Paw;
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
gyro.update();now+=5200;gyro.update();assert(gyro.active);
gyro.grant();now+=2499;gyro.update();assert(gyro.active);
now+=2;gyro.update();assert(!gyro.enabled);
assert.deepEqual(events,['motion.start','motion.recenter','motion.stop','motion.start','motion.stop','fallback']);

gyro.enabled=true;gyro.start();camera.pair={};
sample(1000,1,1);sample(1020,1,1);assert.deepEqual(camera,{...start,pair:{}});
gyro.stop();assert.equal(events.at(-1),'motion.stop');
// A host may send samples without a separate grant. A stopped session
// must ignore both late samples and a late permission response.
gyro.start();sample(1200,0,0);now+=2501;gyro.update();assert(!gyro.enabled);
gyro.grant();sample(1230,1,1);assert(!gyro.active);
gyro.enabled=true;gyro.start();now+=60001;gyro.update();assert(!gyro.enabled);

function turn(speed,extra={},x=.5,y=.5){
 const g={yaw:0,pitch:.4};
 const q=new GyroCamera(()=>{},assert.fail,{speed,...extra});
 q.enabled=true;q.start();
 for(const t of [0,100])q.sample({t,rotX:x,rotY:y},g);
 return [g.yaw,g.pitch-.4]
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-10,a+' != '+b);
const normal=turn(1);
for(const [input,gain] of [[.2,.2],[0,.2],[1.56,1.6],[3,3],[4,3],[NaN,1],['2',1],[undefined,1]]){
 turn(input).forEach((n,i)=>close(n,normal[i]*gain))
}
turn(1,{flipX:true,flipY:true}).forEach((n,i)=>close(n,-normal[i]));
close(turn(1,{flat:true})[1],0);
turn(3,{},.024,-.024).forEach(n=>close(n,0));
close(turn(3,{},0,90)[0],-.56);

async function browser(){
 const listeners=new Map(),stream=[],statuses=[];
 let permit;
 Object.assign(ctx,{isSecureContext:true,screen:{orientation:{angle:0}},
  addEventListener:(k,fn)=>listeners.set(k,fn),
  removeEventListener:(k,fn)=>{if(listeners.get(k)===fn)listeners.delete(k)},
  DeviceMotionEvent:{requestPermission:()=>new Promise(resolve=>{permit=resolve})}});
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'browser-motion.js'),'utf8'),ctx);
 const source=ctx.Paw.browserMotion(m=>statuses.push(m),s=>stream.push(s));
 const start=()=>source('motion',{action:'start'}),stop=()=>source('motion',{action:'stop'});
 const stale=start();await stop();permit('granted');await stale;
 assert.equal(listeners.size,0);assert.equal(statuses.length,0);
 const denied=start();permit('denied');await denied;
 assert.equal(statuses.at(-1).ok,false);assert.equal(listeners.size,0);
 const grant=start();permit('granted');await grant;
 assert.equal(statuses.at(-1).ok,true);
 const emit=r=>listeners.get('devicemotion')({rotationRate:r});
 emit(null);emit({alpha:null,beta:null,gamma:null});assert.equal(stream.length,0);
 const rad=Math.PI/180;
 for(const [angle,x,y] of [[0,0,30],[90,-30,0],[180,0,-30],[-90,30,0],[270,30,0]]){
  ctx.screen.orientation.angle=angle;emit({alpha:0,beta:30,gamma:90});
  if(angle!==0){close(stream.at(-1).rotX,0);close(stream.at(-1).rotY,0)}
  now+=200;emit({alpha:0,beta:30,gamma:90});
  close(stream.at(-1).rotX,x*rad);close(stream.at(-1).rotY,y*rad);
 }
 ctx.screen.orientation.angle=0;emit({alpha:30});now+=200;emit({alpha:30});
 close(stream.at(-1).rotX,30*rad);close(stream.at(-1).rotY,0);
 await stop();assert.equal(listeners.size,0);
 ctx.isSecureContext=false;assert.equal(ctx.Paw.browserMotion(()=>{},()=>{}),null);
 console.log('Gyro permissions, timeout, axes, gain, noise, recenter, clinch and stop OK')
}
browser().catch(err=>{console.error(err);process.exitCode=1});
