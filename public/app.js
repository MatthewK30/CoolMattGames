// CoolMattGames: library, filters, info panel, player, theme and admin.
// Which games exist: games.js + the admin list (/api/custom-games).
// How they look: catalog.js. The floating objects: toys.js. The light: glow.js.

var $ = function (id) { return document.getElementById(id); };
var store = {
  get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
var CMG_SID = (function () {
  var s;
  try { s = sessionStorage.getItem('cmg-sid'); } catch (e) {}
  if (!s) {
    s = Math.random().toString(36).slice(2) + Date.now().toString(36);
    try { sessionStorage.setItem('cmg-sid', s); } catch (e) {}
  }
  return s;
})();

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function icon(name) {
  var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  s.setAttribute('class', 'ic'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.appendChild(u);
  return s;
}
function toast(msg) {
  var t = $('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 2200);
}

// ── Library ──────────────────────────────────────────────────
var ADMIN_SESSION_KEY = 'cmg-admin-session';
var CACHE_KEY = 'cmg-library';
var storedGames = [];
var activeGames = [];
function renderAdminGameList() {}

async function fetchCustomGames() {
  try {
    var r = await fetch('/api/custom-games');
    var data = await r.json();
    return Array.isArray(data) ? data : null;
  } catch (e) { return null; }
}

function mergeLibrary(gistGames) {
  var localIds = {};
  var map = {};
  var order = [];
  GAMES.forEach(function (game) {
    localIds[game.id] = true;
    map[game.id] = Object.assign({}, game);
    order.push(game.id);
  });
  (gistGames || []).forEach(function (game) {
    if (!game || !game.id) return;
    if (game.removed) {
      delete map[game.id];
      if (order.indexOf(game.id) === -1) order.push(game.id);
      return;
    }
    var merged = Object.assign({}, map[game.id] || {}, game);
    merged.custom = !localIds[game.id] || !!game.custom;
    if (order.indexOf(game.id) === -1) order.push(game.id);
    map[game.id] = merged;
  });
  return order.filter(function (id) { return !!map[id]; }).map(function (id) { return map[id]; });
}

// Adds the display details from catalog.js, with sensible fallbacks
var PALETTE = ['#ff2b45', '#2f7bff', '#3dff9a', '#9a5cff', '#ff7a1f', '#22e6ff'];
var TAG_GROUPS = [
  ['friends', /MULTI|CO-?OP|ONLINE|TOURNAMENT|BATTLE ROYALE/], ['solo', /SOLO|SINGLE/], ['sports', /SPORT|GOLF|SOCCER|BASKET/],
  ['racing', /RAC|DRIFT|DRIVING/], ['action', /ACTION|FIGHT|SHOOT|FPS|ARCADE|ROYALE/], ['brain', /PUZZLE|STRATEGY|CARD|DEDUCTION|WORD|TRIVIA/]
];
function dress(game) {
  var slug = String(game.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  var c = CATALOG[game.id] || CATALOG[slug] || {};
  var tags = (game.tags || []).join(' ').toUpperCase();
  var hash = 0;
  for (var i = 0; i < game.id.length; i++) hash = (hash * 31 + game.id.charCodeAt(i)) >>> 0;
  var desc = String(c.desc || game.description || '');
  var url = c.moved && String(game.url).indexOf(c.moved[0]) === 0 ? c.moved[1] : game.url;
  var first = desc.split(/(?<=[.!?])\s/)[0] || '';
  return {
    id: game.id, url: url, desc: desc, creator: String(game.creator || 'Unknown'),
    title: c.title || game.name,
    line: c.line || first,
    players: c.players || '',
    groups: c.groups || TAG_GROUPS.filter(function (t) { return t[1].test(tags); }).map(function (t) { return t[0]; }),
    bg: c.bg || (/^#[0-9a-f]{6}$/i.test(game.color || '') ? game.color : PALETTE[hash % PALETTE.length]),
    art: c.art || 'joystick', hasArt: !!c.art, size: c.size,
    scene: !!c.scene,
    shot: c.shot ? 'shots/' + c.shot + '.webp' : (game.coverImage || 'images/' + game.id + '-cover.png?v=' + (game.coverVersion || 1)),
    featured: !!game.featured,
    find: [game.name, c.title, game.creator, tags, (c.groups || []).join(' ')].join(' ').toLowerCase()
  };
}
function nice(name) { return name === 'MATTYB' ? 'MattyB' : name.charAt(0) + name.slice(1).toLowerCase(); }
function byId(id) { return games.find(function (g) { return g.id === id; }); }
function safeUrl(u) { return /^https?:\/\//i.test(u || ''); }

var games = [];
var filter = { group: 'all', text: '', creator: '' };
var live = {};

function useLibrary(custom) {
  storedGames = custom;
  activeGames = mergeLibrary(custom);
  games = activeGames.filter(function (g) { return safeUrl(g.url); }).map(dress);
  games.sort(function (a, b) { return b.featured - a.featured; });
  $('game-count').textContent = games.length + ' free browser games';
  buildCards(); buildChips(); buildCrew(); buildRecent(); applyFilter(false);
  CMGToys.set(games, function (id, evt) { openGame(id, evt); });
  renderAdminGameList();
  syncRoute();
}

async function refreshLibrary() {
  var fresh = await fetchCustomGames();
  if (fresh) {
    // Remember the list (without the big embedded covers) so the next visit draws at once
    store.set(CACHE_KEY, fresh.map(function (g) { var c = Object.assign({}, g); delete c.coverImage; return c; }));
    useLibrary(fresh);
  } else if (!games.length) useLibrary([]);
}

// ── Cards ────────────────────────────────────────────────────
var grid = $('games-grid');
var cards = {};
var seen = 'IntersectionObserver' in window && !reduced ? new IntersectionObserver(function (entries) {
  entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) {
    seen.unobserve(e.target);
    setTimeout(function () { e.target.classList.add('enter'); e.target.classList.remove('wait'); }, i * 55);
    setTimeout(function () { e.target.classList.remove('enter'); }, i * 55 + 700);
  });
}, { rootMargin: '0px 0px -4% 0px' }) : null;

function subText(node, g) {
  node.textContent = '';
  if (live[g.id] > 0) node.append(el('span', 'live', live[g.id] + ' playing now'));
  else node.textContent = g.players || 'By ' + nice(g.creator);
}

function buildCards() {
  var old = cards;
  cards = {};
  grid.innerHTML = '';
  games.forEach(function (g) {
    var card = el('article', 'card');
    card.dataset.id = g.id;
    card.style.setProperty('--c', g.bg);
    var open = el('a', 'card-open');
    open.href = g.url;
    var art = el('span', 'card-art'), shotBox = el('span', 'card-shot'), shot = new Image();
    shot.alt = ''; shot.loading = 'lazy'; shot.decoding = 'async';
    shot.onload = function () { card.classList.add(g.hasArt ? 'has-shot' : 'cover'); };
    shot.onerror = function () { shotBox.remove(); if (!g.hasArt) art.append(toy); };
    shot.src = g.shot;
    shotBox.append(shot); art.append(shotBox);
    var toy = new Image(640, 640);
    toy.className = 'card-toy'; toy.alt = ''; toy.src = 'art/' + g.art + '.webp'; toy.draggable = false;
    if (g.hasArt) art.append(toy);
    var go = el('span', 'card-go'); go.append(icon('play')); art.append(go);
    var text = el('span', 'card-text'), sub = el('span', 'card-sub');
    text.append(el('span', 'card-name', g.title), sub); subText(sub, g);
    art.append(text); open.append(art);
    var info = el('button', 'card-info');
    info.type = 'button'; info.setAttribute('aria-label', 'About ' + g.title); info.append(icon('info'));
    card.append(open, info);
    open.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); openGame(g.id, e);
    });
    info.addEventListener('click', function () { openInfo(g); });
    tilt(open, art);
    cards[g.id] = { el: card, sub: sub };
    if (seen && !old[g.id]) { card.classList.add('wait'); seen.observe(card); }
    grid.append(card);
  });
}

function tilt(open, art) {
  if (reduced || !matchMedia('(hover: hover)').matches) return;
  // The gameplay picture opens from where the pointer came in, and the edge
  // light follows it
  open.addEventListener('pointerenter', function (e) {
    var r = open.getBoundingClientRect();
    art.style.setProperty('--ex', e.clientX - r.left + 'px'); art.style.setProperty('--ey', e.clientY - r.top + 'px');
  });
  open.addEventListener('pointermove', function (e) {
    var r = open.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    art.style.setProperty('--mx', x * 100 + '%'); art.style.setProperty('--my', y * 100 + '%');
    art.style.setProperty('--ry', (x - .5) * (r.width > 500 ? 5 : 9) + 'deg'); art.style.setProperty('--rx', (.5 - y) * 7 + 'deg');
  });
  open.addEventListener('pointerleave', function () { art.style.removeProperty('--rx'); art.style.removeProperty('--ry'); });
}

// ── Filters ──────────────────────────────────────────────────
var GROUPS = [['all', 'All'], ['friends', 'With friends'], ['solo', 'Solo'], ['sports', 'Sports'], ['racing', 'Racing'], ['action', 'Action'], ['brain', 'Brain games']];
function buildChips() {
  var host = $('chips');
  host.innerHTML = '';
  host.append(el('span', 'chip-pill'));
  GROUPS.forEach(function (c) {
    if (c[0] !== 'all' && !games.some(function (g) { return g.groups.indexOf(c[0]) > -1; })) return;
    var b = el('button', 'chip');
    b.type = 'button'; b.dataset.group = c[0]; b.append(icon(c[0]), c[1]);
    b.addEventListener('click', function () { filter.group = c[0]; filter.creator = ''; applyFilter(true); });
    host.append(b);
  });
}
function markChip() {
  var host = $('chips'), pill = host.querySelector('.chip-pill');
  host.querySelectorAll('.chip').forEach(function (b) {
    var on = b.dataset.group === filter.group && !filter.creator;
    b.setAttribute('aria-pressed', on);
    if (on) {
      pill.style.width = b.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + b.offsetLeft + 'px)';
      if (host.scrollWidth > host.clientWidth) host.scrollTo({ left: b.offsetLeft - host.clientWidth / 2 + b.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
    }
  });
  pill.hidden = !!filter.creator;
}
function matches(g) {
  return (filter.group === 'all' || g.groups.indexOf(filter.group) > -1) &&
    (!filter.creator || g.creator === filter.creator) &&
    filter.text.split(/\s+/).every(function (w) { return g.find.indexOf(w) > -1; });
}
function columns() { return getComputedStyle(grid).gridTemplateColumns.split(' ').length; }

function applyFilter(animate) {
  var before = {};
  if (animate && !reduced) games.forEach(function (g) { var c = cards[g.id].el; if (!c.hidden) before[g.id] = c.getBoundingClientRect(); });
  var show = games.filter(matches), cols = columns();
  // Widen the first few cards so the last row is never ragged
  var wide = cols > 2 && show.length > cols ? (cols - show.length % cols) % cols : 0;
  games.forEach(function (g) { var c = cards[g.id].el; c.hidden = show.indexOf(g) < 0; c.classList.toggle('wide', show.indexOf(g) > -1 && show.indexOf(g) < wide); });
  $('empty').hidden = show.length > 0;
  markChip();
  if (!animate) return;
  $('games-status').textContent = show.length + (show.length === 1 ? ' game' : ' games');
  if (reduced) return;
  show.forEach(function (g, i) {
    var c = cards[g.id].el, a = before[g.id], b = c.getBoundingClientRect();
    c.classList.remove('wait');
    if (a) c.animate([{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    else c.animate([{ transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: Math.min(i, 8) * 25, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
}
$('search').addEventListener('input', function () { filter.text = this.value.trim().toLowerCase(); applyFilter(true); });
$('search').addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { this.value = ''; filter.text = ''; applyFilter(true); this.blur(); }
  if (e.key === 'Enter') { var f = games.filter(matches); if (filter.text && f.length) openGame(f[0].id); }
});
document.addEventListener('keydown', function (e) {
  if (e.key !== '/' || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || !$('game-overlay').hidden) return;
  e.preventDefault(); $('search').focus();
});
$('clear').addEventListener('click', function () { filter = { group: 'all', text: '', creator: '' }; $('search').value = ''; applyFilter(true); });
var resizeTimer;
addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { if (games.length) applyFilter(false); }, 120); });
if (document.fonts) document.fonts.ready.then(function () { if (games.length) markChip(); });

// ── Jump back in ─────────────────────────────────────────────
function buildRecent() {
  var host = $('recent'), list = (store.get('cmg-recent') || []).map(byId).filter(Boolean).slice(0, 4);
  host.innerHTML = ''; host.hidden = !list.length;
  if (!list.length) return;
  host.append(el('span', '', 'Jump back in'));
  list.forEach(function (g) {
    var b = el('button'), i = new Image(); b.type = 'button'; i.alt = ''; i.src = 'art/' + g.art + '.webp';
    b.append(i, g.title); b.addEventListener('click', function (e) { openGame(g.id, e); }); host.append(b);
  });
}

// ── Crew ─────────────────────────────────────────────────────
function buildCrew() {
  var host = $('creator-cards'), gh = { MATTHEW: 'MatthewK30', AARUSH: 'doubleA-Digital', MATTEEN: 'matteensekander' }, by = {};
  games.forEach(function (g) { (by[g.creator] = by[g.creator] || []).push(g); });
  host.innerHTML = '';
  Object.keys(by).sort(function (a, b) { return by[b].length - by[a].length; }).forEach(function (name) {
    var p = el('div', 'person'), b = el('button'), row = el('span', 'person-toys');
    b.type = 'button';
    by[name].slice(0, 4).forEach(function (g, i) { var m = new Image(); m.alt = ''; m.loading = 'lazy'; m.src = 'art/' + g.art + '.webp'; m.style.setProperty('--i', i); row.append(m); });
    b.append(row, el('strong', '', nice(name)), el('small', '', by[name].length + (by[name].length === 1 ? ' game' : ' games')));
    b.addEventListener('click', function () {
      filter = { group: 'all', text: '', creator: name }; $('search').value = '';
      $('games').scrollIntoView(); applyFilter(true);
      toast('Games by ' + nice(name));
    });
    p.append(b);
    if (gh[name]) {
      var a = el('a'); a.href = 'https://github.com/' + gh[name]; a.target = '_blank'; a.rel = 'noopener';
      a.setAttribute('aria-label', nice(name) + ' on GitHub'); a.append(icon('github')); p.append(a);
    }
    host.append(p);
  });
}

// ── Info panel ───────────────────────────────────────────────
var infoGame = null;
function openInfo(g) {
  infoGame = g;
  var art = $('info-art'); art.innerHTML = ''; $('info').style.setProperty('--c', g.bg);
  var t = new Image(), s = new Image();
  t.className = 'toy-lg'; t.alt = ''; t.src = 'art/' + g.art + '.webp';
  s.className = 'bg'; s.alt = ''; s.onerror = function () { s.remove(); }; s.src = g.shot;
  art.append(s, t);
  $('info-title').textContent = g.title;
  $('info-meta').textContent = (g.players ? g.players + ', made by ' : 'Made by ') + nice(g.creator);
  $('info-line').textContent = g.line;
  $('info-desc').textContent = g.desc;
  $('info-more').open = false; $('info-more').hidden = !g.desc || g.desc === g.line;
  $('info').showModal();
  $('info-play').focus({ preventScroll: true });
}
function closeInfo(now) {
  var d = $('info');
  if (!d.open) return;
  if (now || reduced) return d.close();
  d.classList.add('closing');
  setTimeout(function () { d.classList.remove('closing'); d.close(); }, 170);
}
$('info-close').addEventListener('click', function () { closeInfo(); });
$('info').addEventListener('cancel', function (e) { e.preventDefault(); closeInfo(); });
$('info').addEventListener('click', function (e) { if (e.target === this) closeInfo(); });
$('info-play').addEventListener('click', function (e) { closeInfo(true); openGame(infoGame.id, e); });
$('info-share').addEventListener('click', function () { share(infoGame); });

async function share(g) {
  var link = location.origin + '/#/' + g.id;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: g.title, url: link }); } catch (e) {}
    return;
  }
  try { await navigator.clipboard.writeText(link); toast('Link copied'); }
  catch (e) { prompt('Copy this link', link); }
}

// ── Player ───────────────────────────────────────────────────
// Every game has its own link (/#/tour-golf), and Back closes it.
var player = $('game-overlay'), stage = $('player-stage'), playing = null, frame = null, pushed = 0, lastFocus = null, timers = [];
function routeId() { var m = /^#\/([a-z0-9-]+)$/i.exec(location.hash); return m ? m[1] : ''; }

function openGame(id, evt) {
  var g = byId(id);
  if (!g || playing === g) return;
  if (routeId() !== id) { history.pushState({ cmg: 1 }, '', '#/' + id); pushed = history.length; }
  show(g, evt);
}
function show(g, evt) {
  playing = g; lastFocus = document.activeElement;
  timers.forEach(clearTimeout); timers = [];
  var x = evt && evt.clientX, y = evt && evt.clientY;
  player.style.setProperty('--x', x ? x + 'px' : '50%'); player.style.setProperty('--y', y ? y + 'px' : '50%');
  player.style.setProperty('--c', g.bg);
  $('player-name').textContent = g.title; $('player-art').src = 'art/' + g.art + '.webp';
  $('player-slow').hidden = true; $('player-tab').href = g.url;
  player.classList.remove('loaded', 'closing'); player.hidden = false; player.classList.add('opening');
  document.body.classList.add('playing'); document.title = g.title + ' | CoolMattGames';
  document.querySelectorAll('main, .top, .foot').forEach(function (n) { n.inert = true; });
  CMGToys.pause(true);
  // A new frame each time, so games never add steps to the Back button
  if (frame) frame.remove();
  frame = el('iframe');
  frame.title = g.title; frame.allow = 'pointer-lock; fullscreen; autoplay; gamepad; clipboard-write'; frame.allowFullscreen = true;
  var mine = frame, t0 = performance.now();
  frame.addEventListener('load', function () {
    timers.push(setTimeout(function () { if (mine === frame) { player.classList.add('loaded'); frame.focus(); } }, Math.max(0, 650 - (performance.now() - t0))));
  });
  frame.src = g.url;
  timers.push(setTimeout(function () { stage.append(mine); }, reduced ? 0 : 260));  // let the opening animation run first
  timers.push(setTimeout(function () { player.classList.remove('opening'); }, 600));
  timers.push(setTimeout(function () { $('player-slow').hidden = false; }, 9000));
  $('game-overlay-close').focus({ preventScroll: true });
  store.set('cmg-recent', [g.id].concat((store.get('cmg-recent') || []).filter(function (i) { return i !== g.id; })).slice(0, 6));
  fetch('/api/play', { method: 'POST', headers: { 'x-session-id': CMG_SID, 'x-game-id': g.id } }).catch(function () {});
}
function hide() {
  if (!playing) return;
  playing = null;
  timers.forEach(clearTimeout); timers = [];
  if (document.fullscreenElement) document.exitFullscreen();
  if (frame) { frame.remove(); frame = null; }
  player.classList.remove('opening', 'loaded'); player.classList.add('closing');
  document.body.classList.remove('playing'); document.title = 'CoolMattGames: free browser games';
  document.querySelectorAll('main, .top, .foot').forEach(function (n) { n.inert = false; });
  timers.push(setTimeout(function () { player.hidden = true; player.classList.remove('closing'); CMGToys.pause(false); }, reduced ? 0 : 300));
  buildRecent();
  if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
}
function closeGame() {
  if (!playing) return;
  // Some games add their own Back steps. Going back would then move inside the
  // game, so in that case only tidy the address.
  var clean = pushed && history.length === pushed;
  pushed = 0;
  hide();
  if (clean) history.back();
  else history.replaceState(null, '', location.pathname);
}
function syncRoute() {
  var g = byId(routeId());
  if (g && playing !== g) { pushed = 0; show(g); }
  else if (!g && playing) { pushed = 0; hide(); }
}
addEventListener('popstate', syncRoute);
$('game-overlay-close').addEventListener('click', closeGame);
$('player-share').addEventListener('click', function () { if (playing) share(playing); });
$('player-full').addEventListener('click', function () {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (stage.requestFullscreen) stage.requestFullscreen().then(function () { if (frame) frame.focus(); }).catch(function () { toast('Full screen isn’t available here'); });
  else toast('Full screen isn’t available here');
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && playing && !document.fullscreenElement) closeGame(); });

$('surprise').addEventListener('click', function () {
  var last = (store.get('cmg-recent') || [])[0], b = this;
  var pool = games.filter(function (g) { return g.id !== last; });
  if (!pool.length || b.disabled) return;
  b.disabled = true;
  var g = pool[Math.floor(Math.random() * pool.length)];
  CMGToys.surprise(g.id, function (at) { b.disabled = false; openGame(g.id, at); });
});

// ── Counts ───────────────────────────────────────────────────
var foot = { online: 0, visits: 0 };
function drawFoot() {
  var out = [];
  if (foot.visits) out.push(foot.visits.toLocaleString() + ' visits');
  if (foot.online > 1) out.push(foot.online + ' here now');
  $('foot-stats').textContent = out.join(', ');
}
function ping() {
  if (document.hidden) return;
  fetch('/api/ping', { method: 'POST', headers: { 'x-session-id': CMG_SID } }).then(function (r) { return r.json(); })
    .then(function (d) { foot.online = +d.players || 0; drawFoot(); }).catch(function () {});
}
function fetchStats() {
  if (document.hidden) return;
  fetch('/api/stats').then(function (r) { return r.json(); }).then(function (s) {
    live = s || {};
    games.forEach(function (g) { subText(cards[g.id].sub, g); });
  }).catch(function () {});
}
ping(); setInterval(ping, 20000); setInterval(fetchStats, 30000);

// Lifetime visits live in Supabase. A visit is a browser session; the same
// browser counts again after 30 minutes away. The key is a publishable one.
(function () {
  var URL = 'https://esogrnjilzxcmvgpieib.supabase.co/rest/v1/rpc/cmg_record_visit';
  var KEY = 'sb_publishable__QUefxDt7tRi9Y943QK7yw_ivbRt71u';
  var vid;
  try {
    vid = localStorage.getItem('cmg-vid');
    if (!vid) { vid = 'v' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('cmg-vid', vid); }
  } catch (e) { vid = 'v' + CMG_SID; }
  fetch(URL, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_visitor: vid }) })
    .then(function (r) { return r.json(); })
    .then(function (d) { if (d && typeof d.visits === 'number') { foot.visits = d.visits; drawFoot(); } })
    .catch(function () {});
})();

