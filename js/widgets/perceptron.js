// Perceptron (L.4 One neuron, learning): one logistic neuron trained with gradient descent on points the visitor places.
// The neuron says "purple" when w1·x + w2·y + b > 0. Each step nudges w1, w2 and b downhill on the loss.
import { h } from '../shell.js';

/* ---------- The math ---------- */
export const sigmoid = (z) => 1 / (1 + Math.exp(-z));
export const predict = (m, p) => sigmoid(m.w1 * p.x + m.w2 * p.y + m.b);

/** Average log loss: how surprised the neuron is by the true colors. 0 is perfect. */
export function loss(m, pts) {
  if (!pts.length) return 0;
  return pts.reduce((L, p) => {
    const q = Math.min(1 - 1e-9, Math.max(1e-9, predict(m, p)));
    return L - (p.c ? Math.log(q) : Math.log(1 - q));
  }, 0) / pts.length;
}

// The share of points that land on the right side of the line.
export const accuracy = (m, pts) => (pts.length ? pts.filter((p) => (predict(m, p) > 0.5 ? 1 : 0) === p.c).length / pts.length : 0);

/** One step of gradient descent over every point. Returns the gradient it used. */
export function step(m, pts, rate) {
  let g1 = 0; let g2 = 0; let gb = 0;
  for (const p of pts) {
    const err = predict(m, p) - p.c; // how wrong, and in which direction
    g1 += err * p.x; g2 += err * p.y; gb += err;
  }
  const n = pts.length || 1;
  m.w1 -= rate * g1 / n; m.w2 -= rate * g2 / n; m.b -= rate * gb / n;
  return { g1: g1 / n, g2: g2 / n, gb: gb / n };
}

export const PRESETS = {
  easy: [[-1.8, 1.5, 0], [-1.2, 2.1, 0], [-2.1, 0.6, 0], [-0.9, 1.05, 0], [-1.65, -0.3, 0], [-0.3, 1.8, 0], [1.5, -1.2, 1], [0.9, -1.8, 1], [2.1, -0.6, 1], [0.6, -0.75, 1], [1.8, 0.45, 1], [0.15, -2.1, 1]],
  messy: [[-1.8, 1.5, 0], [-1.2, 2.1, 0], [-2.1, 0.6, 0], [-0.9, 1.05, 0], [-1.65, -0.3, 0], [0.45, -0.15, 0], [-0.3, 1.8, 0], [1.5, -1.2, 1], [0.9, -1.8, 1], [2.1, -0.6, 1], [-0.6, 0.3, 1], [1.8, 0.45, 1], [0.15, -2.1, 1]],
  xor: [[-1.8, 1.8, 1], [-1.2, 1.2, 1], [-2.1, 1.2, 1], [1.8, -1.8, 1], [1.2, -1.2, 1], [2.1, -1.2, 1], [1.8, 1.8, 0], [1.2, 1.2, 0], [1.2, 2.1, 0], [-1.8, -1.8, 0], [-1.2, -1.2, 0], [-2.1, -1.2, 0]],
};
// The learning rates on the slider, from tiny steps to very large ones.
const RATES = [0.03, 0.1, 0.3, 1, 3, 10, 30, 100];
const SPAN = 3; // the board runs from -3 to 3 on both axes
// Where the weights begin: a line already tilted, so training has something to move.
const START = { w1: 0.2, w2: 0.6, b: -0.3 };

