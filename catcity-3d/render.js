/* One WebGL2 context. The running game, offline file and host all share this
   camera. GUI anchors, touch picking and effects use the same projection. */
(function(){
'use strict';
const {norm,plus,cross,sub,map:m,clamp,mix,TAU}=Paw;
const {sin,cos,max,min,PI,hypot}=Math;
function program(gl,vs,fs,keys=[]){
 const pr=gl.createProgram();
 for(const [k,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(k);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(pr,s);gl.deleteShader(s)
 }
 gl.linkProgram(pr);
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
 const p={pr};for(const k of keys)p[k]=gl.getUniformLocation(pr,k);return p
}
function anisotropy(gl,target,n){
 const ex=gl.getExtension('EXT_texture_filter_anisotropic');
 if(ex)gl.texParameterf(target,ex.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(n,gl.getParameter(ex.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
}
function texture(gl,img,repeat=false,aniso=1){
 const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 if(aniso>1)anisotropy(gl,gl.TEXTURE_2D,aniso);return t
}
// Build contiguous index ranges once. Roof walls, pipes and lights
// behind the camera need no vertex work; shadow baking still uses all ranges.
function cluster(mesh){
 const groups=new Map(),v=mesh.v,idx=mesh.i;
 for(let i=0;i<mesh.count;i+=3){
  const a=idx[i]*12,b=idx[i+1]*12,c=idx[i+2]*12;
  const key=Math.floor((v[a]+v[b]+v[c])/18)+128*Math.floor((v[a+2]+v[b+2]+v[c+2])/18);
  let g=groups.get(key);
  if(!g){g={lo:[500,500,500],hi:[-500,-500,-500],index:[]};groups.set(key,g)}
  for(let j=0;j<3;j++){
   const h=idx[i+j];g.index.push(h);
   for(let k=0;k<3;k++){
    const x=v[h*12+k];if(x<g.lo[k])g.lo[k]=x;if(x>g.hi[k])g.hi[k]=x
   }
  }
 }
 const chunks=[];let offset=0;
 for(const g of groups.values()){
  const center=g.lo.map((x,k)=>(g.hi[k]+x)*.5),ext=g.lo.map((x,k)=>(g.hi[k]-x)*.5);
  chunks.push({center,ext,count:g.index.length,offset});idx.set(g.index,offset);offset+=g.index.length
 }
 return chunks
}
function visible(chunk,vp){
 const a=chunk.center,b=chunk.ext;
 for(let i=0;i<3;i++)for(let s=-1;s<=1;s+=2){
  const x=vp[3]+s*vp[i],y=vp[7]+s*vp[4+i],z=vp[11]+s*vp[8+i];
  if(x*a[0]+y*a[1]+z*a[2]+vp[15]+s*vp[12+i]+Math.abs(x)*b[0]+Math.abs(y)*b[1]+Math.abs(z)*b[2]<-.0005)return false
 }
 return true
}
function buffer(gl,mesh){
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,mesh.v.subarray(0,mesh.n*12),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.i.subarray(0,mesh.count),gl.STATIC_DRAW);
 for(const [i,s,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,3,9]]){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s,gl.FLOAT,false,48,offset*4)
 }
 return {vao,count:mesh.count}
}
function matrix(eye,R,U,F,sx,sy,ox=0,oy=0,ortho=false){
 const near=.033,far=206,az=ortho?2/90:(far+near)/(far-near),bz=ortho?-1:-2*near*far/(far-near);
 const a=new Float32Array(16);
 for(let i=0;i<3;i++){
  a[i*4]=R[i]*sx+ox*F[i];a[i*4+1]=U[i]*sy+oy*F[i];a[i*4+2]=F[i]*az;a[i*4+3]=ortho?0:F[i]
 }
 for(let j=0;j<4;j++)a[12+j]=-a[j]*eye[0]-a[4+j]*eye[1]-a[8+j]*eye[2]+(j===2?bz:j===3&&ortho?1:0);
 return a
}
function project(cam,x,y,z){
 const a=cam.vp,d=a[3]*x+a[7]*y+a[11]*z+a[15],k=1/Math.max(.01,d);
 return {x:cam.w*.5*(1+(a[0]*x+a[4]*y+a[8]*z+a[12])*k),y:cam.h*.5*(1-(a[1]*x+a[5]*y+a[9]*z+a[13])*k),d,s:cam.focal*k}
}
function viewAt(w,h,eye,yaw,pitch,tan,cx,cy){
 const R=[cos(yaw),0,sin(yaw)],F=[sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch)],U=cross(R,F);
 const sx=h/w/tan,sy=1/tan,ox=2*cx/w-1,oy=1-2*cy/h;
 return {w,h,eye,yaw,pitch,tan,cx,cy,R,U,F,sx,sy,ox,oy,vp:matrix(eye,R,U,F,sx,sy,ox,oy),focal:h*.5/tan}
}
class Camera{
 constructor(){this.reset()}
 reset(){this.y=null;this.distance=null;this.extra=0;this.link=0;this.lastHold=null;this.orbit=0;this.x0=null;this.z0=null;this.bias=0}
 follow(game,layout,fx,dt){
  const {w,h,safe:s}=layout,c=game.player;
  const hld=game.pair;
  this.link=mix(this.link,hld?1:0,1-Math.exp(-dt*(hld?11:9)));
  const aim=c.y+.37-(c.bounce?.034:0)-this.link*.034;
  if(hld){
   this.x0=hld.cx;this.z0=hld.cz;
   if(this.lastHold!==hld.dir){
    const a=Paw.turn(game.yaw,Math.PI-hld.dir+hld.sign*1.58),b=Paw.turn(game.yaw,Math.PI-hld.dir-hld.sign*1.58);
    this.bias=clamp(Math.abs(a)<Math.abs(b)?a:b,-1.09,1.09)
   }
   this.lastHold=hld.dir
  }else this.lastHold=null;
  const tx=mix(c.x,this.x0??c.x,this.link),tz=mix(c.z,this.z0??c.z,this.link);
  this.y=this.y===null?aim:mix(this.y,aim,clamp(1-Math.exp(-dt*(c.ground?18:13)),0,1));
  if(Math.abs(aim-this.y)>1.12)this.y=aim;
  const progress=hld?clamp(hld.t/.551,0,1):0;
  const shift=hld&&!fx?.reduced?this.bias*progress*progress*(3-2*progress)*.861:0;
  this.orbit=mix(this.orbit||0,shift,1-Math.exp(-dt*(hld?14:6.7)));
  const yaw=game.yaw+(fx?.twist||0)+this.orbit;
  let pitch=clamp(game.pitch+.077*this.link,-.105,1.31),zoom=game.zoom*(1+clamp((.922-w/h)*.17,-.089,.14)*this.link);
  const portrait=clamp((.94-w/h)*2.4,0,1);
  const tan=.528+.08*portrait+(fx?.pulse||0)*.072;
  const shake=fx?.shake||0;
  const cx=(w-s.right)*.5+shake*(Math.random()-.5)*.014*w;
  const cy=s.top+(h-s.top-s.bottom)*(.641+.043*portrait-.089*this.link)+shake*(Math.random()-.5)*.019*h;
  const target=[tx,this.y,tz];
  function reach(a){
   const dx=-sin(yaw)*cos(a)*zoom,dy=sin(a)*zoom,dz=cos(yaw)*cos(a)*zoom;
   const k=m.obstruction(tx,target[1],tz,dx,dy,dz,.092);
   return k<1?max(.05,k*zoom-.051):zoom
  }
  let k=reach(pitch);
  let bonus=0;
  if(k<1.15){
   const upper=clamp(1.53-pitch,0,1.5);
   for(let j=.22;j<upper+.21;j+=.22){
    const r=reach(pitch+Math.min(j,upper));
    if(r>k+.075){k=r;bonus=Math.min(j,upper)}
    if(k>1.42)break
   }
  }
  this.extra=bonus>this.extra?bonus:mix(this.extra,bonus,1-Math.exp(-dt*9));
  pitch+=this.extra;k=reach(pitch);
  if(this.distance===null||k<this.distance)this.distance=k;else this.distance=mix(this.distance,k,1-Math.exp(-dt*9));
  const radius=max(.455,this.distance);
  const eye=plus(target,[sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch)],-radius);
  eye[1]=max(m.height(eye[0],eye[2])+.11,eye[1]);
  if(eye[1]>target[1]+sin(pitch)*radius+.001)pitch=Math.atan2(eye[1]-target[1],radius*cos(pitch));
  return viewAt(w,h,eye,yaw,pitch,tan,cx,cy)
 }
}
const shadowCode=`
uniform highp sampler2DShadow shadowMap;
uniform mat4 lightVP;
uniform float texel;
float visibility(vec3 p,vec3 n){
 vec3 uv=(lightVP*vec4(p+n*.012,1.)).xyz*.5+.5;
 uv.z-=.00055;
 #ifdef POCKET
 return texture(shadowMap,uv);
 #else
 vec2 k=vec2(.61,-.61)*texel;
 return .25*(texture(shadowMap,uv+k.xxx*vec3(1.,1.,0.))+texture(shadowMap,uv+vec3(k.xy,0.))+
 texture(shadowMap,uv+vec3(k.yx,0.))+texture(shadowMap,uv+vec3(k.yy,0.)));
 #endif
}`;
const skyVs=`#version 300 es
precision highp float;
out vec2 uv;
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 uv=p*2.-1.;gl_Position=vec4(uv,1.,1.);
}`;
const skyFs=`#version 300 es
precision highp float;
in vec2 uv;
uniform vec3 R,U,F;
uniform vec4 lens;
uniform sampler2D sky;
uniform float stage;
out vec4 pixel;
void main(){
 vec2 q=(uv-lens.zw)/lens.xy;
 vec3 d=normalize(F+R*q.x+U*q.y);
 vec2 coord=vec2(.741+atan(d.x,-d.z)*.159154943,acos(clamp(d.y,-1.,1.))*.318309886);
 vec3 sun=normalize(vec3(-.816,.34,-.64));float b=max(dot(d,sun),0.);
 vec3 c=texture(sky,coord,-.22).rgb;
 float warm=smoothstep(-.39,.16,d.y)*(1.-smoothstep(.11,.92,d.y));
 c=mix(c*vec3(1.15,1.05,1.02),vec3(1.,.49,.281),warm*.153);
 c+=vec3(.48,.193,.066)*pow(b,11.)+.33*vec3(1.,.72,.37)*pow(b,90.);
 c=mix(c,vec3(1.22,1.01,.76),smoothstep(.9994,.9997,b));
 c=mix(c,c*vec3(.78,.904,1.12),smoothstep(.04,.4,d.y)*.89);c=mix(c,c*vec3(.76,.85,1.08),stage);
 pixel=vec4(c,1.);
}`;
const depthVs=`#version 300 es
layout(location=0) in vec3 p;
uniform mat4 lightVP;
void main(){gl_Position=lightVP*vec4(p,1.);}`;
const depthFs=`#version 300 es
precision highp float;void main(){}`;
const worldVs=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec3 mat;
layout(location=3) in vec3 color;
uniform mat4 vp;
uniform vec4 place;
uniform vec2 heading;
out vec3 P,N,C;
out vec2 uv;
flat out int material;
void main(){
 vec3 p=pos,h=norm;
 if(place.w>0.){
  mat2 rot=mat2(heading.x,-heading.y,heading.y,heading.x);
  p.xz=rot*p.xz;h.xz=rot*h.xz;p=p*place.w+place.xyz;
 }
 P=p;N=h;uv=mat.xy;material=int(mat.z+.5);C=color;
 gl_Position=vp*vec4(p,1.);
}`;
const worldFs=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
in vec3 P,N,C;
in vec2 uv;
flat in int material;
uniform vec3 eye;
uniform float stage;
uniform sampler2DArray deck;
uniform sampler2D ao;
out vec4 pixel;
`+shadowCode+`
float hash(vec2 v){vec3 q=fract(vec3(v.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
 vec3 base=C,n=normalize(N),sun=normalize(vec3(-.816,1.,-.64));
 vec3 view=normalize(eye-P);float dist=length(P-eye);
 float ambient=1.,spec=.0;
 int j=material;
 if(j==1){
  vec3 a=texture(deck,vec3(uv,0.)).rgb;
  vec3 crack=texture(deck,vec3(uv*.51,5.)).rgb;
  #ifdef POCKET
  float dirt=.53;
  #else
  float dirt=smoothstep(.39,.82,texture(deck,vec3(uv*.375,2.)).r);
  #endif
  base*=mix(a*vec3(1.05,1.18,1.29),crack*vec3(1.21,1.23,1.25),.48*dirt);
  #ifndef POCKET
  base*=.87+.22*texture(deck,vec3(uv*3.13,0.)).r;
  #endif
  vec3 dn=texture(deck,vec3(uv,7.)).rgb*2.-1.;
  n=normalize(n+vec3(dn.x,0.,-dn.y)*.64);
  ambient=texture(ao,(P.xz+vec2(21.,18.))/vec2(42.,36.)).r;
  spec=pow(max(dot(normalize(view+sun),n),.0),15.)*(.08+.14*dirt);
 }else if(j>=2&&j<=7){
  vec3 a=texture(deck,vec3(uv,float(j-1))).rgb;
  if(j==2)base*=a*1.12;
  else if(j==3)base*=mix(a*1.32,vec3(1.),.16);
  else if(j==4)base*=mix(a,vec3(dot(a,vec3(.37,.44,.19))),.43)*1.07;
  else if(j==5)base*=mix(a*1.108,vec3(1.),.17);
  else base*=a;
 }else if(j==9){
  vec2 u=fract(uv);float r=hash(floor(uv)+floor(P.xz*.006));float a=1.-smoothstep(.6,.64,abs(u.y-.55)*2.);
  float windowLine=a*(1.-smoothstep(.66,.7,abs(u.x-.5)*2.))*step(.024,abs(u.x-.5));
  base*=.83+.18*r;base=mix(base,r<.161?vec3(1.,.7,.32):vec3(.24,.36,.46)*(.64+r*.52),windowLine);
 }else if(j==11)base*=.84+.105*sin(uv.x*14.)+.07*cos(uv.y*20.);
 float side=dot(n,sun),up=clamp(.55+.45*n.y,0.,1.);
 float lit=j==9||j==12?1.:visibility(P,n);
 vec3 sky=mix(vec3(.475,.398,.388),vec3(.603,.668,.829),up);
 vec3 direct=vec3(.704,.51,.306)*max(.0,side)*lit;
 vec3 c=base*(sky+direct)*ambient+spec*lit*vec3(1.,.77,.53);
 if(j==8)c=C*1.21;
 if(j==12){
  c+=vec3(.16,.113,.042)+.65*pow(1.-abs(dot(n,view)),2.3)*vec3(1.,.75,.43);
  c+=.57*pow(max(dot(normalize(view+sun),n),.0),12.);
 }
 c=mix(c,c*vec3(.81,.918,1.17),stage*.74);
 float fog=min(.78,1.-exp(-max(0.,dist-5.)*.0128));
 vec3 haze=mix(vec3(.927,.716,.603),vec3(.687,.72,.852),stage);
 c=mix(c,haze,fog);
 pixel=vec4(c,1.);
}`;
function signage(){
 const sheet=document.createElement('canvas');sheet.width=sheet.height=512;
 const q=sheet.getContext('2d');
 q.fillStyle='#f6dfad';q.fillRect(0,0,512,512);
 q.strokeStyle='#126071';q.lineWidth=12;q.strokeRect(14,14,484,484);
 q.beginPath();q.arc(256,230,173,0,TAU);q.fillStyle='#df5536';q.fill();
 q.fillStyle='#143d48';q.beginPath();q.moveTo(78,307);q.lineTo(110,121);q.lineTo(191,192);q.lineTo(314,192);q.lineTo(405,112);q.lineTo(437,307);q.bezierCurveTo(417,431,96,453,78,307);q.fill();
 q.fillStyle='#ffe79b';
 for(const x of [181,331]){
  q.beginPath();q.ellipse(x,277,46,22,(x-256)*.003,0,TAU);q.fill()
 }
 q.strokeStyle='#ffe79b';q.lineCap='round';q.beginPath();q.moveTo(230,313);q.lineTo(253,326);q.lineTo(276,313);q.closePath();q.stroke();
 for(const side of [-1,1])for(let j=0;j<3;j++){
  q.beginPath();q.moveTo(256+side*105,324+j*15);q.lineTo(256+side*198,300+j*41);q.stroke()
 }
 for(let j=0;j<9;j++){q.fillStyle=j%2?'#df5536':'#143d48';q.fillRect(63+j*44,443,34,18)}
 return sheet
}
function occlusion(gl){
 const w=504,h=432,data=new Uint8Array(w*h);data.fill(255);
 for(const a of m.props){
  const r=.48+Math.min(a.h*.41,.69);
  for(let j=max(0,Math.floor((a.b-r+18)*12));j<min(h,(a.t+r+18)*12);j++){
   for(let i=max(0,Math.floor((a.l-r+21)*12));i<min(w,(a.r+r+21)*12);i++){
    const x=(i+.5)/12-21,z=(j+.5)/12-18;
    const k=hypot(max(0,Math.abs(x-a.x)-a.w*.495),max(0,Math.abs(z-a.z)-a.d*.495));
    data[j*w+i]=Math.min(data[j*w+i],Math.round(255-112*Math.exp(-k*4.35/r)))
   }
  }
 }
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,data);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
 return tex
}
function materials(gl,images,low){
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
 gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.RGBA8,512,512,8);
 const arr=['floor','brick','wood','paint','roof','cracks','sign','bump'];
 for(let i=0;i<arr.length;i++){
  const img=i===6?signage():images[arr[i]];
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,img)
 }
 gl.generateMipmap(gl.TEXTURE_2D_ARRAY);if(!low)anisotropy(gl,gl.TEXTURE_2D_ARRAY,4);
 return tex
}
class Stage{
 constructor(canvas,images,catdata){
  this.canvas=canvas;this.images=images;this.catdata=catdata;
  const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:innerWidth>=600&&devicePixelRatio<1.75,depth:true,stencil:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL2');
  this.low=innerWidth<600;this.init();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
  canvas.addEventListener('webglcontextrestored',()=>{this.init();this.lost=false})
 }
 init(){
  const gl=this.gl;
  this.sc=program(gl,skyVs,skyFs,['sky','R','U','F','lens','stage']);
  const fragment=this.low?worldFs.replace('300 es\n','300 es\n#define POCKET 1\n'):worldFs;
  this.env=program(gl,worldVs,fragment,['place','heading','vp','eye','stage','shadowMap','texel','lightVP','ao','deck']);
  const {world,far,parts}=Paw.scenery();
  this.tiles=cluster(world);this.outskirts=cluster(far);
  this.world=buffer(gl,world);this.far=buffer(gl,far);this.parts={};
  for(const k in parts)this.parts[k]=buffer(gl,parts[k]);
  this.sky=texture(gl,this.images.city);
  this.textures=materials(gl,this.images,this.low);
  this.ao=occlusion(gl);
  this.cats=new Paw.Cats(gl,this.catdata,this.images.tabby);
  if(this.large)this.cats.upgrade(this.large);
  this.shadow();
  if(Paw.FxBuffer)this.fx=new Paw.FxBuffer(gl);
  gl.clearColor(.68,.71,.85,1);gl.clearStencil(0)
 }
 upgrade(data){this.large=data;if(!this.lost)this.cats.upgrade(data)}
 drawVisible(mesh,tiles,cam){
  const gl=this.gl;gl.bindVertexArray(mesh.vao);
  let n=0,first=0;
  for(const chunk of tiles){
   if(visible(chunk,cam.vp)){if(!n)first=chunk.offset;n+=chunk.count}
   else if(n){gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,first*4);n=0}
  }
  if(n)gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,first*4)
 }
 drawMesh(mesh){
  const gl=this.gl;
  gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0)
 }
 shadow(){
  const gl=this.gl;
  const size=this.size=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),this.low?1024:2048);
  const tex=this.map=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const p of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('shadow target');
  const F=norm([.816,-1,.64]),R=norm(cross(F,[0,1,0])),U=cross(R,F);
  this.lightVP=matrix(plus([0,.5,0],F,-45),R,U,F,1/28,1/24,0,0,true);
  const dp=program(gl,depthVs,depthFs,['lightVP']);gl.useProgram(dp.pr);
  gl.viewport(0,0,size,size);gl.uniformMatrix4fv(dp.lightVP,false,this.lightVP);
  gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.12,1.24);this.drawMesh(this.world);gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fbo);gl.deleteProgram(dp.pr)
 }
 setShadow(u){
  const gl=this.gl;
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.map);gl.uniform1i(u.shadowMap,2);
  gl.uniformMatrix4fv(u.lightVP,false,this.lightVP);gl.uniform1f(u.texel,1/this.size)
 }
 draw(game,cam,t,fx){
  if(this.lost)return;
  const gl=this.gl,s=this.sc,u=this.env,stage=[0,.15,.78][game.stage];
  gl.viewport(0,0,this.canvas.width,this.canvas.height);
  gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.useProgram(u.pr);gl.uniformMatrix4fv(u.vp,false,cam.vp);gl.uniform1f(u.stage,stage);gl.uniform3fv(u.eye,cam.eye);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.textures);gl.uniform1i(u.deck,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.ao);gl.uniform1i(u.ao,1);
  this.setShadow(u);gl.uniform4f(u.place,0,0,0,0);
  this.drawVisible(this.world,this.tiles,cam);this.drawVisible(this.far,this.outskirts,cam);
  for(const p of game.pickups){
   if(p.cd)continue;
   const dt=t+p.id*1.727;
   const y=p.y+(p.value?.415:.537)+.067*sin(dt*2.5),v=project(cam,p.x,y,p.z);
   if(v.d<.1||v.d>30||v.x<-.65*v.s||v.x>cam.w+.65*v.s||v.y<-.65*v.s||v.y>cam.h+.65*v.s)continue;
   const a=p.value?dt*1.76:dt*2;
   gl.uniform4f(u.place,p.x,y,p.z,p.type==='fish'?.72:p.type==='gold'?1.36:1.16);gl.uniform2f(u.heading,cos(a),sin(a));
   this.drawMesh(this.parts[p.type])
  }
  for(const b of game.balls){
   gl.uniform4f(u.place,b.x,b.y,b.z,1.315);gl.uniform2f(u.heading,cos(t*21),sin(t*21));this.drawMesh(this.parts.ball)
  }
  // The opaque roof already owns most pixels. Shade the panorama only
  // behind the skyline, where its far-plane depth can still pass.
  gl.useProgram(s.pr);gl.bindVertexArray(null);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.sky);
  gl.uniform1i(s.sky,0);gl.uniform1f(s.stage,stage);gl.uniform3fv(s.R,cam.R);gl.uniform3fv(s.U,cam.U);gl.uniform3fv(s.F,cam.F);
  gl.uniform4f(s.lens,cam.sx,cam.sy,cam.ox,cam.oy);gl.drawArrays(gl.TRIANGLES,0,3);
  this.cats.draw(game,cam,t,this);
  if(this.fx&&fx)this.fx.draw(game,cam,t,fx,this.cats)
 }
}
Object.assign(Paw,{program,texture,shadowCode,project,viewAt,Stage,Camera});
})();
