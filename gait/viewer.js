/* Inspect the same mesh, shader and 24-bone rig as the game. The viewer
 * supplies in-place clip timing. It has no match inputs or study-data loader. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { fps, clips, paws, wrap, delay, landings, scene, pose, trace } = PawGait;
  const copy = {
    'zh-CN': {
      brand:'猫咪大作战', title:'步态实验室', open:'开玩', lang:'English',
      model:'游戏骨骼 · 24 根', choose:'看猫怎样落爪', read:'读懂这一步',
      lines:'曲线越高，爪垫抬得越高。底部色条是程序设定的低位阶段，白线标出当前时刻。',
      how:'点左边的爪名跳到它落下的一刻。拖动曲线逐帧看，按空格暂停，左右键单步。',
      drag:'拖动旋转', show:'爪垫标记', side:'侧面', angle:'斜侧', reset:'回正',
      duration:'循环时长', gap:'同侧前后爪时差', unit:'秒', still:'暂停', start:'播放',
      prev:'上一帧', next:'下一帧', seek:'步态周期', chart:'四爪高度与低位阶段',
      stalk:'潜行', walk:'步行', trot:'小跑',
      LH:'左后', LF:'左前', RH:'右后', RF:'右前',
      guide:{
        stalk:'降低肩膀，放慢节奏。先看左后爪进入低位，再看同侧前爪跟上。注意头部如何随身体轻轻转动。',
        walk:'先看后爪，再看同侧前爪。左右两组动作错开半个周期，脊背在一轮里起伏两次。',
        trot:'小跑时，同侧前后爪间隔变大。一只前爪和对侧后爪更接近同时落下，形成两组接近对角的落点。'
      },
      credit:'游戏骨骼原地循环 · 爪垫高度由引擎实时计算 · 猫模型基于 Grab3D 的 CC0 素材',
      notes:'步态分析与复现', loading:'正在加载游戏模型…', error:'无法加载模型，请用支持 WebGL 2 的新版浏览器打开单文件版。'
    },
    en: {
      brand:'Kitty Rumble', title:'Gait Lab', open:'Play', lang:'中文',
      model:'Game rig · 24 bones', choose:'How a cat steps', read:'Read the cycle',
      lines:'Each curve tracks a paw’s height. The colored bars show its low target phase. The white line marks the current time.',
      how:'Select a paw to jump to its landing. Drag the graph to scrub. Space toggles playback. Arrow keys step one frame.',
      drag:'Drag to orbit', show:'Paw markers', side:'Side', angle:'Oblique', reset:'Reset',
      duration:'Cycle length', gap:'Same-side delay', unit:'s', still:'Pause', start:'Play',
      prev:'Previous frame', next:'Next frame', seek:'Cycle position', chart:'Paw height and low phases',
      stalk:'Stalk', walk:'Walk', trot:'Trot',
      LH:'L hind', LF:'L front', RH:'R hind', RF:'R front',
      guide:{
        stalk:'Watch the shoulders drop. The left hind paw settles first, then the front paw on that side. Notice the gentle turn of the head.',
        walk:'A hind paw lands before the forepaw on the same side. Left and right are half a cycle apart. The back rises twice per cycle.',
        trot:'As the delay on each side grows, each front paw comes down closer in time to the opposite hind paw. Look for diagonal pairs.'
      },
      credit:'In-place game cycles · Live pad heights from the rig · Cat mesh adapted from Grab3D, CC0',
      notes:'Analysis and reproduction', loading:'Loading game mesh…', error:'Use the standalone edition in a browser with WebGL 2.'
    }
  };
  const query = new URLSearchParams(location.search);
  let lang = (query.get('lang') || navigator.language).toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
  let text = copy[lang], mode = 'walk', rate = .5, u = 17 / 48;
  const g = scene(), cv = $('cat'), marks = $('marks'), bands = $('bands');
  const ctx = marks.getContext('2d'), plot = bands.getContext('2d');
  const side = Math.PI * .5, oblique = 1.05;
  let yaw = 1.516, pitch = .16, show = true, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stage, traceData, last, dirty = true, drag;
  const icons = {
    still: 'M6 4h4v16H6zm8 0h4v16h-4z', start: 'M6 4v16l14-8z',
    prev: 'M4 4h2v16H4zm15 0v16L7 12z', next: 'M18 4h2v16h-2zM5 4v16l12-8z'
  };
  function transport(id, key) {
    $(id).innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="' + icons[key] + '"/></svg>';
    $(id).title = text[key];
    $(id).setAttribute('aria-label', text[key]);
  }
  function pause(value) {
    playing = !value;
    transport('play', playing ? 'still' : 'start');
    last = undefined;
    dirty = true;
  }
  function seek(amount) {
    pause(true);
    u = Math.max(0, Math.min(1, amount));
    updateTime();
  }
  function step(dir) {
    const count = clips[mode].steps;
    seek(wrap((Math.round(u * count) + dir) / count));
  }
  function updateTime() {
    const n = clips[mode].steps;
    $('seek').value = String(Math.round(u * 1000));
    $('phase').textContent = (u * 100).toFixed(1) + '%';
    $('frame').textContent = String(Math.floor(u * n + .00001)).padStart(2, '0') + ' / ' + n;
  }
  function select(next = mode) {
    mode = next;
    const clip = clips[mode];
    traceData = trace(clip, 240);
    $('clipName').textContent = text[mode];
    $('guide').textContent = text.guide[mode];
    $('period').textContent = (clip.steps / fps).toFixed(2) + ' ' + text.unit;
    $('lag').textContent = (delay(clip) * 100).toFixed(2) + '%';
    document.querySelectorAll('[data-clip]').forEach(el => el.setAttribute('aria-pressed', el.dataset.clip === mode));
    $('rateRead').textContent = rate + '×';
    document.querySelectorAll('[data-rate]').forEach(el => el.setAttribute('aria-pressed', +el.dataset.rate === rate));
    updateTime();
    dirty = true;
  }
  function angles() {
    $('orbit').textContent = text[drag ? 'reset' : Math.abs(yaw - side) < .02 ? 'angle' : 'side'];
    dirty = true;
  }
  function localize() {
    text = copy[lang];
    document.documentElement.lang = lang;
    document.title = text.brand + ' · ' + text.title;
    document.querySelectorAll('[data-i]').forEach(el => el.textContent = text[el.dataset.i]);
    $('lang').textContent = text.lang;
    $('notes').href = 'https://github.com/Cuimao777/kitty-rumble/blob/main/docs/GAIT.' + lang + '.md';
    $('wait').textContent = text.loading;
    $('seek').setAttribute('aria-label', text.seek);
    $('chart').setAttribute('aria-label', text.chart);
    $('pawNames').replaceChildren();
    for (const [i, p] of paws.entries()) {
      const b = document.createElement('button');
      const dot = document.createElement('i');
      dot.style.background = p.color;
      b.append(dot, text[p.key]);
      b.dataset.paw = p.key;
      b.onclick = () => seek(landings(clips[mode])[i]);
      $('pawNames').appendChild(b);
    }
    $('order').innerHTML = paws.map(p => '<span style="color:' + p.color + '">' + text[p.key] + '</span>').join('<i>→</i>');
    transport('prev', 'prev');
    transport('next', 'next');
    pause(!playing);
    angles();
    select();
  }
  function size(canvas, d) {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    size(cv, d); size(marks, d); size(bands, d);
    dirty = true;
  }
  function chart() {
    const w = bands.width, h = bands.height, lane = h / 4;
    const d = Math.min(devicePixelRatio || 1, 2);
    plot.clearRect(0, 0, w, h);
    plot.fillStyle = '#ffffff19';
    for (let j = 0; j <= 4; j++) plot.fillRect(Math.min(w - d, w * j / 4), 0, d, h);
    const starts = landings(clips[mode]);
    const peak = Math.max(...traceData.flat());
    traceData.forEach((row, j) => {
      const color = paws[j].color, start = starts[j], b = (j + 1) * lane - 5 * d;
      plot.fillStyle = '#ffffff0d';
      plot.fillRect(0, b, w, 3.5 * d);
      plot.fillStyle = color;
      for (const x of [start, start - 1]) {
        plot.fillRect(w * x, b, w * .5, 3.5 * d);
      }
      plot.strokeStyle = color;
      plot.lineWidth = 1.65 * d;
      const y = a => b - (a / peak) * (lane - 10 * d);
      plot.beginPath();
      row.forEach((value, i) => plot.lineTo(w * i / (row.length - 1), y(value)));
      plot.stroke();
      const v = u * (row.length - 1), k = Math.floor(v);
      const pos = y(row[k] + ((row[k + 1] ?? row[k]) - row[k]) * (v - k));
      plot.beginPath();
      plot.arc(w * u, pos, 3.4 * d, 0, Paw.TAU);
      plot.fill();
    });
    plot.fillStyle = '#ffffffba';
    plot.fillRect(Math.min(w - 2 * d, Math.max(0, u * w - d)), 0, 1.6 * d, h);
  }
  function draw() {
    const width = cv.width, height = cv.height;
    const t = pose(g.player, clips[mode], u);
    const fov = .326, dist = Math.max(1.64, 1.82 * height / (2 * width * fov));
    const radius = dist * Math.cos(pitch);
    const eye = [-Math.sin(yaw) * radius, .319 + Math.sin(pitch) * dist, g.player.z + Math.cos(yaw) * radius];
    const cam = Paw.viewAt(width, height, eye, yaw, pitch, fov, width * .51, height * .51);
    stage.draw(g, cam, t);
    ctx.clearRect(0, 0, width, height);
    if (show && !stage.lost) {
      const scale = Math.min(devicePixelRatio || 1, 2);
      const at = landings(clips[mode]);
      const points = paws.map(({ index, color }, j) => {
        const foot = stage.cats.feet[0][index];
        return { ...Paw.project(cam, foot.x, foot.y, foot.z), color, low: wrap(u - at[j]) < .5 };
      });
      for (const p of points.sort((a,b) => b.d - a.d)) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 6.1 * scale, 0, Paw.TAU);
        ctx.lineWidth = 2.25 * scale;
        ctx.fillStyle = p.low ? p.color : '#081421c9';
        ctx.strokeStyle = p.low ? '#071621' : p.color;
        ctx.fill(); ctx.stroke();
      }
    }
    chart();
    updateTime();
    dirty = false;
  }
  function tick(now) {
    const dt = last == null ? 0 : Math.min(.1, (now - last) / 1000);
    last = now;
    if (playing) u = wrap(u + dt * rate * fps / clips[mode].steps);
    if (dirty || playing) draw();
    requestAnimationFrame(tick);
  }
  function controls() {
    $('play').onclick = () => pause(playing);
    $('prev').onclick = () => step(-1);
    $('next').onclick = () => step(1);
    $('seek').oninput = e => seek(+e.target.value / 1000);
    $('lang').onclick = () => { lang = lang === 'en' ? 'zh-CN' : 'en'; localize(); };
    $('spots').onclick = () => {
      show = !show;
      $('spots').setAttribute('aria-pressed', show);
      dirty = true;
    };
    $('orbit').onclick = () => {
      yaw = Math.abs(yaw - side) < .02 ? oblique : side;
      pitch = yaw === side ? .12 : .253;
      angles();
    };
    document.querySelectorAll('[data-clip]').forEach(b => b.onclick = () => select(b.dataset.clip));
    document.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => { rate = +b.dataset.rate; select(); });
    const area = $('scene');
    area.onpointerdown = e => {
      if (e.target.closest('button') || drag) return;
      area.setPointerCapture(e.pointerId);
      drag = { x:e.clientX, y:e.clientY, id:e.pointerId };
      area.classList.add('dragging');
    };
    area.onpointermove = e => {
      if (drag?.id !== e.pointerId) return;
      yaw += (e.clientX - drag.x) * .009;
      pitch = Paw.clamp(pitch + (e.clientY - drag.y) * .006, .03, 1.32);
      drag.x = e.clientX; drag.y = e.clientY;
      angles();
    };
    area.onlostpointercapture = () => { drag = null; area.classList.remove('dragging'); angles(); };
    addEventListener('keydown', e => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.code === 'Space' && !e.target.closest('button,a')) pause(playing);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step(e.key === 'ArrowRight' ? 1 : -1);
      else return;
      e.preventDefault();
    });
    new ResizeObserver(resize).observe($('scene'));
    new ResizeObserver(resize).observe($('chart'));
    addEventListener('resize', resize);
    cv.addEventListener('webglcontextrestored', () => { dirty = true; });
    document.addEventListener('visibilitychange', () => { last = undefined; });
  }
  async function init() {
    localize();
    const src = name => window.GAIT_FILES?.[name] || '../' + name;
    const image = async id => {
      const img = new Image(); img.src = src(id + '.webp'); await img.decode();
      return [id, img];
    };
    const mesh = async () => {
      const r = await fetch(src('cat.bin'));
      if (!r.ok) throw Error('Mesh unavailable');
      const raw = await r.arrayBuffer();
      if (new Uint8Array(raw)[0] !== 31) return raw;
      return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    };
    const [models, textures] = await Promise.all([
      mesh(), Promise.all('city tabby floor brick wood paint roof cracks bump'.split(' ').map(image))
    ]);
    resize();
    stage = new Paw.Stage(cv, Object.fromEntries(textures), models);
    controls();
    draw();
    $('wait').hidden = true;
    requestAnimationFrame(tick);
  }
  init().catch(e => {
    $('wait').textContent = text.error;
    console.error(e);
  });
})();
