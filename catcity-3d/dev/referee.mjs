// Built by tools/build-room.cjs for drop-in rumbles and duels.
const Paw={};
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
const cells=[[43],[43],[43],[],[],[],[],[],[],[41],[41],[41],[41],[],[],[],[],[],[],[46],[46],[46],[43],[43],[43],[],[49,50],[49,50],[],[],[],[41,42],[41,42],[41,42],[41],[],[],[],[51,52],[51,52],[],[46],[46],[46],[43,44],[43,44],[43,44],[],[49,50],[49,50],[37],[37],[37],[41,42],[41,42],[41,42],[41],[38],[38],[38],[51,52],[51,52],[],[46,47],[46,47],[46,47],[44],[44],[44],[],[],[],[37],[37],[37,39],[39],[],[],[40],[38,40],[38],[38],[],[],[],[47],[47],[47],[],[],[],[45],[45],[45],[37,45],[37],[37,39],[39],[],[],[40],[38,40],[38],[38,48],[48],[48],[48],[],[],[],[26],[26],[],[45],[45],[45],[45],[14],[14],[14],[],[],[15],[15],[15],[48],[48],[48],[48],[],[],[],[17,26],[17,26],[17],[],[16],[16],[16],[14],[14],[14],[],[],[15],[15],[15],[28],[28],[28],[28],[],[],[],[17,26],[17,26],[17],[],[16],[16],[16],[],[4],[4],[4],[],[5],[5],[],[28],[28],[28],[28,31],[31],[31],[31],[],[],[],[],[],[],[7],[7],[4,7],[4],[4],[],[5,6],[5,6,9],[9],[9,36],[36],[],[31],[31],[31],[31],[19],[19],[19,22],[22],[18,22],[18],[7,18],[7],[7],[],[],[],[6],[6,9],[9],[9,36],[36],[34],[32,33,34],[32,33],[35],[35],[19,27],[19,27],[19,22],[22],[18,22],[18],[7,18],[7,8],[0,7,8],[0,1],[1],[2],[2,3],[2,3,9,10],[9,10],[9],[],[34],[32,33,34],[32,33],[35],[35],[21,27],[21,27],[21],[],[20],[20],[20],[8],[0,8],[0,1],[1],[2],[2,3],[2,3,9,10],[9,10],[9],[],[],[],[29],[29,35],[29,35],[21],[21],[21,23],[23,24],[20,23,24],[20],[20],[],[],[],[],[],[],[],[12],[12,30],[30],[30],[30],[29],[29],[29],[25],[25],[23],[23,24],[23,24],[],[11],[11],[11],[],[],[],[],[13],[12,13],[12,30],[30],[30],[30],[29],[29],[29],[25,55],[25,55],[55],[55],[],[],[58],[58],[58],[65],[65],[65,66],[66],[13,61],[13,61],[61],[],[],[64],[64],[64],[],[55],[53,55],[53,55],[53,55],[53],[],[56,58],[56,58],[56,58],[65],[65],[65,66],[66],[59,61],[59,61],[59,61],[],[62],[62,64],[62,64],[62,64],[],[],[53],[53],[53],[53],[],[56],[56],[56],[],[],[],[],[59],[59],[59],[],[62],[62],[62],[62],[],[68],[68],[],[54],[54],[54],[],[57],[57],[57,67],[67],[67],[67],[60],[60],[],[63],[63],[63],[],[69],[69],[68],[68],[],[54],[54],[54],[],[57],[57],[57,67],[67],[67],[67],[60],[60],[],[63],[63],[63],[],[69],[69]].map(row=>row.map(i=>props[i]));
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
Object.assign(Paw,{clamp,TAU,mix,dist,angle,turn,rng,items,colors,zones,map});
})();

