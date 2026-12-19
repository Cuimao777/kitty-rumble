/* World metres. A walking surface, a ramp or a prop has a single definition used
   for game collisions, visibility, camera clipping, navigation and drawing. */
(function(){
'use strict';
const TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(x,z)=>Math.atan2(x,z);
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function rng(seed){
 let a=seed>>>0;
 return ()=>((a=(Math.imul(a,1664525)+1013904223)>>>0)/4294967296)
}
const items=['ball','box','mint','tuna'];
const colors={ball:'#ff776c',box:'#ffbf59',mint:'#39efb7',tuna:'#7dc8ff',fish:'#ffcc4c',gold:'#ffe877'};
const zones=['plaza','garden','market','tower','wash'];
const W=21,D=18,pad=.29;
const decks=[],ramps=[],props=[],blocks=[],pickups=[],spawns=[];
function bounds(x,z,w,d){return {x,z,w,d,l:x-w/2,r:x+w/2,b:z-d/2,t:z+d/2}}
function deck(x,z,w,d,y,id){
 const a={...bounds(x,z,w,d),y,id};
 decks.push(a);if(y>0)blocks.push(a)
}
deck(0,1,18,16,0,0);deck(-15,1,12,16,.72,1);deck(15,1,12,16,1.02,2);
deck(0,-12.5,42,11,1.65,3);deck(0,13.5,42,9,.62,4);
function ramp(x,z,w,d,low,high,axis,dir){
 const gx=axis==='x'?dir*(high-low)/w:0,gz=axis==='z'?dir*(high-low)/d:0;
 const q={...bounds(x,z,w,d),y:high,low,high,axis,dir,gx,gz};
 ramps.push(q);blocks.push(q)
}
for(const side of [-1,1]){
 ramp(-7.7,1+side*4.35,2.6,3.6,0,.72,'x',-1);
 ramp(7.52,1+side*4.35,2.96,3.6,0,1.02,'x',1);
 ramp(side*15.1,-5.6,3.6,2.8,side>0?1.02:.72,1.65,'z',-1);
 ramp(side*4.3,7.91,3.4,2.18,0,.62,'z',1)
}
ramp(0,-4.8,4.4,4.4,0,1.65,'z',-1);
const contains=(o,x,z,r=0)=>x>=o.l-r&&x<=o.r+r&&z>=o.b-r&&z<=o.t+r;
const zone=(x,z)=>z<=-7?3:z>=9?4:x<=-9?1:x>=9?2:0;
// Use the same sloping plane for walking, shadows, visibility and the camera.
const plane=(o,x,z)=>.5*(o.low+o.high)+(x-o.x)*o.gx+(z-o.z)*o.gz;
const rampTop=(o,x,z)=>clamp(plane(o,x,z),o.low,o.high);
const cell=(x,z)=>clamp(Math.floor((x+22)/2),0,21)+22*clamp(Math.floor((z+19)/2),0,18);
// Index static geometry and pickup sites once. Each bucket keeps map order
// so the six-cat referee can skip distant objects without changing contacts.
function buckets(list,pad){
 const table=Array.from({length:22*19},()=>[]);
 for(const o of list){
  const lo=cell((o.l??o.x)-pad,(o.b??o.z)-pad),hi=cell((o.r??o.x)+pad,(o.t??o.z)+pad);
  for(let j=lo-lo%22;j<=hi-hi%22;j+=22)for(let i=lo%22;i<=hi%22;i++)table[j+i].push(o)
 }
 return table
}
const rampCells=buckets(ramps,.56);
function height(x,z,margin=0){
 let y=decks[zone(x,z)].y;
 for(const o of margin<=.56?rampCells[cell(x,z)]:ramps)if(contains(o,x,z,margin))y=Math.max(y,rampTop(o,x,z));
 return y
}
const flat=[0,0];
function slope(x,z,y){
 for(const o of ramps){
  if(!contains(o,x,z,.228)||Math.abs(y-rampTop(o,x,z))>.086)continue;
  // Let the shoulders and hips traverse the seam at slightly different times.
  const edge=o.gx?o.w*.5-Math.abs(x-o.x):o.d*.5-Math.abs(z-o.z);
  const k=clamp(.5+edge/.46,0,1);
  return [k*o.gx,k*o.gz]
 }
 return flat
}
function prop(k,x,z,w,d,h,variant=0){
 const base=height(x,z);
 const q={...bounds(x,z,w,d),k,h,base,y:base+h,variant};
 props.push(q);blocks.push(q);return q
}
// Low, jumpable sight breaks frame the opening duel. Taller structures are off the centre line.
prop('ac',-3.68,2.42,1.65,.79,1.02,1);prop('crate',-2.83,3.02,.66,.63,.55);
prop('pots',3.59,3.64,2.11,.76,.51,1);prop('crate',3.74,2.75,.82,.85,.77,1);
prop('vent',-3.36,-2.7,1.76,1.02,.73);prop('ac',3.61,-2.94,1.66,.83,1.11);
prop('crate',3.14,-1.93,.85,.75,.64,1);
prop('hut',-7.5,.56,2.95,3.4,2.94,1);prop('ac',-6.62,2.61,1.22,.56,.86);
prop('hut',7.67,.9,2.61,3.22,2.75,2);prop('pots',6.38,2.81,1.8,.51,.48,2);
prop('pots',-6.9,8.03,2.28,.66,.59);prop('crate',7.09,7.75,.93,.96,.79);
prop('crate',6.24,8.14,.61,.65,.49,1);prop('pipe',-4.68,-6.6,2.9,.6,.49);prop('pipe',5.28,-6.6,3.5,.61,.52);
// Garden.
for(const z of [-4.86,.1,5.68]){
 prop('pots',-11.4,z,2.86,.98,.63,z>0?1:0);
 prop('pots',-18.37,z,3.2,1,.63,z<0?1:2)
}
prop('tree',-15.03,1.18,1.58,1.61,1.1);
prop('bench',-15.31,6.61,3.4,.93,.65);prop('crate',-13.63,7.46,.86,.83,.79);prop('ac',-19.86,8.1,1.64,.78,1);
prop('tree',-19.84,-6.06,1.25,1.28,.97);prop('tree',-19.84,3.1,1.32,1.33,1.02);
// Rooftop market.
prop('stall',11.68,-4.84,3.93,1.44,1.12,0);prop('stall',18.96,5.86,3.46,1.56,1.08,1);
prop('stall',11.67,6.94,3.6,1.56,1.08,2);prop('bench',18.21,-3.87,3.52,.93,.64);
prop('crate',15.22,.83,1.21,.96,1.14,1);prop('crate',16.21,.87,.72,.76,.7);prop('crate',14.25,1.1,.67,.7,.53);
prop('pots',20.11,1.67,1.34,2.53,.49);prop('ac',10.6,-.02,1.56,.91,1.02);
// Upper tank deck.
prop('tank',-6.47,-11.61,2.94,2.94,3.86);prop('tank',6.46,-11.61,2.94,2.94,4.06,1);
prop('ac',-4.11,-11.36,1.53,.76,1.14);prop('vent',4.14,-11.36,1.53,.94,.89);
prop('hut',.16,-16.3,4.84,3.31,3.2,3);prop('ac',-1.16,-14.21,1.57,.76,1.21);
for(const x of [-18.92,18.92]){
 prop('hut',x,-15.83,3.61,3.69,3.07,1);
 prop('pipe',x,-13.31,3.68,.68,.51);prop('pots',x*.64,-9.14,3.5,.91,.58,2)
}
prop('crate',-11.51,-14.26,.97,.91,.8);prop('crate',-12.37,-14.72,.71,.67,.52);
prop('crate',12.4,-14.7,1.03,.92,.84);prop('crate',11.57,-14.47,.63,.68,.57,1);
// Sunny drying balcony and work tables.
for(const x of [-15.8,-6.38,6.69,15.74]){
 prop('laundry',x,13.46,3.52,.37,.22,x<0?0:1);
 prop('ac',x*.82,16.84,1.6,.85,1.06);
 prop('pots',x*1.14,10.24,2.92,.84,.65,x>0?0:1)
}
prop('vent',-.84,11.09,2.42,1.65,.69);prop('crate',1.04,11.52,.91,.91,.86);
prop('hut',.16,16.8,3.52,2.4,2.99,2);
prop('tree',-19.31,16.75,1.49,1.49,.89);prop('tree',19.31,16.75,1.49,1.49,.89);
// Spatial buckets keep the narrow phase independent from the map's total prop count.
const cells=Array.from({length:22*19},()=>[]);
for(const o of props)for(let i=0;i<cells.length;i++){
 const x=(i%22)*2-21,z=Math.floor(i/22)*2-18;
 if(contains(o,x,z,1.56))cells[i].push(o)
}
const nearby=(x,z)=>cells[cell(x,z)];
function surface(x,z,r=.06){
 let y=height(x,z,Math.min(.173,r));
 for(const o of nearby(x,z))if(contains(o,x,z,r))y=Math.max(y,o.y);
 return y
}
// Slab intersection. The same function prevents hits and cameras passing through walls.
function obstruction(x,y,z,dx,dy,dz,r=0){
 // Reject against the full ray once. The slab test still clips to the nearest hit.
 const floor=Math.min(y,y+dy),left=Math.min(x,x+dx),right=Math.max(x,x+dx),back=Math.min(z,z+dz),front=Math.max(z,z+dz);
 let stop=1;
 for(const o of blocks){
  if(o.y+r<floor||left>o.r+r||right<o.l-r||back>o.t+r||front<o.b-r)continue;
  let near=0,far=stop;
  if(Math.abs(dx)>1e-7){const t1=(o.l-r-x)/dx,t2=(o.r+r-x)/dx;near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2))}
  if(Math.abs(dz)>1e-7){const t1=(o.b-r-z)/dz,t2=(o.t+r-z)/dz;near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2))}
  const y0=o.axis?plane(o,x,z):o.y;
  const delta=o.axis?dy-o.gx*dx-o.gz*dz:dy;
  if(delta>1e-7)far=Math.min(far,(y0+r-y)/delta);
  else if(delta< -1e-7)near=Math.max(near,(y0+r-y)/delta);
  else if(y>y0+r)continue;
  if(near<far&&near>=0&&near<stop)stop=near
 }
 return stop
}
function sees(a,b,h=.41){
 return obstruction(a.x,a.y+h,a.z,b.x-a.x,b.y-a.y,b.z-a.z,.01)>.985
}
function add(x,z,type='fish',value=1){
 const y=surface(x,z,.01);
 pickups.push({x,z,y,type,value,id:pickups.length})
}
for(const [x,z] of [[-.95,1.58],[-.68,.13],[-.28,-1.31],[.13,-2.68],[.16,-4.1],[.09,-5.64],[.12,-7.33],[-2.5,5.51],[2.84,5.34],[-4.19,4.35],[4.47,4.44],[-5,.27],[4.75,-.73],[-5.49,-3.47],[5.21,-3.7],[-3.19,-5.82],[3.06,-5.74],[-4.24,7.37],[4.29,7.37],
 [-8.13,5.35],[8.35,5.36],[-8.1,-3.35],[8.37,-3.35],[-10.26,3.39],[10.7,4.64],[-10.57,-2.69],[10.86,-2.67],[-13.95,3.48],[-16.81,3.44],[-16.93,-2.31],[-13.95,-2.32],[13.2,3.5],[16.31,3.5],[18.26,1.56],[13.71,-1.54],[15.85,-1.67],
 [-15.18,-5.45],[15.18,-5.45],[-15,-8.39],[15,-8.39],[-14.68,-12.47],[15.05,-12.48],[10.18,-12.25],[-10.47,-12.21],[-8.72,-15.92],[-6.22,-15.47],[8.91,-15.88],[6.65,-15.36],[2.67,-12.6],[-2.61,-12.61],[-3.75,-8.82],[3.74,-8.84],
 [-4.29,10.22],[4.12,10.32],[-11.31,10.69],[10.97,10.69],[-11.42,13.52],[11.4,13.71],[-14.93,15.43],[14.62,15.62],[-7.56,15.54],[7.59,15.33],[.42,13.8],[-2.82,3.02],[3.68,-2.94],[1.07,11.46],[15.21,.84]])add(x,z);
