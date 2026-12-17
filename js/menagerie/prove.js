// Proving decides. Three rooms the creature has never seen, one after another; their average points against what
// the client needs is the whole result. All three are worked out first and the visitor watches those very rooms
// replayed, points floating up where they are earned, so what is shown is what decides. Nothing is saved until the
// client answers, once: reloading before that proves again in the same rooms. Pass: a glass case. Fail: back to
// teaching with picks, brain and body kept, and the next proving uses new rooms.
// Contract: docs/superpowers/specs/2026-12-16-menagerie-taste-design.md ("Proving and handing over become one step")
import { h, toast } from '../shell.js';
import { addPracticeXp } from '../progress.js';
import { settleIn, gild, crack, countUp, dust } from '../motion.js';
import { hashSeed } from './rng.js';
import { fromJSON } from './brain.js';
import { createWorld, createAgent, step, STEPS } from './world.js';
import { evaluate } from './evolve.js';
import { FOODS, GROUNDS } from './jobs.js';
import { lines, gains, points, needOf, isPass, pointsText, report } from './points.js';
import { energyCost, unlocked } from './parts.js';
import { blame } from './taste.js';
import { createSchool } from './school.js';
import { rowOf } from './store.js';
import { tallyList } from './raise-cards.js';
import { proveScene } from './prove-stage.js';
import { proveFlat } from './prove-flat.js';
import { resultParts, arrived } from './prove-result.js';

const ROOMS = 3, PLAY = 5000, EVERY = 4, PAUSE = 800;
const groundOf = (g) => (typeof g === 'string' ? GROUNDS[g] : g);

/** It ate a bad kind its grounds never showed it, or a bad kind the same color as a good one: a shortcut. */
function biased(req, grounds, tallies) {
  if (!req.bad?.length) return false;
  const seen = new Set(grounds.flatMap((g) => Object.keys(groundOf(g)?.foods || {})));
  const hue = (k) => { const c = FOODS[k].color; return c.indexOf(Math.max(...c)); };
  const goodHues = new Set(req.good.map(hue));
  return tallies.some((t) => req.bad.some((k) => t.eaten[k] > 0 && (!seen.has(k) || goodHues.has(hue(k)))));
}

