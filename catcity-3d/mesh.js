/* Procedural city kit and low-poly play objects. Geometry is compiled once into
   indexed meshes. Each vertex carries position, world normal, UV, material, tint. */
(function(){
'use strict';
const {TAU,clamp,map:m,rng}=Paw;
const {cos,sin,hypot,abs,PI,max,min}=Math;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const k=1/(hypot(...a)||1);return a.map(v=>v*k)};
const plus=(a,d,k=1)=>[a[0]+d[0]*k,a[1]+d[1]*k,a[2]+d[2]*k];
const tiles=[1,3.24,2.87,2.13,2.9,3.81,4,1,1,1,1,1];
const cols=new Map();
function rgb(c){
 if(typeof c!=='number')return c;
 if(!cols.has(c))cols.set(c,[(c>>16)/255,((c>>8)&255)/255,(c&255)/255]);
 return cols.get(c)
}
class Mesh{
 constructor(size=2048){
  this.v=new Float32Array(size*12);this.i=new Uint32Array(size*2);
  this.n=0;this.count=0;this.at()
 }
 at(x=0,y=0,z=0,a=0){
  this.x=x;this.y=y;this.z=z;this.co=cos(a);this.si=sin(a);return this
 }
 vertex(p,n,u,v,m,c){
  const a=this.n*12;
  if(a>=this.v.length){const b=new Float32Array(a*2);b.set(this.v);this.v=b}
  const r=this.v,x=this.co,z=this.si;
  r[a]=this.x+x*p[0]+z*p[2];r[a+1]=this.y+p[1];r[a+2]=this.z+x*p[2]-z*p[0];
  r[a+3]=x*n[0]+z*n[2];r[a+4]=n[1];r[a+5]=x*n[2]-z*n[0];
  r[a+6]=u;r[a+7]=v;r[a+8]=m;r[a+9]=c[0];r[a+10]=c[1];r[a+11]=c[2];return this.n++
 }
 tri(a,b,c){
  if(this.count+3>=this.i.length){const t=new Uint32Array(this.i.length*2);t.set(this.i);this.i=t}
  this.i[this.count++]=a;this.i[this.count++]=b;this.i[this.count++]=c
 }
 face(a,b,c,d,color,mat=0,u=1,v=1,normal=null,s=0,t=0){
  const h=normal||norm(cross(sub(b,a),sub(c,a))),co=rgb(color);
  const i=this.vertex(a,h,s,t+v,mat,co);
  this.vertex(b,h,s+u,t+v,mat,co);this.vertex(c,h,s+u,t,mat,co);this.tri(i,i+1,i+2);
  if(d){this.vertex(d,h,s,t,mat,co);this.tri(i,i+2,i+3)}
 }
 box(x,y,z,w,h,d,c,mat=0,k=tiles[mat]||1,sides=63){
  const l=x-w*.5,r=l+w,b=y-h*.5,t=b+h,u=z-d*.5,v=u+d;
  const X=w/k,Y=h/k,Z=d/k;
  const a=[l,b,v],e=[r,b,v],f=[r,t,v],g=[l,t,v],j=[r,b,u],n=[l,b,u],p=[l,t,u],q=[r,t,u];
  if(sides&1)this.face(a,e,f,g,c,mat,X,Y,[0,0,1]);
  if(sides&2)this.face(j,n,p,q,c,mat,X,Y,[0,0,-1]);
  if(sides&4)this.face(e,j,q,f,c,mat,Z,Y,[1,0,0]);
  if(sides&8)this.face(n,a,g,p,c,mat,Z,Y,[-1,0,0]);
  if(sides&16)this.face(g,f,q,p,c,mat,X,Z,[0,1,0]);
  if(sides&32)this.face(n,j,e,a,c,mat,X,Z,[0,-1,0]);
  return this
 }
 tube(a,b,r1,r2,c,n=10,mat=0,cap=true){
  const up=norm(sub(b,a)),x=norm(cross(abs(up[1])>.92?[0,0,1]:[0,1,0],up)),y=cross(up,x);
  const col=rgb(c),sl=(r1-r2)/(hypot(...sub(b,a))||1),nv=norm(up),dn=nv.map(v=>-v);
  let pa,pb;
  for(let i=0;i<=n;i++){
   const theta=TAU*i/n,v=plus(x.map(k=>k*cos(theta)),y,sin(theta)),unit=norm(plus(v,up,sl));
   const pt=plus(a,v,r1),qt=plus(b,v,r2);
   const k=this.vertex(pt,unit,i/n,1,mat,col);this.vertex(qt,unit,i/n,0,mat,col);
   if(i){this.tri(pa,k,pb);this.tri(k,k+1,pb)}
   pa=k;pb=k+1
  }
  if(cap){
   for(const [p,r,nr,dir] of [[a,r1,dn,-1],[b,r2,nv,1]]){
    if(r<.001)continue;
    const k=this.n;
    for(let i=0;i<n;i++){
     const t=TAU*i*dir/n;
     this.vertex(plus(plus(p,x,cos(t)*r),y,sin(t)*r),nr,.5+.5*cos(t),.5+.5*sin(t),mat,col);
     if(i>=2)this.tri(k,k+i-1,k+i)
    }
   }
  }
  return this
 }
 cyl(x,y,z,r,h,c,n=12,r2=r,mat=0){return this.tube([x,y,z],[x,y+h,z],r,r2,c,n,mat)}
 orb(x,y,z,w,h,d,c,mat=0,lat=6,lon=12){
  const co=rgb(c);
  for(let i=0;i<=lat;i++){
   const a=PI*i/lat,r=sin(a),v=cos(a);
   for(let j=0;j<=lon;j++){
    const t=j*TAU/lon,u=r*cos(t),s=r*sin(t);
    const k=this.vertex([x+u*w,y+v*h,z+s*d],norm([u/w,v/h,s/d]),j/lon,i/lat,mat,co);
    if(i&&j){const b=k-lon-1;this.tri(b-1,b,k);this.tri(b-1,k,k-1)}
   }
  }
  return this
 }
 ring(x,y,z,r,t,c,mat=8,n=24){
  for(let i=0;i<n;i++){
   const a=i*TAU/n,b=(i+1)*TAU/n,p=(r,t)=>[x+r*cos(t),y,z+r*sin(t)];
   this.face(p(r-t,a),p(r-t,b),p(r,b),p(r,a),c,mat)
  }
 }
}
function pickups(){
 const out={};
 for(const kind of ['gold','fish','tuna']){
  const q=out[kind]=new Mesh(480),gold=kind!=='tuna',col=gold?0xffb31c:0x4cabda;
  q.orb(.034,0,0,.204,.113,.079,col,12,6,14);
  q.orb(.058,-.033,0,.158,.077,.082,gold?0xffe489:0xe1ffff,12,5,13);
  for(const s of [-1,1]){
   q.face([-.12,0,0],[-.261,.106,.026*s],[-.231,0,.03*s],[-.261,-.099,.026*s],col,12,1,1,[0,.2,s]);
   q.orb(.155,.023,s*.058,.023,.024,.013,0x281c1c,0,4,7);
   q.orb(.16,.032,s*.068,.008,.008,.006,0xffffff,8,3,6);
   q.face([.005,.068,.04*s],[-.108,.171,.016*s],[-.153,.053,.019*s],null,col,12,1,1,[0,.6,s]);
   q.face([.065,.014,.081*s],[-.047,-.004,.107*s],[-.083,.049,.068*s],null,gold?0xf98a12:0x0d618a,12,1,1,[0,.6,s]);
  }
  if(kind==='gold')for(let i=-1;i<=1;i++)q.cyl(i*.066,.129,0,.04,.057+(i===0?.037:0),0xffdb52,5,.004,8);
  if(!gold){q.box(-.36,0,0,.35,.063,.067,0x734631,3);q.box(-.5,0,0,.054,.091,.095,0xffd264,12)}
 }
 let q=out.ball=new Mesh();
 q.orb(0,0,0,.21,.21,.21,0xe82c3b,12,9,14);
 for(let j=0;j<7;j++){
  const a=j*1.9,r=.213,h=(j-3)*.04;
  q.at(0,0,0,a);
  let last;
  for(let i=0;i<=16;i++){
   const u=i*TAU/16,p=[cos(u)*Math.sqrt(r*r-h*h),sin(u)*Math.sqrt(r*r-h*h),h];
   if(i)q.tube(last,p,.009,.009,j%2?0xff8d80:0xffb995,4,12,false);last=p
  }
 }
 q.at().tube([.13,-.14,.03],[.29,-.2,.12],.016,.01,0xdd2636,6);
 q=out.box=new Mesh();
 q.box(0,0,0,.41,.34,.37,0xd29256,12);
 q.box(0,.154,0,.112,.046,.38,0xffdf98,12);
 for(const s of [-1,1]){
  q.box(0,.085,s*.188,.112,.14,.008,0xffdf98,12);
  q.orb(0,-.022,.19*s,.063,.061,.014,0x6b3e2c,0,4,9);
  for(const j of [-1,1])q.orb(j*.064,.043,.19*s,.024,.027,.014,0x6b3e2c,0,4,8);
 }
 q=out.mint=new Mesh();
 q.cyl(0,-.218,0,.113,.061,0x26b28b,12,.15,12);
 q.cyl(0,-.16,0,.15,.224,0x18ce95,12,.14,12);
 q.cyl(0,.063,0,.14,.069,0x86ffd7,12,.073,12);q.cyl(0,.129,0,.081,.067,0xe9dd9f,12,.077,12);
 q.cyl(0,-.1,0,.154,.115,0xfff5d0,12,.154,12);
 for(let i=0;i<5;i++){
  q.at(0,0,0,i*TAU/5);
  q.face([0,.119,0],[.068,.226,.054],[0,.281,.147],[-.068,.226,.054],i%2?0x25ee74:0x74fa4b,12,1,1,[0,.65,.77])
 }
 return out
}
const grey=0xa9acb3,metal=0x596670,iron=0x343e48,trim=0xe5ddd1,coral=0xe45e40,blue=0x388f9b,cream=0xf2e8ce,black=0x202530;
function architecture(q){
 const rnd=rng(192731);
 for(const o of m.decks){
  const side=[0xcebfaa,0xbbb7a6,0xd6b4a1,0xc5bba9,0xcec8b9][o.id];
  const c=[[1.11,1.12,1.15],[.85,.99,.91],[1.15,.95,.9],[.85,.91,1.03],[1.13,1.105,1.02]][o.id];
  q.box(o.x,o.y*.5-5.12,o.z,o.w,10.22+o.y,o.d,side,5,3.2,15);
  q.box(o.x,o.y-.071,o.z,o.w,.132,o.d,0x605e65,5,3.62,15);
  q.box(o.x,o.y-.002,o.z,o.w,.004,o.d,c,1,3.35,16);
  for(let i=o.l+3;i<o.r;i+=3)q.box(i,o.y+.001,o.z,.012,.002,o.d,0x8c837d,0,1,16);
  for(let j=o.b+3;j<o.t;j+=3)q.box(o.x,o.y+.0015,j,o.w,.002,.013,0x928681,0,1,16);
  for(const s of [-1,1]){
   const z=o.z+s*(o.d*.5-.16);
   q.box(o.x,o.y+.002,z,o.w,.004,.054,0xd6c7a6,0,1,16)
  }
 }
 for(const r of m.ramps){
  const axis=r.axis==='x',len=axis?r.w:r.d,w=axis?r.d:r.w,h=r.high-r.low;
  q.at(r.x,r.low,r.z,axis?-r.dir*PI/2:r.dir<0?0:PI);
  const a=-w*.5,b=w*.5,u=len*.5;
  const top=(x,z)=>[x,.007+h*(.5-z/len),z];
  q.face(top(a,u),top(b,u),top(b,-u),top(a,-u),[1.05,.95,.83],3,w/1.68,len/1.68);
  for(const s of [-1,1]){
   const x=(w/2-.062)*s;
   q.face([s*w/2,.003,u],[s*w/2,.003,-u],[s*w/2,h,-u],null,metal,5,1,1,[s,0,0]);
   q.tube(top(x,u),top(x,-u),.044,.044,0xe5b844,6);
  }
  for(let i=0;i<len/.32;i++){
   const z=u-.32*i;const y=h*(.5-z/len);
   q.box(0,y+.013,z,w-.21,.026,.028,0x926844)
  }
  q.at()
 }
 // Continuous parapets follow the terrace heights. Their gaps and bright coping mark safe edges.
 function edge(x,z,w,an,y,variant=0){
  q.at(x,y,z,an).box(0,.163,0,w,.338,.244,0xb4b0a9,5).box(0,.346,0,w,.049,.283,trim);
  for(let k=-w/2+.13;k<w/2;k+=2.1)q.box(k,.24,0,.161,.48,.305,grey,5);
  if(variant){
   for(let k=-w/2+.08;k<w/2;k+=2.1)q.cyl(k,.332,0,.032,.686,metal,6);
   for(const h of [.617,1.03])q.box(0,h,0,w,.041,.042,metal);
  }
  q.at()
 }
 for(const s of [-1,1]){
  edge(s*20.91,-12.5,11,PI/2,1.65,1);edge(s*20.91,1,16,PI/2,s>0?1.02:.72,1);
  edge(s*20.91,13.5,9,PI/2,.62)
 }
 edge(0,-17.92,42,0,1.65);edge(0,17.92,42,0,.62,1);
 // Sun bleached lines and drainage channels.
 for(const side of [-1,1]){
  const x=side*5.65;
  for(const z of [-2.9,4.49])q.box(x,.004,z,.045,.004,5.39,0xe5d7be,0,1,16);
  for(let i=0;i<12;i++)q.box(x*.93,.005,i*.94-4.99,.16,.003,.43,0xdec397,0,1,16);
  for(const z of [2.1,-4.28,7.73]){
   q.box(x*.89,.008,z,.366,.01,.424,0x4e5255);
   for(let i=0;i<7;i++)q.box(x*.89,.019,z-.187+i*.062,.329,.019,.021,0x929290)
  }
 }
 // Arc of string lights at roof height.
 for(const z of [-7.28,8.89]){
  for(const s of [-1,1]){
   q.cyl(s*8.12,m.height(s*8.1,z),z,.049,4.25-m.height(s*8.1,z),iron,8);
   q.cyl(s*8.12,4.24,z,.064,.063,metal,8)
  }
  let last;
  for(let i=0;i<=26;i++){
   const p=[(i-13)*.625,4.15-.83*sin(i*PI/26),z+.034*sin(i*.5)];
   if(i)q.tube(last,p,.013,.013,iron,4,0,false);last=p;
   if(i%2===1){
    q.cyl(p[0],p[1]-.098,p[2],.024,.099,iron,5);
    q.orb(p[0],p[1]-.146,p[2],.057,.072,.057,0xffda89,8,4,6)
   }
  }
 }
}
function detail(q){
 const rnd=rng(3874);
 function leaves(x,y,z,r,h,k,count){
  const palette=[0x417745,0x5a994d,0x719944,0x8aa951,0x568b4f,0x437d5a,0x316655];
  for(let i=0;i<count;i++){
   const a=TAU*(i*.618+(.16*rnd())),s=sin(a),c=cos(a),len=r*(.42+.73*rnd()),w=r*(.11+.18*rnd()),l=h*(.35+.75*rnd());
   const base=[x,y,z],p=[x+s*len*.64-c*w,y+l*.79,z+c*len*.64+s*w],v=[x+s*len*.64+c*w,y+l*.79,z+c*len*.64-s*w];
   const t=[x+s*len,y+l*(.88+rnd()*.52),z+c*len],mid=[x+s*len*.55,y+l*.95,z+c*len*.55];
   const col=palette[(i+k)%7];
   q.face(base,p,t,mid,col,0,1,1,norm([s-.3*c,.63,c+.3*s]));
   q.face(base,mid,t,v,palette[(i+k+2)%7],0,1,1,norm([s+.3*c,.62,c-.3*s]));
   if(i%6===1&&k!==2){
    const clr=[0xff9b51,0xe96479,0xffc92b][k];
    q.orb(t[0],t[1]+.029,t[2],.077,.056,.077,clr,0,3,5)
   }
  }
 }
 for(const o of m.props){
  const {w,h,d,base,variant:v}=o,hw=w*.5,hd=d*.5;
  q.at(o.x,base,o.z);
  const accent=[coral,blue,0xc46f41,0xe3aa3c][v];
  switch(o.k){
   case 'ac': {
    const y=h*.54,rx=-w*.115,rr=h*.354;
    q.box(0,h*.523,0,w,h*.91,d,0xece8dd,5,2.1);
    q.box(0,h-.018,0,w+.043,.045,d+.071,0xd8d5cc);
    q.box(rx,y,hd+.014,w*.655,h*.808,.031,0xc8c6be);
    const circle=(r,a,b,c)=>q.tube([rx,y,hd+a],[rx,y,hd+b],r,r,c,26);
    circle(rr+.031,.021,.044,0x9b9d99);circle(rr,.043,.051,0x232a31);
    for(let k=0;k<5;k++){
     const a=k*TAU/5,p=(l,f)=>[rx+l*cos(a+f),y+l*sin(a+f),hd+.055];
     q.face(p(.01,0),p(rr*.9,.18),p(rr*.834,.77),p(.05,.8),0x545d64,0,1,1,[0,0,1])
    }
    for(let j=-9;j<=9;j++){
     const dy=j*.101*rr;
     q.box(rx,y+dy,hd+.082,2*Math.sqrt(rr*rr-dy*dy),.013,.014,0xb5bbb9,0,1,17)
    }
    for(let j=-3;j<=3;j++){
     const dx=j*.257*rr;
     q.box(rx+dx,y,hd+.088,.011,2*Math.sqrt(rr*rr-dx*dx),.015,grey,0,1,5)
    }
    circle(rr*.17,.084,.109,0x868b89);
    for(let k=0;k<9;k++)q.box(hw*.781,h*(.186+k*.045),hd+.008,w*.126,.015,.023,0x767c7d);
    q.box(hw*.755,h*.837,hd+.009,w*.168,.079,.026,0x37798b);
    for(const s of [-1,1]){
     q.box(s*hw*.67,.04,0,.137,.08,d+.13,metal);
     q.box(s*(hw+.006),h*.4,0,.016,.44*h,d*.71,0x656e74);
     for(let j=-3;j<=3;j++)q.box(s*(hw+.019),h*.4,d*j*.093,.026,h*.49,.028,0xcaccca)
    }
    break
   }
   case 'crate':{
    q.box(0,h*.5,0,w,h,d,v?0xbe8856:0xcf9b66,5,3.8);
    q.box(0,h*.64,0,w+.008,.024,d+.009,0x96613c);
    q.box(0,h+.004,0,w+.012,.021,d+.01,v?0xbc865a:0xd5a975);
    q.box(0,h+.019,0,.129,.012,d+.035,0xf0d2a0);q.box(0,h+.022,0,w+.022,.008,.062,0xd6b485);
    for(const s of [-1,1]){
     q.box(0,h-.083,s*(hd+.013),.129,.183,.014,0xe1bd89);
     q.box(-w*.27,h*.49,s*(hd+.007),w*.293,h*.196,.012,0xeee4cc);
     for(let j=0;j<7;j++)q.box(w*(-.35+j*.024),h*.49,s*(hd+.016),.007,h*.103,.007,0x4c4a43);
     q.box(s*(hw+.006),h*.74,0,.013,h*.069,d*.21,0x513327)
    }
    break
   }
   case 'pots':{
    q.box(0,h*.45,0,w*.972,h*.9,d*.978,v===2?0x688082:0xb16343,5);
    q.box(0,h*.901,0,w,h*.19,d,v===2?0xa4aa9b:0xd8835b);
    q.box(0,h,0,w-.12,.014,d-.12,0x4d3826);
    const count=Math.max(w,d)>.95?Math.max(3,Math.floor(max(w,d)*2.1)):2;
    for(let i=0;i<count;i++)leaves(w>d?(i+.5-count/2)*w/count:.08,h,w>d?.08*(rnd()-.5):(i+.5-count/2)*d/count,.27+rnd()*.204,.28+rnd()*.41,v,10);
    break
   }
   case 'tree':{
    q.cyl(0,0,0,w*.363,h,0xa75539,12,w*.5,5);
    q.cyl(0,h-.154,0,w*.519,.126,0xd27a50,12);
    q.cyl(0,h-.031,0,w*.474,.049,0x573b2a,12);
    q.cyl(0,h,0,.106,1.86,0x79503a,8,.056,3);
    for(let j=0;j<7;j++){
     const a=j*TAU/7,x=sin(a)*.58,z=cos(a)*.58,y=h+1.52+.5*rnd();
     q.tube([0,h+.53,z*.14],[x,y,z],.057,.031,0x865839,5);
     q.orb(x,y,z,.67,.66,.62,j%2?0x608342:0x538247,0,4,7);
     leaves(x,y,z,.84,.67,2,14)
    }
    leaves(0,h+1.81,0,.86,1.17,2,28);break
   }
   case 'vent': {
    q.box(0,h*.465,0,w,h*.93,d,0x939b9c,5);
    q.box(0,h*.94,0,w*.965,.037,d*.916,iron);
    for(let j=-5;j<=5;j++)q.box(0,h-.025,j*d*.082,w,.05,.032,0xc3c7c7);
    for(const s of [-1,1])q.box(0,h*.42,s*hd,w*.81,h*.512,.02,metal);
    for(let i=-3;i<=3;i++)q.box(0,h*(.42+i*.075),0,w*.85,.019,d+.065,0xabb5b8);
    break
   }
   case 'tank':{
    for(const s of [-1,1])for(const j of [-1,1])q.cyl(s*hw*.56,0,j*hd*.56,.085,.97,metal,6);
    q.cyl(0,.66,0,hw*.94,.269,iron,18,hw*.96);
    q.cyl(0,.9,0,hw*.948,h-1.45,v?0x678495:0xb4835d,24,hw*.97,v?5:3);
    q.cyl(0,h-.55,0,hw,.55,0x414f53,24,.13);
    for(let i=0;i<=4;i++)q.cyl(0,.9+i*(h-1.45)/4,0,hw*.989,.059,metal,24);
    for(const j of [-1,1])q.cyl(j*.26,0,hd+.054,.022,h-.15,iron,6);
    for(let i=.215;i<h-.15;i+=.295)q.box(0,i,hd+.059,.568,.028,.041,metal);
    q.tube([-hw*.8,.285,.1],[-hw-.54,.285,.1],.121,.121,metal,9);
    break
   }
   case 'pipe':{
    q.box(0,.063,0,w,.127,d,grey,5);
    for(const s of [-1,1]){
     q.tube([-hw,h-.122,s*.154],[hw,h-.122,s*.154],.121,.121,s<0?0x9a7359:metal,10);
     for(const j of [-1,1])q.tube([j*hw*.76,h-.122,s*.154],[j*hw*.76+.065,h-.122,s*.154],.139,.139,grey,10)
    }break
   }
   case 'hut':{
    q.box(0,h*.491,0,w,h*.982,d,v===1?[1.03,1.01,1.02]:[1.27,1.06,.96],v===1?2:4,v===1?3.28:3.66);
    q.box(0,h-.086,0,w+.278,.183,d+.27,trim,5);
    q.box(0,h-.208,0,w+.119,.062,d+.118,metal);
    q.box(0,.157,0,w+.054,.315,d+.054,0x7b7b78,5);
    q.box(0,1.08,hd+.035,1.16,2.165,.139,0x374549);
    q.box(0,1.046,hd+.116,1.023,2.083,.064,accent,5);
    q.box(.327,1.062,hd+.194,.191,.048,.121,0xd8cdb1);
    q.box(0,1.62,hd+.163,.57,.382,.012,0x202e39);q.box(0,1.64,hd+.177,.51,.315,.016,0x7397a3);
    q.box(0,2.329,hd+.148,.763,.125,.241,metal);
    q.box(0,2.284,hd+.165,.639,.071,.246,0xffdb96,8);
    q.cyl(-hw+.29,0,hd+.074,.068,h-.13,0xbfbab3,9);
    for(const s of [-1,1]){
     q.box(s*(hw+.024),1.483,0,.066,1.184,d*.57,0x3e5661);
     q.box(s*(hw+.069),1.472,0,.046,1.071,d*.53,0x7a9fa6);
     for(let j=-1;j<=1;j++)q.box(s*(hw+.096),1.47,j*d*.137,.034,1.089,.036,iron);
     q.box(s*(hw+.098),1.609,0,.039,.039,d*.534,iron);
     q.box(s*(hw+.104),.869,0,.265,.095,d*.632,trim,5)
    }
    q.box(0,1.46,-hd-.043,w*.72,1.54,.128,0xf2d89c,5);
    const ww=w*.346;
    q.face([ww,.744,-hd-.111],[-ww,.744,-hd-.111],[-ww,2.18,-hd-.111],[ww,2.18,-hd-.111],0xffffff,7);
    q.cyl(-hw*.56,h,-.35,.023,2.19,metal,5);
    for(let i=0;i<4;i++)q.box(-hw*.56,h+1.4+i*.198,-.35,1.19-.164*i,.029,.035,iron);
    break
   }
   case 'bench':
   case 'stall':{
    const stall=o.k==='stall';
    for(const s of [-1,1]){
     q.box(s*(hw-.13),h/2,0,.104,h,d*.81,iron);
     if(stall)q.cyl(s*(hw-.09),h,-hd+.061,.052,1.32,metal,8)
    }
    for(let i=-2;i<=2;i++)q.box(0,h-.073,d*.2*i,w,.141,d*.195,0xd2a16a,3);
    if(stall){
     q.box(0,h*.47,0,w*.958,h*.902,d*.893,accent,4);
     for(let j=0;j<14;j++){
      const x=-hw+j*w/14,r=x+w/14,c=j%2?cream:accent;
      q.face([x,h+1.014,hd],[r,h+1.014,hd],[r,h+1.38,-hd],[x,h+1.38,-hd],c);
      q.box((x+r)*.5,h+.906,hd,w/14,.219,.036,c)
     }
     for(let i=-3;i<=3;i++){
      q.box(i*w*.123,h+.095,0,w*.11,.191,d*.57,0xb67b42,3);
      for(let j=-1;j<=1;j++)q.orb(i*w*.123,h+.219,j*.216,.15,.113,.114,[0xe4643b,0xe8a333,0x79b549][(i+4)%3],0,4,7)
     }
    }
    break
   }
   case 'laundry':{
    for(const s of [-1,1]){
     q.box(s*(hw-.07),.094,0,.244,.209,.439,grey);
     q.cyl(s*(hw-.07),.2,0,.036,2.344,metal,7)
    }
    q.box(0,2.41,0,w,.019,.019,iron);
    for(let i=0;i<5;i++){
     const l=-hw+.19+i*.64,r=l+.554,y=1+rnd()*.68,col=[0xf8efde,blue,0xd8a77c,0x9cafb5,0xe5d9ce][(i+v)%5];
     q.face([l+.07,y,.107],[r+.097,y+.062,.122],[r,2.426,0],[l,2.43,0],col,11);
     for(const x of [l+.06,r-.06])q.box(x,2.4,.02,.04,.135,.043,0xfd995a)
    }break
   }
  }
 }
 q.at()
}
function skyline(q){
 const rnd=rng(784);
 for(let i=0;i<52;i++){
  const theta=TAU*(i/52+rnd()*.009),r=i%3===1?36+rnd()*15:57+rnd()*52;
  const x=r*sin(theta),z=r*cos(theta),w=6+rnd()*9,h=-6+rnd()*(r*.21+6),d=7.46+rnd()*7;
  if(abs(x)<22&&z<0&&r<47)continue;
  const c=[0xb37456,0xc6ac96,0x7396a2,0xc7bdb2,0x6c828e][i%5];
  q.at(x,0,z,Math.round(theta*4/TAU)*TAU/4);
  q.box(0,(h-31)*.5,0,w,h+31,d,c,9,2.87,15);
  q.box(0,h,0,w+.19,.51,d+.19,grey,5);
  q.box(0,h+1,0,w*.46,2.1,d*.45,0x75797e);
  if(i%3===1)q.cyl(0,h,0,.136,6.8,iron,6);
  if(i%2)for(let j=h-.85;j>max(-17,h-27);j-=3)q.box(0,j,0,w+.32,.14,d+.32,0xc7bcb2);
 }
 q.at()
}
function scenery(){
 const world=new Mesh(160000);architecture(world);detail(world);
 const far=new Mesh(9000);skyline(far);
 return {world,far,parts:pickups()}
}
Object.assign(Paw,{Mesh,scenery,norm,sub,cross,plus,rgb});
})();
