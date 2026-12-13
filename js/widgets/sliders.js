// Sliders: move knobs and watch a result change live.
// Models: softmax (next-word picker), neuron (weighted sum), sum (running totals), stages (one knob steps through stages).
import { h } from '../shell.js';

// How many decimals a step asks for, so a value shows the same precision as its knob.
const places = (step) => (String(step ?? 1).split('.')[1] || '').length;
const fmt = (n, step) => Number(n).toFixed(places(step));
// A probability as a short percentage. The ends say "<1%" or ">99%" rather than 0 or 100.
const pct = (p) => (p < 0.01 ? '<1%' : p > 0.99 ? '>99%' : `${Math.round(p * 100)}%`);
const withUnit = (k) => `${fmt(k.value, k.step)}${!k.unit ? '' : k.unit === '%' ? '%' : ` ${k.unit}`}`;
const big = (n) => (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n * 10) / 10));
// The four models, picked by config.model. A config without one uses sum.
const MODELS = { softmax, neuron, sum, stages };

export default function mount(el, config, ctx) {
  const knobs = (config.knobs || []).map((k) => ({ ...k, value: Number(k.value ?? k.min), moved: false }));
  const values = () => Object.fromEntries(knobs.map((k) => [k.id, k.value]));
  const goal = config.goal;
  let reached = false;

  const model = (MODELS[config.model] || sum)(config, { knobs, values, changed: () => check() });
  const status = h('div', { class: 'sliders-status', role: 'status' });
  const root = h('div', { class: `sliders sliders--${config.model || 'sum'}` },
    config.task ? h('p', { class: 'sliders-task' }, config.task) : null,
    model.lead || null,
    h('div', { class: 'sliders-knobs' }, knobs.map((k) => knobRow(k, () => { k.moved = true; model.update(values()); check(); }))),
    model.body,
    status);

  let doneBtn = null;
  if (!goal) {
    doneBtn = h('button', { class: 'btn btn--ghost', type: 'button', disabled: true }, "I'm done exploring");
    doneBtn.addEventListener('click', () => { finish(); doneBtn.disabled = true; });
    status.append(h('div', { class: 'sliders-done' }, doneBtn, h('p', { class: 'small sliders-done__hint' }, knobs.length > 1 ? 'Move every knob at least once first.' : 'Move the knob first.')));
  }

  function goalValue() {
    if (goal.knob in values()) return values()[goal.knob];
    return model.metric ? model.metric(goal.knob) : NaN;
  }

  // A goal is reached when its value is in range, any extra test passes, and something has been moved.
  function check() {
    if (!goal) {
      const ready = knobs.every((k) => k.moved);
      if (doneBtn && !reached) {
        doneBtn.disabled = !ready;
        status.querySelector('.sliders-done__hint').hidden = ready;
      }
      return;
    }
    if (reached) return;
    const v = goalValue();
    const inRange = (goal.min == null || v >= goal.min) && (goal.max == null || v <= goal.max);
    const fires = goal.fires == null || (model.fires && model.fires() === goal.fires);
    const tried = model.ready ? model.ready(goal) : knobs.some((k) => k.moved) || (model.touched && model.touched());
    if (inRange && fires && tried) finish();
  }

  // Complete once, whichever way the visit reaches the end.
  function finish() {
    if (reached) return;
    reached = true;
    const k = knobs.find((x) => x.id === goal?.knob);
    const at = k ? `${k.label} is at ${withUnit(k)}. ` : '';
    status.replaceChildren(h('div', { class: 'sliders-goal' },
      h('span', { class: 'sliders-goal__mark', 'aria-hidden': 'true' }, checkSvg()),
      h('div', {},
        h('p', { class: 'sliders-goal__title' }, goal ? 'Goal reached.' : 'Nice exploring.'),
        h('p', { class: 'sliders-goal__text' }, goal ? at + (config.goalText || 'Try both ends of the scale.') : 'Keep playing as long as you like.'))));
    root.dataset.reached = '';
    ctx.complete({ success: true });
  }

  model.update(values());
  check();
  el.replaceChildren(root);
  return () => model.destroy?.();
}

function checkSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M5 12.5l4.5 4.5L19 7.5');
  svg.append(p);
  return svg;
}

let uid = 0;
function knobRow(k, onInput) {
  const id = `sliders-knob-${++uid}`;
  const out = h('output', { class: 'sliders-knob__value', for: id });
  const input = h('input', { class: 'sliders-knob__range', type: 'range', id, min: k.min, max: k.max, step: k.step ?? 1, value: k.value });
  const paint = () => {
    out.textContent = withUnit(k);
    input.setAttribute('aria-valuetext', out.textContent);
    input.style.setProperty('--fill', `${((k.value - k.min) / (k.max - k.min)) * 100}%`);
  };
  input.addEventListener('input', () => { k.value = Number(input.value); paint(); onInput(); });
  paint();
  return h('div', { class: 'sliders-knob' },
    h('div', { class: 'sliders-knob__head' }, h('label', { class: 'sliders-knob__label', for: id }, k.label), out),
    input,
    h('div', { class: 'sliders-knob__ends', 'aria-hidden': 'true' },
      h('span', {}, k.minLabel || fmt(k.min, k.step)), h('span', {}, k.maxLabel || fmt(k.max, k.step))));
}

/* ---------- softmax: temperature and the next word ---------- */
function softmax(config, api) {
  const tokens = config.tokens || [];
  const tk = api.knobs.find((k) => k.id === 'temperature') || api.knobs[0];
  let probs = tokens.map(() => 1 / tokens.length);
  const picks = [];

  const word = h('span', { class: 'sliders-sentence__word' });
  const lead = h('div', { class: 'sliders-sentence' },
    h('p', { class: 'sliders-sentence__text', 'aria-live': 'polite' },
      `${config.context || ''} `, word, h('span', { class: 'sliders-sentence__slot', 'aria-hidden': 'true' })),
    h('p', { class: 'sliders-sentence__note small' }, 'The reply so far'));

  const rows = tokens.map((t) => {
    const fill = h('span', { class: 'sliders-bar__fill' });
    const val = h('span', { class: 'sliders-bar__pct' });
    const li = h('li', { class: 'sliders-bar' }, h('span', { class: 'sliders-bar__word' }, t.text), h('span', { class: 'sliders-bar__track' }, fill), val);
    return { li, fill, val };
  });
  const write = h('button', { class: 'btn btn--wing sliders-write', type: 'button' }, 'Write the next word');
  const clear = h('button', { class: 'btn btn--ghost btn--small', type: 'button', hidden: true }, 'Clear my picks');
  const pickList = h('ol', { class: 'sliders-picks__list', 'aria-label': 'Your last picks, newest first' });
  const summary = h('p', { class: 'sliders-picks__summary' });
  const pickBox = h('div', { class: 'sliders-picks', hidden: true },
    h('p', { class: 'sliders-picks__head' }, 'Your last picks'), pickList, summary);

  write.addEventListener('click', () => {
    let r = Math.random();
    let i = probs.findIndex((p) => (r -= p) < 0);
    if (i < 0) i = probs.length - 1;
    picks.unshift({ text: tokens[i].text, p: probs[i], t: tk.value });
    picks.length = Math.min(picks.length, 8);
    word.textContent = tokens[i].text;
    word.dataset.p = pct(probs[i]);
    word.classList.remove('is-new'); void word.offsetWidth; word.classList.add('is-new');
    rows.forEach((row, j) => row.li.toggleAttribute('data-picked', j === i));
    renderPicks();
    api.changed();
  });
  clear.addEventListener('click', () => {
    picks.length = 0; word.textContent = ''; delete word.dataset.p;
    rows.forEach((row) => row.li.removeAttribute('data-picked'));
    renderPicks(); write.focus();
  });

  function renderPicks() {
    pickBox.hidden = !picks.length; clear.hidden = !picks.length;
    pickList.replaceChildren(...picks.map((p, n) => h('li', { class: 'sliders-pick', 'data-latest': n === 0 || null },
      h('span', { class: 'sliders-pick__word' }, p.text),
      h('span', { class: 'sliders-pick__meta' }, `${pct(p.p)} at ${fmt(p.t, tk.step)}`))));
    summary.textContent = sayAbout(picks.slice(0, 6));
  }

  return {
    lead,
    body: h('div', { class: 'sliders-model' },
      h('p', { class: 'sliders-bars__head' }, 'Chance of each word coming next'),
      h('ol', { class: 'sliders-bars' }, rows.map((r) => r.li)),
      h('div', { class: 'btn-row sliders-actions' }, write, clear),
      pickBox),
    update(v) {
      const t = Math.max(0.01, v[tk.id]);
      const ex = tokens.map((x) => Math.exp(x.logit / t));
      const total = ex.reduce((a, b) => a + b, 0);
      probs = ex.map((e) => e / total);
      rows.forEach((row, j) => {
        row.fill.style.transform = `scaleX(${probs[j]})`;
        row.val.textContent = pct(probs[j]);
      });
    },
    ready: (g) => picks.length >= 3 && picks.slice(0, 3).every((p) => p.t >= g.min && p.t <= g.max),
  };
}

