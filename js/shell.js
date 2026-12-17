// Shared page shell: header, footer, Calm Mode, Read Aloud, fade-up observer, small helpers.
import * as Settings from './settings.js'; // first, so fonts, size and contrast apply before anything draws
import * as P from './progress.js'; // also reads ?key=curator on every page
import { dueRooms } from './learn/mastery.js';
import './achievements.js'; // plaques, secret badges and the unlock banner on every page
import './motion.js'; // cards that follow the pointer, on every page

Settings.apply();
Settings.redirectIfNo3D();

const CALM_KEY = 'glassbox.calm';
const root = document.documentElement;
root.classList.add('js');

function readCalm() {
  try { return localStorage.getItem(CALM_KEY) === '1'; } catch { return false; }
}
if (readCalm()) root.setAttribute('data-calm', '');

/* ---------- Helpers other modules import ---------- */

/** Create an element. h('a', { href: '#', class: 'btn' }, 'Text', childNode) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const jsonCache = new Map();
/** Fetch a JSON file once per page. Throws with a readable message if missing. */
export function getJSON(path) {
  if (!jsonCache.has(path)) {
    jsonCache.set(path, fetch(path).then((r) => {
      if (!r.ok) throw new Error(`Couldn't load ${path} (${r.status})`);
      return r.json();
    }));
  }
  return jsonCache.get(path);
}

/** Where an exhibit's file lives: Lab stations in data/lab, Undercroft stations in data/undercroft, the rest in data/rooms. */
export const roomPath = (id) => `data/${id.startsWith('L.') ? 'lab' : id.startsWith('U.') ? 'undercroft' : 'rooms'}/${id}.json`;

/** Every exhibit in visiting order: each wing's rooms (plus the Tool Gallery in its wing), its escape room, then the Lab (wing 4),
    the Workshop (wing 5) and the Undercroft (wing 6). Each item: { id, title, hook, wing, kind: 'room' | 'escape' | 'gallery' | 'lab' | 'workshop' | 'undercroft' }. */
export function exhibits(museum) {
  const tool = museum.toolGallery;
  return [
    ...museum.wings.flatMap((w) => [
      ...w.rooms.map((r) => ({ ...r, wing: w.n, kind: 'room' })),
      ...(tool && tool.wing === w.n ? [{ ...tool, kind: 'gallery' }] : []),
      { ...w.escape, wing: w.n, kind: 'escape' },
    ]),
    ...(museum.lab?.stations || []).map((s) => ({ ...s, wing: 4, kind: 'lab' })),
    ...(museum.workshop?.rooms || []).map((r) => ({ ...r, wing: 5, kind: 'workshop' })),
    ...(museum.undercroft?.stations || []).map((s) => ({ ...s, wing: 6, kind: 'undercroft' })),
  ];
}

export const isCalm = () => root.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
// Page-to-page doors (css/site.css @view-transition): none in Calm Mode
for (const type of ['pageswap', 'pagereveal']) addEventListener(type, (e) => { if (isCalm()) e.viewTransition?.skipTransition(); });

/** Read text aloud with the browser's built-in voice. Returns false if unsupported. */
export function speak(text, { onend } = {}) {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.96 * (Number(Settings.get('rate')) || 1);
  const uri = Settings.get('voice');
  const voice = uri && speechSynthesis.getVoices().find((v) => v.voiceURI === uri);
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  if (onend) u.onend = onend;
  speechSynthesis.speak(u);
  return true;
}

let toastTimer;
/** A short message at the bottom of the page. It leaves on its own after a few seconds. */
export function toast(message) {
  document.querySelector('.gb-toast')?.remove();
  const t = h('div', { class: 'gb-toast', role: 'status' }, message);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 3200);
}

/** Watch .reveal elements and fade them up once. Call again after adding new ones. */
let observer;
export function observeReveals(scope = document) {
  const els = scope.querySelectorAll('.reveal:not([data-shown])');
  if (!('IntersectionObserver' in window) || isCalm()) {
    els.forEach((el) => el.setAttribute('data-shown', ''));
    return;
  }
  observer ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.setAttribute('data-shown', ''); observer.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => observer.observe(el));
}

/* ---------- Icons ---------- */
// The mark: a glass box (outline) with a solid black box inside, lit by the lamp color.
const markSVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="8" y="8" width="8" height="8" fill="currentColor"/><rect x="8" y="8" width="8" height="2.6" style="fill:var(--lamp)"/></svg>`;
const calmSVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1z" fill="currentColor"/></svg>`;
const speakSVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h2.5L8 3v10L4.5 10H2z" fill="currentColor"/><path d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.3 6.3 0 0 1 0 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const menuSVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

