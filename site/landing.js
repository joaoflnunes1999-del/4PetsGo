// 4PetsGo website: sticky header, scenes that play when they come into view (like the app's showcase pages).
(function () {
  var nav = document.querySelector('.nav');
  // The island gets small while the visitor scrolls down into the content, and opens again as soon as they scroll
  // up (founder's request, 03/12/2026). A few pixels of jitter never toggle it; at the top it is always full.
  var lastY = window.scrollY;
  var compact = false;
  var ticking = false;
  // Width of the small island: exactly the logo, the globe and the buttons in this language, measured once their
  // small size is known (they keep their size class, so the full-size width is measured and scaled down a little).
  function measureCompact() {
    if (!nav) return;
    var right = nav.querySelector('.nav-right');
    var logo = nav.querySelector('.brand img');
    if (!right || !logo) return;
    var wasCompact = nav.classList.contains('compact');
    nav.classList.add('compact', 'measuring');
    var width = right.scrollWidth + 34 + 6 + 16 + 4;
    if (!wasCompact) nav.classList.remove('compact');
    nav.classList.remove('measuring');
    nav.style.setProperty('--island-compact', Math.ceil(width) + 'px');
  }
  measureCompact();
  window.addEventListener('resize', measureCompact);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureCompact);
  function setCompact(on) {
    if (on === compact || !nav) return;
    compact = on;
    nav.classList.toggle('compact', on);
    if (on) {
      var menu = nav.querySelector('.lang-menu[open]');
      if (menu) menu.removeAttribute('open');
    }
  }
  function update() {
    ticking = false;
    var y = window.scrollY;
    if (nav) nav.classList.toggle('scrolled', y > 12);
    if (y < 120) {
      setCompact(false);
      lastY = y;
      return;
    }
    var delta = y - lastY;
    if (Math.abs(delta) < 8) return;
    setCompact(delta > 0);
    lastY = y;
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }
  update();
  window.addEventListener('scroll', onScroll, { passive: true });

  var targets = document.querySelectorAll('.reveal, [data-scene]');
  if (!('IntersectionObserver' in window)) {
    targets.forEach(function (el) { el.classList.add('in'); });
    return;
  }
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.25, rootMargin: '0px 0px -40px 0px' }
  );
  targets.forEach(function (el) { io.observe(el); });

  // Plane of the pain section: a smooth take-off along a cubic Bézier, heading follows the tangent,
  // eased speed, gentle bank and scale, then it fades into the hero circle. Paused off-screen and with reduced motion.
  var flight = document.querySelector('.flight');
  var plane = flight && flight.querySelector('.plane');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (plane && !reduce && 'requestAnimationFrame' in window) {
    var P = [[0.02, 0.6], [0.24, 0.56], [0.4, 0.14], [0.7, -0.06]];
    var FLY = 8200, REST = 1800, visible = false, start = null, raf = 0;
    var bez = function (t, i) {
      var u = 1 - t;
      return u * u * u * P[0][i] + 3 * u * u * t * P[1][i] + 3 * u * t * t * P[2][i] + t * t * t * P[3][i];
    };
    var dbez = function (t, i) {
      var u = 1 - t;
      return 3 * u * u * (P[1][i] - P[0][i]) + 6 * u * t * (P[2][i] - P[1][i]) + 3 * t * t * (P[3][i] - P[2][i]);
    };
    // Take-off: it rolls slowly, accelerates hard, then climbs at a steady speed.
    var ease = function (t) { return t < 0.55 ? 1.45 * t * t : Math.min(1, 0.44 + (t - 0.55) * 1.24); };
    var smooth = function (a, b, x) { var k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    var frame = function (now) {
      if (start === null) start = now;
      var e = (now - start) % (FLY + REST);
      var w = flight.clientWidth, h = flight.clientHeight, pw = plane.clientWidth;
      if (e < FLY) {
        var t = ease(e / FLY);
        var x = bez(t, 0) * w, y = bez(t, 1) * h;
        var angle = Math.atan2(dbez(t, 1) * h, dbez(t, 0) * w) * 180 / Math.PI + 90;
        var scale = 0.78 + 0.32 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.35 * smooth(0.7, 1, t);
        var bank = Math.sin(t * Math.PI * 2) * 6;
        plane.style.opacity = String(0.9 * smooth(0, 0.07, t) * (1 - smooth(0.7, 0.97, t)));
        plane.style.transform = 'translate3d(' + (x - pw / 2).toFixed(1) + 'px,' + (y - pw / 2).toFixed(1) + 'px,0) rotate(' +
          (angle + bank).toFixed(2) + 'deg) scale(' + scale.toFixed(3) + ')';
      } else {
        plane.style.opacity = '0';
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    var section = flight.parentElement;
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    }, { threshold: 0.05 }).observe(section);
  }

  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
  // Phone mock-ups show the visitor's own time, like their phone (24 h or 12 h as their system), every minute.
  var clocks = document.querySelectorAll('[data-clock]');
  if (clocks.length) {
    var h12 = false;
    try {
      var o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
      h12 = o.hourCycle ? o.hourCycle === 'h12' || o.hourCycle === 'h11' : !!o.hour12;
    } catch (e) {}
    var tick = function () {
      var d = new Date();
      var h = d.getHours();
      if (h12) h = h % 12 || 12;
      var mm = String(d.getMinutes()).padStart(2, '0');
      // Digits only: the colon gets its own span to sit centred, as on the iPhone.
      for (var i = 0; i < clocks.length; i++) clocks[i].innerHTML = h + '<span class="colon">:</span>' + mm;
      setTimeout(tick, 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 50);
    };
    tick();
  }
  // Language menu: closes on a click outside or on Escape.
  var langMenu = document.querySelector('.lang-menu');
  if (langMenu) {
    document.addEventListener('click', function (e) { if (langMenu.open && !langMenu.contains(e.target)) langMenu.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && langMenu.open) { langMenu.open = false; langMenu.querySelector('summary').focus(); } });
  }
})();
