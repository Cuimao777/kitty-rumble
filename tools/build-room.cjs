/* Make the referee self-contained for the TapTap Play sandbox. No dependencies. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const p=path.resolve(__dirname,'../catcity-3d');
const read=k=>fs.readFileSync(path.join(p,k+'.js'),'utf8').replace(/\r\n/g,'\n');
// The hosted referee has a strict cold-start budget.
// Exclude offline-only work from the server without changing the browser code.
function section(src,from,to,replacement=''){
 const a=src.indexOf(from),b=src.indexOf(to,a+from.length);
 if(a<0||b<0||src.lastIndexOf(from)!==a)throw Error('Check room build boundary '+from);
 return src.slice(0,a)+replacement+src.slice(b)
}
let world=read('world'),fight=read('fight');
const scene={window:{}};
vm.runInNewContext(world,scene,{filename:'world.js',timeout:2000});
const map=scene.window.Paw.map;
// Compute the exact collision index once at build time. Only a lookup table
// of prop indices travels to the room. Keep the original collision order.
const cells=Array.from({length:22*19},(_,i)=>{
 const props=map.nearby((i%22)*2-21,Math.floor(i/22)*2-18);
 return props.map(o=>map.props.indexOf(o))
});
world=section(world,'const cells=','const nearby=',
 'const cells='+JSON.stringify(cells)+'.map(row=>row.map(i=>props[i]));\n');
scene.Paw=scene.window.Paw;
vm.runInNewContext(fight.replace('const graph=navigation();','const graph=globalThis.graph=navigation();'),
 scene,{filename:'fight.js',timeout:2000});
if(!scene.graph)throw Error('Missing navigation graph');
fight=section(fight,'function navigation(){','function nearNode(p){',
 'const graph='+JSON.stringify(scene.graph)+';\n');
fight=section(fight,' drive(x,z,',' nearest(c,a,maxDistance=');
fight=section(fight,' pack(){','\n}\nPaw.Match=');
const rules=[world,fight,read('wrestle'),read('room-core')].join('\n');
const content='// Built by tools/build-room.cjs for drop-in rumbles and duels.\nconst Paw={};\n'+rules.replace(/window\.Paw=(\{[^\n]+\});/,'Object.assign(Paw,$1);')+'\nexport const referee=Paw.roomRef;\n';
if(/window\.|document\.|Date\.now|Math\.random/.test(content)||Buffer.byteLength(content)>64*1024)throw Error('unportable referee');
fs.mkdirSync(path.join(p,'dev'),{recursive:true});
fs.writeFileSync(path.join(p,'dev/referee.mjs'),content);console.log('Room bytes',Buffer.byteLength(content));
