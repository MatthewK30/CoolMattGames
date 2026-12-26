// The objects floating around the headline. Zero gravity: each one drifts near
// its own spot, bumps into its neighbours, and can be grabbed, thrown or clicked
// to play. Physics by matter.js, drawn with plain images so phones keep up.
window.CMGToys = (function () {
  var host = document.getElementById('pile');
  var hero = document.getElementById('hero');
  var copy = hero.querySelector('.hero-copy');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var M = window.Matter;
  var STEP = 1000 / 60;
  var engine, toys = [], onPlay = function () {}, raf = 0, last = 0, acc = 0, time = 0, visible = true, paused = false;
  var W = 0, H = 0, held = null, label, spin = 0, chosen = null;
  var aim = { x: 0, y: 0, tx: 0, ty: 0 };   // where the mouse is, -1 to 1: far objects follow it a little

  function shape(id) { return (window.HULLS && HULLS[id]) || [[.1, .1], [.9, .1], [.9, .9], [.1, .9]]; }

  // Spots: a ring around the headline on wide screens, bands above and below it on phones
  function spots(n) {
    var out = [], i, cr = copy.getBoundingClientRect(), hr = host.getBoundingClientRect();
    if (W < 760) {
      var top = cr.top - hr.top, bottom = H - (cr.bottom - hr.top), up = Math.ceil(n / 2);
      var s = Math.min(W / 4.1, (Math.min(top, bottom) - 6) / 1.95);
      for (i = 0; i < n; i++) {
        var high = i % 2 === 0, k = i >> 1, m = high ? up : n - up, first = Math.ceil(m / 2), row = k < first ? 0 : 1;
        var count = row ? m - first : first, col = row ? k - first : k;
        var y = row ? .28 : .74;
        out.push({ x: W * (col + .5) / count, y: high ? top * y : H - bottom * y, s: s });
      }
      return out;
    }
    var size = Math.max(96, Math.min(196, Math.sqrt(W * H * .3 / Math.max(10, n))));
    var rx = W / 2 - size * .62, ry = H / 2 - size * .56, len = [0], N = 360;
    function at(a) { return { x: Math.cos(a) * rx, y: Math.sin(a) * ry }; }
    for (i = 1; i <= N; i++) { var p = at((i - 1) / N * 6.2832), q = at(i / N * 6.2832); len.push(len[i - 1] + Math.hypot(q.x - p.x, q.y - p.y)); }
    for (i = 0; i < n; i++) {
      var want = (i + .5) / n * len[N], j = 0;
      while (len[j] < want) j++;
      var o = at(j / N * 6.2832), side = Math.abs(o.x) / rx;
      var pull = side > .8 && i % 2 ? .86 : 1;   // stagger the sides so it reads as depth, not a border
      out.push({ x: W / 2 + o.x * pull, y: H / 2 + o.y, s: size });
    }
    return out;
  }

  function build() {
    W = host.clientWidth; H = host.clientHeight;
    if (!M || !W || !toys.length) return;
    cancelAnimationFrame(raf); raf = 0; held = chosen = null; spin = 0;
    engine = M.Engine.create({ positionIterations: 6, velocityIterations: 4 });
    engine.gravity.y = 0;
    var at = spots(toys.length), n = toys.length;
    toys.forEach(function (t, i) {
      var spot = at[(i * 5) % n] && n % 5 ? at[(i * 5) % n] : at[i];   // spread featured games around the ring
      var s = t.s = Math.round(spot.s * t.size * (W < 760 ? 1 : [1.08, .9, 1, .84][i % 4]));
      var pts = shape(t.art).map(function (p) { return { x: p[0] * s, y: p[1] * s }; });
      var c = M.Vertices.centre(pts);
      t.ox = c.x; t.oy = c.y; t.hx = spot.x; t.hy = spot.y; t.phase = i * 2.4; t.depth = .4 + (i * 7 % 10) / 10; t.lean = ((i * 3) % 7 - 3) * .045;
      // start well outside the frame and drift in
      var ax = spot.x - W / 2, ay = spot.y - H / 2;
      t.body = M.Bodies.fromVertices(W / 2 + ax * (reduced ? 1 : 1.9), H / 2 + ay * (reduced ? 1 : 2.1), [pts], { restitution: .5, friction: .02, frictionAir: 0, density: .001 });
      M.Body.setAngle(t.body, reduced ? t.lean : t.lean + (i % 2 ? .9 : -.9));
      t.el.style.width = t.el.style.height = s + 'px';
      t.el.style.transformOrigin = c.x + 'px ' + c.y + 'px';
      keep(t);
      M.Composite.add(engine.world, t.body);
    });
    host.classList.add('ready');
    if (reduced) draw(1); else run();
  }
  function keep(t) { t.px = t.body.position.x; t.py = t.body.position.y; t.pa = t.body.angle; }

  function step() {
    time += STEP / 1000;
    aim.x += (aim.tx - aim.x) * .04; aim.y += (aim.ty - aim.y) * .04;
    toys.forEach(function (t) {
      var b = t.body, v = b.velocity; keep(t);
      if (b === held) return;
      var x = t.hx + Math.sin(time * .5 + t.phase) * 11 - aim.x * 20 * t.depth;
      var y = t.hy + Math.cos(time * .42 + t.phase * 1.7) * 13 - aim.y * 14 * t.depth;
      var k = .0011, drag = .958;
      if (t === chosen) { x = W / 2; y = H / 2; k = .009; drag = .86; }
      var dx = x - b.position.x, dy = y - b.position.y, vx = v.x * drag + dx * k, vy = v.y * drag + dy * k;
      if (spin && t !== chosen) {   // Shuffle: everything orbits the headline
        var rx = (b.position.x - W / 2) / (W / 2), ry = (b.position.y - H / 2) / (H / 2);
        vx += -ry * spin * W / 1000; vy += rx * spin * H / 1000;
      }
      M.Body.setVelocity(b, { x: vx, y: vy });
      var lean = t === chosen ? 0 : t.lean + Math.sin(time * .36 + t.phase) * .09, turn = Math.atan2(Math.sin(lean - b.angle), Math.cos(lean - b.angle));
      M.Body.setAngularVelocity(b, b.angularVelocity * .965 + turn * .0011);
    });
    M.Engine.update(engine, STEP);
  }

  function draw(k) {
    toys.forEach(function (t) {
      var b = t.body, x = t.px + (b.position.x - t.px) * k, y = t.py + (b.position.y - t.py) * k, a = t.pa + (b.angle - t.pa) * k;
      t.el.style.transform = 'translate3d(' + (x - t.ox).toFixed(2) + 'px,' + (y - t.oy).toFixed(2) + 'px,0) rotate(' + a.toFixed(4) + 'rad)';
    });
    if (label.toy) placeLabel(label.toy);
  }

  function frame(now) {
    raf = 0;
    if (!visible || paused || document.hidden || !engine) return;
    acc += Math.min(50, now - last); last = now;
    while (acc >= STEP) { step(); acc -= STEP; }
    draw(acc / STEP);
    raf = requestAnimationFrame(frame);
  }
  function run() {
    if (raf || !engine || reduced) return;
    last = performance.now(); acc = 0; raf = requestAnimationFrame(frame);
  }

  function placeLabel(t) {
    var w = label.w, x = Math.max(10, Math.min(W - w - 10, t.body.position.x - w / 2));
    var below = t.body.bounds.max.y + 14, y = below > H - 44 ? t.body.bounds.min.y - 50 : below;
    label.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
  }
  // Pointing at an object turns the page's light to its colour and dims the rest
  function over(t) {
    if (label.toy === t) return;
    if (label.toy) label.toy.el.classList.remove('over');
    label.toy = t;
    label.el.classList.toggle('on', !!t);
    hero.classList.toggle('lit', !!t);
    if (t) hero.style.setProperty('--lit', t.tint); else hero.style.removeProperty('--lit');
    CMGGlow.tint(t && t.tint);
    if (t) { t.el.classList.add('over'); label.el.textContent = t.title; label.w = label.el.offsetWidth; placeLabel(t); }
  }

  function bind(t) {
    var grip = null, moved = 0, sx, sy, down = 0;
    function at(e) { var r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    t.el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && !held && !spin) over(t); });
    t.el.addEventListener('pointerleave', function () { if (!held && !spin) over(null); });
    t.el.addEventListener('pointerdown', function (e) {
      if (e.button || held || spin) return;
      moved = 0; sx = e.clientX; sy = e.clientY; down = 1;
      t.el.setPointerCapture(e.pointerId);
      if (reduced || !engine) return;
      var p = at(e), b = t.body;
      grip = M.Constraint.create({ pointA: p, bodyB: b, pointB: { x: p.x - b.position.x, y: p.y - b.position.y }, length: 0, stiffness: .14, damping: .14 });
      held = b; M.Composite.add(engine.world, grip);
      t.el.classList.add('held'); over(t);
    });
    t.el.addEventListener('pointermove', function (e) {
      if (!down) return;
      moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy));
      if (grip) { var p = at(e); grip.pointA.x = Math.max(0, Math.min(W, p.x)); grip.pointA.y = Math.max(0, Math.min(H, p.y)); }
    });
    function drop(e) {
      if (!down) return;
      down = 0;
      if (grip) {
        M.Composite.remove(engine.world, grip); grip = null; held = null;
        var v = t.body.velocity, sp = Math.hypot(v.x, v.y), max = 30;
        if (sp > max) M.Body.setVelocity(t.body, { x: v.x / sp * max, y: v.y / sp * max });
        t.el.classList.remove('held');
      }
      if (e.type === 'pointerup' && moved < 8) { over(null); onPlay(t.id, e); }
      else if (e.pointerType !== 'mouse' || !t.el.matches(':hover')) over(null);
    }
    t.el.addEventListener('pointerup', drop);
    t.el.addEventListener('pointercancel', drop);
    t.el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  function set(list, play) {
    onPlay = play;
    var key = list.map(function (g) { return g.id; }).join();
    if (key === set.key) return;
    set.key = key;
    host.innerHTML = '';
    label = { el: document.createElement('div'), toy: null, w: 0 };
    label.el.className = 'toy-name';
    toys = list.map(function (g, i) {
      var el = document.createElement('div'), img = new Image();
      el.className = 'toy'; img.alt = ''; img.draggable = false; img.src = 'art/' + g.art + '.webp';
      el.style.setProperty('--c', g.bg); el.style.setProperty('--i', i);
      el.appendChild(img); host.appendChild(el);
      var t = { id: g.id, art: g.art, title: g.title, tint: g.bg, size: g.size || 1, el: el };
      bind(t); return t;
    });
    host.appendChild(label.el);
    build();
  }

  // "Shuffle": the ring spins up, the light flicks through games, slows down and
  // lands on one, which flies to the middle. Then its game opens.
  function surprise(id, done) {
    var t = toys.find(function (x) { return x.id === id; });
    if (!t || !t.body || reduced || !visible) return done(null);
    var order = toys.filter(function (x) { return x !== t; }).sort(function () { return Math.random() - .5; }).slice(0, 8), i = 0;
    spin = 1.5; hero.classList.add('spinning');
    (function next() {
      if (i < order.length) { over(order[i]); i++; spin *= .9; return setTimeout(next, 55 + i * i * 2.4); }
      chosen = t; over(t); t.el.classList.add('chosen'); spin = .3;
      setTimeout(function () {
        var r = host.getBoundingClientRect(), p = t.body.position;
        done({ clientX: r.left + p.x, clientY: Math.max(60, r.top + p.y) });
        setTimeout(function () { spin = 0; chosen = null; over(null); t.el.classList.remove('chosen'); hero.classList.remove('spinning'); }, 500);
      }, 760);
    }());
  }

  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    aim.tx = e.clientX / innerWidth * 2 - 1; aim.ty = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) run(); }).observe(hero);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
  var rt;
  addEventListener('resize', function () {
    clearTimeout(rt);
    // Phones fire resize when the address bar hides; only rebuild when the width changes
    rt = setTimeout(function () { if (Math.abs(host.clientWidth - W) > 4 || Math.abs(host.clientHeight - H) > 90) build(); }, 200);
  });
  if (document.fonts) document.fonts.ready.then(function () { if (engine && host.clientWidth < 760) build(); });

  return { set: set, surprise: surprise, pause: function (p) { paused = p; if (!p) run(); }, _state: function () { return { toys: toys, W: W, H: H, running: !!raf }; } };
}());
