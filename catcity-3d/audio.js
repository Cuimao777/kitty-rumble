/* Kitty Rumble. Local Web Audio mix. No sound is made before player interaction.
   Music uses the recording's downbeats. Combat always follows simulation time. */
(function(){
'use strict';
const {clamp,map,soundbank:{bars,slices}}=Paw;
const levels={music:78,fx:90,cats:89,air:56};
const trim={music:.655,fx:.98,cats:.875,air:.201};
const samples={cats:'meows.mp3',fx:'pads.mp3',air:'skyline.mp3',music:'neon.mp3'};
const random=(a,b)=>a+(b-a)*Math.random();
function glide(param,value,now,secs=.04){
 param.setTargetAtTime(value,now,secs)
}
function amp(ctx,to,value=1){
 const g=ctx.createGain();g.gain.value=value;g.connect(to);return g
}
function place(ctx,to,pan,moving=false){
 if(!ctx.createStereoPanner||!moving&&Math.abs(pan)<.005)return to;
 const node=ctx.createStereoPanner();node.pan.value=clamp(pan,-.92,.92);node.connect(to);return node
}
function fadeOut(v,now,span=.016){
 try{
  const p=v.gain.gain;
  if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(now);
  else{const val=p.value;p.cancelScheduledValues(now);p.setValueAtTime(val,now)}
  p.linearRampToValueAtTime(0,now+span);
  v.node.stop(now+span+.002)
 }catch(_){}
}
// Each slot is four complete bars. Switching before the downbeat preserves the
// next attack. Linear fades are phase-coherent when advancing to the next slot.
class Score{
 constructor(engine){
  this.engine=engine;
  const a=this.ctx=engine.ctx;
  this.filter=a.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=-.65;
  this.filter.frequency.value=12000;this.filter.connect(engine.buses.music);
  this.duck=amp(a,this.filter);this.fader=amp(a,this.duck,0);
  this.active=new Set();this.mode='';this.lastSlot=-1;this.next=0;this.heat=0;this.round=null;
  this.measure=0;this.final=0;this.vol=-1;this.tone=0;this.lift=0
 }
 contact(power=1){
  const t=this.ctx.currentTime;
  this.heat=Math.max(this.heat,t+power*4.25)
 }
 dip(level,hold=.095,release=.12){
  const t=this.ctx.currentTime,p=this.duck.gain;
  if(this.lift>t&&level>this.depth)return;
  this.depth=level;this.lift=t+hold;
  p.cancelScheduledValues(t);
  p.setTargetAtTime(level,t,.009);p.setTargetAtTime(1,this.lift,release)
 }
 remember(){
  const now=this.ctx.currentTime;
  if(this.mode!=='match'||!this.round||this.round.over)return;
  // A second phrase may already be scheduled. Resume the one actually heard.
  const v=[...this.active].find(x=>x.stamp<=now+.061&&x.end>now+.09);
  if(v)this.book={game:this.round,time:this.round.time,slot:v.slot,offset:Math.max(0,now-v.stamp),
   measure:v.measure,final:v.final}
 }
 stop(span=.078){
  const t=this.ctx.currentTime;
  this.remember();
  for(const v of this.active)fadeOut(v,t,span);
  this.active.clear();this.mode='';this.next=0;this.measure=0;this.final=0;this.lastSlot=-1;this.vol=-1;
  this.heat=this.lift=0;
  this.duck.gain.cancelScheduledValues(t);glide(this.duck.gain,1,t,.08)
 }
 choose(mode,g,hot,remaining){
  const i=this.measure++;
  if(mode==='last')return [12,13,14,10][i%4];
  if(mode==='chase')return [6,7,8,11][i%4];
  if(mode==='drill')return [2,0,5,3,9,1][i%6];
  if(mode==='start'||mode==='look')return [0,5,2,9,0,3][i%6];
  if(mode==='demo')return [0,1,2,5][i%4];
  if(this.final||remaining<=16.35){
   if(!this.final){
    this.final=remaining<2.25?3:remaining<9.3?2:1;
    if(remaining>3.6)this.engine.fx('rise',.32,0,1,'music')
   }else this.final=this.final%3+1;
   return 11+this.final
  }
  // Vary the arrangement across rounds while keeping a recognisable entrance.
  const opening=[1,3,6][g.stage]??1;
  if(!i)return opening;
  const drive=[2,3,4,6,7,8,9,10,11];
  const rest=[5,2,0,9,3];
  const set=hot?drive:rest;
  const next=set.indexOf(this.lastSlot)+1;
  return next?set[next%set.length]:set[(i+opening)%set.length]
 }
 cue(slot,stamp,offset=0){
  const ctx=this.ctx,b=this.engine.buffers.music;
  const n=ctx.createBufferSource(),gain=amp(ctx,this.fader,0);
  n.buffer=b;n.connect(gain);
  const cross=.048,pre=.061,start=stamp-pre,end=stamp+bars[slot+1]-bars[slot]-offset;
  const v={node:n,gain,slot,stamp:stamp-offset,end,measure:this.measure,final:this.final};this.active.add(v);
  n.onended=()=>{this.active.delete(v);n.disconnect();gain.disconnect()};
  const weight=slot===0?1.37:slot===5?1.13:slot===12?.92:1;
  gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(weight,start+cross);
  gain.gain.setValueAtTime(weight,end-pre);gain.gain.linearRampToValueAtTime(0,end-pre+cross);
  n.start(start,bars[slot]-pre+offset);n.stop(end-.005);
  this.lastSlot=slot;this.next=end
 }
 update(mode,g){
  const ctx=this.ctx,t=ctx.currentTime;
  if(!mode||!this.engine.mix.music||!this.engine.buffers.music){
   if(this.mode)this.stop();
   return
  }
  const entering=mode!==this.mode||mode==='match'&&this.round!==g;
  if(entering){
   const heat=this.heat;
   if(this.mode)this.stop(.16);
   this.mode=mode;this.round=g;this.next=t+.073;this.measure=0;this.final=0;
   if(mode==='match'||mode==='drill')this.heat=Math.max(heat,t+2.9)
   if(mode==='match'){
    const mark=this.book;this.book=null;
    if(mark?.game===g&&Math.abs(mark.time-g.time)<.47){
     this.final=mark.final;this.measure=mark.measure;this.cue(mark.slot,this.next,mark.offset)
    }
   }
  }
  const game=mode==='match',fight=game&&g.pair,rush=game&&g.time<16;
  const hot=this.heat>t||rush||mode==='chase'||mode==='last';
  const vol=mode==='demo'?.22:mode==='look'?.66:mode==='drill'?(hot?.96:.81):
   game?(fight?.91:rush?1.04:hot?1:.85):1;
  const tone=mode==='demo'?3600:mode==='look'?4700:mode==='start'?10200:
   fight?5200:hot?17400:mode==='drill'?8200:6800;
  if(vol!==this.vol){glide(this.fader.gain,vol,t,entering?.069:.137);this.vol=vol}
  if(tone!==this.tone){glide(this.filter.frequency,tone,t,entering?.05:.154);this.tone=tone}
  if(t+.43>=this.next){
   const at=Math.max(t+.07,this.next);
   const remaining=g.time-(at-t),slot=this.choose(mode,g,hot,remaining);
   // Hit-stop or a slow device can leave a partial phrase before the finale.
   // Use its last 1–3 full bars as a pickup, preserving the real downbeat.
   const count=game&&!this.final?clamp(Math.round((remaining-15.1)/1.86),1,4):4;
   const offset=(bars[slot+1]-bars[slot])*(1-count/4);
   this.cue(slot,at,offset)
  }
 }
}
class RooftopAudio{
 constructor(mix){
  this.ctx=null;this.mute=false;this.hostMute=false;this.on=false;
  this.mix={...levels};this.buses={};this.jobs={};this.bytes={};this.buffers={};
  this.last={};this.bags={};this.playing=new Set();this.calls=new Set();this.pending=null;
  this.nextCall=0;this.throttle={};this.ambience=null;this.sec=-1;this.preview='start';
  this.bed=0;this.trails=new Map();this.clock=0;this.nextPan=0;this.ballIds=new Set();this.setMix(mix);
 }
 get active(){return this.on&&!this.mute&&!this.hostMute}
 get state(){return this.ctx?.state||'none'}
 get audible(){return !!(this.active&&this.ctx&&this.ctx.state==='running')}
 setMix(mix={}){
  for(const k of Object.keys(levels)){
   const v=mix?.[k];
   if(Number.isFinite(v))this.mix[k]=clamp(Math.round(v),0,100);
   if(this.buses[k])glide(this.buses[k].gain,this.mix[k]*trim[k]/100,this.ctx.currentTime,.017)
  }
  return this.mix
 }
 warm(){
  // Do not gate the opening frame on a single audio asset. Each can fail alone.
  for(const [k,file] of Object.entries(samples)){
   this.bytes[k]??=fetch(window.PAW_FILES?.[file]||file,{priority:k==='music'||k==='air'?'low':'auto'})
    .then(r=>{if(!r.ok)throw Error(file);return r.arrayBuffer()}).catch(()=>null)
  }
 }
 prepare(){
  this.warm();
  const a=this.ctx;
  for(const k of Object.keys(samples)){
   this.jobs[k]??=this.bytes[k].then(b=>b?a.decodeAudioData(b):null).then(buf=>{
    this.buffers[k]=buf;
    if(k==='cats')this.deliver();
    return !!buf
   }).catch(()=>{this.buffers[k]=null;return false})
  }
  this.decode=this.jobs.cats
 }
 init(context){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  const a=this.ctx=context||new AC({latencyHint:'interactive'});
  const safety=a.createWaveShaper(),curve=new Float32Array(2049);
  for(let i=0;i<curve.length;i++){
   const x=(i-1024)/1024,abs=Math.abs(x);
   curve[i]=abs<.72?x:Math.sign(x)*(.72+.21*Math.tanh((abs-.72)/.21))
  }
  safety.curve=curve;safety.connect(a.destination);
  const comp=a.createDynamicsCompressor();comp.threshold.value=-10;comp.knee.value=9;
  comp.ratio.value=5;comp.attack.value=.003;comp.release.value=.143;
  comp.connect(amp(a,safety,.81));this.bus=amp(a,comp,.93);
  for(const k of Object.keys(levels))this.buses[k]=amp(a,this.bus,this.mix[k]*trim[k]/100);
  // Two short facade reflections rather than a long indoor reverb tail.
  for(const [dt,side,level] of [[.036,-.62,.082],[.079,.64,.045]]){
   const delay=a.createDelay(.11);delay.delayTime.value=dt;
   const wall=a.createBiquadFilter();wall.type='lowpass';wall.frequency.value=2900;
   this.buses.fx.connect(delay);delay.connect(wall);wall.connect(amp(a,place(a,this.bus,side),level))
  }
  this.score=new Score(this);
  this.prepare();
  a.addEventListener('statechange',()=>this.deliver())
 }
 sync(gesture=false){
  try{
   if(!this.ctx&&gesture&&this.active)this.init();
   const a=this.ctx;if(!a)return;
   if(this.active){
    if(a.state!=='running'||this.halted)a.resume().catch(()=>{});
    this.halted=false
   }else{
    this.halted=true;this.silence(true);this.stopBed(true);this.score?.stop(0);
    if(a.state!=='closed')a.suspend().catch(()=>{})
   }
  }catch(_){}
 }
 deliver(){
  const v=this.pending;
  if(v&&this.audible&&this.buffers.cats){
   this.pending=null;if(performance.now()-v.at<620)this.speak(...v.args)
  }
 }
 stopCalls(fast=false){
  this.pending=null;this.nextCall=0;
  for(const v of this.calls)fadeOut(v,this.ctx.currentTime,fast?0:.031);
  this.calls.clear()
 }
 silence(fast=false){
  this.sample=null;
  this.stopCalls(fast);
  for(const v of this.playing)fadeOut(v,this.ctx.currentTime,fast?0:.015);
  this.playing.clear();this.throttle={};this.trails.clear()
 }
 choose(k,bank=CatSongs){
  let bag=this.bags[k];
  if(!bag?.length){
   bag=this.bags[k]=bank[k].map((v,i)=>i);
   for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
   const i=bag.length-1;
   if(bag[i]===this.last[k])[bag[i],bag[0]]=[bag[0],bag[i]]
  }
  return this.last[k]=bag.pop()
 }
 // All one-shots use an attack/release and a tracked lifetime, including
 // scheduled ones. Jumping out and reopening a drill cannot leak a late kick.
 play(buffer,slice,bus,level,pan=0,rate=1,delay=0,group=this.playing,dull=false){
  if(!this.active||!this.ctx||!buffer||!slice||level<.002||!this.mix[bus])return;
  const ctx=this.ctx,t=ctx.currentTime+delay,voice=group===this.calls;
  if(group.size>=26){
   const quiet=[...group].reduce((a,b)=>a.level<b.level?a:b);
   if(level<=quiet.level)return;
   fadeOut(quiet,ctx.currentTime);group.delete(quiet)
  }
  const [start,len]=slice,dur=len/rate;
  const node=ctx.createBufferSource(),side=place(ctx,this.buses[bus],pan,voice),gain=amp(ctx,side,0);
  const item={node,gain,level,bus,pan:side.pan};group.add(item);
  node.buffer=buffer;node.playbackRate.value=rate;
  if(dull){
   const wall=ctx.createBiquadFilter();wall.type='lowpass';wall.frequency.value=1820;
   node.connect(wall);wall.connect(gain)
  }else node.connect(gain);
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+(voice?.012:.0009));
  gain.gain.setValueAtTime(level,t+dur-(voice?Math.min(.135,dur*.17):.009));
  gain.gain.linearRampToValueAtTime(0,t+dur);
  node.onended=()=>{group.delete(item);node.disconnect();gain.disconnect()};
  node.start(t,start,len);node.stop(t+dur+.004);
  return item
 }
 speak(k,volume=1,pan=0,priority=1,specific=-1,follow=null){
  if(!this.active||!this.ctx||!CatSongs[k]||!this.mix.cats)return;
  if(!this.buffers.cats||!this.audible){
   if(!this.pending||priority>=this.pending.args[3])this.pending={args:[k,volume,pan,priority,specific,follow],at:performance.now()};
   return
  }
  const t=this.ctx.currentTime;
  if(priority<3&&(t<this.nextCall-(priority>1?.29:0)||this.calls.size>=2))return;
  if(priority>=3)this.stopCalls();
  const i=specific<0?this.choose(k):specific,slice=CatSongs[k][i];
  const rate=priority===3?1:random(.979,1.026);
  const dur=slice[1]/rate,level=volume*(k==='purr'?1.02:k==='duel'?.86:.93);
  const v=this.play(this.buffers.cats,slice,'cats',level,pan,rate,0,this.calls);
  if(!v)return;
  v.follow=follow;
  if(priority!==3&&volume>.5)this.score.dip(.84,Math.min(.58,dur*.56),.147);
  this.nextCall=t+(priority===3?dur:Math.min(1.57,dur*(k==='warn'?.73:.87)+.16));
  return i
 }
 fallback(name,bus,level,pan){
  // Short local response while the sample bank is decoding on a slow link.
  if(!this.ctx||!this.active||!this.mix[bus]||level<.2||this.playing.size>12)return;
  const a=this.ctx,t=a.currentTime,node=a.createOscillator(),gain=amp(a,place(a,this.buses[bus],pan),0);
  const chime=['ui','fish','gold','take','win','full','time'].includes(name);
  node.type=chime?'sine':'triangle';node.connect(gain);
  node.frequency.setValueAtTime(chime?587.33:179,t);node.frequency.exponentialRampToValueAtTime(chime?880:57,t+.093);
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level*(chime?.19:.39),t+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.145);
  const v={node,gain,level,bus};this.playing.add(v);
  node.onended=()=>{this.playing.delete(v);node.disconnect();gain.disconnect()};
  node.start(t);node.stop(t+.15)
 }
 fx(name,level,pan=0,rate=1,bus='fx',delay=0,dull=false){
  if(!this.active||!this.ctx||level<.009||!slices[name]||!this.mix[bus])return;
  if(!this.buffers.fx)return this.fallback(name,bus,level,pan);
  const slice=slices[name][this.choose(name,slices)];
  return this.play(this.buffers.fx,slice,bus,level,pan,rate,delay,this.playing,dull)
 }
 tick(){this.fx('ui',.235)}
 meter(columns){
  if(!this.audible||!this.buffers.music||!this.mix.music||!this.preview)return;
  const t=this.ctx.currentTime;
  if(this.readAt>t)return;
  this.readAt=t+.041;
  if(!this.analyser){
   const n=this.analyser=this.ctx.createAnalyser();
   n.fftSize=1024;n.smoothingTimeConstant=.66;
   n.minDecibels=-78;n.maxDecibels=-23;
   this.spectrum=new Uint8Array(n.frequencyBinCount);
   this.buses.music.connect(n)
  }
  const values=this.spectrum;
  this.analyser.getByteFrequencyData(values);
  let lo=1;
  for(let i=0;i<columns.length;i++){
   const hi=Math.min(values.length,Math.max(lo+1,Math.round(2**((i+1)*.657))));
   let peak=0;
   for(let j=lo;j<hi;j++)peak=Math.max(peak,values[j]);
   columns[i].style.setProperty('--level',(.095+.905*peak/255).toFixed(2));lo=hi
  }
 }
 gate(name,hold){
  const t=this.ctx.currentTime;
  if(t<this.throttle[name])return false;
  this.throttle[name]=t+hold;return true
 }
 stopBed(fast=false){
  if(this.ambience)fadeOut(this.ambience,this.ctx.currentTime,fast?0:.126);
  this.ambience=null;this.bed=0
 }
 environment(mode,player,yaw){
  const scene=mode&&this.buffers.air&&this.mix.air;
  if(!scene){if(this.ambience)this.stopBed();return}
  const a=this.ctx,t=a.currentTime;
  if(!this.ambience){
   const node=a.createBufferSource(),filter=a.createBiquadFilter(),gain=amp(a,this.buses.air,0);
   node.buffer=this.buffers.air;node.loop=true;
   filter.type='lowpass';filter.frequency.value=5700;filter.Q.value=-.8;
   node.connect(filter);filter.connect(gain);node.start(t,Math.random()*6);
   node.onended=()=>{node.disconnect();filter.disconnect();gain.disconnect()};
   this.ambience={node,gain,filter};this.windAt=t+random(1.2,4.8);this.zone=-1
  }
  const z=player.zone||0;
  const bed=mode==='demo'?.27:mode==='look'?.74:mode==='drill'?.81:[1,1.2,.98,1.36,1.06][z]||1;
  if(bed!==this.bed||z!==this.zone){
   this.zone=z;this.bed=bed;
   glide(this.ambience.gain.gain,bed,t,.39);
   glide(this.ambience.filter.frequency,[3750,8300,2840,5550,4900][z]||4500,t,.52)
  }
  if(t>this.windAt&&mode==='match'){
   this.windAt=t+random(4.1,7.8);
   if(z===1||z===4||z===3){
    const p=Math.cos(yaw+.7)*.56;
    this.fx(z===3?'swing':'roll',.17,p,.43,'air');
    this.fx('roll',.12,p*.7,.38,'air',.41)
   }
  }
 }
 update(g,page,studio,waiting,orbit=0){
  if(!this.audible)return;
  let mode='';
  if(page==='mix'){
   mode=this.preview;
   this.previewTick()
  }else if(studio.open)mode=studio.isReview?'':studio.practice?'drill':'look';
  else if(!page||page==='live'){
   if(!g.over)mode=g.demo?'demo':waiting||!g.started?'look':'match'
  }
  const p=studio.open?studio.scene.player:g.player;
  const yaw=studio.open?studio.yaw:g.yaw+orbit;
  const t=this.ctx.currentTime;
  if((mode==='match'||mode==='drill')&&t>=this.nextPan){
   this.nextPan=t+.035;
   const xx=Math.cos(yaw),zz=Math.sin(yaw);
   for(const v of this.calls){
    const q=v.follow;if(!q||!v.pan)continue;
    const dx=q.x-p.x,dz=q.z-p.z,dist=Math.hypot(dx,dz);
    const room=clamp(dist*.33,.31,.81);
    glide(v.pan,(dx*xx+dz*zz)*room/Math.max(.81,dist),t,.043)
   }
   if(mode==='match')this.flybys(g,xx,zz,t)
  }
  if(mode==='match'){
   if(t>=this.clock){
    this.clock=t+.124;
    if(p.grip||p.mint||p.move>.95||g.cats.some(o=>o!==p&&(o.x-p.x)**2+(o.z-p.z)**2<8.1))this.score.contact(.62)
   }
   const sec=Math.ceil(g.time);
   if(this.sec!==sec&&sec>0&&sec<=5){
    this.fx('time',sec===1?.41:.28,0,sec===1?1.5:1)
   }
   this.sec=sec;
   if(g.duel)this.footprints(g,yaw)
  }else this.sec=-1;
  this.score.update(mode,g);
  this.environment(page==='mix'?'look':mode,p,yaw)
 }
 // One audible pass per incoming yarn ball, also when the owner is offscreen.
 flybys(g,xx,zz,t){
  if(this.tracked!==g){this.tracked=g;this.ballIds.clear()}
  const p=g.player;
  for(const b of g.balls){
   if(b.owner===p.id||this.ballIds.has(b.id))continue;
   const x=b.x-p.x,z=b.z-p.z,d=Math.hypot(x,z);
   if(d>3.19||Math.abs(b.y-p.y-.36)>1.55||!map.sees(b,p,.24))continue;
   this.ballIds.add(b.id);
   if(!this.gate('incoming',.177))continue;
   const prev=b.trail?.[0];
   const vx=b.vx??(prev?(b.x-prev[0])*20:0),vz=b.vz??(prev?(b.z-prev[2])*20:0);
   if(vx*x+vz*z>0)continue;
   const side=x*xx+z*zz;
   const v=this.fx('sweep',.341,clamp(side*.49,-.87,.87)||.01,.739);
   if(v?.pan)v.pan.linearRampToValueAtTime(clamp((side+(vx*xx+vz*zz)*.217)*.69,-.91,.91),t+.173)
  }
 }
 demoSound(name){
  this.silence();
  const c={x:0,z:0,y:0,turn:1,id:0},o={x:1.02,z:.1,y:0,id:1};
  const h={style:2,sign:1,a:0,b:1,decision:1};
  const list=name==='brawl'?[
   [0,'swing'],[.132,'bind'],
   ...Paw.wrestleBeats[2].map((at,beat)=>[.132+at,'scrap',{beat,thump:[2,6,9].includes(beat)}]),
   [.132+Paw.wrestleLength,'hit',{c:o,o:c,kind:'wrestle',heavy:true}]
  ]:[[0,'item',{kind:'ball'}],[.33,'bounce'],[.61,'item',{kind:'box'}],[.98,'guard'],
     [1.55,'item',{kind:'mint'}],[2.64,'item',{kind:'tuna'}]];
  this.sample={name,list,game:{player:c},data:{c,o,h},t:null}
 }
 previewTick(){
  const s=this.sample;if(!s)return;
  if(!this.buffers.fx&&this.buffers.fx!==null)return;
  const now=this.ctx.currentTime;
  s.t??=now;
  while(s.list.length&&s.list[0][0]<=now-s.t){
   const [,k,d]=s.list.shift();
   this.event(k,{...s.data,...d},s.game,0)
  }
  if(!s.list.length&&now-s.t>3.21)this.sample=null
 }
 // The room sends transforms, not footstep packets. Integrate travel on each
 // client to avoid more traffic, without writing to the authoritative game.
 footprints(g,yaw){
  for(const c of g.cats){
   const t=this.trails.get(c)||{x:c.x,z:c.z,step:0};
   const d=Math.hypot(c.x-t.x,c.z-t.z);
   if(c.move>.27&&c.ground&&!c.attack&&!c.grip&&d<.84){
    t.step+=d;if(t.step>.51){t.step-=.51;this.event('step',{c},g,yaw)}
   }else t.step=0;
   t.x=c.x;t.z=c.z;this.trails.set(c,t)
  }
 }
 surface(c){
  if(c.y>.24+map.height(c.x,c.z)){
   const prop=map.props.find(o=>map.contains(o,c.x,c.z,.224)&&Math.abs(o.y-c.y)<.16);
   if(prop)return ['ac','vent','tank','pipe'].includes(prop.k)?'stepMetal':'stepWood'
  }
  return map.ramps.some(r=>map.contains(r,c.x,c.z)&&Math.abs(c.y-map.rampTop(r,c.x,c.z))<.093)?'stepWood':'stepStone'
 }
 event(type,d,game,yaw){
  if(!this.active||!this.ctx||!this.score)return;
  const {c,o,kind,heavy}=d,p=game.player;
  const point=d.b||(o===p?c:o)||c||p;
  const dx=point.x-p.x,dz=point.z-p.z,dist=Math.hypot(dx,dz);
  const local=c===p||o===p||type==='end';
  const remote=!local||type==='bounce'&&d.b;
  if(remote&&dist>(type==='step'?3.85:9.2))return;
  const pan=clamp((dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(.85,dist),-1,1);
  const dull=!!(remote&&dist>1.48&&!map.sees(p,point));
  const side=pan*(remote?.87:type==='warn'?.81:.39);
  const vol=(game.demo?.37:1)*(dull?.56:1)*(remote?Math.min(.62,1.22/(1+dist*dist*.139)):1);
  const play=(name,level,rate=random(.948,1.05),at=side,delay=0)=>
   this.fx(name,level*vol,at,rate,'fx',delay,dull);
  const speak=(name,level,prio=1)=>this.speak(name,level*vol,side,prio,-1,point!==p?point:null);
  const duck=(level,hold=.084,release=.103)=>{
   if(local&&this.mix.fx){this.score.contact();this.score.dip(level,hold,release)}
  };
  switch(type){
   case 'bind':
    play('catch',1.03);play('grip',.41,1.17,-side,.062);
    speak('duel',.98,local?4:1);duck(.53,.113,.157);break;
   case 'scrap': {
    const i=d.beat||0,h=d.h;
    const hand=(i%2?1:-1)*(h?.sign||1);
    const at=clamp(side*.73+hand*.196,-.82,.82);
    const roll=h?.style===2,flip=h&&h.decision===h.b;
    if(i===2){
     play('floor',.95,.95,at);play('roll',roll?.48:.24,roll?.86:1.1,-at,.033);duck(.57)
    }else if(i===6){
     play('floor',.78,roll?.87:1.08,-at);if(roll)play('roll',.52,1.18,at);duck(.61)
    }else if(i===9){
     play('floor',.74,1.14,at);duck(.58)
    }else if(i===8&&flip){
     play('turn',.85,.96,-at);duck(.48)
    }else if(i===0||i===1||i===7){
     play('grip',i===1?.5:.36,random(.9,1.13),at)
    }else play('kick',[.62,.53,.67][i-3]||.64,random(.92,1.13),at);
    if(i===8&&local)speak('roar',.79);
    break
   }
   case 'strain':
    play('grip',c===p?.39:.19,c===p?1.23:.82,c===p?-.17:.22);
    if(c===p)play('kick',.255,1.22,.18,.018);break;
   case 'escape':
    play('free',.81);if(local)speak('warn',.7);duck(.73,.066);break;
   case 'warn':
    if(o===p||dist<3.4)speak('warn',o===p?.95:.75,o===p?2:1);
    break;
   case 'swing':{
    const v=play(heavy?'swing':'sweep',heavy?.72:.52,d.air?.83:random(.95,1.11),c===p?c.turn*.32:side);
    if(v?.pan&&c===p)v.pan.linearRampToValueAtTime(-c.turn*(heavy?.47:.29),this.ctx.currentTime+(heavy?.204:.122));
    if(local)this.score.contact(.73);
    break
   }
   case 'hit':{
    const hard=heavy||kind==='ball';
    // The first target of an area attack carries its weight. Other targets
    // add a quiet positional accent, never three copies of the sub-bass.
    if(!this.gate(local?'close':'far',.064)){play('grip',.26);break}
    if(kind==='wrestle'){
     play('pin',1.15,o===p?.911:1.01);play('turn',.36,1.2,-side,.032)
    }else if(kind==='ball'){
     play('strike',.93,.97);play('bounce',.6,.86,side,.014)
    }else if(kind==='tuna'){
     play('pin',.97,.88);play('strike',.46,.9,side,.033)
    }else play(hard?'pin':'strike',hard?1.11:.96,random(.94,1.067));
    if(local||dist<4.3){
     const group=kind==='wrestle'||kind==='ball'?'hurt':kind==='slam'?'roar':kind==='tuna'?'duel':
      hard||c?.chain>=3?'duel':o===p||Math.random()<.45?'hurt':'roar';
     speak(group,o===p?.87:1,local?2:1)
    }
    duck(hard?.35:.57,hard?.152:.094,hard?.21:.13);break
   }
   case 'slam':
    if(this.gate('close',.093))play('floor',1,.84);else play('roll',.49,.84);
    duck(.43);break;
   case 'guard':
    play('guard',1);if(local)speak('warn',.71);duck(.52);break;
   case 'gain':
    if(c===p&&this.gate('gain',.073))play(d.n>1?'gold':'fish',d.n>1?.46:.301,1,0);
    break;
   case 'take':
    if(c===p){play('take',.379,1,0);if(!game.demo&&Math.random()<.22)this.speak('soft',.63)}
    break;
   case 'item':
    play(kind,({mint:.54,box:.74,tuna:.83,ball:.7})[kind]||.55);
    if(kind==='mint'&&local)this.speak('soft',.63,0,1,0);
    if(local)this.score.contact(.87);
    break;
   case 'bounce':play('bounce',.52);break;
   case 'jump':play('jump',.38);break;
   case 'touch':
    play('land',c.stagger?.64:.42);play(this.surface(c),.32,.92,side,.014);break;
   case 'step':
    if(this.gate('foot'+c.id,.068)){
     const k=this.surface(c);
     play(k,(local?.139:.22)*(.68+.32*c.move),random(.85,1.19),local?Math.sin(c.walk||0)*.127:side)
    }
    break;
   case 'full':if(c===p)play('full',.33,1,0,.104);break;
   case 'end':
    this.score.stop(.184);this.stopCalls();
    if(game.duel&&game.cats[0].score===game.cats[1].score){
     this.fx('gold',.42,0,.75,'music',.055);
     this.fx('gold',.24,0,1,'music',.32)
    }else this.fx(game.win?'win':'loss',.67,0,1,'music',.055);
    this.speak('soft',.71,0,2);break
  }
 }
}
RooftopAudio.defaults=levels;
Paw.RooftopAudio=RooftopAudio;
})();
