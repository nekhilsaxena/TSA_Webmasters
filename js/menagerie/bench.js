// Screen: the brain bench. The visitor heals a creature by looking inside it: every connection is a real weight,
// every bead a real neuron lit by what it computes right now. Cut, flip, strengthen, silence, and watch the
// creature change at once in the arena beside it. On the 3D stage the network hangs big in a glass case above the
// creature on its plinth (bench-3d.js) and the HUD holds the inspector, the lists that reach every part by
// keyboard, the arena and the quick test; without WebGL it is the flat SVG case (bench-net.js). Edits the active creature's brain (store active.brain);
// with ctx.params.case it opens a cased creature's brain instead, for looking only (nothing is saved).
import { h } from '../shell.js';
import { countUp } from '../motion.js';
import { fromJSON, toJSON, clone, brainFor, resize } from './brain.js';
import { inputCount, memoryCells } from './parts.js';
import { report, points, needOf, isPass, pointsText } from './points.js';
import { evaluate } from './evolve.js';
import { rng, hashSeed } from './rng.js';
import { requestOf } from './gallery-sim.js';
import { createNet, names } from './bench-net.js';
import { createNet3D } from './bench-3d.js';
import { reader, inspector, picker } from './bench-inspect.js';
import { preview } from './bench-preview.js';

const snap = (b) => ({ w1: b.w1.slice(), w2: b.w2.slice(), cut1: b.cut1.slice(), cut2: b.cut2.slice(), off: b.off.slice() });
// Write a snapshot back into the same arrays, so the running creature (which holds this brain) feels it at once
const restore = (b, s) => { b.w1.set(s.w1); b.w2.set(s.w2); b.cut1.set(s.cut1); b.cut2.set(s.cut2); b.off.set(s.off); };

