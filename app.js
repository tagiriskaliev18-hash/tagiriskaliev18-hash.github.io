(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calm = root.classList.contains('calm');
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t * t * t * (t * (6 * t - 15) + 10); };
  var outE = function (t) { return 1 - Math.pow(1 - t, 3); };
  var NAV = 52;

  /* menu on phones */
  var menu = $('#menu'), menuBtn = $('.menu-btn');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Закрыть' : 'Меню';
  }
  menuBtn.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  /* ---------- clips start only while they are on screen */
  function feed(v) { if (!v.src && v.dataset.src) v.src = v.dataset.src; }
  function play(v) { feed(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  var canWatch = 'IntersectionObserver' in window;
  if (canWatch) {
    var clips = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (e.isIntersecting && !calm) play(e.target); else e.target.pause(); });
    }, { threshold: .35 });
    $$('.clip').forEach(function (v) { if (!v.closest('.dev')) clips.observe(v); });
    var boxes = new IntersectionObserver(function (list) {
      list.forEach(function (e) { e.target.classList.toggle('live', e.isIntersecting && !calm); });
    }, { threshold: .15 });
    $$('.live-box').forEach(function (b) { boxes.observe(b); });
    var rises = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rises.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px' });
    $$('.rise').forEach(function (r) { rises.observe(r); });
  } else $$('.rise').forEach(function (r) { r.classList.add('in'); });

  /* ---------- drawn frames of the devices */
  function Frames(dir, n) { this.dir = dir; this.n = n; this.img = []; this.ok = []; this.count = 0; }
  Frames.prototype.load = function (each) {
    if (this.busy) return; this.busy = true;
    var me = this, order = [], seen = {};
    [me.n - 1, 24, 8, 4, 2, 1].forEach(function (step) { for (var i = 0; i < me.n; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); } });
    function next() {
      if (!order.length) return;
      var i = order.shift(), im = new Image();
      im.decoding = 'async';
      im.onload = function () {
        var done = function () { me.ok[i] = true; me.count++; if (each) each(); next(); };
        if (im.decode) im.decode().then(done, done); else done();
      };
      im.onerror = next;
      im.src = me.dir + (i < 10 ? '0' : '') + i + '.webp';
      me.img[i] = im;
    }
    for (var k = 0; k < 6; k++) next();
  };
  Frames.prototype.near = function (i) {
    for (var d = 0; d < this.n; d++) { if (this.ok[i - d]) return i - d; if (this.ok[i + d]) return i + d; }
    return -1;
  };
  /* lays a flat page into the drawn screen, corner to corner */
  function lay(el, c, W, H, w, h) {
    if (c[8] < .03) { el.style.visibility = 'hidden'; return; }
    el.style.visibility = 'visible';
    var mx = 0, my = 0, q = [], i;
    for (i = 0; i < 8; i += 2) { mx += c[i] * W / 4; my += c[i + 1] * H / 4; }
    for (i = 0; i < 8; i += 2) { var X = c[i] * W, Y = c[i + 1] * H, L = Math.hypot(X - mx, Y - my) || 1; q.push(X + (X - mx) / L, Y + (Y - my) / L); }
    var x0 = q[0], y0 = q[1], x1 = q[2], y1 = q[3], x2 = q[4], y2 = q[5], x3 = q[6], y3 = q[7];
    var a1 = x1 - x2, a2 = x3 - x2, a3 = x0 - x1 + x2 - x3, b1 = y1 - y2, b2 = y3 - y2, b3 = y0 - y1 + y2 - y3;
    var det = a1 * b2 - a2 * b1, g = (a3 * b2 - a2 * b3) / det, k = (a1 * b3 - a3 * b1) / det;
    var m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
    el.style.transform = 'matrix3d(' + m.map(function (v) { return Math.abs(v) < 1e-9 ? 0 : +v.toFixed(9); }).join(',') + ')';
  }
  function Device(box, frames, corners, aspect, ratio) {
    this.box = box; this.f = frames; this.c = corners; this.aspect = aspect; this.ratio = ratio;
    this.glass = $('.glass', box); this.cv = $('canvas', box); this.ctx = this.cv.getContext('2d'); this.still = $('.still', box); this.at = -1;
  }
  Device.prototype.size = function (W) {
    this.W = W; this.H = W * this.aspect;
    var last = this.c[this.c.length - 1];
    this.w = Math.round((last[2] - last[0]) * W); this.h = Math.round(this.w * this.ratio);
    this.glass.style.width = this.w + 'px'; this.glass.style.height = this.h + 'px';
    var i = this.at; this.at = -1; if (i >= 0) this.show(i);
  };
  Device.prototype.show = function (want) {
    var i = this.f.near(clamp(Math.round(want), 0, this.f.n - 1));
    if (i < 0 || i === this.at) return;
    this.at = i;
    var sharp = !!this.still && i === this.f.n - 1 && this.still.complete && this.still.naturalWidth > 0;
    if (this.still) { this.still.style.visibility = sharp ? 'visible' : 'hidden'; this.cv.style.visibility = sharp ? 'hidden' : 'visible'; }
    if (!sharp) { this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); this.ctx.drawImage(this.f.img[i], 0, 0, this.cv.width, this.cv.height); }
    lay(this.glass, this.c[i], this.W, this.H, this.w, this.h);
  };

  /* ---------- one quiet loop for everything that follows the scroll */
  var tracks = [], raf = 0, last = 0, vw = 0, vh = 0;
  function wake() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop(t) {
    raf = 0;
    var dt = last ? Math.min(160, t - last) : 16, more = false, y = window.pageYOffset;
    last = t;
    tracks.forEach(function (tr) {
      var goal = clamp((y - tr.from) / (tr.to - tr.from), 0, 1), off = y < tr.from - vh * 1.2 || y > tr.to + vh * 1.2;
      if (off) { if (tr.cur !== goal) { tr.cur = goal; tr.draw(goal); } return; }
      var d = goal - tr.cur;
      if (Math.abs(d) < .0003) { if (d) { tr.cur = goal; tr.draw(goal); } }
      else { tr.cur += d * (1 - Math.exp(-dt / 85)); tr.draw(tr.cur); more = true; }
      if (tr.tick && tr.tick(dt)) more = true;
    });
    if (more) wake(); else last = 0;
  }
  function measure() {
    vw = root.clientWidth;
    tracks.forEach(function (tr) { tr.measure(window.pageYOffset); if (tr.cur == null) tr.cur = clamp((window.pageYOffset - tr.from) / (tr.to - tr.from), 0, 1); tr.draw(tr.cur); });
    wake();
  }

  if (!calm) (function () {
    var F = window.FRAMES, story = $('.story'), pin = $('.pin'), intro = $('.intro'), glow = $('.glow'), beats = $$('.beat');
    var fine = Math.min(window.innerWidth, 1300) * (window.devicePixelRatio || 1) > 820;
    var open = new Frames(fine ? 'img/open/' : 'img/open-s/', F.lap.length), turn = new Frames(fine ? 'img/turn/' : 'img/turn-s/', F.tel.length);
    if (!fine) { $('#mac canvas').width = 720; $('#mac canvas').height = 540; $('.bye canvas').width = 720; $('.bye canvas').height = 540; }
    var mac = new Device($('#mac'), open, F.lap, .75, .625), tel = new Device($('#phone'), turn, F.tel, 1.9, 844 / 390), bye = new Device($('.bye'), open, F.lap, .75, .625);
    var reel = $('.reel'), pages = $$('.page', reel), fingers = $('.fingers'), macVideos = pages.map(function (p) { return $('video', p); });
    var P = {}, go = 0, started = false, shown = false, on = -1;

    open.load(function () {
      if (!shown && open.ok[0]) { shown = true; mac.show(story.at || 0); mac.box.classList.add('there'); }
      if (!started && open.count >= Math.min(20, open.n)) { started = true; wake(); }
      if (started && go >= 1) mac.show(open.n - 1);
    });
    setTimeout(function () { if (!started && open.count > 5) { started = true; wake(); } }, 3500);

    /* the pages inside the laptop run only when they are the ones on show */
    function showPage(i) {
      if (i === on) return; on = i;
      pages.forEach(function (p, n) {
        var near = Math.abs(n - i) < .99;
        p.classList.toggle('live', near && i > -1);
        var v = macVideos[n]; if (!v) return;
        if (near && i > -1) play(v); else v.pause();
      });
    }

    tracks.push({
      measure: function (y) {
        var r = story.getBoundingClientRect(); vh = pin.offsetHeight;
        this.from = r.top + y; this.to = this.from + r.height - vh;
        var tall = vw <= 900 && vh > vw, W;
        var cap = parseFloat(getComputedStyle(beats[0]).fontSize) * (tall ? 2.25 : 1.15) + vh * .05;
        if (!tall) {
          W = Math.min((vh - NAV - cap - 14) / .675, vw * .96 / .84, 1500);
          var rw = Math.min(vw * .62, (vh - NAV - 24) / .675);
          P = { rest: [vw - rw * .417 - Math.max(10, vw * .018), NAV + (vh - NAV) / 2, rw / W], mid: [vw / 2, NAV + cap + .5 * .675 * W], side: [vw * .39, NAV + cap + .52 * .675 * W, .86] };
          var ph = Math.min((vh - NAV - cap - 10) / .9, 1100);
          tel.size(ph / 1.9); P.tel = [vw * .765, NAV + cap + .45 * ph];
        } else {
          var text = intro.lastElementChild.getBoundingClientRect().bottom - pin.getBoundingClientRect().top;
          if (text < NAV || !text) text = vh * .5;
          P.text = P.text && this.cur > .01 ? P.text : text;
          W = Math.min(vw * 1.17, (vh - NAV - cap) / .72);
          var room = vh - P.text - 6, s = Math.min(1, Math.max(.6, room / (.675 * W)));
          P = { text: P.text, rest: [vw / 2, P.text + Math.max(room / 2, .335 * W * s), s], mid: [vw / 2, NAV + cap + (vh - NAV - cap) * .45], side: [vw * .36, NAV + cap + (vh - NAV - cap) * .42, .9] };
          var ph2 = Math.min((vh - NAV - cap - 12) / .9, vw * 1.75);
          tel.size(ph2 / 1.9); P.tel = [vw * .56, NAV + cap + (vh - NAV - cap) * .49];
        }
        P.tall = tall;
        mac.box.style.width = W + 'px'; mac.box.style.height = W * .75 + 'px'; mac.size(W);
        tel.box.style.width = tel.W + 'px'; tel.box.style.height = tel.H + 'px';
      },
      draw: function (p) {
        var k = ease(seg(p, 0, .16)), m = ease(seg(p, .74, .92));
        var x = mix(mix(P.rest[0], P.mid[0], k), P.side[0], m), y = mix(mix(P.rest[1], P.mid[1], k), P.side[1], m), s = mix(mix(P.rest[2], 1, k), P.side[2], m);
        mac.box.style.transform = 'translate3d(' + (x - mac.W / 2).toFixed(2) + 'px,' + (y - mac.H / 2).toFixed(2) + 'px,0) scale(' + s.toFixed(4) + ')';
        mac.box.style.opacity = 1 - (P.tall ? .62 : .45) * m;
        var o = 1 - seg(p, .012, .1);
        intro.style.opacity = o; intro.style.visibility = o ? 'visible' : 'hidden';
        intro.style.transform = 'translate3d(' + (P.tall ? 0 : (o - 1) * 90) + 'px,' + (P.tall ? (o - 1) * 60 : 0) + 'px,0)';
        [[.12, .19, .33, .38], [.4, .46, .53, .58], [.6, .66, .72, .77], [.78, .85, 2, 3]].forEach(function (b, i) {
          var a = seg(p, b[0], b[1]), z = seg(p, b[2], b[3]);
          beats[i].style.opacity = Math.min(a, 1 - z);
          beats[i].style.transform = 'translate3d(0,' + ((1 - outE(a)) * 34 - z * 30) + 'px,0)';
        });
        var u1 = ease(seg(p, .34, .44)), u2 = ease(seg(p, .54, .64)), u = u1 + u2;
        reel.style.transform = 'translate3d(' + (-u * 100 / 3).toFixed(4) + '%,0,0)';
        var f = u % 1; fingers.style.opacity = f > .001 && f < .999 ? Math.sin(Math.PI * f) : 0; fingers.style.transform = 'translate3d(' + (.5 - f) * 60 + '%,0,0)';
        this.page = u; this.p = p;
        glow.style.transform = 'translate3d(' + mix(mix(P.tall ? 0 : 16, 0, k), 10, m) + 'vw,' + (P.tall ? 12 * (1 - k) : 0) + 'vh,0)';
        if (p > .15) turn.load(function () { if (tel.at < 0) tel.f.ok[0] && tel.show(0); });
        var q = seg(p, .74, .94), e = outE(q);
        tel.box.style.visibility = q > 0 ? 'visible' : 'hidden';
        if (q > 0) { tel.show(q * (turn.n - 1)); tel.box.classList.toggle('live', q > .8); if (q <= .02) tel.glass.style.visibility = 'hidden'; tel.box.style.transform = 'translate3d(' + (mix(vw + tel.W * .6, P.tel[0], e) - tel.W / 2).toFixed(2) + 'px,' + (P.tel[1] - tel.H / 2).toFixed(2) + 'px,0)'; }
        else tel.glass.style.visibility = 'hidden';
      },
      tick: function (dt) {
        var seen = window.pageYOffset < this.to + vh && !document.hidden;
        if (started && go < 1) {
          go = Math.min(1, go + dt / (this.p > .03 ? 1300 : 2700));
          mac.show(go * (open.n - 1));
          glow.style.opacity = .35 + .65 * go;
        }
        showPage(seen && go > .45 ? this.page : -1);
        return started && go < 1;
      }
    });

    /* thought, lit word by word */
    var say = $('.say'), words = $$('.say span');
    tracks.push({
      measure: function (y) { var r = $('p', say).getBoundingClientRect(); this.from = r.top + y - window.innerHeight * .78; this.to = r.top + y + r.height * .5 - window.innerHeight * .42; },
      draw: function (p) { var n = words.length; words.forEach(function (w, i) { w.style.opacity = .16 + .84 * clamp(p * (n + 3) - i, 0, 3) / 3; }); }
    });

    /* the city grows to the full screen */
    var near = $('.near'), frame = $('.near-frame'), head = $('.near-head'), words2 = $('.near-text');
    tracks.push({
      measure: function (y) { var r = near.getBoundingClientRect(), h = $('.near-pin').offsetHeight; this.h = h; this.from = r.top + y; this.to = this.from + r.height - h; },
      draw: function (p) {
        var k = ease(seg(p, 0, .62)), small = vw <= 700;
        frame.style.transform = 'translate3d(0,' + ((1 - k) * (small ? .22 : .27) * this.h).toFixed(1) + 'px,0) scale(' + mix(small ? .62 : .5, 1.05, k).toFixed(4) + ')';
        head.style.transform = 'translate3d(0,' + (-k * 60) + 'px,0)'; head.style.opacity = 1 - seg(k, .25, .7);
        var o = seg(p, .6, .8); words2.style.opacity = o; words2.style.visibility = o ? 'visible' : 'hidden'; words2.style.transform = 'translate3d(0,' + (1 - outE(o)) * 40 + 'px,0)';
      }
    });

    /* the laptop closes when the page ends */
    var end = $('.bye');
    tracks.push({
      measure: function (y) {
        bye.size(end.offsetWidth);
        var max = root.scrollHeight - window.innerHeight, r = end.getBoundingClientRect();
        this.to = max - 30; this.from = Math.max(this.to - r.height * .95, r.top + y - window.innerHeight * .5);
        if (this.to - this.from < 260) this.from = this.to - 260;
      },
      draw: function (p) { if (open.count) bye.show((1 - p) * (open.n - 1)); end.classList.toggle('live', p < .5); }
    });

    var w0 = 0, h0 = 0, tm;
    function maybe() {
      if (window.innerWidth !== w0 || Math.abs(window.innerHeight - h0) > 130) { w0 = window.innerWidth; h0 = window.innerHeight; measure(); }
    }
    maybe();
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', function () { clearTimeout(tm); tm = setTimeout(maybe, 120); });
    window.addEventListener('load', measure);
    document.addEventListener('visibilitychange', wake);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    if ('ResizeObserver' in window) { var hh = 0; new ResizeObserver(function () { if (Math.abs(document.body.offsetHeight - hh) > 4) { hh = document.body.offsetHeight; clearTimeout(tm); tm = setTimeout(measure, 200); } }).observe(document.body); }
  })();

  /* ---------- games: a carousel that plays by itself */
  (function () {
    var car = $('.car'), track = $('.track', car), games = $$('.game', track), dots = $$('.dot', car), hold = $('.hold', car);
    var cur = -1, held = calm, inView = false, timer, n = games.length;
    var vid = games.map(function (g) { return $('video', g); });
    function bar(i, v) { dots[i].style.setProperty('--p', v); }
    function run() {
      clearTimeout(timer);
      vid.forEach(function (v, i) { if (i !== cur) { v.pause(); } });
      if (cur < 0) return;
      var v = vid[cur];
      if (!inView || held) { v.pause(); return; }
      feed(v);
      var p = v.play();
      if (p && p.catch) p.catch(function () { timer = setTimeout(function () { if (inView && !held && v.paused) go(cur + 1); }, 7000); });
    }
    function set(i) {
      if (i === cur) return;
      if (cur >= 0) { games[cur].classList.remove('on'); dots[cur].classList.remove('on'); bar(cur, 0); }
      cur = i; games[i].classList.add('on'); dots[i].classList.add('on'); dots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      try { vid[i].currentTime = 0; } catch (e) {}
      run();
      if (inView) setTimeout(function () { var nx = vid[(i + 1) % n]; if (!nx.src) { feed(nx); nx.preload = 'auto'; } }, 2500);
    }
    function go(i) { i = (i + n) % n; var g = games[i]; track.scrollTo({ left: g.offsetLeft - (track.clientWidth - g.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); }
    var tick = 0;
    track.addEventListener('scroll', function () {
      if (tick) return;
      tick = requestAnimationFrame(function () {
        tick = 0; var mid = track.scrollLeft + track.clientWidth / 2, best = 0, d = 1e9;
        games.forEach(function (g, i) { var q = Math.abs(g.offsetLeft + g.offsetWidth / 2 - mid); if (q < d) { d = q; best = i; } });
        set(best);
      });
    }, { passive: true });
    vid.forEach(function (v, i) {
      v.addEventListener('timeupdate', function () { if (i === cur && v.duration) bar(i, (v.currentTime / v.duration).toFixed(3)); });
      v.addEventListener('ended', function () { if (i === cur) go(i + 1); });
    });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i); }); });
    $('.prev', car).addEventListener('click', function () { go(cur - 1); });
    $('.next', car).addEventListener('click', function () { go(cur + 1); });
    function label() { hold.classList.toggle('off', held); hold.setAttribute('aria-label', held ? 'Включить' : 'Остановить'); }
    hold.addEventListener('click', function () { held = !held; label(); run(); });
    track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); } });
    label(); set(0);
    if (canWatch) new IntersectionObserver(function (e) { inView = e[0].isIntersecting; run(); }, { threshold: .4 }).observe(track);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
  })();

  /* ---------- renaming example: runs by itself once, then on the button */
  var demo = $('.demo'), rename = $('#rename'), status = $('#rename-status');
  var rows = $$('.files li', demo), done = false, touched = false, timers = [];
  function setNames(to) {
    done = to;
    timers.forEach(clearTimeout);
    timers = rows.map(function (li, n) {
      return setTimeout(function () {
        var el = $('.fname', li);
        el.textContent = el.getAttribute(to ? 'data-new' : 'data-old');
        li.classList.toggle('done-row', to);
        el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip');
      }, calm ? 0 : n * 170);
    });
    rename.textContent = to ? 'Вернуть старые имена' : 'Переименовать';
    status.textContent = to ? 'Файлы получили понятные имена' : 'Старые имена возвращены';
  }
  rename.addEventListener('click', function () { touched = true; setNames(!done); });
  if (canWatch && !calm) {
    var once = new IntersectionObserver(function (e) {
      if (!e[0].isIntersecting) return;
      once.disconnect();
      setTimeout(function () { if (!touched) setNames(true); }, 1100);
    }, { threshold: .9 });
    once.observe($('.files', demo));
  }

  /* ---------- large screenshots; without <dialog> the plain links still work */
  var box = $('#box');
  if (!box || typeof box.showModal !== 'function') return;
  var body = $('.box-body', box);
  document.addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    var z = e.target.closest('[data-zoom]');
    if (!z) return;
    e.preventDefault();
    var img = new Image();
    img.src = z.getAttribute('href');
    img.alt = z.getAttribute('data-alt') || '';
    img.addEventListener('click', function () { img.classList.toggle('big-view'); });
    body.textContent = ''; body.appendChild(img);
    box.setAttribute('aria-label', img.alt);
    root.style.overflow = 'hidden';
    box.showModal();
  });
  $('.close', box).addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  box.addEventListener('close', function () { body.textContent = ''; root.style.overflow = ''; });
})();
