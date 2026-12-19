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
