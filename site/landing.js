// 4PetsGo website: sticky header, scenes that play when they come into view (like the app's showcase pages).
(function () {
  var nav = document.querySelector('.nav');
  // The header is clear on the photo, and gets its ivory band once the page scrolls (founder's option 3, 30/12/2026).
  var ticking = false;
  var root = document.documentElement;
  var home = !!document.querySelector('.hero-s');
  var theme = document.querySelector('meta[name="theme-color"]');
  var tokens = getComputedStyle(root);
  var heroTop = tokens.getPropertyValue('--hero-top').trim();
  var cream = tokens.getPropertyValue('--cream').trim();
  function update() {
    ticking = false;
    var half = window.scrollY >= window.innerHeight / 2;
    root.classList.toggle('home-top', home && !half);
    root.classList.toggle('past-top', half);
    // iPhone Safari paints the space above the page (and its bar) with theme-color, not the page: on the home photo it
    // takes the photo's colour, elsewhere the ivory of the header band (founder's report, 31/12/2026: white band).
    var tint = home && window.scrollY <= 12 ? heroTop : cream;
    if (theme && tint && theme.getAttribute('content') !== tint) theme.setAttribute('content', tint);
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 12 || document.body.classList.contains('city-page'));
  }
  update();
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }, { passive: true });
  // The app's first files are fetched in the background once the page has settled (immutable files: the browser keeps
  // them), so « Me connecter » opens the entry screen at once, with no empty page (founder's request, 31/12/2026).
  // Skipped with the data saver on.
  function warmApp() {
    var c = navigator.connection;
    if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return;
    fetch('/app-warm.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (files) {
      files.forEach(function (f) { fetch(f, { priority: 'low' }).catch(function () {}); });
    }).catch(function () {});
  }
  if (document.querySelector('a[data-handoff]')) {
    var warm = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(warmApp); };
    if (document.readyState === 'complete') warm(); else window.addEventListener('load', warm, { once: true });
  }
  // « Me connecter » hands the logo over to the app: the entry screen starts it on this square, glides it to the centre,
  // then settles it in its place (welcome?from=site&tile=x,y,size, founder's request of 30/12/2026).
  var handoff = document.querySelectorAll('a[data-handoff]');
  for (var h = 0; h < handoff.length; h++) {
    handoff[h].addEventListener('click', function (e) {
      var tile = document.querySelector('.brand img');
      if (!tile) return;
      var r = tile.getBoundingClientRect();
      var a = e.currentTarget;
      a.href = a.href.replace(/&tile=[^&]*/, '') + '&tile=' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width);
    });
  }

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
  // Language and account menus grown from their round button (30/12/2026, mock-up approved): open, the panel widens
  // into a header row (menu-w), then drops to its full height (menu-h) and the focus goes to the first choice; one
  // open at a time; closed by a click outside, Escape (focus back on the button) or a second click on the button;
  // arrow keys move between the choices.
  var menus = Array.prototype.slice.call(document.querySelectorAll('.lang-menu, .acct-menu'));
  var reduceMenus = matchMedia('(prefers-reduced-motion: reduce)').matches;
  menus.forEach(function (menu) {
    var summary = menu.querySelector('summary');
    var panel = menu.querySelector('.lang-panel, .acct-panel');
    var items = Array.prototype.slice.call(panel.querySelectorAll('a'));
    var head = document.createElement('div');
    head.className = 'menu-head';
    head.setAttribute('aria-hidden', 'true');
    head.textContent = summary.getAttribute('aria-label');
    panel.insertBefore(head, panel.firstChild);
    summary.setAttribute('aria-haspopup', 'menu');
    summary.setAttribute('aria-expanded', 'false');
    var timer = 0;
    // Closed, the panel is fully hidden (no circle left under the button). One menu at a time, never both on
    // screen: a menu opening while the other closes waits until that one has gone (founder's report, 30/12/2026).
    menu.closedAt = 0;
    menu.show = function () {
      var wait = 0;
      menus.forEach(function (m) {
        if (m === menu) return;
        if (m.open && m.getAttribute('data-closing') !== '1') m.hide(false);
        wait = Math.max(wait, m.closedAt - Date.now());
      });
      clearTimeout(timer);
      menu.removeAttribute('data-closing');
      menu.open = true;
      summary.setAttribute('aria-expanded', 'true');
      timer = setTimeout(function () {
        requestAnimationFrame(function () {
          menu.classList.add('menu-w');
          timer = setTimeout(function () { menu.classList.add('menu-h'); items[0].focus({ preventScroll: true }); }, reduceMenus ? 0 : 200);
        });
      }, Math.max(0, wait));
    };
    menu.hide = function (focusButton) {
      if (!menu.open) return;
      clearTimeout(timer);
      var ms = reduceMenus ? 120 : 240;
      menu.setAttribute('data-closing', '1');
      menu.closedAt = Date.now() + ms;
      summary.setAttribute('aria-expanded', 'false');
      menu.classList.remove('menu-h', 'menu-w');
      timer = setTimeout(function () { menu.open = false; menu.removeAttribute('data-closing'); }, ms);
      if (focusButton) summary.focus();
    };
    summary.addEventListener('click', function (e) {
      e.preventDefault();
      if (summary.getAttribute('aria-expanded') === 'true') menu.hide(false); else menu.show();
    });
    document.addEventListener('pointerdown', function (e) { if (menu.open && !menu.contains(e.target)) menu.hide(false); });
    menu.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) { e.preventDefault(); menu.hide(true); return; }
      var at = items.indexOf(document.activeElement);
      if (at < 0 || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    });
  });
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

