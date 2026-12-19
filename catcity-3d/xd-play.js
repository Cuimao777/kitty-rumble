/* xd-play.js — TapTap Play platform features for published (open) games.
 * Copy this file into your game folder and load it with <script src="xd-play.js"></script>.
 * It only talks to the host page through postMessage; it never reads accounts, friends or tokens.
 *
 *   const platform = window.xdPlay.connect({ api: 2 });
 *   await platform.ready;                       // never rejects; capabilities are false when the host has none
 *   if (platform.capabilities.has('boards')) { const run = platform.session.begin({ board: 'classic' }); ... await run.end({ score }); }
 *
 * Wire format (host ↔ game, same channel as the other host messages):
 *   game → host  { __g: 1, type: 'platform', v: 1, id, op, data }
 *   host → game  { __h: 1, type: 'platform', v: 1, id, ok: true, data } | { ..., ok: false, error }
 *   host event   { __h: 1, type: 'platform', v: 1, op: 'event', data: { name, value } }
 * Docs: https://play.taptap.com/create/#platform-features */
(function () {
  'use strict';
  var SDK_VERSION = '1.0.1';
  var API = 2;
  if (typeof window === 'undefined') return;
  function older(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < 3; i++) if ((+x[i] || 0) !== (+y[i] || 0)) return (+x[i] || 0) < (+y[i] || 0);
    return false;
  }
  // Loaded twice (e.g. an older copy and a newer one): keep the newest; an existing connection keeps working.
  if (window.xdPlay && window.xdPlay.api === API && !older(window.xdPlay.version, SDK_VERSION)) return;

  var CAPS = ['boards', 'achievements', 'rivals', 'realtime', 'nearby'];
  var LIMITS = {
    messageBytes: 16384,   // one platform message (JSON) from the game
    frameBytes: 8192,      // one realtime / nearby frame
    helloMs: 4000,         // no answer to hello: run without platform features
    callMs: 10000,         // a request without an answer is dropped
    burst: 40, perSecond: 20,           // platform requests
    framesPerSecond: 30,                // frames per channel
    pending: 64,
  };
  var SESSION_METHODS = ['metric', 'event', 'mark', 'hint', 'pause', 'resume'];
  var ACTIONS = ['create', 'join', 'match', 'watch'];

  var conn = null;

  function sizeOf(v) {
    try { var s = JSON.stringify(v); return s === undefined ? 0 : s.length; } catch (e) { return Infinity; }
  }
  // Plain JSON copy: functions, DOM nodes and cycles are dropped or rejected, so nothing live reaches the host.
  function plain(v) {
    try { var s = JSON.stringify(v); return s === undefined ? null : JSON.parse(s); } catch (e) { return null; }
  }
  function err(code, message) { var e = new Error(message || code); e.code = code; return e; }

  function connect(opts) {
    if (!opts || opts.api !== API) throw err('bad_api', 'xdPlay.connect needs { api: 2 }');
    if (conn) return conn;
    var host = window.parent && window.parent !== window ? window.parent : null;
    var seq = 0, pending = new Map(), tokens = LIMITS.burst, lastRefill = Date.now();
    var caps = { boards: false, achievements: false, rivals: false, realtime: false, nearby: false };
    var boards = [], achievements = [];
    var mode = null; // 'ai' | 'human' from the host's init / mode messages
    var listeners = new Map();
    var runs = new Map(), runSeq = 0;
    var order = null; // one send order for every run: a finished run's settlement reaches the host before the next run begins
    var channels = new Map(), channelSeq = 0;
    var connected = false, settled = false;

    function take() {
      var now = Date.now();
      tokens = Math.min(LIMITS.burst, tokens + (now - lastRefill) * LIMITS.perSecond / 1000);
      lastRefill = now;
      if (tokens < 1) return false;
      tokens -= 1;
      return true;
    }

    function request(op, data) {
      return new Promise(function (resolve, reject) {
        if (!host) return reject(err('unavailable', 'Not running inside TapTap Play.'));
        var body = plain(data === undefined ? {} : data);
        if (body === null && data !== null) return reject(err('bad_data', 'Data must be plain JSON.'));
        if (sizeOf(body) > LIMITS.messageBytes) return reject(err('too_large', 'Message is larger than ' + LIMITS.messageBytes + ' bytes.'));
        // Channel frames have their own per-channel limiter and, like the host, stay out of the shared request bucket,
        // so a game sending at the allowed frame rate can never starve session.end or channel close.
        var frame = op === 'realtime.send' || op === 'nearby.send';
        if (!frame && (pending.size >= LIMITS.pending || !take())) return reject(err('rate_limited', 'Too many platform requests; slow down.'));
        if (seq >= Number.MAX_SAFE_INTEGER) seq = 0;
        var id = ++seq;
        if (frame) {
          try { host.postMessage({ __g: 1, type: 'platform', v: 1, id: id, op: op, data: body }, '*'); resolve(null); }
          catch (e) { reject(err('unavailable', 'The host cannot be reached.')); }
          return;
        }
        var timer = setTimeout(function () { pending.delete(id); reject(err('timeout', op + ' got no answer.')); }, op === 'hello' ? LIMITS.helloMs : LIMITS.callMs);
        pending.set(id, { resolve: resolve, reject: reject, timer: timer });
        try { host.postMessage({ __g: 1, type: 'platform', v: 1, id: id, op: op, data: body }, '*'); }
        catch (e) { clearTimeout(timer); pending.delete(id); reject(err('unavailable', 'The host cannot be reached.')); }
      });
    }

    function emit(name, value) {
      var set = listeners.get(name);
      if (set) set.forEach(function (fn) { try { fn(value); } catch (e) { setTimeout(function () { throw e; }); } });
    }

    function onEvent(name, value) {
      var parts = typeof name === 'string' ? name.split('.') : [];
      if ((parts[0] === 'realtime' || parts[0] === 'nearby') && value && Number.isSafeInteger(value.channel)) {
        var ch = channels.get(value.channel);
        if (!ch || ch.kind !== parts[0]) return;
        if (parts[1] === 'frame') ch._frame(value.frame, value.meta === undefined ? null : value.meta);
        else if (parts[1] === 'status') ch._status(value.status);
        return;
      }
      emit(name, value);
    }

    // Only the parent window (the host) is trusted; everything else is ignored.
    window.addEventListener('message', function (e) {
      if (!host || e.source !== host) return;
      var m = e.data;
      if (!m || m.__h !== 1) return;
      if (m.type === 'init' || m.type === 'mode') {
        if (m.mode === 'ai' || m.mode === 'human') {
          mode = m.mode;
          if (mode === 'ai') runs.forEach(function (r) { r._drop(); }); // the host already cleared them
        }
        return;
      }
      if (m.type !== 'platform' || m.v !== 1) return;
      if (m.op === 'event') { if (m.data && typeof m.data.name === 'string') onEvent(m.data.name, m.data.value); return; }
      if (!Number.isSafeInteger(m.id) || m.id <= 0) return;
      var p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      clearTimeout(p.timer);
      if (m.ok === true) p.resolve(m.data === undefined ? null : m.data);
      else p.reject(err(typeof m.error === 'string' ? m.error : (m.error && m.error.code) || 'failed'));
    });

    // Subscribe first (above), then shake hands.
    var ready = request('hello', { api: API, sdk: SDK_VERSION }).then(function (d) {
      var c = d && d.capabilities || {};
      CAPS.forEach(function (k) { caps[k] = c[k] === true; });
      boards = Array.isArray(d && d.leaderboards) ? plain(d.leaderboards) || [] : [];
      achievements = Array.isArray(d && d.achievements) ? plain(d.achievements) || [] : [];
      connected = true;
    }, function () { /* no platform features: the game keeps playing on its own */ }).then(function () { settled = true; return conn; });

    var capabilities = {};
    Object.defineProperty(capabilities, 'has', { value: function (name) { return caps[name] === true; } });
    CAPS.forEach(function (k) { Object.defineProperty(capabilities, k, { get: function () { return caps[k]; }, enumerable: true }); });
    Object.freeze(capabilities);

    // session.begin returns a local handle at once; messages are sent in order after the handshake.
    function begin(options) {
      if (runSeq >= Number.MAX_SAFE_INTEGER) runSeq = 0;
      var run = ++runSeq;
      var inert = !host || mode === 'ai' || (settled && !(caps.boards || caps.achievements));
      var finished = false, endPromise = null;
      if (!order) order = ready;
      function send(op, data) {
        var p = order.then(function () {
          if (!(caps.boards || caps.achievements)) inert = true;
          return inert ? null : request(op, data);
        });
        order = p.then(function () {}, function () {});
        return p;
      }
      var opts = plain(options && typeof options === 'object' ? options : {}) || {};
      if (!inert) send('session.begin', { run: run, options: opts });
      var handle = { id: run };
      SESSION_METHODS.forEach(function (name) {
        handle[name] = function () {
          if (finished || inert) return false;
          var args = plain(Array.prototype.slice.call(arguments)) || [];
          send('session.' + name, { run: run, args: args }).catch(function () {});
          return true;
        };
      });
      handle.end = function (result) {
        if (endPromise) return endPromise;
        var wasInert = inert || finished;
        finished = true;
        runs.delete(run);
        endPromise = wasInert ? Promise.resolve(null) : send('session.end', { run: run, args: [plain(result === undefined ? {} : result)] }).catch(function () { return null; });
        return endPromise;
      };
      handle.cancel = function () {
        if (finished) return false;
        finished = true;
        runs.delete(run);
        if (!inert) send('session.cancel', { run: run, args: [] }).catch(function () {});
        return true;
      };
      Object.defineProperty(handle, 'active', { get: function () { return !finished && !inert; } });
      handle._drop = function () { finished = true; inert = true; runs.delete(run); };
      runs.set(run, handle);
      return handle;
    }

    function openChannel(kind, options) {
      if (channelSeq >= Number.MAX_SAFE_INTEGER) channelSeq = 0;
      var id = ++channelSeq;
      var o = options && typeof options === 'object' ? options : {};
      var onFrame = typeof o.onFrame === 'function' ? o.onFrame : null;
      var onStatus = typeof o.onStatus === 'function' ? o.onStatus : null;
      var sent = [], closed = false, state = 'opening';
      var data = {};
      Object.keys(o).forEach(function (k) { if (typeof o[k] !== 'function') data[k] = o[k]; });
      data = plain(data) || {};
      if (ACTIONS.indexOf(data.action) < 0) data.action = data.code ? 'join' : 'create';
      if (data.code !== undefined && !(typeof data.code === 'string' && (/^[A-Za-z0-9]{1,16}$/.test(data.code) ||
          (kind === 'realtime' && /^[a-z0-9-]{2,20}\.[\w-]{32}$/.test(data.code))))) delete data.code;
      var ch = {
        id: id, kind: kind,
        get state() { return state; },
        onFrame: function (fn) { onFrame = typeof fn === 'function' ? fn : null; return ch; },
        onStatus: function (fn) { onStatus = typeof fn === 'function' ? fn : null; return ch; },
        send: function (value) {
          if (closed || state === 'unavailable' || state === 'closed' || state === 'error') return false;
          var now = Date.now();
          while (sent.length && now - sent[0] > 1000) sent.shift();
          if (sent.length >= LIMITS.framesPerSecond || sizeOf(value) > LIMITS.frameBytes) return false;
          sent.push(now);
          var v = plain(value);
          ready.then(function () { if (!closed) request(kind + '.send', { channel: id, value: v }).catch(function () {}); });
          return true;
        },
        close: function () {
          if (closed) return;
          closed = true;
          channels.delete(id);
          if (state !== 'unavailable') ready.then(function () { if (caps[kind]) request(kind + '.close', { channel: id }).catch(function () {}); });
          ch._status({ state: 'closed' });
        },
        _frame: function (frame, meta) { if (!closed && onFrame) { try { onFrame(frame, meta); } catch (e) { setTimeout(function () { throw e; }); } } },
        _status: function (s) {
          var st = s && typeof s === 'object' ? plain(s) || {} : { state: String(s) };
          if (typeof st.state !== 'string') return;
          state = st.state;
          if (onStatus) { try { onStatus(st); } catch (e) { setTimeout(function () { throw e; }); } }
          if (st.state === 'closed' || st.state === 'error' || st.state === 'unavailable') { closed = true; channels.delete(id); }
        },
      };
      channels.set(id, ch);
      ready.then(function () {
        if (closed) return;
        if (!caps[kind]) return ch._status({ state: 'unavailable', code: 'not_supported', message: kind === 'nearby' ? 'Nearby play is not available on this device.' : 'Live multiplayer is not available here.' });
        request(kind + '.open', { channel: id, options: data }).then(function (d) {
          if (!closed && state === 'opening') ch._status(d && d.status ? d.status : { state: 'open' });
        }, function (e) { if (!closed) ch._status({ state: 'error', code: e.code || 'failed', message: e.message }); });
      });
      return ch;
    }

    var view = {
      boards: function () { return plain(boards) || []; },
      achievements: function () { return plain(achievements) || []; },
      // Anonymous targets only: values, never names, avatars or account IDs.
      rivals: function (opts) {
        var board = opts && typeof opts.board === 'string' ? opts.board : (boards[0] && boards[0].id) || null;
        return ready.then(function () {
          if (!caps.rivals || !board) return { targets: [] };
          return request('view.rivals', { board: board }).then(function (d) {
            var t = d && Array.isArray(d.targets) ? d.targets : [];
            return { targets: t.filter(function (x) { return x && typeof x.value === 'number' && isFinite(x.value); }).slice(0, 20).map(function (x) { return { value: x.value }; }) };
          }, function () { return { targets: [] }; });
        });
      },
    };

    var shell = {
      // shell.open({ tab: 'boards' | 'achievements', board? }) — the platform shows the panel; the game never sees player data.
      // Also accepts the first-party form shell.open('hub', { tab }) and shell.open('boards').
      open: function (a, b) {
        var o = typeof a === 'string' ? Object.assign({}, b || {}, a === 'hub' ? {} : { tab: a }) : (a || {});
        var tab = o.tab;
        if (tab !== 'boards' && tab !== 'achievements') return Promise.resolve(false);
        var data = { tab: tab };
        if (typeof o.board === 'string') data.board = o.board;
        return ready.then(function () {
          if (!(tab === 'boards' ? caps.boards : caps.achievements)) return false;
          return request('shell.open', data).then(function () { return true; }, function () { return false; });
        });
      },
      realtime: { open: function (o) { return openChannel('realtime', o); } },
      nearby: { open: function (o) { return openChannel('nearby', o); } },
    };

    var session = { begin: begin };

    var api = {
      api: API,
      version: SDK_VERSION,
      ready: null,
      get connected() { return connected; },
      capabilities: capabilities,
      session: Object.freeze(session),
      view: Object.freeze(view),
      shell: Object.freeze({ open: shell.open, realtime: Object.freeze(shell.realtime), nearby: Object.freeze(shell.nearby) }),
      on: function (name, fn) {
        if (typeof name !== 'string' || typeof fn !== 'function') return function () {};
        if (!listeners.has(name)) listeners.set(name, new Set());
        listeners.get(name).add(fn);
        return function () { var s = listeners.get(name); if (s) s.delete(fn); };
      },
    };
    api.ready = ready;
    conn = Object.freeze(api);
    return conn;
  }

  window.xdPlay = Object.freeze({ api: API, version: SDK_VERSION, limits: Object.freeze(Object.assign({}, LIMITS)), connect: connect });
})();
