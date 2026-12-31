'use strict';
const $ = s => document.querySelector(s);
const packLabel = p => typeof p === 'number' ? `Party Pack ${p}` : p;
const OWNED_KEY = 'jbf-owned';
const FAV_KEY = 'jbf-favorites';
// Backdrops for specific pack covers (light / mid / dark); others are detected automatically.
const PACK_BG = { '11': 'soft', '6': 'mid', '7': 'dark', '9': 'dark', '12': 'dark' };
let favs = new Set();
try { favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); } catch (e) { /* ignore */ }
const saveFavs = () => { try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch (e) { /* ignore */ } };
// Type names like "Writing / Joke" show only the first part.
const SHORT_TYPES = { personal: 'Friends' };
const typeName = k => SHORT_TYPES[k] || (data.types[k] || k).split(' / ')[0];
const typeText = k => (((data.typeIcons || {})[k] || '') + ' ' + typeName(k)).trim();
// Type pill in cards/details: clicking toggles that type in the filter (same look as the picker).
function pill(k) {
  const s = document.createElement('button'); s.type = 'button'; s.className = 'pill'; s.dataset.type = k;
  s.textContent = typeText(k);
  const box = document.querySelector(`#types input[value="${k}"]`);
  const on = !!(box && box.checked); s.classList.toggle('on', on); s.setAttribute('aria-pressed', on);
  s.title = (on ? 'Stop filtering by ' : 'Filter by ') + typeName(k);
  s.addEventListener('click', e => { e.stopPropagation(); if (box) { box.checked = !box.checked; render(); syncPills(); } });
  s.addEventListener('keydown', e => e.stopPropagation());
  return s;
}
// Series pills: same behavior as type pills, different color. Selecting several shows any of them.
function seriesPill(name) {
  const s = document.createElement('button'); s.type = 'button'; s.className = 'pill spill'; s.dataset.series = name;
  s.textContent = '🎞️ ' + name;
  const box = [...document.querySelectorAll('#seriesPicks input')].find(i => i.value === name);
  const on = !!(box && box.checked); s.classList.toggle('on', on); s.setAttribute('aria-pressed', on);
  s.title = (on ? 'Stop filtering by ' : 'Filter by ') + name + ' series';
  s.addEventListener('click', e => { e.stopPropagation(); if (box) { box.checked = !box.checked; render(); syncPills(); } });
  s.addEventListener('keydown', e => e.stopPropagation());
  return s;
}
function syncPills() {
  document.querySelectorAll('#details .spill').forEach(s => {
    const on = checked('series').includes(s.dataset.series);
    s.classList.toggle('on', on); s.setAttribute('aria-pressed', on);
  });
  document.querySelectorAll('#details .pill:not(.spill)').forEach(s => {
    const on = !!document.querySelector(`#types input[value="${s.dataset.type}"]:checked`);
    s.classList.toggle('on', on); s.setAttribute('aria-pressed', on);
  });
}
const MAXP = 17;  // 0 = Any, 17 = Many (more than 16)
const playersText = n => n === 0 ? 'Any' : n >= MAXP ? 'Many' : String(n);
function setPlayers(n) {
  n = Math.max(0, Math.min(MAXP, n));
  $('#players').value = n; const o = $('#pOut');
  $('#pVal').textContent = playersText(n); o.setAttribute('aria-valuenow', n); o.setAttribute('aria-valuetext', playersText(n));
  render();
}
function toggleBtn(id, onIcon, offIcon) {
  const b = $(id);
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on); if (onIcon) b.querySelector('.ti').textContent = on ? onIcon : offIcon;
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    render();
  });
  b.addEventListener('animationend', () => b.classList.remove('pop'));
}
const pressed = id => $(id).getAttribute('aria-pressed') === 'true';
function starButton(g) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'star';
  const sync = () => {
    const on = favs.has(g.name);
    b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + g.name + (on ? ' from' : ' to') + ' favorites');
    b.title = on ? 'Remove from favorites' : 'Add to favorites';
  };
  b.addEventListener('click', e => {
    e.stopPropagation();
    favs.has(g.name) ? favs.delete(g.name) : favs.add(g.name); saveFavs();
    b.classList.remove('pop', 'unpop'); void b.offsetWidth; b.classList.add(favs.has(g.name) ? 'pop' : 'unpop');
    document.querySelectorAll('.star').forEach(s => s.dispatchEvent(new Event('fav-sync')));
    if (pressed('#favOnly')) render();
  });
  b.addEventListener('fav-sync', sync);
  b.addEventListener('animationend', () => b.classList.remove('pop', 'unpop'));
  b.addEventListener('keydown', e => e.stopPropagation());
  sync(); return b;
}
let data;