/* Fixed-step simulation. No graphics, DOM or sound dependencies. */
(function(){
'use strict';
const {clamp,dist,turn,angle,map:m,items}=Paw;
const {sin,cos,hypot,abs,max,min}=Math,STEP=1/90,walkRadius=.21;
// Nearest reachable waypoint from a small BFS, cached by each cat until it turns.
// Low barriers are jumpable, steep roof changes require a ramp.
const NX=61,NZ=52,DX=.674;
const point=(i,j)=>({x:(i-30)*DX,z:(j-25.5)*DX});
const queue=new Int16Array(NX*NZ),prev=new Int16Array(NX*NZ);
const index=(x,z)=>clamp(Math.round(x/DX+30),0,NX-1)+clamp(Math.round(z/DX+25.5),0,NZ-1)*NX;
const directions=[1,-1,NX,-NX,1+NX,1-NX,NX-1,-1-NX];
function node(k){
 const p=point(k%NX,Math.floor(k/NX));p.y=m.surface(p.x,p.z,.31);return p
}
// One character per tile. Eight bits encode the walkable edges, 512 is a wall.
// The sandbox build evaluates this once so starting a room needs no terrain scan.
const graph="ȀȀȀȀȀȀĕŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗņȀȀȀȀȀȀȀȀĕŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗŗņȀȀȀȀȀȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǯǫƻƿǿǿǿǎȀȀȀȀȀȀȀȀȀȀȀȀĽǿǿǿǿǯǫƫƻƿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǮȀȀƽǿǿǿǎȀȀȀȀȀȀȀȀȀȀȀȀĽǿǿǿǿǮȀȀȀƽǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀȀŽǿǿǿǿǿǿǿǿǿǿǿǞȀȀŽǿǿǿǎȀȀȀȀȀȀȀȀȀȀȀȀŽǿǿǿǿǞȀȀȀŽǿǯǫƫƫƫƫƻƿǿǞȀȀȀŕŗŗŗŷſǯǫƫƫƫƫƻƿǿǿǿǟǗŷſǿǿǿǞȀȀȀȀȀȀĕŗŗŗŗŷſǿǿǿǿǟǗŗŷſǿǮȀȀȀȀȀȀƽǿǟǗŗŷſǿǿǿǿǿǮȀȀȀȀȀȀƽǿǿǿǿǿǿǿǿǿǿǟǗŗŗŗŗņĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀĩƻƿǿǿǿǿǿǿǿǯǫƊȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀȀƽǿǿǿǿǿǿǿǮȀȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀȀŽǿǿǿǿǿǿǿǞȀȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǞȀȀȀȀȀȀŕŷſǿǿǿǿǿǿǿǟǗŖȀȀȀȀȀȀŽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǟǗŗŗŗŗŷſǿǿǿǿǿǿǿǿǿǿǿǟǗŗŗŗŗŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĩƻƿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀƽǿǿǿǿǿǿǿǿǿǿǿǿǿǿŗŗŗŗŗŗŗŗŗņǿǿǿǿǿǿǿĕŗŗŗŗŗŗŗŗņǫƫƫƫƫƫƻƿǿǿǿǿǿǿǿǿǎȀȀŽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎǿǿǿǿǿǿǿĽǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀƽǿǿǿǿǿǿǿǿǎĕŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǟǿǿǿǿǿǿǿſǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǞȀȀȀȀȀȀȀĽǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯǫƫƫƻƿǿǿǿǿǟǗŗŗŗŗŗŗſǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǮȀȀȀȀƽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǞȀȀȀȀŽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯƫƫƫƫƻƿǿǿǿǿǿǿǿǿǿǿǟǗŗŗŷůǫƫƫƫƻƿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀƽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǮȀȀȀȀȀƭǫƫƻƿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǯǫƫƻƿǿǿǿǿǿǎȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀĬȀȀȀƽǿǿǯǫƻƿǿǿǿǿǿǎĽǿǿǿǿǿǮȀȀȀƽǿǿǿǿǿǎȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀĜȀȀȀŽǿǿǮȀȀƽǿǿǿǿǿǎĽǿǿǿǿǿǎȀȀȀĽǿǿǿǿǿǎȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀĝǗŗŷſǿǿǞȀȀŽǿǿǿǿǿǎĩƫƻƿǿǿǎȀȀȀŽǿǿǿǿǿǎȀȀȀȀȀĭǫƫƫƻƿǿǿǿǿǿǿǯǫƻƿǎȀȀȀȀȀĽǿǿǿǿǿǿǟǗŗſǿǿǿǿǿǎȀȀȀƽǿǿǟŗŗŷſǿǿǿǿǿǞȀȀȀȀȀĬȀȀȀȀƽǿǿǿǿǿǿǮȀȀƽǞȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǟǗŖȀȀȀŜȀȀȀȀŽǿǿǿǿǿǿǞȀȀŽǟǗŗŗŗņſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀŽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǟǗŗŷşǗŗŗŷſǿǿǿǿǿǿǟǗŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĕŗŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯǫƫƫƫƊĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǮȀȀȀȀȀĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯƫƫƫƫƫƻƿǿǿǿǎȀȀȀȀȀĽǿǿǿǿǿǿǿǯǫƻƿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎȀȀȀȀȀȀƽǿǿǿǎȀȀȀȀȀĩƫƻƿǿǿǿǿǮȀȀƽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯǫƻƿǿǎȀȀȀȀȀȀĽǿǿǿǟŗŗŗŗņȀȀȀƽǿǿǿǿǞȀȀŽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǮȀȀƽǎǞȀȀȀȀȀȀŽǿǿǿǿǿǿǿǿǎȀȀȀŽǿǿǿǿǟǗŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǞȀȀŽǞǟǗŗŗŗŗŷſǿǿǿǿǿǿǿǿǎĕŗŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǟǗŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯǫƻƿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǮȀȀƽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǞȀȀŽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǟǗŷſǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĽǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǎĩƫƻƿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯƫƫƫƫƫƻƿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǿǯǫƫƊȀȀȀƽǿǿǿǿǿǯƫƫƻƿǿǿǿǿǿǿǯǫƫƫƿǿǿǎȀȀȀȀȀȀƽǿǯǫƫƫƿǿǿǿǿǿǿǯǫƫƫƿǿǿǿǿǿǮȀȀȀȀȀȀĽǿǿǿǿǿǎȀȀȀƽǿǿǿǿǿǿǮȀȀȀĽǿǿǎȀȀȀȀȀȀĽǿǮȀȀȀĽǿǿǿǿǿǿǮȀȀȀĽǿǿǿǿǿǎȀȀȀȀȀȀĩƫƫƫƫƫƊȀȀȀĩƫƫƫƫƫƫƊȀȀȀĩƫƫƊȀȀȀȀȀȀĩƫƊȀȀȀĩƫƫƫƫƫƫƊȀȀȀĩƫƫƫƫƫƊȀȀȀ";
function nearNode(p){
 const k=index(p.x,p.z);if(graph.charCodeAt(k)!==512)return k;
 let d=Infinity,a=k;
 for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
  const b=k+i+j*NX;if(b<0||b>=graph.length||graph.charCodeAt(b)===512)continue;
  const r=dist(p,node(b));if(r<d){a=b;d=r}
 }
 return a
}
function path(a,b){
 const start=nearNode(a),goal=nearNode(b);
 if(start===goal)return null;
 let r=0,w=1;queue[0]=start;prev.fill(-1);prev[start]=start;
 while(r<w){
  const next=queue[r++];
  if(next===goal)break;
  let mask=graph.charCodeAt(next)&255;
  for(let j=0;mask;j++,mask>>=1)if(mask&1){
   const k=next+directions[j];if(prev[k]<0){prev[k]=next;queue[w++]=k}
  }
 }
 if(prev[goal]<0)return null;
 let k=goal,last=k;
 while(prev[k]!==start){last=k;k=prev[k]}
 return node(last)
}
function cat(id,skin,where){
 const [x,z,face]=where;
 return {id,bot:id!==0,skin,x,y:m.surface(x,z),z,face,heading:face,turn:1,walk:0,move:0,vx:0,vy:0,vz:0,kx:0,kz:0,
  score:id===1?3:0,earned:0,hits:0,stolen:0,casts:0,jumps:0,falls:0,charge:0,chain:0,biggest:0,combo:0,
  air:0,ground:true,coyote:.11,leap:0,slam:0,loft:0,spin:false,attack:0,surge:0,wind:0,stagger:0,
  ready:0,iframe:0,flare:0,lock:0,shield:0,mint:0,hand:id===0?'ball':null,weaponCd:0,refill:0,
  aid:-1,focus:-1,think:0,via:null,route:0,age:0,style:id%3,bounce:0,acted:0,aim:0,
  step:0,wall:0,mask:0,grace:0,attacker:-1,zone:0,zones:1,airHits:0,deflects:0,collect:0,bindCd:0,grips:0,pins:0,pose:null,grip:false,used:0,retreat:0,duels:0}
}
const cooldown=['combo','leap','surge','stagger','ready','iframe','flare','lock','shield','mint','weaponCd','refill','think','route','bounce','grace','wall','retreat','bindCd'];
const durations=[90,75,60];
// The feet need a small support radius for walking off ledges. The muzzle
// extends much farther forward, so sweep a separate disc against tall faces.
const ledges=m.decks.filter(d=>d.y>.15);
function fitHead(c){
 const dx=sin(c.heading)*.318,dz=cos(c.heading)*.318;
 const radius=.122;
 const fit=o=>{
  if(o.y<=c.y+.284||!m.contains(o,c.x,c.z,.45))return;
  const hx=c.x+dx,hz=c.z+dz;
  if(o.axis&&m.rampTop(o,hx,hz)<=c.y+.227)return;
  let x=hx-clamp(hx,o.l,o.r),z=hz-clamp(hz,o.b,o.t);
  const len=hypot(x,z);
  if(len>=radius)return;
  if(len<.00001){
   // Turning tightly can sweep the nose onto a corner. Resolve toward
   // the open side occupied by the chest.
   x=c.x-clamp(c.x,o.l,o.r);z=c.z-clamp(c.z,o.b,o.t)
  }
  const k=hypot(x,z);if(k<.00001)return;
  x/=k;z/=k;
  const n=Math.min(radius-len,.057);
  const u=clamp(c.x+x*n,-m.W+m.pad,m.W-m.pad),v=clamp(c.z+z*n,-m.D+m.pad,m.D-m.pad);
  if(m.surface(u,v,walkRadius)>c.y+.118)return;
  c.x=u;c.z=v;c.wall=.121;
  const hit=min(0,x*c.vx+z*c.vz);
  c.vx-=x*hit;c.vz-=z*hit
 };
 if(abs(c.x)>8.5||c.z< -6.5||c.z>8.5)for(const wall of ledges)fit(wall);
 for(const ramp of m.ramps)fit(ramp);
 for(const prop of m.nearby(c.x,c.z))fit(prop)
}
class Match{
 constructor({seed,stage=0,skin=0,demo=false,emit=()=>{}}={}){
  this.seed=(seed||37283941)>>>0;this.emit=emit;this.demo=demo;this.stage=stage;
  this.duration=durations[stage];this.time=this.duration;this.elapsed=0;this.tick=0;this.stop=0;this.over=false;this.win=false;
  this.pairs=[];this.personal=0;this.started=false;this.ballId=0;this.balls=[];this.animation=0;
  this.cats=m.spawns.map((p,i)=>cat(i,i===0?skin:i===skin?0:i,p));
  this.pickups=m.pickups.map(o=>({...o,cd:0,serial:0}));
  this.input={x:0,z:0,yaw:0,boost:false};this.queued=[];this.yaw=0;this.pitch=.383;this.zoom=2.34;
  this.player=this.cats[0];
  this.cats.forEach((c,i)=>{
   c.ready=i===1?1.33:i?.65:0;c.think=i*.04;
   if(stage===2){c.hand=i?items[(i+1)%4]:'ball';c.weaponCd=i?1.2:0}
   if(i===4)c.hand='tuna';
   if(i===5)c.hand='box';
  });
  if(stage===1)for(const p of this.pickups)if(p.type==='fish'&&p.id%7===2){p.type='gold';p.value=5}
 }
 rand(){return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296}
 get leaders(){return [...this.cats].sort((a,b)=>b.score-a.score||b.stolen-a.stolen||b.hits-a.hits||a.id-b.id)}
 get leader(){return this.cats.reduce((a,b)=>b.score>a.score?b:a)}
 get rank(){return this.leaders.indexOf(this.player)+1}
 nearest(c,a,maxDistance=3.1){
  let goal=null,least=Infinity;
  for(const q of this.cats){
   if(c===q||q.grip||abs(c.y-q.y)>1.55)continue;
   const r=dist(c,q);if(r>maxDistance)continue;
   const f=cos(angle(q.x-c.x,q.z-c.z)-a);
   if(f<-.1&&r>1.6)continue;
   const cost=r*(1.16-f*.48)+(q.iframe?.82:0);
   if(cost<least&&m.sees(c,q,.47)){goal=q;least=cost}
  }
  return goal
 }
 aimAt(c,who,a,maxDistance){
  const q=this.cats[who];
  const t=q&&q!==c&&dist(c,q)<=maxDistance&&m.sees(c,q)?q:this.nearest(c,a,maxDistance);
  return t?angle(t.x-c.x,t.z-c.z):a
 }
 jump(c){
  if(c.stagger||(!c.ground&&!c.coyote)||c.slam||c.leap)return false;
  c.vy=6.58;c.loft=c.y;c.ground=false;c.air=.001;c.coyote=0;c.jumps++;c.leap=.2;
  this.emit('jump',{c});return true
 }
 attack(c,a,who=-1){
  if(c.stagger||c.ready||c.slam||c.wind)return false;
  const aerial=!c.ground&&c.air>.09&&c.y-m.surface(c.x,c.z)>.16;
  const spin=c.charge>=3||aerial;
  c.turn*=-1;c.spin=spin;c.mask=0;c.aim=this.aimAt(c,who,a,c.bot?2.52:3.38);
  c.face=c.aim;c.heading=c.face;c.lock=spin?.32:.203;
  c.attack=spin?.38:.225;c.ready=(spin?.718:.418)*(c.mint?.68:1)*(c.bot?1.42:1);
  if(c.bot)c.ready+=.26+this.rand()*.41;
  if(c.charge>=3)c.charge=0;
  c.slam=aerial?1:0;
  const push=(c.bot?5.1:7.55)*(c.mint?1.26:1)*(spin?.62:1);
  c.vx=sin(c.aim)*push;c.vz=cos(c.aim)*push;
  if(aerial){c.vy=-8.9;c.vx*=1.3;c.vz*=1.3}
  this.emit('swing',{c,heavy:spin,air:aerial});return true
 }
 use(c,a,who=-1){
  if(!c.hand||c.weaponCd||c.stagger||c.slam||c.wind)return false;
  const kind=c.hand;c.hand=null;c.casts++;c.used|=1<<items.indexOf(kind);c.weaponCd=.49;
  if(this.stage===2)c.refill=2.8;
  const k=this.aimAt(c,who,a,kind==='ball'?12.5:4.35);
  if(kind==='ball'){
   c.face=k;c.heading=k;c.lock=.19;
   const t=this.cats[who]||this.nearest(c,k,13);
   const dy=t?clamp((t.y-c.y)/max(.6,dist(t,c)),-.32,.32):0;
   this.balls.push({id:++this.ballId,owner:c.id,x:c.x+.34*sin(k),z:c.z+.34*cos(k),y:c.y+.41,vx:sin(k)*13.8,vz:cos(k)*13.8,vy:dy*13.8,life:2.8,bounces:4,age:0,trail:[]})
  }else if(kind==='box'){
   c.shield=5.5;c.stagger=0;
  }else if(kind==='mint'){
   c.mint=6.5;c.ready=0;c.charge=3;
  }else{
   c.turn*=-1;c.face=k;c.heading=k;c.spin=true;c.lock=.32;c.attack=.38;c.ready=.59;c.mask=0;c.aim=k;
   this.radial(c,3.49,'tuna',true)
  }
  this.emit('item',{c,kind,heavy:kind==='tuna'});return true
 }
 points(c,n){
  c.score+=n;c.earned+=n;
  if(c===this.player&&!this.demo)this.personal+=n
 }
 hit(c,o,dx,dz,kind,heavy){
  if(o.iframe)return false;
  const len=hypot(dx,dz)||1;dx/=len;dz/=len;
  if(o.shield>0){
   o.shield=0;o.iframe=.4;o.deflects++;o.surge=.29;
   if(kind!=='ball'){c.kx=-dx*6.2;c.kz=-dz*6.2;c.stagger=.245;c.attack=0;c.wind=0;c.slam=0}
   this.emit('guard',{c,o,kind});return false
  }
  const boosted=c.mint>0,force=(heavy?14.8:8.66)*(boosted?1.18:1)*(c.bot?.94:1);
  o.vx=0;o.vz=0;o.kx=dx*force;o.kz=dz*force;o.vy=heavy?4.35:2.86;
  o.air=.001;o.ground=false;o.coyote=0;o.attacker=c.id;o.turn=sin(o.face)*dz-cos(o.face)*dx>0?1:-1;
  o.attack=0;o.spin=false;o.slam=0;o.wind=0;o.lock=0;o.stagger=heavy?.511:.316;o.flare=.126;o.iframe=heavy?.63:.443;
  o.combo=0;o.chain=0;o.ready=max(o.ready,.21);o.falls++;
  if(o.bot){o.duels++;o.think=0;o.route=0;
   if(o.duels>=2||this.rand()<.31){o.duels=0;o.retreat=1.7+this.rand()*2.1;o.focus=-1}
  }
  if(c.bot&&c.hits%3===2){c.retreat=1.46+this.rand()*1.37;c.think=0;c.focus=-1}
  o.charge=max(0,o.charge-1);c.hits++;c.surge=.18;
  c.chain=c.combo>0?c.chain+1:1;c.combo=2.4;c.biggest=max(c.biggest,c.chain);
  if(kind==='slam')c.airHits++;
  if(!heavy&&c.charge<3){c.charge++;if(c.charge===3)this.emit('full',{c})}
  const stolen=min(o.score,(heavy?3:1)+(boosted?1:0));
  o.score-=stolen;c.stolen+=stolen;
  if(o===this.player&&!this.demo)this.personal=max(0,this.personal-stolen);
  const n=stolen+1+(c.chain>=3?1:0);
  this.points(c,n);
  if(!c.bot||!o.bot)this.stop=max(this.stop,heavy?.084:.055);
  this.emit('hit',{c,o,dx,dz,n,stolen,heavy,kind});return true
 }
 radial(c,r,kind,full=false){
  for(const o of this.cats){
   if(o===c||o.grip||c.grip||c.mask&(1<<o.id)||o.iframe||abs(o.y-c.y)>(full?1.65:1.1))continue;
   const dx=o.x-c.x,dz=o.z-c.z,d=hypot(dx,dz);
   if(d>r||!full&&d>.39&&(sin(c.aim)*dx+cos(c.aim)*dz)<d*.21||!m.sees(c,o,.43))continue;
   c.mask|=1<<o.id;
   if(!full&&kind==='paw'&&this.link(c,o))return;
   if(this.hit(c,o,dx,dz,kind,full)&&!full){c.vx*=.28;c.vz*=.28}
  }
 }
 projectiles(dt){
  for(let i=this.balls.length-1;i>=0;i--){
   const b=this.balls[i],c=this.cats[b.owner];b.life-=dt;b.age+=dt;
   if(this.tick%3===0){b.trail.unshift([b.x,b.y,b.z]);if(b.trail.length>8)b.trail.pop()}
   const x=b.x+b.vx*dt,z=b.z+b.vz*dt;
   let reb=false;
   if(abs(x)>m.W-.24||m.surface(x,b.z,.155)>b.y-.06){b.vx*=-1;reb=true}else b.x=x;
   if(abs(z)>m.D-.24||m.surface(b.x,z,.155)>b.y-.06){b.vz*=-1;reb=true}else b.z=z;
   const floor=m.height(b.x,b.z);
   b.y=max(floor+.245,b.y+b.vy*dt);b.vy-=dt*3;
   if(b.y<=floor+.25)b.vy=2.21;
   if(reb){b.bounces--;b.vy=1.67;this.emit('bounce',{c,b})}
   for(const o of this.cats){
    if(o===c||o.grip||o.iframe||abs(o.y+.37-b.y)>.73||dist(b,o)>.626||!m.sees(b,o,.22))continue;
    const block=o.shield;
    this.hit(c,o,b.vx,b.vz,'ball',true);
    if(block){b.owner=o.id;b.vx*=-1;b.vz*=-1;b.bounces--}else b.life=-1;
    break
   }
   if(b.life<=0||b.bounces<0)this.balls.splice(i,1)
  }
 }
 acquire(c){
  for(const site of m.nearPickups(c.x,c.z)){
   const p=this.pickups[site.id];
   if(!p||p.cd||abs(p.x-c.x)>.68||abs(p.z-c.z)>.68||abs(p.y-c.y)>.81)continue;
   if(p.value){
    if(dist(c,p)>.542)continue;
    const n=p.value;this.points(c,n);c.collect+=n;
    this.emit('gain',{c,p,n});p.cd=p.type==='gold'?(this.stage===1?6.1:14.3):9.7
   }else if(!c.hand&&dist(c,p)<.658){
    c.hand=p.type;c.refill=0;p.cd=this.stage===2?4.55:7.85;
    this.emit('take',{c,p,kind:p.type})
   }
  }
 }
 think(c,dt){
  if(c.stagger||c.slam||c.attack||c.wind||c.lock)return [0,0,false];
  if(c.id===1&&this.elapsed<1.24){c.face=angle(this.player.x-c.x,this.player.z-c.z);return [0,0,false]}
  if(c.think<=0){
   c.think=.24+this.rand()*.17;
   let best=Infinity,focus=-1;
   for(const q of this.cats){
    if(q===c||q.grip)continue;
    let cost=dist(c,q)*(.93+this.rand()*.15)+(q.shield?2.13:0)+(q.iframe?1.15:0)-min(2.2,q.score*.085);
    if(c.style===1)cost*=.82;
    if(!q.bot&&c.id===1)cost*=.69;
    if(!q.bot&&this.cats.filter(o=>o!==c&&o.bot&&o.focus===q.id&&dist(o,q)<4).length>=2)cost+=4.1;
    if(q.id===c.focus)cost-=.63;
    if(cost<best){best=cost;focus=q.id}
   }
   if(c.style===1&&this.elapsed%9<3.2)best*=.43;
   if(c.id===1&&this.elapsed<5)best*=.51;
   if(c.retreat>0)best=Infinity;
   for(const p of this.pickups){
    if(p.cd||(!p.value&&c.hand))continue;
    const r=dist(c,p);if(r>(c.retreat?19:13))continue;
    let cost=r*(p.type==='gold'?(this.stage===1?.31:.51):p.value?(c.style===2?.85:1.34):.84)+(c.style===1?2.17:.74);
    if(c.retreat&&c.attacker>=0&&dist(p,this.cats[c.attacker])<3.1)cost+=6.4;
    if(p.id+10===c.focus)cost-=.52;
    if(cost<best){best=cost;focus=p.id+10}
   }
   if(focus!==c.focus)c.via=null;
   c.focus=focus
  }
  const foe=c.focus>=0&&c.focus<this.cats.length;
  const q=(foe?this.cats[c.focus]:this.pickups[c.focus-10])||this.player;
  const d=dist(c,q),see=m.sees(c,q),a=angle(q.x-c.x,q.z-c.z);
  if(c.hand&&!c.weaponCd&&foe&&see&&this.elapsed>1.7&&
    ((c.hand==='box'&&d<3.14)||(c.hand==='ball'&&d<8.35&&d>1.7)||
    (c.hand==='mint'&&d<5.31)||(c.hand==='tuna'&&d<2.83))){
   if(this.use(c,a,q.id)){c.ready=max(.41,c.ready);return [0,0,false]}
  }
  if(foe&&see&&d<1.95&&abs(q.y-c.y)<.95&&!c.ready&&!q.iframe){
   c.wind=.275+this.rand()*.172;c.aid=q.id;c.face=a;
   this.emit('warn',{c,o:q});return [0,0,false]
  }
  if(foe&&d<1.14&&c.ready>.26&&see)return [cos(a)*.6-sin(a)*.4,-sin(a)*.6-cos(a)*.4,false];
  if(!c.route||!c.via||dist(c,c.via)<.4){
   c.route=.47;
   const need=d>1.03&&(!see||q.y-c.y>.85||m.obstruction(c.x,c.y+.39,c.z,q.x-c.x,q.y-c.y,q.z-c.z,.245)<.99);
   c.via=need?path(c,q):{x:q.x,z:q.z,y:q.y,direct:true}
  }
  const dst=c.via&&!c.via.direct?c.via:q;
  const x=dst.x-c.x,z=dst.z-c.z,len=max(.1,hypot(x,z)),ux=x/len,uz=z/len;
  const rise=m.surface(c.x+ux*.62,c.z+uz*.62,.22)-c.y;
  if((rise>.25&&rise<1.37||d<1.58&&q.y-c.y>.45||c.wall>.01&&rise<1.55)&&c.ground)this.jump(c);
  return [ux,uz,!!c.retreat||d>5.9&&c.style===1]
 }
 move(c,dx,dz){
  const oldX=c.x,oldZ=c.z;
  let x=clamp(oldX+dx,-m.W+m.pad,m.W-m.pad),z=clamp(oldZ+dz,-m.D+m.pad,m.D-m.pad);
  const free=(u,v)=>m.surface(u,v,walkRadius)<=c.y+.118;
  if(free(x,oldZ))c.x=x;
  else {c.vx=0;if(c.kx)c.kx*=-.27;c.wall=.12}
  if(free(c.x,z))c.z=z;
  else {c.vz=0;if(c.kz)c.kz*=-.27;c.wall=.12}
  fitHead(c);
  if(abs(x)>=m.W-m.pad||abs(z)>=m.D-m.pad){c.wall=.12;if(abs(x)>=m.W-m.pad)c.kx*=-.33;else c.kz*=-.33}
 }
 updateCat(c,dt){
  if(c.grip)return;
  for(const k of cooldown)if(c[k])c[k]=max(0,c[k]-dt);
  if(!c.combo)c.chain=0;
  if(this.stage===2&&!c.hand&&!c.refill){c.hand=items[Math.floor(this.rand()*4)];this.emit('take',{c,kind:c.hand})}
  if(c.wind){
   const o=this.cats[c.aid];c.wind=max(0,c.wind-dt);
   if(c.wind>.14)c.face=angle(o.x-c.x,o.z-c.z);
   if(!c.wind)this.attack(c,c.face,c.aid)
  }
  const drive=this.controls?.[c.id]?.move||this.input;
  const [x,z,boost]=c.bot?this.think(c,dt):[drive.x,drive.z,drive.boost];
  const dir=hypot(x,z),pace=(c.bot?(c.style===2?3.27:3.05):4.36)*(boost?1.4:1)*(c.mint?1.4:1);
  if(!c.lock&&!c.stagger&&!c.wind){
   const t=1-Math.exp(-(c.ground?20:8)*dt);
   c.vx+=(x*pace-c.vx)*t;c.vz+=(z*pace-c.vz)*t;
   if(dir>.04)c.face=angle(x,z);
  }else if(c.stagger||c.wind){c.vx*=.73;c.vz*=.73}
  else if(c.attack&&!c.slam){c.vx*=Math.exp(-3.45*dt);c.vz*=Math.exp(-3.45*dt)}
  c.heading+=turn(c.heading,c.face)*min(1,dt*(c.wind?13:18));
  if(abs(c.heading)>Math.PI*4)c.heading=turn(0,c.heading);
  c.look=c.stagger?0:!c.bot&&!dir&&!c.attack?clamp(turn(c.face,Math.PI-drive.yaw),-.58,.58):0;
  const stride=hypot(c.vx,c.vz),travel=stride*dt;
  c.move+=((c.ground&&!c.stagger?min(1,stride*.27):0)-c.move)*min(1,dt*18);
  c.walk+=travel*10.64;
  if(c.move>.27&&c.ground&&!c.attack){c.step+=travel;if(c.step>.51){c.step-=.51;this.emit('step',{c})}}
  this.move(c,(c.vx+c.kx)*dt,(c.vz+c.kz)*dt);
  c.kx*=Math.exp(-dt*4.66);c.kz*=Math.exp(-dt*4.66);
  if(abs(c.kx)<.001)c.kx=0;if(abs(c.kz)<.001)c.kz=0;
  const floor=m.surface(c.x,c.z,walkRadius);
  const wasAir=c.air;
  c.vy-=dt*18.2;c.y+=c.vy*dt;
  if(c.y<=floor||(c.ground&&c.y-floor<.125&&c.vy<=0)){
   c.y=floor;c.ground=true;c.coyote=.096;c.vy=0;c.air=0;
   if(c.slam){c.slam=0;c.attack=.366;c.lock=.235;this.radial(c,2.64,'slam',true);this.emit('slam',{c,heavy:true})}
   if(wasAir>.134){c.bounce=.153;this.emit('touch',{c})}
  }else{
   c.ground=false;c.air+=dt;c.coyote=max(0,c.coyote-dt)
  }
  if(c.attack){
   c.attack=max(0,c.attack-dt);
   if(!c.slam&&(c.spin?c.attack<.316&&c.attack>.081:c.attack<.178&&c.attack>.019)){
    this.radial(c,c.spin?2.12:1.219,c.spin?'spin':'paw',c.spin)
   }
   if(c.grip)return;
   if(!c.attack)c.spin=false
  }
  if(!c.stagger)this.acquire(c);
  const zone=m.zone(c.x,c.z);
  if(zone!==c.zone){c.zone=zone;c.zones|=1<<zone;this.emit('zone',{c,zone})}
 }
 step(dt=STEP){
  if(this.over||!this.started)return;
  if(this.stop>0){this.stop=max(0,this.stop-dt);return}
  this.elapsed+=dt;this.time=max(0,this.duration-this.elapsed);this.tick++;
  if(this.pairs.length)this.struggle(dt);
  // Controllers belong to cats, even when a newcomer takes a different cat
  // from the previous occupant of the same network seat.
  const count=this.controls?this.cats.length:1;
  for(let j=0;j<count;j++){
   const p=this.controls?this.cats[(j+this.tick)%count]:this.player;
   if(p.bot)continue;
   const ctrl=this.controls?.[p.id],queue=ctrl?ctrl.queue:this.queued,input=ctrl?ctrl.move:this.input;
   for(let i=0;i<queue.length;i++){
   const q=queue[i],a=q.a??(input.x||input.z?angle(input.x,input.z):Math.PI-input.yaw);
   const took=q.action==='jump'?this.jump(p):q.action==='item'?this.use(p,a,q.id):this.attack(p,a,q.id);
   q.ttl-=dt;
   if(took||q.ttl<=0||q.action==='item'&&!p.hand){queue.splice(i,1);i--}
   }
  }
  for(const q of this.pickups)if(q.cd>0){
   q.cd=max(0,q.cd-dt);
   if(!q.cd){q.serial++;if(!q.value)q.type=items[(items.indexOf(q.type)+1+Math.floor(this.rand()*3))%4]}
  }
  if(this.duel){this.updateCat(this.cats[this.tick%2],dt);this.updateCat(this.cats[1-this.tick%2],dt)}
  else for(const c of this.cats)this.updateCat(c,dt);
  for(let i=0;i<this.cats.length;i++)for(let j=i+1;j<this.cats.length;j++){
   const c=this.cats[i],o=this.cats[j];
   if(c.grip||o.grip){
    if(!c.grip||!o.grip){
     const a=c.grip?c:o,b=c.grip?o:c,r=dist(a,b);
     if(r<.78&&r>.001){const k=(.78-r)/r;this.move(b,(b.x-a.x)*k,(b.z-a.z)*k)}
    }
    continue
   }
   if(abs(o.y-c.y)>.58)continue;
   const dx=o.x-c.x,dz=o.z-c.z,d=dx*dx+dz*dz;
   if(d>.285)continue;
   const len=Math.sqrt(d)||.001,k=(.536-len)*.474/len;
   this.move(c,-dx*k,-dz*k);this.move(o,dx*k,dz*k)
  }
  this.projectiles(dt);
  if(!this.time){this.over=true;this.win=this.rank===1;this.emit('end',{})}
 }

}
Paw.Match=Match;Paw.STEP=STEP;
})();