for(const [x,z] of [[.15,-9.61],[-18.81,-2.48],[18.83,-1.9],[-9.03,12.21],[9.1,12.2],[-14.32,-15.91],[14.24,-15.95]])add(x,z,'gold',4);
for(const [x,z,k] of [[1.87,1.22,3],[-2.3,-.88,2],[.92,7.62,1],[-4.53,-3.24,0],[-11.49,2.06,1],[-15.07,-2.81,2],[11.14,2.4,0],[16.13,-3.6,3],[-6.89,-8.77,1],[7.18,-8.82,2],[.21,-12.45,0],[12.14,-12.17,3],[-12.29,-11.55,3],[-3.14,13.59,3],[3.39,13.8,1],[-17.87,14.91,0],[17.89,15.08,2]])add(x,z,items[k],0);
spawns.push([0,5.18,Math.PI+.49],[-.757,3.53,.427],[1.8,-1.72,1.3],[-4.94,5.74,1.5],[-.68,-8.53,.02],[9.81,5.39,-1.51]);
const pickupCells=buckets(pickups,.68);
const nearPickups=(x,z)=>pickupCells[cell(x,z)];
const map={W,D,pad,nearPickups,decks,ramps,props,blocks,pickups,spawns,zone,height,surface,rampTop,slope,contains,sees,nearby,obstruction};
window.Paw={clamp,TAU,mix,dist,angle,turn,rng,items,colors,zones,map};
})();
