// Confusion: move a threshold over scored test examples and watch the confusion matrix,
// accuracy, precision and recall change. The visitor finds a threshold that meets every goal.
// config: { task, knobLabel?, positive, negative, above, below, threshold: { value, min, max, step },
//           examples: [{ text, score 0..1, actual: true|false }],
//           goals: [{ metric: "tp|fp|fn|tn|accuracy|precision|recall", min?, max?, text }], goalText? }
// An example is flagged (sent "above") when its score is at or over the threshold.
import { h } from '../shell.js';
import { flip, rectOf, play } from '../motion.js';

const MARK_MET = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const MARK_NOT = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.6 2.2"/></svg>';

const places = (step) => (String(step ?? 1).split('.')[1] || '').length;
const pct = (x) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : 'none yet');
// Tiny float slack so a score of 0.65 counts as "at" a threshold of 0.65.
const EPS = 1e-9;

/** Count the four outcomes and the three rates for one threshold. */
export function score(examples, t) {
  const c = { tp: 0, fp: 0, fn: 0, tn: 0 };
  examples.forEach((x) => {
    const flagged = x.score >= t - EPS;
    c[flagged ? (x.actual ? 'tp' : 'fp') : (x.actual ? 'fn' : 'tn')] += 1;
  });
  const n = c.tp + c.fp + c.fn + c.tn;
  c.accuracy = n ? (c.tp + c.tn) / n : NaN;
  c.precision = c.tp + c.fp ? c.tp / (c.tp + c.fp) : NaN;
  c.recall = c.tp + c.fn ? c.tp / (c.tp + c.fn) : NaN;
  return c;
}

const meets = (g, m) => {
  const v = m[g.metric];
  if (!Number.isFinite(v)) return false;
  return (g.min == null || v >= g.min - EPS) && (g.max == null || v <= g.max + EPS);
};

let uid = 0;

