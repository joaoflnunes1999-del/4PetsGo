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

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Boarding pass of the pain section (founder's choice of 17/12/2026): printed when it comes into view, its fields flip
  // like a departure board (always showing letters, never blank: founder's request of 19/12/2026), then the CSS stamps « Sans lui » and tears off the stub. On a mouse, it tilts a little
  // towards the pointer. With reduced motion or without script: shown as it ends.
  var pass = document.querySelector('[data-pass]');
  // The date of the boarding pass is always today, in the page's language (founder's request of 19/12/2026).
  var today = pass && pass.querySelector('[data-today]');
  if (today && window.Intl) {
    today.textContent = new Intl.DateTimeFormat(document.documentElement.lang || 'fr', { day: 'numeric', month: 'short' }).format(new Date());
  }
  if (pass && !reduce && 'IntersectionObserver' in window && 'requestAnimationFrame' in window) {
    pass.classList.add('armed');
    var flaps = Array.prototype.slice.call(pass.querySelectorAll('[data-flap]'));
    var UP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', DIGITS = '0123456789';
    var flip = function () {
      var jobs = flaps.map(function (el, n) {
        var text = el.textContent;
        el.setAttribute('aria-label', text);
        el.style.minWidth = el.getBoundingClientRect().width + 'px';
        return { el: el, text: text, at: 400 + n * 150 };
      });
      var t0 = null, last = 0;
      var tick = function (now) {
        if (t0 === null) t0 = now;
        var e = now - t0, busy = false;
        if (now - last >= 55) {
          last = now;
          jobs.forEach(function (j) {
            var out = '';
            for (var i = 0; i < j.text.length; i++) {
              var ch = j.text.charAt(i), settle = j.at + 260 + i * 28;
              if (e >= settle || !/[A-Za-zÀ-ÿ0-9]/.test(ch)) { out += ch; continue; }
              busy = true;
              var set = /[0-9]/.test(ch) ? DIGITS : UP, r = set.charAt(Math.floor(Math.random() * set.length));
              out += ch === ch.toLowerCase() && ch !== ch.toUpperCase() ? r.toLowerCase() : r;
            }
            j.el.textContent = out;
          });
        } else busy = true;
        if (busy) requestAnimationFrame(tick);
        else jobs.forEach(function (j) { j.el.textContent = j.text; j.el.style.minWidth = ''; });
      };
      requestAnimationFrame(tick);
    };
    var seen = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      seen.disconnect();
      pass.classList.add('go');
      flip();
    }, { threshold: 0.45 });
    seen.observe(pass);
    if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var card = pass.querySelector('.pass-card');
      pass.addEventListener('pointermove', function (ev) {
        if (!pass.classList.contains('go')) return;
        var r = card.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        card.style.transition = 'transform 0.25s ease-out';
        pass.style.setProperty('--ry', (x * 6).toFixed(2) + 'deg');
        pass.style.setProperty('--rx', (-y * 5).toFixed(2) + 'deg');
      });
      pass.addEventListener('pointerleave', function () {
        card.style.transition = 'transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
        pass.style.setProperty('--ry', '0deg');
        pass.style.setProperty('--rx', '0deg');
      });
    }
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
  // A language picked in the menu is kept for a year: the site no longer chooses one from the visitor's place
  // (Cloudflare Worker, --geo=site), and the app links already carry it (?lang=).
  var items = document.querySelectorAll('.lang-menu a[lang]');
  for (var k = 0; k < items.length; k++) {
    items[k].addEventListener('click', function (e) {
      document.cookie = 'lang=' + e.currentTarget.getAttribute('lang') + '; Path=/; Max-Age=31536000; SameSite=Lax; Secure';
    });
  }
})();

// The menu marks the section being read (founder's request, 05/12/2026).
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a[href^="#"]'));
  if (!links.length || !('IntersectionObserver' in window)) return;
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
  var visible = {};
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting ? e.intersectionRatio : 0; });
    var best = null, ratio = 0;
    Object.keys(visible).forEach(function (id) { if (visible[id] > ratio) { ratio = visible[id]; best = id; } });
    links.forEach(function (a) { a.classList.toggle('active', !!best && a === byId[best]); });
  }, { rootMargin: '-35% 0px -50% 0px', threshold: [0, 0.01, 0.25, 0.5, 1] });
  Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
})();