// ── Theme ────────────────────────────────────────────────────
$('theme-toggle').addEventListener('click', function () {
  var html = document.documentElement, r = this.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  function flip() {
    var light = html.getAttribute('data-theme') !== 'light';
    if (light) html.setAttribute('data-theme', 'light'); else html.removeAttribute('data-theme');
    try { localStorage.setItem('cmg-theme', light ? 'light' : 'dark'); } catch (e) {}
    document.querySelector('meta[name=theme-color]').content = light ? '#f1f1f4' : '#07070b';
  }
  if (!document.startViewTransition || reduced) return flip();
  document.startViewTransition(flip).ready.then(function () {
    html.animate({ clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(150vmax at ' + x + 'px ' + y + 'px)'] },
      { duration: 650, easing: 'cubic-bezier(.3,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(function () {});
});

// ── Admin ────────────────────────────────────────────────────
(function () {
  var portalBtn = document.getElementById('admin-portal-btn');
  var loginOverlay = document.getElementById('admin-login-overlay');
  var dashboardOverlay = document.getElementById('admin-dashboard-overlay');
  var loginForm = document.getElementById('admin-login-form');
  var passwordInput = document.getElementById('admin-password');
  var loginError = document.getElementById('admin-login-error');
  var gameForm = document.getElementById('admin-game-form');
  var gameIdInput = document.getElementById('admin-game-id');
  var nameInput = document.getElementById('admin-name');
  var descInput = document.getElementById('admin-desc');
  var urlInput = document.getElementById('admin-url');
  var creatorInput = document.getElementById('admin-creator');
  var tagsInput = document.getElementById('admin-tags');
  var formState = document.getElementById('admin-form-state');
  var submitBtn = document.getElementById('admin-submit');
  var precomputeBtn = document.getElementById('admin-precompute-covers');
  var saveError = document.getElementById('admin-save-error');

  function getAdminToken() { return localStorage.getItem(ADMIN_SESSION_KEY); }
  function setAdminToken(token) { localStorage.setItem(ADMIN_SESSION_KEY, token); }
  function clearAdminToken() { localStorage.removeItem(ADMIN_SESSION_KEY); }

  function openModal(overlay) {
    overlay.hidden = false;
    requestAnimationFrame(function () { overlay.classList.add('open'); });
  }

  function closeModal(overlay) {
    overlay.classList.remove('open');
    setTimeout(function () { if (!overlay.classList.contains('open')) overlay.hidden = true; }, 220);
  }

  function openLogin() {
    loginError.hidden = true;
    passwordInput.value = '';
    openModal(loginOverlay);
    setTimeout(function () { passwordInput.focus(); }, 100);
  }

  function closeLogin() { closeModal(loginOverlay); }

  async function hasValidAdminSession() {
    if (!getAdminToken()) return false;
    try {
      var r = await fetch('/api/admin/session', { headers: { 'x-admin-session': getAdminToken() } });
      if (r.ok) return true;
    } catch (e) {}
    clearAdminToken();
    return false;
  }

  async function openDashboard() {
    if (!(await hasValidAdminSession())) return openLogin();
    renderAdminGameList();
    openModal(dashboardOverlay);
  }

  function closeDashboard() { closeModal(dashboardOverlay); }

  async function adminRequest(url, options) {
    options = options || {};
    options.headers = Object.assign({}, options.headers || {}, { 'x-admin-session': getAdminToken() || '' });
    var r = await fetch(url, options);
    if (r.status === 401) {
      clearAdminToken();
      closeDashboard();
      openLogin();
      throw new Error('Unauthorized');
    }
    if (!r.ok) throw new Error('Request failed');
    return r.json();
  }

  function findGame(id) {
    return activeGames.find(function (game) { return game.id === id; });
  }

  function slugify(name) {
    return (name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'custom-game';
  }

  function newGameId(name) {
    var base = slugify(name);
    var ids = {};
    activeGames.concat(storedGames).forEach(function (game) { if (game && game.id) ids[game.id] = true; });
    return ids[base] ? base + '-' + Date.now() : base;
  }

  function parseTags(value) {
    return (value || '').split(',').map(function (tag) {
      return tag.trim().toUpperCase();
    }).filter(Boolean);
  }

  function resetGameForm() {
    gameForm.reset();
    gameIdInput.value = '';
    formState.textContent = 'Add a game';
    submitBtn.textContent = 'Add game';
    saveError.hidden = true;
  }

  function editGame(game) {
    gameIdInput.value = game.id;
    nameInput.value = game.name || '';
    descInput.value = game.description || '';
    urlInput.value = game.url || '';
    creatorInput.value = game.creator || '';
    tagsInput.value = (game.tags || []).join(', ');
    formState.textContent = 'Editing ' + (game.name || game.id);
    submitBtn.textContent = 'Save game';
    saveError.hidden = true;
    nameInput.focus();
  }

  function buildGameFromForm(existing) {
    var url = urlInput.value.trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    return {
      id: existing ? existing.id : newGameId(nameInput.value),
      name: nameInput.value.trim().toUpperCase(),
      description: descInput.value.trim(),
      url: url,
      creator: creatorInput.value.trim().toUpperCase(),
      tags: parseTags(tagsInput.value),
      featured: existing ? !!existing.featured : false,
      custom: existing ? !!existing.custom : true
    };
  }

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    loginError.hidden = true;
    var r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: passwordInput.value })
    });
    if (!r.ok) {
      loginError.textContent = r.status === 429 ? 'Too many tries. Wait 15 minutes.' : 'Wrong password.';
      loginError.hidden = false;
      return;
    }
    var data = await r.json();
    setAdminToken(data.token);
    closeLogin();
    await openDashboard();
  });

  gameForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    saveError.hidden = true;
    var existing = gameIdInput.value ? findGame(gameIdInput.value) : null;
    var game = buildGameFromForm(existing);
    try {
      if (existing) {
        await adminRequest('/api/custom-games/' + encodeURIComponent(existing.id), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(game)
        });
      } else {
        await adminRequest('/api/custom-games', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(game)
        });
      }
      resetGameForm();
      await refreshLibrary();
    } catch (err) {
      saveError.hidden = false;
    }
  });

  document.getElementById('admin-reset-form').addEventListener('click', resetGameForm);
  precomputeBtn.addEventListener('click', async function () {
    saveError.hidden = true;
    precomputeBtn.disabled = true;
    precomputeBtn.textContent = 'Making covers...';
    try {
      var seen = {};
      var ids = [];
      storedGames.forEach(function (game) {
        if (!game || game.removed || !game.id || !game.url || game.coverImage || seen[game.id]) return;
        seen[game.id] = true;
        ids.push(game.id);
      });
      var updated = 0;
      var failed = 0;
      for (var i = 0; i < ids.length; i++) {
        precomputeBtn.textContent = 'Making cover ' + (i + 1) + '/' + ids.length;
        var result = await adminRequest('/api/custom-games/precompute-covers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: ids[i] })
        });
        updated += result.updated || 0;
        failed += result.failed || 0;
      }
      precomputeBtn.textContent = failed ? 'Updated ' + updated + ', failed ' + failed : 'Updated ' + updated;
      await refreshLibrary();
      setTimeout(function () { precomputeBtn.textContent = 'Make missing covers'; }, 1600);
    } catch (err) {
      saveError.hidden = false;
      precomputeBtn.textContent = 'Make missing covers';
    } finally {
      precomputeBtn.disabled = false;
    }
  });
  document.getElementById('admin-login-cancel').addEventListener('click', closeLogin);
  document.getElementById('admin-logout').addEventListener('click', function () {
    clearAdminToken();
    resetGameForm();
    closeDashboard();
  });
  portalBtn.addEventListener('click', async function () { getAdminToken() ? await openDashboard() : openLogin(); });
  loginOverlay.addEventListener('click', function (e) { if (e.target === loginOverlay) closeLogin(); });
  dashboardOverlay.addEventListener('click', function (e) { if (e.target === dashboardOverlay) closeDashboard(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (loginOverlay.classList.contains('open')) closeLogin();
    if (dashboardOverlay.classList.contains('open')) closeDashboard();
  });

  renderAdminGameList = function () {
    var list = document.getElementById('admin-game-list');
    if (!list || !getAdminToken()) return;
    list.innerHTML = '';
    activeGames.forEach(function (game) {
      var row = document.createElement('div');
      row.className = 'admin-game-row';
      var info = document.createElement('div');
      info.className = 'admin-game-info';
      var name = document.createElement('div');
      name.className = 'admin-game-name';
      name.textContent = game.name;
      var meta = document.createElement('div');
      meta.className = 'admin-game-meta';
      meta.textContent = 'By ' + game.creator + ' · ' + (game.tags || []).join(', ');
      info.append(name, meta);
      var actions = document.createElement('div');
      actions.className = 'admin-game-actions';
      var edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'admin-row-btn';
      edit.textContent = 'Edit';
      edit.addEventListener('click', function () { editGame(game); });
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'admin-row-btn danger';
      remove.textContent = 'Remove';
      remove.addEventListener('click', async function () {
        if (!confirm('Remove ' + game.name + '?')) return;
        try {
          await adminRequest('/api/custom-games/' + encodeURIComponent(game.id), { method: 'DELETE' });
          resetGameForm();
          await refreshLibrary();
        } catch (err) {
          saveError.hidden = false;
        }
      });
      actions.append(edit, remove);
      row.append(info, actions);
      list.appendChild(row);
    });
  };
})();

// ── Start ────────────────────────────────────────────────────
(function () {
  if (document.documentElement.getAttribute('data-theme') === 'light') document.querySelector('meta[name=theme-color]').content = '#ffffff';
  var cached = store.get(CACHE_KEY);
  if (Array.isArray(cached)) useLibrary(cached);
  else for (var i = 0; i < 8; i++) grid.append(el('div', 'skeleton'));
  // First visit: don't leave people looking at placeholders if the list is slow
  var slow = setTimeout(function () { if (!games.length) useLibrary([]); }, 2500);
  refreshLibrary().then(function () { clearTimeout(slow); fetchStats(); });
})();
