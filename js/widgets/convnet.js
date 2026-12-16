// Convnet (U.2 Inside a CNN): a tiny CNN trains live on generated shapes, then the visitor draws one
// and follows it through every layer. Clicking any square of a convolution map shows its 3 × 3 multiply-and-sum.
import { h } from '../shell.js';
import { SIZE, CONV, POOL, LABELS, createCNN, makeShapes, rasterize, shapeStrokes, forward, trainOne, convCell, accuracy } from './convnet-core.js';
import { rng } from './mlp.js';
import { tabs, code, challenges, fireTrain, tok, n2 } from './undercroft-kit.js';

const ROUNDS = 8; const CHUNK = 60; const PAD = 240;

export default function mount(el, config, ctx) {
  const net = createCNN(2);
  const train = makeShapes(config.examples || 1500, 5); const test = makeShapes(200, 99);
  const r = rng(31);
  let strokes = []; let pen = { x: PAD / 2, y: PAD / 2, down: false, on: false };
  let trained = false; let timer = 0; let meant = null; let last = null; let pick = { f: 0, x: 8, y: 8 }; let done = false;

  const status = h('p', { class: 'convnet-status', role: 'status' }, 'The network has not seen a single shape yet. Press Train.');
  const say = (t) => { status.textContent = t; };
  const tries = challenges([
    { id: 'right', title: 'Draw one it gets right.', text: 'Pick what you drew, then run it.' },
    { id: 'fool', title: 'Fool it.', text: 'Draw a shape it calls something else. A circle with a gap? A tilted square?' },
    { id: 'math', title: 'Open a square.', text: 'Click any square of a map to see the 3 × 3 multiply-and-sum.' },
  ], () => { if (!done && tries.has('right') && tries.has('fool')) { done = true; ctx.complete({ success: true }); } });

  const bar = h('span', { class: 'convnet-bar__fill' });
  const filters = h('div', { class: 'convnet-filters', 'aria-label': 'The 8 filters, 3 by 3 each' });
  const trainBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => (timer ? null : trainAll()) }, 'Train on 1,500 shapes');
  const trainer = h('div', { class: 'convnet-train' }, h('div', { class: 'btn-row' }, trainBtn),
    h('span', { class: 'convnet-bar', 'aria-hidden': 'true' }, bar), h('p', { class: 'convnet-label' }, 'Its 8 filters, learning'), filters);

  const pad = h('canvas', { class: 'convnet-pad', width: PAD, height: PAD, tabindex: '0', role: 'img', 'aria-label': 'Drawing pad' });
  const meantChips = LABELS.map((l) => h('button', { class: 'convnet-chip', type: 'button', 'aria-pressed': 'false', 'data-l': l, onclick: () => { meant = l; meantChips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === l))); judge(); } }, l[0].toUpperCase() + l.slice(1)));
  const layers = h('div', { class: 'convnet-layers' });
  const mathBox = h('div', { class: 'convnet-math', 'aria-live': 'polite' });
  const drawer = h('div', { class: 'convnet-draw' },
    h('div', { class: 'convnet-padwrap' }, pad,
      h('p', { class: 'small' }, 'Draw with a finger or the mouse.', h('span', { class: 'visually-hidden' }, ' With a keyboard: arrow keys move the pen, Space lifts or lowers it.')),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { strokes = []; last = null; paintPad(); layers.replaceChildren(); mathBox.replaceChildren(); } }, 'Clear'),
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: sample }, 'Draw a sample for me')),
      h('p', { class: 'convnet-label' }, 'I drew a'), h('div', { class: 'convnet-chips', role: 'group', 'aria-label': 'What I drew' }, meantChips)),
    h('div', { class: 'convnet-out' }, layers, mathBox));

  el.replaceChildren(h('div', { class: 'convnet' },
    config.task ? h('p', { class: 'convnet-task' }, config.task) : null,
    tabs('convnet', [{ label: 'Lab', body: h('div', {}, trainer, drawer) }, { label: 'Code', body: code([
      ['Convolution', 'z = Σ (3 × 3 patch × filter) + b, at every position'],
      ['ReLU', 'a = max(0, z): keep what the filter found, drop the rest'],
      ['Max pooling', 'keep the largest of each 2 × 2 block'],
      ['Softmax', 'p_i = e^(z_i) / Σ e^(z_j)'],
      ['Loss and step', 'L = −log p_true; every weight w ← w − η ∂L/∂w'],
    ], [convCell, forward, trainOne]) }]),
    status, tries.el));

  /* ---------- Training, in chunks so the page stays responsive ---------- */
  function trainAll() {
    fireTrain(config.station, train.length);
    trainBtn.disabled = true; let round = 0; let i = 0; let right = 0;
    const order = () => train.map((s) => [r(), s]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
    let deck = order();
    const chunk = () => {
      for (let k = 0; k < CHUNK && i < deck.length; k++, i++) {
        const s = deck[i]; const p = forward(net, s.img).probs;
        if (p.indexOf(Math.max(...p)) === s.y) right++;
        trainOne(net, s, config.rate || 0.01);
      }
      bar.style.transform = `scaleX(${(round + i / deck.length) / ROUNDS})`;
      say(`Round ${round + 1} of ${ROUNDS}, ${Math.round((right / i) * 100)}% right so far this round.`);
      paintFilters();
      if (i >= deck.length) { round++; i = 0; right = 0; deck = order(); }
      if (round < ROUNDS) { timer = setTimeout(chunk, 0); return; }
      timer = 0; trained = true; trainBtn.textContent = 'Trained';
      say(`Done: ${Math.round(accuracy(net, test) * 100)}% right on 200 shapes it never trained on. Now draw your own.`);
      if (strokes.length) run();
    };
    chunk();
  }

  /* ---------- Drawing ---------- */
  function paintPad() {
    const g = pad.getContext('2d');
    g.fillStyle = tok(el, '--paper-lift', 'black'); g.fillRect(0, 0, PAD, PAD);
    g.strokeStyle = tok(el, '--ink', 'white'); g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of strokes) { g.beginPath(); s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (s.length === 1) g.lineTo(s[0][0] + 0.1, s[0][1]); g.stroke(); }
    if (pen.on) { g.strokeStyle = tok(el, '--gold-bright', 'gold'); g.lineWidth = 2; g.beginPath(); g.arc(pen.x, pen.y, pen.down ? 7 : 11, 0, Math.PI * 2); g.stroke(); }
  }
  function sample() {
    const l = LABELS[Math.floor(r() * 5)];
    strokes = shapeStrokes(l, r).map((s) => s.map(([x, y]) => [PAD / 2 + x * 80, PAD / 2 + y * 80]));
    paintPad(); run();
  }
  const xy = (e) => { const b = pad.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * PAD, ((e.clientY - b.top) / b.height) * PAD]; };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); strokes.push([xy(e)]); paintPad(); });
  pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) { strokes.at(-1).push(xy(e)); paintPad(); } });
  pad.addEventListener('pointerup', () => run());
  pad.addEventListener('focus', () => { pen.on = true; paintPad(); });
  pad.addEventListener('blur', () => { pen.on = false; pen.down = false; paintPad(); });
  pad.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
    if (d) {
      e.preventDefault(); pen.x = Math.max(8, Math.min(PAD - 8, pen.x + d[0])); pen.y = Math.max(8, Math.min(PAD - 8, pen.y + d[1]));
      if (pen.down) strokes.at(-1).push([pen.x, pen.y]);
      paintPad();
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault(); pen.down = !pen.down;
      if (pen.down) strokes.push([[pen.x, pen.y]]); else run();
      paintPad(); say(pen.down ? 'Pen down. Arrow keys draw.' : 'Pen up.');
    }
  });

  /* ---------- Following the shape through the layers ---------- */
  function run() {
    if (!strokes.length) return;
    last = forward(net, rasterize(strokes));
    if (!trained) say('This is the untrained network, guessing. Press Train, then draw again.');
    paintLayers(); judge();
  }
  function judge() {
    if (!last) return;
    const p = last.probs; const top = p.indexOf(Math.max(...p));
    const guess = `It says ${LABELS[top]} (${Math.round(p[top] * 100)}%).`;
    if (!trained) return;
    if (!meant) { say(`${guess} Tell it what you drew.`); return; }
    const ok = LABELS[top] === meant;
    say(ok ? `${guess} Right: you drew a ${meant}.` : `${guess} Fooled: you drew a ${meant}.`);
    tries.done(ok ? 'right' : 'fool');
  }
  function grid(vals, n, signed, f) {
    const c = h('canvas', { class: 'convnet-map', width: n * 6, height: n * 6 });
    const g = c.getContext('2d'); const hi = Math.max(1e-6, ...vals.map(Math.abs));
    const pos = tok(el, '--gold-bright', 'gold'); const neg = tok(el, '--wing', 'teal');
    g.fillStyle = tok(el, '--paper-lift', 'black'); g.fillRect(0, 0, n * 6, n * 6);
    vals.forEach((v, i) => { g.globalAlpha = Math.min(1, Math.abs(v) / hi); g.fillStyle = signed && v < 0 ? neg : pos; g.fillRect((i % n) * 6, Math.floor(i / n) * 6, 6, 6); });
    g.globalAlpha = 1;
    if (f !== undefined && f === pick.f && n === CONV) { g.strokeStyle = tok(el, '--ink', 'white'); g.lineWidth = 1.5; g.strokeRect(pick.x * 6, pick.y * 6, 6, 6); }
    return c;
  }
  function paintLayers() {
    const f = last;
    const row = (title, maps) => h('div', { class: 'convnet-row' }, h('p', { class: 'convnet-label' }, title), h('div', { class: 'convnet-maps' }, maps));
    const convMaps = f.conv.map((m, k) => {
      const c = grid([...m], CONV, true, k);
      c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Filter ${k + 1} map. Click a square, or use arrow keys, to see its math.`);
      c.addEventListener('click', (e) => { const b = c.getBoundingClientRect(); pick = { f: k, x: Math.min(CONV - 1, Math.floor(((e.clientX - b.left) / b.width) * CONV)), y: Math.min(CONV - 1, Math.floor(((e.clientY - b.top) / b.height) * CONV)) }; paintLayers(); tries.done('math'); });
      c.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!d) return; e.preventDefault();
        pick = { f: k, x: Math.max(0, Math.min(CONV - 1, (pick.f === k ? pick.x : 8) + d[0])), y: Math.max(0, Math.min(CONV - 1, (pick.f === k ? pick.y : 8) + d[1])) };
        paintLayers(); tries.done('math'); layers.querySelectorAll('.convnet-map')[1 + k]?.focus(); // the maps were redrawn; keep focus on this one
      });
      return c;
    });
    const bars = h('ol', { class: 'convnet-probs' }, LABELS.map((l, i) => h('li', {},
      h('span', {}, l), h('span', { class: 'convnet-pbar' }, h('span', { style: { transform: `scaleX(${f.probs[i]})` } })), h('span', {}, `${Math.round(f.probs[i] * 100)}%`))));
    layers.replaceChildren(
      row('Your drawing, 20 × 20', [grid([...f.img], SIZE, false)]),
      row('Convolution: 8 filters slide over it (gold adds, topaz subtracts)', convMaps),
      row('ReLU: negatives become 0', f.relu.map((m) => grid([...m], CONV, false))),
      row('Max pooling: 9 × 9', f.pool.map((m) => grid([...m], POOL, false))),
      row('Softmax: the chance of each shape', [bars]));
    paintMath();
  }
  function paintMath() {
    const { f: k, x, y } = pick; const K = net.K[k]; let sum = net.kb[k]; const cells = [];
    for (let j = 0; j < 9; j++) { const v = last.img[(y + Math.floor(j / 3)) * SIZE + x + (j % 3)]; sum += v * K[j]; cells.push(h('span', { class: 'convnet-mul' }, `${v.toFixed(1)} × ${n2(K[j])}`)); }
    mathBox.replaceChildren(h('p', { class: 'convnet-label' }, `Filter ${k + 1}, square (${x + 1}, ${y + 1})`),
      h('div', { class: 'convnet-mulgrid' }, cells),
      h('p', { class: 'convnet-eq' }, `Sum ${n2(sum - net.kb[k])} + bias ${n2(net.kb[k])} = ${n2(sum)}. ReLU gives ${n2(Math.max(0, sum))}.`));
  }
  function paintFilters() {
    filters.replaceChildren(...net.K.map((k) => grid(k, 3, true)));
  }

  paintPad(); paintFilters();
  return () => clearTimeout(timer);
}
