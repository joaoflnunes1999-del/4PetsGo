// 4PetsGo website: sticky header, scenes that play when they come into view (like the app's showcase pages).
(function () {
  var nav = document.querySelector('.nav');
  // The island gets small while the visitor scrolls down into the content, and opens again when they scroll up
  // (founder's request, 03/12/2026). On phones (fix of 03/12/2026): the width animates between its two real sizes
  // (never from the 1160 px limit, which looked like a pause then a jump), Safari's toolbar showing or hiding never
  // re-measures it, and a direction only counts after a real move of the finger, so momentum and the iOS bounce
  // never make it flicker.
  var compact = false;
  var ticking = false;
  var anchorY = window.scrollY; // where the current direction started
  var direction = 0;
  var lastY = window.scrollY;
  var lastWidth = 0;
  var TOP = 96; // always full near the top
  var MOVE = 28; // px of scrolling in one direction before the island changes
  function measure() {
    if (!nav) return;
    var width = window.innerWidth;
    if (width === lastWidth) return; // the toolbar only changes the height
    lastWidth = width;
    var container = nav.querySelector('.container');
    var right = nav.querySelector('.nav-right');
    if (!container || !right) return;
    var style = getComputedStyle(nav);
    var full = Math.min(1160, nav.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    nav.classList.add('measuring');
    var wasCompact = nav.classList.contains('compact');
    nav.classList.add('compact');
    var small = Math.ceil(right.scrollWidth + 34 + 6 + 16 + 4);
    if (!wasCompact) nav.classList.remove('compact');
    void container.offsetWidth; // apply the sizes without animating them
    nav.classList.remove('measuring');
    nav.style.setProperty('--island-full', Math.round(full) + 'px');
    nav.style.setProperty('--island-compact', Math.min(small, full) + 'px');
  }
  measure();
  window.addEventListener('resize', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { lastWidth = 0; measure(); });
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
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (nav) nav.classList.toggle('scrolled', y > 12);
    if (y <= TOP) {
      setCompact(false);
      anchorY = lastY = y;
      direction = 0;
      return;
    }
    if (y < 0 || y > max) return; // the iOS bounce at either end
    var d = y > lastY ? 1 : y < lastY ? -1 : 0;
    if (d === 0) return;
    // A turn: count from where the finger turned.
    if (d !== direction) {
      direction = d;
      anchorY = lastY;
    }
    lastY = y;
    if (Math.abs(y - anchorY) >= MOVE) setCompact(d > 0);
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

  // Plane of the pain section, passing over you from left to right (founder's requests, 03/12/2026).
  // A real overhead pass: the plane flies a straight line at constant speed; s is its distance along the track
  // (altitude 1). Seen from the ground its angle from the zenith is atan(s): far away it barely moves, overhead it
  // sweeps across, then it slows again as it recedes. Its apparent size goes as 1 / distance, and seen at a slant it
  // looks shorter along its length (foreshortening). Haze fades it at both ends. Paused off-screen and with reduced motion.
  var flight = document.querySelector('.flight');
  var plane = flight && flight.querySelector('.plane');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (plane && !reduce && 'requestAnimationFrame' in window) {
    var FLY = 8000, REST = 2400, RANGE = 2.4, visible = false, start = null, raf = 0;
    // Horizontal, from the left to the right (founder's request, 03/12/2026), at the height of the title and the dog;
    // both ends are off-screen, where the plane is small and hazed.
    var A = [-0.1, 0.45], B = [1.1, 0.45];
    var maxAngle = Math.atan(RANGE);
    var smooth = function (a, b, x) { var k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    var frame = function (now) {
      if (start === null) start = now;
      var e = (now - start) % (FLY + REST);
      if (e < FLY) {
        // The sky is the top of the section (title and dog), about one screen high: on a phone the section is much
        // taller and the moment right overhead must happen where the visitor is looking.
        var w = flight.clientWidth, h = Math.min(flight.clientHeight, Math.max(560, window.innerHeight * 1.05));
        var pw = plane.clientWidth, ph = plane.clientHeight;
        var t = e / FLY;
        var s = (t * 2 - 1) * RANGE; // constant speed along the track
        var dist = Math.sqrt(1 + s * s);
        var angle = Math.atan(s); // from the zenith
        var u = 0.5 + angle / (2 * maxAngle); // where it is on the sky, 0 → 1
        var x = (A[0] + (B[0] - A[0]) * u) * w;
        var y = (A[1] + (B[1] - A[1]) * u) * h;
        // The picture's nose points 29.4° above the horizon: turn it onto the track.
        var heading = Math.atan2((B[1] - A[1]) * h, (B[0] - A[0]) * w) * 180 / Math.PI + 29.4;
        var size = 1 / dist; // 1 right overhead
        // It comes in clear (no clouds), and fades away into the distance at the end.
        var haze = smooth(0, 0.12, t) * (1 - smooth(0.74, 0.97, t));
        plane.style.opacity = String((haze * (0.55 + 0.45 * size)).toFixed(3));
        plane.style.transform = 'translate3d(' + (x - pw / 2).toFixed(1) + 'px,' + (y - ph / 2).toFixed(1) + 'px,0) rotate(' +
          heading.toFixed(2) + 'deg) scale(' + size.toFixed(3) + ')';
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