/* Paired feline choreography. Feet, shoulders, body weight and sound beats share
   one clock. The defender may turn the exchange or jump out of it. */
(function(){
'use strict';
const {map:m,clamp,TAU,mix,dist,angle,turn,Match}=Paw;
const {sin,cos,PI,abs,max,min}=Math;
const fade=(t,l,h)=>{const a=clamp((t-l)/(h-l),0,1);return a*a*(3-2*a)};
const pulse=(t,s,w)=>Math.exp(-((t-s)*(t-s))/(w*w));
// Uneven bursts, separated by a brace. A long hold with a few quick kicks reads
// differently from simultaneous, repeating limb oscillations.
const rhythms=[
 [.102,.244,.433,.571,.708,.842,1.116,1.24,1.407,1.592],
 [.121,.266,.481,.603,.757,1.023,1.178,1.295,1.432,1.623],
 [.112,.213,.351,.548,.66,.823,.978,1.22,1.411,1.61]
];
const length=1.825;
function pose(g,h){
 const a=g.cats[h.a],b=g.cats[h.b],t=h.t;
 const u=fade(t,0,.193),ready=fade(t,.156,.495),pin=fade(t,.465,.824),late=fade(t,1.079,1.369),rise=fade(t,1.483,length);
 const press=u-rise,side=ready-rise;
 const beats=rhythms[h.style];
 let kick=0,back=0,jitter=0,recoil=0,alternate=0,follow=0;
 for(let i=0;i<beats.length;i++){
  const v=beats[i],d=t-v;
  if(d<-.115||d>.179)continue;
  kick+=pulse(d,0,.046);back+=pulse(d,-.064,.041);
  alternate+=pulse(d,.008,.064)*(i%2?1:-1);
  if(d>0){
   jitter+=sin(d*(87+i%3*6.1))*Math.exp(-d*23);
   if(d>.019)follow+=sin((d-.019)*(86+i%3*5.7))*Math.exp(-(d-.019)*22);
   recoil+=sin(d*31.4)*Math.exp(-d*14)
  }
 }
 const rollOut=h.style===2?.63*fade(t,.598,.948)*(1-fade(t,1.006,1.279)):0;
 const rev=rollOut+(1-rollOut)*(h.decision===h.b?fade(t,1.224,1.589):0);
 const strength=clamp(kick+h.burst*.73,0,1.31);
 const lean=sin(8.1*t+.14)*.063+recoil*.065;
 const steer=h.style===1?-.46:h.style===2?.6:.23;
 const pivot=steer*(pin+.73*late)-.147*ready+.09*sin(t*6.8)*side;
 const frame=h.dir+pivot*h.sign;
 const X=cos(frame)*h.sign,Z=-sin(frame)*h.sign,F=sin(frame),G=cos(frame);
 const slide=pin*.127+late*.095+.038*side*sin(7.4*t);
 const shift=(ready*.06-pin*.112+late*.097+side*.027*recoil);
 const travel=clamp(shift,-.122,.13)+rollOut*.161;
 const cx=h.x+F*slide+X*travel,cz=h.z+G*slide+Z*travel;
 h.cx=cx;h.cz=cz;
 const recoilZ=(.066*recoil+.022*strength)*side;
 const twist=.15*pin+.32*late;
 const A={
  x:press*(.108+.033*sin(t*11.6))+side*(-.135+twist*.104)+rev*side*.073,
  z:mix(-h.distance*.5,-.348,u)+side*(.159-.044*pin)+rise*(-.1)-recoilZ,
  yaw:press*(-.138+lean)+side*(.186+twist*.13)+.82*rev*side-.207*rollOut,
  roll:press*(.098+lean)+side*(-.274+.14*sin(t*9.8)+.084*alternate)+.055*follow*side-1.39*rev*side-.412*rollOut,
  pitch:-.296*(u-ready)+side*(.207+.105*sin(t*10.37)-.117*strength-.09*recoil)-.13*rev*side,
  height:.342+.041*(u-ready)-.076*side-.026*pin*(1-rise)+(.017*recoil-.034*back)*side-.024*rev*side
 };
 const rolling=h.style===1?.24:h.style===2?-.19:0;
 const B={
  x:press*(-.119)+side*(.092-.043*pin)+side*(.023*jitter),
  z:mix(h.distance*.5,.329,u)-side*(.156-.022*pin)+rise*.095+.023*recoil*side,
  yaw:PI+.13*press-side*(1.73-.062*pin+.092*sin(t*10.31))+.951*rev*side-.35*rollOut,
  roll:-.076*press+side*(1.726+rolling+.478*pin+.29*sin(t*10.76)+.138*strength-.121*back-.62*late-1.51*rev),
  pitch:-.511*(u-ready)+side*(-.188+.103*sin(t*10.13)+.045*jitter),
  height:.339+.055*(u-ready)-.149*side+.045*(pin-late)+.042*strength*side+.046*rev*side
 };
 // Roll the pelvis around the shoulder the forelegs have actually caught.
 // The hips tuck in, then the hind pads can reach the exposed ribs.
 const pivotB=B.yaw;
 const tuck=side*(1-rev)*(.344+.122*pin+.067*strength+.1*late-.039*back);
 B.yaw-=tuck;
 B.x+=(sin(pivotB)-sin(B.yaw))*.142;
 B.z+=(cos(pivotB)-cos(B.yaw))*.142;
 B.x+=side*(1-rev)*(.004+.021*strength);
 B.z-=side*(1-rev)*(.012+.015*late)*strength;
 for(const [c,v,role] of [[a,A,1],[b,B,-1]]){
  c.x=cx+X*v.x+F*v.z;c.z=cz+Z*v.x+G*v.z;
  c.face=frame+h.sign*v.yaw;c.heading=c.face;c.y=h.floor;
  c.pose={role,sign:h.sign,press,side,ready,rev,late,back,kick:strength,jitter:role<0?jitter:follow,recoil,rise,alternate,roll:v.roll*h.sign,
   pitch:v.pitch,height:v.height,phase:t,brace:pin-late,style:h.style};
 }
}
function floorSpace(x,z,floor){
 if(abs(x)>m.W-1.11||abs(z)>m.D-1.11)return false;
 for(let i=0;i<12;i++){
  const a=i*TAU/12;
  if(abs(m.surface(x+.81*sin(a),z+.81*cos(a),.095)-floor)>.095)return false
 }
 return true
}
function link(c,o){
 if(c.grip||o.grip||c.bindCd||o.bindCd||c.shield||o.shield||o.stagger||!c.ground||!o.ground||abs(c.y-o.y)>.052)return false;
 if(c.bot&&o.bot&&this.rand()>.19||c.bot&&!o.bot&&this.rand()>.51)return false;
 const x=(c.x+o.x)*.5,z=(c.z+o.z)*.5,floor=m.height(x,z);
 if(abs(c.y-floor)>.05||!floorSpace(x,z,floor))return false;
 const d=dist(c,o);if(d<.39||d>1.237)return false;
 const local=c===this.player||o===this.player;
 const style=(c.grips+o.grips*2+c.id+(this.tick<90?0:Math.floor(this.rand()*3)))%3;
 const h={a:c.id,b:o.id,x,z,cx:x,cz:z,dir:angle(o.x-c.x,o.z-c.z),floor,distance:d,sign:c.turn>0?-1:1,
  pressure:[0,0],pending:0,log:[-.14,-.14],style,t:0,at:0,burst:0,last:-.14,taps:0,decision:-1,need:c===this.player?(c.grips===0?0:1+(style===1?1:0)):2+(style===2?1:0),local};
 for(const cat of [c,o]){
  cat.grip=true;cat.grips++;cat.move=cat.walk=cat.vx=cat.vz=cat.vy=cat.kx=cat.kz=cat.iframe=cat.wind=cat.attack=cat.lock=cat.slam=cat.stagger=0;
  cat.spin=false;cat.focus=-1;cat.via=null
 }
 this.pairs.push(h);pose(this,h);this.emit('bind',{c,o,h});return true
}
function release(h,escape=false){
 const a=this.cats[h.a],b=this.cats[h.b];
 const idx=this.pairs.indexOf(h);
 if(idx<0)return;
 this.pairs.splice(idx,1);
 for(const c of [a,b]){
  c.pose=null;c.grip=false;c.ground=true;c.ready=.28;c.bindCd=c.bot?4.61:3.2;c.iframe=.36;c.think=0;
  c.y=m.surface(c.x,c.z,.21);c.move=0;c.bounce=.139;c.attack=0;c.wind=0;c.stagger=0
 }
 const win=h.decision===b.id?b:a,lose=win===a?b:a;
 const d=dist(win,lose)||.001,dx=(lose.x-win.x)/d,dz=(lose.z-win.z)/d;
 if(!escape){
  win.pins++;lose.iframe=0;win.charge=min(3,win.charge+1);
  this.hit(win,lose,dx,dz,'wrestle',true);win.ready=.209;win.iframe=.52;
  win.kx=-dx*1.89;win.kz=-dz*1.89;lose.retreat=1.66;
  if(win.charge>=3)this.emit('full',{c:win})
 }else{
  for(const c of [win,lose]){
   const k=c===win?-1:1;
   c.kx=dx*k*4.48;c.kz=dz*k*4.48;
   if(!c.bot){c.vy=4.95;c.ground=false;c.air=.001;c.coyote=0}
  }
  this.emit('escape',{c:a,o:b,h})
 }
}
function struggle(dt){
 for(let j=this.pairs.length-1;j>=0;j--){
  const h=this.pairs[j],a=this.cats[h.a],b=this.cats[h.b];h.t+=dt;
  const beats=rhythms[h.style];h.burst=max(0,h.burst-dt*7.2);
  if(this.controls){
   // Pressure is indexed by the two sides of this grapple, not by seat.
   for(let i=0;i<2;i++){
    const c=i?b:a,ctrl=this.controls[c.id];
    if(!ctrl){
     if(!a.bot||!b.bot)h.pressure[i]=max(h.pressure[i],min(2,Math.floor(h.t/.49)));
     continue
    }
    for(const q of ctrl.queue){
     if(q.action==='attack'&&h.t<1.229)h.pending|=1<<i;
     if(q.action==='jump'&&h.t<1.29)h.escape=true;
     if(q.action==='item'&&c.hand==='box'&&h.t<1.17){
      h.pressure[i]+=4;c.hand=null;c.casts++;c.used|=2;h.burst=1;
      this.emit('item',{c,kind:'box'})
     }
    }
    // Buffer a single fresh press per seat. A slow render frame may put
    // two evenly spaced inputs on adjacent bursts of fixed simulation steps.
    if((h.pending&(1<<i))&&h.t-h.log[i]>=.135&&h.t<1.229){
     h.pending&=~(1<<i);h.log[i]=h.t;h.pressure[i]++;h.burst=1;this.emit('strain',{c,h})
    }
    ctrl.queue.length=0
   }
  }else if(h.local){
   for(const q of this.queued){
    if(q.action==='attack'&&h.t<1.229)h.pending=1;
    if(q.action==='jump'&&h.t<1.29)h.escape=true;
    if(q.action==='item'&&this.player.hand==='box'&&h.t<1.17){
     this.player.hand=null;h.taps=4;h.burst=1;this.player.casts++;this.player.used|=2;
     this.emit('item',{c:this.player,kind:'box'})
    }
   }
   if(h.pending&&h.t-h.last>=.119&&h.t<1.229){
    h.pending=0;h.last=h.t;h.taps++;h.burst=1;this.emit('strain',{c:this.player,h})
   }
   this.queued.length=0
  }
  if(h.escape&&h.t>.28){this.release(h,true);continue}
  if(h.t>=1.229&&h.decision<0){
   if(this.controls&&(!a.bot||!b.bot))h.decision=h.pressure[0]>=h.pressure[1]?h.a:h.b;
   else if(!this.controls&&h.local)h.decision=h.taps>=h.need?this.player.id:a===this.player?h.b:h.a;
   else h.decision=this.rand()<.59?h.a:h.b
  }
  pose(this,h);
  if(h.at<beats.length&&h.t>=beats[h.at]){
   const thump=h.at===2||h.at===6||h.at===9;
   this.emit('scrap',{c:a,o:b,h,thump,beat:h.at});h.at++
  }
  if(h.t>=length)this.release(h)
 }
}
Object.assign(Match.prototype,{link,release,struggle});
Object.defineProperty(Match.prototype,'pair',{get(){return this.pairs.find(h=>h.local)}});
Object.assign(Paw,{wrestlePose:pose,wrestleLength:length,wrestleBeats:rhythms});
})();