function sayAbout(last) {
  if (!last.length) return '';
  const rare = last.reduce((a, b) => (b.p < a.p ? b : a));
  if (rare.p < 0.1) return `"${rare.text}" had only a ${pct(rare.p)} chance, and it still got picked.`;
  if (last.length < 3) return 'Write a few more words to see a pattern.';
  const counts = {};
  last.forEach((p) => { counts[p.text] = (counts[p.text] || 0) + 1; });
  const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (n === last.length) return `Your last ${n} picks were all "${top}". The reply keeps saying the same thing.`;
  if (n >= last.length - 1) return `${n} of your last ${last.length} picks were "${top}". The reply is getting repetitive.`;
  return `${Object.keys(counts).length} different words in your last ${last.length} picks.`;
}

/* ---------- neuron: weights, inputs, bias, fire ---------- */
function neuron(config, api) {
  const inputs = (config.inputs || []).map((i) => ({ ...i, on: Number(i.value) !== 0, x: Number(i.value) || 1 }));
  const labels = config.labels || { on: 'Fires', off: "Doesn't fire" };
  const threshold = Number(config.threshold ?? 0);
  let total = 0;
  let touched = false;
  const lines = inputs.map(() => h('span', { class: 'sliders-eq__val' }));
  const toggles = inputs.map((inp) => {
    const b = h('button', { class: 'sliders-input', type: 'button', 'aria-pressed': String(inp.on) },
      h('span', { class: 'sliders-input__box', 'aria-hidden': 'true' }), h('span', {}, inp.label));
    b.addEventListener('click', () => { inp.on = !inp.on; touched = true; b.setAttribute('aria-pressed', String(inp.on)); update(); api.changed(); });
    return b;
  });
  const biasVal = h('span', { class: 'sliders-eq__val' });
  const sumVal = h('strong', { class: 'sliders-eq__sum' });
  const cell = h('div', { class: 'sliders-neuron__cell', 'aria-hidden': 'true' });
  const verdict = h('p', { class: 'sliders-neuron__verdict', role: 'status' });
  const body = h('div', { class: 'sliders-model sliders-neuron' },
    h('div', {},
      h('p', { class: 'sliders-bars__head' }, 'What the neuron sees (tap to switch)'),
      h('ul', { class: 'sliders-inputs' }, toggles.map((t) => h('li', {}, t)))),
    h('div', { class: 'sliders-neuron__out' },
      h('dl', { class: 'sliders-eq' },
        inputs.flatMap((inp, i) => [h('dt', {}, inp.label), h('dd', {}, lines[i])]),
        h('dt', {}, 'Bias'), h('dd', {}, biasVal),
        h('dt', { class: 'sliders-eq__total' }, 'Weighted sum'), h('dd', { class: 'sliders-eq__total' }, sumVal)),
      h('div', { class: 'sliders-neuron__result' }, cell, verdict)));
  let last = api.values();
  function update(v = last) {
    last = v;
    total = Number(v.bias || 0);
    inputs.forEach((inp, i) => {
      const w = Number(v[inp.id] ?? 0);
      const x = inp.on ? inp.x : 0;
      total += w * x;
      lines[i].textContent = `${x} × ${fmt(w, 0.1)} = ${fmt(w * x, 0.1)}`;
    });
    biasVal.textContent = fmt(Number(v.bias || 0), 0.1);
    sumVal.textContent = fmt(total, 0.1);
    const fires = total > threshold;
    body.toggleAttribute('data-fires', fires);
    verdict.replaceChildren(h('strong', {}, fires ? labels.on : labels.off),
      h('span', { class: 'small' }, `${fmt(total, 0.1)} is ${fires ? 'above' : 'not above'} the threshold of ${fmt(threshold, 0.1)}, so the neuron ${fires ? 'fires' : 'stays quiet'}.`));
  }
  return { body, update: update, metric: (id) => (id === 'sum' ? total : NaN), fires: () => total > threshold, touched: () => touched };
}

