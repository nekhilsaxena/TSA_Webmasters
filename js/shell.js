// the header, footer and controls every page shares
import * as Settings from './settings.js'; // set the type and contrast before the first draw
import * as P from './progress.js'; // check for the curator key on each page
import { dueRooms } from './learn/mastery.js';
import './achievements.js'; // let badges pop up anywhere
import './motion.js'; // make the cards tilt toward the pointer

Settings.apply();
Settings.redirectIfNo3D();

const CALM_KEY = 'glassbox.calm';
const root = document.documentElement;
root.classList.add('js');

function readCalm() {
  try { return localStorage.getItem(CALM_KEY) === '1'; } catch { return false; }
}
if (readCalm()) root.setAttribute('data-calm', '');

/* little helpers for the other pages */

/** build a tag with its attributes and whatever goes inside */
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
/** share one request per file and say which file failed */
export function getJSON(path) {
  if (!jsonCache.has(path)) {
    jsonCache.set(path, fetch(path).then((r) => {
      if (!r.ok) throw new Error(`Couldn't load ${path} (${r.status})`);
      return r.json();
    }));
  }
  return jsonCache.get(path);
}

/** pick the right data folder for this exhibit */
export const roomPath = (id) => `data/${id.startsWith('L.') ? 'lab' : id.startsWith('U.') ? 'undercroft' : 'rooms'}/${id}.json`;

/** list the exhibits in the order you'd walk through them */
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
// skip the door effect in Calm mode
for (const type of ['pageswap', 'pagereveal']) addEventListener(type, (e) => { if (isCalm()) e.viewTransition?.skipTransition(); });

/** let the browser read it and return false if it can't */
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
/** show a quick message that clears itself */
export function toast(message) {
  document.querySelector('.gb-toast')?.remove();
  const t = h('div', { class: 'gb-toast', role: 'status' }, message);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 3200);
}

/** fade each .reveal in once and check again when we add more */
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

/* the little drawings in the toolbar */
// a dark box inside the lit glass outline
const markSVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="8" y="8" width="8" height="8" fill="currentColor"/><rect x="8" y="8" width="8" height="2.6" style="fill:var(--lamp)"/></svg>`;
const calmSVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1z" fill="currentColor"/></svg>`;
const speakSVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h2.5L8 3v10L4.5 10H2z" fill="currentColor"/><path d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.3 6.3 0 0 1 0 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const menuSVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

// nav links in order with a key to highlight the current one
const NAV = [
  ['museum', 'index.html', 'Museum'],
  ['passport', 'passport.html', 'Passport'],
  ['freeplay', 'freeplay.html', 'Freeplay'],
  ['plaques', 'plaques.html', 'Plaques'],
  ['join', 'join.html', 'Field trips'],
  ['desk', 'desk.html', 'Visitor Desk'],
  ['settings', 'settings.html', 'Settings'],
];
// these pages all count as the museum
const IN_MUSEUM = ['museum', 'lobby', 'classic', 'wing', 'room', 'menagerie'];
// the same main links on every page, including the 3D museum and the Hall of Honors bars
export const navLinks = (page) => NAV.map(([key, href, label]) => ({ key, href, label,
  current: key === page || (key === 'museum' && IN_MUSEUM.includes(page)) || (key === 'join' && page === 'trip') }));
// just the three downstairs wings in this menu
const WINGS = [
  [1, 'I', 'How It Works'],
  [2, 'II', 'Learning With It'],
  [3, 'III', 'Living With It'],
];

// build the header before hooking up its buttons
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

  // show how many rooms are due beside Freeplay
  const dueLink = el.querySelector('[data-due]');
  const showDue = () => {
    const n = dueRooms(P.finishedAt()).length;
    dueLink.querySelector('.gb-due')?.remove();
    if (n) dueLink.insertAdjacentHTML('beforeend', `<span class="gb-due"><span aria-hidden="true">${n}</span><span class="visually-hidden">, ${n} ${n === 1 ? 'room' : 'rooms'} due for review</span></span>`);
  };
  showDue();
  P.onChange(showDue);
  window.addEventListener('glassbox:answer', showDue);

  // on phones, put focus on the first link when the menu opens
  const menu = el.querySelector('.gb-menu');
  const nav = el.querySelector('.gb-nav');
  // move focus along with the menu if needed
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

/* measure the links so bigger fonts can trigger the small layout too */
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

// tap to dismiss a badge early
document.addEventListener('click', (e) => {
  const t = e.target.closest?.('.ach-toast');
  if (t && !e.target.closest('a')) t.classList.add('is-dismissed');
});

function mountShell() {
  document.querySelectorAll('header[data-shell]').forEach(buildHeader);
  document.querySelectorAll('footer[data-shell]').forEach(buildFooter);
  observeReveals();
  // only load Supabase when we're on a trip
  let onTrip = false;
  try { onTrip = !!localStorage.getItem('glassbox.trip'); } catch {}
  if (onTrip) import('./supabase.js').then((m) => m.startAutoSync()).catch(() => {});
  // load the judges' tour only when someone uses it
  let judging = /[?&]judge=/.test(location.search);
  try { judging ||= sessionStorage.getItem('glassbox.judge') != null || localStorage.getItem('glassbox.judge.backup') != null; } catch {}
  if (judging) import('./judge.js').catch((err) => console.error(err));
  // service workers need a server, so skip file://
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountShell);
else mountShell();