/* Shared deterministic room simulation. Only aim, direction, buttons and appearance are
   accepted from a player. No client position, score or outcome is trusted.
   tools/build-room.cjs bundles this code and its exact game rules for the host. */
(function(){
'use strict';
const {Match,STEP,items,clamp}=Paw;
const FIELDS='skin x y z face heading turn walk move vx vy vz score hits stolen casts jumps charge chain biggest combo air ground leap slam spin attack surge wind stagger ready iframe flare shield mint hand weaponCd refill bounce zone look grip grips pins bindCd traits kx kz coyote aim aid lock loft mask airHits zones used'.split(' ');
const flag=x=>typeof x==='number'?Math.round(x*1000)/1000:x;
const packetRow=c=>FIELDS.map(k=>flag(c[k]));
const rowToCat=(row,c)=>{for(let j=0;j<FIELDS.length;j++)c[FIELDS[j]]=row[j]};
const freshControl=i=>({move:{x:0,z:0,yaw:i?Math.PI:0,boost:false},queue:[],seq:-1,stamp:0,coat:i,mask:0,traits:0});
function duel(emit,seat=0){
 const g=new Match({stage:2,seed:1746117,emit});
 g.cats.length=2;g.duel=true;g.player=g.cats[seat];g.started=true;
 g.controls=[freshControl(0),freshControl(1)];
 for(const c of g.cats){
  c.bot=false;c.traits=0;c.score=3;c.ready=0;c.hand='ball';c.weaponCd=0;c.grips=0;c.move=0
 }
 g.cats[0].face=g.cats[0].heading=Math.PI+.43;
 g.yaw=seat?Math.PI-.43:-.43;g.pitch=.38;
 return g
}
function rumble(emit,seed){
 const g=new Match({stage:0,seed,emit});g.started=true;g.shared=true;
 return g
}
function available(w){
 // A paused seat still owns its cat while reconnecting.
 const cats=w.save.cats,other=cats[w.owners.find(id=>id!==null)];
 let best=null;
 for(const c of cats){
  if(!c.bot||w.owners.includes(c.id)||!c.ground||c.grip||c.stagger||c.wind||c.slam||c.attack||c.lock)continue;
  if(!other)return c;
  if(!best||Paw.dist(c,other)<Paw.dist(best,other))best=c
 }
 return best
}
function validate(m){
 if(!m||typeof m!=='object'||!Array.isArray(m.v)||(m.v.length<7||m.v.length>10)||!m.v.every(Number.isSafeInteger))return null;
 const [seq,x,z,yaw,boost,mask,coat,traits=0,target=-1,aim=4000]=m.v;
 if(seq<0||seq>3000000||Math.abs(x)>100||Math.abs(z)>100||Math.abs(yaw)>3142||boost<0||boost>1||mask<0||mask>7||coat<0||coat>5||traits<0||traits>134)return null;
 if(target< -1||target>5||(aim!==4000&&Math.abs(aim)>3142))return null;
 return {v:[seq,x,z,yaw,boost,mask,coat,traits,target,aim]}
}
function persist(g){
 return {seed:g.seed,cats:g.cats,balls:g.balls,pairs:g.pairs,ballId:g.ballId,
  elapsed:g.elapsed,tick:g.tick,stop:g.stop,over:g.over,time:g.time,
  p:g.pickups.map(q=>[q.type,q.cd,q.serial])}
}
function rebuild(w,emit){
 const saved=w.save,g=w.drop?rumble(emit,saved.seed):duel(emit);
 if(saved){
  for(const k of ['seed','cats','balls','pairs','ballId','elapsed','tick','stop','over','time'])g[k]=saved[k];
  for(let i=0;i<g.pickups.length;i++){
   const v=saved.p[i],q=g.pickups[i];q.type=v[0];q.cd=v[1];q.serial=v[2]
  }
 }
 g.player=g.cats[0];g.controls=[];
 for(let i=0;i<2;i++){
  const cat=g.cats[w.owners[i]];
  if(cat&&!cat.bot)g.controls[cat.id]=w.control[i]
 }
 return g
}
function record(w,k,d){
 if(k==='step'||k==='end'||k==='zone')return;
 if(w.drop&&k==='hit'){
  const victim=w.owners.indexOf(d.o.id);
  if(victim>=0)w.personal[victim]=Math.max(0,w.personal[victim]-d.stolen)
 }
 if(w.drop&&(k==='hit'||k==='gain')){
  const seat=w.owners.indexOf(d.c.id);
  if(seat>=0&&!d.c.bot)w.personal[seat]+=d.n
 }
 const row=[++w.serial,k,d.c?.id??-1,d.o?.id??-1,d.kind||'',+!!d.heavy,d.n||0,d.stolen||0,flag(d.dx||0),flag(d.dz||0),d.p?.id??-1,+!!d.thump,d.beat||0,+!!d.air];
 // A ball can disappear in the same step as a ricochet. Capture the contact
 // position rather than reconstructing the sound from the next snapshot.
 if(k==='bounce')row.push(flag(d.b.x),flag(d.b.y),flag(d.b.z));
 w.events.push(row);
 if(w.events.length>10)w.events.shift()
}
function advance(w,now){
 if(w.done||!Number.isFinite(now))return;
 w.now=Math.max(w.now,now);
 if(w.start==null||now<w.start||!w.drop&&(!w.joined[0]||!w.joined[1]))return;
 const g=rebuild(w,(k,d)=>record(w,k,d));
 const span=clamp(now-w.last,0,300);w.last=now;
 w.carry=Math.min(.3,w.carry+span*.001);
 for(let i=0;i<2;i++){
  const a=w.control[i],c=g.cats[w.owners[i]];if(!c||c.bot)continue;
  if(!w.drop&&!g.tick){c.skin=i&&a.coat===w.control[0].coat?(a.coat+1)%6:a.coat;c.traits=a.traits}
  if(now-a.stamp>378){a.move.x=0;a.move.z=0;a.mask=0}
  if(a.mask){
   for(const [bit,action] of [[1,'attack'],[2,'jump'],[4,'item']])if(a.mask&bit&&!a.queue.some(q=>q.action===action)){
    const tap=w.drop&&action==='attack';
    a.queue.push({action,id:w.drop?(tap?a.target:-1):1-i,a:tap?a.aim:null,ttl:.207})
   }
   a.mask=0
  }
 }
 // Bound catch-up work per sandbox invocation after a delayed update.
 const steps=w.drop?8:27;
 for(let i=0;i<steps&&w.carry>=STEP&&!g.over;i++){g.step();w.carry-=STEP}
 w.save=persist(g);w.done=g.over
}
function view(w,id){
 const u=w.save;
 const start=w.start==null?null:Math.max(0,Math.ceil(w.start-w.now));
 const delta=[];
 for(let i=0;i<u.p.length;i++){
  const a=u.p[i];if(a[1]>0||a[2]>0&&!Paw.map.pickups[i].value)delta.push([i,items.indexOf(a[0]),flag(a[1])])
 }
 return {room:1,you:id,tick:u.tick,left:flag(u.time),startsIn:start,done:w.done,c:u.cats.map(packetRow),
  p:delta,h:u.pairs.map(h=>({...h,t:flag(h.t),cx:flag(h.cx),cz:flag(h.cz)})),
  b:u.balls.map(b=>[b.id,b.owner,flag(b.x),flag(b.y),flag(b.z),flag(b.vx),flag(b.vz),flag(b.vy),flag(b.life),b.bounces,flag(b.age)]),
  events:w.events.map(row=>row.slice()),connected:w.drop||w.joined[0]&&w.joined[1],
  ...(w.drop?{drop:true,cat:w.owners[id]??-1,inherited:id!==0||!!w.replaced,personal:w.personal[id]||0,
   humans:w.owners.filter(i=>i!==null&&!u.cats[i].bot)}:{})}
}
const roomRef={
 seats:2,limit:()=>2,
 options(o){
  if(o!=null&&typeof o!=='object')return null;
  // Public matching always uses the six-cat roof. Private rooms stay invite-only.
  return {drop:o?.op==='match',invite:o?.op==='join'}
 },
 create(o,now){
  const drop=!!o?.drop,g=drop?rumble(()=>{},now):duel(()=>{});
  if(drop)g.cats[0].bot=true;
  return {drop,start:drop?now:null,now,last:now,carry:0,serial:0,save:persist(g),
   control:[freshControl(0),freshControl(1)],owners:[null,null],personal:[0,0],
   joined:[false,false],done:false,events:[],pausedAt:null}
 },
 accepts(w,o){
  if(w.done||!o?.invite&&!!o?.drop!==w.drop)return false;
  return !w.drop||w.save.time>15&&!!available(w)
 },
 canJoin:(w,seats)=>!w.done&&seats.length<2&&(!w.drop||w.save.time>15&&!!available(w)),
 join(w,seats){
  const id=seats.includes(0)?1:0;
  if(w.drop){
   const c=available(w);if(!c||w.save.time<=15||w.done)return -1;
   w.owners[id]=c.id;w.joined[id]=true;c.bot=false;w.personal[id]=0;
   w.control[id].move.yaw=Math.PI-c.face;
   return id
  }
  w.joined[id]=true;w.owners[id]=id;
  if(w.joined[0]&&w.joined[1]){
   if(w.start==null)w.start=w.now+2550;
   if(w.pausedAt!==null){w.start+=Math.max(0,w.now-w.pausedAt);w.pausedAt=null}
   w.last=Math.max(w.now,w.start)
  }
  return id
 },
 leave(w,id){
  if(!w.joined[id])return;
  if(w.drop&&id===0)w.replaced=true;
  this.pause(w,id);
  w.joined[id]=false;w.control[id]=freshControl(id);w.owners[id]=null;
  if(!w.drop&&w.pausedAt==null&&w.start!=null)w.pausedAt=w.now
 },
 pause(w,id){
  if(!w.joined[id])return;
  const a=w.control[id];a.move.x=0;a.move.z=0;a.mask=0;a.queue.length=0;
  if(w.drop){
   const c=w.save.cats[w.owners[id]];c.bot=true;c.think=0;c.via=null;c.focus=-1
  }
 },
 validate,
 apply(w,id,m){
  if(w.done||!w.joined[id]||!validate(m))return;
  const [seq,x,z,yaw,boost,mask,coat,traits=0,target=-1,aim=4000]=m.v,a=w.control[id];
  if(seq<=a.seq)return;
  if(w.drop){
   const cat=w.save.cats[w.owners[id]];cat.bot=false;
   // Keep an inherited cat recognisable. Only the opener customises a fresh roof.
   if(a.seq<0&&id===0&&!w.replaced&&cat.id===0&&w.save.tick<90&&!w.joined[1]){
    const swap=w.save.cats.find(c=>c.skin===coat);
    if(swap)swap.skin=cat.skin;
    cat.skin=coat;cat.traits=traits
   }
   if(mask&1){a.target=target;a.aim=aim===4000?null:aim/1000}
  }
  a.seq=seq;a.stamp=w.now;a.coat=coat;a.traits=traits;
  if(w.start==null||w.now<w.start)return;
  const len=Math.max(100,Math.hypot(x,z));
  a.move={x:x/len,z:z/len,yaw:yaw/1000,boost:!!boost};a.mask|=mask
 },
 advance,view,
 outcomes(w){
  if(!w.done||w.drop)return null;
  const [p,q]=w.save.cats;
  return p.score===q.score?['draw','draw']:p.score>q.score?['win','loss']:['loss','win']
 }
};
Object.assign(Paw,{roomRef,duel,rumble,rowToCat,roomFieldCount:FIELDS.length});
})();

export const referee=Paw.roomRef;
