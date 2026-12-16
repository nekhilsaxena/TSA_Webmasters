// Netlab (U.1 Train a network): a real multilayer perceptron trains on 2D points in the browser.
// The visitor picks the data, the learning rate, the layers, the neurons and the activation, and watches the field bend.
import { h } from '../shell.js';
import { createNet, forward, backward, step, epoch, lossOf, accuracyOf, dataset, split, rng } from './mlp.js';
import { tabs, code, challenges, fireTrain, tok, n2 } from './undercroft-kit.js';

const RATES = [0.03, 0.1, 0.3, 1, 3];
const SETS = { two: 'Two groups', circle: 'Circle', xor: 'XOR', spiral: 'Spiral', own: 'Draw your own' };
const W = 400; const CELLS = 40;
const toPx = (v) => ((v + 1) / 2) * W;
const fromPx = (p) => (p / W) * 2 - 1;

export default function mount(el, config, ctx) {
  const s = { set: config.dataset || 'two', rate: 2, layers: 1, neurons: 4, act: 'tanh', color: 1, epochs: 0, seed: 1, hist: [], announced: false, cursor: null, flat: 0 };
  let data = { train: [], test: [] }; let net; let raf = 0; let done = false;
  const r = rng(11);

  const status = h('p', { class: 'netlab-status', role: 'status' });
  const say = (t) => { status.textContent = t; };
  const tries = challenges([
    { id: 'xor', title: 'XOR with no hidden layer.', text: 'Set hidden layers to 0, pick XOR and train. Why does it stall?' },
    { id: 'rate', title: 'A learning rate of 3.', text: 'Train with the biggest steps and watch the loss line.' },
    { id: 'spiral', title: 'Solve the spiral.', text: 'Reach 90% on the spiral’s test points.' },
  ], (id, n) => { if (n >= 2 && !done) { done = true; ctx.complete({ success: true, score: n, total: 3 }); } });

  const board = h('canvas', { class: 'netlab-board', width: W, height: W, tabindex: '0', role: 'img', 'aria-label': 'Decision field' });
  const chart = h('canvas', { class: 'netlab-chart', width: 400, height: 100, 'aria-hidden': 'true' });
  const readout = h('dl', { class: 'netlab-readout' });
  const pass = h('div', { class: 'netlab-pass', 'aria-live': 'polite' }, h('p', { class: 'small' }, 'Point at the field to see the forward pass, with its real numbers.'));

  const chip = (label, pressed, onclick) => h('button', { class: 'netlab-chip', type: 'button', 'aria-pressed': String(pressed), onclick }, label);
  const setChips = Object.entries(SETS).map(([k, v]) => chip(v, k === s.set, () => { s.set = k; mark(setChips, k); loadData(); }));
  setChips.forEach((b, i) => { b.dataset.k = Object.keys(SETS)[i]; });
  const drawTools = h('div', { class: 'netlab-chips', role: 'group', 'aria-label': 'Color to add' },
    [1, 0].map((c) => { const b = chip(h('span', {}, h('span', { class: `netlab-dot netlab-dot--${c}`, 'aria-hidden': 'true' }), c ? 'Topaz dots' : 'Gold dots'), c === 1, () => { s.color = c; drawTools.querySelectorAll('[data-c]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }); b.dataset.c = c; return b; }),
    chip('Clear', false, () => { data = { train: [], test: [] }; newNet(); }));
  const actChips = ['tanh', 'relu'].map((a) => { const b = chip(a === 'tanh' ? 'tanh' : 'ReLU', a === s.act, () => { s.act = a; mark(actChips, a); newNet(); }); b.dataset.k = a; return b; });
  function mark(list, k) { list.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))); }

  const knob = (label, min, max, value, show, set) => {
    const id = `netlab-${label.replace(/\W/g, '')}-${Math.random().toString(36).slice(2, 7)}`;
    const out = h('output', { class: 'netlab-val', for: id }, show(value));
    const input = h('input', { class: 'netlab-range', type: 'range', id, min, max, step: 1, value });
    input.addEventListener('input', () => { out.textContent = show(Number(input.value)); input.setAttribute('aria-valuetext', show(Number(input.value))); set(Number(input.value)); });
    return h('div', { class: 'netlab-knob' }, h('label', { for: id }, label), out, input);
  };

  const trainBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => (raf ? stop() : play()) }, 'Train');
  const lab = h('div', { class: 'netlab-lab' },
    h('div', { class: 'netlab-chips', role: 'group', 'aria-label': 'Dataset' }, setChips),
    drawTools,
    h('div', { class: 'netlab-grid' },
      h('figure', { class: 'netlab-fig' }, board,
        h('figcaption', { class: 'small' }, 'Filled dots train the network. Hollow rings are test points it never sees.', h('span', { class: 'visually-hidden' }, ' Arrow keys move a cross over the field; in Draw your own, Enter adds a point.'))),
      h('div', { class: 'netlab-side' },
        knob('Learning rate', 0, RATES.length - 1, s.rate, (v) => String(RATES[v]), (v) => { s.rate = v; }),
        knob('Hidden layers', 0, 3, s.layers, String, (v) => { s.layers = v; newNet(); }),
        knob('Neurons per layer', 1, 8, s.neurons, String, (v) => { s.neurons = v; newNet(); }),
        h('div', { class: 'netlab-chips', role: 'group', 'aria-label': 'Activation' }, actChips),
        h('div', { class: 'btn-row' }, trainBtn,
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { stop(); oneStep(); } }, 'One step'),
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { s.seed++; newNet(); } }, 'New network')),
        readout, h('p', { class: 'netlab-label' }, 'Loss: train (solid) and test (dashed)'), chart)),
    pass);

  el.replaceChildren(h('div', { class: 'netlab' },
    config.task ? h('p', { class: 'netlab-task' }, config.task) : null,
    tabs('netlab', [{ label: 'Lab', body: lab }, { label: 'Code', body: code([
      ['Each neuron', 'z = w · a + b, then a = tanh(z) or max(0, z)'],
      ['The output', 'p = 1 / (1 + e^−z), the chance of topaz'],
      ['The loss', 'L = −[y log p + (1 − y) log(1 − p)]'],
      ['The chain rule', 'δ = (Wᵀ δ_next) × act′(z), starting from p − y'],
      ['A gradient step', 'w ← w − η × ∂L/∂w'],
    ], [forward, backward, step]) }]),
    status, tries.el));

  /* ---------- Model ---------- */
  function loadData() {
    stop();
    drawTools.hidden = s.set !== 'own';
    data = s.set === 'own' ? { train: [], test: [] } : split(dataset(s.set));
    newNet();
    say(s.set === 'own' ? 'Click the field to add points, then press Train.' : `${SETS[s.set]}: ${data.train.length} training points, ${data.test.length} test points. Press Train.`);
  }
  function newNet() {
    stop();
    net = createNet([2, ...Array(s.layers).fill(s.neurons), 1], s.act, s.seed);
    s.epochs = 0; s.hist = []; s.announced = false; s.flat = 0;
    draw();
  }
  function ready() {
    if (data.train.some((p) => p.c) && data.train.some((p) => !p.c)) return true;
    say('Add at least one point of each color first.'); return false;
  }
  function announce() { if (!s.announced) { s.announced = true; fireTrain(config.station, data.train.length); } }
  function after() {
    s.hist.push([lossOf(net, data.train), lossOf(net, data.test)]);
    if (s.hist.length > 300) s.hist.shift();
    const test = accuracyOf(net, data.test);
    if (RATES[s.rate] === 3) s.flat++;
    if (s.set === 'xor' && s.layers === 0 && s.epochs >= 100) tries.done('xor');
    if (s.flat >= 30) tries.done('rate');
    if (s.set === 'spiral' && test >= 0.9) tries.done('spiral');
    draw();
  }
  function oneStep() {
    if (!ready()) return;
    announce();
    const batch = data.train.map((p) => [r(), p]).sort((a, b) => a[0] - b[0]).slice(0, 10).map((p) => p[1]);
    const L = step(net, batch, RATES[s.rate]);
    s.epochs += batch.length / data.train.length;
    after();
    say(`One gradient step on 10 points. Their loss before the step was ${L.toFixed(3)}.`);
  }
  function play() {
    if (!ready()) return;
    announce(); trainBtn.textContent = 'Pause';
    const tick = () => {
      epoch(net, data.train, RATES[s.rate], r); s.epochs = Math.floor(s.epochs) + 1; after();
      if (s.epochs >= 3000) { stop(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; trainBtn.textContent = 'Train';
    if (s.epochs) say(verdict());
  }
  function verdict() {
    const te = accuracyOf(net, data.test); const last = s.hist.at(-1)?.[0] ?? 0;
    let t = `Epoch ${Math.floor(s.epochs)}: ${Math.round(te * 100)}% right on test points.`;
    if (s.set === 'xor' && s.layers === 0) t += ' With no hidden layer the network can only draw one straight line, and no line splits XOR.';
    else if (RATES[s.rate] === 3 && s.hist.length > 5 && Math.max(...s.hist.slice(-6).map((x) => x[0])) > last * 1.3) t += ' The loss jumps around: each step is so big it overshoots.';
    return t;
  }

  /* ---------- Drawing ---------- */
  function draw() {
    const g = board.getContext('2d');
    const c1 = tok(el, '--wing', 'teal'); const c0 = tok(el, '--gold', 'goldenrod'); const ink = tok(el, '--ink', 'white');
    g.fillStyle = tok(el, '--paper-lift', 'black'); g.fillRect(0, 0, W, W);
    const cs = W / CELLS;
    for (let i = 0; i < CELLS; i++) for (let j = 0; j < CELLS; j++) {
      const p = forward(net, [fromPx((i + 0.5) * cs), -fromPx((j + 0.5) * cs)]).p;
      g.globalAlpha = Math.abs(p - 0.5) * 1.1; g.fillStyle = p > 0.5 ? c1 : c0; g.fillRect(i * cs, j * cs, cs + 0.5, cs + 0.5);
    }
    g.globalAlpha = 1;
    for (const [pts, hollow] of [[data.train, false], [data.test, true]]) for (const p of pts) {
      g.beginPath(); g.arc(toPx(p.x[0]), toPx(-p.x[1]), hollow ? 4.5 : 4, 0, Math.PI * 2);
      g.lineWidth = hollow ? 2.5 : 1.5;
      if (hollow) { g.strokeStyle = p.c ? c1 : c0; g.stroke(); } else { g.fillStyle = p.c ? c1 : c0; g.fill(); g.strokeStyle = ink; g.stroke(); }
    }
    if (s.cursor) {
      const [x, y] = [toPx(s.cursor[0]), toPx(-s.cursor[1])];
      g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + 10, y); g.moveTo(x, y - 10); g.lineTo(x, y + 10); g.stroke();
    }
    const tr = accuracyOf(net, data.train); const te = accuracyOf(net, data.test);
    board.setAttribute('aria-label', `Decision field. ${data.train.length} training points. ${s.epochs ? `${Math.round(te * 100)}% right on test points.` : 'Not trained yet.'}`);
    const last = s.hist.at(-1) || [lossOf(net, data.train), lossOf(net, data.test)];
    readout.replaceChildren(...[['Epoch', Math.floor(s.epochs)], ['Train loss', last[0].toFixed(3)], ['Test loss', last[1].toFixed(3)], ['Train right', `${Math.round(tr * 100)}%`], ['Test right', `${Math.round(te * 100)}%`], ['Weights', net.W.reduce((n, m) => n + m.length * (m[0].length + 1), 0)]]
      .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v)))));
    drawChart();
    if (s.cursor) showPass(s.cursor);
  }
  function drawChart() {
    const g = chart.getContext('2d'); g.clearRect(0, 0, 400, 100);
    if (s.hist.length < 2) return;
    const top = Math.max(0.05, ...s.hist.flat());
    [0, 1].forEach((k) => {
      g.strokeStyle = tok(el, k ? '--ink-soft' : '--gold-bright', 'gold'); g.lineWidth = 2; g.setLineDash(k ? [5, 4] : []);
      g.beginPath(); s.hist.forEach((v, i) => { const x = (i / (s.hist.length - 1)) * 396 + 2; const y = 96 - (v[k] / top) * 90; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
    });
    g.setLineDash([]);
  }
  function showPass(x) {
    const near = [...data.train, ...data.test].find((p) => Math.hypot(p.x[0] - x[0], p.x[1] - x[1]) < 0.06);
    const pt = near ? near.x : x;
    const f = forward(net, pt);
    const w = net.W[0][0]; const b0 = net.b[0][0];
    pass.replaceChildren(
      h('p', { class: 'netlab-label' }, `Forward pass at x = ${n2(pt[0])}, y = ${n2(pt[1])}${near ? (near.c ? ', a topaz point' : ', a gold point') : ''}`),
      h('p', { class: 'netlab-eq' }, `First neuron: z = ${n2(w[0])} × ${n2(pt[0])} + ${n2(w[1])} × ${n2(pt[1])} + ${n2(b0)} = ${n2(f.z[0][0])}`),
      h('ol', { class: 'netlab-layers' }, f.a.slice(1).map((a, l) => h('li', {},
        h('span', { class: 'netlab-lname' }, l === f.a.length - 2 ? 'Output' : `Hidden ${l + 1}`),
        a.map((v) => h('span', { class: 'netlab-cell', 'data-sign': v >= 0 ? '+' : '-' }, n2(v)))))),
      h('p', { class: 'netlab-eq' }, `p = ${f.p.toFixed(3)}, so the network says ${f.p > 0.5 ? 'topaz' : 'gold'}.`));
  }

  /* ---------- Input ---------- */
  const at = (e) => { const b = board.getBoundingClientRect(); return [fromPx(((e.clientX - b.left) / b.width) * W), -fromPx(((e.clientY - b.top) / b.height) * W)]; };
  function addPoint(x) {
    if (s.set !== 'own') return;
    const n = data.train.length + data.test.length;
    (n % 4 === 3 ? data.test : data.train).push({ x: x.map((v) => Math.max(-1, Math.min(1, v))), c: s.color });
    s.announced = false; draw();
  }
  board.addEventListener('pointermove', (e) => { s.cursor = at(e); draw(); });
  board.addEventListener('pointerleave', () => { if (document.activeElement !== board) { s.cursor = null; draw(); } });
  board.addEventListener('click', (e) => addPoint(at(e)));
  board.addEventListener('focus', () => { s.cursor ||= [0, 0]; draw(); });
  board.addEventListener('blur', () => { s.cursor = null; draw(); });
  board.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (d) { e.preventDefault(); s.cursor = [0, 1].map((k) => Math.max(-1, Math.min(1, (s.cursor?.[k] || 0) + d[k]))); draw(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addPoint(s.cursor || [0, 0]); }
  });

  loadData();
  return () => { if (raf) cancelAnimationFrame(raf); };
}
