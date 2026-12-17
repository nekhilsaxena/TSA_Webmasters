// The Hall of Honors: a 3D rotunda with every plaque on a pedestal, guided stops, a description card,
// an "Inspect" viewer for earned plaques, and an accessible list (the main view when WebGL is missing).
import { h, isCalm, navLinks } from '../shell.js';
import * as A from '../achievements.js';
import * as S from '../settings.js';
import { openInspect, refreshName, isOpen } from './plaque-inspect.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const canvas = $('hall-canvas');
const wall = $('ph-wall');
const listEl = $('hall-list');
const listBtn = $('hall-list-btn');
const card = $('hall-card');
const nameBtn = $('hall-name-btn');
const nameForm = $('hall-name');
const nameInput = $('ph-name');

let room = null;      // the 3D hall, when WebGL works
let here = 'overview';

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

/* ---------- Header counts ---------- */
function renderCounts() {
  const c = A.counts();
  $('hall-count').replaceChildren(`${c.earned} of ${c.total} plaques, ${c.secrets} of ${c.secretTotal} secrets`,
    A.preview() ? h('span', { class: 'hall-count__tag', title: 'Nothing is saved' }, 'Preview') : '');
  nameBtn.textContent = A.name() ? `Name: ${A.name()}` : 'Your name';
}

/* ---------- The list (always present for screen readers) ---------- */
function plaqueButton(st) {
  // One status line: the hint for a secret, the tier once earned, otherwise the count so far or how to earn it
  const tierText = st.hidden ? st.def.hint : st.earned ? `${A.TIERS[st.shown]}${st.upgradeReady ? ', upgrade ready' : ''}`
    : (/^\d/.test(st.next?.progress || '') ? st.next.progress : st.def.what);
  const b = h('button', {
    class: 'ph-plaque', type: 'button', id: `plaque-${st.id}`, 'data-tier': st.hidden ? 'secret' : String(st.earned ? st.shown : 0),
    'aria-label': st.hidden ? `Secret plaque. Hint: ${st.def.hint}` : `${st.def.title}. ${st.def.what} ${st.earned ? `${A.TIERS[st.shown]} plaque` : `Not yet earned${st.next?.progress ? `, ${st.next.progress}` : ''}`}.`,
  },
  A.miniPlaque(st, { size: 'md' }),
  h('span', { class: 'ph-plaque__text' },
    h('span', { class: 'ph-plaque__title' }, st.hidden ? '? ? ?' : st.def.title),
    h('span', { class: 'ph-plaque__tier' }, tierText)));
  b.addEventListener('click', () => choose(st.id, b));
  return b;
}
function renderList() {
  const all = A.list();
  wall.replaceChildren(
    h('h3', { class: 'ph-wall__h' }, 'Learning plaques'),
    h('ul', { class: 'ph-grid', role: 'list' }, all.filter((s) => !s.def.secret).map((s) => h('li', {}, plaqueButton(s)))),
    h('h3', { class: 'ph-wall__h' }, 'Secret plaques'),
    h('ul', { class: 'ph-grid ph-grid--secret', role: 'list' }, all.filter((s) => s.def.secret).map((s) => h('li', {}, plaqueButton(s)))));
}
function setList(open) {
  listEl.classList.toggle('is-open', open);
  listBtn.setAttribute('aria-pressed', String(open));
  if (open) listEl.focus({ preventScroll: true });
}

/* ---------- The description card ---------- */
function renderCard(id) {
  if (!id || id === 'overview') { card.hidden = true; return; }
  const st = A.status(id);
  const pct = (() => { const m = /^(\d+) of (\d+)/.exec(st.next?.progress || ''); return m ? Number(m[1]) / Number(m[2]) : null; })();
  card.dataset.tier = st.hidden ? 'secret' : String(st.earned ? st.shown : 0);
  $('hall-card-kicker').textContent = st.hidden ? 'Secret plaque' : st.earned ? `${A.TIERS[st.shown]} plaque${!st.next ? ', fully upgraded' : st.upgradeReady ? ', upgrade ready' : ''}` : 'Not yet earned';
  $('hall-card-title').textContent = st.hidden ? '? ? ?' : st.def.title;
  $('hall-card-what').textContent = st.hidden ? `Hint: ${st.def.hint}` : st.def.what;
  const need = st.next && st.next.text !== st.def.what ? `${st.next.name} needs ${st.next.text.charAt(0).toLowerCase()}${st.next.text.slice(1)}.` : '';
  const prog = st.hidden ? ''
    : st.next ? (st.next.progress && /^\d/.test(st.next.progress) ? `${st.next.name}: ${st.next.progress}` : need) : '';
  $('hall-card-progress').textContent = prog;
  const bar = $('hall-card-bar');
  bar.hidden = st.hidden || pct == null;
  bar.firstElementChild.style.width = `${Math.round((pct || 0) * 100)}%`;
  $('hall-inspect').hidden = !st.earned;
  card.hidden = false;
}

/* ---------- Plaques in the room ---------- */
function lookOf(st) { return st.earned ? { earned: true, tier: st.shown, st, name: A.name() } : { earned: false }; }
function syncRoom() { if (room) for (const st of A.list()) room.setPlaque(st.id, lookOf(st)); }

