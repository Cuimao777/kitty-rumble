/* Deterministic audio pass and 30-second in-engine preview. Use --proof for
   a sparse contact sheet, --sound for the mix only, or no flag for the MP4.
   Uses the offline build, isolated headless WebGL and OfflineAudioContext. */
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.XD_QUALITY_PLAYWRIGHT||'playwright-core');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),temp=path.join(root,'.taptap-dev','sound','kitty-rumble');
const dest=path.join(root,'dist');
fs.mkdirSync(dest,{recursive:true});
const W=1280,H=720,FPS=30,COUNT=900,SR=44100;
const proof=process.argv.includes('--proof'),justAudio=process.argv.includes('--sound');
fs.mkdirSync(temp,{recursive:true});
const file=path.join(temp,'reel.html');
const html=fs.readFileSync(path.join(root,'猫咪大作战.html'),'utf8');
fs.writeFileSync(file,html.replace(/\nboot\(\);\s*\n\}\)\(\);/,'\nwindow.rig={get stage(){return stage},studio,stopLoop};\nboot();\n})();'));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.XD_QUALITY_BROWSER,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:W,height:H},locale:'zh-CN'});
  page.on('pageerror',e=>console.error(e));
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(file).href+'?lang=zh-CN&practice=1');
  await page.waitForFunction(()=>rig.stage?.large&&rig.studio.practice,null,{timeout:9000});
  await page.evaluate(async({W,H,FPS,COUNT,SR})=>{
   rig.stopLoop();
   const {clamp,viewAt,Match,Camera,Effects,STEP}=Paw;
   const engine=rig.stage,s=rig.studio,dr=s.practice;
   let seed=7011931;
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const frame=document.createElement('canvas'),cv=engine.canvas;
   frame.width=cv.width=W;frame.height=cv.height=H;
   const q=frame.getContext('2d',{alpha:false});
   const ctx=new OfflineAudioContext(10,Math.ceil((COUNT/FPS+.24)*SR),SR);
   const merger=ctx.createChannelMerger(10);merger.connect(ctx.destination);
   const trim=ctx.createGain();
   function pair(node,k){
    const split=ctx.createChannelSplitter(2);node.connect(split);split.connect(merger,0,k);split.connect(merger,1,k+1)
   }
   pair(trim,0);
   let clock=0;
   const ends=new Map(),cues=[];
   const audio=new Proxy(ctx,{get(o,k){
    if(k==='currentTime')return clock;
    if(k==='state')return 'running';
    if(k==='destination')return trim;
    if(k==='createBufferSource')return ()=>{
     const b=ctx.createBufferSource(),stop=b.stop.bind(b);
     b.stop=(t=clock)=>{stop(t);ends.set(b,t)};return b
    };
    const v=o[k];return typeof v==='function'?v.bind(o):v
   }});
   const a=s.sound=new Paw.RooftopAudio();a.on=true;a.init(audio);s.buzz=()=>{};s.fx=new Effects();
   if(!(await Promise.all(Object.values(a.jobs))).every(Boolean))throw Error('Bank unavailable');
   for(const [i,k] of ['music','fx','cats','air'].entries())pair(a.buses[k],2+i*2);
   const play=a.play.bind(a);
   a.play=(...args)=>{
    const item=play(...args);
    if(item)cues.push([+clock.toFixed(3),item.bus,Object.keys(item.bus==='cats'?CatSongs:Paw.soundbank.slices)
     .find(k=>(item.bus==='cats'?CatSongs:Paw.soundbank.slices)[k].includes(args[1])),+item.level.toFixed(3)]);
    return item
   };
   const cue=a.score.cue.bind(a.score);
   a.score.cue=(id,stamp)=>{cues.push([+clock.toFixed(3),'music','bar '+(id*4+1)]);cue(id,stamp)};
   function purge(){
    for(const set of [a.calls,a.playing,a.score.active]){
     for(const v of set)if(ends.get(v.node)<=clock){ends.delete(v.node);set.delete(v)}
    }
   }
   const fade=(t,l,h)=>{const n=clamp((t-l)/(h-l),0,1);return n*n*(3-2*n)};
   const cuts=[
    [0,0,'天台对峙','先听哈气，再听落爪','start'],
    [112,2,'翻身反压','抓肩 · 侧倒 · 后腿连蹬','start'],
    [224,'run','越过屋脊','追逐段 · 鱼干与脚步','chase'],
    [448,'ball','毛线弹','破风和回弹','chase'],
    [504,'box','纸箱盾','展开和格挡','chase'],
    [560,'mint','猫薄荷','蓄势加速','chase'],
    [616,'tuna','鲭鱼锤','横扫和击飞','chase'],
    [672,'air','从天而降','跳跃 · 下扑 · 震地','last'],
    [783,1,'决胜一扑','连续出爪 · 反压','last']
   ];
   let scene=-1,shot,g,cam,fx,viewer,at,launched,presses,acc;
   function enter(which){
    scene=which;shot=cuts[which];launched=false;presses=0;acc=0;
    a.preview=shot[4];a.silence();
    if(typeof shot[1]==='number'){
     dr.reset(shot[1]);g=dr.g;fx=s.fx
    }else{
     viewer=new Camera();fx=new Effects(false);
     g=new Match({seed:7970020,emit:(k,d)=>{fx.event(k,d,g);a.event(k,d,g,cam?.yaw??g.yaw)}});
     if(shot[1]==='run'){
      g.cats.length=1;g.player.x=-.81;g.player.z=5.18;g.player.hand='ball';g.yaw=.075
     }else{
      g.cats.length=2;g.pickups=[];
      const [p,b]=g.cats;
      Object.assign(p,{x:0,z:4.46,face:Math.PI,heading:Math.PI,hand:shot[1]==='air'?null:shot[1]});
      Object.assign(b,{x:0,z:shot[1]==='ball'?1.22:2.92,face:0,heading:0,bot:false,ready:0,hand:'ball'});
      g.started=true
     }
    }
   }
   function closeCamera(x,z,y,distance,yaw,pitch,i,fov=.492){
    const d=distance*Math.cos(pitch);
    yaw+=fx.twist;
    const eye=[x-Math.sin(yaw)*d,y+Math.sin(pitch)*distance,z+Math.cos(yaw)*d];
    return viewAt(W,H,eye,yaw,pitch,fov,W*.5+fx.shake*6*Math.sin(i*2.5),H*.477+fx.shake*7*Math.cos(i*2.93))
   }
   function simulate(i){
    clock=i/FPS;purge();
    const next=cuts.findIndex(v=>v[0]===i);if(next>=0)enter(next);
    at=(i-shot[0])/FPS;
    const kind=shot[1],dt=1/FPS;
    if(typeof kind==='number'){
     if(!launched&&at>(scene===0?1.13:.69)){launched=true;dr.act('swipe')}
     if(dr.state==='go'&&presses<4&&dr.elapsed>.192+presses*.251){dr.act('swipe');presses++}
     dr.step(dt);
     const h=g.pair,f=dr.elapsed,r=dr.after,roll=fade(f,.45,1.41),rise=fade(f,1.54,1.98);
     const [c,b]=g.cats;
     const x=h?h.cx:(c.x+b.x)*.5,z=h?h.cz:(c.z+b.z)*.5;
     let yaw=1.22+.18*fade(at,0,1.1)+.51*roll,pitch=.233+.191*roll+.083*rise;
     if(kind===1){yaw=-1.27-1.12*roll;pitch=.233+.493*roll-.356*rise}
     if(kind===2){yaw=1.624-.879*roll;pitch=.275+.35*roll-.166*rise}
     s.yaw=yaw;
     const sep=Math.hypot(c.x-b.x,c.z-b.z);
     const dist=Math.max((sep+1.48)/1.614,1.662-.229*fade(f,0,.51)+.247*rise)+.15*rise;
     cam=closeCamera(x,z,.343+.69*Math.max(c.y,b.y)-.062*roll,dist,yaw,pitch+.055*Math.min(2,r*4.8),i)
    }else{
     const [c,b]=g.cats;
     if(kind==='run'){
      const head=.076+1.495*fade(at,2.61,3.46)+1.57*fade(at,5.64,6.52);
      g.yaw=.076+1.495*fade(at,2.37,3.48)+1.57*fade(at,5.4,6.54);
      g.drive(Math.sin(head),-Math.cos(head),g.yaw,at>3.61&&at<4.86);
      if(at>4.36&&presses===0){g.press('jump');presses++}
     }else{
      if(at>.235&&!launched){g.press(kind==='air'?'jump':'item',1);launched=true}
      if(at>.615&&!presses){
       if(kind==='box')g.use(b,0,0);
       if(kind==='air'||kind==='mint')g.press('attack',1);
       presses++
      }
     }
     acc+=dt;while(acc>=STEP){g.step();fx.update(STEP);acc-=STEP}
     if(kind==='run')cam=viewer.follow(g,{w:W,h:H,safe:{top:0,right:0,bottom:0}},fx,dt);
     else{
      const mid=(c.z+b.z)*.5,sep=Math.hypot(c.x-b.x,c.z-b.z);
      const lift=Math.max(c.y,b.y);
      cam=closeCamera((c.x+b.x)*.5,mid,.38+.57*lift,Math.max(2.18,(sep+1.61)/1.58,1.86+lift),
       1.13+Math.sin(at*1.748)*.43,.286+fade(at,.56,1.5)*.32,i)
     }
    }
    a.update(g,'mix',{open:false},false)
   }

   function text(str,x,y,px,color='#fff',align='left',weight=700){
    q.font=weight+' '+px+'px "Microsoft YaHei","Segoe UI",sans-serif';q.fillStyle=color;
    q.textBaseline='middle';q.textAlign=align;q.fillText(str,x,y)
   }
   function rect(x,y,w,h,color,r=0){
    q.fillStyle=color;q.beginPath();q.roundRect(x,y,w,h,r);q.fill()
   }
   function draw(i){
    engine.draw(g,cam,clock,fx);q.drawImage(cv,0,0);
    const bg=q.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,'rgba(6,15,26,.71)');bg.addColorStop(.23,'rgba(6,15,26,0)');
    bg.addColorStop(.64,'rgba(6,15,26,0)');bg.addColorStop(1,'rgba(6,15,26,.91)');
    rect(0,0,W,H,bg);
    const gold='#ffcf6c',mint='#67efda',grey='#e4edf1';
    q.shadowBlur=6;q.shadowOffsetY=1;q.shadowColor='rgba(9,19,30,.54)';
    text('猫咪大作战',48,52,32,'#fff');
    text('KITTY RUMBLE',231,55,20,grey,'left',600);
    text('实机演示  /  IN-ENGINE',W-212,54,18,grey,'right',600);
    rect(W-186,34,138,40,'#102434dc',22);
    text(['潜 行','追 逐','决 战'][['start','chase','last'].indexOf(shot[4])],W-116,54,20,mint,'center');
    rect(50,H-117,6,69,gold,2);
    text(shot[2],78,H-99,35);
    text(['Rooftop standoff','Counter & roll','Across the rooftops','Yarn ball','Box shield','Catnip','Tuna smash','Diving strike','Last pounce'][scene],79,H-56,22,grey,'left',600);
    text('《踩过霓虹》',W-46,H-96,25,'#fff','right');
    text('NEON PAWS   /   SUNO',W-56,H-54,16,mint,'right',600);
    q.shadowBlur=0;q.shadowOffsetY=0;q.shadowColor='transparent';
    rect(0,H-4,W*(i+1)/COUNT,4,gold);
    if(i>COUNT-18)rect(0,0,W,H,'rgba(5,14,23,'+((i-COUNT+18)/17)+')');
    if(engine.gl.getError())throw Error('WebGL error at '+i);
    return frame.toDataURL('image/jpeg',.962).split(',')[1]
   }
   let cursor=-1;
   window.nextImage=(n,skip)=>{while(cursor<n)simulate(++cursor);return skip?'':draw(cursor)};
   let out;
   window.renderAudio=async()=>{
    out=await ctx.startRendering();
    return cues
   };
   window.getStem=i=>{
    const x=out.getChannelData(i*2),y=out.getChannelData(i*2+1),data=new Int16Array(x.length*2);
    let peak=0;
    for(let j=0;j<x.length;j++){
     data[2*j]=clamp(x[j]*32767,-32767,32767);data[2*j+1]=clamp(y[j]*32767,-32767,32767);
     peak=Math.max(peak,Math.abs(x[j]),Math.abs(y[j]))
    }
    let b='';const bytes=new Uint8Array(data.buffer);
    for(let j=0;j<bytes.length;j+=32768)b+=String.fromCharCode(...bytes.subarray(j,j+32768));
    return [btoa(b),peak]
   }
  },{W,H,FPS,COUNT,SR});
  const frames=proof?[0,22,37,52,70,82,94,111,133,156,177,194,225,251,265,276,296,315,347,390,411,434,450,463,479,505,520,546,577,596,621,631,647,674,688,695,724,765,785,814,832,845,862,880,899]:Array.from({length:COUNT},(_,i)=>i);
  if(justAudio)await page.evaluate(n=>nextImage(n,true),COUNT-1);
  else for(const i of frames){
   const data=await page.evaluate(i=>nextImage(i),i);
   fs.writeFileSync(path.join(temp,'s'+String(i).padStart(3,'0')+'.jpg'),Buffer.from(data,'base64'));
   if(!proof&&i%90===0)console.log('Image',i)
  }
  const events=await page.evaluate(()=>renderAudio());
  fs.writeFileSync(path.join(temp,'events.json'),JSON.stringify(events));
  console.log('Cues',events.length,events.filter(e=>e[1]==='music'));
  const convert=(...args)=>execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y',...args],{cwd:temp,stdio:'inherit'});
  for(const [i,k] of ['mix','music','fx','cats','air'].entries()){
   const [pcm,peak]=await page.evaluate(i=>getStem(i),i);
   console.log(k,'peak',+peak.toFixed(3));
   fs.writeFileSync(path.join(temp,k+'.pcm'),Buffer.from(pcm,'base64'));
   convert('-f','s16le','-ar',String(SR),'-ac','2','-i',k+'.pcm','-af','afade=t=out:st=29.46:d=0.54','-t','30',k+'.wav')
  }
  if(justAudio&&!proof)convert('-i','mix.wav','-map','0:a','-c:a','libmp3lame','-q:a','1','-ar','44100','-ac','2',
   '-metadata','title=踩过霓虹 · 30 秒游戏混音','-metadata','album=猫咪大作战',
   '-metadata','comment=Game audio excerpt. Music and impact source generated with Suno. Additional sources listed in catcity-3d/CREDITS.txt.',
   path.join(dest,'kitty-rumble-mix.mp3'));
  if(proof){
   const img=frames.map(n=>'file s'+String(n).padStart(3,'0')+'.jpg').join('\n')+'\n';
   fs.writeFileSync(path.join(temp,'frames.txt'),img);
   convert('-f','concat','-safe','0','-i','frames.txt','-vf','scale=256:144,tile=5x9','-frames:v','1','-q:v','2','proof.jpg')
  }
  if(!proof&&!justAudio){
   convert('-framerate','30','-i','s%03d.jpg','-i','mix.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v','libx264','-threads','5','-preset','slow','-crf','21','-maxrate','4M','-bufsize','7M','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
    '-c:a','aac','-b:a','192k','-metadata','title=猫咪大作战 · Kitty Rumble','-movflags','+faststart','-shortest',path.join(dest,'kitty-rumble-30s.mp4'))
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
