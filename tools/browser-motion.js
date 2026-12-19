/* Standalone builds only. TapTap handles permissions and axis conversion itself. */
(function(){
'use strict';
const rad=Math.PI/180;
// DeviceMotion rotation rates use device X/Y/Z, in degrees per second.
// They are not DeviceOrientation Euler angles. Rotate once into screen space.
function screenRates(r,angle){
 if(!r||![r.alpha,r.beta,r.gamma].some(Number.isFinite))return null;
 const number=v=>Number.isFinite(v)?v:0;
 const x=number(r.alpha),y=number(r.beta);
 const q=(Math.round(number(angle)/90)%4+4)%4;
 return {rotX:[x,-y,-x,y][q]*rad,rotY:[y,x,-y,-x][q]*rad}
}
Paw.browserMotion=function(status,sample){
 const motion=window.DeviceMotionEvent;
 if(!window.isSecureContext||!motion)return null;
 let generation=0,allowed=false,previous=null,settleUntil=0;
 function read(e){
  const angle=screen.orientation?.angle??window.orientation??0;
  const rates=screenRates(e.rotationRate,angle);
  if(!rates)return;
  const t=performance.now();
  if(previous!==null&&angle!==previous)settleUntil=t+180;
  previous=angle;
  sample(t<settleUntil?{t,rotX:0,rotY:0}:{t,...rates})
 }
 return async function send(type,{action}){
  if(type!=='motion'||action==='recenter')return;
  const ticket=++generation;
  window.removeEventListener('devicemotion',read);
  if(action!=='start')return;
  if(!allowed&&typeof motion.requestPermission==='function'){
   let granted=false;
   try{granted=await motion.requestPermission()==='granted'}catch(_){}
   // A pause, tab switch or stop may have happened under the system sheet.
   if(generation!==ticket)return;
   if(!granted){status({ok:false,permission:'denied'});return}
   allowed=true
  }
  previous=null;settleUntil=0;
  window.addEventListener('devicemotion',read,{passive:true});
  status({ok:true,permission:'granted'})
 }
};
})();