function arrive(id) {
  here = id;
  const n = room ? room.stops().indexOf(id) : 0;
  $('hall-stop-n').textContent = id === 'overview' ? 'Overview' : `${n} of ${room.stops().length - 1}`;
  $('hall-stop').textContent = id === 'overview' ? 'The whole hall' : (A.status(id).hidden ? 'A secret plaque' : A.status(id).def.title);
  renderCard(id);
  if (id !== 'overview') {
    const st = A.status(id);
    if (!st.earned) room?.reveal(id, st.hidden ? 'ask' : st.def.icon);
    if (location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
  } else if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

/** Pick a plaque from the room or the list: glide there (or, with no 3D, inspect earned ones directly). */
function choose(id, from) {
  if (!room) {
    if (A.status(id).earned) openInspect(id, { from, onClose: refreshAll });
    else { renderCard(id); card.focus({ preventScroll: true }); }
    return;
  }
  if (listEl.classList.contains('is-open') && window.innerWidth < 900) setList(false);
  if (here === id) { arrive(id); return; }
  room.goTo(id);
  $('hall-stop').textContent = A.status(id).hidden ? 'A secret plaque' : A.status(id).def.title;
  card.hidden = true;
}

function inspect() {
  if (!here || here === 'overview') return;
  room?.pause();
  openInspect(here, { from: $('hall-inspect'), onClose: () => { room?.resume(); refreshAll(); } });
}

function refreshAll() {
  renderCounts();
  renderList();
  syncRoom();
  if (!isOpen()) renderCard(here);
}

/* ---------- Wiring ---------- */
listBtn.addEventListener('click', () => setList(!listEl.classList.contains('is-open')));
$('hall-list-close').addEventListener('click', () => { setList(false); listBtn.focus(); });
listEl.addEventListener('keydown', (e) => { if (e.key === 'Escape' && room) { setList(false); listBtn.focus(); } });
nameBtn.addEventListener('click', () => {
  nameForm.hidden = !nameForm.hidden;
  nameBtn.setAttribute('aria-expanded', String(!nameForm.hidden));
  if (!nameForm.hidden) nameInput.focus();
});
nameForm.addEventListener('submit', (e) => { e.preventDefault(); nameForm.hidden = true; nameBtn.setAttribute('aria-expanded', 'false'); nameBtn.focus(); });
nameForm.addEventListener('keydown', (e) => { if (e.key === 'Escape') { nameForm.hidden = true; nameBtn.setAttribute('aria-expanded', 'false'); nameBtn.focus(); } });
let nameTimer;
nameInput.value = A.preview() ? '' : A.name();
nameInput.addEventListener('input', () => {
  A.setName(nameInput.value);
  clearTimeout(nameTimer);
  nameTimer = setTimeout(() => { renderCounts(); syncRoom(); refreshName(); }, 200);
});
$('hall-inspect').addEventListener('click', inspect);
$('hall-prev').addEventListener('click', () => room?.prev());
$('hall-next').addEventListener('click', () => room?.next());
window.addEventListener('keydown', (e) => {
  if (!room || isOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest?.('input, textarea, select, dialog, .hall-list')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); room.next(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); room.prev(); }
  else if (e.key === 'Enter' && e.target === canvas && A.status(here)?.earned) inspect();
});
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (A.DEFS.some((d) => d.id === id) && id !== here) choose(id); });
// Calm mode toggle (settings.js keeps every [data-hud="calm"] button's aria-pressed in step)
const calmBtn = document.querySelector('[data-hud="calm"]');
calmBtn.setAttribute('aria-pressed', String(root.hasAttribute('data-calm')));
calmBtn.addEventListener('click', () => {
  const on = !root.hasAttribute('data-calm');
  root.toggleAttribute('data-calm', on);
  calmBtn.setAttribute('aria-pressed', String(on));
  try { localStorage.setItem('glassbox.calm', on ? '1' : '0'); } catch {}
});
A.onChange(() => { if (!isOpen()) refreshAll(); });

/* ---------- Start ---------- */
async function start() {
  renderCounts();
  renderList();
  const hash = decodeURIComponent(location.hash.slice(1));
  const deep = A.DEFS.some((d) => d.id === hash) ? hash : null;
  if (hasWebGL()) {
    try {
      const { createPlaqueRoom } = await import('../museum/plaque-room.js');
      await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
      canvas.hidden = false;
      room = createPlaqueRoom(canvas, {
        plaques: A.DEFS.map((d) => ({ id: d.id, secret: !!d.secret, title: d.title })),
        isCalm, quality: S.get('quality'), onArrive: arrive, onPick: (id) => (id === here && A.status(id).earned ? inspect() : choose(id)),
      });
      syncRoom();
      document.body.dataset.mode = 'room';
      $('hall-tour').hidden = false;
      if (deep) { room.goTo(deep); if (new URLSearchParams(location.search).has('inspect')) setTimeout(inspect, isCalm() ? 50 : 2600); }
      else arrive('overview');
      root.dataset.hall = 'ready';
      return;
    } catch (err) {
      console.warn('The 3D hall could not start; showing the list instead.', err);
      room = null;
      canvas.hidden = true;
    }
  }
  document.body.dataset.mode = 'list';
  root.dataset.hall = 'ready';
  if (deep) choose(deep, $(`plaque-${deep}`));
}
start();

// The site's main links (same list as every other page). Below 1280px they fold behind Menu.
const bar = document.querySelector('.hall-bar');
const menuBtn = bar.querySelector('.hall-menu');
const siteNav = document.getElementById('hall-nav');
siteNav.append(...navLinks('plaques').map(({ href, label, current }) => h('a', { href, 'aria-current': current && 'page' }, label)));
const setMenu = (open, focus = false) => {
  bar.toggleAttribute('data-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  if (focus) (open ? siteNav.querySelector('a') : menuBtn).focus();
};
menuBtn.addEventListener('click', () => setMenu(!bar.hasAttribute('data-open'), true));
bar.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.hasAttribute('data-open')) { e.preventDefault(); setMenu(false, true); } });
document.addEventListener('pointerdown', (e) => { if (bar.hasAttribute('data-open') && !bar.contains(e.target)) setMenu(false); });
