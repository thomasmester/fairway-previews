// Deal jacket scroll scene, ported from web/src/scripts/dealjacket.ts (redesign, branch rediseno-astro).
// Section "Your Titling Workflow, Automated": on desktop with motion allowed, the section is pinned and
// scrolling advances a scrubbed story in four steps, one per workflow card (the active card is highlighted):
//   1 documents arrive, the checklist builds · 2 AI audit catches a VIN mismatch, it gets corrected
//   3 the title application fills itself · 4 follow-up for a missing document, DMV-ready packet
// Mobile / tablet keep the original image; reduced motion shows the stage's static composition.
// Uses the site's own GSAP 3.11.3 + ScrollTrigger (globals) and TextPlugin 3.11.3.
(function () {
  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger, TextPlugin = window.TextPlugin;
  var section = document.querySelector('[data-fw-dj]');
  if (!gsap || !ScrollTrigger || !TextPlugin || !section) return;
  gsap.registerPlugin(ScrollTrigger, TextPlugin);

  var el = section.querySelector('.fw-dj');
  var layoutEl = section.querySelector('.split_layout') || section;
  var q = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };
  var one = function (s) { return el.querySelector(s); };
  var steps = Array.prototype.slice.call(section.querySelectorAll('[data-fw-step]'));
  var titles = steps.map(function (s) { var h = s.querySelector('h3'); return h ? h.textContent.trim() : ''; });
  var caption = one('[data-caption]');
  var bar = one('.fw-dj__progress i');
  var docsBox = one('.fw-dj__docs');
  var papers = q('[data-paper]');
  var beam = one('[data-beam]');
  var checkPanel = one('[data-panel="check"]');
  var rowBoxes = q('[data-check] .fw-mbox');
  var rowTicks = q('[data-check] .fw-mbox svg');
  var flag = one('[data-flag]');
  var flagChip = one('[data-flag-chip]');
  var flagText = one('[data-flag-text]');
  var badField = one('.fw-paper--bad [data-field]');
  var vinPapers = q('.fw-paper--vin');
  var formPanel = one('[data-panel="form"]');
  var typed = q('[data-type]');
  var msgs = q('[data-msgs] .fw-mmsg');
  var packet = one('[data-packet]');
  var stamp = one('[data-stamp]');
  var original = {
    bad: badField.innerHTML, chip: flagChip.textContent, chipClass: flagChip.className, flag: flagText.innerHTML,
  };

  var navH = function () { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fw-nav-h')) || 0; };
  var setActive = function (i) {
    steps.forEach(function (s, j) { s.classList.toggle('is-active', j === i); });
    caption.textContent = 'Step ' + (i + 1) + ' of ' + steps.length + ': ' + titles[i];
  };

  function build() {
    el.classList.add('is-live');
    section.classList.add('fw-dj-live');
    setActive(0);

    // Initial stage: everything that later animates "in" starts hidden.
    gsap.set(papers, { y: 80, autoAlpha: 0 });
    gsap.set([checkPanel, formPanel], { x: 40, autoAlpha: 0 });
    gsap.set(flag, { y: 14, scale: 0.94, autoAlpha: 0 });
    gsap.set(msgs.concat(packet), { y: 12, autoAlpha: 0 });
    gsap.set(stamp, { scale: 0.6, autoAlpha: 0 });
    gsap.set(beam, { autoAlpha: 0 });
    typed.forEach(function (f) { f.textContent = ''; });

    // Each step is its own sub-timeline squeezed to duration 1, so step i owns progress [i/4, (i+1)/4].
    var parts = [];
    var sub = function () { var t = gsap.timeline({ defaults: { ease: 'power2.out', duration: 0.5 } }); parts.push(t); return t; };

    // 1 — documents arrive, the checklist builds
    sub()
      .to(papers, { y: 0, autoAlpha: 1, stagger: 0.08 })
      .to(checkPanel, { x: 0, autoAlpha: 1 }, '<0.2')
      .to(rowBoxes, { backgroundColor: '#3fb68b', boxShadow: 'none', stagger: 0.12, duration: 0.15 })
      .to(rowTicks, { opacity: 1, scale: 1, stagger: 0.12, duration: 0.15 }, '<');

    // 2 — scan, catch the VIN mismatch, correct it
    sub()
      .fromTo(beam, { y: -40, autoAlpha: 0 }, { y: function () { return docsBox.clientHeight; }, autoAlpha: 1, duration: 1, ease: 'none', immediateRender: false })
      .to(beam, { autoAlpha: 0, duration: 0.1 })
      .to(vinPapers, { x: 14, scale: 1.04, zIndex: 2, stagger: 0.05, duration: 0.3 })
      .to(badField, { backgroundColor: '#fdf0dc', color: '#9a5b0b', boxShadow: '0 0 0 2px #e9a23b', duration: 0.2 }, '<')
      .to(flag, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35 })
      .to(badField, { text: 'VIN …123456', backgroundColor: '#e3f5ec', color: '#16754f', boxShadow: '0 0 0 2px #3fb68b', duration: 0.4 }, '+=0.4')
      .to(flagChip, { text: 'VIN match', backgroundColor: '#eef9f3', borderColor: '#bfe6d0', color: '#16754f', duration: 0.3 }, '<')
      .to(flagText, { text: 'Corrected insurance card uploaded and re-checked.', duration: 0.5 }, '<')
      .to(vinPapers, { x: 0, scale: 1, zIndex: 0, duration: 0.3 }, '+=0.2');

    // 3 — the right form, filled from the documents
    var t3 = sub()
      .to([flag, checkPanel], { autoAlpha: 0, x: 30, duration: 0.35 })
      .to(formPanel, { x: 0, autoAlpha: 1, duration: 0.4 }, '<0.15');
    typed.forEach(function (f) { t3.to(f, { text: f.getAttribute('data-type'), duration: 0.45, ease: 'none' }); });

    // 4 — chase the missing document, assemble the packet
    sub()
      .to(msgs[0], { autoAlpha: 1, y: 0 })
      .to(msgs[1], { autoAlpha: 1, y: 0 }, '+=0.25')
      .to(formPanel, { autoAlpha: 0, x: 30, duration: 0.35 }, '+=0.2')
      .to(papers, { y: function (i) { return -i * docsBox.clientHeight * 0.115; }, rotate: 0, duration: 0.6, ease: 'power3.inOut' }, '<')
      .to(msgs, { autoAlpha: 0, duration: 0.3 }, '<0.2')
      .to(packet, { autoAlpha: 1, y: 0, duration: 0.35 })
      .to(stamp, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' });

    // The whole section is pinned (its ancestors carry the site's load-in transform, so an inner element
    // can't be position:fixed); the cards + stage row is centered on screen while the story plays.
    var master = gsap.timeline({
      scrollTrigger: {
        trigger: layoutEl,
        pin: section,
        // Centered in the space below the sticky navbar (--fw-nav-h, set by fw/nav.js).
        start: function () { var h = navH(); return 'center ' + Math.round(h + (innerHeight - h) / 2) + 'px'; },
        end: '+=210%', // ~2 screens of scroll for the 4 steps (was 320%; shortened after review)
        scrub: 0.25,
        refreshPriority: 1, // created after the site's own triggers but sits above them on the page
        onUpdate: function (self) {
          setActive(Math.min(steps.length - 1, Math.floor(self.progress * steps.length)));
          bar.style.transform = 'scaleX(' + self.progress + ')';
        },
      },
    });
    parts.forEach(function (p) { master.add(p.duration(1)); });
    ScrollTrigger.refresh();
    if (document.fonts) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });

    return function cleanup() {
      el.classList.remove('is-live');
      section.classList.remove('fw-dj-live');
      steps.forEach(function (s) { s.classList.remove('is-active'); });
      typed.forEach(function (f) { f.textContent = f.getAttribute('data-type'); });
      badField.innerHTML = original.bad;
      flagChip.textContent = original.chip;
      flagChip.className = original.chipClass;
      flagText.innerHTML = original.flag;
    };
  }

  gsap.matchMedia().add('(min-width: 992px) and (prefers-reduced-motion: no-preference)', build);
})();
