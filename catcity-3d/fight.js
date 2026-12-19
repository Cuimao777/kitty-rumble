/* Fixed-step simulation. No graphics, DOM or sound dependencies. */
(function(){
'use strict';
const {clamp,dist,turn,angle,map:m,items}=Paw;
const {sin,cos,hypot,abs,max,min}=Math,STEP=1/90,walkRadius=.21;
// Nearest reachable waypoint from a small BFS, cached by each cat until it turns.
// Low barriers are jumpable, steep roof changes require a ramp.
const NX=61,NZ=52,DX=.674;
const point=(i,j)=>({x:(i-30)*DX,z:(j-25.5)*DX});
const queue=new Int16Array(NX*NZ),prev=new Int16Array(NX*NZ);
const index=(x,z)=>clamp(Math.round(x/DX+30),0,NX-1)+clamp(Math.round(z/DX+25.5),0,NZ-1)*NX;
const directions=[1,-1,NX,-NX,1+NX,1-NX,NX-1,-1-NX];
function node(k){
 const p=point(k%NX,Math.floor(k/NX));p.y=m.surface(p.x,p.z,.31);return p
}
// One character per tile. Eight bits encode the walkable edges, 512 is a wall.
// The sandbox build evaluates this once so starting a room needs no terrain scan.
function navigation(){
 const tiles=Array.from({length:NX*NZ},(_,k)=>node(k));
 for(const p of tiles)p.open=p.y<m.height(p.x,p.z)+.75;
 return tiles.map((p,k)=>{
  if(!p.open)return String.fromCharCode(512);
  let mask=0;
  for(let j=0;j<directions.length;j++){
   const q=tiles[k+directions[j]];if(!q?.open||abs(q.x-p.x)>1)continue;
   if(q.y-p.y>.99||m.surface((p.x+q.x)*.5,(p.z+q.z)*.5,.29)-p.y>1.02)continue;
   mask|=1<<j
  }
  return String.fromCharCode(256+mask)
 }).join('')
}
const graph=navigation();
function nearNode(p){
 const k=index(p.x,p.z);if(graph.charCodeAt(k)!==512)return k;
 let d=Infinity,a=k;
 for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
  const b=k+i+j*NX;if(b<0||b>=graph.length||graph.charCodeAt(b)===512)continue;
  const r=dist(p,node(b));if(r<d){a=b;d=r}
 }
 return a
}
function path(a,b){
 const start=nearNode(a),goal=nearNode(b);
 if(start===goal)return null;
 let r=0,w=1;queue[0]=start;prev.fill(-1);prev[start]=start;
 while(r<w){
  const next=queue[r++];
  if(next===goal)break;
  let mask=graph.charCodeAt(next)&255;
  for(let j=0;mask;j++,mask>>=1)if(mask&1){
   const k=next+directions[j];if(prev[k]<0){prev[k]=next;queue[w++]=k}
  }
 }
 if(prev[goal]<0)return null;
 let k=goal,last=k;
 while(prev[k]!==start){last=k;k=prev[k]}
 return node(last)
}
function cat(id,skin,where){
 const [x,z,face]=where;
 return {id,bot:id!==0,skin,x,y:m.surface(x,z),z,face,heading:face,turn:1,walk:0,move:0,vx:0,vy:0,vz:0,kx:0,kz:0,
  score:id===1?3:0,earned:0,hits:0,stolen:0,casts:0,jumps:0,falls:0,charge:0,chain:0,biggest:0,combo:0,
  air:0,ground:true,coyote:.11,leap:0,slam:0,loft:0,spin:false,attack:0,surge:0,wind:0,stagger:0,
  ready:0,iframe:0,flare:0,lock:0,shield:0,mint:0,hand:id===0?'ball':null,weaponCd:0,refill:0,
  aid:-1,focus:-1,think:0,via:null,route:0,age:0,style:id%3,bounce:0,acted:0,aim:0,
  step:0,wall:0,mask:0,grace:0,attacker:-1,zone:0,zones:1,airHits:0,deflects:0,collect:0,bindCd:0,grips:0,pins:0,pose:null,grip:false,used:0,retreat:0,duels:0}
}
const cooldown=['combo','leap','surge','stagger','ready','iframe','flare','lock','shield','mint','weaponCd','refill','think','route','bounce','grace','wall','retreat','bindCd'];
const durations=[90,75,60];
// The feet need a small support radius for walking off ledges. The muzzle
// extends much farther forward, so sweep a separate disc against tall faces.
const ledges=m.decks.filter(d=>d.y>.15);
function fitHead(c){
 const dx=sin(c.heading)*.318,dz=cos(c.heading)*.318;
 const radius=.122;
 const fit=o=>{
  if(o.y<=c.y+.284||!m.contains(o,c.x,c.z,.45))return;
  const hx=c.x+dx,hz=c.z+dz;
  if(o.axis&&m.rampTop(o,hx,hz)<=c.y+.227)return;
  let x=hx-clamp(hx,o.l,o.r),z=hz-clamp(hz,o.b,o.t);
  const len=hypot(x,z);
  if(len>=radius)return;
  if(len<.00001){
   // Turning tightly can sweep the nose onto a corner. Resolve toward
   // the open side occupied by the chest.
   x=c.x-clamp(c.x,o.l,o.r);z=c.z-clamp(c.z,o.b,o.t)
  }
  const k=hypot(x,z);if(k<.00001)return;
  x/=k;z/=k;
  const n=Math.min(radius-len,.057);
  const u=clamp(c.x+x*n,-m.W+m.pad,m.W-m.pad),v=clamp(c.z+z*n,-m.D+m.pad,m.D-m.pad);
  if(m.surface(u,v,walkRadius)>c.y+.118)return;
  c.x=u;c.z=v;c.wall=.121;
  const hit=min(0,x*c.vx+z*c.vz);
  c.vx-=x*hit;c.vz-=z*hit
 };
 if(abs(c.x)>8.5||c.z< -6.5||c.z>8.5)for(const wall of ledges)fit(wall);
 for(const ramp of m.ramps)fit(ramp);
 for(const prop of m.nearby(c.x,c.z))fit(prop)
}
class Match{
 constructor({seed,stage=0,skin=0,demo=false,emit=()=>{}}={}){
  this.seed=(seed||37283941)>>>0;this.emit=emit;this.demo=demo;this.stage=stage;
  this.duration=durations[stage];this.time=this.duration;this.elapsed=0;this.tick=0;this.stop=0;this.over=false;this.win=false;
  this.pairs=[];this.personal=0;this.started=false;this.ballId=0;this.balls=[];this.animation=0;
  this.cats=m.spawns.map((p,i)=>cat(i,i===0?skin:i===skin?0:i,p));
  this.pickups=m.pickups.map(o=>({...o,cd:0,serial:0}));
  this.input={x:0,z:0,yaw:0,boost:false};this.queued=[];this.yaw=0;this.pitch=.383;this.zoom=2.34;
  this.player=this.cats[0];
  this.cats.forEach((c,i)=>{
   c.ready=i===1?1.33:i?.65:0;c.think=i*.04;
   if(stage===2){c.hand=i?items[(i+1)%4]:'ball';c.weaponCd=i?1.2:0}
   if(i===4)c.hand='tuna';
   if(i===5)c.hand='box';
  });
  if(stage===1)for(const p of this.pickups)if(p.type==='fish'&&p.id%7===2){p.type='gold';p.value=5}
 }
 rand(){return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296}
 get leaders(){return [...this.cats].sort((a,b)=>b.score-a.score||b.stolen-a.stolen||b.hits-a.hits||a.id-b.id)}
 get leader(){return this.cats.reduce((a,b)=>b.score>a.score?b:a)}
 get rank(){return this.leaders.indexOf(this.player)+1}
 drive(x,z,yaw=this.yaw,boost=false){
  const len=Math.max(1,hypot(x,z));
  this.input={x:x/len,z:z/len,yaw,boost};if(len>1||x||z)this.started=true
 }
 press(action,id=-1,a=null){
  if(this.over)return;
  this.started=true;
  const prior=this.queued.find(k=>k.action===action);
  const q={action,id,a,ttl:action==='attack'?.23:.18};
  if(prior)Object.assign(prior,q);else this.queued.push(q)
 }
 nearest(c,a,maxDistance=3.1){
  let goal=null,least=Infinity;
  for(const q of this.cats){
   if(c===q||q.grip||abs(c.y-q.y)>1.55)continue;
   const r=dist(c,q);if(r>maxDistance)continue;
   const f=cos(angle(q.x-c.x,q.z-c.z)-a);
   if(f<-.1&&r>1.6)continue;
   const cost=r*(1.16-f*.48)+(q.iframe?.82:0);
   if(cost<least&&m.sees(c,q,.47)){goal=q;least=cost}
  }
  return goal
 }
 aimAt(c,who,a,maxDistance){
  const q=this.cats[who];
  const t=q&&q!==c&&dist(c,q)<=maxDistance&&m.sees(c,q)?q:this.nearest(c,a,maxDistance);
  return t?angle(t.x-c.x,t.z-c.z):a
 }
 jump(c){
  if(c.stagger||(!c.ground&&!c.coyote)||c.slam||c.leap)return false;
  c.vy=6.58;c.loft=c.y;c.ground=false;c.air=.001;c.coyote=0;c.jumps++;c.leap=.2;
  this.emit('jump',{c});return true
 }
 attack(c,a,who=-1){
  if(c.stagger||c.ready||c.slam||c.wind)return false;
  const aerial=!c.ground&&c.air>.09&&c.y-m.surface(c.x,c.z)>.16;
  const spin=c.charge>=3||aerial;
  c.turn*=-1;c.spin=spin;c.mask=0;c.aim=this.aimAt(c,who,a,c.bot?2.52:3.38);
  c.face=c.aim;c.heading=c.face;c.lock=spin?.32:.203;
  c.attack=spin?.38:.225;c.ready=(spin?.718:.418)*(c.mint?.68:1)*(c.bot?1.42:1);
  if(c.bot)c.ready+=.26+this.rand()*.41;
  if(c.charge>=3)c.charge=0;
  c.slam=aerial?1:0;
  const push=(c.bot?5.1:7.55)*(c.mint?1.26:1)*(spin?.62:1);
  c.vx=sin(c.aim)*push;c.vz=cos(c.aim)*push;
  if(aerial){c.vy=-8.9;c.vx*=1.3;c.vz*=1.3}
  this.emit('swing',{c,heavy:spin,air:aerial});return true
 }
 use(c,a,who=-1){
  if(!c.hand||c.weaponCd||c.stagger||c.slam||c.wind)return false;
  const kind=c.hand;c.hand=null;c.casts++;c.used|=1<<items.indexOf(kind);c.weaponCd=.49;
  if(this.stage===2)c.refill=2.8;
  const k=this.aimAt(c,who,a,kind==='ball'?12.5:4.35);
  if(kind==='ball'){
   c.face=k;c.heading=k;c.lock=.19;
   const t=this.cats[who]||this.nearest(c,k,13);
   const dy=t?clamp((t.y-c.y)/max(.6,dist(t,c)),-.32,.32):0;
   this.balls.push({id:++this.ballId,owner:c.id,x:c.x+.34*sin(k),z:c.z+.34*cos(k),y:c.y+.41,vx:sin(k)*13.8,vz:cos(k)*13.8,vy:dy*13.8,life:2.8,bounces:4,age:0,trail:[]})
  }else if(kind==='box'){
   c.shield=5.5;c.stagger=0;
  }else if(kind==='mint'){
   c.mint=6.5;c.ready=0;c.charge=3;
  }else{
   c.turn*=-1;c.face=k;c.heading=k;c.spin=true;c.lock=.32;c.attack=.38;c.ready=.59;c.mask=0;c.aim=k;
   this.radial(c,3.49,'tuna',true)
  }
  this.emit('item',{c,kind,heavy:kind==='tuna'});return true
 }
 points(c,n){
  c.score+=n;c.earned+=n;
  if(c===this.player&&!this.demo)this.personal+=n
 }
 hit(c,o,dx,dz,kind,heavy){
  if(o.iframe)return false;
  const len=hypot(dx,dz)||1;dx/=len;dz/=len;
  if(o.shield>0){
   o.shield=0;o.iframe=.4;o.deflects++;o.surge=.29;
   if(kind!=='ball'){c.kx=-dx*6.2;c.kz=-dz*6.2;c.stagger=.245;c.attack=0;c.wind=0;c.slam=0}
   this.emit('guard',{c,o,kind});return false
  }
  const boosted=c.mint>0,force=(heavy?14.8:8.66)*(boosted?1.18:1)*(c.bot?.94:1);
  o.vx=0;o.vz=0;o.kx=dx*force;o.kz=dz*force;o.vy=heavy?4.35:2.86;
  o.air=.001;o.ground=false;o.coyote=0;o.attacker=c.id;o.turn=sin(o.face)*dz-cos(o.face)*dx>0?1:-1;
  o.attack=0;o.spin=false;o.slam=0;o.wind=0;o.lock=0;o.stagger=heavy?.511:.316;o.flare=.126;o.iframe=heavy?.63:.443;
  o.combo=0;o.chain=0;o.ready=max(o.ready,.21);o.falls++;
  if(o.bot){o.duels++;o.think=0;o.route=0;
   if(o.duels>=2||this.rand()<.31){o.duels=0;o.retreat=1.7+this.rand()*2.1;o.focus=-1}
  }
  if(c.bot&&c.hits%3===2){c.retreat=1.46+this.rand()*1.37;c.think=0;c.focus=-1}
  o.charge=max(0,o.charge-1);c.hits++;c.surge=.18;
  c.chain=c.combo>0?c.chain+1:1;c.combo=2.4;c.biggest=max(c.biggest,c.chain);
  if(kind==='slam')c.airHits++;
  if(!heavy&&c.charge<3){c.charge++;if(c.charge===3)this.emit('full',{c})}
  const stolen=min(o.score,(heavy?3:1)+(boosted?1:0));
  o.score-=stolen;c.stolen+=stolen;
  if(o===this.player&&!this.demo)this.personal=max(0,this.personal-stolen);
  const n=stolen+1+(c.chain>=3?1:0);
  this.points(c,n);
  if(!c.bot||!o.bot)this.stop=max(this.stop,heavy?.084:.055);
  this.emit('hit',{c,o,dx,dz,n,stolen,heavy,kind});return true
 }
 radial(c,r,kind,full=false){
  for(const o of this.cats){
   if(o===c||o.grip||c.grip||c.mask&(1<<o.id)||o.iframe||abs(o.y-c.y)>(full?1.65:1.1))continue;
   const dx=o.x-c.x,dz=o.z-c.z,d=hypot(dx,dz);
   if(d>r||!full&&d>.39&&(sin(c.aim)*dx+cos(c.aim)*dz)<d*.21||!m.sees(c,o,.43))continue;
   c.mask|=1<<o.id;
   if(!full&&kind==='paw'&&this.link(c,o))return;
   if(this.hit(c,o,dx,dz,kind,full)&&!full){c.vx*=.28;c.vz*=.28}
  }
 }
 projectiles(dt){
  for(let i=this.balls.length-1;i>=0;i--){
   const b=this.balls[i],c=this.cats[b.owner];b.life-=dt;b.age+=dt;
   if(this.tick%3===0){b.trail.unshift([b.x,b.y,b.z]);if(b.trail.length>8)b.trail.pop()}
   const x=b.x+b.vx*dt,z=b.z+b.vz*dt;
   let reb=false;
   if(abs(x)>m.W-.24||m.surface(x,b.z,.155)>b.y-.06){b.vx*=-1;reb=true}else b.x=x;
   if(abs(z)>m.D-.24||m.surface(b.x,z,.155)>b.y-.06){b.vz*=-1;reb=true}else b.z=z;
   const floor=m.height(b.x,b.z);
   b.y=max(floor+.245,b.y+b.vy*dt);b.vy-=dt*3;
   if(b.y<=floor+.25)b.vy=2.21;
   if(reb){b.bounces--;b.vy=1.67;this.emit('bounce',{c,b})}
   for(const o of this.cats){
    if(o===c||o.grip||o.iframe||abs(o.y+.37-b.y)>.73||dist(b,o)>.626||!m.sees(b,o,.22))continue;
    const block=o.shield;
    this.hit(c,o,b.vx,b.vz,'ball',true);
    if(block){b.owner=o.id;b.vx*=-1;b.vz*=-1;b.bounces--}else b.life=-1;
    break
   }
   if(b.life<=0||b.bounces<0)this.balls.splice(i,1)
  }
 }
 acquire(c){
  for(const site of m.nearPickups(c.x,c.z)){
   const p=this.pickups[site.id];
   if(!p||p.cd||abs(p.x-c.x)>.68||abs(p.z-c.z)>.68||abs(p.y-c.y)>.81)continue;
   if(p.value){
    if(dist(c,p)>.542)continue;
    const n=p.value;this.points(c,n);c.collect+=n;
    this.emit('gain',{c,p,n});p.cd=p.type==='gold'?(this.stage===1?6.1:14.3):9.7
   }else if(!c.hand&&dist(c,p)<.658){
    c.hand=p.type;c.refill=0;p.cd=this.stage===2?4.55:7.85;
    this.emit('take',{c,p,kind:p.type})
   }
  }
 }
 think(c,dt){
  if(c.stagger||c.slam||c.attack||c.wind||c.lock)return [0,0,false];
  if(c.id===1&&this.elapsed<1.24){c.face=angle(this.player.x-c.x,this.player.z-c.z);return [0,0,false]}
  if(c.think<=0){
   c.think=.24+this.rand()*.17;
   let best=Infinity,focus=-1;
   for(const q of this.cats){
    if(q===c||q.grip)continue;
    let cost=dist(c,q)*(.93+this.rand()*.15)+(q.shield?2.13:0)+(q.iframe?1.15:0)-min(2.2,q.score*.085);
    if(c.style===1)cost*=.82;
    if(!q.bot&&c.id===1)cost*=.69;
    if(!q.bot&&this.cats.filter(o=>o!==c&&o.bot&&o.focus===q.id&&dist(o,q)<4).length>=2)cost+=4.1;
    if(q.id===c.focus)cost-=.63;
    if(cost<best){best=cost;focus=q.id}
   }
   if(c.style===1&&this.elapsed%9<3.2)best*=.43;
   if(c.id===1&&this.elapsed<5)best*=.51;
   if(c.retreat>0)best=Infinity;
   for(const p of this.pickups){
    if(p.cd||(!p.value&&c.hand))continue;
    const r=dist(c,p);if(r>(c.retreat?19:13))continue;
    let cost=r*(p.type==='gold'?(this.stage===1?.31:.51):p.value?(c.style===2?.85:1.34):.84)+(c.style===1?2.17:.74);
    if(c.retreat&&c.attacker>=0&&dist(p,this.cats[c.attacker])<3.1)cost+=6.4;
    if(p.id+10===c.focus)cost-=.52;
    if(cost<best){best=cost;focus=p.id+10}
   }
   if(focus!==c.focus)c.via=null;
   c.focus=focus
  }
  const foe=c.focus>=0&&c.focus<this.cats.length;
  const q=(foe?this.cats[c.focus]:this.pickups[c.focus-10])||this.player;
  const d=dist(c,q),see=m.sees(c,q),a=angle(q.x-c.x,q.z-c.z);
  if(c.hand&&!c.weaponCd&&foe&&see&&this.elapsed>1.7&&
    ((c.hand==='box'&&d<3.14)||(c.hand==='ball'&&d<8.35&&d>1.7)||
    (c.hand==='mint'&&d<5.31)||(c.hand==='tuna'&&d<2.83))){
   if(this.use(c,a,q.id)){c.ready=max(.41,c.ready);return [0,0,false]}
  }
  if(foe&&see&&d<1.95&&abs(q.y-c.y)<.95&&!c.ready&&!q.iframe){
   c.wind=.275+this.rand()*.172;c.aid=q.id;c.face=a;
   this.emit('warn',{c,o:q});return [0,0,false]
  }
  if(foe&&d<1.14&&c.ready>.26&&see)return [cos(a)*.6-sin(a)*.4,-sin(a)*.6-cos(a)*.4,false];
  if(!c.route||!c.via||dist(c,c.via)<.4){
   c.route=.47;
   const need=d>1.03&&(!see||q.y-c.y>.85||m.obstruction(c.x,c.y+.39,c.z,q.x-c.x,q.y-c.y,q.z-c.z,.245)<.99);
   c.via=need?path(c,q):{x:q.x,z:q.z,y:q.y,direct:true}
  }
  const dst=c.via&&!c.via.direct?c.via:q;
  const x=dst.x-c.x,z=dst.z-c.z,len=max(.1,hypot(x,z)),ux=x/len,uz=z/len;
  const rise=m.surface(c.x+ux*.62,c.z+uz*.62,.22)-c.y;
  if((rise>.25&&rise<1.37||d<1.58&&q.y-c.y>.45||c.wall>.01&&rise<1.55)&&c.ground)this.jump(c);
  return [ux,uz,!!c.retreat||d>5.9&&c.style===1]
 }
 move(c,dx,dz){
  const oldX=c.x,oldZ=c.z;
  let x=clamp(oldX+dx,-m.W+m.pad,m.W-m.pad),z=clamp(oldZ+dz,-m.D+m.pad,m.D-m.pad);
  const free=(u,v)=>m.surface(u,v,walkRadius)<=c.y+.118;
  if(free(x,oldZ))c.x=x;
  else {c.vx=0;if(c.kx)c.kx*=-.27;c.wall=.12}
  if(free(c.x,z))c.z=z;
  else {c.vz=0;if(c.kz)c.kz*=-.27;c.wall=.12}
  fitHead(c);
  if(abs(x)>=m.W-m.pad||abs(z)>=m.D-m.pad){c.wall=.12;if(abs(x)>=m.W-m.pad)c.kx*=-.33;else c.kz*=-.33}
 }
 updateCat(c,dt){
  if(c.grip)return;
  for(const k of cooldown)if(c[k])c[k]=max(0,c[k]-dt);
  if(!c.combo)c.chain=0;
  if(this.stage===2&&!c.hand&&!c.refill){c.hand=items[Math.floor(this.rand()*4)];this.emit('take',{c,kind:c.hand})}
  if(c.wind){
   const o=this.cats[c.aid];c.wind=max(0,c.wind-dt);
   if(c.wind>.14)c.face=angle(o.x-c.x,o.z-c.z);
   if(!c.wind)this.attack(c,c.face,c.aid)
  }
  const drive=this.controls?.[c.id]?.move||this.input;
  const [x,z,boost]=c.bot?this.think(c,dt):[drive.x,drive.z,drive.boost];
  const dir=hypot(x,z),pace=(c.bot?(c.style===2?3.27:3.05):4.36)*(boost?1.4:1)*(c.mint?1.4:1);
  if(!c.lock&&!c.stagger&&!c.wind){
   const t=1-Math.exp(-(c.ground?20:8)*dt);
   c.vx+=(x*pace-c.vx)*t;c.vz+=(z*pace-c.vz)*t;
   if(dir>.04)c.face=angle(x,z);
  }else if(c.stagger||c.wind){c.vx*=.73;c.vz*=.73}
  else if(c.attack&&!c.slam){c.vx*=Math.exp(-3.45*dt);c.vz*=Math.exp(-3.45*dt)}
  c.heading+=turn(c.heading,c.face)*min(1,dt*(c.wind?13:18));
  if(abs(c.heading)>Math.PI*4)c.heading=turn(0,c.heading);
  c.look=c.stagger?0:!c.bot&&!dir&&!c.attack?clamp(turn(c.face,Math.PI-drive.yaw),-.58,.58):0;
  const stride=hypot(c.vx,c.vz),travel=stride*dt;
  c.move+=((c.ground&&!c.stagger?min(1,stride*.27):0)-c.move)*min(1,dt*18);
  c.walk+=travel*10.64;
  if(c.move>.27&&c.ground&&!c.attack){c.step+=travel;if(c.step>.51){c.step-=.51;this.emit('step',{c})}}
  this.move(c,(c.vx+c.kx)*dt,(c.vz+c.kz)*dt);
  c.kx*=Math.exp(-dt*4.66);c.kz*=Math.exp(-dt*4.66);
  if(abs(c.kx)<.001)c.kx=0;if(abs(c.kz)<.001)c.kz=0;
  const floor=m.surface(c.x,c.z,walkRadius);
  const wasAir=c.air;
  c.vy-=dt*18.2;c.y+=c.vy*dt;
  if(c.y<=floor||(c.ground&&c.y-floor<.125&&c.vy<=0)){
   c.y=floor;c.ground=true;c.coyote=.096;c.vy=0;c.air=0;
   if(c.slam){c.slam=0;c.attack=.366;c.lock=.235;this.radial(c,2.64,'slam',true);this.emit('slam',{c,heavy:true})}
   if(wasAir>.134){c.bounce=.153;this.emit('touch',{c})}
  }else{
   c.ground=false;c.air+=dt;c.coyote=max(0,c.coyote-dt)
  }
  if(c.attack){
   c.attack=max(0,c.attack-dt);
   if(!c.slam&&(c.spin?c.attack<.316&&c.attack>.081:c.attack<.178&&c.attack>.019)){
    this.radial(c,c.spin?2.12:1.219,c.spin?'spin':'paw',c.spin)
   }
   if(c.grip)return;
   if(!c.attack)c.spin=false
  }
  if(!c.stagger)this.acquire(c);
  const zone=m.zone(c.x,c.z);
  if(zone!==c.zone){c.zone=zone;c.zones|=1<<zone;this.emit('zone',{c,zone})}
 }
 step(dt=STEP){
  if(this.over||!this.started)return;
  if(this.stop>0){this.stop=max(0,this.stop-dt);return}
  this.elapsed+=dt;this.time=max(0,this.duration-this.elapsed);this.tick++;
  if(this.pairs.length)this.struggle(dt);
  // Controllers belong to cats, even when a newcomer takes a different cat
  // from the previous occupant of the same network seat.
  const count=this.controls?this.cats.length:1;
  for(let j=0;j<count;j++){
   const p=this.controls?this.cats[(j+this.tick)%count]:this.player;
   if(p.bot)continue;
   const ctrl=this.controls?.[p.id],queue=ctrl?ctrl.queue:this.queued,input=ctrl?ctrl.move:this.input;
   for(let i=0;i<queue.length;i++){
   const q=queue[i],a=q.a??(input.x||input.z?angle(input.x,input.z):Math.PI-input.yaw);
   const took=q.action==='jump'?this.jump(p):q.action==='item'?this.use(p,a,q.id):this.attack(p,a,q.id);
   q.ttl-=dt;
   if(took||q.ttl<=0||q.action==='item'&&!p.hand){queue.splice(i,1);i--}
   }
  }
  for(const q of this.pickups)if(q.cd>0){
   q.cd=max(0,q.cd-dt);
   if(!q.cd){q.serial++;if(!q.value)q.type=items[(items.indexOf(q.type)+1+Math.floor(this.rand()*3))%4]}
  }
  if(this.duel){this.updateCat(this.cats[this.tick%2],dt);this.updateCat(this.cats[1-this.tick%2],dt)}
  else for(const c of this.cats)this.updateCat(c,dt);
  for(let i=0;i<this.cats.length;i++)for(let j=i+1;j<this.cats.length;j++){
   const c=this.cats[i],o=this.cats[j];
   if(c.grip||o.grip){
    if(!c.grip||!o.grip){
     const a=c.grip?c:o,b=c.grip?o:c,r=dist(a,b);
     if(r<.78&&r>.001){const k=(.78-r)/r;this.move(b,(b.x-a.x)*k,(b.z-a.z)*k)}
    }
    continue
   }
   if(abs(o.y-c.y)>.58)continue;
   const dx=o.x-c.x,dz=o.z-c.z,d=dx*dx+dz*dz;
   if(d>.285)continue;
   const len=Math.sqrt(d)||.001,k=(.536-len)*.474/len;
   this.move(c,-dx*k,-dz*k);this.move(o,dx*k,dz*k)
  }
  this.projectiles(dt);
  if(!this.time){this.over=true;this.win=this.rank===1;this.emit('end',{})}
 }
 pack(){
  const {seed,stage,elapsed,personal,tick,ballId,cats,yaw,pitch,zoom,started}=this;
  return {v:3,player:this.player.id,shared:!!this.shared,inherited:!!this.inherited,stop:this.stop,pairs:this.pairs,seed,stage,elapsed,personal,tick,ballId,yaw,pitch,zoom,started,cats:cats.map(c=>({...c,via:c.via?{x:c.via.x,y:c.via.y,z:c.via.z,direct:!!c.via.direct}:null})),balls:this.balls.map(b=>({...b,trail:[]})),drops:this.pickups.map(p=>[p.cd,p.type,p.serial])}
 }
 static resume(save,emit){
  if(!save||save.v!==3||!durations[save.stage]||save.elapsed<0||!(save.elapsed<durations[save.stage])||save.cats?.length!==6||save.drops?.length!==m.pickups.length)return null;
  const g=new Match({seed:save.seed,stage:save.stage,emit});
  for(let i=0;i<6;i++){
   const c=save.cats[i];
   if(c.id!==i||c.skin<0||c.skin>5||!Number.isFinite(c.x+c.y+c.z+c.score)||abs(c.x)>m.W||abs(c.z)>m.D)return null;
   Object.assign(g.cats[i],c)
  }
  g.player=g.cats[save.player??0];if(!g.player||g.player.bot)return null;
  g.shared=!!save.shared;g.inherited=!!save.inherited;
  for(let i=0;i<g.pickups.length;i++){
   const [cd,k,serial]=save.drops[i];Object.assign(g.pickups[i],{cd,type:k,serial})
  }
  for(const k of ['elapsed','personal','tick','ballId','yaw','pitch','zoom','started','balls','pairs'])g[k]=save[k];
  g.stop=Number.isFinite(save.stop)?clamp(save.stop,0,.15):0;g.time=g.duration-g.elapsed;return g
 }
}
Paw.Match=Match;Paw.STEP=STEP;
})();