export default function mount(el, ctx) {
  const st = ctx.store.load(), caseId = ctx.params.case;
  const c = caseId ? st.cases.find((x) => x.id === caseId) : null;
  const who = c || st.active;
  if (!who) { el.append(h('p', { class: 'small' }, 'There is no creature on the bench.')); return () => {}; }
  const body = who.body, request = c ? requestOf(c) : who.request, seed = hashSeed(request.seed ?? request.id, 'bench-brain');
  let brain = who.brain ? fromJSON(who.brain) : brainFor(body, seed);
  if (brain.nIn !== inputCount(body) || brain.nMem !== memoryCells(body) || brain.nHid !== body.neurons) brain = resize(brain, body, rng(seed));
  const original = clone(brain), undo = [], n = names(brain, body), r = reader(brain, n);
  let sel = null, base = clone(brain);   // base: the brain as last saved, to tell a real change from an undone one
  const need = needOf(request), full = Math.max(need * 1.5, need + 2), at = (p) => `${Math.min(100, Math.max(0, (100 * p) / full))}%`;
  ctx.note('bench');

  /* ---------- Layout ---------- */
  const button = (text, cls, onclick, extra = {}) => h('button', { class: `btn ${cls}`, type: 'button', onclick, ...extra }, text);
  const undoBtn = button('Undo', 'btn--ghost btn--small', () => { if (undo.length) { restore(brain, undo.pop()); changed(); } }, { disabled: true });
  const resetBtn = button('Put it back as it was', 'btn--ghost btn--small', () => { undo.push(snap(brain)); restore(brain, snap(original)); changed(); }, { disabled: true });
  const canvas = h('canvas', { class: 'mg-arena mg-bench-arena', role: 'img', 'aria-label': `${who.name} at work in ${request.site.name.toLowerCase()}` });
  const dayFill = h('div', { class: 'mg-meter__fill' }), dayText = h('span', {}, pointsText(0));
  const caseBox = h('div', { class: 'mg-bench-scroll' });
  const inspectEl = h('div', { class: 'mg-bench-inspect', 'aria-live': 'polite' });
  const quickOut = h('div', { class: 'mg-bench-quick-out', 'aria-live': 'polite' });

  const fig = h('figure', { class: 'mg-bench-fig' }, canvas,
    h('figcaption', { class: 'mg-meter' },
      h('span', { class: 'mg-meter__label' }, h('span', {}, ctx.calm ? 'Points that day' : 'Points this day'), dayText),
      h('span', { class: 'mg-meter__bar mg-bench-bar-meter', style: `--target: ${at(need)}` }, dayFill),
      h('span', { class: 'mg-bench-target small' }, `The job needs ${pointsText(need)}.`),
      ctx.calm ? button('Run once', 'btn--ghost btn--small', () => sim.next()) : null));
  const quickEl = [h('p', { class: 'mg-bench-k' }, 'Quick test'),
    h('p', { class: 'mg-bench-say' }, 'Three fixed days at the job site, before your changes and now, as averages.'),
    button('Run the quick test', 'btn--wing btn--small', quick), quickOut];
  const caseNote = c ? h('p', { class: 'mg-bench-note' }, 'Changes here are only a test. Its case keeps it as it was.') : null;
  // After a fail it can be proved again only once it was taught: here, by a real change to its brain
  const proveBtn = button('Save and prove it', 'btn--ghost', () => leave('prove'), { 'aria-describedby': 'mg-bench-why' });
  const why = h('p', { class: 'small', id: 'mg-bench-why', hidden: true }, 'It was sent back: change something in its brain first, or teach it more.');
  const leaveEl = h('div', { class: 'mg-bench-leave' }, c
    ? h('div', { class: 'btn-row' }, button('Back to its case', 'btn--wing', () => ctx.go('case', { case: c.id })))
    : [h('div', { class: 'btn-row' },
        button('Save and teach it more', 'btn--wing', () => leave('raise')),
        proveBtn,
        button('Change the body', 'btn--ghost', () => leave('design'))),
      why,
      h('p', { class: 'small' }, 'Teaching it more starts from this brain, so your fixes stay and your picks still count.')]);
  const legend = h('ul', { class: 'mg-bench-legend', 'aria-label': 'Key' },
    h('li', {}, h('i', { class: 'is-pos' }), 'Pushes up'), h('li', {}, h('i', { class: 'is-neg' }), 'Holds back'),
    h('li', {}, h('i', { class: 'is-cut' }), 'Cut'), h('li', {}, h('i', { class: 'is-lit' }), 'Lit while it works'));
  const tools = h('div', { class: 'mg-bench-tools mg-bench-bar', role: 'group', 'aria-label': 'Bench tools' }, undoBtn, resetBtn);
  const pickEl = h('div');

  if (ctx.stage) {
    el.append(
      h('section', { class: 'mg-hud mg-hud--tl mg-bench-hud mg-bench-hud--head', 'aria-labelledby': 'mg-bench-h' },
        h('p', { class: 'mg-hud__kicker' }, 'The brain bench'),
        h('h2', { class: 'mg-hud__title', id: 'mg-bench-h' }, who.name),
        h('p', { class: 'mg-hud__text' }, 'Every thread is a real weight, every bead a real neuron. Click one to look at it, then cut, flip or silence it.'),
        legend, caseNote),
      h('section', { class: 'mg-hud mg-hud--bl mg-bench-hud mg-bench-hud--run', 'aria-label': 'At work' }, fig),
      h('section', { class: 'mg-hud mg-hud--tr mg-bench-hud mg-bench-hud--side', 'aria-label': 'Inspector' },
        pickEl, inspectEl, tools, h('div', { class: 'mg-bench-quick' }, quickEl), leaveEl));
  } else {
    el.append(h('div', { class: 'mg-bench' },
      h('header', { class: 'mg-bench-head' },
        h('h2', { class: 'mg-h2' }, `The brain bench: ${who.name}`),
        h('p', { class: 'mg-lede' }, 'This is its whole brain, and every line is a real number. Pick a line or a bead to see what it does, then cut it, flip it or silence a neuron and watch the creature change.'),
        caseNote),
      tools,
      h('div', { class: 'mg-bench-grid' },
        h('section', { class: 'mg-bench-case', 'aria-label': 'Its brain' }, legend, caseBox,
          h('p', { class: 'mg-bench-slide small' }, 'Slide the brain sideways to see its actions.')),
        h('div', { class: 'mg-bench-side' }, fig,
          h('section', { class: 'mg-panel mg-bench-panel', 'aria-label': 'Inspector' }, inspectEl),
          h('section', { class: 'mg-panel mg-bench-panel mg-bench-quick', 'aria-label': 'Quick test' }, quickEl))),
      leaveEl));
  }

  /* ---------- The network and the inspector ---------- */
  const hooks = { select(next) { pick(next); }, trace(o) { net.highlight(o == null ? r.focus(sel) : r.trace(o)); } };
  const net = ctx.stage ? createNet3D(ctx.stage, el, brain, body, hooks) : createNet(caseBox, brain, body, hooks);
  const pk = ctx.stage ? picker(pickEl, brain, n, r, (next) => pick(next)) : null;
  const insp = inspector(inspectEl, brain, n, r, {
    select: (next) => pick(next),
    edit(fn, noteId) { undo.push(snap(brain)); fn(brain); changed(); if (noteId === 'cut') net.snip?.(); if (noteId) ctx.note(noteId); },
  });
  function pick(next) {
    const same = next && sel && next.kind === sel.kind && next.i === sel.i && next.k === sel.k && next.layer === sel.layer;
    sel = same ? null : next;
    net.mark(sel); net.highlight(r.focus(sel)); insp.show(sel); pk?.show(sel);
  }
  function changed() {
    net.refresh(); net.highlight(r.focus(sel)); insp.show(sel); pk?.show(sel);
    undoBtn.disabled = !undo.length;
    resetBtn.disabled = false;
    if (quickOut.firstChild && !quickOut.querySelector('.mg-bench-stale')) quickOut.append(h('p', { class: 'mg-bench-stale small' }, 'Changed since this test.'));
    sim.replay();
    gate();
  }
  function gate() {
    if (c) return;
    const wait = !ctx.store.canProve(ctx.store.load().active) && same();
    proveBtn.disabled = wait; why.hidden = !wait;
  }
  insp.show(null); pk?.show(null);

  /* ---------- The live arena ---------- */
  let tick = 0;
  const sim = preview(canvas, {
    brain, body, request, calm: ctx.calm,
    onStep(agent, pts, done) {
      if (ctx.calm || done || tick++ % 2 === 0) net.light(agent.state.act, agent.state.mem, agent);
      dayFill.style.width = at(pts); dayText.textContent = pointsText(pts);
    },
  });

  /* ---------- Quick test: the same three days, before and now ---------- */
  const days = [0, 1, 2].map((i) => hashSeed(request.seed ?? request.id, 'quick', i));
  const testOf = (b) => days.map((d) => evaluate(b, body, request, request.site, d));
  const mean = (rs) => rs.reduce((a, x) => a + points(request, x.tally), 0) / rs.length;
  let before = null;
  function quick() {
    before ??= mean(testOf(original));
    const runs = testOf(brain), now = mean(runs), diff = Math.round((now - before) * 10) / 10;
    const nowEl = h('b', {}, pointsText(0));
    quickOut.replaceChildren(
      h('dl', { class: 'mg-bench-scores' },
        h('div', {}, h('dt', {}, 'Before your changes (average)'), h('dd', {}, pointsText(before))),
        h('div', { class: isPass(request, now) ? 'is-pass' : '' }, h('dt', {}, 'Now (average)'), h('dd', {}, nowEl))),
      h('p', { class: 'mg-bench-say' }, diff > 0 ? `Up ${pointsText(diff)}. ` : diff < 0 ? `Down ${pointsText(-diff)}. ` : 'No change. ', report(request, runs[0].tally)));
    countUp(nowEl, Math.round(now * 10), { from: Math.round(before * 10), format: (v) => pointsText(v / 10) });
  }

  // Save once if the brain really differs from the saved one; this creature must still be the active one.
  // A real change voids what the old brain earned, and the next generation then grows from this brain. It counts as teaching.
  const same = () => ['w1', 'w2', 'cut1', 'cut2', 'off'].every((k) => brain[k].every((v, i) => v === base[k][i]));
  gate();
  function commit() {
    if (c || same()) return;
    ctx.store.update((s) => { const a = s.active; if (a && a.request.id === request.id) { a.brain = toJSON(brain); a.elite = []; a.now = null; a.ready = false; a.taughtAt = a.returned || 0; } });
    base = clone(brain);
  }
  function leave(to) {
    commit();
    if (to === 'prove') ctx.store.update(ctx.store.markProve);
    ctx.go(to);
  }

  const onResize = () => sim.paint();
  addEventListener('resize', onResize);
  return () => { commit(); sim.stop(); removeEventListener('resize', onResize); net.dispose?.(); };
}
