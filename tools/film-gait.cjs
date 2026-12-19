/* Small looping, bilingual motion plates for GitHub, rendered from the live
 * WebGL skeleton. Needs playwright-core, Chromium and FFmpeg with libwebp_anim. */
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.XD_QUALITY_PLAYWRIGHT || 'playwright-core');
const root = path.resolve(__dirname, '..'), work = path.join(root,'.taptap-dev','gait-plates');
fs.mkdirSync(work, { recursive:true });
const base = fs.readFileSync(path.join(root,'kitty-rumble-gait.html'),'utf8');
const hook = '  init().catch(e => {';
assert(base.includes(hook));
const src = base.replace(hook, [
  '  window.plate = {get stage(){return stage;}, g, cv, traceData:() => traceData};',
  hook
].join('\n'));
const copy = path.join(work,'plate.html');
fs.writeFileSync(copy,src);
async function main() {
  const b = await chromium.launch({executablePath:process.env.XD_QUALITY_BROWSER,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio']});
  try {
    const p = await b.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
    await p.context().setOffline(true);
    await p.goto(pathToFileURL(copy).href);
    await p.locator('#wait').waitFor({state:'hidden',timeout:15000});
    await p.evaluate(() => {
      const {stage,g,cv} = plate;
      const {paws,clips,landings,pose,wrap} = PawGait, clip = clips.walk;
      const frame = document.createElement('canvas');
      const W=1080,H=384,S=654,d=1.5;
      frame.width=W*d;frame.height=H*d;
      const q=frame.getContext('2d',{alpha:false});
      q.scale(d,d);
      const color='#f1f5f7',sub='#9fb2c3',bg='#101d29';
      const drawText=(x,y,s,px,fill=color,weight=600,align='left')=>{
        q.font = weight+' '+px+'px "Segoe UI","Microsoft YaHei",sans-serif';
        q.textAlign=align;q.textBaseline='middle';q.fillStyle=fill;q.fillText(s,x,y);
      };
      const disk=(x,y,r,c)=>{
        q.fillStyle=c;q.beginPath();q.arc(x,y,r,0,Paw.TAU);q.fill();
      };
      const yaw=1.516,pitch=.16,dist=1.53;
      const eye=[-Math.sin(yaw)*Math.cos(pitch)*dist,.326+Math.sin(pitch)*dist,
        g.player.z+Math.cos(yaw)*Math.cos(pitch)*dist];
      const cam=Paw.viewAt(S,H,eye,yaw,pitch,.326,S*.523,H*.507);
      cv.width=S*2;cv.height=H*2;
      const starts=landings(clip);
      const rows=plate.traceData();
      const peak=Math.max(...rows.flat());
      window.renderPair=i=>{
        const u=wrap(i/48 + 17/48);
        stage.draw(g,cam,pose(g.player,clip,u));
        if(stage.gl.getError())throw Error('WebGL capture failed');
        q.drawImage(cv,0,0,S,H);
        const gradient=q.createLinearGradient(0,H-97,0,H);
        gradient.addColorStop(0,'rgba(6,16,26,0)');gradient.addColorStop(1,'rgba(6,16,26,.78)');
        q.fillStyle=gradient;q.fillRect(0,H-97,S,97);
        for (const [j, paw] of paws.entries()){
          const xyz=stage.cats.feet[0][paw.index];
          const point=Paw.project(cam, xyz.x, xyz.y, xyz.z);
          const low=wrap(u-starts[j])<.5;
          disk(point.x,point.y,8.8,'#091826');
          disk(point.x,point.y,6.7,paw.color);
          if (!low) disk(point.x,point.y,4,'#14212b');
        }
        const results=[];
        for(const en of [false,true]){
          q.fillStyle=bg;q.fillRect(S,0,W-S,H);
          drawText(23,H-24,'KITTY RUMBLE    /    GAIT LAB',15,color,700);
          drawText(S-24,H-24,'0.5×',16,color,700,'right');
          drawText(S+27,35,en?'WALK   /   24-BONE RIG':'步行   /   24 根骨骼',15,'#ffc579',700);
          drawText(S+27,72,en?'One stride, four paws':'一轮步态，四爪交替',26);
          const x=S+111,w=W-28-x;
          for(let j=0;j<=4;j++){
            q.fillStyle='#26394a';q.fillRect(x+w*j/4,104,1,211);
          }
          const names=en?['L hind','L front','R hind','R front']:['左后','左前','右后','右前'];
          for(const [j,paw] of paws.entries()){
            const y=144+54*j,row=rows[j];
            disk(S+32,y-12,4.4,paw.color);
            drawText(S+45,y-12,names[j],16);
            q.strokeStyle=paw.color;q.lineWidth=2.3;q.beginPath();
            const pos=v=>y-31*v/peak;
            row.forEach((v,i)=>q.lineTo(x+w*i/240,pos(v)));
            q.stroke();
            q.fillStyle=paw.color;
            for(const left of [starts[j]-1,starts[j]]){
              const l=Math.max(0,left),r=Math.min(1,left+.5);
              if(r>l)q.fillRect(x+w*l,y+2,w*(r-l),4.2);
            }
            disk(x+w*u,pos(row[Math.round(u*240)]),4.5,paw.color);
          }
          q.fillStyle='#ffffffb0';q.fillRect(x+w*u-.8,102,1.6,214);
          drawText(S+27,349,en?'Paw height    /    cycle':'爪垫高度    /    步态周期',15,sub,500);
          drawText(W-26,349,(u*100).toFixed(1)+'%',19,color,600,'right');
          results.push(frame.toDataURL('image/png').split(',')[1]);
        }
        return results;
      };
    });
    for (let i=0;i<48;i++) {
      const frames=await p.evaluate(i=>renderPair(i),i);
      for (const [j,lang] of ['zh-CN','en'].entries()) {
        fs.writeFileSync(path.join(work,lang+'-'+String(i).padStart(2,'0')+'.png'),Buffer.from(frames[j],'base64'));
      }
    }
    for(const lang of ['zh-CN','en']){
      const out=path.join(root,'docs','images','stride-'+lang+'.webp');
      execFileSync('ffmpeg',['-v','error','-y','-framerate','30','-i',lang+'-%02d.png','-frames:v','48',
        '-vf','scale=1080:384:flags=lanczos,format=bgra','-c:v','libwebp_anim','-quality','82','-loop','0',out],{cwd:work});
      console.log(lang,fs.statSync(out).size);
    }
  } finally { await b.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1});
