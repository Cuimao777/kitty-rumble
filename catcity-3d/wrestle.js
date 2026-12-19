/* Paired feline choreography. Feet, shoulders, body weight and sound beats share
   one clock. The defender may turn the exchange or jump out of it. */
(function(){
'use strict';
const {map:m,clamp,TAU,mix,dist,angle,turn,Match}=Paw;
const {sin,cos,PI,abs,max,min}=Math;
const fade=(t,l,h)=>{const a=clamp((t-l)/(h-l),0,1);return a*a*(3-2*a)};
const pulse=(t,s,w)=>Math.exp(-((t-s)*(t-s))/(w*w));
// Uneven bursts, separated by a brace. A long hold with a few quick kicks reads
// differently from simultaneous, repeating limb oscillations.
const rhythms=[
 [.102,.244,.433,.571,.708,.842,1.116,1.24,1.407,1.592],
 [.121,.266,.481,.603,.757,1.023,1.178,1.295,1.432,1.623],
 [.112,.213,.351,.548,.66,.823,.978,1.22,1.411,1.61]
];
const length=1.825;
function pose(g,h){
 const a=g.cats[h.a],b=g.cats[h.b],t=h.t;
 const u=fade(t,0,.193),ready=fade(t,.156,.495),pin=fade(t,.465,.824),late=fade(t,1.079,1.369),rise=fade(t,1.483,length);
 const press=u-rise,side=ready-rise;
 const beats=rhythms[h.style];
 let kick=0,back=0,jitter=0,recoil=0,alternate=0,follow=0;
 for(let i=0;i<beats.length;i++){
  const v=beats[i],d=t-v;
  if(d<-.115||d>.179)continue;
  kick+=pulse(d,0,.046);back+=pulse(d,-.064,.041);
  alternate+=pulse(d,.008,.064)*(i%2?1:-1);
  if(d>0){
   jitter+=sin(d*(87+i%3*6.1))*Math.exp(-d*23);
   if(d>.019)follow+=sin((d-.019)*(86+i%3*5.7))*Math.exp(-(d-.019)*22);
   recoil+=sin(d*31.4)*Math.exp(-d*14)
  }
 }
 const rollOut=h.style===2?.63*fade(t,.598,.948)*(1-fade(t,1.006,1.279)):0;
 const rev=rollOut+(1-rollOut)*(h.decision===h.b?fade(t,1.224,1.589):0);
 const strength=clamp(kick+h.burst*.73,0,1.31);
 const lean=sin(8.1*t+.14)*.063+recoil*.065;
 const steer=h.style===1?-.46:h.style===2?.6:.23;
 const pivot=steer*(pin+.73*late)-.147*ready+.09*sin(t*6.8)*side;
 const frame=h.dir+pivot*h.sign;
 const X=cos(frame)*h.sign,Z=-sin(frame)*h.sign,F=sin(frame),G=cos(frame);
 const slide=pin*.127+late*.095+.038*side*sin(7.4*t);
 const shift=(ready*.06-pin*.112+late*.097+side*.027*recoil);
 const travel=clamp(shift,-.122,.13)+rollOut*.161;
 const cx=h.x+F*slide+X*travel,cz=h.z+G*slide+Z*travel;
 h.cx=cx;h.cz=cz;
 const recoilZ=(.066*recoil+.022*strength)*side;
 const twist=.15*pin+.32*late;
 const A={
  x:press*(.108+.033*sin(t*11.6))+side*(-.135+twist*.104)+rev*side*.073,
  z:mix(-h.distance*.5,-.348,u)+side*(.159-.044*pin)+rise*(-.1)-recoilZ,
  yaw:press*(-.138+lean)+side*(.186+twist*.13)+.82*rev*side-.207*rollOut,
  roll:press*(.098+lean)+side*(-.274+.14*sin(t*9.8)+.084*alternate)+.055*follow*side-1.39*rev*side-.412*rollOut,
  pitch:-.296*(u-ready)+side*(.207+.105*sin(t*10.37)-.117*strength-.09*recoil)-.13*rev*side,
  height:.342+.041*(u-ready)-.076*side-.026*pin*(1-rise)+(.017*recoil-.034*back)*side-.024*rev*side
 };
 const rolling=h.style===1?.24:h.style===2?-.19:0;
 const B={
  x:press*(-.119)+side*(.092-.043*pin)+side*(.023*jitter),
  z:mix(h.distance*.5,.329,u)-side*(.156-.022*pin)+rise*.095+.023*recoil*side,
  yaw:PI+.13*press-side*(1.73-.062*pin+.092*sin(t*10.31))+.951*rev*side-.35*rollOut,
  roll:-.076*press+side*(1.726+rolling+.478*pin+.29*sin(t*10.76)+.138*strength-.121*back-.62*late-1.51*rev),
  pitch:-.511*(u-ready)+side*(-.188+.103*sin(t*10.13)+.045*jitter),
  height:.339+.055*(u-ready)-.149*side+.045*(pin-late)+.042*strength*side+.046*rev*side
 };
 // Roll the pelvis around the shoulder the forelegs have actually caught.
 // The hips tuck in, then the hind pads can reach the exposed ribs.
 const pivotB=B.yaw;
 const tuck=side*(1-rev)*(.344+.122*pin+.067*strength+.1*late-.039*back);
 B.yaw-=tuck;
 B.x+=(sin(pivotB)-sin(B.yaw))*.142;
 B.z+=(cos(pivotB)-cos(B.yaw))*.142;
 B.x+=side*(1-rev)*(.004+.021*strength);
 B.z-=side*(1-rev)*(.012+.015*late)*strength;
 for(const [c,v,role] of [[a,A,1],[b,B,-1]]){
  c.x=cx+X*v.x+F*v.z;c.z=cz+Z*v.x+G*v.z;
  c.face=frame+h.sign*v.yaw;c.heading=c.face;c.y=h.floor;
  c.pose={role,sign:h.sign,press,side,ready,rev,late,back,kick:strength,jitter:role<0?jitter:follow,recoil,rise,alternate,roll:v.roll*h.sign,
   pitch:v.pitch,height:v.height,phase:t,brace:pin-late,style:h.style};
 }
}
function floorSpace(x,z,floor){
 if(abs(x)>m.W-1.11||abs(z)>m.D-1.11)return false;
 for(let i=0;i<12;i++){
  const a=i*TAU/12;
  if(abs(m.surface(x+.81*sin(a),z+.81*cos(a),.095)-floor)>.095)return false
 }
 return true
}
function link(c,o){
 if(c.grip||o.grip||c.bindCd||o.bindCd||c.shield||o.shield||o.stagger||!c.ground||!o.ground||abs(c.y-o.y)>.052)return false;
 if(c.bot&&o.bot&&this.rand()>.19||c.bot&&!o.bot&&this.rand()>.51)return false;
 const x=(c.x+o.x)*.5,z=(c.z+o.z)*.5,floor=m.height(x,z);
 if(abs(c.y-floor)>.05||!floorSpace(x,z,floor))return false;
 const d=dist(c,o);if(d<.39||d>1.237)return false;
 const local=c===this.player||o===this.player;
 const style=(c.grips+o.grips*2+c.id+(this.tick<90?0:Math.floor(this.rand()*3)))%3;
 const h={a:c.id,b:o.id,x,z,cx:x,cz:z,dir:angle(o.x-c.x,o.z-c.z),floor,distance:d,sign:c.turn>0?-1:1,
  pressure:[0,0],pending:0,log:[-.14,-.14],style,t:0,at:0,burst:0,last:-.14,taps:0,decision:-1,need:c===this.player?(c.grips===0?0:1+(style===1?1:0)):2+(style===2?1:0),local};
 for(const cat of [c,o]){
  cat.grip=true;cat.grips++;cat.move=cat.walk=cat.vx=cat.vz=cat.vy=cat.kx=cat.kz=cat.iframe=cat.wind=cat.attack=cat.lock=cat.slam=cat.stagger=0;
  cat.spin=false;cat.focus=-1;cat.via=null
 }
 this.pairs.push(h);pose(this,h);this.emit('bind',{c,o,h});return true
}
function release(h,escape=false){
 const a=this.cats[h.a],b=this.cats[h.b];
 const idx=this.pairs.indexOf(h);
 if(idx<0)return;
 this.pairs.splice(idx,1);
 for(const c of [a,b]){
  c.pose=null;c.grip=false;c.ground=true;c.ready=.28;c.bindCd=c.bot?4.61:3.2;c.iframe=.36;c.think=0;
  c.y=m.surface(c.x,c.z,.21);c.move=0;c.bounce=.139;c.attack=0;c.wind=0;c.stagger=0
 }
 const win=h.decision===b.id?b:a,lose=win===a?b:a;
 const d=dist(win,lose)||.001,dx=(lose.x-win.x)/d,dz=(lose.z-win.z)/d;
 if(!escape){
  win.pins++;lose.iframe=0;win.charge=min(3,win.charge+1);
  this.hit(win,lose,dx,dz,'wrestle',true);win.ready=.209;win.iframe=.52;
  win.kx=-dx*1.89;win.kz=-dz*1.89;lose.retreat=1.66;
  if(win.charge>=3)this.emit('full',{c:win})
 }else{
  for(const c of [win,lose]){
   const k=c===win?-1:1;
   c.kx=dx*k*4.48;c.kz=dz*k*4.48;
   if(!c.bot){c.vy=4.95;c.ground=false;c.air=.001;c.coyote=0}
  }
  this.emit('escape',{c:a,o:b,h})
 }
}
function struggle(dt){
 for(let j=this.pairs.length-1;j>=0;j--){
  const h=this.pairs[j],a=this.cats[h.a],b=this.cats[h.b];h.t+=dt;
  const beats=rhythms[h.style];h.burst=max(0,h.burst-dt*7.2);
  if(this.controls){
   // Pressure is indexed by the two sides of this grapple, not by seat.
   for(let i=0;i<2;i++){
    const c=i?b:a,ctrl=this.controls[c.id];
    if(!ctrl){
     if(!a.bot||!b.bot)h.pressure[i]=max(h.pressure[i],min(2,Math.floor(h.t/.49)));
     continue
    }
    for(const q of ctrl.queue){
     if(q.action==='attack'&&h.t<1.229)h.pending|=1<<i;
     if(q.action==='jump'&&h.t<1.29)h.escape=true;
     if(q.action==='item'&&c.hand==='box'&&h.t<1.17){
      h.pressure[i]+=4;c.hand=null;c.casts++;c.used|=2;h.burst=1;
      this.emit('item',{c,kind:'box'})
     }
    }
    // Buffer a single fresh press per seat. A slow render frame may put
    // two evenly spaced inputs on adjacent bursts of fixed simulation steps.
    if((h.pending&(1<<i))&&h.t-h.log[i]>=.135&&h.t<1.229){
     h.pending&=~(1<<i);h.log[i]=h.t;h.pressure[i]++;h.burst=1;this.emit('strain',{c,h})
    }
    ctrl.queue.length=0
   }
  }else if(h.local){
   for(const q of this.queued){
    if(q.action==='attack'&&h.t<1.229)h.pending=1;
    if(q.action==='jump'&&h.t<1.29)h.escape=true;
    if(q.action==='item'&&this.player.hand==='box'&&h.t<1.17){
     this.player.hand=null;h.taps=4;h.burst=1;this.player.casts++;this.player.used|=2;
     this.emit('item',{c:this.player,kind:'box'})
    }
   }
   if(h.pending&&h.t-h.last>=.119&&h.t<1.229){
    h.pending=0;h.last=h.t;h.taps++;h.burst=1;this.emit('strain',{c:this.player,h})
   }
   this.queued.length=0
  }
  if(h.escape&&h.t>.28){this.release(h,true);continue}
  if(h.t>=1.229&&h.decision<0){
   if(this.controls&&(!a.bot||!b.bot))h.decision=h.pressure[0]>=h.pressure[1]?h.a:h.b;
   else if(!this.controls&&h.local)h.decision=h.taps>=h.need?this.player.id:a===this.player?h.b:h.a;
   else h.decision=this.rand()<.59?h.a:h.b
  }
  pose(this,h);
  if(h.at<beats.length&&h.t>=beats[h.at]){
   const thump=h.at===2||h.at===6||h.at===9;
   this.emit('scrap',{c:a,o:b,h,thump,beat:h.at});h.at++
  }
  if(h.t>=length)this.release(h)
 }
}
Object.assign(Match.prototype,{link,release,struggle});
Object.defineProperty(Match.prototype,'pair',{get(){return this.pairs.find(h=>h.local)}});
Object.assign(Paw,{wrestlePose:pose,wrestleLength:length,wrestleBeats:rhythms});
})();
