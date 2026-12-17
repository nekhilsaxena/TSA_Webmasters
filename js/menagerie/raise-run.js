// The raise screen's loop of picks: three creatures try the same room side by side and points float up where they
// earn them; the visitor picks the one the others should learn from, sees what the picks taught, and watches them
// practise. States: watching, picking, learned, practising (or stopped), then watching again. The screen keeps only
// which state it is in: the truth lives in school.js and the store. 3D in raise-stage.js, 2D in raise-flat.js.
// While they run the player may lead one for a moment (input in raise-nudge.js); it learns from that on release.
// Contract: docs/superpowers/specs/2026-12-16-menagerie-taste-design.md ("What the player does") and 2026-12-17-menagerie-nudge-design.md
import { h } from '../shell.js';
import { settleIn } from '../motion.js';
import { createWorld, createAgent, step, STEPS } from './world.js';
import { brainFor, mutate } from './brain.js';
import { rng, hashSeed } from './rng.js';
import { MUTATION } from './evolve.js';
import { createSchool } from './school.js';
import { runner } from './practice.js';
import { lines, gains, points, pointsText } from './points.js';
import { rowOf } from './store.js';
import { trioScene, gapOf } from './raise-stage.js';
import { trioFlat } from './raise-flat.js';
import { cards, thinks } from './raise-cards.js';
import { startNudge, moveNudge, endNudge, copy, teach, learned } from './nudge.js';
import { mountNudge } from './raise-nudge.js';

const PLAY = 7000, EVERY = 4, GHOSTS = 8, FAST = 8, PAUSE = 1800;
const ABC = ['A', 'B', 'C'];

