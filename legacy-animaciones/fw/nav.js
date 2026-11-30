// Sticky navbar: compacts once the page scrolls (see fw/nav.css) and publishes its compact height as
// --fw-nav-h (used for anchor offsets and to center the deal jacket scene below the bar).
(function () {
  var nav = document.querySelector('.nav_component');
  if (!nav) return;
  var root = document.documentElement;
  var small = matchMedia('(max-width: 767px)');

  function publishHeight() {
    var cs = getComputedStyle(nav);
    var rem = parseFloat(getComputedStyle(root).fontSize) || 16;
    var pad = small.matches ? 0.5 : 0.6; // compact padding, top and bottom (fw/nav.css)
    var content = nav.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    root.style.setProperty('--fw-nav-h', Math.round(content + pad * 2 * rem) + 'px');
  }

  var compact = false;
  function update() {
    var c = window.scrollY > 10;
    if (c === compact) return;
    compact = c;
    root.classList.toggle('fw-nav-compact', c);
  }

  // In-page demo forms (Texas): scroll so the form sits just below the bar, then focus its first field.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-fw-goto]');
    if (!a) return;
    var target = document.querySelector(a.getAttribute('data-fw-goto'));
    if (!target) return;
    e.preventDefault();
    var h = parseFloat(getComputedStyle(root).getPropertyValue('--fw-nav-h')) || 0;
    window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - h - 24, behavior: 'instant' });
    var input = target.querySelector('input, select, textarea');
    if (input) input.focus({ preventScroll: true });
  });

  publishHeight();
  update();
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', publishHeight);
})();