// The header nav in reading order, with the page key that marks each link current.
const NAV = [
  ['museum', 'index.html', 'Museum'],
  ['passport', 'passport.html', 'Passport'],
  ['freeplay', 'freeplay.html', 'Freeplay'],
  ['plaques', 'plaques.html', 'Plaques'],
  ['join', 'join.html', 'Field trips'],
  ['desk', 'desk.html', 'Visitor Desk'],
  ['settings', 'settings.html', 'Settings'],
];
// Pages that count as "in the museum" for the nav highlight.
const IN_MUSEUM = ['museum', 'lobby', 'classic', 'wing', 'room', 'menagerie'];
// The main links for a page; index.html's 3D bar and plaques.html's bar use them too, so every nav matches.
export const navLinks = (page) => NAV.map(([key, href, label]) => ({ key, href, label,
  current: key === page || (key === 'museum' && IN_MUSEUM.includes(page)) || (key === 'join' && page === 'trip') }));
// The three wings of the ground floor. The Lab is upstairs, so it is not in the nav.
const WINGS = [
  [1, 'I', 'How It Works'],
  [2, 'II', 'Learning With It'],
  [3, 'III', 'Living With It'],
];

// Write the header into the page, then wire the phone menu, Calm mode and Read aloud.
function buildHeader(el) {
  const page = document.body.dataset.page;
  el.className = 'gb-header';
  el.innerHTML = `
    <a class="skip-link" href="#main">Skip to the exhibit</a>
    <div class="wrap gb-header__bar">
      <a class="gb-mark" href="index.html">${markSVG}<span>Glassbox</span></a>
      <nav class="gb-nav" id="gb-nav" aria-label="Main">
        <ul>${navLinks(page).map(({ key, href, label, current }) =>
          `<li><a href="${href}"${current ? ' aria-current="page"' : ''}${key === 'freeplay' ? ' data-due' : ''}>${label}</a></li>`).join('')}</ul>
      </nav>
      <div class="gb-tools">
        <button class="gb-tool" type="button" data-tool="read" aria-pressed="false">${speakSVG}<span class="gb-tool__text">Read aloud</span></button>
        <button class="gb-tool" type="button" data-tool="calm" aria-pressed="${readCalm()}">${calmSVG}<span class="gb-tool__text">Calm mode</span></button>
      </div>
      <button class="gb-tool gb-menu" type="button" aria-expanded="false" aria-controls="gb-nav">${menuSVG}<span class="gb-menu__text">Menu</span></button>
    </div>`;

  // Rooms due for the daily review, as a small count on the Freeplay link.
  const dueLink = el.querySelector('[data-due]');
  const showDue = () => {
    const n = dueRooms(P.finishedAt()).length;
    dueLink.querySelector('.gb-due')?.remove();
    if (n) dueLink.insertAdjacentHTML('beforeend', `<span class="gb-due"><span aria-hidden="true">${n}</span><span class="visually-hidden">, ${n} ${n === 1 ? 'room' : 'rooms'} due for review</span></span>`);
  };
  showDue();
  P.onChange(showDue);
  window.addEventListener('glassbox:answer', showDue);

  // Phones: the nav is a disclosure under the bar. Opening it moves focus to the first link;
  // Escape, a tap outside, or tabbing out of the header closes it.
  const menu = el.querySelector('.gb-menu');
  const nav = el.querySelector('.gb-nav');
  // Open or close the phone menu, and move focus with it when asked.
  const setOpen = (open, { focus = false } = {}) => {
    el.toggleAttribute('data-open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open && focus) nav.querySelector('a')?.focus();
    if (!open && focus) menu.focus();
  };
  menu.addEventListener('click', () => setOpen(!el.hasAttribute('data-open'), { focus: true }));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el.hasAttribute('data-open')) { e.preventDefault(); setOpen(false, { focus: true }); }
  });
  el.addEventListener('focusout', (e) => {
    if (el.hasAttribute('data-open') && e.relatedTarget && !el.contains(e.relatedTarget)) setOpen(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (el.hasAttribute('data-open') && !el.contains(e.target)) setOpen(false);
  });
  fitHeader(el, () => setOpen(false));

  const calmBtn = el.querySelector('[data-tool="calm"]');
  calmBtn.addEventListener('click', () => {
    const on = !root.hasAttribute('data-calm');
    root.toggleAttribute('data-calm', on);
    calmBtn.setAttribute('aria-pressed', String(on));
    try { localStorage.setItem(CALM_KEY, on ? '1' : '0'); } catch {}
    if (on) document.querySelectorAll('.reveal').forEach((r) => r.setAttribute('data-shown', ''));
    toast(on ? 'Calm mode on. Motion is off.' : 'Calm mode off.');
  });

  const readBtn = el.querySelector('[data-tool="read"]');
  if (!('speechSynthesis' in window)) readBtn.hidden = true;
  readBtn.addEventListener('click', () => {
    if (readBtn.getAttribute('aria-pressed') === 'true') {
      speechSynthesis.cancel();
      readBtn.setAttribute('aria-pressed', 'false');
      return;
    }
    const main = document.getElementById('main');
    const parts = main.querySelectorAll('[data-read]');
    const text = (parts.length ? [...parts] : [main]).map((n) => n.innerText.trim()).join('. ');
    readBtn.setAttribute('aria-pressed', 'true');
    speak(text, { onend: () => readBtn.setAttribute('aria-pressed', 'false') });
  });
}