export function mountRun(el, ctx) {
  const a0 = ctx.store.load().active, req = a0.request, body = a0.body, homes = ctx.store.homesOf(a0), calm = ctx.calm;
  const row = rowOf(ctx.store.load().served), pr = runner();
  const school = createSchool({ body, request: req, grounds: homes, saved: a0, run: pr });
  let state = '', alive = true, sees = false, ready = !!a0.ready && school.picks > 0 && ctx.store.taught(a0), change = '', shown = null, picked = 0, practised = (a0.practised || 0) > 0, run = null, timer = 0, last = performance.now();
  let cur = null, lessons = [[], [], []], nudged = false, warm = false, taughtBy = null;   // the nudge under way, and this round's lessons for each creature

  /* ---------- Layout: the state in a slim banner above the rooms; below them the Before and Now line, a card
     under each room (with its Pick button), and the tools. The rooms (3D or 2D) get the rest ---------- */
  const deck = cards();
  const news = h('p', { class: 'mg-raise-news', 'aria-live': 'polite' });
  const live = h('div', { class: 'mg-raise-state', 'aria-live': 'polite' });
  const again = h('button', { class: 'btn btn--ghost btn--small', type: 'button', hidden: true, onclick: () => { nudge.say(null); watch(); } }, 'Run it again');
  const seeBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', 'aria-pressed': 'false' }, 'Show what it sees');
  const proveBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', hidden: true, 'aria-describedby': 'mg-raise-why' }, 'Prove it');
  const why = h('span', { class: 'mg-raise-why', id: 'mg-raise-why', hidden: true }, 'Teach it once more first');   // after a fail, until a practice has finished
  const link = (text, fn) => h('button', { class: 'mg-raise-link', type: 'button', onclick: fn }, text);
  const banner = h('section', { class: 'mg-hud mg-hud--top mg-raise-banner', 'aria-label': 'Teach it' }, live);
  const cardbox = h('div', { class: 'mg-raise-cardbox' }, deck.tabs, deck.el);
  const deckEl = h('div', { class: 'mg-raise-deck' }, news, cardbox,
    h('div', { class: 'btn-row mg-raise-tools' }, again, proveBtn, why, seeBtn,
      row.body ? link('Change the body', () => ctx.go('design')) : null,
      row.grounds ? link('Change the grounds', () => ctx.go('design')) : null));
  el.append(banner, deckEl);
  const view = ctx.stage ? trioScene(ctx.stage, el, body) : trioFlat(el, body);
  deck.onPick = (i) => pick(i);
  const nudge = mountNudge({ view, deck, now: () => run.ms, calm, can: () => state === 'watching' && !!run && !run.done && !run.ghosts && (!calm || run.go),
    agent: (i) => ({ world: run.worlds[i], agent: run.lists[i][0] }),
    onStart: (i, p) => { cur = startNudge(run.worlds[i], run.lists[i][0], req, p); if (cur) deck.taught(i, lessons[i].length, true); return !!cur; },
    onMove: (p) => { if (cur) moveNudge(cur, p); },
    onEnd: taught });

  // Which room is framed: under 48rem one room at a time (the tabs), else all three unless one is looked at closely
  const narrow = matchMedia('(max-width: 47.99rem)');
  let close = null;
  const frame = () => {
    const i = narrow.matches ? deck.tab : close;
    if (i != null && nudge.who != null && nudge.who !== i) nudge.finish();   // the led room leaves the screen: the nudge ends
    deck.closer(narrow.matches ? null : close); view.focus(i);
  };
  deck.onTab = frame;
  const place = () => (narrow.matches ? el.prepend(nudge.el) : cardbox.after(nudge.el));   // on a phone the line and the wait sit right under the room
  narrow.addEventListener('change', place);
  place();
  deck.onCloser = (i) => { close = close === i ? null : i; frame(); };
  narrow.addEventListener('change', frame);
  const onKey = (e) => { if (e.key === 'Escape' && close != null && !narrow.matches) { close = null; frame(); } };
  document.addEventListener('keydown', onKey);
  frame();

  /* ---------- States: one function sets the state, shows its panel and moves focus to its heading ---------- */
  const PANELS = {
    waiting: () => [h('h2', {}, 'Getting the rooms ready'), h('p', {}, 'Three creatures will try the same room.')],
    // From the first pick on, what it learned stays in view: in one short line instead of the instructions, so the rooms keep their size
    // Calm mode asks first: a plain run to nudge, or the result at once
    watching: () => [h('h2', {}, 'Watch all three'), school.picks ? thinks(school.says(), true) : calm && !run?.go ? h('p', {}, 'Run them to lead one as it goes, or see how each one ends.') : nudge.hint,
      calm && !run?.go ? h('div', { class: 'btn-row' }, h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => { run.go = true; set('watching'); } }, 'Run'),
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { advance(STEPS); view.frame(0, 0, sees); end(); } }, 'Show the result')) : null],
    picking: () => [h('h2', {}, 'Which one should the others learn from?'), school.picks ? thinks(school.says(), true) : h('p', {}, 'Pick it on its card below. Only the one you pick keeps what you taught it.')],
    learned: () => [h('h2', {}, 'It thinks you want'), thinks(school.says()), complaint(),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => practise() }, 'Go on'))],
    practising: () => [h('h2', {}, 'Practising what you taught it'), thinks(school.says()),
      h('div', { class: 'mg-raise-bar', role: 'progressbar', 'aria-label': 'Practice', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, h('span')), complaint()],
    stopped: () => [h('h2', {}, 'Practice stopped. Your pick is saved.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => practise() }, 'Practise again'))],
    lost: () => [h('h2', {}, 'The creatures could not come in.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => watch() }, 'Try again'))],
  };
  function complaint() { const c = school.complaint(); return c ? h('p', { class: 'mg-raise-complaint' }, c) : null; }
  function set(next, move = true) {
    state = next;
    document.body.toggleAttribute('data-mg-running', next === 'watching');   // field notes wait while the three run
    const parts = PANELS[next]().filter(Boolean), head = parts[0];
    head.className = 'mg-hud__title'; head.tabIndex = -1;
    live.replaceChildren(...parts);
    if (!calm) settleIn(parts.slice(1));
    if (move) head.focus({ preventScroll: true });
    if (next === 'watching' && narrow.matches) scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' });   // back up from the cards to the room
    cardbox.style.visibility = ['practising', 'stopped'].includes(next) ? 'hidden' : '';   // their cards belong to the three just watched
    deck.pickable(next === 'picking');
    again.hidden = next !== 'picking';
    const say = change && ['watching', 'picking'].includes(next) ? change : '';
    if (news.textContent !== say) news.textContent = say;   // only a real change is announced
    news.hidden = !say;
    const ok = school.picks > 0, cur = ctx.store.load().active, wait = !!cur && !ctx.store.taught(cur);
    proveBtn.hidden = !ok;
    proveBtn.disabled = next === 'practising' || !ctx.store.canProve(cur);
    why.hidden = !ok || !wait;
    proveBtn.className = `btn btn--small ${ready && ok ? 'btn--wing' : 'btn--ghost'}`;
    proveBtn.textContent = 'Prove it';
    if (['picking', 'learned'].includes(next)) notes(next);
    if (ready && ok && ['watching', 'picking'].includes(next)) live.append(h('p', { class: 'mg-raise-ready' }, 'It looks ready. Prove it, or keep teaching.'));
  }

  // Field notes only once the player can read them (never while the three run). One shows at a time: the others
  // are not recorded as seen, so they come back at the next chance
  function notes(next) {
    if (nudged) ctx.note('copied');
    if (school.picks > 0) ctx.note('choices');
    if (['picking', 'learned'].includes(next) && school.picks >= 3 && school.complaint()) ctx.note('meant');
    if (practised) ctx.note('evolution');
  }

  /* ---------- Saving: right after a pick, and again after practice; never once the screen is left ---------- */
  function save(extra) {
    const s = ctx.store.load();
    if (!alive || !s.active || s.active.request.id !== req.id) return;   // left, or the creature was given up
    ctx.store.update((st) => { Object.assign(st.active, school.save(), extra); });
  }

  /* ---------- The loop ---------- */
  async function watch(move = true) {
    clearTimeout(timer);
    if (!shown) set('waiting', move);
    let w;
    try { w = await school.watch(); } catch { if (alive) set('lost'); return; }
    if (!alive) return;
    shown = w;
    play(w, move);
  }
  function pick(i) {
    const seen = run && !run.ghosts ? { brains: run.lists.map((l) => l[0].brain), tallies: run.lists.map((l) => l[0].tally), lessons } : undefined;
    if (state !== 'picking' || !school.pick(i, seen)) return;   // a second click finds the state already moved on
    picked = i; ready = false; change = '';
    if (taughtBy != null && taughtBy !== i) nudge.say(null);   // what it learned went with the creature not picked
    save({ ready: false, proveAt: null });   // teaching again answers an earlier "Prove it": Continue follows "ready" now
    set('learned');
    timer = setTimeout(() => { if (state === 'learned') practise(); }, PAUSE);
  }
  async function practise() {
    clearTimeout(timer);
    if (state === 'practising') return;
    set('practising');
    ghosts();
    const bar = live.querySelector('.mg-raise-bar');
    try {
      const r = await school.practise((k, n) => { bar.firstChild.style.width = `${(100 * k) / n}%`; bar.setAttribute('aria-valuenow', String(Math.round((100 * k) / n))); });
      if (!alive) return;
      ready = r.ready;
      change = `Before: ${pointsText(r.before)} on average. Now: ${pointsText(r.after)}.`;
      save({ practised: school.picks, ready, taughtAt: ctx.store.load().active?.returned || 0 });   // taught since the last fail
      practised = true;
      shown = null; run = null;
      watch();
    } catch { if (alive) { run = null; set('stopped'); } }
  }

  /* ---------- Playback: the same room, seed and brains watch() used, so the cards add up to its tallies ---------- */
  let plays = 0;
  async function play(w, move) {
    nudge.reset();   // before the old run goes: a nudge under way ends with it
    const me = ++plays, worlds = ABC.map(() => createWorld(w.ground, req, w.seed)), lists = worlds.map((wd, i) => [createAgent(body, w.brains[i], wd)]);
    lessons = [[], [], []]; taughtBy = null;
    ABC.forEach((_, i) => deck.taught(i, 0));
    if (!warm) {   // the first copy() is the slow one: do it now, not on the first release
      const b = lists[0][0].brain;
      copy(b, body, [{ steps: [{ x: Array(b.nIn).fill(0.5), mem: Array(b.nMem).fill(0), y: [0.5, 0.5, 0.9] }] }]);
      warm = true;
    }
    if (ctx.stage) deck.el.style.setProperty('--mg-room-gap', `${(100 * gapOf(worlds[0].w)).toFixed(2)}%`);   // cards under their rooms
    run = null;
    await view.show(worlds, lists, { ghosts: false });   // the 7 seconds start once the rooms are up
    if (!alive || me !== plays) return;
    run = { worlds, lists, n: 0, ms: 0, prev: [[], [], []], ghosts: false };
    ABC.forEach((_, i) => deck.tally(i, [], 0));
    set('watching', move);
    if (calm) view.frame(0, 0, sees);
  }
  // While they practise: the same room, eight faint copies of the picked creature in each, at eight times the speed
  function ghosts() {
    plays++;
    if (calm) return;
    const R = rng(hashSeed(req.seed, 'ghosts', school.picks)), src = shown ? shown.brains[picked] : school.best || brainFor(body, req.seed);
    const ground = shown ? shown.ground : homes[0], seed = shown ? shown.seed : hashSeed(req.seed, 'ghosts');
    const worlds = ABC.map(() => createWorld(ground, req, seed));
    run = { worlds, lists: worlds.map((wd) => Array.from({ length: GHOSTS }, () => createAgent(body, mutate(src, R, MUTATION), wd))), n: 0, ms: 0, ghosts: true };
    view.show(run.worlds, run.lists, { ghosts: true });
  }
  function advance(to) {
    while (run.n < to) {
      for (let i = 0; i < 3; i++) step(run.worlds[i], run.lists[i]);
      run.n++;
      if (run.ghosts) continue;
      const still = calm && run.go;   // a Calm run: no trail growing behind them, no points floating up
      if (run.n % 3 === 0 && !still) for (let i = 0; i < 3; i++) view.mark(i);
      if (run.n % EVERY === 0 || run.n === STEPS) for (let i = 0; i < 3; i++) {
        const t = run.lists[i][0].tally, now = lines(req, t);
        if (!still) for (const g of gains(run.prev[i], now)) view.float(i, g.id, g.value);
        run.prev[i] = now;
        deck.tally(i, now, points(req, t));
      }
    }
  }
  // Let go: the network copies what it was shown, keeps it only if it then does better at it, and carries on
  function taught(i) {
    const l = cur && endNudge(cur);
    cur = null;
    if (!l || !alive || !run || !shown) return;
    if (!l.steps.length) { deck.taught(i, lessons[i].length); return; }   // let go within a frame: no lesson (the wait still runs)
    const a = run.lists[i][0];
    taughtBy = i;
    lessons[i].push(l); nudged = true;
    a.brain = teach(a.brain, body, req, shown.ground, hashSeed(shown.seed, 'copy', i, lessons[i].length), l);
    view.setBrain(i, a.brain);
    deck.taught(i, lessons[i].length);
    nudge.say(learned(req, l));
  }
  function end() {
    nudge.finish();   // a nudge under way ends with the run, and its lesson counts
    run.done = true;
    if (state === 'watching') set('picking', !deckEl.contains(document.activeElement));   // never pull focus off a card or tool
  }
  function tick(dt0, t) {
    const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000);   // by the clock, not by frames
    last = now;
    if (document.hidden) return;                                             // a hidden tab pauses
    if (run && !run.done && (!calm || run.go)) {
      run.ms += dt * 1000 * (run.ghosts ? FAST : 1);
      nudge.frame();
      advance(Math.min(STEPS, Math.floor((run.ms / PLAY) * STEPS)));
      if (run.n >= STEPS) { if (run.ghosts) ghosts(); else end(); }
    } else nudge.frame();   // hides the wait bar and the ring between runs
    view.frame(calm ? 0 : dt, now / 1000, sees);
  }

  /* ---------- Controls ---------- */
  seeBtn.addEventListener('click', () => { sees = !sees; seeBtn.setAttribute('aria-pressed', String(sees)); if (calm) view.frame(0, 0, sees); });
  proveBtn.addEventListener('click', () => { ctx.store.update(ctx.store.markProve); ctx.go('prove'); });
  let raf = 0, offFrame = null;
  if (ctx.stage) offFrame = ctx.stage.onFrame(tick);
  else { const f = () => { raf = requestAnimationFrame(f); tick(); }; raf = requestAnimationFrame(f); }

  // After a reload: a pick not yet practised goes straight to practice; otherwise watch
  if (school.picks > (a0.practised || 0)) practise(); else watch(false);

  return () => {
    alive = false; clearTimeout(timer); nudge.dispose();
    cancelAnimationFrame(raf); offFrame?.();
    narrow.removeEventListener('change', frame); narrow.removeEventListener('change', place); document.body.removeAttribute('data-mg-running'); document.removeEventListener('keydown', onKey);
    pr.dispose(); view.dispose();
  };
}
