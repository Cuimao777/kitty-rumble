/* TapTap Play supplies screen-aligned angular velocity in rad/s. Integrate
   each sample once, independently of the screen and the room tick rates. */
(function(){
'use strict';
const {clamp}=Paw;
// Gain belongs after the noise filter and before the angular speed limit.
const rate=(v,speed)=>Math.sign(v)*clamp((Math.abs(v)-.025)*speed,0,4);
class GyroCamera{
 constructor(send,unavailable,saved){
  this.send=send;this.unavailable=unavailable;
  this.enabled=false;this.active=false;this.last=null;
  this.settings={flat:saved?.flat===true,flipX:saved?.flipX===true,flipY:saved?.flipY===true};
  this.speed=saved?.speed
 }
 set speed(v){this.settings.speed=Number.isFinite(v)?clamp(Math.round(v*10)/10,.2,3):1}
 get speed(){return this.settings.speed}
 grant(){
  if(this.active&&this.received===null)this.received=performance.now()
 }
 start(){
  if(!this.enabled||this.active)return;
  this.active=true;this.last=null;this.received=null;this.requested=performance.now();
  this.send('motion',{action:'start',hz:60,recenter:true})
 }
 stop(){
  if(!this.active)return;
  this.active=false;this.last=null;this.send('motion',{action:'stop'})
 }
 recenter(){
  this.last=null;
  if(this.active)this.send('motion',{action:'recenter'})
 }
 fail(){
  if(!this.active)return;
  this.enabled=false;this.stop();this.unavailable()
 }
 update(){
  if(!this.active)this.start();
  // A permission sheet can remain open for much longer than a sample gap.
  // Hosts without status messages can start the stream with a sample.
  else if(this.received===null?performance.now()-this.requested>60000:
          performance.now()-this.received>2500)this.fail()
 }
 sample(s,g){
  if(!this.active||!s||![s.t,s.rotX,s.rotY].every(Number.isFinite))return;
  if(this.last!==null&&s.t<=this.last)return;
  this.received=performance.now();
  const dt=this.last===null?0:(s.t-this.last)*.001;
  this.last=s.t;
  // The first sample after a gap is a new baseline. During a clinch the
  // camera follows the paired pose, and touch can still override its orbit.
  if(!dt||dt>.12||g.pair)return;
  const {speed,flat,flipX,flipY}=this.settings;
  g.yaw-=rate(s.rotY,speed)*dt*(flipX?-1.4:1.4);
  if(!flat)g.pitch=clamp(g.pitch-rate(s.rotX,speed)*dt*(flipY?-1:1),-.08,1.135)
 }
}
Paw.GyroCamera=GyroCamera;
})();
