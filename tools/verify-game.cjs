/* Local smoke and regression checks. No browser, SDK or network calls. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),game=path.join(root,'catcity-3d');
global.window=global;
for(const mod of ['world','mesh','fight','wrestle','cats','room-core','rooms','voices','soundbank'])require(path.join(game,mod+'.js'));
const {Match,STEP,dist}=Paw;
const poses=new Set();
for(let v=0;v<135;v++)poses.add(Paw.traits({traits:v}).join('.'));
assert.equal(poses.size,135);
// Practice uses the duel simulation but deliberately removes every pickup.
// A nearby site in the shared map must not become a pickup in that scene.
{
 const drill=Paw.duel(()=>{});
 drill.stage=0;drill.pickups=[];
 const {x,y,z}=Paw.map.pickups[0];
 Object.assign(drill.player,{x,y,z,hand:null});
 const score=drill.player.score;
 assert.doesNotThrow(()=>drill.acquire(drill.player));
 assert.equal(drill.player.score,score);
 assert.equal(drill.player.hand,null);
}
let contact=0;
function battle({escape=false,attack=true,playerInputs=0,enemyInputs=0}={}){
 const actions=[],m=Paw.duel((k,d)=>actions.push(k)),a=m.player,b=m.cats[1];
 let h;
 const q=(seat,action)=>m.controls[seat].queue.push({action,id:1-seat,ttl:.19,a:null});
 q(+!attack,'attack');
 for(let i=0;i<223;i++){
  if(m.pair){
   h=m.pair;
   if(i%18===0){
    if(playerInputs-->0)q(0,'attack');
    if(enemyInputs-->0)q(1,'attack')
   }
   if(i===38&&escape)q(0,'jump')
  }
  m.step()
 }
 assert(h);assert(!m.pair);assert(!a.grip&&!b.grip);
 assert.equal(actions.filter(e=>e==='bind').length,1);
 if(escape){assert(actions.includes('escape'));assert.equal(a.score+b.score,6);return -1}
 assert.equal(actions.filter(e=>e==='scrap').length,10);
 assert.equal(a.pins+b.pins,1);assert.notEqual(a.score,b.score);assert.equal(h.decision,Number(b.score>a.score));
 return h.decision
}
assert.equal(battle({playerInputs:2,enemyInputs:2}),0);
assert.equal(battle({attack:false,playerInputs:2,enemyInputs:2}),1);
assert.equal(battle({attack:false,playerInputs:4,enemyInputs:3}),0);
assert.equal(battle({playerInputs:1,enemyInputs:3}),1);
assert.equal(battle({escape:true}),-1);
// A held shield crinkles once on consumption in both single and two-cat play.
for(const seat of [-1,0,1]){
 const boxes=[],emit=(k,d)=>{if(k==='item'&&d.kind==='box')boxes.push(d.c.id)};
 const g=seat<0?new Match({seed:171,emit}):Paw.duel(emit),owner=Math.max(0,seat);
 g.cats[owner].hand='box';
 if(seat<0)g.press('attack',1);
 else g.controls[1-seat].queue.push({action:'attack',id:seat,ttl:.2,a:null});
 for(let i=0;i<25&&!g.pair;i++)g.step();
 assert(g.pair);
 for(let j=0;j<2;j++){
  if(seat<0)g.press('item');
  else g.controls[seat].queue.push({action:'item',ttl:.18,id:1-seat,a:null});
  g.step()
 }
 assert.deepEqual(boxes,[owner])
}
// Both listeners hear the same ricochet even if the ball vanished on impact
// and a later network snapshot includes the event a second time.
{
 const ref=Paw.roomRef,w=ref.create({},0);
 ref.join(w,[]);ref.join(w,[0]);
 ref.advance(w,w.start);
 w.save.balls.push({id:5,owner:0,x:Paw.map.W-.25,y:.93,z:0,vx:13.8,vy:0,vz:0,life:.8,bounces:0,age:0,trail:[]});
 ref.advance(w,w.start+55);
 assert.equal(w.save.balls.length,0);
 const events=[[],[]];
 for(const seat of [0,1]){
  const room=new Paw.FriendRoom(null,seat,{enter(){},emit(k,d){if(k==='bounce')events[seat].push(d.b)}});
  const frame=JSON.parse(JSON.stringify(ref.view(w,seat)));
  room.accept(frame,seat);room.accept(frame,seat);
  assert.equal(events[seat].length,1);
  assert(Math.abs(events[seat][0].x-(Paw.map.W-.25))<.001)
 }
 assert.deepEqual(...events)
}
// Reproduce uneven render cadence and fast tapping. A single press in
// recovery should be used, without bypassing the fixed rate or the deadline.
function paced(duel, ticks){
 const events=[],emit=(k,d)=>{if(k==='strain')events.push(d.h.t)};
 const g=duel?Paw.duel(emit):new Match({emit}),[a,b]=g.cats;
 if(duel)g.controls[0].queue.push({action:'attack',id:1,a:null,ttl:.2});
 else g.press('attack',1);
 for(let t=0;t<18&&!g.pair;t++)g.step();
 const h=g.pair;assert(h);
 for(let k=0;k<130;k++){
  if(ticks.includes(k)){
   if(duel)g.controls[0].queue.push({action:'attack',id:1,a:null,ttl:.2});
   else g.press('attack',1);
  }
  g.step()
 }
 assert(events.every((t,i)=>t<1.229&&(!i||t-events[i-1]>=(duel?.135:.119)-1e-7)));
 return events.length
}
for(let duel of [false,true]){
 assert.equal(paced(duel,[22,31,50,60]),4);
 assert.equal(paced(duel,[18,19,20,21,22]),2);
 assert.equal(paced(duel,[119,121,126]),0)
}
const m=new Match({seed:171});
m.press('attack',1);
for(let t=0;t<54;t++)m.step();
assert(m.pair);const restored=Match.resume(JSON.parse(JSON.stringify(m.pack())),()=>{});assert(restored?.pair);
for(const x of [m,restored]){
 for(let t=0;t<203;t++){if(t%18===0&&t<70)x.press('attack');x.step()}
 assert(!x.pair);assert.equal(x.player.pins,1)
}
for(let i=0;i<6;i++){
 assert.equal(m.cats[i].score,restored.cats[i].score);
 assert(dist(m.cats[i],restored.cats[i])<.0001)
}
for(const item of Paw.items){
 const a=new Match();a.player.hand=item;a.press('item');
 for(let t=0;t<3;t++)a.step();
 assert.equal(a.player.casts,1);assert.equal(a.player.hand,null)
}

// Two pots, a pipe and an unobstructed upper-deck wall. A grounded nose
// should stay on the open side while the four paws can still climb a ramp.
for(const [x,z,dz,barrier] of [[3.37,5.43,-1,4.02],[-11.4,-2.98,-1,-4.37],[5.19,-5.02,-1,-6.295],[8.19,-5.02,-1,-7]]){
 const g=new Match();const c=g.player;
 Object.assign(c,{x,z,y:Paw.map.height(x,z),heading:Math.PI,face:Math.PI});
 for(let i=0;i<100;i++)g.move(c,0,dz*.044);
 assert(c.z-barrier>.425,'Head clearance at '+x+': '+(c.z-barrier));
 assert(c.z-barrier<.475)
}
{
 const g=new Match();const c=g.player;
 Object.assign(c,{x:0,z:-2.41,y:0,face:Math.PI,heading:Math.PI});
 for(let i=0;i<121;i++){g.move(c,0,-.041);c.y=Paw.map.height(c.x,c.z)}
 assert(c.z< -7.1&&c.y===1.65)
}
// Side clearance, camera obstruction, shoulder pitch and grounded pads on
// every ramp. The same paths must work in both directions and diagonally.
for(const r of Paw.map.ramps){
 const map=Paw.map;
 const g=new Match(),c=g.player,M=new Float32Array(384),frame=new Float32Array(4),feet=[{},{},{},{}];
 const y=(r.high+r.low)*.5,angle=Paw.angle(r.gx,r.gz);
 for(const a of [angle,angle+Math.PI,angle+.77,angle-1.03]){
  Object.assign(c,{x:r.x,z:r.z,y,heading:a,face:a,ground:true,move:0,walk:0});
  Paw.rig(c,.32,M,frame,feet);
  const at=(x,z)=>y+(x-r.x)*r.gx+(z-r.z)*r.gz;
  for(const p of feet){
   const gap=p.y-at(p.x,p.z);assert(gap>0&&gap<.049,'Foot gap '+gap);
  }
  assert(Math.abs(M[4]/M[5]+r.gx)<.002&&Math.abs(M[6]/M[5]+r.gz)<.002)
 }
}
{
 const map=Paw.map,g=new Match(),c=g.player;
 for(const s of [-1,1]){
  Object.assign(c,{x:s*3.15,z:-4.8,y:0,heading:-s*Math.PI/2,face:-s*Math.PI/2});
  for(let i=0;i<90;i++)g.move(c,-s*.037,0);
  assert(Math.abs(Math.abs(c.x)-2.64)<.01);
  assert(map.obstruction(c.x,.3,-4.8,-s*1.2,.05,0,.09)<.36);
  assert.equal(map.obstruction(c.x,1.1,-4.8,-s*1.2,.05,0,.09),1)
 }
}
const cat=zlib.gunzipSync(fs.readFileSync(path.join(game,'cat-light.bin')));
const cloud=Paw.supportCloud(cat.buffer.slice(cat.byteOffset,cat.byteOffset+cat.byteLength));
const M=[new Float32Array(384),new Float32Array(384)],F=[new Float32Array(4),new Float32Array(4)],feet=[[{},{},{},{}],[{},{},{},{}]];
const g=Paw.duel(()=>{}),[a,b]=g.cats;
const h={a:0,b:1,x:0,z:0,dir:0,distance:1.156,burst:0,floor:0};
let peak=0;
const measure=process.argv.includes("--measure"),all=[];let maxPawStep=0;
for(let style=0;style<3;style++)for(const sign of [-1,1])for(let win=0;win<2;win++){
 a.skin=measure?0:style*2;b.skin=measure?1:style*2+1;
 const prev=[];
 for(let k=0;k<=110;k++){
  Object.assign(h,{sign,style,decision:win,t:Math.min(Paw.wrestleLength,k/60),burst:!measure&&k%19===7?1:0});
  Paw.wrestlePose(g,h);
  for(const c of g.cats){
   let i=c.id;Paw.rig(c,h.t,M[i],F[i],feet[i]);Paw.groundFit(cloud,c,M[i],F[i])
  }
  Paw.fitPair(a,b,M,F,feet,cloud);
  for(const c of g.cats){
   let i=c.id;assert(M[i].every(Number.isFinite)&&F[i].every(Number.isFinite));
   for(let j=0;j<24;j++)for(let y=0;y<3;y++){
    const p=j*16+y;const len=Math.hypot(M[i][p],M[i][p+4],M[i][p+8]);peak=Math.max(peak,Math.abs(1-len))
   }
  }
  for(let j=0;j<4;j++){
   const i=j>>1,r=j&1;
   const p=Paw.anchor(M[i],F[i],r?10:7,r?.04:-.05,.019,r?.109:.115);
   if(k>=14&&k<=98)maxPawStep=Math.max(maxPawStep,Math.hypot(...Paw.sub(p,prev[j])));
   prev[j]=p
  }
  if(measure)all.push({style,sign,k,t:h.t,win,m:M.map(m=>Array.from(m)),f:F.map(f=>Array.from(f))});
  contact++
 }
}
assert(peak<.0001);
if(measure){
 const target=path.join(root,'.taptap-dev','contact');
 fs.mkdirSync(target,{recursive:true});
 fs.writeFileSync(path.join(target,'poses.json'),JSON.stringify(all));
 console.log('Contact poses saved',all.length,'max forepaw step #14..98 (metres)',maxPawStep);
 assert(maxPawStep<.175)
}
const sounds=path.join(root,'artwork/cat-audio');
if(fs.existsSync(sounds)){
 const src=require(path.join(sounds,'sources.json')),cuts=require(path.join(sounds,'clips.json'));
 assert.equal(src.length,17);assert.equal(cuts.length,25);
 for(const f of src){
  const audio=fs.readFileSync(path.join(sounds,f.file));
  assert.equal(crypto.createHash('sha256').update(audio).digest('hex'),f.sha256);
  assert.equal(f.license,'CC0 1.0');assert(cuts.some(c=>c[4]===path.parse(f.file).name))
 }
 for(const [type,pos,duration] of cuts)assert(CatSongs[type].some(([t,d])=>t===pos&&duration===d))
}
const messages=['zh-CN','en'].map(lang=>require(path.join(game,'locales',lang+'.json')));
function keys(v,prefix=''){
 return Object.entries(v).flatMap(([key,q])=>typeof q==='string'?[prefix+key]:keys(q,prefix+key+'.')).sort()
}
assert.deepEqual(...messages.map(x=>keys(x.ui)));
const official=JSON.parse(fs.readFileSync(path.join(game,'game.json'),'utf8'));
for(const k of ['title','desc','hint','howto'])assert.deepEqual(messages[0]._meta[k],official[k]);
assert.equal(Object.values(CatSongs).flat().length,25);
assert.equal(Object.values(Paw.soundbank.slices).flat().length,77);
console.log('Shield in clinch, two-seat ricochet, 77 FX and 25 cat cues OK');
console.log({outcomes:5,inputCadence:6,slopePoses:Paw.map.ramps.length*4,interruptedClinch:'resumed',pairedPoses:contact,largestRigidMatrixError:peak,appearanceOptions:poses.size*6,items:Paw.items.length,soundCues:25,uiMessages:keys(messages[0].ui).length})
