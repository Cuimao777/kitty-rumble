/* The world extends under the host bars. All actionable screen coordinates are
   in the unobscured rectangle. */
(function(){
'use strict';
const {map:m,TAU,colors,zones,items,dist,clamp,project}=Paw;
const $=id=>document.getElementById(id),tr=(s,p)=>window.xdI18n.t('ui.'+s,p);
const icon=k=>'<svg aria-hidden="true" class="'+(k==='paw'?'paw':'')+'"><use href="#i-'+k+'"/></svg>';
const face=k=>'<span class="face" style="--portrait:'+(20*k)+'%"></span>';
const el=(id,v)=>{const n=$(id);if(n.textContent!==String(v))n.textContent=v};
const label=(id,k)=>{$(id).setAttribute('aria-label',tr(k));$(id).title=tr(k)};
const px=x=>Math.round(x*10)/10+'px';
const pad=n=>String(n).padStart(2,'0'),clock=n=>pad(Math.floor(Math.ceil(n)/60))+':'+pad(Math.ceil(n)%60);
function layout(w,h,s){
 const safe={top:s.top||0,right:s.right||0,bottom:s.bottom||0};
 return {w,h,safe,width:w-safe.right,height:h-safe.top-safe.bottom}
}
function radar(g,cv,large=false){
 const w=cv.width,h=cv.height;
 const z=cv.getContext('2d');z.clearRect(0,0,w,h);
 const k=w/44;
 z.save();z.translate(w/2,h/2);z.scale(k,k);
 const box=(a,c)=>{z.fillStyle=c;z.fillRect(a.l,a.b,a.w,a.d)};
 const dot=(x,y,r,c)=>{z.fillStyle=c;z.beginPath();z.arc(x,y,r,0,TAU);z.fill()};
 for(const a of m.decks)box(a,['#496072','#40695e','#705a54','#535b77','#836c59'][a.id]);
 for(const a of m.ramps)box(a,'#c0a275');
 for(const a of m.props)box(a,'#1a2b38b5');
 for(const p of g.pickups){
  if(p.cd)continue;
  if(p.type==='fish'){if(large)dot(p.x,p.z,.179,'#ffe18c');continue}
  if(!p.value){z.fillStyle=colors[p.type];const a=large?.79:1.25;z.fillRect(p.x-a/2,p.z-a/2,a,a)}
  else dot(p.x,p.z,large?.507:.83,colors.gold)
 }
 const p=g.player;
 for(const c of g.cats){
  if(c===p)continue;
  const r=large?.677:1.083;dot(c.x,c.z,r+.32,'#23313f');dot(c.x,c.z,r,c.wind?'#ff6044':c.id===g.rival?'#51e7ff':'#fff8e9')
 }
 z.translate(p.x,p.z);z.rotate(g.yaw);z.scale(large?.7:1,large?.7:1);
 z.fillStyle='#8dfff54f';z.beginPath();z.moveTo(0,0);z.lineTo(-3.21,-5.8);z.lineTo(3.21,-5.8);z.fill();
 z.beginPath();z.moveTo(0,-2.75);z.lineTo(1.8,1.7);z.lineTo(0,1.12);z.lineTo(-1.8,1.7);z.closePath();
 z.strokeStyle='#183943';z.lineWidth=.86;z.stroke();z.fillStyle='#49ffe0';z.fill();z.restore()
}
const boxPath=(q,x,y,w,h,r)=>{
 q.beginPath();if(q.roundRect)q.roundRect(x,y,w,h,r);else q.rect(x,y,w,h)
};
function outline(q,str,x,y,size,c='#fff'){
 q.font='900 '+Math.round(size)+'px "Segoe UI","Microsoft YaHei",system-ui,sans-serif';q.lineJoin='round';q.lineWidth=Math.max(3,size*.152);q.strokeStyle='#182232df';q.fillStyle=c;
 q.strokeText(str,x,y);q.fillText(str,x,y)
}
function tapGoal(g,cam,x,y,tolerance=1){
 let id=-1,best=1.08;
 for(const c of g.cats)if(c!==g.player&&m.obstruction(...cam.eye,c.x-cam.eye[0],c.y+.42-cam.eye[1],c.z-cam.eye[2])>.965){
  const p=project(cam,c.x,c.y+.405,c.z);
  if(p.d<.2)continue;
  const n=Math.hypot((x-p.x)/Math.max(34,p.s*.548),(y-p.y)/Math.max(42,p.s*.577+20))/tolerance;
  if(n<best){best=n;id=c.id}
 }
 return id
}
class Hud{
 constructor(){
  this.q=$('overlay').getContext('2d');this.touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&!matchMedia('(pointer:fine)').matches&&innerWidth<840;
  this.banner=null;this.ghost=null;this.joy=null;this.mapAt=0;this.last={};this.reenter=false
 }
 size(v,dpr,demo){
  this.v=v;this.r=dpr;
  const {w,h,width,height,safe:s}=v,cv=$('overlay'),n=$('safe');
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  Object.assign(n.style,{left:'0',right:px(s.right),top:px(s.top),bottom:px(s.bottom)});
  n.className=[width<515?'narrow':width<809?'medium':'',width<311?'tiny':'',height<428?'short':'',demo?'watch':'',this.touch?'touch':'desktop'].join(' ');
  $('map').width=264;$('map').height=228;
  this.mapAt=-1;this.last={}
 }
 locale(g,sound){
  for(const [k,a] of Object.entries({score:'mycat',pause:'pause',attack:'swat',item:'item',jump:'jump',recenter:'center',radar:'map'}))label(k,a);
  el('jumpkey','space'===tr('space')?'Space':tr('space'));
  this.audio(sound);this.last={};this.mapAt=-1
 }
 audio(sound){
  const mute=sound.hostMute||sound.mute;
  $('sound').innerHTML=icon(mute?'mute':'sound');label('sound',mute?'sound':'mute')
 }
 notify(text,seconds=1.4){
  this.banner={text,seconds};el('notice',text);$('notice').hidden=false
 }
 update(dt){
  if(this.banner&&(this.banner.seconds-=dt)<=0){this.banner=null;$('notice').hidden=true}
  if(this.ghost){this.ghost.ttl-=dt;if(this.ghost.ttl<=0)this.dot(null)}
 }
 dot(pos,time=.27){
  this.ghost=pos?{...pos,ttl:time}:null;const n=$('ghost');n.hidden=!pos;
  if(pos){n.style.left=px(pos.x);n.style.top=px(pos.y-this.v.safe.top)}
 }
 stick(x=0,y=0,active=false){
  $('thumb').style.transform='translate('+x*76+'%,'+y*76+'%)';
  $('stick').classList.toggle('active',active)
 }
 rect(id){
  const r=$(id).getBoundingClientRect();return {x:r.x+r.width*.5,y:r.y+r.height*.5,w:r.width,h:r.height}
 }
 elements(g,time){
  const p=g.player,k=p.hand||'empty',h=g.pair;
  if(this.last.skin!==p.skin){$('portrait').innerHTML=face(p.skin);this.last.skin=p.skin}
  if(this.last.hand!==k){
   this.last.hand=k;$('itemicon').innerHTML=icon(k);$('item').style.setProperty('--item',colors[k]||'#d3e3ef');
   el('itemname',tr('items.'+k));$('item').setAttribute('aria-label',tr('items.'+k))
  }
  if(!p.hand&&g.stage===2)el('itemname',Math.ceil(p.refill)+'s');
  el('points',p.score);el('rank',tr(g.duel?'rank2':'rank',{rank:g.rank}));
  el('time',clock(g.time));el('modeTitle',tr(g.duel?'duel':g.rival!=null?'livePK':'stages.'+g.stage));
  $('clock').classList.toggle('urgent',g.time<=10);
  const enabled=p.charge>=3||p.air>.088||p.grip;
  el('action',tr(h?'wrestle':p.air>.088?'dive':p.charge>=3?'spin':'swat'));
  $('attack').classList.toggle('ready',enabled);
  const progress=h?1-h.t/Paw.wrestleLength:clamp(p.ready/.513,0,1);
  $('gauge').style.strokeDashoffset=String(progress*100);
  for(let j=0;j<3;j++)$('charge').children[j].classList.toggle('full',j<(h?h.taps:p.charge));
  el('zone',tr('zones.'+p.zone));
  const effect=p.shield?'box':p.mint?'mint':null;
  $('effect').hidden=!effect||this.v.width<311;
  if(effect)el('effect',tr('items.'+effect)+' '+Math.ceil(p.shield||p.mint)+'s');
  const show=(!g.started||this.reenter)&&!g.over&&!g.demo&&!this.banner;
  $('guide').hidden=!show;
  if(show){
   el('cue',tr(this.reenter?'resumeCue':'cue'));
   el('instruction',tr(this.touch?'phone':'pc'))
  }
  if(time>this.mapAt||time<this.mapAt-1){this.mapAt=time+.075;radar(g,$('map'))}
 }
 paint(g,cam,fx,t){
  const q=this.q,r=this.r,{w,h,width,height,safe:s}=this.v,hld=g.pair;
  this.elements(g,t);
  q.setTransform(r,0,0,r,0,0);q.clearRect(0,0,w,h);
  q.textAlign='center';q.textBaseline='middle';
  if(fx.flash>.01){q.fillStyle='rgba(255,229,171,'+(.13*fx.flash)+')';q.fillRect(0,0,w,h)}
  if(fx.hurt>.01){
   const v=q.createRadialGradient(w/2,h/2,h*.083,w/2,h/2,Math.hypot(w,h)*.51);
   v.addColorStop(0,'#ff3a2c00');v.addColorStop(1,'rgba(255,66,47,'+fx.hurt*.52+')');
   q.fillStyle=v;q.fillRect(0,0,w,h);
   q.save();q.translate(cam.cx,cam.cy);q.rotate(fx.dir-g.yaw);
   const rad=Math.min(width,height)*.214;
   q.fillStyle='#ff5949';q.beginPath();q.moveTo(0,-rad-9);q.lineTo(11,-rad+5);q.lineTo(-11,-rad+5);q.fill();q.restore()
  }
  const hero=g.player,leader=g.leader;
  const limit=Math.min(w,h),low=height<431;
  q.save();q.beginPath();q.rect(0,s.top,width,height);q.clip();
  const nearby=g.cats.filter(c=>c!==hero).sort((a,b)=>dist(hero,a)-dist(hero,b));
  const labels=[];
  for(const c of nearby){
   const d=dist(hero,c),p=project(cam,c.x,c.y+(c.pose?.614:.757),c.z);
   if(hld||p.d<.33||d>11.46||p.x<16||p.x>width-16||p.y<s.top+71||p.y>s.top+height-38||p.x>width-(width<520?100:161)&&p.y<s.top+214)continue;
   if(m.obstruction(...cam.eye,c.x-cam.eye[0],c.y+.506-cam.eye[1],c.z-cam.eye[2])<.952)continue;
   if(!c.wind&&labels.some(v=>Math.abs(v.x-p.x)<54&&Math.abs(v.y-p.y)<28))continue;
   labels.push(p);
   const rival=c.id===g.rival;
   const l=c.wind?'!':c.shield?'◆':(rival?'PK · ':'')+c.score,lead=leader===c;
   const sz=clamp(10+.014*p.s,11,15),z=c.wind?'#ff553e':rival?'#6cf1ff':lead?'#ffe289':c.shield?'#9be2ff':'#fff7e1';
   const margin=rival?42:25,x=clamp(p.x,margin,width-margin),y=p.y-(c.wind?13:9)-Math.cos(t*3+c.id)*1.44;
   q.font='850 '+sz+'px system-ui';
   const wide=q.measureText(l).width+(c.wind||c.shield?15:29);
   q.fillStyle=c.wind?'#b62e25ed':'#12212ade';boxPath(q,x-wide/2,y-10,wide,20,9);q.fill();
   q.fillStyle=c.wind?'white':z;
   if(!c.wind&&!c.shield){
    const f=x-wide/2+13;q.fillStyle='#ffd565';q.beginPath();q.ellipse(f,y,5.6,3.37,0,0,TAU);q.fill();
    q.beginPath();q.moveTo(f-3,y);q.lineTo(f-8,y-3.74);q.lineTo(f-8,y+3.74);q.fill()
   }
   q.fillStyle=c.wind?'#fff':z;q.fillText(l,x+(c.wind||c.shield?0:6),y-.1);
   q.fillStyle=z;q.beginPath();q.moveTo(x-4,y+12);q.lineTo(x+4,y+12);q.lineTo(x,y+16);q.fill()
  }
  if(!hld){
   const target=nearby.find(o=>dist(hero,o)<6.7)||leader;
   if(target&&target!==hero){
    const b=project(cam,target.x,target.y+.44,target.z);
    if(b.d<.12||b.x<0||b.x>width||b.y>h){
     const a=Math.atan2(target.x-hero.x,hero.z-target.z)-g.yaw;
     const x=width*.5+Math.sin(a)*Math.min(width*.417,height*.397),y=s.top+height*(.49-Math.cos(a)*.198);
     q.save();q.translate(x,y);q.rotate(a);q.fillStyle=target.wind?'#ff5140':'#ffe395';q.strokeStyle='#283749';q.lineWidth=3;
     q.beginPath();q.moveTo(0,-12);q.lineTo(9,8);q.lineTo(0,4);q.lineTo(-9,8);q.closePath();q.stroke();q.fill();q.restore()
    }
   }
  }
  for(const n of fx.notes){
   const u=n.age/n.life,p=project(cam,n.x,n.y,n.z);
   if(p.d<.1)continue;
   q.globalAlpha=clamp((1-u)*4,0,1);
   outline(q,n.text,clamp(p.x,28,width-28),clamp(p.y-19-48*u,s.top+87,h-s.bottom-80),n.size*(21+9*Math.sin(Math.min(1,u*4)*Math.PI)),n.col)
  }
  q.globalAlpha=1;
  if(hld){
   const y=s.top+height*(low?.262:.32),x=width*.5;
   const w0=Math.min(width-25,258);
   const txt=hld.decision>=0?tr(hld.decision===g.player.id?'wonHold':'lostHold'):tr('grapple');
   const sz=low?12:clamp(width*.035,12,15);
   q.font='800 '+sz+'px "Microsoft YaHei",system-ui';
   const wide=Math.min(w0,q.measureText(txt).width+32);
   q.fillStyle='#152532dd';boxPath(q,x-wide/2,y-16,wide,39,12);q.fill();
   q.fillStyle=hld.decision>=0&&hld.decision!==g.player.id?'#ff8d77':'#ffde7e';q.fillText(txt,x,y-.5,wide-8);
   q.fillStyle='#556473';boxPath(q,x-wide/2+12,y+11,wide-24,5,3);q.fill();
   const strength=hld.decision>=0?+(hld.decision===g.player.id):clamp((hld.taps+.46)/(hld.need+.77),.068,1);
   q.fillStyle='#5ef0d2';boxPath(q,x-wide/2+12,y+11,(wide-24)*strength,5,3);q.fill()
  }else if(fx.combo>.02){
   q.globalAlpha=clamp(fx.combo*4,0,1);outline(q,'×'+fx.chain+' '+tr('combo'),width*.5,s.top+height*.296,clamp(limit*.045,18,32),'#ffe190')
  }
  q.restore()
 }
}
Object.assign(Paw,{$,tr,icon,face,el,px,clock,layout,radar,tapGoal,Hud});
})();