// Services deck (17/12/2026): one card in front, the two others behind it; pills, a touch on a card behind, a swipe
// or the arrow keys turn another one to the front. The deck's height follows its tallest card.
(function () {
  var grid = document.querySelector('.svc-grid');
  var pills = Array.prototype.slice.call(document.querySelectorAll('.svc-pill'));
  if (!grid || pills.length !== 3) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.svc-card'));
  var active = 0;
  grid.classList.add('deck');
  var tabs = pills[0].parentNode;
  tabs.setAttribute('role', 'tablist');
  tabs.classList.add('deck-tabs');
  function show(i) {
    active = (i + 3) % 3;
    cards.forEach(function (c, k) {
      var pos = ((k - active + 4) % 3) - 1;
      c.setAttribute('data-pos', String(pos));
      c.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
      Array.prototype.forEach.call(c.querySelectorAll('a, button'), function (el) { el.tabIndex = pos === 0 ? 0 : -1; });
    });
    pills.forEach(function (p, k) { p.setAttribute('role', 'tab'); p.setAttribute('aria-selected', k === active ? 'true' : 'false'); p.tabIndex = k === active ? 0 : -1; });
  }
  function fit() {
    var h = 0;
    cards.forEach(function (c) { h = Math.max(h, c.offsetHeight); });
    grid.style.height = h + 'px';
  }
  pills.forEach(function (p, k) { p.addEventListener('click', function () { show(k); }); });
  tabs.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); show(active + (e.key === 'ArrowRight' ? 1 : -1)); pills[active].focus();
  });
  cards.forEach(function (c, k) { c.addEventListener('click', function () { if (k !== active) show(k); }); });
  var x0 = null, y0 = 0;
  grid.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
  grid.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(active + (dx < 0 ? 1 : -1));
  });
  show(0); fit();
  window.addEventListener('resize', fit);
  Array.prototype.forEach.call(grid.querySelectorAll('img'), function (img) { if (!img.complete) img.addEventListener('load', fit); });
})();

// Trust, price and news (17/12/2026): one tab at a time. The active tab fills in 7 s and the next one follows, only
// while the section is on screen, until the visitor chooses a tab. Each phone's scene plays again when shown.
(function () {
  var tour = document.querySelector('.tour');
  if (!tour) return;
  var tabs = Array.prototype.slice.call(tour.querySelectorAll('.tour-tab'));
  var panes = Array.prototype.slice.call(tour.querySelectorAll('.tour-pane'));
  var visuals = Array.prototype.slice.call(tour.querySelectorAll('.tour-visuals > .visual'));
  if (tabs.length !== 3 || panes.length !== 3 || visuals.length !== 3) return;
  tour.classList.add('js-tour');
  tabs[0].parentNode.setAttribute('role', 'tablist');
  var active = 0;
  function show(i, replay) {
    active = (i + 3) % 3;
    tabs.forEach(function (t, k) { t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', k === active ? 'true' : 'false'); t.tabIndex = k === active ? 0 : -1; });
    panes.forEach(function (p, k) { p.classList.toggle('on', k === active); p.setAttribute('role', 'tabpanel'); });
    visuals.forEach(function (v, k) {
      v.classList.toggle('on', k === active);
      v.setAttribute('data-pos', String(((k - active + 4) % 3) - 1));
      v.setAttribute('aria-hidden', k === active ? 'false' : 'true');
      if (k === active && replay) { v.classList.remove('in'); void v.offsetWidth; v.classList.add('in'); }
    });
  }
  function stop() { tour.classList.remove('auto'); }
  tabs.forEach(function (t, k) { t.addEventListener('click', function () { stop(); show(k, true); }); });
  // A phone peeking out behind is a button too, and a swipe on the phones turns the deck.
  var deck = visuals[0].parentNode, x0 = null, swiped = false;
  visuals.forEach(function (v, k) { v.addEventListener('click', function () { if (swiped) { swiped = false; return; } if (k !== active) { stop(); show(k, true); } }); });
  deck.addEventListener('pointerdown', function (e) { x0 = e.clientX; swiped = false; });
  deck.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; stop(); show(active + (dx < 0 ? 1 : -1), true); }
  });
  deck.addEventListener('pointercancel', function () { x0 = null; });
  tabs[0].parentNode.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); stop(); show(active + (e.key === 'ArrowRight' ? 1 : -1), true); tabs[active].focus();
  });
  tabs.forEach(function (t, k) {
    t.querySelector('i').addEventListener('animationend', function () { if (tour.classList.contains('auto') && k === active) show(active + 1, true); });
  });
  show(0, false);
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
  tour.classList.add('auto', 'paused');
  new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { tour.classList.toggle('paused', !e.isIntersecting); });
  }, { threshold: 0.4 }).observe(tour);
})();

