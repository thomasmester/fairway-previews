// Hero US county map, ported from web/src/scripts/usmap.ts (redesign, branch rediseno-astro) and extended.
// One point per US county (counties.bin: Int16 triples x*10, y*10, state index; states.json: state centroids).
// - Entrance: counties appear in a sweep from west to east.
// - Ambient: soft waves through one state at a time, plus counties twinkling here and there.
// - Stories, one every few seconds (the classic hero has no console to drive them, so they run on their own):
//     rules     a state's rules light up across its counties, with a ring and a label
//     transfer  out-of-state transfer: origin state (amber), a dashed arc, then the destination's rules apply
// - Pointer: a soft spotlight follows the cursor; hovering a state shows its name and county count.
// Loads after the page is idle; paused off-screen / hidden tab; a single static frame when motion is reduced.
(function () {
  var script = document.currentScript;
  var baseUrl = script ? script.src : location.href;
  var STATES_URL = new URL('states.json', baseUrl).href;
  var COUNTIES_URL = new URL('counties.bin', baseUrl).href;

  var STORIES = [
    { kind: 'rules', st: 'TX' },
    { kind: 'transfer', from: 'FL', to: 'TX' },
    { kind: 'rules', st: 'CA' },
    { kind: 'transfer', from: 'NY', to: 'SC' },
    { kind: 'rules', st: 'FL' },
    { kind: 'transfer', from: 'AZ', to: 'OH' },
    { kind: 'rules', st: 'GA' },
    { kind: 'transfer', from: 'WA', to: 'CO' },
  ];
  var STORY_EVERY = 7000;
  var DOT = 'rgb(232, 240, 252)';
  var REST = 0.46;
  var ACCENT = [170, 202, 255];
  var AMBER = [255, 214, 153];
  var rgba = function (c, a) { return 'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + a + ')'; };

  function init(root, animate) {
    var canvas = root.querySelector('canvas');
    var label = root.querySelector('.fw-usmap__label');
    return Promise.all([
      fetch(STATES_URL).then(function (r) { return r.json(); }),
      fetch(COUNTIES_URL).then(function (r) { return r.arrayBuffer(); }),
    ]).then(function (res) { run(canvas, label, animate, res[0], new Int16Array(res[1])); });
  }

  function run(canvas, label, animate, data, raw) {
    var n = raw.length / 3;
    var px = new Float32Array(n), py = new Float32Array(n), st = new Uint8Array(n);
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < n; i++) {
      px[i] = raw[i * 3] / 10;
      py[i] = raw[i * 3 + 1] / 10;
      st[i] = raw[i * 3 + 2];
      if (px[i] < minX) minX = px[i];
      if (px[i] > maxX) maxX = px[i];
      if (py[i] < minY) minY = py[i];
      if (py[i] > maxY) maxY = py[i];
    }
    // Fit the counties' own bounding box (not the 1000x620 frame): a bigger map in the same panel.
    var PAD = 6;
    var W = maxX - minX + PAD * 2, H = maxY - minY + PAD * 2;
    var S = data.states.map(function (s) { return { name: s.name, abbr: s.abbr, counties: s.counties, cx: s.cx - minX + PAD, cy: s.cy - minY + PAD }; });
    var dist = new Float32Array(n), delay = new Float32Array(n);
    var ofState = S.map(function () { return []; });
    for (var k = 0; k < n; k++) {
      px[k] = px[k] - minX + PAD;
      py[k] = py[k] - minY + PAD;
      dist[k] = Math.hypot(px[k] - S[st[k]].cx, py[k] - S[st[k]].cy);
      delay[k] = (px[k] / W) * 1100 + Math.random() * 260; // west-to-east entrance
      ofState[st[k]].push(k);
    }
    var byAbbr = function (a) { return S.findIndex(function (s) { return s.abbr === a; }); };
    var TX = byAbbr('TX');

    // Base layer (all counties at resting brightness) is rasterized once per resize.
    var base = document.createElement('canvas');
    var bctx = base.getContext('2d');
    var ctx = canvas.getContext('2d');
    var scale = 1, ox = 0, oy = 0, cw = 0, ch = 0, dpr = 1, size = 2;
    var X = function (i) { return ox + px[i] * scale; };
    var Y = function (i) { return oy + py[i] * scale; };

    function layout() {
      var r = canvas.getBoundingClientRect();
      cw = r.width; ch = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      scale = Math.min(cw / W, ch / H);
      ox = (cw - W * scale) / 2;
      oy = (ch - H * scale) / 2;
      size = Math.max(1.7, scale * 2.9);
      base.width = canvas.width;
      base.height = canvas.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.fillStyle = DOT;
      bctx.globalAlpha = REST;
      for (var i = 0; i < n; i++) bctx.fillRect(X(i) - size / 2, Y(i) - size / 2, size, size);
    }

    var waves = [];   // { si, t0, dur, kind: 'rule' | 'dest' | 'origin' }
    var rings = [];   // { si, t0, color }
    var twinkles = []; // { i, t0, dur }
    var lit = {};     // si -> 'dest' | 'origin' (states kept highlighted during a story)
    var arc = null;   // { a, b, t0 }
    var hover = -1;
    var pointer = null; // { x, y } in canvas CSS pixels
    var storyLabel = null; // { si, text }
    var timers = [];

    function showLabel(si, text) {
      var s = S[si];
      label.textContent = text;
      var half = label.offsetWidth / 2 + 4;
      var x = Math.min(Math.max(ox + s.cx * scale, half), cw - half);
      label.style.transform = 'translate(' + x + 'px, ' + (oy + s.cy * scale) + 'px) translate(-50%, -150%)';
      label.classList.add('is-on');
    }
    function hideLabel() { label.classList.remove('is-on'); }
    function setStoryLabel(si, text) {
      storyLabel = si >= 0 ? { si: si, text: text } : null;
      if (hover >= 0) return;
      storyLabel ? showLabel(si, text) : hideLabel();
    }

    function glow(si, color, strength) {
      var s = S[si];
      var x = ox + s.cx * scale, y = oy + s.cy * scale, r = Math.max(60, Math.sqrt(ofState[si].length) * 7) * scale;
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(color, 0.22 * strength));
      g.addColorStop(1, rgba(color, 0));
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    function draw(t) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var intro = animate && introT0 >= 0 ? (t - introT0) / 1500 : 1;
      if (intro >= 1) ctx.drawImage(base, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Entrance sweep (only for the first ~1.5 s).
      if (intro < 1) {
        ctx.fillStyle = DOT;
        for (var e = 0; e < n; e++) {
          var p = (t - introT0 - delay[e]) / 380;
          if (p <= 0) continue;
          ctx.globalAlpha = p >= 1 ? REST : REST + Math.sin(Math.min(p, 1) * Math.PI) * 0.5;
          ctx.fillRect(X(e) - size / 2, Y(e) - size / 2, size, size);
        }
      }

      // Glow under highlighted states.
      for (var key in lit) glow(+key, lit[key] === 'origin' ? AMBER : ACCENT, 1);

      // States in motion: waves, highlighted, hovered.
      var active = new Set(waves.map(function (w) { return w.si; }));
      for (var key2 in lit) active.add(+key2);
      if (hover >= 0) active.add(hover);
      active.forEach(function (si) {
        var list = ofState[si];
        for (var j = 0; j < list.length; j++) {
          var i = list[j];
          var a = REST, hot = 0; // 0 white, 1 accent, 2 amber
          for (var w = 0; w < waves.length; w++) {
            var wv = waves[w];
            if (wv.si !== si) continue;
            var local = (t - wv.t0 - dist[i] * 6) / wv.dur;
            if (local > 0 && local < 1) {
              a += Math.sin(local * Math.PI) * 0.6;
              hot = wv.kind === 'origin' ? 2 : wv.kind === 'dest' ? 1 : hot;
            }
          }
          if (lit[si]) { a = Math.max(a, 0.85); hot = hot || (lit[si] === 'origin' ? 2 : 1); }
          if (si === hover) a += 0.35;
          if (a <= REST + 0.01 && !hot) continue;
          ctx.globalAlpha = Math.min(a, 1);
          ctx.fillStyle = hot === 1 ? rgba(ACCENT, 1) : hot === 2 ? rgba(AMBER, 1) : 'rgb(244, 248, 255)';
          ctx.fillRect(X(i) - size / 2, Y(i) - size / 2, size, size);
        }
      });

      // Twinkles and pointer spotlight: brighter white over the resting dots.
      ctx.fillStyle = '#fff';
      for (var q = 0; q < twinkles.length; q++) {
        var tw = twinkles[q], tp = (t - tw.t0) / tw.dur;
        if (tp <= 0 || tp >= 1) continue;
        ctx.globalAlpha = Math.sin(tp * Math.PI) * 0.6;
        ctx.fillRect(X(tw.i) - size / 2, Y(tw.i) - size / 2, size, size);
      }
      if (pointer) {
        var R = Math.max(70, 110 * scale), R2 = R * R;
        for (var s2 = 0; s2 < n; s2++) {
          var dx = X(s2) - pointer.x, dy = Y(s2) - pointer.y, d2 = dx * dx + dy * dy;
          if (d2 >= R2) continue;
          ctx.globalAlpha = (1 - Math.sqrt(d2) / R) * 0.5;
          ctx.fillRect(X(s2) - size / 2, Y(s2) - size / 2, size, size);
        }
      }

      // Rings from a state's centroid when its rules apply.
      ctx.lineWidth = 1.5;
      for (var r = 0; r < rings.length; r++) {
        var rg = rings[r], rp = (t - rg.t0) / 1600;
        if (rp <= 0 || rp >= 1) continue;
        var c = S[rg.si];
        ctx.globalAlpha = (1 - rp) * 0.85;
        ctx.strokeStyle = rgba(rg.color, 1);
        ctx.beginPath();
        ctx.arc(ox + c.cx * scale, oy + c.cy * scale, 6 + rp * 140 * scale, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Transfer arc: dashed curve drawn from origin to destination, with a moving head.
      if (arc) {
        var A = S[arc.a], B = S[arc.b];
        var ap = Math.min(1, (t - arc.t0) / 1200);
        var ease = 1 - Math.pow(1 - ap, 3);
        var ax = ox + A.cx * scale, ay = oy + A.cy * scale, bx = ox + B.cx * scale, by = oy + B.cy * scale;
        var mx = (ax + bx) / 2, my = Math.min(ay, by) - Math.max(60, Math.abs(bx - ax) * 0.35);
        var qx = function (u) { return (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * mx + u * u * bx; };
        var qy = function (u) { return (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * my + u * u * by; };
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 6]);
        ctx.lineDashOffset = -t * 0.04;
        ctx.beginPath();
        var steps = 48;
        for (var sI = 0; sI <= steps * ease; sI++) {
          var u = sI / steps;
          sI === 0 ? ctx.moveTo(qx(u), qy(u)) : ctx.lineTo(qx(u), qy(u));
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fff';
        [[ax, ay]].concat(ap >= 1 ? [[bx, by]] : []).forEach(function (pt) {
          ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.4, 0, Math.PI * 2); ctx.fill();
        });
        if (ap < 1) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = rgba(AMBER, 1);
          ctx.beginPath(); ctx.arc(qx(ease), qy(ease), 4.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    layout();
    var introT0 = -1;

    // Static frame (also the reduced-motion state): Texas rules applied.
    if (!animate) {
      lit[TX] = 'dest';
      var still = function () { draw(0); showLabel(TX, 'Texas rules applied · ' + S[TX].counties + ' counties'); };
      still();
      new ResizeObserver(function () { layout(); still(); }).observe(canvas);
      return;
    }

    // ---- stories ----
    var later = function (ms, fn) { timers.push(setTimeout(fn, ms)); };
    function rulesStory(si) {
      var now = performance.now();
      waves.push({ si: si, t0: now, dur: 1800, kind: 'dest' });
      rings.push({ si: si, t0: now, color: ACCENT }, { si: si, t0: now + 350, color: ACCENT });
      setStoryLabel(si, S[si].name + ' rules applied · ' + S[si].counties + ' counties');
      later(900, function () { lit[si] = 'dest'; });
      later(5400, function () { delete lit[si]; setStoryLabel(-1); });
    }
    function transferStory(a, b) {
      var now = performance.now();
      waves.push({ si: a, t0: now, dur: 1400, kind: 'origin' });
      lit[a] = 'origin';
      setStoryLabel(a, 'Out-of-state transfer · ' + S[a].abbr + ' → ' + S[b].abbr);
      later(600, function () { arc = { a: a, b: b, t0: performance.now() }; });
      later(1850, function () {
        var t = performance.now();
        waves.push({ si: b, t0: t, dur: 1800, kind: 'dest' });
        rings.push({ si: b, t0: t, color: ACCENT }, { si: b, t0: t + 350, color: ACCENT });
        setStoryLabel(b, S[b].name + ' rules applied · ' + S[a].abbr + ' → ' + S[b].abbr);
      });
      later(2700, function () { lit[b] = 'dest'; });
      later(5600, function () { delete lit[a]; delete lit[b]; arc = null; setStoryLabel(-1); });
    }
    var storyIdx = 0;
    function nextStoryNow() {
      var s = STORIES[storyIdx++ % STORIES.length];
      if (s.kind === 'rules') rulesStory(byAbbr(s.st));
      else transferStory(byAbbr(s.from), byAbbr(s.to));
    }

    var raf = 0, visible = false, nextRule = 0, nextStory = 0, skip = false;
    function frame(t) {
      if (introT0 < 0) introT0 = t;
      if (cw < 760 && t - introT0 > 1500 && (skip = !skip)) { raf = visible ? requestAnimationFrame(frame) : 0; return; }
      if (!nextStory) nextStory = t + 1700;
      if (t > nextStory) { nextStoryNow(); nextStory = t + STORY_EVERY; }
      if (t > introT0 + 1500) {
        if (t > nextRule) {
          var si = Math.floor(Math.random() * S.length);
          if (lit[si]) si = (si + 7) % S.length;
          waves.push({ si: si, t0: t, dur: 1400, kind: 'rule' });
          nextRule = t + 1800 + Math.random() * 1200;
        }
        if (twinkles.length < 70 && Math.random() < 0.6) twinkles.push({ i: Math.floor(Math.random() * n), t0: t, dur: 900 + Math.random() * 1100 });
      }
      for (var i = waves.length - 1; i >= 0; i--) if (t - waves[i].t0 > waves[i].dur + 2600) waves.splice(i, 1);
      for (var j = twinkles.length - 1; j >= 0; j--) if (t - twinkles[j].t0 > twinkles[j].dur) twinkles.splice(j, 1);
      for (var k2 = rings.length - 1; k2 >= 0; k2--) if (t - rings[k2].t0 > 1600) rings.splice(k2, 1);
      draw(t);
      raf = visible ? requestAnimationFrame(frame) : 0;
    }
    function start() { if (visible && !raf && !document.hidden) raf = requestAnimationFrame(frame); }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    new ResizeObserver(function () { layout(); if (!raf) draw(performance.now()); }).observe(canvas);
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; visible ? start() : stop(); }).observe(canvas);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });

    // Pointer: spotlight + state hover (desktop pointers only).
    if (matchMedia('(pointer: fine)').matches) {
      canvas.addEventListener('pointermove', function (e) {
        var r = canvas.getBoundingClientRect();
        pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
        var mx = (pointer.x - ox) / scale, my = (pointer.y - oy) / scale;
        var best = -1, bd = 14;
        for (var i = 0; i < n; i++) {
          var d = Math.abs(px[i] - mx) + Math.abs(py[i] - my);
          if (d < bd) { bd = d; best = i; }
        }
        var si = best >= 0 ? st[best] : -1;
        if (si !== hover) {
          hover = si;
          if (si >= 0) showLabel(si, S[si].name + ' · ' + S[si].counties + ' counties');
          else if (storyLabel) showLabel(storyLabel.si, storyLabel.text);
          else hideLabel();
        }
      }, { passive: true });
      canvas.addEventListener('pointerleave', function () {
        pointer = null;
        hover = -1;
        storyLabel ? showLabel(storyLabel.si, storyLabel.text) : hideLabel();
      });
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
