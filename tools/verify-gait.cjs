/* Regression tests for each gait preset against actual skinned rig anchors.
 * The measured onsets are an animation test, not physical force detection. */
const assert = require('node:assert/strict');
global.window = global;
for (const name of ['world','mesh','fight','wrestle','cats']) require('../catcity-3d/' + name);
require('../gait/stride');
const { clips, trace, landings, delay, paws, fps, wrap, scene, pose } = PawGait;
const n = 480;
const stats = [];
assert.deepEqual(paws.map(p => p.key), ['LH','LF','RH','RF']);
assert.deepEqual(paws.map(p => p.index), [2,0,3,1]);
assert.equal(fps, 60);
const cyclicError = (a,b) => Math.abs(wrap(a-b+.5)-.5);
for (const [name, expectedSteps, expectedDelay] of [['stalk',96,.3394],['walk',48,.3718],['trot',27,.433]]) {
  const clip = clips[name], starts = landings(clip);
  assert.equal(clip.steps, expectedSteps);
  assert(Math.abs(delay(clip)-expectedDelay)<1e-9);
  let worst = 0;
  for(let skin=0; skin<6; skin++){
    const rows = trace(clip, n, skin);
    for (const [j, row] of rows.entries()) {
      assert.equal(row.length, n+1);
      assert(row.every(Number.isFinite));
      assert(Math.abs(row[0]-row[n]) < 1e-6, 'Loop seam');
      const min = Math.min(...row), max = Math.max(...row);
      assert(min>0 && max-min>.025 && max<.11);
      const low = min + .05 * (max-min);
      const arrivals = [];
      for(let i=0;i<n;i++){
        if(row[(i+n-1)%n] > low && row[i] <= low) arrivals.push(i/n);
      }
      assert.equal(arrivals.length,1,'Expected one low transition per paw per stride');
      worst = Math.max(worst,cyclicError(arrivals[0], starts[j]));
    }
    const c = scene(skin).player;
    const pair = [0,1].map(time => {
      const matrices = new Float32Array(384);
      Paw.rig(c,pose(c,clip,time),matrices,new Float32Array(4),[{},{},{},{}]);
      return matrices;
    });
    assert.deepEqual(pair[0], pair[1]);
  }
  assert(worst < .02, 'A paw moved away from its expected phase');
  stats.push({clip:name,intervals:clip.steps,delayPercent:+(100*delay(clip)).toFixed(2),
    worstOnsetDifferencePoints:+(100*worst).toFixed(3)});
}
// Compare phase accumulation across two fixed-step integrations at steady speed.
for(const dt of [1/90,1/180]){
  const g=scene(), p=g.player;
  g.started=true;
  p.vx=0; p.vz=1; p.move=.27;
  g.drive(0,1/4.36,Math.PI,false);
  for(let i=0;i<Math.round(1/dt);i++)g.step(dt);
  assert(Math.abs(p.walk*.59-6.2776)<1e-5);
  assert(Math.abs(p.move-.27)<1e-5);
}
console.log('Gait rig OK',stats);
