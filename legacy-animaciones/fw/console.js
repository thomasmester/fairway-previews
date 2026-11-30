// Hero "Deal jacket audit" console, ported from web/src/scripts/console.ts (redesign, branch rediseno-astro).
// A looping audit: the deal jacket's documents arrive, a scan reads them, the AI audit checks tick one by one,
// a VIN mismatch is flagged, then corrected, and the transaction is ready to submit.
// The HTML already shows the final "Ready to submit" state: that's what reduced-motion and no-JS visitors see.
// Plays only while on screen; the Pause button stops it (WCAG 2.2.2). Uses the site's GSAP 3.11.3 + ScrollTrigger.
(function () {
  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  var el = document.querySelector('[data-fw-console]');
  if (!gsap || !ScrollTrigger || !el) return;
  var pauseBtn = el.querySelector('[data-pause]');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pauseBtn.hidden = true; return; }
  gsap.registerPlugin(ScrollTrigger);

  var all = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };
  var chip = el.querySelector('[data-chip]');
  var docs = all('[data-doc]');
  var beam = el.querySelector('[data-beam]');
  var checks = all('[data-check]');
  var result = el.querySelector('[data-result]');
  var foot = el.querySelector('[data-foot]');
  var docsBox = beam.parentElement;

  var setChip = function (cls, text) { chip.className = 'fw-chip ' + cls; chip.textContent = text; };
  var setCheck = function (c, state) {
    c.classList.toggle('is-done', state === 'done');
    c.classList.toggle('is-flag', state === 'flag');
    c.querySelector('.fw-check__state').textContent =
      state === 'pending' ? 'queued' : state === 'flag' ? c.getAttribute('data-flag') : c.getAttribute('data-done');
  };
  var reset = function () {
    setChip('fw-chip--run', 'Auditing');
    checks.forEach(function (c) { setCheck(c, 'pending'); });
    result.hidden = true;
    foot.textContent = 'Reading 7 pages against state and county rules…';
  };

  var tl = gsap.timeline({ repeat: -1, repeatDelay: 2.4, paused: true, defaults: { ease: 'power3.out' } });
  tl.call(reset)
    .fromTo(docs, { autoAlpha: 0, x: -14 }, { autoAlpha: 1, x: 0, duration: 0.5, stagger: 0.07, immediateRender: false })
    .fromTo(beam, { y: -56, autoAlpha: 0 }, { y: function () { return docsBox.clientHeight; }, autoAlpha: 1, duration: 1.5, ease: 'none', repeat: 1, immediateRender: false }, '-=0.2')
    .set(beam, { autoAlpha: 0 });
  checks.forEach(function (c, i) {
    tl.call(function () { setCheck(c, c.getAttribute('data-flag') ? 'flag' : 'done'); }, [], 1.2 + i * 0.42);
    tl.fromTo(c, { backgroundColor: 'rgba(142,168,212,0.16)' }, { backgroundColor: 'rgba(142,168,212,0)', duration: 0.6, immediateRender: false }, 1.2 + i * 0.42);
  });
  tl.call(function () {
    result.hidden = false;
    setChip('fw-chip--warn', '1 issue flagged');
    foot.textContent = 'Clerk reviews the flag and uploads the corrected card';
  })
    .fromTo(result, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, immediateRender: false })
    .to(result, { autoAlpha: 0, y: -6, duration: 0.35 }, '+=2.2')
    .call(function () {
      result.hidden = true;
      checks.forEach(function (c) { if (c.getAttribute('data-flag')) setCheck(c, 'done'); });
      setChip('fw-chip--ok', 'Ready to submit');
      foot.textContent = 'All checks passed. Paperwork checked in under 2 minutes.';
    })
    .fromTo(chip, { scale: 0.85 }, { scale: 1, duration: 0.5, ease: 'back.out(2.5)', immediateRender: false });

  var userPaused = false;
  pauseBtn.hidden = false;
  pauseBtn.addEventListener('click', function () {
    userPaused = !userPaused;
    userPaused ? tl.pause() : tl.play();
    pauseBtn.textContent = userPaused ? 'Play' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', String(userPaused));
    pauseBtn.setAttribute('aria-label', userPaused ? 'Play audit animation' : 'Pause audit animation');
  });

  ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: function (s) { s.isActive && !userPaused ? tl.play() : tl.pause(); },
  });
})();
