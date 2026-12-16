// The proving grounds and the hand-over. The creature first runs on fresh rooms of the job site it has never
// seen (the held-out test) beside its training score, then does the real job at the client's. Pass: a glass case.
// Fail: it is sent back. Contract: docs/superpowers/specs/2026-12-16-menagerie-design.md
import { h } from '../shell.js';
import { gild, crack, countUp, dust } from '../motion.js';
import { hashSeed } from './rng.js';
import { fromJSON } from './brain.js';
import { createWorld, createAgent, step, STEPS } from './world.js';
import { FOODS, GROUNDS, score, report } from './jobs.js';
import { PARTS, energyCost, unlocked } from './parts.js';
import { drawWorld, drawCreature, fit, palette } from './draw.js';

const RUNS = 3, PER_FRAME = 3, PAUSE = 700; // 400 steps at 3 a frame: a little over 2 s a run
const pct = (x) => `${Math.round(x * 100)}%`;
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const groundOf = (g) => (typeof g === 'string' ? GROUNDS[g] : g);
const STEP_NAMES = ['Request', 'Body', 'Raise', 'Prove', 'Hand over'];

/** It ate a bad kind its grounds never showed it, or a bad kind the same color as a good one: a shortcut. */
function biased(req, grounds, tallies) {
  if (!req.bad?.length) return false;
  const seen = new Set(grounds.flatMap((g) => Object.keys(groundOf(g)?.foods || {})));
  const hue = (k) => { const c = FOODS[k].color; return c.indexOf(Math.max(...c)); };
  const goodHues = new Set(req.good.map(hue));
  return tallies.some((t) => req.bad.some((k) => t.eaten[k] > 0 && (!seen.has(k) || goodHues.has(hue(k)))));
}

