/* Translucent world-space combat effects. The two passes share the scene depth
   buffer, so a slash on another roof cannot draw through a wall. */
(function(){
'use strict';
const {clamp,TAU,mix,map:m,project,colors,dist}=Paw;
const {cos,sin,max,min,abs,PI}=Math;
const pads=[[7,-.05,.018,.108,.084],[10,.043,.018,.106,.084],[13,-.05,.018,-.128,.086],[16,.064,.02,-.156,.085],
 [0,0,.222,-.111,.222],[1,0,.219,.071,.259],[3,0,.346,.186,.191]];
const gold=0xffc132,cyan=0x28f6eb,red=0xff5240,warm=0xff9320,cream=0xfff4b6,white=0xffffff,sky=0x4db6ff;
const color=k=>parseInt(colors[k].slice(1),16);
class Effects{
 constructor(reduced=false){
  this.reduced=reduced;this.reset()
 }
 reset(){
  this.shake=0;this.twist=0;this.pulse=0;this.flash=0;this.hurt=0;
  this.events=[];this.parts=[];this.notes=[];this.t=0;this.combo=0;this.chain=0;this.dir=0
 }
 update(dt){
  this.t+=dt;
  this.twist*=Math.exp(-dt*21);this.shake=max(0,this.shake-dt*6);
  this.pulse*=Math.exp(-dt*12);this.hurt=max(0,this.hurt-dt*2.62);
  this.flash=max(0,this.flash-dt*8.4);this.combo=max(0,this.combo-dt);
  for(const arr of [this.parts,this.events,this.notes])for(let i=arr.length-1;i>=0;i--){
   const p=arr[i];p.age+=dt;if(p.age>=p.life){arr[i]=arr[arr.length-1];arr.pop()}
  }
 }
 kick(x,turn=1){
  if(this.reduced)return;
  this.shake=max(this.shake,x);this.pulse=max(this.pulse,x);this.twist=x*.038*turn
 }
 mark(type,c,life,s=1,col=gold,y=0,extra={}){
  const o={type,x:c.x,y:c.y+y,z:c.z,age:0,life,s,col,...extra};
  if(this.events.length<90)this.events.push(o);return o
 }
 num(c,text,col,size=1,y=1.08){
  if(this.notes.length>13)this.notes.shift();
  this.notes.push({x:c.x,y:c.y+y,z:c.z,age:0,life:.87,text,col,size})
 }
 debris(c,n,col,power=1,kind=0){
  const rnd=Math.random;
  if(this.reduced)n*=.47;
  for(let i=0;i<n&&this.parts.length<310;i++){
   const a=rnd()*TAU,v=(1.37+rnd()*5.04)*power;
   this.parts.push({x:c.x,y:c.y+.16+rnd()*.31,z:c.z,vx:sin(a)*v,vz:cos(a)*v,vy:(rnd()*4.5-.24)*power,
    age:0,life:.212+rnd()*.38,s:(.012+rnd()*.018)*power,col:i%4===0?white:i%4===1?gold:col,kind:kind||+(i%7===1)})
  }
 }
 event(k,d,g){
  const {c,o,kind,p,n,heavy,b}=d,hero=g.player,own=c===hero||o===hero;
  if(c&&!own&&dist(o||c,hero)>19)return;
  const a=c===hero?cyan:red;
  switch(k){
   case 'bind':
    this.events=this.events.filter(e=>e.type!=='swipe'||e.c!==c&&e.c!==o);
    this.debris(c,6,0xffdfac,.48,2);if(own)this.kick(.31,c.turn);
    break;
   case 'scrap': {
    const h=d.h,q={x:h.cx,y:h.floor-.16,z:h.cz};
    if(d.thump||own)this.debris(q,d.thump?10:4,0xffeac4,d.thump?.62:.46,2);
    if(d.thump)this.mark('ring',q,.194,.613,0xffe8b3,.185);
    if(own&&d.thump)this.kick(.21,c.turn);
    break;
   }
   case 'strain':if(own)this.kick(.13);break;
   case 'escape':this.debris(c,8,cream,.5,2);break;
   case 'swing':
    if(!d.air)this.mark('swipe',c,heavy?.399:.254,heavy?1.62:1.05,heavy?gold:a,.335,{c,heading:c.aim,turn:c.turn,spin:c.spin});
    if(c===hero&&heavy)this.kick(.27,c.turn);
    break;
   case 'guard':
    this.mark('ring',o,.43,1.74,sky,.049);this.mark('impact',o,.26,.83,sky,.33);
    this.debris(o,17,sky,.83);if(own)this.kick(.52);
    break;
   case 'hit':{
    const scale=kind==='wrestle'?.745:heavy?1.18:.84,col=heavy?warm:c===hero?gold:red;
    const hit={x:o.x-d.dx*.18,y:o.y,z:o.z-d.dz*.18};
    this.mark('impact',hit,.231,scale,col,.41,{dx:d.dx,dz:d.dz});
    this.mark('ring',o,heavy?.463:.286,heavy?2.52:1.07,col,.065);
    this.debris(hit,(heavy?34:19)*(own?1:.53),col,scale);
    this.debris(o,7,0xfbe5b8,scale*.74,2);
    if(own){
     this.kick(heavy?1.12:.712,c.turn);
     this.flash=this.reduced?0:heavy?1:.48;
     if(o===hero){this.hurt=1;this.dir=Math.atan2(c.x-hero.x,hero.z-c.z);if(d.stolen)this.num(c,'−'+d.stolen,'#ff796c',1.05,.89)}
     else{
      this.num(o,'+'+n,heavy?'#fff6ac':'#ffdf64',heavy?1.57:1.21,.91);
      if(c.chain>=2){this.combo=1.22;this.chain=c.chain}
     }
    }
    break
   }
   case 'item':
    if(kind==='tuna'){
     this.mark('ring',c,.54,3.72,sky,.055);
     this.mark('ring',c,.38,3.41,white,.133);
     this.mark('swipe',c,.39,2.17,sky,.39,{heading:c.aim,turn:c.turn,c,spin:true});
     this.debris(c,20,sky,1.19);if(own)this.kick(.88)
    }else if(kind==='ball'){
     this.mark('ring',c,.23,.83,red,.3);
     if(own)this.kick(.272)
    }else{
     const v=kind==='box'?gold:cyan;
     this.mark('ring',c,.41,1.14,v,.05);this.debris(c,11,v,.65);
    }
    break;
   case 'gain':
    this.mark('pickup',p,.26,.46,gold,.41);this.debris(p,n>=4?12:4,gold,.42);
    if(c===hero)this.num(p,'+'+n,'#ffe171',n>1?1.34:.94,.68);
    break;
   case 'take':
    this.mark('pickup',c,.47,.57,color(kind),.52);this.debris(c,11,color(kind),.69);
    break;
   case 'bounce':this.mark('impact',b,.17,.34,red);break;
   case 'touch':this.mark('ring',c,.297,.539,cream,.021);this.debris(c,4,cream,.32,2);break;
   case 'slam':
    this.mark('ring',c,.45,2.83,cyan,.062);this.mark('ring',c,.32,2.16,gold,.15);
    this.debris(c,31,0xfdf0ab,1.23);if(own)this.kick(.82);break;
   case 'jump':this.debris(c,5,cream,.27,2);break;
   case 'step':if(Math.random()<.65)this.debris(c,1,cream,.15,2);break;
   case 'full':this.mark('ring',c,.52,1.36,gold,.11);break
  }
 }
}
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec4 c;
layout(location=2) in vec2 uv;
uniform mat4 vp;
out vec4 color;
out vec2 tex;
void main(){gl_Position=vp*vec4(p,1.);color=c;tex=uv;}`;
const fs=`#version 300 es
precision highp float;
in vec4 color;
in vec2 tex;
out vec4 pixel;
void main(){float d=max(0.,1.-dot(tex,tex));pixel=vec4(color.rgb,color.a*d*d);}`;
class FxBuffer{
 constructor(gl){
  this.gl=gl;this.p=Paw.program(gl,vs,fs,['vp']);
  this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
  this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  this.data=new Float32Array(9*46080);gl.bufferData(gl.ARRAY_BUFFER,this.data.byteLength,gl.DYNAMIC_DRAW);
  for(const [i,n,b] of [[0,3,0],[1,4,3],[2,2,7]]){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,b*4)
  }
 }
 vertex(x,y,z,c,a,u=0,v=0){
  const f=this.data,i=this.k;
  f[i]=x;f[i+1]=y;f[i+2]=z;f[i+3]=(c>>16)/255;f[i+4]=(c>>8&255)/255;f[i+5]=(c&255)/255;f[i+6]=a;f[i+7]=u;f[i+8]=v;this.k+=9
 }
 quad(a,b,c,d,col,alpha){
  this.vertex(...a,col,alpha);this.vertex(...b,col,alpha);this.vertex(...c,col,alpha);
  this.vertex(...a,col,alpha);this.vertex(...c,col,alpha);this.vertex(...d,col,alpha)
 }
 blob(x,y,z,w,h,c,a,horizontal=false){
  const {R,U}=this.cam;
  const vert=(s,t)=>this.vertex(x+(horizontal?w*s:R[0]*s*w+U[0]*t*h),y+(horizontal?0:U[1]*t*h),z+(horizontal?h*t:R[2]*s*w+U[2]*t*h),c,a,s,t);
  vert(-1,-1);vert(1,-1);vert(1,1);vert(-1,-1);vert(1,1);vert(-1,1)
 }
 ring(x,y,z,r,w,c,alpha,n=28,a=0,span=TAU){
  let lastX=cos(a),lastZ=sin(a);
  for(let i=1;i<=n;i++){
   const t=a+span*i/n,dx=cos(t),dz=sin(t);
   this.vertex(x+r*lastX,y,z+r*lastZ,c,alpha);this.vertex(x+r*dx,y,z+r*dz,c,alpha);
   this.vertex(x+(r-w)*lastX,y,z+(r-w)*lastZ,c,alpha);
   this.vertex(x+(r-w)*lastX,y,z+(r-w)*lastZ,c,alpha);
   this.vertex(x+r*dx,y,z+r*dz,c,alpha);this.vertex(x+(r-w)*dx,y,z+(r-w)*dz,c,alpha);
   lastX=dx;lastZ=dz
  }
 }
 line(x,y,z,bx,by,bz,width,col,alpha){
  const f=this.cam.F,dx=bx-x,dy=by-y,dz=bz-z;
  let u=f[1]*dz-f[2]*dy,v=f[2]*dx-f[0]*dz,w=f[0]*dy-f[1]*dx;
  const t=width/(Math.hypot(u,v,w)||1);u*=t;v*=t;w*=t;
  this.vertex(x-u,y-v,z-w,col,alpha);this.vertex(x+u,y+v,z+w,col,alpha);this.vertex(bx,by,bz,col,alpha*.56)
 }
 flush(add){
  if(!this.k)return;
  const gl=this.gl;
  gl.blendFunc(gl.SRC_ALPHA,add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  const end=Math.min(this.data.length,this.k);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data,0,end);gl.drawArrays(gl.TRIANGLES,0,end/9);this.k=0
 }
 slash(e,u){
  const s=e.s,a=e.heading,t=e.turn,r=e.spin?TAU:2.36;
  const origin=e.c;
  const f=clamp(u*1.6,0,1),start=clamp((u-.31)*1.46,0,.999);
  const x=mix(e.x,origin.x,.72),y=mix(e.y,origin.y+.306,.65),z=mix(e.z,origin.z,.72);
  for(let j=-1;j<=1;j++){
   const n=e.spin?26:17,offset=j*.11,len=e.spin?1.19:1;
   let left,right;
   for(let i=0;i<=n;i++){
    const k=i/n,step=start+(f-start)*k,theta=a+t*((step-.5)*r+j*.063);
    const l=(s+offset)*(.78+.25*sin(step*PI))*len;
    const h=y+j*.082+(e.spin?sin(theta*2)*.07:(.54-step)*.472)+.045;
    const width=(.032+.072*sin(k*PI))*(1-u*.7)*(j===0?1:.64);
    const dx=sin(theta),dz=cos(theta);
    const head=[x+dx*l,h,z+dz*l],tail=[x+dx*(l-width),h-width*.47,z+dz*(l-width)];
    if(i)this.quad(left,head,tail,right,j===0?white:e.col,Math.min(1,(1-u)*2.7)*(.42+.58*k));
    left=head;right=tail
   }
  }
 }
 burst(e,u){
  const {R,U,F}=this.cam,{x,y,z,col}=e,q=e.s*(.34+.93*Math.sqrt(u)),alpha=1-u;
  this.blob(x,y,z,q*.646,q*.607,col,alpha*.43);
  this.blob(x,y,z,q*.273,q*.257,white,alpha*.83);
  for(let j=0;j<13;j++){
   const a=j*TAU/13+.21,dx=cos(a)*R[0]+sin(a)*U[0],dy=sin(a)*U[1],dz=cos(a)*R[2]+sin(a)*U[2];
   const r=q*(.34+.53*(.5+.5*sin(j*13.716)))*(j%4===0?1.33:.83),b=r*(.17+.79*u);
   this.line(x+dx*b-F[0]*.04,y+dy*b-F[1]*.04,z+dz*b-F[2]*.04,x+dx*r,y+dy*r,z+dz*r,q*.039*alpha,j%3===0?white:col,alpha)
  }
 }
 whiskers(c,cats){
  const m=cats.matrices[c.id],f=cats.frames[c.id],q=c.pose,F=this.cam.F;
  const scale=Paw.traits(c)[0]===2?1.08:1;
  const root=Paw.anchor(m,f,3,.006,.323,.25);
  const px=project(this.cam,...root).s;
  const guard=q?q.press:clamp((c.stagger||0)*2.41+(c.wind||0)*2,0,1);
  const twitch=q?.jitter||0,tug=q?.recoil||0;
  // Tangent ribbons retain a tapered, continuous outline as the head turns.
  for(const s of [-1,1])for(let i=0;i<6;i++){
   let last,l0,l1,opacity;
   const fold=clamp(guard*(.725+sin(.62*i)*.148)+twitch*.114,0,1);
   for(let j=0;j<=5;j++){
    const t=j*.2,tt=t*t,spread=t*(.072+.018*sin(i*7))*scale*(1-.281*fold);
    const x=.006+s*(.02*scale+spread);
    const y=.319+.00147*i+(.00794*(i-2)-.004*fold)*t-.011*tt+.0048*tt*(twitch+tug*s);
    const z=.253+.0036*sin(i*4)+.011*t-.037*tt-.037*t*fold+.006*tt*tug;
    const p=Paw.anchor(m,f,3,x,y,z);
    if(q)p[1]=max(c.y+.003,p[1]);
    if(j){
     const dx=p[0]-last[0],dy=p[1]-last[1],dz=p[2]-last[2];
     const a=F[1]*dz-F[2]*dy,b=F[2]*dx-F[0]*dz,d=F[0]*dy-F[1]*dx;
     const half=max(.41/px,.000449),inv=half/(Math.hypot(a,b,d)||1);
     const du=a*inv,dv=b*inv,dw=d*inv;
     const alpha=clamp(.000609/half,.135,.775)*(1-.69*t)*(1-.27*fold);
     if(!l0){
      l0=[last[0]-du,last[1]-dv,last[2]-dw];
      l1=[last[0]+du,last[1]+dv,last[2]+dw];opacity=alpha
     }
     const taper=1-.404*t,du2=du*taper,dv2=dv*taper,dw2=dw*taper;
     const p0=[p[0]-du2,p[1]-dv2,p[2]-dw2],p1=[p[0]+du2,p[1]+dv2,p[2]+dw2];
     const col=0xfff6e4;
     this.vertex(...l0,col,opacity);this.vertex(...l1,col,opacity);this.vertex(...p1,col,alpha);
     this.vertex(...l0,col,opacity);this.vertex(...p1,col,alpha);this.vertex(...p0,col,alpha);
     l0=p0;l1=p1;opacity=alpha
    }
    last=p
   }
  }
 }
 draw(g,cam,t,fx,cats){
  const gl=this.gl;this.cam=cam;this.k=0;
  gl.useProgram(this.p.pr);gl.uniformMatrix4fv(this.p.vp,false,cam.vp);gl.bindVertexArray(this.vao);
  gl.enable(gl.BLEND);gl.depthMask(false);gl.disable(gl.CULL_FACE);
  const relevant=(v,d=15,r=1.45)=>{
   const p=project(cam,v.x,v.y+.3,v.z);
   return p.d>.03&&p.d<d&&p.x>-r*p.s&&p.x<cam.w+r*p.s&&p.y>-r*p.s&&p.y<cam.h+r*p.s
  };
  const pickups=g.pickups.filter(p=>!p.cd&&relevant(p,17,.78));
  for(const p of pickups)this.blob(p.x,p.y+.015,p.z,p.value?.289:.401,p.value?.221:.41,0x211626,.31,true);
  for(const c of g.cats){
   if(!relevant(c))continue;
   const floor=m.surface(c.x,c.z,.21)+.016;
   const slope=m.slope(c.x,c.z,floor-.016);
   this.blob(c.x,floor,c.z,.474,.484,0x181021,.52/(1+max(0,c.y-floor)*3),true);
   const profile=project(cam,c.x,c.y+.357,c.z);
   if(profile.s>147&&c.y-floor<.21&&(c.pose||!c.id||profile.d>1.25)&&Math.abs(cats.frames[c.id][0]-c.x)<.066&&Math.abs(cats.frames[c.id][2]-c.z)<.066){
    const mat=cats.matrices[c.id],fr=cats.frames[c.id];
    for(const [bone,u,h,v,r] of pads){
     const point=Paw.anchor(mat,fr,bone,u,h,v);
     const footFloor=floor+slope[0]*(point[0]-c.x)+slope[1]*(point[2]-c.z);
     const weight=clamp((bone<4?.292:.147)-(point[1]-footFloor),0,.182);
     if(weight>.007)this.blob(point[0],footFloor+.005,point[2],r,r,0x140e1e,weight*(bone<4?2.235:4.37),true)
    }
   }
   if(profile.s>143&&profile.d>.22&&(c.pose||c===g.player||profile.d>1.25))this.whiskers(c,cats);
   if(c.wind)this.ring(c.x,floor+.02,c.z,.66,.035,red,.85);
   if(c.shield)this.blob(c.x,c.y+.36,c.z,.65,.65,sky,.12)
  }
  this.flush(false);
  for(const p of pickups){
   const a=t+p.id*1.727,y=p.y+(p.value?.415:.537)+.067*sin(a*2.5),col=color(p.type);
   if(p.type==='fish'){
    this.blob(p.x,y,p.z,.235,.231,gold,.3);
    if(sin(a*4.37)>.68)this.blob(p.x+.079,y+.101,p.z,.038,.054,cream,.966)
   }else{
    this.blob(p.x,p.y+.021,p.z,.58,.58,col,.47,true);
    this.blob(p.x,y,p.z,.435,.426,col,.34);
    this.ring(p.x,p.y+.035,p.z,.378,.034,col,.94,21);
    for(const j of [-1,1]){
     this.ring(p.x,p.y+.038,p.z,.467,.019,col,.81,7,t*1.86+j*PI*.5,1.8);
     this.blob(p.x+sin(a*1.91)*.308*j,p.y+.15+.59*((a+j*.28+1)%1),p.z+cos(a*1.91)*.308*j,.031,.075,col,.98)
    }
   }
  }
  for(const c of g.cats){
   if(!relevant(c))continue;
   const {x,y,z}=c;
   if(c.wind){
    this.blob(x,y+.52,z,.5,.47,red,.46);this.ring(x,y+.051,z,1.22,.041,red,.76,18,-c.face+PI*.5-.93,1.86)
   }
   if(c.shield||c.mint||c.charge>=3){
    const col=c.shield?sky:c.mint?cyan:gold;
    this.ring(x,y+.045,z,.528,.034,col,.84);
    for(let j=0;j<6;j++){
     const u=t*3.52+j*TAU/6,k=c.shield?.62:.457;
     this.blob(x+sin(u)*k,y+.4+cos(2*u)*.28,z+cos(u)*k,.045,.091,col,.91)
    }
    if(c.shield)for(const a of [-1,1])this.ring(x,y+.39+a*.125,z,.558,.024,col,.8,23,t*3+a*1.571,2.45)
   }
  }
  for(const b of g.balls){
   this.blob(b.x,b.y,b.z,.55,.53,red,.47);
   let q=[b.x,b.y,b.z];
   b.trail.forEach((v,i)=>{this.line(...q,...v,.19-i*.019,red,.72-i*.073);this.blob(...v,.29-i*.024,.29-i*.024,warm,.25);q=v})
  }
  for(const e of fx.events){
   if(!relevant(e,17,3.2))continue;
   const u=e.age/e.life,l=1-u;
   if(e.type==='impact')this.burst(e,u);
   if(e.type==='swipe')this.slash(e,u);
   if(e.type==='ring'){
    const r=e.s*(1-l*l*.89);
    this.ring(e.x,e.y,e.z,r,min(r,.021+.087*l),e.col,l*.95,41);
    if(e.s>1)this.ring(e.x,e.y+.118*l,e.z,r*.894,.031,e.col,l*.68,33)
   }
   if(e.type==='pickup'){this.blob(e.x,e.y+u*.361,e.z,e.s*l,e.s,e.col,l*.79)}
  }
  for(const p of fx.parts){
   const a=p.age,u=a/p.life,l=1-u,k=(1-Math.exp(-4*a))*.25;
   const x=p.x+k*p.vx,z=p.z+k*p.vz,y=p.y+a*p.vy-6.55*a*a;
   if(y<p.y-1.61)continue;
   if(p.kind===1)this.blob(x,y,z,p.s*l*3.5,p.s*l*3.5,p.col,l*.94);
   else if(p.kind===2)this.blob(x,y,z,p.s*(2+u*6),p.s*(2+u*6),0xdab481,l*.29);
   else{
    const f=Math.exp(-3*a)*.042;
    this.line(x,y,z,x+p.vx*f,y+(p.vy-12*a)*f,z+p.vz*f,p.s*(l+.3),p.col,min(1,l*2.3))
   }
  }
  this.flush(true);gl.disable(gl.BLEND);gl.depthMask(true)
 }
}
Object.assign(Paw,{Effects,FxBuffer});
})();
