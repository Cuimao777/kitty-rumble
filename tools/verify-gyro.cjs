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
gyro.update();now+=2600;gyro.update();assert(!gyro.enabled);
assert.deepEqual(events,['motion.start','motion.recenter','motion.stop','motion.start','motion.stop','fallback']);

gyro.enabled=true;gyro.start();camera.pair={};
sample(1000,1,1);sample(1020,1,1);assert.deepEqual(camera,{...start,pair:{}});
gyro.stop();assert.equal(events.at(-1),'motion.stop');
console.log('Gyro dead zone, timing, recenter, clinch, timeout and stop OK');