/* ---------- The widget ---------- */
function loadCss(name) {
  if (document.querySelector(`link[data-widget-css="${name}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: new URL(`../../css/widgets/${name}.css`, import.meta.url).href, 'data-widget-css': name }));
}
// Two decimals, except for large numbers, where those decimals are noise.
const f2 = (n) => (Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(2));
// One id per mounted widget, so its labels and inputs stay unique on the page.
let uid = 0;

export default function mount(el, config, ctx) {
  loadCss('perceptron');
  const id = `perceptron-${++uid}`;
  let pts = [];
  let m = { ...START };
  let history = [];
  let epochs = 0;
  let color = 1;
  let preset = config.preset || 'easy';
  let timer = null;
  let finished = false;
  let announced = -1; // glassbox:train fires once per new set of points, not on every step
  let cursor = { x: 0, y: 0, on: false };
  let rateIdx = Math.max(0, RATES.indexOf(config.rate ?? 1));

  const board = h('canvas', { class: 'perceptron-board', width: 480, height: 480, tabindex: '0', role: 'img', 'aria-describedby': `${id}-keys` });
  const chart = h('canvas', { class: 'perceptron-chart', width: 480, height: 120, 'aria-hidden': 'true' });
  const status = h('p', { class: 'perceptron-status', role: 'status' });
  const readout = h('dl', { class: 'perceptron-readout' });
  const rule = h('p', { class: 'perceptron-rule' });

  const colorBtns = [1, 0].map((c) => h('button', { class: 'perceptron-chip', type: 'button', 'aria-pressed': String(c === color), 'data-c': c },
    h('span', { class: `perceptron-swatch perceptron-swatch--${c}`, 'aria-hidden': 'true' }), c ? 'Add purple dots' : 'Add gold squares'));
  colorBtns.forEach((b) => b.addEventListener('click', () => { color = Number(b.dataset.c); colorBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
  const presetBtns = Object.keys(PRESETS).map((k) => h('button', { class: 'perceptron-chip', type: 'button', 'aria-pressed': 'false', 'data-k': k, onclick: () => load(k) },
    { easy: 'Easy', messy: 'Messy', xor: 'Opposite corners' }[k]));
  const clearBtn = h('button', { class: 'perceptron-chip', type: 'button', onclick: () => { stop(); pts = []; preset = null; markPreset(); resetModel(); draw(); say('Board cleared. Click to add points.'); } }, 'Clear');

  const rate = h('input', { class: 'perceptron-range', type: 'range', id: `${id}-rate`, min: 0, max: RATES.length - 1, step: 1, value: rateIdx });
  const rateOut = h('output', { class: 'perceptron-rate', for: rate.id });
  const paintRate = () => {
    rateOut.textContent = String(RATES[rateIdx]);
    rate.setAttribute('aria-valuetext', `${RATES[rateIdx]}${RATES[rateIdx] >= 30 ? ', very big steps' : RATES[rateIdx] <= 0.1 ? ', tiny steps' : ''}`);
    rate.style.setProperty('--fill', `${(rateIdx / (RATES.length - 1)) * 100}%`);
  };
  rate.addEventListener('input', () => { rateIdx = Number(rate.value); paintRate(); });
  paintRate();

  const stepBtn = h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { stop(); train(1); report(); } }, 'Take one step');
  const playBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => (timer ? (stop(), report(true)) : play()) }, 'Train');
  const resetBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { stop(); resetModel(); draw(); say('Weights reset.'); } }, 'Reset');
  const layers = h('div', { class: 'perceptron-layers', hidden: true }, h('h4', { class: 'perceptron-h' }, 'Why networks have layers'), (config.layersText || []).map((t) => h('p', {}, t)));

  const root = h('div', { class: 'perceptron' },
    config.task ? h('p', { class: 'perceptron-task' }, config.task) : null,
    h('div', { class: 'perceptron-tools' },
      h('div', { class: 'perceptron-chips', role: 'group', 'aria-label': 'Color to add' }, colorBtns),
      h('div', { class: 'perceptron-chips', role: 'group', 'aria-label': 'Load points' }, presetBtns, clearBtn)),
    h('div', { class: 'perceptron-lab' },
      h('figure', { class: 'perceptron-fig' }, board,
        h('figcaption', { class: 'small', id: `${id}-keys` }, 'Click to add a point.', h('span', { class: 'visually-hidden' }, ' With a keyboard, arrow keys move the cross, Enter adds a point and C switches color.'))),
      h('div', { class: 'perceptron-side' },
        h('div', { class: 'perceptron-knob' }, h('label', { class: 'perceptron-label', for: rate.id }, 'Step size'), rateOut),
        rate,
        h('div', { class: 'btn-row' }, playBtn, stepBtn, resetBtn),
        rule, readout,
        h('p', { class: 'perceptron-label' }, 'Loss over time (lower is better)'), chart)),
    status, layers);

  function say(t) { status.textContent = t; }
  function markPreset() { presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === preset))); }
  function resetModel() { m = { ...START }; history = []; epochs = 0; announced = -1; paintNumbers(); }
  function load(k) {
    stop(); preset = k; markPreset();
    pts = PRESETS[k].map(([x, y, c]) => ({ x, y, c }));
    resetModel(); draw();
    say(k === 'xor' ? 'Purple sits in two opposite corners, gold in the other two. Press Train and watch the line.' : 'Points loaded. Press Train, or take one step at a time.');
  }

  function train(n) {
    if (pts.length < 2 || !pts.some((p) => p.c) || !pts.some((p) => !p.c)) { say('Add at least one point of each color first.'); return false; }
    if (announced !== pts.length) {
      announced = pts.length;
      window.dispatchEvent(new CustomEvent('glassbox:train', { detail: { station: config.station, examples: pts.length } }));
    }
    for (let i = 0; i < n; i++) { step(m, pts, RATES[rateIdx]); epochs++; history.push(loss(m, pts)); }
    if (history.length > 400) history = history.slice(-400);
    draw(); paintNumbers();
    return true;
  }
  const RUN = 60; // one press of Train runs at most this many steps (about 4 seconds)
  function play() {
    if (ctx.calm) { if (train(RUN)) report(); return; } // calm mode: jump ahead, no animation
    const from = epochs;
    if (!train(1)) return;
    playBtn.textContent = 'Pause';
    // The room completes the moment every point lands on the right side; the run keeps going to 60 steps
    const tick = () => {
      if (epochs - from >= RUN) { stop(); report(); }
      else if (!finished && accuracy(m, pts) === 1) report();
    };
    tick();
    timer = setInterval(() => { train(1); tick(); }, 70);
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = 'Train'; }

  function report(paused = false) {
    if (!epochs) return;
    const acc = accuracy(m, pts);
    const n = history.length;
    const bouncing = n > 3 && history.slice(-4).some((v, i, a) => i && v > a[i - 1] + 1e-4);
    let msg = `Step ${epochs}: loss ${history[n - 1].toFixed(3)}, ${Math.round(acc * 100)}% of points on the right side.`;
    if (bouncing) msg += ' The loss went up. The steps are so big the neuron jumps past the best line. Try a smaller learning rate.';
    else if (acc === 1) msg += ' Every point is on the right side. The loss keeps creeping down as the neuron grows more sure.';
    const stuck = epochs >= RUN && acc < 0.85;
    if (stuck) msg += ' It is stuck. No single straight line can split these colors.';
    say(msg);
    layers.hidden = !stuck;
    // Done at 100%, after 60 steps, or when the student pauses a run
    if (!finished && (acc === 1 || epochs >= RUN || paused)) { finished = true; ctx.complete({ success: true }); }
  }

  function paintNumbers() {
    const term = (v, s) => `${v < 0 ? ' − ' : ' + '}${f2(Math.abs(v))}${s}`;
    rule.replaceChildren('The neuron says purple when ', h('strong', {}, `${f2(m.w1)} × x${term(m.w2, ' × y')}${term(m.b, '')}`), ' is above 0.');
    const L = history.length ? history[history.length - 1] : loss(m, pts);
    readout.replaceChildren(...[['Weight w1', f2(m.w1)], ['Weight w2', f2(m.w2)], ['Bias b', f2(m.b)], ['Steps', epochs], ['Loss', L.toFixed(3)], ['Right side', `${Math.round(accuracy(m, pts) * 100)}%`]]
      .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v)))));
    drawChart();
  }

  /* ---------- Drawing ---------- */
  // colors come from tokens.css; the board reads the page-level (marble) tokens, not the walnut panel's
  const css = (name, fb) => getComputedStyle(el).getPropertyValue(name).trim() || fb;
  const tok = (name, fb) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;
  const toPx = (v) => ((v + SPAN) / (2 * SPAN)) * 480;
  const toY = (v) => ((SPAN - v) / (2 * SPAN)) * 480;
  function draw() {
    const g = board.getContext('2d');
    const purple = css('--wing', 'purple'); const gold = css('--gold', 'goldenrod');
    const ink = tok('--ink', 'black'); const ivory = tok('--wing-ink', 'white'); const wrong = tok('--wrong', 'red');
    g.fillStyle = tok('--paper-lift', 'white'); g.fillRect(0, 0, 480, 480);
    const cells = 32; const s = 480 / cells;
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const p = predict(m, { x: -SPAN + (i + 0.5) * (2 * SPAN / cells), y: SPAN - (j + 0.5) * (2 * SPAN / cells) });
      g.globalAlpha = Math.abs(p - 0.5) * 0.7; g.fillStyle = p > 0.5 ? purple : gold; g.fillRect(i * s, j * s, s + 0.5, s + 0.5);
    }
    g.globalAlpha = 1;
    g.strokeStyle = tok('--rule', 'gray'); g.lineWidth = 1;
    g.beginPath(); g.moveTo(240, 0); g.lineTo(240, 480); g.moveTo(0, 240); g.lineTo(480, 240); g.stroke();
    // the decision line: w1·x + w2·y + b = 0
    const { w1, w2, b } = m;
    if (Math.abs(w1) + Math.abs(w2) > 1e-6) {
      let a; let c;
      if (Math.abs(w2) > Math.abs(w1)) { a = [-SPAN, -(w1 * -SPAN + b) / w2]; c = [SPAN, -(w1 * SPAN + b) / w2]; } else { a = [-(w2 * -SPAN + b) / w1, -SPAN]; c = [-(w2 * SPAN + b) / w1, SPAN]; }
      g.strokeStyle = ink; g.lineWidth = 3;
      g.beginPath(); g.moveTo(toPx(a[0]), toY(a[1])); g.lineTo(toPx(c[0]), toY(c[1])); g.stroke();
    }
    for (const p of pts) {
      const x = toPx(p.x); const y = toY(p.y);
      g.lineWidth = 2.5; g.strokeStyle = p.c ? ivory : ink; g.fillStyle = p.c ? purple : gold;
      g.beginPath();
      if (p.c) g.arc(x, y, 9, 0, Math.PI * 2); else g.rect(x - 8, y - 8, 16, 16);
      g.fill(); g.stroke();
      if ((predict(m, p) > 0.5 ? 1 : 0) !== p.c && epochs) { g.strokeStyle = wrong; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.stroke(); }
    }
    if (cursor.on) {
      const x = toPx(cursor.x); const y = toY(cursor.y);
      g.strokeStyle = ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y + 14); g.stroke();
    }
    board.setAttribute('aria-label', `Board with ${pts.filter((p) => p.c).length} purple dots and ${pts.filter((p) => !p.c).length} gold squares. ${epochs ? `The line gets ${Math.round(accuracy(m, pts) * 100)}% right.` : 'Not trained yet.'}${cursor.on ? ` Cross at ${cursor.x.toFixed(1)}, ${cursor.y.toFixed(1)}.` : ''}`);
  }
  function drawChart() {
    const g = chart.getContext('2d');
    g.clearRect(0, 0, 480, 120);
    g.strokeStyle = css('--rule-strong', 'rgba(195,160,80,.5)'); g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 119); g.lineTo(480, 119); g.stroke();
    if (history.length < 2) return;
    const top = Math.max(...history, 0.01);
    g.strokeStyle = css('--gold-bright', 'gold'); g.lineWidth = 2.5; g.beginPath();
    history.forEach((v, i) => { const x = (i / (history.length - 1)) * 476 + 2; const y = 116 - (v / top) * 108; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.stroke();
  }

  function addPoint(x, y) {
    pts.push({ x: Math.max(-SPAN, Math.min(SPAN, x)), y: Math.max(-SPAN, Math.min(SPAN, y)), c: color });
    preset = null; markPreset(); draw(); paintNumbers();
    say(`Added a ${color ? 'purple dot' : 'gold square'}. ${pts.length} points on the board.`);
  }
  board.addEventListener('click', (e) => {
    const r = board.getBoundingClientRect();
    addPoint(((e.clientX - r.left) / r.width) * 2 * SPAN - SPAN, SPAN - ((e.clientY - r.top) / r.height) * 2 * SPAN);
  });
  board.addEventListener('focus', () => { cursor.on = true; draw(); });
  board.addEventListener('blur', () => { cursor.on = false; draw(); });
  board.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.25], ArrowDown: [0, -0.25] }[e.key];
    if (d) { e.preventDefault(); cursor.x = Math.max(-SPAN, Math.min(SPAN, cursor.x + d[0])); cursor.y = Math.max(-SPAN, Math.min(SPAN, cursor.y + d[1])); draw(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addPoint(cursor.x, cursor.y); }
    else if (e.key === 'c' || e.key === 'C') { colorBtns[color ? 1 : 0].click(); say(`Now adding ${color ? 'purple dots' : 'gold squares'}.`); }
  });

  load(preset in PRESETS ? preset : 'easy');
  el.replaceChildren(root);
  draw(); paintNumbers();
  return () => stop();
}
