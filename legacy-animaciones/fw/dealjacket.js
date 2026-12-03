// Deal jacket scene for "Your Titling Workflow, Automated" (classic home, desktop).
// Plays on its own in a loop while the section is on screen, no scrolling needed. Four steps, one per
// workflow card (the active card is highlighted):
//   1 documents arrive, the checklist ticks   2 the audit catches a VIN mismatch, it gets corrected
//   3 the title application is filled          4 a missing document is chased, the packet is ready
// A Pause button stops it (WCAG 2.2.2). Mobile / tablet keep the original image; reduced motion shows
// the stage's static composition. Uses the site's own GSAP 3.11.3 + ScrollTrigger.
(function () {
  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  var section = document.querySelector('[data-fw-dj]');
  if (!gsap || !ScrollTrigger || !section) return;
  gsap.registerPlugin(ScrollTrigger);

  var el = section.querySelector('.fw-dj');
  var all = function (s, root) { return Array.prototype.slice.call((root || el).querySelectorAll(s)); };
  var one = function (s) { return el.querySelector(s); };
  var steps = all('[data-fw-step]', section);
  var titles = steps.map(function (s) { var h = s.querySelector('h3'); return h ? h.textContent.trim() : ''; });
  var caption = one('[data-caption]');
  var pauseBtn = section.querySelector('[data-dj-pause]');
  var docsBox = one('.fw-dj__docs');
  var papers = all('[data-paper]');
  var beam = one('[data-beam]');
  var checkPanel = one('[data-panel="check"]');
  var rowBoxes = all('[data-check] .fw-mbox');
  var rowTicks = all('[data-check] .fw-mbox svg');
  var flag = one('[data-flag]');
  var flagChip = one('[data-flag-chip]');
  var flagText = one('[data-flag-text]');
  var badField = one('.fw-paper--bad [data-field]');
  var formPanel = one('[data-panel="form"]');
  var fields = all('[data-field-row]');
  var msgs = all('[data-msgs] .fw-mmsg');
  var packet = one('[data-packet]');
  var stamp = one('[data-stamp]');
  var original = { bad: badField.innerHTML, chip: flagChip.textContent, chipClass: flagChip.className, flag: flagText.innerHTML };

  function setActive(i) {
    steps.forEach(function (s, j) { s.classList.toggle('is-active', j === i); });
    caption.textContent = 'Step ' + (i + 1) + ' of ' + steps.length + ': ' + titles[i];
  }
  // VIN mismatch states (text and colors swap through classes, no tweened text).
  function vin(state) {
    badField.classList.toggle('is-bad', state === 'bad');
    badField.classList.toggle('is-ok', state === 'ok');
    if (state === 'ok') {
      badField.textContent = 'VIN …123456';
      flagChip.textContent = 'VIN match';
      flagChip.className = 'fw-mchip fw-mchip--ok';
      flagText.textContent = 'Corrected insurance card uploaded and re-checked.';
    } else {
      badField.innerHTML = original.bad;
      flagChip.textContent = original.chip;
      flagChip.className = original.chipClass;
      flagText.innerHTML = original.flag;
    }
  }

  function build() {
    el.classList.add('is-live');
    section.classList.add('fw-dj-live');
    pauseBtn.hidden = false;
    setActive(0);

    var tl = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: 'power2.out', duration: 0.5 } });

    // 1 — documents arrive, the checklist ticks (0 – 3.4 s)
    tl.call(function () { vin('none'); setActive(0); }, [], 0)
      .fromTo(papers, { y: 60, autoAlpha: 0, rotate: function (i) { return (i - 2.5) * 0.8; } }, { y: 0, autoAlpha: 1, stagger: 0.08 }, 0.1)
      .fromTo(checkPanel, { x: 30, autoAlpha: 0 }, { x: 0, autoAlpha: 1 }, 0.4)
      .fromTo(rowBoxes, { backgroundColor: 'rgba(0,0,0,0)', boxShadow: 'inset 0 0 0 1.5px rgba(19,37,60,0.25)' }, { backgroundColor: '#3fb68b', boxShadow: 'inset 0 0 0 0px rgba(19,37,60,0)', stagger: 0.28, duration: 0.2 }, 1.1)
      .fromTo(rowTicks, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, stagger: 0.28, duration: 0.2 }, 1.1);

    // 2 — the audit scans, flags the VIN mismatch, the corrected card clears it (3.4 – 7.6 s)
    tl.call(setActive, [1], 3.4)
      .fromTo(beam, { y: -40, autoAlpha: 0 }, { y: function () { return docsBox.clientHeight; }, autoAlpha: 1, duration: 1.1, ease: 'none' }, 3.5)
      .to(beam, { autoAlpha: 0, duration: 0.15 }, 4.6)
      .call(vin, ['bad'], 4.6)
      .fromTo(flag, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4 }, 4.7)
      .call(vin, ['ok'], 6.1);

    // 3 — the right form, filled from the documents (7.6 – 10.6 s)
    tl.call(setActive, [2], 7.6)
      .to([flag, checkPanel], { autoAlpha: 0, x: 24, duration: 0.35 }, 7.6)
      .fromTo(formPanel, { x: 30, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.45 }, 7.8)
      .fromTo(fields, { y: 6, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.22, duration: 0.35 }, 8.2);

    // 4 — chase the missing document, the packet is ready (10.6 – 15.4 s)
    tl.call(setActive, [3], 10.6)
      .fromTo(msgs[0], { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1 }, 10.7)
      .fromTo(msgs[1], { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1 }, 11.4)
      .to([formPanel].concat(msgs), { autoAlpha: 0, duration: 0.35 }, 12.4)
      .to(papers, { y: function (i) { return -i * docsBox.clientHeight * 0.115; }, rotate: 0, duration: 0.6, ease: 'power3.inOut' }, 12.4)
      .fromTo(packet, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.35 }, 13.0)
      .fromTo(stamp, { scale: 0.7, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, ease: 'back.out(2)' }, 13.3)
      // fade out before the loop starts again
      .to([packet, stamp].concat(papers), { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, 15.4)
      .set({}, {}, 16);

    var userPaused = false;
    var onPause = function () {
      userPaused = !userPaused;
      userPaused ? tl.pause() : tl.play();
      pauseBtn.textContent = userPaused ? 'Play' : 'Pause';
      pauseBtn.setAttribute('aria-pressed', String(userPaused));
      pauseBtn.setAttribute('aria-label', userPaused ? 'Play workflow animation' : 'Pause workflow animation');
    };
    pauseBtn.addEventListener('click', onPause);

    // Plays only while the section is on screen.
    ScrollTrigger.create({
      trigger: section.querySelector('.split_image'),
      start: 'top 85%',
      end: 'bottom 15%',
      onToggle: function (s) { s.isActive && !userPaused ? tl.play() : tl.pause(); },
    });

    return function cleanup() {
      pauseBtn.removeEventListener('click', onPause);
      pauseBtn.hidden = true;
      el.classList.remove('is-live');
      section.classList.remove('fw-dj-live');
      steps.forEach(function (s) { s.classList.remove('is-active'); });
      vin('none');
    };
  }

  gsap.matchMedia().add('(min-width: 992px) and (prefers-reduced-motion: no-preference)', build);
})();