export default function mount(el, ctx) {
  const { store, stage } = ctx, s0 = store.load(), a = s0.active;
  if (!store.canProve(a)) {
    el.append(h('p', { class: 'mg-lede' }, 'It needs more teaching first.'));
    ctx.go('raise');
    return () => {};
  }
  const req = a.request, brain = fromJSON(a.brain), row = rowOf(s0.served), need = needOf(req), calm = ctx.calm;
  let rooms = [], avg = 0, pass = false, dead = false, skip = false, answered = false, left = false, timer = 0, stopEp = null;
  const go = (to) => { if (!left) { left = true; ctx.go(to); } };   // the first click wins

  /* ---------- Layout: the state in the banner above, a card per room below it, as on the raising screen ---------- */
  const live = h('div', { class: 'mg-raise-state', 'aria-live': 'polite' });
  const banner = h('section', { class: 'mg-hud mg-hud--top mg-raise-banner mg-prove-banner', 'aria-label': 'Proving' }, live);
  const cards = Array.from({ length: ROOMS }, (_, i) => {
    const list = h('ul', { class: 'mg-raise-card__lines' }), total = h('strong', { class: 'mg-raise-card__total' }, 'Not yet');
    const card = h('section', { class: 'mg-raise-card is-tab', 'aria-labelledby': `mg-prove-room-${i}` }, h('h3', { class: 'mg-raise-card__name', id: `mg-prove-room-${i}` }, `Room ${i + 1}`), total, list);
    return { card, list, total };
  });
  const sofar = h('p', { class: 'mg-raise-news', hidden: true });
  const skipBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { skip = true; skipBtn.disabled = true; live.querySelector('h2')?.focus({ preventScroll: true }); } }, 'Skip to the result');
  const tools = h('div', { class: 'btn-row mg-raise-tools' }, skipBtn);
  const deck = h('div', { class: 'mg-raise-deck mg-prove-deck' }, sofar, h('div', { class: 'mg-raise-cards mg-prove-cards' }, cards.map((c) => c.card)), tools);
  el.append(banner, deck);
  const canvas = stage ? null : h('canvas', { class: 'mg-arena', role: 'img', 'aria-label': `${a.name} in a room it has never seen` });
  if (canvas) el.prepend(h('figure', { class: 'mg-hud mg-prove-frame' }, canvas));
  const view = stage ? proveScene(stage, a.body, brain, el) : proveFlat(canvas);
  const resize = new ResizeObserver(() => view.draw(false));
  if (canvas) resize.observe(canvas);

  function say(all, move = true) {
    const parts = all.filter(Boolean), head = parts[0];   // a result part may be null (no news, no seal)
    head.className = 'mg-hud__title'; head.tabIndex = -1;
    if (move) live.removeAttribute('aria-live');   // the result is carried by focus, once
    live.replaceChildren(...parts);
    if (!calm) settleIn(parts.slice(1));
    if (move) head.focus({ preventScroll: true });
  }
  const intro = (i) => say([h('h2', {}, 'Three rooms it has never seen'),
    h('p', {}, `Room ${i + 1} of ${ROOMS}. ${a.name} needs ${pointsText(need)} on average to pass. Points float up where it earns or loses them.`)], false);

  /* ---------- The replay: the very room that was worked out, in real time or at once ---------- */
  function show(i, ls, total) {
    cards[i].list.replaceChildren(...tallyList(ls));
    cards[i].total.textContent = pointsText(total);
  }
  function replay(i, first) {
    const r = rooms[i], world = createWorld(req.site, req, r.seed), agent = createAgent(a.body, brain, world), list = [agent];
    let n = 0, ms = 0, prev = [], last = performance.now();
    cards.forEach((c, k) => c.card.classList.toggle('is-now', k === i));
    view.start(world, agent, { enter: first });
    stage?.describe(`${a.name} in room ${i + 1} of ${ROOMS}, a room it has never seen.`);
    const advance = (to) => {
      for (; n < to; n++) {
        step(world, list);
        if (n % 3 === 0) view.mark(agent.x, agent.y);
        if ((n + 1) % EVERY === 0) {
          const now = lines(req, agent.tally);
          for (const g of gains(prev, now)) view.float(g.id, g.value);
          prev = now;
          show(i, now, points(req, agent.tally));
        }
      }
    };
    return new Promise((done) => {
      const finish = () => { show(i, lines(req, r.tally), r.pts); view.draw(false); done(); };   // the numbers that decide
      if (calm) { advance(STEPS); finish(); return; }
      const frame = () => {
        const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000);
        last = now;
        if (document.hidden) return;
        ms += dt * 1000;
        advance(skip ? STEPS : Math.min(STEPS, Math.floor((ms / PLAY) * STEPS)));
        if (n >= STEPS) { stopEp(); finish(); return; }
        view.tick?.(dt);
        view.draw(true);
      };
      if (stage) stopEp = stage.onFrame(frame);
      else { let id = 0; const f = () => { id = requestAnimationFrame(f); frame(); }; id = requestAnimationFrame(f); stopEp = () => cancelAnimationFrame(id); }
    });
  }
  const wait = (ms) => new Promise((r) => { timer = setTimeout(r, calm || skip ? 0 : ms); });

  async function run() {
    intro(0);
    await new Promise((r) => setTimeout(r, 30));   // let the first paint happen before the rooms are worked out
    if (dead) return;
    // The three results first; the replay plays these very rooms again, step for step
    rooms = Array.from({ length: ROOMS }, (_, i) => {
      const seed = hashSeed(req.seed, 'prove', a.returned || 0, i), r = evaluate(brain, a.body, req, req.site, seed);
      return { seed, tally: r.tally, pts: points(req, r.tally), score: r.score };
    });
    avg = rooms.reduce((t, r) => t + r.pts, 0) / ROOMS; pass = isPass(req, avg);
    for (let i = 0; i < ROOMS; i++) {
      intro(i);
      await replay(i, i === 0);
      if (dead) return;
      const done = rooms.slice(0, i + 1), mean = done.reduce((t, r) => t + r.pts, 0) / done.length;
      sofar.textContent = `${pointsText(mean)} on average so far. The client needs ${pointsText(need)}.`;
      sofar.hidden = false;
      await wait(PAUSE);
      if (dead) return;
    }
    answer();
  }

  /* ---------- The client answers: the one place anything is saved ---------- */
  function answer() {
    if (answered) return;
    answered = true;
    const ours = (st) => st.active?.request.id === req.id;
    if (!ours(store.load())) {   // another tab handed it over, or it was given up: nothing is saved, nothing is announced
      tools.hidden = sofar.hidden = true;
      say([h('h2', {}, 'This creature was already handed over.'), h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn btn--wing btn--small', onclick: () => go('hall') }, 'Back to the hall'))]);
      return;
    }
    const school = createSchool({ body: a.body, request: req, grounds: store.homesOf(a), saved: a });
    const tallies = rooms.map((r) => r.tally), mean = (k) => rooms.reduce((t, r) => t + r[k], 0) / ROOMS;
    const home = school.home(), done = { test: mean('score'), train: school.homeScore() }, energy = energyCost(a.body);
    let won = null;
    if (pass) {
      const before = store.load().rep;
      let creature = null;
      const s = store.update((st) => { if (ours(st)) { Object.assign(st.active, done); creature = store.retire(st, { score: done.test, energy, pts: avg, need }); } });
      if (creature) {
        const fresh = unlocked(s.rep).filter((id) => !unlocked(before).includes(id));
        won = { creature, rep: s.rep, gained: s.rep - before, fresh, news: arrived(row, rowOf(s.served)), energy };
      }
    } else store.update((st) => { if (ours(st)) { Object.assign(st.active, done); st.active.returned = (st.active.returned || 0) + 1; st.active.ready = false; } });
    const blamed = pass ? null : blame(req, tallies, school.says()), why = pass ? null : blamed || `Room ${tallies.indexOf(worst(rooms)) + 1}: ${report(req, worst(rooms))}`;
    const { parts, plaque, num } = resultParts({ a, req, pass: pass && !!won, avg, home, why, row, go, won, demo: ctx.demo });
    tools.hidden = sofar.hidden = true;
    say(parts);
    stage?.describe(pass ? `${a.name} passed.` : `${a.name} was sent back.`);
    countUp(num, Math.round(avg * 10), { format: (n) => pointsText(n / 10) });
    if (pass) {
      gild(plaque);
      if (won?.creature.seal) { const r = plaque.getBoundingClientRect(); dust(plaque, r.right - 40, r.top + 40); ctx.note('seal'); }
      // Endless game, so its XP has a daily cap of its own; the demos never save
      const xp = won && !ctx.demo ? addPracticeXp(won.creature.seal ? 60 : 40, 'menagerie') : 0;
      if (xp) toast(`+${xp} XP for ${a.name}`);
      window.dispatchEvent(new CustomEvent('glassbox:menagerie', { detail: { type: 'handover', success: true, seal: !!won?.creature.seal, rep: won?.rep } }));
    } else {
      crack(plaque);
      window.dispatchEvent(new CustomEvent('glassbox:menagerie', { detail: { type: 'handover', success: false } }));
      if (blamed) ctx.note('meant');   // the more specific one first; 'returned' comes at the next return
      ctx.note('returned');
    }
    // Home against somewhere new: only once the visitor chooses grounds
    if (row.grounds && home != null) {
      if (!pass && home - avg >= 2) ctx.note('overfit');
      else if (pass && Math.abs(home - avg) <= 1) ctx.note('generalize');
    }
    if (biased(req, store.homesOf(a), tallies)) ctx.note('bias');
  }
  const worst = (rs) => rs.reduce((w, r) => (r.pts < w.pts ? r : w)).tally;

  run();
  return () => { dead = true; stopEp?.(); clearTimeout(timer); resize.disconnect(); view.dispose?.(); };
}