function chip(container, name, value, text, checked) {
  const l = document.createElement('label');
  const i = Object.assign(document.createElement('input'), { type: 'checkbox', name, value, checked });
  l.append(i, ' ' + text);
  container.append(l);
}

function checked(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);
}

// Pick a light or dark backdrop for images with transparency, based on how dark the artwork is.
function smartBg(img, box) {
  const run = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, 32, 32);
      const d = x.getImageData(0, 0, 32, 32).data;
      let clear = 0, lum = 0, w = 0;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3] / 255;
        if (a < 0.9) clear++;
        lum += a * (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; w += a;
      }
      if (clear / 1024 < 0.05) return;            // opaque image: leave as is
      box.classList.add('bg-light');  // see-through art reads best on a light backdrop
    } catch (e) { /* ignore */ }
  };
  img.complete && img.naturalWidth ? run() : img.addEventListener('load', run, { once: true });
}

function hue(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function initials(n) { return n.replace(/^(The|You Don't Know Jack:?)\s+/i, '').split(/[\s:]+/).filter(w => /\w/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase(); }
function packBadge(p) {
  const b = document.createElement('span'); b.className = 'badge';
  b.style.setProperty('--h', hue('pack' + p));
  b.textContent = typeof p === 'number' ? p : p.split(' ').map(w => w[0]).join('');
  b.title = packLabel(p);
  const src = (data.packImages || {})[String(p)];
  if (src) { b.classList.add('has-img'); b.textContent = ''; const im = Object.assign(document.createElement('img'), { src, alt: packLabel(p), loading: 'lazy' }); b.append(im); const bg = PACK_BG[String(p)]; bg ? b.classList.add('bg-' + bg) : smartBg(im, b); }
  return b;
}
function thumb(g) {
  const t = document.createElement('div'); t.className = 'thumb';
  t.style.setProperty('--h', hue(g.series || g.name));
  if (g.image) {
    const img = Object.assign(document.createElement('img'), { src: g.image, alt: g.name, loading: 'lazy' });
    t.style.setProperty('--img', `url("${g.image}")`);
    img.onerror = () => { img.remove(); t.classList.remove('has-img'); }; t.append(img); t.classList.add('has-img'); smartBg(img, t);
  }
  const i = document.createElement('span'); i.className = 'icon'; i.textContent = (data.typeIcons || {})[g.types[0]] || '🎲';
  const n = document.createElement('span'); n.className = 'ini'; n.textContent = initials(g.name);
  const tn = document.createElement('span'); tn.className = 'tname'; tn.textContent = g.name;
  t.prepend(i, n, tn); t.append(packBadge(g.pack), starButton(g)); return t;
}

function playerBadge(g) {
  const pc = document.createElement('span'); pc.className = 'pcount';
  pc.textContent = `👤 ${g.players[0]}–${g.players[1]}`; pc.title = `${g.players[0]}–${g.players[1]} players`;
  if (g.audience) { const au = document.createElement('span'); au.className = 'aud'; au.textContent = '📣'; au.title = 'Audience can play along'; pc.append(' ', au); }
  return pc;
}
// Official page slug: lowercase, drop apostrophes/periods, dashes between words. Override with "official" in games.json.
const officialUrl = g => g.official || 'https://www.jackboxgames.com/games/' +
  g.name.toLowerCase().replace(/['’.:]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function link(href, text) {
  return Object.assign(document.createElement('a'), { href, textContent: text, target: '_blank', rel: 'noopener' });
}
let currentGame = null;
function openDetails(g) {
  currentGame = g;
  const dlg = $('#details');
  const th = thumb(g); th.classList.add('big');
  $('#dThumb').replaceChildren(th);
  $('#dTitle').textContent = g.name;
  $('#dMeta').textContent = `${packLabel(g.pack)}${g.alsoIn ? ' (also in ' + g.alsoIn.join(', ') + ')' : ''}${g.series ? ' · ' + g.series + ' series' : ''}`;
  $('#dPlayers').replaceChildren(playerBadge(g));
  $('#dDesc').textContent = g.desc;
  $('#dTags').replaceChildren(...(g.series ? [seriesPill(g.series)] : []), ...g.types.map(pill));
  const wiki = (g.wiki || g.name).replace(/ /g, '_');
  $('#dLinks').replaceChildren(
    link('https://jackboxgames.fandom.com/wiki/' + encodeURIComponent(wiki).replace(/%2F/g, '/'), 'Jackbox wiki ↗'), ' ',
    link('https://www.youtube.com/results?search_query=' + encodeURIComponent('Jackbox ' + g.name + ' gameplay'), 'Gameplay (YouTube) ↗'), ' ',
    link(officialUrl(g), 'Official ↗'));
  dlg.showModal();
}


// ---- URL state: filters + open dialog live in the query string, for links and back/forward ----
let booted = false, applyingUrl = false, lastUrlQ = null;
function openDlgName() {
  if ($('#joinDlg').open) return 'join';
  if ($('#packsDlg').open) return 'packs';
  if ($('#details').open) return 'game';
  if ($('#randDlg').open) return 'random';
  return '';
}
function stateQuery() {
  const p = new URLSearchParams();
  const q = $('#q').value.trim(); if (q) p.set('q', q);
  const n = +$('#players').value || 0; if (n) p.set('players', n >= MAXP ? 'many' : n);
  const sr = checked('series'); if (sr.length) p.set('series', sr.join(','));
  if (pressed('#favOnly')) p.set('fav', '1');
  if (pressed('#audOnly')) p.set('audience', '1');
  const t = checked('type'); if (t.length) p.set('types', t.join(','));
  const d = openDlgName();
  if (d === 'game' && currentGame) p.set('game', currentGame.name);
  else if (d) p.set('dialog', d);
  if (d === 'join' && $('#roomCode').value.length === 4) p.set('code', $('#roomCode').value);
  const s = p.toString().replace(/%2C/g, ',');
  return location.pathname + (s ? '?' + s : '');
}
// push = new history entry; otherwise replace the current one (used while typing).
function syncUrl(push, extra) {
  if (applyingUrl) return;
  const u = stateQuery();
  if (u === location.pathname + location.search) return;
  if (push) history.pushState(extra || {}, '', u); else history.replaceState(history.state, '', u);
}
function hasUrlState() { return /[?&](q|players|series|fav|audience|types|dialog|game)=/.test(location.search); }
function applyUrl() {
  const p = new URLSearchParams(location.search);
  applyingUrl = true; restoring = true;
  $('#q').value = p.get('q') || '';
  const sr = (p.get('series') || '').split(',');
  document.querySelectorAll('#seriesPicks input').forEach(i => { i.checked = sr.includes(i.value); });
  const types = (p.get('types') || '').split(',');
  document.querySelectorAll('#types input').forEach(i => { i.checked = types.includes(i.value); });
  const fav = p.get('fav') === '1';
  $('#favOnly').setAttribute('aria-pressed', fav); $('#favOnly .ti').textContent = fav ? '★' : '☆';
  $('#audOnly').setAttribute('aria-pressed', p.get('audience') === '1');
  const pl = p.get('players');
  restoring = false;
  setPlayers(pl === 'many' ? MAXP : (parseInt(pl, 10) || 0));   // renders + saves
  // dialogs
  const want = p.get('game') ? 'game' : (p.get('dialog') || '');
  const g = p.get('game') && data.games.find(x => x.name === p.get('game'));
  ['#joinDlg', '#packsDlg', '#details', '#randDlg'].forEach(id => { if ($(id).open && !(id === '#randDlg' && want === 'random')) $(id).close(); });
  if (want === 'join') { $('#roomCode').value = (p.get('code') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); $('#joinDlg').showModal(); }
  else if (want === 'packs') { $('#packsHint').hidden = true; $('#packsDlg').showModal(); }
  else if (g) openDetails(g);
  else if (want === 'random' && !$('#randDlg').open) { $('#randDlg').showModal(); rollRandom(); }
  applyingUrl = false;
}
// Open a dialog as a new history entry; closing it from the UI steps back.
function openWithHistory(fn) { fn(); syncUrl(true, { dlg: true }); }
function onDlgClose() {
  if (applyingUrl) return;
  if (history.state && history.state.dlg) history.back(); else syncUrl(false);
}

// Remember every filter control between visits.
const FILTER_KEY = 'jbf-filters';
let restoring = false;
function saveFilters() {
  if (restoring) return;
  const s = { q: $('#q').value, players: +$('#players').value || 0, series: checked('series'),
    fav: pressed('#favOnly'), aud: pressed('#audOnly'), types: checked('type') };
  try { localStorage.setItem(FILTER_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}
function restoreFilters() {
  let s; try { s = JSON.parse(localStorage.getItem(FILTER_KEY) || 'null'); } catch (e) { s = null; }
  if (!s) return;
  restoring = true;
  $('#q').value = s.q || '';
  const ss = [].concat(s.series || []);
  document.querySelectorAll('#seriesPicks input').forEach(i => { i.checked = ss.includes(i.value); });
  document.querySelectorAll('#types input').forEach(i => { i.checked = (s.types || []).includes(i.value); });
  $('#favOnly').setAttribute('aria-pressed', !!s.fav); $('#favOnly .ti').textContent = s.fav ? '★' : '☆';
  $('#audOnly').setAttribute('aria-pressed', !!s.aud);
  setPlayers(s.players || 0);   // also renders
  restoring = false;
}

function render(e) {
  saveFilters();
  { const n = activeFilterCount(); const b = document.getElementById('fActive'); if (b) b.textContent = n || ''; }
  if (!restoring) { const typing = e && e.target && e.target.id === 'q'; const push = typing ? lastUrlQ === null : true; lastUrlQ = typing ? $('#q').value : null; syncUrl(booted && push); }
  const q = $('#q').value.trim().toLowerCase();
  const n = parseInt($('#players').value, 10) || 0;
  const series = checked('series');
  const packs = checked('pack');
  const types = checked('type');
  try { localStorage.setItem(OWNED_KEY, JSON.stringify(packs)); } catch (e) { /* storage unavailable */ }
  const total = document.querySelectorAll('input[name="pack"]').length;
  $('#ownedCount').textContent = packs.length || '';

  const list = data.games.filter(g =>
    (!q || (g.name + ' ' + g.desc).toLowerCase().includes(q)) &&
    (!n || (n >= MAXP ? g.players[1] > 16 : (n >= g.players[0] && n <= g.players[1]))) &&
    (!pressed('#audOnly') || g.audience) &&
    (!series.length || series.includes(g.series)) &&
    (!packs.length || packs.includes(String(g.pack)) || (g.alsoIn||[]).some(a => packs.includes(a))) &&
    types.every(t => g.types.includes(t)) &&
    (!pressed('#favOnly') || favs.has(g.name)));

  $('#count').textContent = `${list.length} game${list.length === 1 ? '' : 's'}`;
  const ul = $('#results');
  currentList = list;
  ul.replaceChildren(...list.map(makeCard));
}
let currentList = [];
function makeCard(g) {
    const li = document.createElement('li');
    const m = document.createElement('div'); m.className = 'meta';
    const nm = document.createElement('span'); nm.className = 'cname';
    if (g.series) nm.textContent = g.name;   // series art can be generic, so name the game
    const pc = playerBadge(g);
    m.append(nm, pc);
    const d = document.createElement('p'); d.textContent = g.desc;
    const t = document.createElement('div'); t.className = 'tags';
    if (g.series) t.append(seriesPill(g.series));
    g.types.forEach(k => t.append(pill(k)));
    li.append(thumb(g), m, d, t);
    li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-label', 'Details for ' + g.name);
    li.addEventListener('click', () => openWithHistory(() => openDetails(g)));
    li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWithHistory(() => openDetails(g)); } });
    return li;
}

async function init() {
  data = await (await fetch('games.json')).json();
  let owned = [];
  let firstRun = false;
  try { const raw = localStorage.getItem(OWNED_KEY); firstRun = raw === null; owned = JSON.parse(raw || '[]'); } catch (e) { owned = []; }
  // Numbered Party Packs first (1, 2, 3…), then the other collections.
  const packRank = p => isNaN(p) ? [1, p === 'Standalone' ? '~' : p] : [0, +p];
  [...new Set(data.games.flatMap(g => [String(g.pack), ...(g.alsoIn||[])]))].sort((x, y) => {
    const [a1, b1] = packRank(x), [a2, b2] = packRank(y);
    return a1 - a2 || (a1 ? String(b1).localeCompare(String(b2)) : b1 - b2);
  }).forEach(p =>
    { chip($('#packs'), 'pack', p, packLabel(isNaN(p) ? p : +p), firstRun || owned.includes(p)); $('#packs').lastChild.prepend(packBadge(isNaN(p) ? p : +p)); });
  Object.keys(data.types).forEach(k => chip($('#types'), 'type', k, typeText(k), false));
  [...new Set(data.games.map(g => g.series).filter(Boolean))].sort().forEach(s =>
    chip($('#seriesPicks'), 'series', s, '🎞️ ' + s, false));
  const f = $('#filters');
  $('#pMinus').addEventListener('click', () => setPlayers(+$('#players').value - 1));
  $('#pPlus').addEventListener('click', () => setPlayers(+$('#players').value + 1));
  $('#pOut').addEventListener('keydown', e => {
    const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); setPlayers(+$('#players').value + k); }
    if (e.key === 'Home') setPlayers(0); if (e.key === 'End') setPlayers(MAXP);
  });
  toggleBtn('#favOnly', '★', '☆'); toggleBtn('#audOnly');
  f.addEventListener('input', render);
  // Expanded on first load only when nothing is owned yet; collapsed otherwise.
  // jackbox.tv join helper. jackbox.tv accepts ?code=ABCD (the same link its in-game QR codes use).
  const jd = $('#joinDlg'), rc = $('#roomCode');
  const joinUrl = () => { const c = rc.value.trim().toUpperCase(); return 'https://jackbox.tv/' + (/^[A-Z]{4}$/.test(c) ? '?code=' + c : ''); };
  $('#joinBtn').addEventListener('click', () => openWithHistory(() => { jd.showModal(); rc.focus(); }));
  jd.addEventListener('close', onDlgClose);
  $('#joinClose').addEventListener('click', () => jd.close());
  jd.addEventListener('click', e => { if (e.target === jd) jd.close(); });
  rc.addEventListener('input', e => { e.stopPropagation(); rc.value = rc.value.toUpperCase().replace(/[^A-Z]/g, ''); syncUrl(false); });
  $('#joinForm').addEventListener('submit', e => { e.preventDefault(); window.open(joinUrl(), '_blank', 'noopener'); });
  $('#copyInvite').addEventListener('click', async () => {
    const url = joinUrl(), msg = $('#joinMsg');
    try { await navigator.clipboard.writeText(url); msg.textContent = 'Copied: ' + url; }
    catch (err) { msg.textContent = url; }
  });
  const pd = $('#packsDlg');
  pd.addEventListener('change', render);
  $('#packsBtn').addEventListener('click', () => openWithHistory(() => { $('#packsHint').hidden = true; pd.showModal(); }));
  pd.addEventListener('close', onDlgClose);
  $('#packsDone').addEventListener('click', () => pd.close());
  pd.addEventListener('click', e => { if (e.target === pd) pd.close(); });
  // "Clear filters" should not wipe the owned packs: restore them after the form resets.
  f.addEventListener('reset', () => setTimeout(() => {
    ['#favOnly', '#audOnly'].forEach(id => $(id).setAttribute('aria-pressed', 'false'));
    $('#favOnly .ti').textContent = '☆';
    setPlayers(0);
  }));  // owned packs live outside the form, so they're kept
  const setAll = v => { document.querySelectorAll('input[name="pack"]').forEach(i => { i.checked = v; }); render(); };
  $('#packsAll').addEventListener('click', () => setAll(true));
  $('#packsNone').addEventListener('click', () => setAll(false));
  f.addEventListener('submit', e => e.preventDefault());
  const dlg = $('#details');
  dlg.addEventListener('close', onDlgClose);
  if (hasUrlState()) applyUrl(); else { restoreFilters(); render(); syncUrl(false); }
  // First visit: start with every pack selected (render() saves it), no popup.
  window.addEventListener('popstate', applyUrl);
  booted = true;
  $('#dClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });  // click backdrop to close
}

// Sticky header/filters: shrink the title and collapse filters while scrolled; manual toggle wins.
let fPref = null;   // null = automatic, 'open' or 'closed' = user choice
function layoutSticky() {
  const y = window.scrollY, b = document.body;
  if (y > 80) b.classList.add('scrolled'); else if (y < 10) { b.classList.remove('scrolled'); if (fPref === 'open') fPref = null; }
  const collapsed = fPref === 'closed' || (fPref !== 'open' && b.classList.contains('scrolled'));
  const f = $('#filters'), t = $('#fToggle');
  if (f.classList.contains('collapsed') !== collapsed) {
    f.classList.toggle('collapsed', collapsed);
    t.setAttribute('aria-expanded', !collapsed);
    t.title = t.ariaLabel = collapsed ? 'Show filters' : 'Hide filters';
  }
  const de = document.documentElement.style;
  de.setProperty('--hh', $('header').offsetHeight + 'px');
  // Reserve space for the full-size top only while at the top; while scrolled the reserve stays put.
  if (!document.body.classList.contains('scrolled')) de.setProperty('--top', ($('header').offsetHeight + f.offsetHeight) + 'px');
}
function activeFilterCount() {
  return checked('type').length + checked('series').length + (+$('#players').value ? 1 : 0) +
    (pressed('#favOnly') ? 1 : 0) + (pressed('#audOnly') ? 1 : 0);
}
document.addEventListener('DOMContentLoaded', () => {
  $('#fToggle').addEventListener('click', () => {
    fPref = $('#filters').classList.contains('collapsed') ? 'open' : 'closed';
    layoutSticky();
  });
  window.addEventListener('scroll', layoutSticky, { passive: true });
  { const ro = new ResizeObserver(layoutSticky); ro.observe($('header')); ro.observe($('#filters')); }
  layoutSticky();
});
// ---- Random pick: slot-machine style spin through the current results ----
let rollTimer = null;
function rollRandom() {
  const dlg = $('#randDlg'), slot = $('#randSlot'), msg = $('#randMsg'), btn = $('#reroll');
  clearTimeout(rollTimer);
  const list = currentList;
  dlg.classList.remove('landed');
  if (!list.length) { slot.replaceChildren(); msg.textContent = 'No games match the current filters.'; btn.disabled = true; return; }
  sizeStage(list);
  const winner = list[Math.floor(Math.random() * list.length)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const total = reduce ? 0 : 3800;               // several seconds of suspense
  const start = performance.now();
  let last = null;
  dlg.classList.add('spinning'); btn.disabled = true; msg.textContent = 'Rolling…';
  const show = g => { slot.replaceChildren(makeCard(g)); };
  const step = () => {
    const t = (performance.now() - start) / (total || 1);
    if (t >= 1) {
      show(winner);
      dlg.classList.remove('spinning'); void dlg.offsetWidth; dlg.classList.add('landed');
      msg.textContent = '🎉 ' + winner.name + '!';
      btn.disabled = false;
      if (!reduce) confetti();
      return;
    }
    // Random card each tick (never the same twice in a row, when possible), slowing down over time.
    let g; do { g = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && g === last);
    last = g; show(g);
    rollTimer = setTimeout(step, 50 + 420 * t * t * t);
  };
  step();
}
// Fix the card area to the tallest card in the list so the popup never changes size mid-spin.
function sizeStage(list) {
  const stage = document.querySelector('.rand-stage'), slot = $('#randSlot');
  const m = document.createElement('ul'); m.className = 'rand-slot rand-measure';
  m.style.width = slot.clientWidth + 'px';
  m.append(...list.map(makeCard));
  document.querySelector('#randDlg').append(m);
  const h = Math.max(...[...m.children].map(li => li.offsetHeight));
  m.remove();
  stage.style.height = h + 'px';
}
function confetti() {
  const stage = document.querySelector('.rand-stage');
  const colors = ['#ffd23f', '#e8422e', '#3cc9c0', '#ff3f8e', '#7c3aed', '#fff'];
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('i'); p.className = 'confetti';
    const ang = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 140;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    p.style.setProperty('--dy', Math.sin(ang) * dist - 40 + 'px');
    p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    stage.append(p); setTimeout(() => p.remove(), 1200);
  }
}
document.addEventListener('DOMContentLoaded', () => {
  const rd = $('#randDlg');
  $('#randBtn').addEventListener('click', () => openWithHistory(() => { rd.showModal(); rollRandom(); }));
  $('#reroll').addEventListener('click', rollRandom);
  $('#randClose').addEventListener('click', () => rd.close());
  rd.addEventListener('click', e => { if (e.target === rd) rd.close(); });
  rd.addEventListener('close', () => { clearTimeout(rollTimer); rd.classList.remove('spinning'); onDlgClose(); });
});
init().catch(e => { $('#count').textContent = 'Could not load game data. Serve this folder over http(s).'; console.error(e); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
