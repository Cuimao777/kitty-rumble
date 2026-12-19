global.window=global;
const assert=require('node:assert/strict');
require('../catcity-3d/world');require('../catcity-3d/fight');
require('../catcity-3d/wrestle');const {Match,STEP,dist,map}=Paw;
const start=performance.now();
function test(strategy,stage,seed=1){
 let hits=0,against=0,stun=0,most=0,best=0,blocked=0,items=0,bad=0,catches=[0,0,0,0,0,0];
 const g=new Match({stage,seed,emit:(t,d)=>{if(t==='hit'){if(!d.c.id)hits++;if(!d.o.id)against++}if(t==='take'&&!d.c.id)items++}});
 g.started=true;const p=g.player;
 for(let i=0;i<10000&&!g.over;i++){
  const q=g.cats.slice(1).sort((u,v)=>dist(u,p)-dist(v,p))[0];
  if(i%12===0){
   let o=g.pickups.filter(p=>!p.cd&&p.value&&p.y<=map.height(p.x,p.z)+.1).sort((u,v)=>dist(u,p)/u.value**.6-dist(v,p)/v.value**.6)[0];
   if(strategy==='brawl'||strategy==='mixed'&&dist(q,p)<3)o=q;
   if(strategy==='idle'||strategy==='spam')o=p;
   const len=Math.max(.3,dist(p,o));g.drive((o.x-p.x)/len,(o.z-p.z)/len,0,strategy==='hunt');
   if(strategy!=='idle'&&p.wall)g.press('jump');
   if(strategy!=='idle'&&strategy!=='hunt'&&dist(q,p)<(strategy==='spam'?5:2.3)){g.press('attack',q.id);if(strategy!=='spam'&&p.hand&&g.elapsed>2)g.press('item',q.id)}
  }
  g.step();
  if(p.stagger){stun++;most++;best=Math.max(most,best)}else most=0;
  if(i%60===0)for(const c of g.cats){
   assert(Number.isFinite(c.x+c.y+c.z+c.heading));assert(Math.abs(c.x)<21&&Math.abs(c.z)<18);assert(c.score>=0&&Number.isInteger(c.score));
   if(map.surface(c.x,c.z,.19)-c.y>.15)bad++;
   catches[c.id]|=c.zones
  }
 }
 assert(g.over);assert(p.score>=0&&p.score===g.personal);assert(g.rank>=1&&g.rank<=6);
 return [p.score,g.rank,g.leaders.find(c=>c.id>0).score,hits,against,p.collect,p.casts,Math.round(stun/g.tick*100),+(best/90).toFixed(2),p.jumps,...catches,bad]
}
let out=[];
for(let mode=0;mode<3;mode++)for(const s of ['idle','spam','brawl','mixed','hunt']){
 const scores=Array.from({length:Number(process.argv[2]||3)},(_,i)=>test(s,mode,23+i*1171));
 const avg=scores[0].map((_,i)=>+(scores.reduce((r,row)=>r+row[i],0)/scores.length).toFixed(1));
 out.push([mode,s,...avg.slice(0,10),avg.at(-1)].join(' '))
}
console.log('stage play player rank bot hits taken got use stun% streak jumps clip');console.log(out.join('\n'));console.log('ms',performance.now()-start)