// Tabs whose pill stretches (30/12/2026, mock-up approved): one pill under a tab list; place(i) sends it to tab i,
// leading edge first (see .stretch-ind in landing.css). Placed again, without animation, when the window resizes.
function stretchTabs(list, tabs) {
  var ind = document.createElement('span');
  ind.className = 'stretch-ind instant';
  ind.setAttribute('aria-hidden', 'true');
  list.insertBefore(ind, list.firstChild);
  list.classList.add('stretch');
  var current = -1;
  function place(i, instant) {
    var t = tabs[i];
    ind.classList.toggle('instant', !!instant || current < 0);
    ind.classList.toggle('to-right', i > current);
    ind.classList.toggle('to-left', i < current);
    ind.style.top = t.offsetTop + 'px';
    ind.style.height = t.offsetHeight + 'px';
    ind.style.setProperty('--l', t.offsetLeft + 'px');
    ind.style.setProperty('--r', (list.clientWidth - t.offsetLeft - t.offsetWidth) + 'px');
    current = i;
  }
  window.addEventListener('resize', function () { if (current >= 0) place(current, true); });
  return place;
}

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
  var pill = stretchTabs(tabs, pills);
  function show(i) {
    active = (i + 3) % 3;
    cards.forEach(function (c, k) {
      var pos = ((k - active + 4) % 3) - 1;
      c.setAttribute('data-pos', String(pos));
      c.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
      Array.prototype.forEach.call(c.querySelectorAll('a, button'), function (el) { el.tabIndex = pos === 0 ? 0 : -1; });
    });
    pills.forEach(function (p, k) { p.setAttribute('role', 'tab'); p.setAttribute('aria-selected', k === active ? 'true' : 'false'); p.tabIndex = k === active ? 0 : -1; });
    pill(active);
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
  var pill = stretchTabs(tabs[0].parentNode, tabs);
  var active = 0;
  function show(i, replay) {
    active = (i + 3) % 3;
    tabs.forEach(function (t, k) { t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', k === active ? 'true' : 'false'); t.tabIndex = k === active ? 0 : -1; });
    pill(active);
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

// Magnetic buttons (30/12/2026, mock-up approved): within 150 px of its edge, a .magnet button leans towards the mouse
// (26 px at most), its label a little less, and settles back when the mouse leaves; one rAF loop while something moves.
// Mouse only: never on touch screens, never with « Réduire les animations ».
(function () {
  var magnets = Array.prototype.slice.call(document.querySelectorAll('.magnet'));
  if (!magnets.length || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var state = magnets.map(function (el) { return { el: el, label: el.querySelector('span'), tx: 0, ty: 0, x: 0, y: 0 }; });
  var raf = 0;
  function loop() {
    var moving = false;
    state.forEach(function (s) {
      s.x += (s.tx - s.x) * 0.16; s.y += (s.ty - s.y) * 0.16;
      if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.05) moving = true; else { s.x = s.tx; s.y = s.ty; }
      s.el.style.translate = s.x.toFixed(2) + 'px ' + s.y.toFixed(2) + 'px';
      if (s.label) s.label.style.translate = (s.x * 0.25).toFixed(2) + 'px ' + (s.y * 0.25).toFixed(2) + 'px';
    });
    raf = moving ? requestAnimationFrame(loop) : 0;
  }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    state.forEach(function (s) {
      // The rectangle without the current lean, so the pull does not feed itself.
      var r = s.el.getBoundingClientRect(), cx = r.left - s.x + r.width / 2, cy = r.top - s.y + r.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy;
      var d = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2));
      if (d < 150) {
        var len = Math.hypot(dx, dy) || 1, m = Math.min(26, len) * (1 - d / 150) * (len > 26 ? 1 : len / 26);
        s.tx = (dx / len) * m * 0.45; s.ty = (dy / len) * m * 0.45;
      } else { s.tx = 0; s.ty = 0; }
    });
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
  document.addEventListener('mouseleave', function () { state.forEach(function (s) { s.tx = 0; s.ty = 0; }); if (!raf) raf = requestAnimationFrame(loop); });
})();

// Service choice of the hero search (founder's report, 30/12/2026: the browser's own blue list): our listbox, grown
// from the field like the language and account menus; the native select stays, hidden, for the form and without JS.
(function () {
  var field = document.querySelector('.hb-svc');
  var select = field && field.querySelector('select');
  if (!select) return;
  var pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'hb-pick';
  pick.setAttribute('aria-haspopup', 'listbox');
  pick.setAttribute('aria-expanded', 'false');
  pick.setAttribute('aria-label', select.getAttribute('aria-label') || '');
  var list = document.createElement('div');
  list.className = 'hb-list';
  list.id = 'hb-svc-list';
  list.setAttribute('role', 'listbox');
  pick.setAttribute('aria-controls', list.id);
  var opts = Array.prototype.map.call(select.options, function (o) {
    var el = document.createElement('div');
    el.setAttribute('role', 'option');
    el.tabIndex = -1;
    el.dataset.value = o.value;
    el.textContent = o.textContent;
    el.appendChild(document.createElement('i'));
    list.appendChild(el);
    return el;
  });
  function sync() {
    pick.textContent = select.options[select.selectedIndex].textContent;
    opts.forEach(function (el) { el.setAttribute('aria-selected', el.dataset.value === select.value ? 'true' : 'false'); });
  }
  select.hidden = true;
  select.addEventListener('change', sync);
  select.parentNode.insertBefore(pick, select);
  field.appendChild(list);
  sync();
  function open() {
    var menus = document.querySelectorAll('.lang-menu, .acct-menu');
    for (var i = 0; i < menus.length; i++) if (menus[i].open && menus[i].hide) menus[i].hide(false);
    field.classList.add('picking');
    pick.setAttribute('aria-expanded', 'true');
    var at = opts.filter(function (el) { return el.getAttribute('aria-selected') === 'true'; })[0] || opts[0];
    at.focus({ preventScroll: true });
  }
  function close(focusButton) {
    if (!field.classList.contains('picking')) return;
    field.classList.remove('picking');
    pick.setAttribute('aria-expanded', 'false');
    if (focusButton) pick.focus({ preventScroll: true });
  }
  function choose(el) {
    select.value = el.dataset.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    sync();
    close(true);
  }
  field.addEventListener('click', function (e) {
    var el = e.target.closest('[role="option"]');
    if (el) { choose(el); return; }
    if (field.classList.contains('picking')) close(true); else open();
  });
  pick.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
  });
  list.addEventListener('keydown', function (e) {
    var at = opts.indexOf(document.activeElement);
    if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); close(e.key === 'Escape'); return; }
    if ((e.key === 'Enter' || e.key === ' ') && at >= 0) { e.preventDefault(); choose(opts[at]); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    opts[(at + (e.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length].focus();
  });
  document.addEventListener('pointerdown', function (e) { if (!field.contains(e.target)) close(false); });
})();

// « Trouver mon Pet Sitter » under the services (founder's request of 01/01/2027): back up to the hero search, with the
// service of the card in front already chosen, instead of the sign-up. Without JS, the link jumps to the form.
(function () {
  var link = document.querySelector('a[data-to-search]');
  var form = document.getElementById('search');
  if (!link || !form) return;
  link.addEventListener('click', function (e) {
    e.preventDefault();
    var front = document.querySelector('.svc-card[data-pos="0"]');
    var select = form.querySelector('select[name="service"]');
    var k = front ? Number(front.id.replace('svc-card-', '')) : NaN;
    if (select && select.options[k] && select.selectedIndex !== k) {
      select.selectedIndex = k;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    form.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    // A mouse goes straight to « Où ? »; on a phone the keyboard would cover the bar before it arrives.
    var where = form.querySelector('input[name="cp"]');
    if (where && window.matchMedia('(pointer: fine)').matches) where.focus({ preventScroll: true });
  });
})();

// Address of the hero search (founder's request of 30/12/2026): suggestions from the official directories while
// typing (the app's tested code, site/address.js, through 4petsgo.com/api/geo), « Utiliser ma position », or a postal
// code alone. The address never goes into the link: only a position rounded to about 1 km and the place's name.
(function () {
  var A = window.FPGAddress;
  var field = document.querySelector('.hb-where');
  var form = field && field.closest('form');
  var input = field && field.querySelector('input');
  if (!A || !input || !form) return;
  var base = A.geoBase(location.hostname);
  var cc = (/(?:^|;\s*)geo_cc=([A-Z]{2})/.exec(document.cookie) || [])[1] || 'FR';
  var list = document.createElement('div');
  list.className = 'hb-list';
  list.id = 'hb-where-list';
  list.setAttribute('role', 'listbox');
  field.appendChild(list);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', list.id);
  var found = [];
  var chosen = null;
  var ctrl = null;
  var timer = 0;
  var note = '';
  var PIN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/></svg>';

  function getJson(url, signal) {
    var own = new AbortController();
    var stop = function () { own.abort(); };
    if (signal) signal.addEventListener('abort', stop);
    var t = setTimeout(stop, 5000);
    return fetch(A.geoProxied(url, base), { signal: own.signal })
      .then(function (r) { return r.ok ? r.json() : undefined; })
      .catch(function () { return undefined; })
      .finally(function () { clearTimeout(t); if (signal) signal.removeEventListener('abort', stop); });
  }
  function options() { return Array.prototype.slice.call(list.querySelectorAll('[role="option"]')); }
  function render() {
    list.textContent = '';
    found.forEach(function (s, i) {
      var o = document.createElement('div');
      o.setAttribute('role', 'option');
      o.tabIndex = -1;
      o.dataset.i = String(i);
      var b = document.createElement('b');
      b.textContent = s.street || s.label;
      var small = document.createElement('small');
      small.textContent = [s.postalCode, s.city].filter(Boolean).join(' ');
      o.appendChild(b);
      o.appendChild(small);
      list.appendChild(o);
    });
    var loc = document.createElement('div');
    loc.setAttribute('role', 'option');
    loc.tabIndex = -1;
    loc.className = 'hb-loc';
    loc.dataset.loc = '1';
    loc.innerHTML = PIN;
    loc.appendChild(document.createTextNode(field.dataset.useLocation));
    list.appendChild(loc);
    if (note) {
      var n = document.createElement('div');
      n.className = 'hb-note';
      n.setAttribute('role', 'status');
      n.textContent = note;
      list.appendChild(n);
    }
  }
  function open() {
    var menus = document.querySelectorAll('.lang-menu, .acct-menu');
    for (var i = 0; i < menus.length; i++) if (menus[i].open && menus[i].hide) menus[i].hide(false);
    render();
    field.classList.add('picking');
    input.setAttribute('aria-expanded', 'true');
  }
  function close() {
    field.classList.remove('picking');
    input.setAttribute('aria-expanded', 'false');
  }
  function search(q) {
    if (ctrl) ctrl.abort();
    ctrl = new AbortController();
    var signal = ctrl.signal;
    var urls = A.searchUrls(q, cc);
    if (!urls) { found = []; return Promise.resolve(found); }
    return Promise.all([getJson(urls.fr, signal), getJson(urls.ch, signal), getJson(urls.eu, signal)]).then(function (r) {
      if (signal.aborted) return found;
      found = A.mergeSuggestions(q, A.fromGeopf(r[0]), A.fromGeoAdmin(r[1]), cc, A.fromPhoton(r[2])).slice(0, 5);
      return found;
    });
  }
  function go(link) {
    var start = form.querySelector('input[name="start"]');
    var end = form.querySelector('input[name="end"]');
    if (start && end && !start.disabled) { link.start = start.value; link.end = end.value; }
    var q = A.searchQuery(link);
    var lang = form.querySelector('input[name="lang"]');
    location.href = form.getAttribute('action') + '?' + (lang ? 'lang=' + encodeURIComponent(lang.value) + '&' : '') + q;
  }
  function service() { var s = form.querySelector('select[name="service"]'); return s ? s.value : undefined; }
  function choose(s) {
    chosen = s;
    input.value = s.label;
    found = [];
    close();
  }
  function useLocation() {
    note = '';
    if (!navigator.geolocation) { note = field.dataset.locationOff; render(); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      var p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      var urls = A.reverseUrls(p);
      Promise.all([getJson(urls.fr), getJson(urls.ch), getJson(urls.eu)]).then(function (r) {
        var hit = A.nearestReverse(A.reverseFromGeopf(r[0]), A.reverseFromGeoAdmin(r[1], p), A.reverseFromPhoton(r[2], p));
        go({ service: service(), near: p, place: hit ? A.placeName(hit) : '' });
      });
    }, function () { note = field.dataset.locationOff; render(); }, { timeout: 10000, maximumAge: 600000 });
  }

  input.addEventListener('focus', function () { if (!chosen) open(); });
  input.addEventListener('input', function () {
    chosen = null;
    note = '';
    clearTimeout(timer);
    var q = input.value.trim();
    if (q.length < A.MIN_QUERY) { found = []; if (ctrl) ctrl.abort(); open(); return; }
    timer = setTimeout(function () { search(q).then(function () { if (input.value.trim() === q) open(); }); }, 300);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && field.classList.contains('picking')) { e.preventDefault(); var o = options(); if (o[0]) o[0].focus(); }
    if (e.key === 'Escape') close();
  });
  list.addEventListener('click', function (e) {
    var o = e.target.closest('[role="option"]');
    if (!o) return;
    if (o.dataset.loc) useLocation(); else choose(found[Number(o.dataset.i)]);
  });
  list.addEventListener('keydown', function (e) {
    var o = options();
    var at = o.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); close(); input.focus(); return; }
    if (e.key === 'Enter' && at >= 0) { e.preventDefault(); o[at].click(); if (!o[at].dataset.loc) input.focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && at === 0) { input.focus(); return; }
    o[(at + (e.key === 'ArrowDown' ? 1 : o.length - 1)) % o.length].focus();
  });
  document.addEventListener('pointerdown', function (e) { if (!field.contains(e.target)) close(); });
  // Search: the chosen address, else a postal code alone, else the first suggestion for what was typed.
  form.addEventListener('submit', function (e) {
    var q = input.value.trim();
    var svc = service();
    if (chosen) { e.preventDefault(); go({ service: svc, near: chosen.point, place: A.placeName(chosen) }); return; }
    if (!q || /^[0-9A-Za-z-]{4,10}$/.test(q.replace(/\s/g, ''))) return;
    e.preventDefault();
    var pick = function (l) { if (l.length) go({ service: svc, near: l[0].point, place: A.placeName(l[0]) }); else { note = field.dataset.noAddress; input.focus(); open(); } };
    if (found.length) pick(found); else search(q).then(pick);
  });
})();