/* ---------- sum: outputs that add up knob × times ---------- */
function sum(config, api) {
  const outs = (config.outputs || []).map((o) => {
    const num = h('span', { class: 'sliders-total__num' });
    const cmp = h('ul', { class: 'sliders-total__compare' });
    const el = h('div', { class: 'sliders-total' },
      h('p', { class: 'sliders-total__label' }, o.label),
      h('p', { class: 'sliders-total__value', 'aria-live': 'polite' }, num, o.unit ? h('span', { class: 'sliders-total__unit' }, ` ${o.unit}`) : null),
      cmp);
    return { o, el, num, cmp, value: 0 };
  });
  return {
    body: h('div', { class: 'sliders-model sliders-totals' }, outs.map((x) => x.el)),
    update(v) {
      outs.forEach((x) => {
        x.value = (x.o.terms || []).reduce((a, t) => a + Number(v[t.knob] ?? 0) * Number(t.times ?? 1), 0);
        x.num.textContent = big(x.value);
        x.cmp.replaceChildren(...(x.o.compare || []).map((c) => h('li', {}, `About ${big(x.value / c.per)} ${c.label}`)));
      });
    },
    metric: (id) => { const x = outs.find((o) => o.o.id === id || o.o.label === id); return x ? x.value : NaN; },
  };
}

/* ---------- stages: one knob steps through a sequence ---------- */
function stages(config, api) {
  const list = [...(config.stages || [])].sort((a, b) => a.at - b.at);
  const k = api.knobs[0];
  const pips = list.map((s) => h('li', { class: 'sliders-stages__pip', title: s.title }, h('span', { class: 'visually-hidden' }, s.title)));
  const frame = h('div', { class: 'sliders-stage', 'aria-live': 'polite' });
  let current = -1;
  return {
    body: h('div', { class: 'sliders-model sliders-stages' }, h('ol', { class: 'sliders-stages__pips', 'aria-hidden': 'true' }, pips), frame),
    update(v) {
      const val = v[k?.id];
      let idx = 0;
      list.forEach((s, i) => { if (s.at <= val) idx = i; });
      if (idx === current) return;
      current = idx;
      pips.forEach((p, i) => { p.toggleAttribute('data-on', i <= idx); p.toggleAttribute('data-current', i === idx); });
      const s = list[idx] || {};
      frame.replaceChildren(...[
        s.image ? h('img', { class: 'sliders-stage__img', src: s.image, alt: s.alt || '', onerror: (e) => e.target.remove() }) : null,
        h('div', { class: 'sliders-stage__text' },
          h('p', { class: 'sliders-stage__step small' }, `Stage ${idx + 1} of ${list.length}`),
          h('p', { class: 'sliders-stage__title' }, s.title || ''),
          h('p', { class: 'sliders-stage__body' }, s.text || ''))].filter(Boolean));
    },
  };
}
