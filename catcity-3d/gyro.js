/* TapTap Play supplies screen-aligned angular velocity in rad/s. Integrate
   each sample once, independently of the screen and the room tick rates. */
(function(){
'use strict';
const {clamp}=Paw;
const rate=v=>Math.sign(v)*clamp(Math.abs(v)-.025,0,4);
class GyroCamera{
 constructor(send,unavailable){
  this.send=send;this.unavailable=unavailable;
  this.enabled=false;this.active=false;this.last=null
 }
 start(){
  if(!this.enabled||this.active)return;
  this.active=true;this.last=null;this.received=performance.now();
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
  else if(performance.now()-this.received>2500)this.fail()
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
  g.yaw-=rate(s.rotY)*dt*1.4;
  g.pitch=clamp(g.pitch-rate(s.rotX)*dt,-.08,1.135)
 }
}
Paw.GyroCamera=GyroCamera;
})();