// Dates of the hero search (founder's request of 30/12/2026, mock-up approved): « Quand ? » opens a calendar grown from
// the bar (two months side by side on a computer, one under the other on a phone), the app's tested calendar code (site/address.js): first day,
// then last (a walk: one day), from today to a year ahead, 30 days at most. The dates go into the link as `start` and
// `end`; without them the search is as before.
(function () {
  var A = window.FPGAddress;
  var field = document.querySelector('.hb-when');
  var form = field && field.closest('form');
  var pick = field && field.querySelector('.hb-when-pick');
  if (!A || !A.monthGrid || !pick || !form) return;
  var startIn = form.querySelector('input[name="start"]');
  var endIn = form.querySelector('input[name="end"]');
  var select = form.querySelector('select[name="service"]');
  var bar = form;
  var lang = document.documentElement.lang || 'fr';
  var d = field.dataset;
  field.hidden = false;
  var sep = form.querySelector('.hb-when-sep');
  if (sep) sep.hidden = false;
  form.classList.add('has-when');

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var now = new Date();
  var today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  var last = A.addDays(today, 365);
  var MAX_DAYS = 30;
  var at = function (iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2], 12)); };
  var fmt = function (o) { try { return new Intl.DateTimeFormat(lang, Object.assign({ timeZone: 'UTC' }, o)); } catch (e) { return new Intl.DateTimeFormat('fr', Object.assign({ timeZone: 'UTC' }, o)); } };
  var dayLong = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
  var dayShort = fmt({ day: 'numeric', month: 'short' });
  var monthName = fmt({ month: 'long', year: 'numeric' });
  var dayName = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var weekdays = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return fmt({ weekday: 'narrow' }).format(at(A.addDays('2024-01-01', i))); });
  var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  var walking = function () { return !!select && select.value === 'dogWalking'; };
  var daysText = function (n) { return n === 1 ? d.day : d.days.replace('{0}', String(n)); };

  var chosen = null; // { start, end }
  var draft = null;
  var first = { year: now.getFullYear(), month: now.getMonth() + 1 };

  var pop = document.createElement('div');
  pop.className = 'hb-cal';
  pop.id = 'hb-when-cal';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', field.querySelector('small').textContent);
  pop.innerHTML = '<div class="hb-cal-top"><button type="button" class="hb-cal-nav" data-by="-1"></button><p class="hb-cal-hint" aria-live="polite"></p><button type="button" class="hb-cal-nav" data-by="1"></button></div><div class="hb-cal-months"></div><div class="hb-cal-foot"><button type="button" class="hb-cal-clear"></button><button type="button" class="hb-cal-ok"></button></div>';
  var prevB = pop.querySelector('[data-by="-1"]');
  var nextB = pop.querySelector('[data-by="1"]');
  prevB.setAttribute('aria-label', d.prev); prevB.textContent = '\u2039';
  nextB.setAttribute('aria-label', d.next); nextB.textContent = '\u203A';
  pop.querySelector('.hb-cal-clear').textContent = d.clear;
  pop.querySelector('.hb-cal-ok').textContent = d.apply;
  var hint = pop.querySelector('.hb-cal-hint');
  var months = pop.querySelector('.hb-cal-months');
  bar.appendChild(pop);
  pick.setAttribute('aria-controls', pop.id);

  function label() {
    if (!chosen) { pick.textContent = d.empty; field.classList.add('empty'); return; }
    field.classList.remove('empty');
    var a = at(chosen.start), b = at(chosen.end);
    if (chosen.start === chosen.end) pick.textContent = dayShort.format(a);
    else pick.textContent = dayShort.formatRange ? dayShort.formatRange(a, b) : dayShort.format(a) + ' \u2013 ' + dayShort.format(b);
  }
  function sync() {
    startIn.disabled = endIn.disabled = !chosen;
    startIn.value = chosen ? chosen.start : '';
    endIn.value = chosen ? chosen.end : '';
    label();
  }
  function hintText() {
    if (!draft) return walking() ? d.walk : d.pick;
    var a = dayLong.format(at(draft.start));
    if (!draft.end) return walking() ? a : a + ' \u2192 \u2026';
    if (draft.end === draft.start) return a;
    return a + ' \u2192 ' + dayLong.format(at(draft.end)) + ' \u00B7 ' + daysText(A.rangeLength(draft));
  }
  function render() {
    months.textContent = '';
    [0, 1].forEach(function (k) {
      var m = A.shiftMonth(first.year, first.month, k);
      var box = document.createElement('div');
      box.className = 'hb-cal-m';
      var h = document.createElement('div');
      h.className = 'hb-cal-mh';
      h.textContent = cap(monthName.format(at(m.year + '-' + pad(m.month) + '-01')));
      box.appendChild(h);
      var g = document.createElement('div');
      g.className = 'hb-cal-g';
      g.setAttribute('role', 'grid');
      weekdays.forEach(function (w) { var s = document.createElement('span'); s.className = 'hb-cal-dw'; s.setAttribute('aria-hidden', 'true'); s.textContent = w; g.appendChild(s); });
      var end = draft && (draft.end || draft.start);
      A.monthGrid(m.year, m.month).forEach(function (week) {
        week.forEach(function (day) {
          if (!day) { g.appendChild(document.createElement('span')); return; }
          var b = document.createElement('button');
          b.type = 'button';
          b.dataset.day = day;
          b.textContent = String(+day.slice(8));
          b.setAttribute('aria-label', dayName.format(at(day)));
          b.tabIndex = -1;
          if (day < today || day > last) b.disabled = true;
          var inRange = draft && day >= draft.start && end && day <= end;
          if (inRange) b.classList.add('in');
          if (draft && day === draft.start) b.classList.add('a');
          if (draft && day === end) b.classList.add('b');
          if (inRange) b.setAttribute('aria-pressed', 'true');
          if (day === today) b.classList.add('today');
          g.appendChild(b);
        });
      });
      box.appendChild(g);
      months.appendChild(box);
    });
    var minMonth = { year: now.getFullYear(), month: now.getMonth() + 1 };
    prevB.disabled = first.year * 12 + first.month <= minMonth.year * 12 + minMonth.month;
    var lp = last.split('-');
    nextB.disabled = first.year * 12 + first.month >= +lp[0] * 12 + +lp[1];
    hint.textContent = hintText();
    var focusable = months.querySelector('button.a:not([disabled])') || months.querySelector('button:not([disabled])');
    if (focusable) focusable.tabIndex = 0;
  }
  function focusDay(day) {
    var b = months.querySelector('button[data-day="' + day + '"]');
    if (b && !b.disabled) { months.querySelectorAll('button').forEach(function (x) { x.tabIndex = -1; }); b.tabIndex = 0; b.focus({ preventScroll: true }); }
  }
  function open() {
    var menus = document.querySelectorAll('.lang-menu, .acct-menu');
    for (var i = 0; i < menus.length; i++) if (menus[i].open && menus[i].hide) menus[i].hide(false);
    draft = chosen ? { start: chosen.start, end: chosen.end } : null;
    var p = (chosen ? chosen.start : today).split('-');
    first = { year: +p[0], month: +p[1] };
    render();
    form.classList.add('when-open');
    document.documentElement.classList.add('hb-cal-open');
    field.classList.add('picking');
    pick.setAttribute('aria-expanded', 'true');
    var f = months.querySelector('button[tabindex="0"]');
    if (f) f.focus({ preventScroll: true });
    // On a phone the calendar opens under the bar, below the fold: bring all of it into view (founder's report of 31/12/2026).
    var r = pop.getBoundingClientRect();
    var bottom = r.top + pop.offsetHeight; // its full height: it is still growing from 0.96
    if (bottom > window.innerHeight) {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollBy({ top: Math.min(bottom - window.innerHeight + 16, r.top - 16), behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  function close(focusPick) {
    if (!field.classList.contains('picking')) return;
    form.classList.remove('when-open');
    document.documentElement.classList.remove('hb-cal-open');
    field.classList.remove('picking');
    pick.setAttribute('aria-expanded', 'false');
    if (focusPick) pick.focus({ preventScroll: true });
  }
  function apply() {
    if (draft) chosen = { start: draft.start, end: walking() ? draft.start : (draft.end || draft.start) };
    sync();
    close(true);
  }

  pick.addEventListener('click', function () { if (field.classList.contains('picking')) close(true); else open(); });
  pick.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); open(); } });
  pop.addEventListener('click', function (e) {
    var nav = e.target.closest('.hb-cal-nav');
    if (nav) { first = A.shiftMonth(first.year, first.month, +nav.dataset.by); render(); return; }
    if (e.target.closest('.hb-cal-clear')) { draft = null; chosen = null; sync(); render(); return; }
    if (e.target.closest('.hb-cal-ok')) { apply(); return; }
    var b = e.target.closest('button[data-day]');
    if (!b || b.disabled) return;
    var day = b.dataset.day;
    draft = A.selectDay(draft || undefined, day, { single: walking(), maxDays: MAX_DAYS });
    render();
    focusDay(day);
  });
  pop.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    var b = e.target.closest && e.target.closest('button[data-day]');
    if (!b) return;
    var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    var day = A.addDays(b.dataset.day, step);
    if (day < today || day > last) return;
    if (!months.querySelector('button[data-day="' + day + '"]')) {
      first = A.shiftMonth(first.year, first.month, step > 0 ? 1 : -1);
      render();
    }
    focusDay(day);
  });
  document.addEventListener('pointerdown', function (e) { if (!field.contains(e.target) && !pop.contains(e.target)) close(false); });
  // A walk is one day: a stay chosen for another service keeps its first day.
  if (select) select.addEventListener('change', function () {
    if (chosen && walking() && chosen.end !== chosen.start) { chosen = { start: chosen.start, end: chosen.start }; sync(); }
  });
  sync();
})();

