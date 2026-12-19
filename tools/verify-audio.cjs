/* Local integration checks, isolated browser profile. Uses the same
   XD_QUALITY_PLAYWRIGHT and XD_QUALITY_BROWSER variables as TapTap quality.
   No microphone, audio hardware or network is used. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.XD_QUALITY_PLAYWRIGHT||'playwright-core');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),temp=path.join(root,'.taptap-dev','sound');
fs.mkdirSync(temp,{recursive:true});
const stand=path.join(root,'猫咪大作战.html');
const bin=path.join(temp,'audio-check.html');
const html=fs.readFileSync(stand,'utf8');
const source=html.replace(/\nboot\(\);\s*\n\}\)\(\);/, '\nwindow.testKit={sound,studio,get game(){return g},get page(){return page},get ready(){return ready},stopLoop,startLoop};\nboot();\n})();');
assert.notEqual(source===html,true,'Offline bundle needs a fresh build');
fs.writeFileSync(bin,source);
const errors=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.XD_QUALITY_BROWSER,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:660},locale:'zh-CN',hasTouch:true});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,255))});
  await page.context().setOffline(true);
  const shot=name=>page.screenshot({path:path.join(temp,name+'.png')});
  const run=(fn,v)=>page.evaluate(fn,v);
  const wait=(fn,t=7000)=>page.waitForFunction(fn,null,{timeout:t});
  const click=sel=>page.locator(sel).click({timeout:4500});
  const play=key=>page.keyboard.press(key);
  const go=async url=>{
   await page.goto(pathToFileURL(bin).href+'?lang=zh-CN&'+url);
   await wait(()=>testKit.ready,12000)
  };
  const get=()=>run(()=>{
   const {sound:a,game:g,studio:s,page}=testKit;
   return {page,ctx:a.state,banks:Object.keys(a.buffers),mix:a.mix,
    music:a.score?.mode,slot:a.score?.lastSlot,sources:a.score?.active.size,
    voices:a.calls.size,shots:a.playing.size,air:!!a.ambience,round:g.time,
    outcome:s.practice?.outcome,tries:s.practice?.tries,
    drill:s.practice?.state,review:s.isReview,score:g.player.score}
  });
  await go('mix=1');
  assert.equal((await get()).ctx,'none');
  await click('[data-go="cue-chase"]');
  await wait(()=>testKit.sound.score?.mode==='chase'&&Object.keys(testKit.sound.buffers).length===4);
  const banks=await run(()=>{
   const a=testKit.sound,b=a.buffers;
   const lengths=Object.fromEntries(Object.entries(b).map(([k,v])=>[k,v?.duration||0]));
   let count=0,low=1,worst='';
   for(const [k,group] of Object.entries(Paw.soundbank.slices)){
    const samples=b.fx.getChannelData(0);
    for(const [at,duration] of group){
     if(at<0||at+duration>b.fx.duration)throw Error(k+' is out of bounds');
     let max=0;
     for(let i=~~(at*b.fx.sampleRate);i<(at+duration)*b.fx.sampleRate;i++)max=Math.max(max,Math.abs(samples[i]));
     if(max<low){low=max;worst=k}count++
    }
   }
   return {lengths,count,low,worst}
  });
  assert.equal(banks.count,77);assert(banks.low>.3);assert(banks.lengths.music>104.8&&banks.lengths.air>17.95&&banks.lengths.cats>35.95);
  console.log('Offline decode',banks);
  await shot('mix-wide');
  for(const [w,h] of [[320,568],[390,844],[890,460],[626,890]]){
   await page.setViewportSize({width:w,height:h});
   await page.waitForTimeout(120);
   const fit=await run(()=>{const e=document.getElementById('panel'),r=e.getBoundingClientRect();
    return [e.scrollWidth-e.clientWidth,r.width>innerWidth||r.y<0,Math.round(e.scrollHeight-e.clientHeight)]});
   console.log('Mix panel',w,h,fit);
   assert(fit[0]<=1&&!fit[1]);
   if(w===320||w===390||w===890)await shot('mix-'+w)
  }
  await page.setViewportSize({width:960,height:660});
  await click('[data-go="cue-last"]');await wait(()=>testKit.sound.score.lastSlot===12);
  await click('[data-go="musicPlay"]');await wait(()=>!testKit.sound.score.mode);
  await click('[data-go="musicPlay"]');await wait(()=>testKit.sound.score.mode==='last');
  await click('[data-go="try-brawl"]');await wait(()=>testKit.sound.sample?.name==='brawl'&&testKit.sound.calls.size>0);
  assert((await get()).shots>0);
  await click('[data-go="try-items"]');await wait(()=>testKit.sound.sample?.name==='items');
  await page.locator('input[data-bus="music"]').press('Home');
  await wait(()=>testKit.sound.mix.music===0);
  await page.reload();await wait(()=>testKit.ready);
  assert.equal((await get()).mix.music,0);
  await click('[data-go="mixReset"]');
  await wait(()=>testKit.sound.mix.music===78&&testKit.sound.score?.mode==='start');
  await click('[data-go="sound"]');await wait(()=>testKit.sound.ctx.state==='suspended');
  let m=await get();assert(!m.shots&&!m.sources&&!m.voices&&!m.air);
  await click('[data-go="sound"]');await wait(()=>testKit.sound.score.mode==='start');
  await click('[data-go="close"]');await wait(()=>testKit.page==='');
  console.log('Mix controls and save OK');
  await go('practice=1');
  await click('[data-st="lesson-2"]');await wait(()=>testKit.sound.score?.mode==='drill');
  await play('j');await wait(()=>testKit.studio.practice.g.pair);
  for(let i=0;i<5;i++){await play('j');await page.waitForTimeout(143)}
  await wait(()=>testKit.studio.practice.state==='done');
  console.log('Roll',await get());assert.equal((await get()).outcome,'trainWin');
  await click('[data-st="mix"]');await click('[data-go="back"]');
  assert.equal((await get()).tries,1);
  await click('[data-st="study"]');await wait(()=>testKit.studio.isReview&&testKit.sound.score?.mode==='');
  m=await get();assert(!m.shots&&!m.voices&&!m.air);
  await click('[data-st="rate-1"]');await wait(()=>testKit.sound.playing.size>0);
  await click('[data-st="rate-0.25"]');
  m=await get();assert(!m.shots&&!m.voices&&!m.air);
  await click('[data-st="back"]');await play('j');await wait(()=>testKit.studio.practice.g.pair);
  await play('Space');await wait(()=>testKit.studio.practice.state==='done');
  assert.equal((await get()).outcome,'escaped');
  await play('m');await wait(()=>testKit.sound.state==='suspended');await play('m');
  await wait(()=>testKit.sound.audible);await shot('drill-sound');
  await click('[data-st="back"]');await wait(()=>testKit.page==='');
  await play('e');await wait(()=>testKit.sound.score.mode==='match');
  await page.waitForTimeout(705);
  await play('p');await wait(()=>testKit.sound.score.mode==='');
  const bookmark=await run(()=>testKit.sound.score.book?.offset);
  assert(bookmark>.42,'pausing should mark the playhead');
  await click('[data-go="voices"]');await click('[data-go="voice-warn"]');
  await wait(()=>testKit.sound.calls.size===1);
  assert(!(await get()).air);
  await click('[data-go="back"]');await click('button.main[data-go="close"]');
  await wait(()=>testKit.sound.score.mode==='match');
  const resumedAt=await run(()=>testKit.sound.ctx.currentTime-[...testKit.sound.score.active][0].stamp);
  assert(resumedAt>=bookmark-.13&&resumedAt<bookmark+.55,'track restarted rather than resuming');
  await run(()=>testKit.stopLoop());await wait(()=>testKit.sound.state==='suspended');
  m=await get();assert(!m.shots&&!m.voices&&!m.sources&&!m.air);
  await run(()=>testKit.startLoop());await wait(()=>testKit.sound.score.mode==='match');
  console.log('Drill, review, escape, mute, pause, voice solo and host suspend OK');
  const stats=await run(()=>{
   const s=testKit.sound,g=testKit.game,p=g.player,other=g.cats[1];
   const turf=[{x:0,z:0,y:0},{x:0,z:-4.8,y:.825},{x:-3.68,z:2.42,y:1.02}].map(v=>s.surface(v));
   const fired=[],real=s.fx.bind(s);
   s.fx=(...args)=>{const v=real(...args);if(v)fired.push(args[0]);return v};
   for(const kind of Paw.items)s.event('item',{c:p,kind},g,0);
   const nodeCount=s.playing.size;s.fx=real;
   for(let n=0;n<70;n++)s.fx('grip',.14,0);
   const cap=s.playing.size;s.silence();
   return {turf,fired,cap,nodeCount}
  });
  assert.deepEqual(stats.turf,['stepStone','stepWood','stepMetal']);
  assert.deepEqual(stats.fired,['ball','box','mint','tuna']);assert(stats.cap<=26);
  console.log('Materials, items, polyphony OK',stats);
  const spatial=await run(async()=>{
   const probe=async type=>{
    const fs=44100,ctx=new OfflineAudioContext(2,fs*2,fs);
    let t=0;
    const clock=new Proxy(ctx,{get(a,k){
     if(k==='currentTime')return t;
     if(k==='state')return 'running';
     const v=a[k];return typeof v==='function'?v.bind(a):v
    }});
    const a=new Paw.RooftopAudio({music:0,air:0});
    a.prepare=()=>{a.buffers=testKit.sound.buffers};a.on=true;a.init(clock);
    const p={x:0,y:0,z:4,move:0,id:0},o={x:2.32,y:0,z:4,id:1};
    const game={player:p,cats:[p,o],yaw:0,balls:[],started:true,time:68};
    if(type==='cat'){
     a.speak('warn',.85,.79,3,1,o);
     for(let i=0;i<83;i++){t=i/60;game.yaw=t>.59?Math.PI:0;a.update(game,'',{open:false},false)}
    }else{
     game.balls.push({id:1,owner:1,x:-1.55,y:.4,z:4,vx:13.8,vz:0});
     a.update(game,'',{open:false},false);
     t=.06;a.update(game,'',{open:false},false);
     if(a.playing.size!==1)throw Error('Flyby should play only once')
    }
    const mix=await ctx.startRendering(),energy=(i,lo,hi)=>{
     const x=mix.getChannelData(i);let s=0;
     for(let j=Math.floor(lo*fs);j<hi*fs;j++)s+=x[j]*x[j];return s+1e-14
    };
    const db=(l,h)=>Math.round(100*Math.log10(energy(1,l,h)/energy(0,l,h)))/10;
    return type==='cat'?[db(.14,.5),db(.79,1.27)]:[db(.022,.059),db(.127,.184)]
   };
   return {cat:await probe('cat'),yarn:await probe('yarn')}
  });
  console.log('Right minus left dB, before and after',spatial);
  assert(spatial.cat[0]>5&&spatial.cat[1]<-5&&spatial.yarn[0]<-3&&spatial.yarn[1]>3);
  // The audio device and the game clock can run at different speeds. Exercise
  // all match lengths, including a slow-render case and resuming a partial bar.
  const timing=await run(()=>{
   const tests=[];
   for(const [stage,duration] of [90,75,60].entries()){
    for(const speed of [1,.983,.86,.714]){
     let t=0;
     const ctx=new OfflineAudioContext(2,512,44100),clock=new Proxy(ctx,{get(a,k){
      if(k==='currentTime')return t;
      if(k==='state')return 'running';
      const v=a[k];return typeof v==='function'?v.bind(a):v
     }});
     const a=new Paw.RooftopAudio();a.prepare=()=>{a.buffers=testKit.sound.buffers};a.on=true;a.init(clock);
     const g={time:duration,stage},list=[],cue=a.score.cue.bind(a.score);
     a.score.cue=(slot,stamp,offset)=>{
      list.push([slot,g.time-speed*(stamp-t)]);cue(slot,stamp,offset)
     };
     for(t=0;t<duration/speed;t+=.068){
      g.time=duration-speed*t;a.score.update('match',g)
     }
     tests.push([duration,speed,+(list.find(([s])=>s===12)?.[1]||0).toFixed(2)])
    }
   }
   return tests
  });
  console.log('Seconds left on the downbeat of the finale',timing);
  assert(timing.every(([,speed,time])=>time>=13.4&&time<16.65));
  if(process.argv.includes('--round')){
   await play('p');await click('[data-go="modes"]');await click('[data-go="mode-2"]');
   await play('j');await wait(()=>testKit.sound.score.mode==='match');
   const timeline=[];
   const start=Date.now();
   for(let i=0;i<132;i++){
    await page.waitForTimeout(750);
    const scene=await get();
    if(timeline.at(-1)?.[1]!==scene.slot)timeline.push([+scene.round.toFixed(2),scene.slot]);
    assert(scene.sources<=2);
    if(scene.page==='over')break;
    if(i%5===2)await play('e');else if(i%7===0)await play('Space');else await play('j')
   }
   console.log('Full round',Date.now()-start,'ms',timeline);
   assert(timeline.some(([t,b])=>b===12&&t<17.1&&t>12.6));assert.equal((await get()).page,'over');
   const tail=timeline.slice(timeline.findIndex(v=>v[1]===12)).map(v=>v[1]);
   assert(tail.includes(13)&&tail.every(i=>[12,13,14,-1].includes(i)));
   await click('[data-go="retry"]');await play('j');await wait(()=>testKit.sound.score.mode==='match');
   assert.equal((await get()).slot,6)
  }
  await page.setViewportSize({width:320,height:568});
  await page.goto(pathToFileURL(bin).href+'?lang=en&mix=1');await wait(()=>testKit.ready);
  await page.locator('[data-go="cue-last"]').tap();
  await wait(()=>testKit.sound.score?.mode==='last');
  await shot('mix-en');
  await page.locator('.hdr button').tap();
  await page.touchscreen.tap(240,426);
  await wait(()=>!document.getElementById('pawPing').hidden);
  // Check a desktop world click directly. A coarse image diff can miss
  // a brief paw on a wide viewport, particularly during attack recovery.
  const desk=await browser.newPage({viewport:{width:1280,height:800},locale:'zh-CN'});
  await desk.context().setOffline(true);
  desk.on('pageerror',e=>errors.push(e.message));
  await desk.goto(pathToFileURL(bin).href+'?lang=zh-CN&mix=1');
  await desk.locator('[data-go="cue-start"]').click();
  await desk.waitForFunction(()=>testKit.sound.buffers.fx&&testKit.sound.buffers.cats);
  await desk.locator('[data-go="close"]').click();
  const target=await desk.evaluate(()=>{
   const {game:g,sound:s}=testKit,play=s.fx.bind(s),press=g.press.bind(g),paw=document.getElementById('pawPing');
   window.probe={actions:[],sounds:[],markers:[]};
   s.fx=(k,...a)=>{const v=play(k,...a);if(v)probe.sounds.push(k);return v};
   g.press=(k,...a)=>{probe.actions.push(k);return press(k,...a)};
   addEventListener('pointerup',()=>requestAnimationFrame(()=>{
    const rect=paw.getBoundingClientRect();
    probe.markers.push([rect.x+rect.width/2,rect.y+rect.height/2,!paw.hidden&&Number(getComputedStyle(paw).opacity)>.1])
   }));
   return document.elementFromPoint(960,600).id
  });
  await desk.mouse.click(960,600);
  await desk.waitForFunction(()=>probe.markers.length&&probe.sounds.some(x=>x==='sweep'||x==='swing'),null,{timeout:3000});
  const clickResult=await desk.evaluate(()=>probe);
  assert.deepEqual(clickResult.actions,['attack']);
  const [mx,my,visible]=clickResult.markers[0];
  assert(Math.hypot(mx-960,my-600)<2&&visible);
  console.log('Lower-right field click OK',target,clickResult);
  await desk.close();
  assert.deepEqual(errors,[]);
  console.log('Audio integration OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