// Scroll cue: shown 1.2 s after load when the visitor is still at the top; gone for good at the first scroll.
(function () {
  var cue = document.querySelector('.scroll-cue');
  if (!cue) return;
  var done = false;
  function hide() { if (done) return; done = true; cue.classList.add('gone'); cue.classList.remove('show');
    window.removeEventListener('scroll', onScroll); setTimeout(function () { cue.style.display = 'none'; }, 700); }
  function onScroll() { if (window.scrollY > 40) hide(); }
  if (window.scrollY > 40 || location.hash) { cue.style.display = 'none'; return; }
  window.addEventListener('scroll', onScroll, { passive: true });
  setTimeout(function () { if (!done && window.scrollY <= 40) cue.classList.add('show'); }, 1200);
  cue.addEventListener('click', function (e) {
    var t = document.getElementById('douleur'); if (!t) return;
    e.preventDefault();
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 70, behavior: reduce ? 'auto' : 'smooth' });
    hide();
  });
})();

// Pet Sitters (founder's choice D with the path of B, 17/12/2026): a deck of four cards, like the services deck; pills,
// a touch on a card behind, a swipe or the arrow keys bring another to the front. Each time the Paw Points card comes
// to the front (and the first time it is shown in view), the Pet Sitter walks from Beginner to just past Advanced, the
// line follows, each level lights up as it is passed and a Paw Point coin pops. Without script: the cards in a row and
// the path's end state; with "reduce motion": no walk.
(function () {
  var deck = document.querySelector('[data-sit-deck]');
  if (!deck) return;
  var cards = Array.prototype.slice.call(deck.querySelectorAll('.sit-card'));
  var tabs = document.querySelector('.sit-pills');
  var pills = Array.prototype.slice.call(tabs.querySelectorAll('button'));
  var n = cards.length, active = 0;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  deck.classList.add('js-deck');
  tabs.classList.add('on');

  var road = deck.querySelector('[data-road]');
  var path = road.querySelector('.road-done'), walker = road.querySelector('.walker'), coin = road.querySelector('.sit-coin');
  var steps = road.querySelectorAll('.road-steps li');
  var total = path.getTotalLength(), END = 0.62, raf = 0;
  function at(t) {
    var p = path.getPointAtLength(total * t);
    road.style.setProperty('--done', t.toFixed(4));
    walker.style.setProperty('--wx', (p.x / 3) + '%');
    walker.style.setProperty('--wy', (p.y / 2) + '%');
    Array.prototype.forEach.call(steps, function (li) {
      var on = t >= Number(li.getAttribute('data-at')) - 0.001;
      if (on && !li.classList.contains('on')) {
        li.classList.add('on', 'pop');
        coin.classList.add('pop');
        setTimeout(function () { li.classList.remove('pop'); coin.classList.remove('pop'); }, 520);
      } else if (!on) li.classList.remove('on');
    });
  }
  var inView = false, walkedSinceFront = false;
  function walk() {
    if (reduce || !('requestAnimationFrame' in window)) return;
    cancelAnimationFrame(raf); at(0);
    var t0 = null, D = 2400;
    function frame(now) {
      if (t0 === null) t0 = now + 350;
      var k = Math.min(1, Math.max(0, (now - t0) / D));
      at(END * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2));
      if (k < 1) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }
  function maybeWalk() { if (active === 3 && inView && !walkedSinceFront) { walkedSinceFront = true; walk(); } }

  function show(i) {
    active = (i + n) % n;
    cards.forEach(function (c, k) {
      var d = (k - active + n) % n; // 0 front, 1 right, n-1 left, others hidden behind
      var pos = d === 0 ? 0 : d === 1 ? 1 : d === n - 1 ? -1 : 2;
      c.setAttribute('data-pos', String(pos));
      c.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
    });
    pills.forEach(function (p, k) { p.setAttribute('aria-selected', k === active ? 'true' : 'false'); p.tabIndex = k === active ? 0 : -1; });
    walkedSinceFront = false;
    maybeWalk();
  }
  function fit() {
    var h = 0;
    cards.forEach(function (c) { h = Math.max(h, c.offsetHeight); });
    deck.style.height = h + 'px';
  }
  pills.forEach(function (p, k) { p.addEventListener('click', function () { show(k); }); });
  tabs.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); show(active + (e.key === 'ArrowRight' ? 1 : -1)); pills[active].focus();
  });
  cards.forEach(function (c, k) { c.addEventListener('click', function () { if (k !== active) show(k); }); });
  var x0 = null, y0 = 0;
  deck.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
  deck.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(active + (dx < 0 ? 1 : -1));
  });
  show(0); fit();
  window.addEventListener('resize', fit);
  Array.prototype.forEach.call(deck.querySelectorAll('img'), function (img) { if (!img.complete) img.addEventListener('load', fit); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      if (!inView) walkedSinceFront = false; else maybeWalk();
    }, { threshold: 0.5 }).observe(deck);
  }
})();