// Sections linked by a short dotted flight line (founder's choice of 31/12/2026, like the boarding pass route): one curve
// in each empty gap between the end of a section's content and the start of the next, drawn as the gap scrolls into view.
// It never crosses text or cards; with reduced motion it is shown whole.
(function () {
  if (!document.querySelector('.hero-s') || !('ResizeObserver' in window)) return;
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var layer = document.createElement('div');
  layer.className = 'seam-lines';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  var lines = [];
  var queued = false;
  // Layout position, without transforms: content still waiting to slide in must not move the line.
  function edge(el, end) { var y = end ? el.offsetHeight : 0; for (var n = el; n; n = n.offsetParent) y += n.offsetTop; return y; }
  // The section's blocks: its children and its container's children, looking through boxes shown as `display: contents`.
  function content(section) {
    var out = [];
    (function walk(list) {
      Array.prototype.forEach.call(list, function (el) {
        var style = getComputedStyle(el);
        if (style.display === 'contents' || el.classList.contains('container')) walk(el.children);
        else if (el.offsetHeight > 0 && style.position !== 'absolute') out.push(el);
      });
    })(section.children);
    return out;
  }
  function build() {
    layer.textContent = '';
    lines = [];
    var sections = document.querySelectorAll('main > section, body > section');
    var w = document.documentElement.clientWidth;
    for (var k = 1; k < sections.length; k++) {
      var above = content(sections[k - 1]), below = content(sections[k]);
      if (!above.length || !below.length) continue;
      var from = Math.max.apply(null, above.map(function (el) { return edge(el, true); })) + 24;
      var to = Math.min.apply(null, below.map(function (el) { return edge(el, false); })) - 28;
      var h = to - from;
      if (h < 70) continue;
      var x1 = w * (k % 2 ? 0.62 : 0.38), x2 = w * (k % 2 ? 0.38 : 0.62);
      var d = 'M' + x1 + ' 0C' + x1 + ' ' + h * 0.55 + ' ' + x2 + ' ' + h * 0.45 + ' ' + x2 + ' ' + h;
      var dark = sections[k].classList.contains('sitters') || sections[k - 1].classList.contains('sitters');
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.setAttribute('class', dark ? 'dark' : '');
      svg.style.top = from + 'px';
      svg.style.height = h + 'px';
      svg.innerHTML = '<defs><mask id="seam-' + k + '" maskUnits="userSpaceOnUse"><path d="' + d + '"/></mask></defs>' +
        '<path class="track" d="' + d + '"/><path class="live" d="' + d + '" mask="url(#seam-' + k + ')"/>';
      layer.appendChild(svg);
      var reveal = svg.querySelector('mask path');
      var len = reveal.getTotalLength();
      reveal.style.strokeDasharray = len;
      lines.push({ reveal: reveal, len: len, top: from, h: h });
    }
    draw();
  }
  function draw() {
    queued = false;
    var y = window.scrollY + window.innerHeight * 0.8;
    lines.forEach(function (l) {
      var t = reduce ? 1 : Math.min(1, Math.max(0, (y - l.top) / (l.h + window.innerHeight * 0.25)));
      l.reveal.style.strokeDashoffset = l.len * (1 - t);
    });
  }
  window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
  // Rebuilt when the page's height or width changes (fonts, images, rotation), never on a timer.
  var pending = false;
  new ResizeObserver(function () { if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; build(); }); } }).observe(document.body);
})();
