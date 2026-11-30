// Hero US county map, ported from web/src/scripts/usmap.ts (redesign, branch rediseno-astro).
// One point per US county (counties.bin: Int16 triples x*10, y*10, state index; states.json: state centroids).
// - A soft wave moves through one state at a time.
// - Every few seconds the Texas story plays: Texas rules light up across its 254 counties, with a label.
//   (In the redesign this was driven by the hero console; the classic hero has no console, so it runs on its own.)
// - Hover a state to see its name and county count (fine pointers only).
// Loads after the page is idle; paused off-screen / hidden tab; a single static frame when motion is reduced.
(function () {
  var script = document.currentScript;
  var base = script ? script.src : location.href;
  var STATES_URL = new URL('states.json', base).href;
  var COUNTIES_URL = new URL('counties.bin', base).href;

  function init(root, animate) {
    var canvas = root.querySelector('canvas');
    var label = root.querySelector('.fw-usmap__label');
    return Promise.all([
      fetch(STATES_URL).then(function (r) { return r.json(); }),
      fetch(COUNTIES_URL).then(function (r) { return r.arrayBuffer(); }),
    ]).then(function (res) { run(canvas, label, animate, res[0], new Int16Array(res[1])); });
  }

  function run(canvas, label, animate, data, raw) {
    var W = data.width, H = data.height, S = data.states;
    var n = raw.length / 3;
    var px = new Float32Array(n), py = new Float32Array(n), st = new Uint8Array(n), dist = new Float32Array(n);
    var ofState = S.map(function () { return []; });
    for (var i = 0; i < n; i++) {
      px[i] = raw[i * 3] / 10;
      py[i] = raw[i * 3 + 1] / 10;
      st[i] = raw[i * 3 + 2];
      dist[i] = Math.hypot(px[i] - S[st[i]].cx, py[i] - S[st[i]].cy);
      ofState[st[i]].push(i);
    }
    var byAbbr = function (a) { return S.findIndex(function (s) { return s.abbr === a; }); };
    var TX = byAbbr('TX');

    // Base layer (all counties at resting brightness) is rasterized once per resize; frames only repaint
    // the counties of states that are currently animating.
    var base = document.createElement('canvas');
    var bctx = base.getContext('2d');
    var ctx = canvas.getContext('2d');
    var scale = 1, ox = 0, oy = 0, cw = 0, ch = 0, dpr = 1;
    var dot = function () { return Math.max(1.6, scale * 2.7); };

    function layout() {
      var r = canvas.getBoundingClientRect();
      cw = r.width; ch = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      scale = Math.min(cw / W, ch / H);
      ox = (cw - W * scale) / 2;
      oy = (ch - H * scale) / 2;
      base.width = canvas.width;
      base.height = canvas.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.fillStyle = 'rgba(232, 240, 252, 0.46)';
      var size = dot();
      for (var i = 0; i < n; i++) bctx.fillRect(ox + px[i] * scale - size / 2, oy + py[i] * scale - size / 2, size, size);
    }

    var waves = [];
    var hover = -1;
    var focus = -1; // state kept highlighted (Texas while its rules apply)

    function showLabel(s, text) {
      label.textContent = text;
      var half = label.offsetWidth / 2 + 4;
      var x = Math.min(Math.max(ox + s.cx * scale, half), cw - half);
      label.style.transform = 'translate(' + x + 'px, ' + (oy + s.cy * scale) + 'px) translate(-50%, -140%)';
      label.classList.add('is-on');
    }
    function hideLabel() { label.classList.remove('is-on'); }

    function draw(t) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var size = dot();
      var active = new Set(waves.map(function (w) { return w.si; }));
      if (focus >= 0) active.add(focus);
      if (hover >= 0) active.add(hover);
      active.forEach(function (si) {
        var list = ofState[si];
        for (var k = 0; k < list.length; k++) {
          var i = list[k];
          var a = 0.46;
          var hot = 0; // 0 = white, 1 = accent (rules applied), 2 = origin
          for (var j = 0; j < waves.length; j++) {
            var w = waves[j];
            if (w.si !== si) continue;
            var local = (t - w.t0 - dist[i] * 6) / w.dur;
            if (local > 0 && local < 1) {
              a += Math.sin(local * Math.PI) * 0.6;
              hot = w.kind === 'origin' ? 2 : 1;
            }
          }
          if (si === focus) { a = Math.max(a, 0.82); hot = hot || 1; }
          if (si === hover) a += 0.35;
          if (a <= 0.47 && !hot) continue;
          ctx.fillStyle = hot === 1 ? 'rgba(170, 202, 255, ' + Math.min(a, 1) + ')' : hot === 2 ? 'rgba(255, 214, 153, ' + Math.min(a, 1) + ')' : 'rgba(240, 246, 255, ' + Math.min(a, 0.95) + ')';
          ctx.fillRect(ox + px[i] * scale - size / 2, oy + py[i] * scale - size / 2, size, size);
        }
      });
    }

    layout();
    // Static frame (also the reduced-motion state): Texas rules applied.
    focus = TX;
    draw(0);
    if (!animate) {
      showLabel(S[TX], 'TX · ' + S[TX].counties + ' counties · rules applied');
      new ResizeObserver(function () { layout(); draw(0); showLabel(S[TX], 'TX · ' + S[TX].counties + ' counties · rules applied'); }).observe(canvas);
      return;
    }
    focus = -1;

    // Texas story: rules wave, label, Texas stays lit, then releases. Repeats.
    var timers = [];
    function texas() {
      waves.push({ si: TX, t0: performance.now(), dur: 1800, kind: 'dest' });
      showLabel(S[TX], 'Texas rules applied · ' + S[TX].counties + ' counties');
      timers.push(setTimeout(function () { focus = TX; }, 900));
      timers.push(setTimeout(function () { focus = -1; if (hover < 0) hideLabel(); }, 5200));
    }

    var raf = 0, visible = false, nextRule = 0, nextStory = 0, skip = false;
    function frame(t) {
      if (cw < 760 && (skip = !skip)) { raf = visible ? requestAnimationFrame(frame) : 0; return; }
      if (!nextStory) nextStory = t + 1600;
      if (t > nextStory) { texas(); nextStory = t + 11000; }
      if (t > nextRule) {
        var si = Math.floor(Math.random() * S.length);
        if (si === TX || si === focus) si = (si + 7) % S.length;
        waves.push({ si: si, t0: t, dur: 1400, kind: 'rule' });
        nextRule = t + 2600 + Math.random() * 1400;
      }
      for (var i = waves.length - 1; i >= 0; i--) if (t - waves[i].t0 > waves[i].dur + 2600) waves.splice(i, 1);
      draw(t);
      raf = visible ? requestAnimationFrame(frame) : 0;
    }
    function start() { if (visible && !raf && !document.hidden) raf = requestAnimationFrame(frame); }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    new ResizeObserver(function () { layout(); if (!raf) draw(performance.now()); }).observe(canvas);
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; visible ? start() : stop(); }).observe(canvas);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });

    // Hover a state (desktop pointers only).
    if (matchMedia('(pointer: fine)').matches) {
      canvas.addEventListener('pointermove', function (e) {
        var r = canvas.getBoundingClientRect();
        var mx = (e.clientX - r.left - ox) / scale, my = (e.clientY - r.top - oy) / scale;
        var best = -1, bd = 14;
        for (var i = 0; i < n; i++) {
          var d = Math.abs(px[i] - mx) + Math.abs(py[i] - my);
          if (d < bd) { bd = d; best = i; }
        }
        var si = best >= 0 ? st[best] : -1;
        if (si !== hover) {
          hover = si;
          if (si >= 0) showLabel(S[si], S[si].name + ' · ' + S[si].counties + ' counties');
          else if (focus !== TX) hideLabel();
        }
        if (!raf) draw(performance.now());
      }, { passive: true });
      canvas.addEventListener('pointerleave', function () { hover = -1; if (focus !== TX) hideLabel(); if (!raf) draw(performance.now()); });
    }
  }

  function boot() {
    var animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('[data-fw-usmap]').forEach(function (root) {
      init(root, animate).catch(function (err) { console.warn('[fw] US map failed to load', err); });
    });
  }
  // After load + idle, so the map never competes with the page's first paint.
  function idle() { 'requestIdleCallback' in window ? requestIdleCallback(boot, { timeout: 1500 }) : setTimeout(boot, 200); }
  document.readyState === 'complete' ? idle() : addEventListener('load', idle, { once: true });
})();