export default function mount(el, ctx) {
  const { store } = ctx;
  const a = store.load().active;
  if (!a?.brain) {
    el.append(h('p', { class: 'mg-lede' }, 'It needs a brain first. Off to the raising grounds.'));
    ctx.go('raise');
    return () => {};
  }
  const req = a.request, site = req.site, brain = fromJSON(a.brain), pal = palette();
  let raf = 0, timer = 0, dead = false, skip = false, redraw = null;
  const wait = (ms) => new Promise((r) => { timer = setTimeout(r, ctx.calm ? 0 : ms); });
  const resize = new ResizeObserver(() => redraw?.());

  /** One episode on a fresh seed of the job site, played back on the canvas. Resolves { score, tally }. */
  function episode(canvas, seed, onStart) {
    const world = createWorld(site, req, seed), agent = createAgent(a.body, brain, world), trail = [];
    const g = canvas.getContext('2d');
    let n = 0;
    const draw = (live) => {
      const view = fit(canvas, world);
      g.clearRect(0, 0, canvas.width, canvas.height);
      drawWorld(g, world, view, { agent });
      if (trail.length > 2) { // where it has been, faint gold
        g.save();
        g.strokeStyle = pal.gilt; g.globalAlpha = live ? 0.35 : 0.6; g.lineWidth = Math.max(1, view.scale * 0.08);
        g.lineJoin = g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i < trail.length; i += 2) g[i ? 'lineTo' : 'moveTo'](view.ox + trail[i] * view.scale, view.oy + trail[i + 1] * view.scale);
        g.lineTo(view.ox + agent.x * view.scale, view.oy + agent.y * view.scale);
        g.stroke();
        g.restore();
      }
      drawCreature(g, agent, view, { rays: live, attention: live });
    };
    const advance = (k) => {
      for (let i = 0; i < k && n < STEPS; i++, n++) { if (n % 3 === 0) trail.push(agent.x, agent.y); step(world, [agent]); }
    };
    redraw = () => draw(n < STEPS);
    onStart?.();
    return new Promise((done) => {
      const finish = () => { draw(false); done({ score: score(req, agent.tally), tally: agent.tally }); };
      if (ctx.calm) { advance(STEPS); finish(); return; }
      const frame = () => {
        if (dead) return;
        advance(skip ? STEPS : PER_FRAME);
        if (n >= STEPS) { finish(); return; }
        draw(true);
        raf = requestAnimationFrame(frame);
      };
      draw(true);
      raf = requestAnimationFrame(frame);
    });
  }

  function trailOf(current) {
    return h('nav', { class: 'mg-prove-trail', 'aria-label': 'Steps' }, h('ol', { class: 'mg-steps' },
      STEP_NAMES.map((s) => h('li', { 'aria-current': s === current ? 'step' : null }, s))));
  }
  const button = (text, cls, onclick) => h('button', { type: 'button', class: `btn ${cls}`, onclick }, text);
  const skipBtn = () => button('Skip the replay', 'btn--ghost btn--small mg-prove-skip', (e) => { skip = true; e.currentTarget.disabled = true; });

  function frame(label, canvas, museum) {
    return h('figure', { class: `mg-prove-frame${museum ? ' mg-prove-frame--museum' : ''}` },
      canvas, h('figcaption', { class: 'mg-prove-caption' }, label));
  }

  /* ---------- Stage 1: the proving grounds ---------- */
  function proving() {
    const canvas = h('canvas', { class: 'mg-arena', role: 'img', 'aria-label': `${a.name} on a proving ground` });
    const caption = h('span', {}, `Three new rooms like ${lower(site.name)}`);
    const runs = Array.from({ length: RUNS }, (_, i) => h('li', { class: 'mg-prove-run' },
      h('span', { class: 'mg-prove-run__name' }, `Room ${i + 1}`), h('span', { class: 'mg-prove-run__score' }, 'Not yet run'),
      h('p', { class: 'mg-prove-run__line' })));
    const results = h('div', { class: 'mg-prove-results', hidden: true });
    const go = button('Prove it', 'btn--wing', run);
    const actions = h('div', { class: 'btn-row' }, go, button('Hand it over now', 'btn--ghost', handover));
    const side = h('div', { class: 'mg-panel mg-prove-side', 'aria-live': 'polite' },
      h('h3', { class: 'mg-prove-h3' }, 'The proving grounds'), h('ol', { class: 'mg-prove-runs' }, runs), results, actions);
    const grounds = (a.grounds || []).map((g) => lower(groundOf(g)?.name || 'its grounds'));
    el.replaceChildren(trailOf('Prove'),
      h('header', { class: 'mg-prove-head' },
        h('h2', { class: 'mg-h2', tabindex: '-1' }, 'Test it somewhere it has never been'),
        h('p', { class: 'mg-lede' }, `${a.name} grew up in ${grounds.join(' and ') || 'its grounds'}. Now it tries three fresh rooms like the client's, `
          + 'built new, never seen in training. How it does here is the honest guess of how it will do on the job.')),
      h('div', { class: 'mg-prove-stage' }, frame(caption, canvas), side));
    resize.disconnect(); resize.observe(canvas);
    // A still of the first room before anything runs
    const still = createWorld(site, req, hashSeed(req.seed, 'prove', 0)), stillAgent = createAgent(a.body, brain, still), g = canvas.getContext('2d');
    redraw = () => { const v = fit(canvas, still); drawWorld(g, still, v, {}); drawCreature(g, stillAgent, v, {}); };
    redraw();

    async function run() {
      skip = false;
      const skipper = skipBtn();
      actions.replaceChildren(skipper);
      const tallies = [];
      let total = 0;
      for (let i = 0; i < RUNS; i++) {
        runs.forEach((li, k) => li.classList.toggle('is-current', k === i));
        runs[i].querySelector('.mg-prove-run__score').textContent = 'Running';
        caption.textContent = `Room ${i + 1} of ${RUNS}: ${site.name}`;
        // the same seeds the trainer's prove() uses: never a training seed
        const r = await episode(canvas, hashSeed(req.seed, 'prove', i));
        if (dead) return;
        tallies.push(r.tally); total += r.score;
        runs[i].querySelector('.mg-prove-run__score').textContent = pct(r.score);
        runs[i].querySelector('.mg-prove-run__line').textContent = report(req, r.tally);
        runs[i].classList.add(r.score >= req.target ? 'is-pass' : 'is-fail');
        if (i < RUNS - 1) await wait(PAUSE);
        if (dead) return;
      }
      runs.forEach((li) => li.classList.remove('is-current'));
      const test = total / RUNS, train = a.train || 0;
      store.update((s) => { if (s.active) s.active.test = test; });
      a.test = test;
      showResults(train, test, tallies);
    }

    function showResults(train, test, tallies) {
      const meter = (label, v, cls) => h('div', { class: `mg-meter mg-prove-meter ${cls}` },
        h('div', { class: 'mg-meter__label' }, h('span', {}, label), h('strong', {}, pct(v))),
        h('div', { class: 'mg-prove-track', style: `--target: ${req.target * 100}%` },
          h('div', { class: 'mg-meter__bar' }, h('div', { class: `mg-meter__fill${cls === 'is-test' ? ' mg-meter__fill--wing' : ''}`, style: { width: '0%' } })),
          h('span', { class: 'mg-prove-target', 'aria-hidden': 'true' })));
      const gap = train - test;
      const verdict = gap >= 0.2 ? 'It shines at home and stumbles somewhere new. That gap is the warning sign.'
        : test >= req.target ? 'It holds up somewhere new and clears the client\'s bar.'
          : `Somewhere new it falls short of the ${pct(req.target)} the client needs. It may well be sent back.`;
      results.replaceChildren(
        h('div', { class: 'mg-prove-compare' }, meter('On its own grounds', train, 'is-train'), meter('Somewhere new', test, 'is-test')),
        h('p', { class: 'mg-prove-legend' }, h('span', { class: 'mg-prove-legend__tick', 'aria-hidden': 'true' }), `The client needs ${pct(req.target)}.`),
        h('p', { class: 'mg-prove-verdict' }, verdict));
      results.hidden = false;
      requestAnimationFrame(() => results.querySelectorAll('.mg-meter__fill').forEach((f, i) => { f.style.width = pct([train, test][i]); }));
      actions.replaceChildren(button('Hand it over', 'btn--wing', handover),
        button('Raise it more', 'btn--ghost', () => ctx.go('raise')), button('Open its brain', 'btn--ghost', () => ctx.go('bench')));
      if (gap >= 0.2) ctx.note('overfit');
      else if (test >= train - 0.08 && test >= req.target) ctx.note('generalize');
      if (biased(req, a.grounds || [], tallies)) ctx.note('bias');
    }
  }

  /* ---------- Stage 2: the hand-over at the client's ---------- */
  async function handover() {
    skip = false;
    cancelAnimationFrame(raf); clearTimeout(timer);
    const canvas = h('canvas', { class: 'mg-arena', role: 'img', 'aria-label': `${a.name} at work in ${lower(site.name)}` });
    const num = h('span', { class: 'mg-prove-plaque__num' }, '0%');
    const plaque = h('section', { class: 'mg-prove-plaque', hidden: true, 'aria-labelledby': 'mg-prove-plaque-h' },
      h('p', { class: 'mg-prove-plaque__kicker', id: 'mg-prove-plaque-h' }, 'Job score'), num,
      h('p', { class: 'mg-prove-plaque__need' }, `The client needs ${pct(req.target)}`));
    const after = h('div', { class: 'mg-prove-after' });
    const status = h('p', { class: 'mg-prove-status' }, `${a.name} is at work.`);
    const side = h('div', { class: 'mg-panel mg-prove-side', 'aria-live': 'polite' }, status, plaque, after);
    const heading = h('h2', { class: 'mg-h2', tabindex: '-1' }, `At the client's: ${site.name}`);
    el.replaceChildren(trailOf('Hand over'),
      h('header', { class: 'mg-prove-head' }, heading,
        h('p', { class: 'mg-lede' }, `${req.client.name}, who ${lower(req.client.role)}, is waiting. One more room ${a.name} has never seen, and this time it counts.`)),
      h('div', { class: 'mg-prove-stage' },
        frame(h('span', {}, `${site.name}, for ${lower(req.client.name)}`), canvas, true), side));
    el.querySelector('.mg-prove-trail').scrollIntoView({ block: 'start', behavior: ctx.calm ? 'auto' : 'smooth' });
    heading.focus({ preventScroll: true });
    resize.disconnect(); resize.observe(canvas);
    const skipper = skipBtn();
    after.append(skipper);
    const r = await episode(canvas, hashSeed(req.seed, 'handover', a.returned || 0));
    if (dead) return;
    const pass = r.score >= req.target, line = report(req, r.tally), energy = energyCost(a.body);
    status.textContent = pass ? `${req.client.name} is pleased.` : `${req.client.name} sent it back.`;
    plaque.hidden = false;
    plaque.classList.add(pass ? 'is-pass' : 'is-fail');
    countUp(num, Math.round(r.score * 100), { format: (n) => `${n}%` });
    const voice = h('blockquote', { class: 'mg-prove-voice' },
      h('p', {}, `${pass ? 'Thank you, it did the job.' : 'I am sending it back.'} ${line}`),
      h('footer', {}, req.client.name));
    if (pass) {
      const before = store.load().rep;
      let creature = null;
      const s = store.update((st) => { creature = store.retire(st, { score: r.score, energy }); });
      const fresh = unlocked(s.rep).filter((id) => !unlocked(before).includes(id));
      const par = req.par || {};
      gild(plaque);
      if (creature?.seal) {
        plaque.append(h('span', { class: 'mg-prove-seal', role: 'img', 'aria-label': 'Gold seal' }, 'Par'));
        dust(plaque, plaque.getBoundingClientRect().right - 40, plaque.getBoundingClientRect().top + 40);
        ctx.note('seal');
      }
      after.replaceChildren(voice,
        h('p', { class: 'mg-prove-par' }, creature?.seal
          ? `Gold seal: ${a.body.neurons} neurons and ${energy} energy a second, at or under par.`
          : `No seal this time. Par is ${par.neurons} neurons and ${par.energy} energy a second; it used ${a.body.neurons} and ${energy}.`),
        h('p', { class: 'mg-prove-rep' }, `+${s.rep - before} reputation`),
        fresh.length ? h('p', { class: 'mg-prove-unlock' }, `New part${fresh.length > 1 ? 's' : ''} for the next creature: ${fresh.map((id) => PARTS[id].name).join(', ')}.`) : '',
        h('p', { class: 'mg-prove-case' }, `${a.name} goes into a glass case in the hall.`),
        h('div', { class: 'btn-row' }, button('Back to the hall', 'btn--wing', () => ctx.go('hall'))));
      window.dispatchEvent(new CustomEvent('glassbox:menagerie', { detail: { type: 'handover', success: true, seal: !!creature?.seal, rep: s.rep } }));
    } else {
      store.update((st) => { if (st.active) st.active.returned = (st.active.returned || 0) + 1; });
      a.returned = (a.returned || 0) + 1;
      crack(plaque);
      after.replaceChildren(voice,
        h('p', { class: 'mg-prove-par' }, 'Find out what it got wrong, then fix the brain, the grounds or the body.'),
        h('div', { class: 'btn-row' },
          button('Open its brain', 'btn--wing', () => ctx.go('bench')),
          button('Raise it more', 'btn--ghost', () => ctx.go('raise')),
          button('Change the body', 'btn--ghost', () => ctx.go('design'))));
      ctx.note('returned');
      window.dispatchEvent(new CustomEvent('glassbox:menagerie', { detail: { type: 'handover', success: false } }));
    }
  }

  proving();
  return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(timer); resize.disconnect(); };
}
