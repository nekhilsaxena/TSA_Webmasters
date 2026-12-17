// The Menagerie page: routes between its screens and shows field notes. Each screen is a module in js/menagerie/
// whose default export is mount(el, ctx) and returns a cleanup. The URL carries the screen (?screen=raise), so
// Back works and each screen opens directly; ?demo=1 runs on a sample menagerie in memory, ?demo=first on an empty one
// (a new player's start). Neither ever writes to the visitor's own save.
// Contract: docs/superpowers/specs/2026-12-16-menagerie-design.md
import { h, getJSON, isCalm } from '../shell.js';
import { turnPage, countUp, sheen, play, EASE } from '../motion.js';
import * as store from '../menagerie/store.js';
import { createStage, webgl } from '../menagerie/stage/stage.js';
import { preload } from '../menagerie/stage/look.js';
import { get as getSetting } from '../settings.js';
import { goalStrip } from '../menagerie/goal.js';

const SCREENS = ['hall', 'design', 'raise', 'prove', 'bench', 'case'];
const host = document.querySelector('[data-screen]');
const notesEl = document.querySelector('.mg-notes');
const params = new URLSearchParams(location.search);
const DEMO = ['1', 'first'].includes(params.get('demo')) ? params.get('demo') : '';
if (DEMO) DEMO === 'first' ? store.demoFirst() : store.demo();

let cleanup = null, current = null, notes = [];
// The 3D stage behind every screen; without WebGL (or in Low performance mode) it is null and screens show 2D instead
const stage = webgl() && getSetting('performance') !== true ? createStage(document.querySelector('[data-stage]'), { calm: isCalm() }) : null;
if (stage) preload();
if (stage && DEMO) window.mgStage = stage; // for checking renders while testing
if (!stage) { document.querySelector('[data-stage]').hidden = true; document.querySelector('.mg-play').classList.add('mg-play--flat'); }

/** Load a screen's module. The hall is the desk above the gallery; one case is gallery.js's mountCase. */
async function loader(screen) {
  if (screen === 'hall') {
    const [desk, gallery] = await Promise.all([import('../menagerie/desk.js'), import('../menagerie/gallery.js')]);
    return (el, ctx) => {
      const a = h('section', { class: 'mg-hall__desk', 'aria-labelledby': 'mg-desk-h' });
      const b = h('section', { class: 'mg-hall__cases', 'aria-labelledby': 'mg-cases-h' });
      el.append(a, b);
      const offs = [desk.default(a, ctx), gallery.default(b, ctx)];
      return () => offs.forEach((f) => f?.());
    };
  }
  if (screen === 'case') return (await import('../menagerie/gallery.js')).mountCase;
  return (await import(`../menagerie/${screen}.js`)).default;
}

function urlFor(screen, p = {}) {
  const q = new URLSearchParams({ ...(screen !== 'hall' ? { screen } : {}), ...p, ...(DEMO ? { demo: DEMO } : {}) });
  const s = q.toString();
  return `${location.pathname}${s ? `?${s}` : ''}`;
}

/** Show a screen. dir: 1 forward, -1 back (for the page turn). */
async function show(screen, p = {}, { push = true, dir = 1 } = {}) {
  if (!SCREENS.includes(screen)) screen = 'hall';
  // Screens that need a creature in progress fall back to the hall without one
  if (['design', 'raise', 'prove', 'bench'].includes(screen) && !store.load().active && !p.case && !(screen === 'design' && p.request)) screen = 'hall';
  if (push) history.pushState({ screen, p }, '', urlFor(screen, p));
  let mount;
  try { mount = await loader(screen); }
  catch (err) { console.warn(err); host.replaceChildren(h('p', { class: 'small' }, 'This part of the Menagerie is still being built.')); return; }
  const next = h('div', { class: `mg-view mg-view--${screen}` });
  const old = host.firstElementChild;
  await turnPage(old, next, dir, () => {
    cleanup?.(); cleanup = null;
    notesEl.replaceChildren();   // an open note stays with its screen
    stage?.clear();
    host.replaceChildren(next);
    if (current) scrollTo({ top: 0, behavior: 'instant' });   // on a phone the last button pressed may be far down; a new screen starts at its top
    current = screen;
    document.body.dataset.mgScreen = screen;
    showGoal(screen, p);
    cleanup = mount(next, { store, go, params: p, note, calm: isCalm(), stage, demo: DEMO }) || null;
  });

}

/* ---------- The goal strip: the client's rules stay on screen while the visitor works ---------- */
const STEP = { design: 'Body', raise: 'Teach', prove: 'Prove', bench: 'Prove' };
const playEl = document.querySelector('.mg-play');
let goalRO = null;
function showGoal(screen, p) {
  goalRO?.disconnect();
  playEl.querySelector('.mg-goal')?.remove();
  playEl.style.removeProperty('--mg-goal-h');
  const s = store.load(), request = s.active ? s.active.request : s.desk.find((r) => r.id === p.request);
  if (!STEP[screen] || !request) return;
  const strip = goalStrip(request, { served: s.served, current: screen === 'design' && s.served >= 2 ? 'Body and grounds' : STEP[screen] });
  document.querySelector('.mg-top').after(strip);
  goalRO = new ResizeObserver(() => playEl.style.setProperty('--mg-goal-h', `${strip.offsetHeight + 8}px`));
  goalRO.observe(strip);
}

/** Screens call ctx.go('raise', { ... }) to move on; going to the hall turns the page back. */
function go(screen, p = {}) { return show(screen, p, { dir: screen === 'hall' ? -1 : 1 }); }

addEventListener('popstate', (e) => {
  const s = e.state?.screen || new URLSearchParams(location.search).get('screen') || 'hall';
  show(s, e.state?.p || {}, { push: false, dir: -1 });
});

/* ---------- Field notes: a plaque the first time the visitor causes an idea ---------- */
async function note(id) {
  const s = store.load();
  if (s.notes.includes(id) || notesEl.children.length) return;   // one at a time; a waiting note is asked for again later
  const n = notes.find((x) => x.id === id);
  if (!n) { console.warn(`No field note "${id}"`); return; }
  store.update((st) => { st.notes.push(id); });
  const close = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Noted');
  const card = h('section', { class: 'mg-note', role: 'status' },
    h('p', { class: 'mg-note__kicker' }, 'Field note'),
    h('h2', { class: 'mg-note__title' }, n.title),
    h('p', { class: 'mg-note__text' }, n.text),
    close);
  close.addEventListener('click', () => card.remove());
  notesEl.append(card);
  // The plaque rises from the bottom edge and catches the lamp, like a label being set in its case
  play(card, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: EASE.settle });
  sheen(card, 200);
}

/* ---------- The header stats follow the saved state ---------- */
function stats(s, animate) {
  for (const [k, v] of [['rep', s.rep], ['cases', s.cases.length]]) {
    const el = document.querySelector(`[data-stat="${k}"]`);
    if (Number(el.textContent) === v) continue;
    animate ? countUp(el, v, { from: Number(el.textContent) || 0 }) : (el.textContent = v);
  }
}
store.onChange((s) => stats(s, true));

async function boot() {
  try { notes = await getJSON('data/menagerie/notes.json'); } catch (err) { console.warn(err); }
  stats(store.load(), false);
  const screen = params.get('screen') || 'hall';
  const p = Object.fromEntries([...params].filter(([k]) => !['screen', 'demo'].includes(k)));
  history.replaceState({ screen, p }, '', location.href);
  show(screen, p, { push: false });
}
boot();