export default function mount(el, config, ctx) {
  const pos = config.positive || 'Yes';
  const neg = config.negative || 'No';
  const above = config.above || `Flagged ${pos.toLowerCase()}`;
  const below = config.below || `Passed as ${neg.toLowerCase()}`;
  const th = { min: 0, max: 1, step: 0.05, value: 0.5, ...(config.threshold || {}) };
  const goals = config.goals || [];
  const examples = (config.examples || []).map((x) => ({ ...x, score: Number(x.score), actual: !!x.actual }))
    .sort((a, b) => b.score - a.score);
  let t = Number(th.value);
  let moved = false;
  let done = false;

  // The threshold knob
  const id = `confusion-knob-${++uid}`;
  const out = h('output', { class: 'confusion-knob__value', for: id });
  const range = h('input', { class: 'confusion-knob__range', type: 'range', id, min: th.min, max: th.max, step: th.step, value: t });
  const knob = h('div', { class: 'confusion-knob' },
    h('div', { class: 'confusion-knob__head' }, h('label', { class: 'confusion-knob__label', for: id }, config.knobLabel || 'Threshold'), out),
    range,
    h('div', { class: 'confusion-knob__ends', 'aria-hidden': 'true' },
      h('span', {}, `More ${below.toLowerCase()}`), h('span', {}, `More ${above.toLowerCase()}`)));

  // The test set, highest score first, with the threshold drawn as a line between rows
  const line = h('li', { class: 'confusion-line', 'aria-hidden': 'true' },
    h('span', { class: 'confusion-line__up' }, `Above: ${above}`),
    h('span', { class: 'confusion-line__down' }, `Below: ${below}`));
  const rows = examples.map((x) => {
    x.outcome = h('span', { class: 'confusion-row__outcome' });
    x.el = h('li', { class: 'confusion-row', 'data-actual': x.actual ? 'pos' : 'neg' },
      h('span', { class: 'confusion-row__score' }, x.score.toFixed(2)),
      h('span', { class: 'confusion-row__text' }, x.text),
      h('span', { class: 'confusion-row__truth' }, x.actual ? pos : neg),
      x.outcome);
    return x.el;
  });
  const list = h('ol', { class: 'confusion-list', 'aria-label': `Test examples, highest ${config.scoreLabel || 'score'} first` }, rows);

  // The confusion matrix: what really was, against where the model put it
  const cell = (k) => h('td', { class: `confusion-cell confusion-cell--${k}` }, h('span', { class: 'confusion-cell__num' }), h('span', { class: 'confusion-cell__name' }));
  const cells = { tp: cell('tp'), fn: cell('fn'), fp: cell('fp'), tn: cell('tn') };
  const names = { tp: 'Caught', fn: 'Missed', fp: 'False alarm', tn: 'Correctly passed' };
  const matrix = h('table', { class: 'confusion-matrix' },
    h('caption', { class: 'confusion-matrix__cap' }, 'Confusion matrix'),
    h('thead', {}, h('tr', {}, h('td', {}), h('th', { scope: 'col' }, above), h('th', { scope: 'col' }, below))),
    h('tbody', {},
      h('tr', {}, h('th', { scope: 'row' }, `Really ${pos.toLowerCase()}`), cells.tp, cells.fn),
      h('tr', {}, h('th', { scope: 'row' }, `Really ${neg.toLowerCase()}`), cells.fp, cells.tn)));

  // Three rates, each a bar with its plain meaning
  const RATES = [
    { id: 'accuracy', label: 'Accuracy', means: 'of all examples, how many it got right' },
    { id: 'precision', label: 'Precision', means: `of the ones it flagged, how many were really ${pos.toLowerCase()}` },
    { id: 'recall', label: 'Recall', means: `of all the ${pos.toLowerCase()}, how many it caught` },
  ];
  const meters = RATES.map((r) => {
    r.num = h('span', { class: 'confusion-rate__num' });
    r.fill = h('span', { class: 'confusion-rate__fill' });
    return h('div', { class: 'confusion-rate' },
      h('p', { class: 'confusion-rate__head' }, h('span', { class: 'confusion-rate__label' }, r.label), r.num),
      h('span', { class: 'confusion-rate__track', 'aria-hidden': 'true' }, r.fill),
      h('p', { class: 'confusion-rate__means' }, r.means));
  });

  const goalItems = goals.map((g) => {
    g.mark = h('span', { class: 'confusion-goal__mark' });
    g.el = h('li', { class: 'confusion-goal' }, g.mark, h('span', {}, g.text || `${g.metric} goal`));
    return g.el;
  });
  const goalList = goals.length ? h('ul', { class: 'confusion-goals', 'aria-label': 'Goals' }, goalItems) : null;
  const say = h('p', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });
  const status = h('div', { class: 'confusion-status' });

  const root = h('div', { class: 'confusion' },
    config.task ? h('p', { class: 'confusion-task', 'data-read': '' }, config.task) : null,
    goalList,
    knob,
    status,
    h('div', { class: 'confusion-board' },
      list,
      h('div', { class: 'confusion-side' }, matrix, h('div', { class: 'confusion-rates' }, meters))),
    say);
  el.replaceChildren(root);

  let sayTimer = 0;
  function render(animate) {
    const m = score(examples, t);
    out.textContent = t.toFixed(places(th.step));
    range.setAttribute('aria-valuetext', `${out.textContent}: ${m.tp + m.fp} ${above.toLowerCase()}, ${m.fn + m.tn} ${below.toLowerCase()}`);
    range.style.setProperty('--fill', `${((t - th.min) / (th.max - th.min)) * 100}%`);

    // Move the line to sit under the last flagged row; slide it from where it was
    const from = animate ? rectOf(line) : null;
    const split = examples.findIndex((x) => x.score < t - EPS);
    list.insertBefore(line, split < 0 ? null : examples[split].el);
    if (from) flip(line, from, { duration: 320 });

    examples.forEach((x) => {
      const flagged = x.score >= t - EPS;
      const k = flagged ? (x.actual ? 'tp' : 'fp') : (x.actual ? 'fn' : 'tn');
      if (x.el.dataset.outcome && x.el.dataset.outcome !== k && animate) {
        play(x.outcome, [{ opacity: 0, transform: 'translateY(-0.4em)' }, { opacity: 1, transform: 'none' }], { duration: 360 });
      }
      x.el.dataset.outcome = k;
      x.el.dataset.side = flagged ? 'above' : 'below';
      x.outcome.textContent = names[k];
    });
    Object.entries(cells).forEach(([k, td]) => {
      td.querySelector('.confusion-cell__num').textContent = m[k];
      td.querySelector('.confusion-cell__name').textContent = names[k];
    });
    RATES.forEach((r) => {
      r.num.textContent = pct(m[r.id]);
      r.fill.style.setProperty('--v', Number.isFinite(m[r.id]) ? m[r.id] : 0);
    });
    goals.forEach((g) => {
      const ok = meets(g, m);
      g.el.dataset.met = ok ? 'yes' : 'no';
      g.mark.innerHTML = ok ? MARK_MET : MARK_NOT;
    });

    // Tell a screen reader the totals once the visitor stops moving the knob
    clearTimeout(sayTimer);
    if (animate) sayTimer = setTimeout(() => {
      say.textContent = `${names.tp} ${m.tp}, ${names.fp.toLowerCase()} ${m.fp}, ${names.fn.toLowerCase()} ${m.fn}. Precision ${pct(m.precision)}, recall ${pct(m.recall)}.`;
    }, 500);

    if (!done && moved && goals.every((g) => meets(g, m))) finish();
  }

  function finish() {
    done = true;
    root.dataset.reached = '';
    status.replaceChildren(h('div', { class: 'confusion-reached' },
      h('span', { class: 'confusion-reached__mark', html: MARK_MET }),
      h('div', {},
        h('p', { class: 'confusion-reached__title' }, `Goal reached at ${out.textContent}.`),
        h('p', { class: 'confusion-reached__text' }, config.goalText || 'Every threshold trades one kind of mistake for another.'))));
    ctx.complete({ success: true, score: goals.length, total: goals.length });
  }

  range.addEventListener('input', () => { t = Number(range.value); moved = true; render(!ctx.calm); });
  render(false);
  return () => clearTimeout(sayTimer);
}
