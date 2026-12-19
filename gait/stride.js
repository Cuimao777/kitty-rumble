/* One cycle of the game's own rig. All inputs are authored preview settings.
 * No marker arrays, research coefficients or measurements are loaded here. */
(function () {
  'use strict';
  const { Match, TAU, rig } = Paw;
  const fps = 60;
  const clips = {
    stalk: { steps: 96, move: .48, wind: .154 },
    walk:  { steps: 48, move: .66, wind: 0 },
    trot:  { steps: 27, move: 1, wind: 0 }
  };
  const paws = [
    { key: 'LH', index: 2, color: '#75efd1' },
    { key: 'LF', index: 0, color: '#ffbc65' },
    { key: 'RH', index: 3, color: '#81b7ff' },
    { key: 'RF', index: 1, color: '#ff90a3' }
  ];
  const wrap = x => x - Math.floor(x);
  const delay = clip => (.506 + .36 * clip.move) / 2;
  function landings(clip) {
    const p = delay(clip);
    return [0, p, .5, .5 + p];
  }
  // u = 0 is the start of the left hind paw's low target, not the first
  // animation key. The phase rotation makes the four targets easy to read.
  function pose(cat, clip, u) {
    const phase = wrap(u - delay(clip));
    cat.walk = TAU * phase / .59;
    cat.move = clip.move;
    cat.wind = clip.wind;
    cat.look = clip.wind ? Math.sin(TAU * phase) * .12 : 0;
    // The game lets the ear, breathing and tail clocks run independently.
    // A reversible secondary clock makes the in-place display seamless.
    return (.5 - .5 * Math.cos(TAU * u)) * clip.steps / fps;
  }
  function scene(skin = 0) {
    const g = new Match({seed: 1103, skin});
    g.cats.length = 1;
    g.pickups = [];
    Object.assign(g.player, { x: 0, y: 0, z: 3.69, face: 0, heading: 0, turn: 1 });
    return g;
  }
  // Read back the same four pad anchors the renderer uses. Values are in
  // game metres. Use an independent cat to avoid advancing the visible one.
  function trace(clip, samples = 240, skin = 0) {
    const c = scene(skin).player;
    const bones = new Float32Array(384), frame = new Float32Array(4);
    const feet = [{},{},{},{}], rows = paws.map(() => []);
    for (let i = 0; i <= samples; i++) {
      const t = pose(c, clip, i / samples);
      rig(c, t, bones, frame, feet);
      paws.forEach((paw, j) => rows[j].push(feet[paw.index].y));
    }
    return rows;
  }
  window.PawGait = { fps, clips, paws, wrap, delay, landings, pose, scene, trace };
})();
