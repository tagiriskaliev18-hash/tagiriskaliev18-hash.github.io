(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calm = root.classList.contains('calm');
  var hover = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t * t * t * (t * (6 * t - 15) + 10); };
  var outE = function (t) { return 1 - Math.pow(1 - t, 3); };
  var NAV = 74;

  /* ---------- menu */
  var menu = $('#menu'), menuBtn = $('.menu-btn');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Закрыть' : 'Меню';
  }
  menuBtn.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', function (e) { if (menu.classList.contains('open') && !e.target.closest('.nav-in')) setMenu(false); });
  /* the light spot in the bar follows the chapter you are reading */
  var spots = $$('a', menu).map(function (a) { return { a: a, s: $(a.getAttribute('href')) }; }), here = $('.here'), hereAt = null, stop = $('#how');
  var bar = $('.nav'), pale = $$('.paper, .mint, .gray, .home'), lite = false;
  function spy() {
    var line = window.innerHeight * .42, found = null, l = pale.some(function (s) { var r = s.getBoundingClientRect(); return r.top <= 34 && r.bottom > 60; });
    if (l !== lite) { lite = l; bar.classList.toggle('lite', l); }
    spots.forEach(function (o) { if (o.s.getBoundingClientRect().top <= line) found = o; });
    if (stop.getBoundingClientRect().top <= line) found = null;
    if (found === hereAt) return;
    if (hereAt) { hereAt.a.classList.remove('on'); hereAt.a.removeAttribute('aria-current'); }
    hereAt = found; here.style.opacity = found ? 1 : 0;
    if (found) { found.a.classList.add('on'); found.a.setAttribute('aria-current', 'true'); here.style.width = found.a.offsetWidth + 'px'; here.style.transform = 'translateX(' + found.a.offsetLeft + 'px)'; }
  }

  /* ---------- clips start only while they are on screen */
  function feed(v) { if (!v.src && v.dataset.src) v.src = v.dataset.src; }
  function play(v) { feed(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  var canWatch = 'IntersectionObserver' in window;
  $$('.band h2, .stage h2, .tile h3, .cable h2, .final h2').forEach(function (h) { h.classList.add('foc'); });
  $$('.b, .offer').forEach(function (b, i) { b.classList.add('rise'); b.dataset.once = '1'; });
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
      list.forEach(function (e, n) {
        if (!e.isIntersecting) return;
        var t = e.target; rises.unobserve(t);
        if (t.dataset.once) t.style.transitionDelay = n * 90 + 'ms';
        t.classList.add('in');
        if (t.dataset.once) setTimeout(function () { t.classList.remove('rise', 'in'); t.style.transitionDelay = ''; }, 1500 + n * 90);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    $$('.rise, .foc').forEach(function (r) { rises.observe(r); });
  } else $$('.rise, .foc').forEach(function (r) { r.classList.add('in'); });
  if (hover) $$('.b.dark').forEach(function (b) {
    b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.setProperty('--mx', (e.clientX - r.left) + 'px'); b.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
  });

  /* ---------- drawn frames: a few arrive first, the rest fill the gaps */
  var waiting = {};
  window.PACK.on = function (n, o) { if (waiting[n]) waiting[n](o); };
  function Frames(name, n) { this.name = name; this.n = n; this.img = []; this.ok = []; this.count = 0; }
  Frames.prototype.load = function (each) {
    if (this.busy) return; this.busy = true;
    var me = this, queue = [], live = 0;
    function pump() {
      while (live < 4 && queue.length) (function (job) {
        live++;
        var im = new Image(), over = false;
        function done() {
          if (over) return; over = true; live--;
          if (im.naturalWidth) { me.ok[job[0]] = true; me.count++; if (each) each(); }
          pump();
        }
        im.onload = function () { if (im.decode) im.decode().then(done, done); else done(); };
        im.onerror = done;
        im.src = 'data:image/webp;base64,' + job[1];
        me.img[job[0]] = im;
      })(queue.shift());
    }
    waiting[me.name] = function (o) { for (var k in o) queue.push([+k, o[k]]); window.PACK.s[me.name] = {}; pump(); };
    function add(part, then) { var s = document.createElement('script'); s.src = 'fr/' + me.name + part + '.js'; s.async = true; if (then) s.onload = then; document.head.appendChild(s); }
    add('-a', function () { add('-b'); });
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
    spy();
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
    if (hereAt) { hereAt.a.classList.remove('on'); hereAt = null; }
    wake();
  }

  /* ---------- games: one fills the screen, the next grows out of its card */
  var games = (function () {
    var arena = $('.arena'), cards = $$('.g', arena), texts = $$('.t', arena), segs = $$('.seg', arena), hold = $('.hold', arena), N = cards.length;
    var vid = cards.map(function (c) { return $('video', c); }), art = cards.map(function (c) { return $('.art', c); }), names = cards.map(function (c) { return $('.g-name', c); });
    var W = 0, H = 0, cw, ch, gap, X0, Y0, R, tall = false, pos = 0, dir = 1, held = calm, seen = false, covered = false, mv = null, drag = null, id = 0, shown = -2, slot = [], timer, posters = false;
    var mx = 0, my = 0, px = 0, py = 0;
    var wrap = function (i) { return ((i % N) + N) % N; };
    function src(v) { var s = tall ? v.dataset.tall : v.dataset.src; if (v.getAttribute('src') !== s) { v.src = s; } }
    function start(i, again) {
      var v = vid[i]; src(v);
      if (again) { try { v.currentTime = 0; } catch (e) {} }
      if (held || !seen || covered) return;
      var p = v.play();
      clearTimeout(timer);
      if (p && p.catch) p.catch(function () { timer = setTimeout(function () { if (seen && !covered && !held && v.paused && !drag && !mv) go(1); }, 7000); });
    }
    function rest() { var c = wrap(Math.round(pos)); vid.forEach(function (v, i) { if (i !== c || held || !seen || covered) v.pause(); }); if (!held && seen && !covered && vid[c].paused) start(c); }
    function bar() { var c = wrap(Math.round(pos)); segs.forEach(function (s, i) { var v = vid[i]; s.style.setProperty('--p', i < c ? 1 : i > c ? 0 : v.duration ? (v.currentTime / v.duration).toFixed(3) : 0); }); }
    function text(i) {
      if (i === shown) return;
      texts.forEach(function (t, n) {
        if (n === i) { t.classList.remove('gone'); void t.offsetWidth; t.classList.add('on'); }
        else if (t.classList.contains('on')) { t.classList.remove('on'); t.classList.add('gone'); (function (t) { setTimeout(function () { if (!t.classList.contains('on')) t.classList.remove('gone'); }, 520); })(t); }
      });
      shown = i;
    }
    function put(i, x, y, w, h, r, z, k) {
      var s = cards[i].style;
      s.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; s.width = w.toFixed(1) + 'px'; s.height = h.toFixed(1) + 'px'; s.borderRadius = r.toFixed(1) + 'px'; s.zIndex = z;
      s.setProperty('--k', k.toFixed(3));
      var a = 1 - seg(k, .28, .72); art[i].style.opacity = a; art[i].style.visibility = a ? 'visible' : 'hidden';
      names[i].style.opacity = 1 - seg(k, 0, .22);
      cards[i].classList.toggle('wait', k === 0);
    }
    function draw() {
      var fl = Math.floor(pos + 1e-5), u = pos - fl; if (u < 2e-4) u = 0;
      cards.forEach(function (c, i) {
        var d = wrap(i - fl), v = vid[i], zoom = 1;
        if (d === 0) { put(i, 0, 0, W, H, 0, 1, 1); zoom = 1 + .07 * u; v.style.opacity = 1 - .45 * u; slot[i] = 0; }
        else {
          v.style.opacity = 1;
          if (d === 1 && u > 0) {
            var a = 1 - Math.pow(1 - u, 1.7), b = Math.pow(u, 1.12), l = mix(X0, 0, a), t = mix(Y0, 0, a), r = mix(X0 + cw, W, b), q = mix(Y0 + ch, H, b);
            put(i, l, t, r - l, q - t, mix(R * (1 + .5 * u), 0, seg(u, .6, 1)), 3, u); zoom = 1.12 - .12 * u;
          } else put(i, X0 + (d - u - 1) * (cw + gap), Y0, cw, ch, R, 5, 0);
          if (d === N - 1 && slot[i] === 0 && u === 0) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
          slot[i] = d;
        }
        v.style.transform = 'translate3d(' + (-px * 16).toFixed(1) + 'px,' + (-py * 10).toFixed(1) + 'px,0) scale(' + (zoom * (hover ? 1.03 : 1)).toFixed(4) + ')';
      });
      if (u === 0) text(wrap(fl)); else if (dir > 0) text(u > .46 ? wrap(fl + 1) : u < .06 ? wrap(fl) : -1); else text(u < .54 ? wrap(fl) : u > .94 ? wrap(fl + 1) : -1);
      bar();
    }
    function frame(t) {
      id = 0; var more = false;
      if (mv) {
        if (!mv.t0) mv.t0 = t;
        var k = clamp((t - mv.t0) / mv.ms, 0, 1), e = mv.soft ? outE(k) : k < .5 ? 8 * k * k * k * k : 1 - Math.pow(-2 * k + 2, 4) / 2;
        pos = mv.a + (mv.b - mv.a) * e;
        if (k >= 1) { pos = wrap(Math.round(mv.b)); mv = null; draw(); rest(); } else more = true;
      }
      if (Math.abs(mx - px) + Math.abs(my - py) > .002) { px += (mx - px) * .07; py += (my - py) * .07; more = true; }
      draw();
      if (more) tick();
    }
    function tick() { if (!id) id = requestAnimationFrame(frame); }
    function move(to, ms, soft) {
      dir = to >= pos ? 1 : -1;
      if (calm) { pos = wrap(Math.round(to)); draw(); rest(); return; }
      mv = { a: pos, b: to, ms: ms, soft: soft }; tick();
    }
    function go(step) {
      if (mv && !mv.soft && step) { if (Math.abs(pos - mv.b) > .35) return; pos = wrap(Math.round(mv.b)); mv = null; }
      var c = Math.round(pos), to = c + step; pos = clamp(pos, c - .5, c + .5);
      start(wrap(to), true); move(to, (W < 700 ? 950 : 1200) + 260 * (Math.abs(step) - 1));
    }
    function size() {
      W = arena.clientWidth; H = arena.clientHeight;
      var small = W <= 700, low = H <= 480, m = small ? 16 : Math.max(28, (W - 1180) / 2), pad, was = tall;
      tall = H > W * 1.05;
      if (small) { cw = (W - 32 - 20 - 66) / 3; ch = cw * 1.36; gap = 10; pad = 18; X0 = m; R = 20; }
      else { cw = clamp(W * .128, 138, 214); ch = Math.min(cw * 1.44, H * (low ? .42 : .34)); cw = Math.min(cw, ch / 1.18); gap = 16; pad = low ? 18 : Math.max(34, H * .052); X0 = W - m - 3 * cw - 2 * gap; R = 26; }
      Y0 = H - ch - pad;
      [['--m', m], ['--pad', pad], ['--ch', ch], ['--tw', X0 - m - 28], ['--lift', small || low ? 0 : Math.max(0, 246 - ch)]].forEach(function (p) { arena.style.setProperty(p[0], p[1].toFixed(1) + 'px'); });
      if (was !== tall && posters) { posters = false; dress(); vid.forEach(function (v) { if (v.getAttribute('src')) src(v); }); }
      draw();
    }
    function dress() { if (posters) return; posters = true; vid.forEach(function (v) { v.poster = v.dataset.src.replace('video/g-', 'img/gp-').replace('.mp4', tall ? '-m.webp' : '.webp'); }); src(vid[wrap(Math.round(pos))]); }

    vid.forEach(function (v, i) {
      v.addEventListener('timeupdate', function () { if (i === wrap(Math.round(pos))) { bar(); if (v.duration && v.currentTime > 2) { var n = vid[wrap(i + 1)]; if (!n.getAttribute('src')) { src(n); n.preload = 'auto'; } } } });
      v.addEventListener('ended', function () { if (i === wrap(Math.round(pos)) && !drag && !mv) go(1); });
    });
    arena.addEventListener('pointerdown', function (e) {
      if (e.button || e.target.closest('a,button') || mv && !mv.soft) return;
      mv = null; drag = { x: e.clientX, y: e.clientY, p: pos, id: e.pointerId, card: e.target.closest('.g'), lx: e.clientX, lt: e.timeStamp, v: 0 };
    });
    arena.addEventListener('pointermove', function (e) {
      if (hover && !drag && e.pointerType === 'mouse' && !calm) { mx = (e.clientX / W - .5) * 2; my = (e.clientY / H - .5) * 2; tick(); }
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.abs(dx) < 9) { if (Math.abs(dy) > 14) drag = null; return; }
        if (Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
        drag.on = true; drag.x = e.clientX; dx = 0; arena.classList.add('drag');
        try { arena.setPointerCapture(e.pointerId); } catch (x) {}
      }
      var dt = Math.max(1, e.timeStamp - drag.lt); drag.v = mix(drag.v, (e.clientX - drag.lx) / dt, .5); drag.lx = e.clientX; drag.lt = e.timeStamp;
      var to = drag.p - clamp(dx / (W * (W < 700 ? .8 : .5)), -1, 1), side = to > drag.p ? 1 : -1;
      if (side !== drag.side && Math.abs(to - drag.p) > .01) { drag.side = side; start(wrap(Math.round(drag.p) + side), true); }
      dir = side; pos = to; tick();
    });
    function drop(e, lost) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null; arena.classList.remove('drag');
      if (!d.on) {
        if (!lost && d.card) { var i = cards.indexOf(d.card), n = wrap(i - Math.round(pos)); if (n) go(n); }
        return;
      }
      var moved = pos - d.p, step = lost ? 0 : Math.abs(d.v) > .35 ? (d.v < 0 ? 1 : -1) : Math.abs(moved) > .32 ? (moved > 0 ? 1 : -1) : 0;
      if (step && moved && (step > 0) !== (moved > 0)) step = 0;
      var b = d.p + step; move(b, 420 + 520 * Math.abs(b - pos), true);
    }
    arena.addEventListener('pointerup', function (e) { drop(e); });
    arena.addEventListener('pointercancel', function (e) { drop(e, true); });
    arena.addEventListener('dragstart', function (e) { e.preventDefault(); });
    var wheelAt = 0;
    arena.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) < 24 || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.4) return;
      e.preventDefault(); if (e.timeStamp - wheelAt < 1100) return; wheelAt = e.timeStamp; go(e.deltaX > 0 ? 1 : -1);
    }, { passive: false });
    arena.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
    segs.forEach(function (s, i) { s.addEventListener('click', function () { var n = wrap(i - Math.round(pos)); if (n) go(n === N - 1 ? -1 : n); }); });
    $('.prev', arena).addEventListener('click', function () { go(-1); });
    $('.next', arena).addEventListener('click', function () { go(1); });
    function label() { hold.classList.toggle('off', held); hold.setAttribute('aria-label', held ? 'Включить' : 'Остановить'); }
    hold.addEventListener('click', function () { held = !held; label(); rest(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) rest(); });
    label(); size();
    if (canWatch) {
      new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { dress(); o.disconnect(); } }, { rootMargin: '120% 0px' }).observe(arena);
      new IntersectionObserver(function (e) { seen = e[0].isIntersecting; rest(); }, { threshold: .45 }).observe(arena);
    } else { seen = true; dress(); }
    return { size: size, cover: function (c) { if (c !== covered) { covered = c; rest(); } } };
  })();

  if (!calm) (function () {
    var F = window.FRAMES, story = $('.story'), pin = $('.pin'), intro = $('.intro'), glow = $('.glow'), beats = $$('.beat'), lines = $$('.intro h1 span');
    var fine = Math.min(window.innerWidth, 1300) * (window.devicePixelRatio || 1) > 820;
    var open = new Frames(fine ? 'open' : 'open-s', F.lap.length), turn = new Frames(fine ? 'turn' : 'turn-s', F.tel.length);
    if (!fine) { $('#mac canvas').width = 720; $('#mac canvas').height = 540; $('.bye canvas').width = 720; $('.bye canvas').height = 540; }
    var mac = new Device($('#mac'), open, F.lap, .75, .625), tel = new Device($('#phone'), turn, F.tel, 1.9, 844 / 390), bye = new Device($('.bye'), open, F.lap, .75, .625);
    var reel = $('.reel'), pages = $$('.page', reel), fingers = $('.fingers'), macVideos = pages.map(function (p) { return $('video', p); });
    var P = {}, go = 0, started = false, shown = false, on = -1;

    open.load(function () {
      if (!shown && open.ok[0]) { shown = true; mac.show(0); }
      if (!started && open.count >= 13) { started = true; wake(); }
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
    function rightOf(el) { var r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; }

    tracks.push({
      measure: function (y) {
        var r = story.getBoundingClientRect(); vh = pin.offsetHeight;
        this.from = r.top + y; this.to = this.from + r.height - vh;
        var tall = vw <= 900 && vh > vw, W;
        var cap = parseFloat(getComputedStyle(beats[0]).fontSize) * (tall ? 2.25 : 1.15) + vh * .042;
        if (!tall) {
          W = Math.min((vh - NAV - cap - 10) / .675, vw * .96 / .84, 1560);
          if (!(this.cur > .01) || !P.edge) P.edge = Math.max.apply(0, lines.map(rightOf));
          var edge = P.edge, rw = Math.min((vw - 26 - edge - 26) / .834, (vh - NAV - 20) / .675, 1200);
          P = { edge: edge, rest: [edge + 26 + rw * .417 + Math.max(0, vw - 26 - edge - 26 - rw * .834) / 2, NAV + (vh - NAV) / 2, rw / W], mid: [vw / 2, NAV + cap + .5 * .675 * W], side: [vw * .39, NAV + cap + .52 * .675 * W, .86] };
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

    /* small things float at their own depth */
    $$('[data-drift]').forEach(function (el) {
      var far = +el.dataset.drift, box = el.parentNode;
      tracks.push({
        measure: function (y) { var r = box.getBoundingClientRect(); this.from = r.top + y - window.innerHeight; this.to = r.bottom + y; this.k = vw > 700 ? 1 : 0; },
        draw: function (p) { el.style.transform = this.k ? 'translate3d(0,' + ((.5 - p) * 2 * far).toFixed(1) + 'px,0)' : ''; }
      });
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

    /* the cable opens layer by layer */
    var cable = $('.cable'), cab = $('.cab'), cv = $('canvas', cab), cx = cv.getContext('2d', { alpha: false }), names = $$('.layers li'), cf = null, cAt = -1;
    tracks.push({
      measure: function (y) {
        var r = cable.getBoundingClientRect(), h = $('.cable-pin').offsetHeight, up = vw <= 700, kind = up ? 't' : 'w', me = this;
        this.from = r.top + y - h * .55; this.to = r.top + y + r.height - h;
        if (this.kind !== kind) { this.kind = kind; cf = new Frames('cab-' + kind, 48); cAt = -1; cv.width = up ? 760 : 1600; cv.height = up ? 1100 : 700; }
        var w = cab.offsetWidth, H = cab.offsetHeight;
        window.CAB[kind].forEach(function (c, i) {
          var li = names[i], a = up ? i < 3 : i % 2 === 0, x, t, g;
          if (up) { g = .085; x = a ? Math.min(c[0], c[2]) - g : Math.max(c[0], c[2]) + g; t = Math.min((c[1] + c[3]) / 2, .925); li.style.setProperty('--l', (g * w - 12) + 'px'); }
          else { g = i % 2 ? .13 : .15; x = a ? c[0] : c[2]; t = a ? Math.min(c[1], c[3]) - g : Math.max(c[1], c[3]) + g; li.style.setProperty('--l', (g * H - 16) + 'px'); }
          li.className = (a ? 'up' : 'down') + (li.classList.contains('lit') ? ' lit' : '');
          li.style.setProperty('--x', (x * 100).toFixed(2) + '%'); li.style.setProperty('--y', (t * 100).toFixed(2) + '%');
        });
        if (this.cur != null) me.draw(this.cur);
      },
      draw: function (p) {
        this.p = p; if (!cf) return;
        if (window.pageYOffset > this.from - vh * 2.5) { var me = this; cf.load(function () { me.draw(me.p); }); }
        var i = cf.near(Math.round(seg(p, .16, .80) * 47));
        if (i >= 0 && i !== cAt) { cAt = i; cx.drawImage(cf.img[i], 0, 0, cv.width, cv.height); }
        names.forEach(function (li, n) { li.classList.toggle('lit', p > .74 + (6 - n) * .026); });
      }
    });

    /* games stop playing once the next sheet has covered them */
    var playBox = $('.play');
    tracks.push({
      measure: function (y) { var r = playBox.getBoundingClientRect(); this.from = r.top + y; this.to = this.from + r.height / 2; games.size(); },
      draw: function (p) { games.cover(p > .72); }
    });

    /* three steps light up */
    var steps = $('.steps'), lis = $$('li', steps);
    tracks.push({
      measure: function (y) {
        var r = steps.getBoundingClientRect(), h = window.innerHeight, up = vw <= 900, end = lis[2].offsetTop;
        this.at = lis.map(function (li, i) { return up ? li.offsetTop / r.height : i / 2; }); this.max = up ? end / r.height : 1;
        this.from = r.top + y - h * (up ? .72 : .8); this.to = r.top + y + (up ? end : 0) - h * (up ? .52 : .36);
      },
      draw: function (p) { var v = p * this.max, at = this.at; steps.style.setProperty('--p', v.toFixed(4)); lis.forEach(function (li, i) { li.classList.toggle('lit', p > .02 && v >= at[i] - .015); }); }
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
  else {
    /* calm version: still pictures, nothing moves by itself */
    window.addEventListener('scroll', spy, { passive: true });
    window.addEventListener('resize', games.size);
    $$('.layers').forEach(function (l) { l.style.display = 'none'; });
    var cc = $('.cab canvas'), cf0 = new Frames('cab-w', 48); cf0.load(function () { if (cf0.ok[47]) cc.getContext('2d').drawImage(cf0.img[47], 0, 0, cc.width, cc.height); });
    $$('.steps li').forEach(function (l) { l.classList.add('lit'); });
  }

  /* ---------- renaming example: repeats by itself until someone presses the button */
  var demo = $('.demo'), rename = $('#rename'), status = $('#rename-status');
  var rows = $$('.files li', demo), done = false, touched = false, timers = [], again;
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
    if (touched) status.textContent = to ? 'Файлы получили понятные имена' : 'Старые имена возвращены';
  }
  rename.addEventListener('click', function () { touched = true; clearTimeout(again); setNames(!done); });
  if (canWatch && !calm) {
    var cycle = function () { if (touched) return; setNames(!done); again = setTimeout(cycle, done ? 5200 : 1700); };
    new IntersectionObserver(function (e) { clearTimeout(again); if (e[0].isIntersecting && !touched) again = setTimeout(cycle, done ? 4000 : 1100); }, { threshold: .8 }).observe($('.files', demo));
  }

  /* ---------- course: the teacher answers, the table does it */
  (function () {
    var box = $('.lesson'), fx = $('.fx span', box), cell = $('.cell span', box), F = '=СУММ(B1:B3)', jobs = [];
    function set(s) { box.className = box.className.replace(/\s?\b(s[0-3]|typing|pick|solved)\b/g, '') + ' ' + s; }
    function at(ms, f) { jobs.push(setTimeout(f, ms)); }
    function clear() { jobs.forEach(clearTimeout); jobs = []; }
    function end() { set('s3 solved'); fx.textContent = F; cell.textContent = '78\u00a0000'; }
    function run() {
      clear(); set('s0'); fx.textContent = ''; cell.textContent = '';
      at(500, function () { set('s1'); }); at(1300, function () { set('s2'); }); at(2700, function () { set('s3'); });
      var t = 3900; at(t, function () { set('s3 typing'); });
      F.split('').forEach(function (c, i) { t += c === '(' || c === ':' ? 190 : 95; at(t, function () { fx.textContent = cell.textContent = F.slice(0, i + 1); if (i >= 7) set('s3 typing pick'); }); });
      at(t + 750, end); at(t + 5600, run);
    }
    if (calm || !canWatch) { end(); return; }
    set('s0');
    new IntersectionObserver(function (e) { if (e[0].isIntersecting) { if (!jobs.length) run(); } else { clear(); end(); } }, { threshold: .3 }).observe(box);
  })();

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