/* The header steps down when its contents don't fit, measured rather than set by screen width, so a
   bigger text size, a wider reading font or relaxed spacing never pushes it off the page.
   Each step keeps the ones before it. Tablets and phones start at the menu step, as before. */
const FIT_STEPS = ['icons', 'menu', 'tight', 'markonly'];
function fitHeader(el, closeMenu) {
  const bar = el.querySelector('.gb-header__bar');
  const fit = () => {
    const first = innerWidth <= 400 ? 3 : innerWidth <= 960 ? 2 : innerWidth <= 1100 ? 1 : 0;
    const set = (n) => FIT_STEPS.forEach((name, i) => el.toggleAttribute(`data-${name}`, i < n));
    for (let step = first; step <= FIT_STEPS.length; step++) {
      set(step);
      if (bar.scrollWidth <= bar.clientWidth + 1) break;
    }
    if (!el.hasAttribute('data-menu')) closeMenu();
  };
  fit();
  let queued = false;
  const refit = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; fit(); }); } };
  addEventListener('resize', refit);
  addEventListener('glassbox:settings', refit);
  document.fonts?.addEventListener?.('loadingdone', refit);
}

function buildFooter(el) {
  el.className = 'gb-footer';
  el.innerHTML = `
    <nav aria-label="Wings">
      <ul class="gb-footer__wings">${WINGS.map(([n, numeral, name]) => `
        <li data-wing="${n}"><a href="wing.html?w=${n}"><span class="gb-footer__wing-num" aria-hidden="true">${numeral}</span><span class="gb-footer__wing-name"><span class="visually-hidden">Wing ${numeral}: </span>${name}</span></a></li>`).join('')}
      </ul>
    </nav>
    <div class="wrap gb-footer__grid">
      <div>
        <a class="gb-mark" href="index.html">${markSVG}<span>Glassbox</span></a>
        <p class="gb-footer__note">A museum for opening the black box of AI. Three wings, eighteen rooms, no login needed.</p>
      </div>
      <div>
        <h2>Visit</h2>
        <ul>
          <li><a href="index.html">The 3D museum</a></li>
          <li><a href="classic.html">The museum without 3D</a></li>
          <li><a href="passport.html">Your passport</a></li>
          <li><a href="freeplay.html">Freeplay</a></li>
          <li><a href="join.html">Join a field trip</a></li>
          <li><a href="settings.html">Settings</a></li>
        </ul>
      </div>
      <div>
        <h2>Visitor Desk</h2>
        <ul>
          <li><a href="desk.html#sources">Sources</a></li>
          <li><a href="desk.html#permissions">Permissions and libraries</a></li>
          <li><a href="desk.html#forms">Required forms</a></li>
          <li><a href="desk.html#copyright">Copyright checklist</a></li>
          <li><a href="desk.html#ai">AI reflection</a></li>
        </ul>
      </div>
    </div>
    <div class="wrap gb-footer__base">
      <span>Glassbox is a student-made museum for the TSA Webmaster event.</span>
      <span>Your progress stays in this browser.</span>
    </div>`;
}

// Unlock banners (js/achievements.js) go away on a tap; their own timer still removes them.
document.addEventListener('click', (e) => {
  const t = e.target.closest?.('.ach-toast');
  if (t && !e.target.closest('a')) t.classList.add('is-dismissed');
});

function mountShell() {
  document.querySelectorAll('header[data-shell]').forEach(buildHeader);
  document.querySelectorAll('footer[data-shell]').forEach(buildFooter);
  observeReveals();
  // Only visitors on a field trip load the backend, so the museum never waits on it.
  let onTrip = false;
  try { onTrip = !!localStorage.getItem('glassbox.trip'); } catch {}
  if (onTrip) import('./supabase.js').then((m) => m.startAutoSync()).catch(() => {});
  // The judge tour (js/judge.js) loads only while one is running or asked for.
  let judging = /[?&]judge=/.test(location.search);
  try { judging ||= sessionStorage.getItem('glassbox.judge') != null || localStorage.getItem('glassbox.judge.backup') != null; } catch {}
  if (judging) import('./judge.js').catch((err) => console.error(err));
  // Offline support (sw.js). Not on file:// pages, where service workers can't run.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountShell);
else mountShell();
