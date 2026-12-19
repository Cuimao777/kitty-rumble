/* Real time 24-bone skinning and coat shader. Local frame X right, Y vertical, Z toward the nose.
   CC0 base mesh and texture from Grab3D, modified in Blender. See CREDITS.txt. */
(function(){
'use strict';
const {clamp,TAU,mix}=Paw;const {sin,cos}=Math;
const traits=c=>{const n=c.traits||0;return [n%3,Math.floor(n/3)%3,Math.floor(n/9)%3,Math.floor(n/27)%5]};
function expression(c,time){
 const q=c.pose,t=time+c.id*2.779;
 const focus=q?q.press:clamp(c.wind*4.7,0,1);
 const pain=clamp(c.stagger/.34,0,1);
 const jab=c.attack?Math.sin(Math.PI*clamp(c.attack/(c.spin?.38:.225),0,1)):0;
 const mouth=q?clamp(q.press*(.197+q.kick*.46+q.recoil*.23+(q.role>0?.18:.31)),0,1):
  clamp(.78*focus+.943*pain+.47*jab+(c.meow||0),0,1);
 const blink=Math.pow(Math.max(0,Math.cos(t*1.137+.64*Math.sin(t*.97))),269);
 return [mouth,clamp(blink+focus*.17+jab*.13+pain*.46,0,.979),focus*.55+pain*.52+jab*.25]
}
Object.assign(Paw,{traits,expression});
const VS='#version 300 es\n'+[
'precision highp float;',
'layout(location=0) in vec3 pos; layout(location=1) in vec2 uv;',
'layout(location=2) in vec3 normal; layout(location=3) in vec4 joints; layout(location=4) in vec4 weights;',
'uniform mat4 bones[24]; uniform mat4 vp; uniform float ground; uniform vec3 camera; uniform vec4 frame;',
'uniform int mode; uniform float shell;uniform vec2 slope;',
'out vec2 bodyShade;uniform vec4 partner[9];uniform float locked;',
'out vec2 tex; out vec3 N; out vec3 local; out float height; out float worldY;out vec3 worldP;',
'uniform vec4 traits;uniform vec3 mood;',
'void main(){',
' mat4 skin=bones[int(joints.x)]*weights.x+bones[int(joints.y)]*weights.y+bones[int(joints.z)]*weights.z+bones[int(joints.w)]*weights.w;',
' vec3 raw=pos/60000.; local=raw;tex=uv;',
' float mask=smoothstep(.34,.445,raw.y+raw.z*.67);',
' float faceWeight=smoothstep(.124,.176,raw.z)*smoothstep(.268,.318,raw.y);',
' vec3 jaw=raw-vec3(.006,.315,.226);',
' float chin=(1.-smoothstep(-.011,.001,jaw.y))*smoothstep(-.018,.028,jaw.z)*(1.-smoothstep(.016,.048,abs(jaw.x)));',
' raw.y-=mood.x*.018*chin;raw.z-=mood.x*.009*chin;',
' float cheek=(1.-smoothstep(.32,.418,raw.y))*faceWeight;',
' float shape=traits.x==1.?-.135:traits.x==2.?.226:0.;',
' float neck=(1.-mask)*smoothstep(.05,.196,raw.y)*smoothstep(-.23,-.126,raw.z);',
' raw.x+=(raw.x-.006)*shape*(.66*cheek+neck);',
' raw.y-=shape*.021*neck;raw.y+=shape*.017*cheek;',
' float ear=smoothstep(.375,.428,raw.y)*mask;',
' if(traits.y==1.){raw.y+=ear*.017;raw.x+=ear*sign(raw.x-.006)*.003;}',
' if(traits.y==2.){raw.y-=ear*.0285;raw.z+=ear*.028;raw.x+=sign(raw.x-.006)*ear*.011;}',
' float brush=(1.-smoothstep(-.197,-.152,raw.z))*smoothstep(.254,.397,raw.y);',
' if(traits.z==2.)raw+=normal*brush*.009;',
' vec3 norm=normalize(mat3(skin)*normal); N=norm;',
' vec3 P=(skin*vec4(raw,1.)).xyz;',
' P+=norm*shell*.0022; P.z-=shell*.0016;P.y-=shell*.0012;',
' height=P.y; P*=frame.w; P+=frame.xyz;worldY=P.y;',
' bodyShade=vec2(0.);',
' if(locked>.0&&mode!=1){',
'  vec3 sun=normalize(vec3(-.816,1.,-.64));',
'  for(int i=0;i<9;i++){',
'   vec3 d=partner[i].xyz-P;float len=length(d);float height=dot(d,sun);',
'   float r=partner[i].w;float edge=length(d-sun*height);',
'   float ao=(1.-smoothstep(.001,.113,len-r))*(.62+.38*clamp(dot(d,norm)/max(.002,len),0.,1.));',
'   float occ=(1.-smoothstep(r*.62,r+.046,edge))*smoothstep(0.,.078,height);',
'   bodyShade=max(bodyShade,vec2(ao,occ));',
'  }',
'  bodyShade*=locked;',
' }',
' worldP=P;if(mode==1){',
'   vec2 ray=vec2(.816,.64);float t=max(0.,P.y-ground-dot(P.xz-frame.xz,slope))/(1.+dot(ray,slope));',
'   P.xz+=ray*t;P.y=ground+.012+dot(P.xz-frame.xz,slope);',
' }',
' gl_Position=vp*vec4(P,1.);',
'}'].join('\n');
const FS='#version 300 es\n'+[
'precision highp float; precision highp int;',
'in vec2 bodyShade;',
'in vec2 tex;in vec3 N;in vec3 local;in float height;in float worldY;in vec3 worldP;',
Paw.shadowCode,
'uniform sampler2D skinMap;uniform int coat; uniform int mode;uniform vec3 camera;',
'uniform float alpha;uniform float shell;uniform float light;uniform float contact;',
'out vec4 pixel;',
'float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}',
'uniform vec4 traits;uniform vec3 mood;',
'void main(){',
' if(mode==2&&local.z<-.015)discard;',
' if(mode==1){pixel=vec4(.075,.059,.113,alpha*.41);return;}',
' vec3 T=texture(skinMap,tex,-.6).rgb;',
' float y=dot(T,vec3(.299,.587,.114));',
' float face=smoothstep(.285,.324,local.y)*smoothstep(.186,.227,local.z);',
' float white=smoothstep(.63,.93,y);',
' float pad=1.-smoothstep(.15,.19,local.y);',
' vec3 n=normalize(N);vec3 sun=normalize(vec3(-.816,1.,-.64));vec3 view=normalize(camera-worldP);',
' float fresnel=pow(1.-max(0.,dot(n,view)),2.04);',
' float ombre=sin(local.z*30.+local.y*13.)+cos(local.x*55.-local.z*47.)+sin(local.y*49.+local.x*21.);',
' vec3 C=T;',
' if(coat==0){',
'  C=mix(vec3(.34,.115,.03),vec3(1.,.62,.225),pow(y,.71)*1.2);',
'  C=mix(C,T*vec3(1.,.955,.895),white);',
'  C=mix(C,T*vec3(1.17,1.02,.9),face*(1.-smoothstep(.14,.36,y))*.92);',
' }else if(coat==1){',
'  C=vec3(.052,.047,.065)+vec3(.19,.201,.24)*y;',
'  C=mix(C,T,white*clamp(pad+.67*face+.84*smoothstep(.07,.16,local.z),0.,1.));',
' }else if(coat==2){',
'  float colorpoint=clamp(.96*face+smoothstep(.36,.43,local.y)+(1.-smoothstep(-.21,-.155,local.z))+pad*.43,0.,1.);',
'  C=mix(vec3(.75,.705,.665)+y*vec3(.34,.39,.42),vec3(.3,.25,.24)+vec3(.72,.72,.73)*y, colorpoint);',
'  C=mix(C,T*vec3(.99,1.01,1.04),face*.46);',
' }else if(coat==3){',
'  C=mix(vec3(.13,.115,.095)+vec3(.93,.93,.92)*y,T,clamp(white+face,0.,1.));',
' }else if(coat==4){C=vec3(.13,.165,.214)+y*vec3(.56,.617,.704);C=mix(C,T*vec3(.86,.93,1.03),.38*face);',
' }else{',
'  C=mix(vec3(.067,.049,.05)+y*vec3(.28,.25,.26),vec3(.52,.208,.051)+y*vec3(.66,.6,.45),smoothstep(-.1,.16,ombre));',
'  C=mix(C,vec3(.87,.79,.68)+.17*T,clamp(white+smoothstep(.64,.84,-ombre)*.9,0.,1.));',
'  C=mix(C,T,.34*face);',
' }',
' float iris=step(T.r+.016,T.g)*face; C=mix(C,coat==2||coat==4?T.bgr*vec3(1.1,1.24,1.63):T*1.28,iris);',
' C=mix(C,T,face*(1.-smoothstep(.085,.15,y)));',
' if(local.z>.223&&local.y>.286&&local.y<.38){',
'  float side=step(.006,local.x);',
'  vec2 ep=local.xy-vec2(mix(-.0192,.03155,side),mix(.3538,.3535,side));',
'  ep.y-=(side-.5)*ep.x*.283;',
'  vec2 uvEye=ep/vec2(.0092,.008);float rad=length(uvEye);',
'  float eyeArea=(1.-smoothstep(.876,1.04,rad))*smoothstep(.229,.24,local.z);',
'  float open=1.-mood.y*.976;',
'  float pupil=1.-smoothstep(.86,1.,length(uvEye/vec2(.344+.362*mood.z,.851)));',
'  float gleam=(1.-smoothstep(.055,.228,length(uvEye-vec2(-.277,.357))));',
'  vec3 baseEye=traits.w==1.?vec3(.44,.912,.573):traits.w==2.?vec3(.249,.637,1.):traits.w==3.?vec3(1.,.638,.139):mix(vec3(.292,.705,1.),vec3(.986,.743,.171),side);',
'  vec3 E=traits.w==0.?mix(C,T.gbr*vec3(1.23,1.1,.75),.173):baseEye*(.39+1.14*y);',
'  E=mix(E,vec3(.044,.056,.079),pupil);E+=vec3(1.26)*gleam;',
'  float lid=smoothstep(open-.084,open+.018,abs(uvEye.y)*.897+.21*abs(uvEye.x));',
'  vec3 skin=coat==0?vec3(.668,.357,.13):coat==2?vec3(.667,.544,.447):vec3(.195,.163,.147);',
'  E=mix(E,skin*(.64+.48*abs(uvEye.y)),lid);',
'  E=mix(E,vec3(.073,.056,.049),lid*(1.-smoothstep(.044,.184,abs(abs(uvEye.y)-open))));',
'  C=mix(C,E,eyeArea);',
'  if(mood.x>.075&&local.y<.327){',
'   float mx=(local.x-.0062)/.0187;',
'   float my=(.3151-local.y-(.00225*abs(mx)+.0009*mx*mx))/.007;',
'   float dM=length(vec2(mx,(my-.34)*1.46));',
'   float area=(1.-smoothstep(.82,1.02,dM))*smoothstep(.076,.22,mood.x)*smoothstep(.233,.248,local.z);',
'   vec3 mouth=mix(vec3(.108,.038,.043),vec3(.88,.301,.346),smoothstep(.54,.78,my-.22*mx*mx)*(1.-smoothstep(.4,.77,abs(mx))));',
'   float tooth=(1.-smoothstep(.04,.128,abs(abs(mx)-.593)+.218*my))*(1.-smoothstep(.34,.57,my));',
'   C=mix(C,mix(mouth,vec3(1.,.946,.825),tooth),area);',
'  }',
' }',
' float nl=dot(sun,n); float nv=max(0.,dot(view,n));',
' float shade=visibility(worldP,n)*(1.-.91*bodyShade.y);float diffuse=.52+.48*smoothstep(-.54,.93,nl)*(.23+.77*shade);',
' vec3 cool=vec3(.86,.895,1.);vec3 warm=vec3(1.23,1.106,.964);',
' vec3 c=C*mix(cool,warm,smoothstep(-.77,.82,nl))*(diffuse+.124);',
' c+=C*vec3(.105,.068,.036)*clamp(-n.y+.24,0.,1.);',
' c+=smoothstep(-.05,.7,nl)*vec3(.93,.588,.265)*fresnel*(.57+.47*y)*(.4+.6*shade);',
' c+=vec3(.055,.058,.082)*fresnel;',
' c*=mix(.61,1.,smoothstep(.0,.135,height));',
' c=mix(c,c*vec3(.75,.86,1.15)+vec3(.045,.043,.066),light);',
' c*=1.-vec3(.37,.403,.44)*bodyShade.x; c*=1.-.075*bodyShade.y;',
' c+=vec3(.303,.148,.042)*max(contact,0.);c=mix(c,vec3(1.,.86,.53),clamp(-contact,0.,.9));',
' float a=alpha;',
' if(shell>0.){float r=hash(floor(tex*vec2(870.,1540.)));',
'   if(r<.39+shell*.15||nv>.46||face>.35)discard;',
'   a*=.64; c*=1.13;',
' }',
' pixel=vec4(min(c,vec3(1.08))*.88+.1*c,a);',
'}'].join('\n');
// Local transforms form a small FK chain. A pivot is stated in rest space just as in the .blend file.
function joint(m,k,par,x,y,z,pitch=0,yaw=0,roll=0,tx=0,ty=0,tz=0){
 const ci=Math.cos(pitch),si=Math.sin(pitch),cj=Math.cos(yaw),sj=Math.sin(yaw),ck=Math.cos(roll),sk=Math.sin(roll);
 const a=cj*ck+sj*si*sk,b=-cj*sk+sj*si*ck,c=sj*ci,
 d=ci*sk,e=ci*ck,f=-si,g=-sj*ck+cj*si*sk,h=sj*sk+cj*si*ck,i=cj*ci;
 const X=x+tx-a*x-b*y-c*z,Y=y+ty-d*x-e*y-f*z,Z=z+tz-g*x-h*y-i*z;
 const u=k*16;
 for(let r=0;r<3;r++){
  const j=par*16+r,s=par<0?+(r===0):m[j],t=par<0?+(r===1):m[j+4],l=par<0?+(r===2):m[j+8];
  m[u+r]=s*a+t*d+l*g;m[u+r+4]=s*b+t*e+l*h;m[u+r+8]=s*c+t*f+l*i;
  m[u+r+12]=s*X+t*Y+l*Z+(par<0?0:m[j+12]);
 }
 m[u+15]=1;
}
const tail=[[.023,.253,-.168],[.045,.315,-.202],[.059,.365,-.233],[.059,.421,-.242],[.048,.47,-.226],[.029,.485,-.202]];
function plant(m,k,x,y,z,goal,weight,frame,foot){
 const a=k*16;
 const X=m[a]*x+m[a+4]*y+m[a+8]*z+m[a+12];
 const Y=m[a+1]*x+m[a+5]*y+m[a+9]*z+m[a+13];
 const Z=m[a+2]*x+m[a+6]*y+m[a+10]*z+m[a+14];
 // Keep the paw pad at the ground plane even as the spine bobs.
 const lift=(goal-Y)*weight;
 m[a+13]+=lift;m[a-3]+=lift*.25;
 foot.x=frame[0]+X*frame[3];foot.y=frame[1]+(Y+lift)*frame[3];foot.z=frame[2]+Z*frame[3];
}
function wrestleRig(c,m,frame,feet){
 const p=c.pose,sg=p.sign,def=p.role<0,t=p.phase;
 const {press:k,side:r,back,kick,jitter,recoil,brace,rev}=p;
 const under=def?1-rev:rev,top=1-under,T=r*under,B=r*top;
 const effort=(kick*.63+jitter*.36)*r;
 const curl=(def?.183:.124)*r+T*.241-.028*B;
 const sc=frame[3];
 frame[1]=c.y+p.height-.226*sc;
 joint(m,0,-1,0,.226,0,p.pitch,c.heading,p.roll);
 const sway=sg*(.08*k+.136*T+.07*recoil)*p.role;
 joint(m,1,0,0,.233,-.04,curl-.092*k-.073*effort,sway,sg*(.12*effort-.217*T),0,-.007*k,.012*T);
 joint(m,2,1,0,.248,.114,.108*B+.09*T*back-.098*k,sg*(def?-.194:.156)*r,sg*(.167*B-.175*T));
 const tug=effort+.43*back*r;
 joint(m,3,2,0,.315,.156,.169*k+.302*B+.242*T-.17*tug,sg*(.213*B-.31*T-.138*k+.128*jitter),
   sg*(.16*k+.17*B-.19*T+recoil*.19+.067*jitter),0,(-.018*B+.008*effort),.011*B-.019*T*back);
 for(let j=0;j<2;j++){
  const s=j?1:-1,f=5+3*j,h=11+3*j,hi=s*sg,fx=j?.057:-.045,hx=j?.057:-.048;
  joint(m,j?23:4,3,s*.041,.38,.163,-.63*k+.18*jitter,.09*s,-s*(.62*k+.16*effort));
  const reach=k*(1-r),braced=(hi===1?.33:1);
  const swing=-1.46*reach+.29*B-.42*T-.23*effort-.28*T*braced;
  joint(m,f,1,fx,.233,.102,swing,-.21*hi*k,sg*(.19*reach+.057*T)+s*(.273*k+.16*B-.126*effort),0,.025*B,0);
  joint(m,f+1,f,fx,.145,.072,-.22*reach-.44*B+.16*T+.148*effort,.17*hi*B,-s*.217*k);
  joint(m,f+2,f+1,fx,.038,.095,.44*reach+.177*B+.15*T,0,-s*.225*k);
  const freq=sin(25.14*t+j*.85),pedal=(kick+.163*freq-.54*back+.189*p.alternate*hi)*T;
  const compress=B*(.644+.146*back+.186*sin(12.38*t+.31)+.104*hi-.162*recoil);
  joint(m,h,0,hx,.235,-.145,-.203*k-.825*T+.216*B+.46*pedal+.128*jitter*r-.53*compress,0,s*(.135*k+.228*T-.134*pedal+.174*compress),0,.021*k+.008*compress,.013*B);
  joint(m,h+1,h,hx,.139,-.115,.264*k+.69*T-.534*pedal-.123*jitter*r+.843*compress,sg*.138*r);
  joint(m,h+2,h+1,hx,.068,-.17,-.261*k-.71*T+.513*pedal+.175*B-.33*compress,0,s*.18*T,0,.006*back*T,.008*pedal);
 }
 for(let j=0;j<6;j++){
  const lash=sin(11.1*t-.84*j)+.35*recoil;
  const arc=j===0?-.29-.91*k+.26*T-.124*sin(t*12):-.115+.093*lash;
  joint(m,17+j,j===0?0:16+j,...tail[j],arc,.215*sin(t*15.16-j*.43+c.id*.91),sg*.167*cos(t*10.54-j*.67+.31*c.id))
 }
}
// Evaluate a support cloud on the skinned mesh, not an upright bounding box.
// The lowest shoulder, flank, or paw supports the animal as it rolls.
function supportCloud(data){
 const n=new Uint32Array(data,0,1)[0],v=new Int16Array(data,8,n*12),b=new Uint8Array(data,8,n*24);
 const a=[],brush=[];
 for(let i=0;i<n;i++){
  const k=i*24,j=i*12;
  const dst=b[k+14]>=17&&b[k+14]<=22?brush:a;
  dst.push(v[j]/60000,v[j+1]/60000,v[j+2]/60000);
  for(let t=0;t<4;t++)dst.push(b[k+14+t]*16,b[k+18+t]/255);
 }
 const body=new Float32Array(a);body.brush=new Float32Array(brush);return body
}
function groundFit(cloud,c,m,f,skip=false){
 let bottom=5,flank=5,face=5;
 for(let j=0;j<cloud.length;j+=11){
  const x=cloud[j],y=cloud[j+1],z=cloud[j+2];
  let v=0;
  for(let t=j+3;t<j+11;t+=2){
   const b=cloud[t],k=cloud[t+1];if(k===0)break;
   v+=k*(m[b+1]*x+m[b+5]*y+m[b+9]*z+m[b+13])
  }
  bottom=Math.min(bottom,v);
  const k=cloud[j+3]>>4;
  if(k<=1)flank=Math.min(flank,v);
  if(k===3||k===4||k===23)face=Math.min(face,v)
 }
 // When rolling, tuck the head toward the chest. A pliable ear should
 // never be the sole structure lifting the entire animal off the floor.
 if(!skip&&c.pose&&flank>face+.004&&c.pose.side>.37){
  const p=anchor(m,f,1,0,.248,.064),u=anchor(m,f,3,.006,.342,.205);
  const goal=u.slice();
  goal[1]+=Math.min(.115,(flank-face+.004)*1.07)*f[3];
  aimJoint(m,f,2,4,p,u,goal,.64);aimJoint(m,f,23,23,p,u,goal,.64);
  return groundFit(cloud,c,m,f,true)
 }
 const floor=c.y+.00445,dy=floor-(f[1]+f[3]*bottom);
 f[1]+=dy;
 // Resolve tail contacts along the full skinned curve. The shoulder still
 // bears its own weight when the tail curls below it during a reversal.
 const brush=cloud.brush,bias=[0,0,0,0,0,0],base=(floor-f[1])/f[3];
 for(let j=0;j<brush.length;j+=11){
  const x=brush[j],y=brush[j+1],z=brush[j+2];
  let v=0,weight=0;
  for(let t=j+3;t<j+11;t+=2){
   const b=brush[t],k=brush[t+1];if(!k)break;
   if(b>=272&&b<=352)weight+=k;
   v+=k*(m[b+1]*x+m[b+5]*y+m[b+9]*z+m[b+13])
  }
  if(v>=base||!weight)continue;
  const lift=(base-v)/weight;
  for(let t=j+3;t<j+11&&brush[t+1]>0;t+=2){
   const k=brush[t]/16-17;if(k>=0&&k<6)bias[k]=Math.max(bias[k],lift)
  }
 }
 for(let i=0;i<6;i++)m[(17+i)*16+13]+=Math.max(bias[i],(bias[i-1]||0)-.023,(bias[i+1]||0)-.023)
}
function anchor(m,f,k,x,y,z){
 const j=k*16;
 return [0,1,2].map(i=>f[i]+f[3]*(m[j+i]*x+m[j+i+4]*y+m[j+i+8]*z+m[j+i+12]))
}
// Reach a moving shoulder with two segments. Apply the same rigid rotation to all
// descendant matrices, and limit each correction so a missed reach cannot stretch a leg.
function aimJoint(m,f,first,last,p,a,b,limit,weight=1){
 const x=Paw.norm(Paw.sub(a,p)),y=Paw.norm(Paw.sub(b,p)),cr=Paw.cross(x,y);
 const si=Math.hypot(...cr);
 if(si<.00001)return;
 const [u,v,w]=cr.map(z=>z/si),ang=weight*Math.min(limit,Math.atan2(si,x[0]*y[0]+x[1]*y[1]+x[2]*y[2]));
 const s=Math.sin(ang),d=Math.cos(ang),e=1-d;
 const center=p.map((z,j)=>(z-f[j])/f[3]);
 for(let i=first;i<=last;i++)for(let j=0;j<4;j++){
  const k=i*16+j*4;
  const px=j===3?center[0]:0,py=j===3?center[1]:0,pz=j===3?center[2]:0;
  const X=m[k]-px,Y=m[k+1]-py,Z=m[k+2]-pz,t=e*(u*X+v*Y+w*Z);
  m[k]=d*X+u*t+s*(v*Z-w*Y)+px;
  m[k+1]=d*Y+v*t+s*(w*X-u*Z)+py;
  m[k+2]=d*Z+w*t+s*(u*Y-v*X)+pz
 }
}
// Blended sphere envelopes in the character's own rest space. Resolve
// torso pressure before finding wrist goals, so a cat cannot push a paw
// through a chest just because its partner changed size or rolled over.
const bodyPads=[
 [0,.004,.243,-.119,.079],[0,0,.229,-.057,.083],[1,-.003,.224,.016,.084],
 [1,-.004,.249,.091,.087],[2,.001,.258,.133,.074],
 [3,.007,.346,.199,.069],[3,.006,.333,.237,.038]
];
const envelopes=(m,f)=>bodyPads.map(([i,x,y,z,r])=>[...anchor(m,f,i,x,y,z),r*f[3]]);
function contact(a,b,M,F){
 const fa=F[a.id],fb=F[b.id],wa=envelopes(M[a.id],fa),wb=envelopes(M[b.id],fb);
 const k=a.pose.press;
 let x=0,z=0;
 for(let pass=0;pass<4;pass++){
  let push=0,dx=0,dz=0;
  for(const p of wa)for(const q of wb){
   const X=p[0]-q[0]+x,Y=p[1]-q[1],Z=p[2]-q[2]+z;
   const r=p[3]+q[3]-.008;
   const d=Math.sqrt(X*X+Y*Y+Z*Z);
   if(r-d>push){
    const h=Math.max(.064,Math.sqrt(X*X+Z*Z));
    push=r-d;dx=X/h;dz=Z/h
   }
  }
  if(!push)break;
  x+=dx*push*.659;z+=dz*push*.659
 }
 const w=.5*k*Math.min(1,.094/Math.max(.00001,Math.hypot(x,z)));
 fa[0]+=w*x;fa[2]+=w*z;fb[0]-=w*x;fb[2]-=w*z
}
function outside(p,balls,pad){
 const v=p.slice();
 for(let pass=0;pass<3;pass++){
  for(const b of balls){
   const x=v[0]-b[0],y=v[1]-b[1],z=v[2]-b[2];
   const d=Math.sqrt(x*x+y*y+z*z)||.001;
   const off=b[3]+pad-d;
   if(off<=0)continue;
   const w=off/d;v[0]+=w*x;v[1]+=w*y;v[2]+=w*z
  }
 }
 return v
}
// Two-joint reach with an anatomical elbow guide, in world space.
function wrapArm(m,f,i,base,pivot,foot,target,sg,w){
 if(w<.0001)return;
 const {sub,cross,norm}=Paw;
 const mid=pivot(),end=foot(),dir=sub(target,base);
 const x=Math.hypot(...sub(mid,base)),y=Math.hypot(...sub(end,mid)),d0=Math.hypot(...dir);
 const d=clamp(d0,(x+y)*.398,(x+y)*.997);
 const u=norm(dir);
 const pole=sub(anchor(m,f,1,.145*sg,.158,-.11),base);
 const side=norm(cross(u,pole)),v=cross(side,u);
 const k=(x*x-y*y+d*d)/(2*d),s=Math.sqrt(Math.max(0,x*x-k*k));
 const guide=base.map((t,j)=>t+u[j]*k+v[j]*s);
 const to=base.map((t,j)=>t+u[j]*d);
 aimJoint(m,f,i,i+2,base,mid,guide,1.74,w);
 aimJoint(m,f,i+1,i+2,pivot(),foot(),to,2.16,w);
}
function hold(c,o,matrices,frames,feet){
 const m=matrices[c.id],f=frames[c.id],mm=matrices[o.id],ff=frames[o.id],q=c.pose;
 if(!q||!o.pose)return;
 const def=q.role<0,under=def?1-q.rev:q.rev,balls=envelopes(mm,ff);
 for(let j=0;j<2;j++){
  const s=j?1:-1,k=5+3*j,x=j?.057:-.045;
  const a=anchor(m,f,k,x,.233,.102),foot=()=>anchor(m,f,k+2,j?.04:-.05,.019,j?.109:.115);
  const far=s*q.sign>0;
  const upright=anchor(mm,ff,2,-s*.079,.301,.14);
  const belly=anchor(mm,ff,1,-.038*q.sign,.14,.042+s*.086*q.sign);
  const hug=anchor(mm,ff,2,far?.085*q.sign:-.063*q.sign,far?.322:.195,far?.082:.183);
  // Sweep each paw around the neck as the opposite cat rolls under it.
  const curve=anchor(mm,ff,2,-s*.116,far?.225+.118*under:.216,.158);
  const target=outside(upright.map((v,i)=>mix(mix(v,mix(belly[i],hug[i],under),q.side),curve[i],1.23*q.side*(1-q.side))),balls,.0205*f[3]);
  const amt=clamp(.879*q.press+.213*q.side,0,1);
  const pivot=()=>anchor(m,f,k+1,x,.145,.072);
  wrapArm(m,f,k,a,pivot,foot,target,s,amt);
  const b=foot();Object.assign(feet[c.id][j],{x:b[0],y:b[1],z:b[2]});
  const hip=11+3*j,hx=j?.057:-.048;
  const rear=()=>anchor(m,f,hip+2,j?.061:-.047,.016,j?-.149:-.13);
  const ha=anchor(m,f,hip,hx,.235,-.145);
  if(under>.047&&q.side>.015){
   const reach=clamp(q.kick+.192*q.alternate*s*q.sign,0,1.16);
   const pad=anchor(mm,ff,1,-q.sign*(.061+.019*s*q.sign),.173+.033*s*q.sign,.132-.057*reach);
   const padOut=outside(pad,balls,.017*f[3]);
   const weight=under*q.side*(.51+.546*reach-.312*q.back);
   for(let t=0;t<2;t++){
    aimJoint(m,f,hip+1,hip+2,anchor(m,f,hip+1,hx,.139,-.115),rear(),padOut,.32*weight);
    aimJoint(m,f,hip,hip+2,ha,rear(),padOut,.484*weight);
   }
  }else{
   const underfoot=rear();
   const lift=clamp((c.y+.026-underfoot[1])/f[3],-.056,.026)*q.press;
   m[hip*16+13]+=lift*.21;m[(hip+1)*16+13]+=lift*.56;m[(hip+2)*16+13]+=lift;
  }
 }
}
// Shoulder, forearm and thigh pads complement the softer torso. Resolve
// against the actual opponent after both rolls and floor contacts have settled.
function guardPads(m,f){
 const arm=envelopes(m,f);
 for(let j=0;j<2;j++){
  const k=5+3*j,x=j?.054:-.046,h=k+6;
  for(const [i,y,z,r] of [[k,.218,.105,.045],[k,.181,.087,.036],[k+1,.139,.074,.027],[k+1,.085,.087,.021],[h,.198,-.129,.046],[h+1,.137,-.119,.036]]){
   arm.push([...anchor(m,f,i,x,y,z),r*f[3]])
  }
 }
 return arm
}
function cushion(c,balls,m,f,feet){
 const q=c.pose,under=q.role<0?1-q.rev:q.rev;
 for(let j=0;j<4;j++){
  const rear=j>1,right=j&1,hip=(rear?11:5)+right*3;
  const strength=q.press*(rear?under*q.side:1);
  if(strength<.05)continue;
  const hx=right?.057:rear?-.048:-.045;
  const px=right?(rear?.065:.04):-.05,py=rear?.017:.019,pz=right?(rear?-.152:.109):rear?-.125:.115;
  const tip=()=>anchor(m,f,hip+2,px,py,pz);
  const wrist=()=>anchor(m,f,hip+1,hx,rear?.139:.145,rear?-.115:.072);
  const base=anchor(m,f,hip,hx,rear?.235:.233,rear?-.145:.102);
  const a=tip();
  const desired=outside(a,balls,(rear?.021:.022)*f[3]);
  desired[1]=Math.max(c.y+.023,desired[1]);
  const D=Paw.sub(desired,a);
  const len=Math.hypot(...D);
  if(len>.001){
   const amount=strength*(rear?.948:.987)*Math.min(1,.072/len);
   const want=a.map((x,i)=>x+D[i]*amount);
   for(let it=0;it<2;it++){
    aimJoint(m,f,hip+1,hip+2,wrist(),tip(),want,.203*strength);
    aimJoint(m,f,hip,hip+2,base,tip(),want,.125*strength)
   }
  }
  const b=tip();
  Object.assign(feet[j],{x:b[0],y:b[1],z:b[2]})
 }
}
// Keep interactive play, slow motion, exported animation and checks on
// exactly the same solver. Input is the two rigs after their first ground fit.
function fitPair(a,b,M,F,feet,cloud){
 contact(a,b,M,F);
 hold(a,b,M,F,feet);hold(b,a,M,F,feet);
 for(const c of [a,b])groundFit(cloud,c,M[c.id],F[c.id]);
 const pa=guardPads(M[a.id],F[a.id]),pb=guardPads(M[b.id],F[b.id]);
 cushion(a,pb,M[a.id],F[a.id],feet[a.id]);cushion(b,pa,M[b.id],F[b.id],feet[b.id]);
 for(const c of [a,b])groundFit(cloud,c,M[c.id],F[c.id],true)
}

function rig(c,time,m,frame,feet) {
 const t=time+c.id*2.91;
 const phase=c.walk*.59+c.id*1.35,pace=c.move;
 const w=clamp(c.wind*6,0,1), pain=clamp(c.stagger/.41,0,1);
 const t1=c.attack?1-c.attack/(c.spin?.38:.225):1, jab=Math.sin(Math.PI*t1);
 const turn=c.turn||1;
 const flick=Math.sin(phase)*pace,lean=Math.sin(phase*2+.5)*pace;
 const breath=Math.sin(t*3.1)*.0036;
 const sky=Math.min(1,(c.air||0)*9)*(1-pain),land=Math.sin(Math.PI*clamp((c.bounce||0)/.153,0,1));
 const air=Math.sin(pain*Math.PI)*.061+jab*.045;
 const speed=mix(0,1,pace);
 const baseScale=[5.35,5.16,5.03,5.43,5.3,5.22][c.skin]*(c.size||1);
 const direction=(c.heading??c.face)+(c.attack&&c.spin?turn*TAU*t1:0);

 frame[0]=c.x;frame[1]=c.y+Math.max(0,air+.003*pace)+.004;frame[2]=c.z;frame[3]=baseScale*.283;
 if(c.pose)return wrestleRig(c,m,frame,feet);
 const stand=-.017*speed-.035*w+.007*lean+breath-.007*jab-.028*land;
 const sway=.01*flick+.003*Math.cos(t*2.33);
 joint(m,0,-1,0,.226,0,-.027*lean+pain*.18-clamp(c.vy*.047,-.39,.29)*sky,direction,.042*flick+(.33+.35*Math.sin(pain*Math.PI))*pain*turn,0,stand,0);
 joint(m,1,0,0,.233,-.04,.213*w-.16*jab+.046*lean,.036*flick+.11*jab*turn,-.045*flick,sway,breath-.02*w,0);
 joint(m,2,1,0,.248,.114,.085*w-.035*lean,-.053*flick,0,0,breath,0);
 const off=c.face-direction;
 const headAim=(c.look||0)+Math.sin(t*1.91)*.095*(1-pace)+clamp(Math.sin(off)*.58,-.38,.38)*(1-jab);
 joint(m,3,2,0,.315,.156,-.11-.081*Math.cos(direction)-Math.sin(t*2.55)*.039-.08*w+.26*jab-.04*pain,headAim-.053*flick,Math.sin(t*2.36)*.055+.074*flick);
 for(let j=0;j<2;j++){
  const side=j?1:-1,front=5+3*j,rear=11+3*j;
  const eartwitch=Math.pow(Math.max(0,Math.sin(t*4.14+2.4*j)),18);
  joint(m,j?23:4,3,.041*side,.38,.163,-.35*w-.19*eartwitch-.48*pain,.05*side,-side*(.5*w+pain*.57+.145*eartwitch));
  // Front legs reach, then fold at the elevated carpal joint for the swing.
  const arm=side===turn||c.spin?jab:jab*.47;
  const gait=phase+Math.PI*j;
  const s=Math.cos(gait)*pace;
  const rise=Math.max(0,-Math.sin(gait))*pace;
  const fx=j?.057:-.045;
  const swing=-.472*s+.18*rise+.4*w-.91*arm-.3*pain-.63*sky;
  joint(m,front,1,fx,.233,.102,swing,0,side*(.09*w+.13*pain+.18*arm),0,.02*rise-.01*s,.014*s);
  joint(m,front+1,front,fx,.145,.072,-.25*rise-.78*w-.36*arm+.21*pain);
  joint(m,front+2,front+1,fx,.038,.095,-swing+.38*w+.22*rise-.35*arm,0,-.14*arm*turn,0,.001*rise,.003);
  const hx=j?.057:-.048;
  const hphase=gait+Math.PI*(.506+.36*pace);
  const foot=Math.cos(hphase)*pace;
  const lift=Math.max(0,-Math.sin(hphase))*pace;
  joint(m,rear,0,hx,.235,-.145,-.4*foot-.23*lift-.22*w+.43*jab+.4*pain+.44*sky,0,side*.06*w,0,.015*lift,.013*foot);
  joint(m,rear+1,rear,hx,.139,-.115,.41*lift+.36*w-.32*jab);
  joint(m,rear+2,rear+1,hx,.068,-.17,.14*foot-.23*lift-.12*w+.18*jab);
  plant(m,front+2,j?.04:-.05,.004,.109,.002+rise*.051,(1-arm)*(.98-pain*.91)*(1-sky),frame,feet[j]);
  plant(m,rear+2,j?.067:-.05,.003,j?-.152:-.127,.002+lift*.049,(1-jab*.83)*(.98-.77*pain)*(1-sky),frame,feet[j+2]);
 }
 for(let j=0;j<6;j++){
  const pulse=Math.sin(t*3.31-j*.58)*.12;
  const tailStyle=traits(c)[2];
  const drop=pace*.72+jab*.64+w*.4+sky*.91+(tailStyle===1?.61:tailStyle===2?.165:0);
  const a=j===0?-.305-drop-.144*Math.cos(t*1.7):-.115+Math.sin(t*2.45-j*.48)*.055+.054*pace+(tailStyle===1?.224:tailStyle===2?-.065:0);
  joint(m,17+j,j===0?0:16+j,...tail[j],a,pulse+.04*flick,.115*Math.cos(t*2.41-.66*j)+.13*pain);
 }
 if(c.ground&&c.y>=0){
  // Rotate the whole grounded pose about the support plane after planting
  // individual feet. Preserve fore/hind separation even on diagonal traverses.
  const [sx,sz]=Paw.map.slope(c.x,c.z,c.y);
  if(sx||sz){
   const at=[c.x,c.y,c.z];
   aimJoint(m,frame,0,23,at,[c.x,c.y+1,c.z],[c.x-sx,c.y+1,c.z-sz],.47);
   frame[1]+=.016*clamp(Math.hypot(sx,sz)*4.25,0,1);
   for(let j=0;j<4;j++){
    const r=j&1,back=j>1;
    const p=anchor(m,frame,7+j*3,r?(back?.067:.04):-.05,back?.003:.004,back?(r?-.152:-.127):.109);
    Object.assign(feet[j],{x:p[0],y:p[1],z:p[2]})
   }
  }
 }
}
function model(gl,data){
 const [n,ne]=new Uint32Array(data,0,2);
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(data,8,n*24),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(data,8+n*24,ne),gl.STATIC_DRAW);
 for(const [i,l,k,b,off] of [[0,3,gl.SHORT,false,0],[1,2,gl.UNSIGNED_SHORT,true,6],[2,3,gl.BYTE,true,10],[3,4,gl.UNSIGNED_BYTE,false,14],[4,4,gl.UNSIGNED_BYTE,true,18]]){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,l,k,b,24,off)
 }
 return {vao,ne}
}
class Cats{
 constructor(gl,data,texture){
  this.cloud=supportCloud(data);this.gl=gl;this.small=model(gl,data);this.large=this.small;
  this.u=Paw.program(gl,VS,FS,['bones','vp','ground','slope','camera','frame','mode','shell','skinMap','coat','alpha','light','contact','shadowMap','lightVP','texel','mood','traits','locked','partner[0]']);
  this.matrices=Array.from({length:6},()=>new Float32Array(24*16));
  this.frames=Array.from({length:6},()=>new Float32Array(4));
  this.feet=Array.from({length:6},()=>Array.from({length:4},()=>({})));
  this.tex=Paw.texture(gl,texture,true,4)
 }
 upgrade(data){this.large=model(this.gl,data)}
 draw(g,cam,t,env){
  const gl=this.gl,u=this.u;
  gl.useProgram(u.pr);gl.uniformMatrix4fv(u.vp,false,cam.vp);gl.uniform3fv(u.camera,cam.eye);
  env.setShadow(u);
  gl.uniform1f(u.light,g.stage===2?.21:.04);gl.uniform1i(u.skinMap,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tex);
  const list=[],partners=[];
  for(const c of g.cats){
   const i=c.id,p=Paw.project(cam,c.x,c.y+.36,c.z);
   if(i&&!c.pose&&(p.d<.48||p.d<1.22&&Math.abs(p.x-cam.cx)<p.s*.295||i&&(p.d<.1||p.x<-p.s*1.3||p.x>cam.w+p.s*1.3||p.y<-p.s||p.y>cam.h+p.s)))continue;
   rig(c,t,this.matrices[i],this.frames[i],this.feet[i]);if(c.pose)groundFit(this.cloud,c,this.matrices[i],this.frames[i]);list.push([c,p])
  }
  for(const h of g.pairs){
   const a=g.cats[h.a],b=g.cats[h.b];
   fitPair(a,b,this.matrices,this.frames,this.feet,this.cloud);
   for(const c of [a,b]){
    const m=this.matrices[c.id],f=this.frames[c.id];
    const pads=envelopes(m,f);
    for(let j=0;j<2;j++)pads.push([...anchor(m,f,j?10:7,j?.043:-.05,.021,.112),f[3]*.026]);
    partners[c===a?b.id:a.id]=new Float32Array(pads.flat())
   }
  }
  gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);gl.depthMask(false);
  for(let pass=0;pass<=(env.low?1:2);pass++){
   if(pass===1){gl.disable(gl.STENCIL_TEST);gl.depthMask(true)}
   gl.uniform1i(u.mode,pass===0?1:0);gl.uniform1f(u.shell,pass===2?1:0);
   for(const [c,p] of list){
    if(pass===2&&(p.s<157||c.id&&p.d>4.25))continue;
    const i=c.id,model=pass&&(!i||p.s>135)?this.large:this.small;
    gl.bindVertexArray(model.vao);
    gl.uniformMatrix4fv(u.bones,false,this.matrices[i]);gl.uniform4fv(u.frame,this.frames[i]);
    gl.uniform4fv(u.traits,traits(c));gl.uniform3fv(u.mood,expression(c,t));
    gl.uniform1f(u.locked,partners[i]?c.pose.press:0);
    if(partners[i]&&pass)gl.uniform4fv(u['partner[0]'],partners[i]);
    gl.uniform1i(u.coat,c.skin);gl.uniform1f(u.contact,c.flare?-.57*clamp(c.flare/.1,0,1):c.surge*4.6+(c.mint?.45:0));
    const floor=Paw.map.surface(c.x,c.z,.2);
    if(pass===0)gl.uniform2fv(u.slope,Paw.map.slope(c.x,c.z,floor));
    gl.uniform1f(u.ground,floor);gl.uniform1f(u.alpha,pass===0?clamp(1-(c.y-floor)*.45,.3,1):1);
    gl.drawElements(gl.TRIANGLES,model.ne,gl.UNSIGNED_SHORT,0)
   }
  }
  gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE)
 }
}
Object.assign(Paw,{Cats,rig,groundFit,supportCloud,anchor,hold,contact,fitPair});
})();
