// The brain bench's network: every input, neuron and output as an SVG wired exactly as the brain is.
// Lines are gilt when they push up and silver when they hold back, thicker when stronger, dashed when cut.
// Nodes glow with the live activations. One Tab stop: arrow keys move between nodes, Enter selects.
import { inputLabels, OUTPUTS } from './parts.js';

const NS = 'http://www.w3.org/2000/svg';
const W = 600, ROW = 22, GAP = 8, HEAD = 30, TOP = 12, R = 7;
const X = { label: 136, in: 152, hid: 330, out: 470 };
export const GROUPS = { Smell: 'Nose', Eye: 'Eyes', Whisker: 'Whiskers', Antennae: 'Antennae', Memory: 'Memory loop' };

function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  el.append(...kids);
  return el;
}
const shortLabel = (l) => l.replace(/^(Smell|Whisker|Antennae): /, '').replace(':', '');
const curve = (x1, y1, x2, y2) => { const m = (x1 + x2) / 2; return `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`; };

/** Names every screen uses for the brain's parts, in plain words. */
export function names(brain, body) {
  const labels = inputLabels(body);
  return {
    in: (i) => (i < labels.length ? labels[i] : 'Always on'),
    hid: (j) => (j < brain.nHid ? `Neuron ${j + 1}` : 'Always on'),
    out: (o) => OUTPUTS[o],
  };
}

/** Build the network in host. on: { select(sel), trace(o | null) }; sel = { kind: 'in'|'hid'|'out'|'wire', i, layer, k }. */
export function createNet(host, brain, body, on) {
  const nIn = brain.nIn + brain.nMem, nH = brain.nHid, nO = brain.nOut, labels = inputLabels(body);
  // Inputs, grouped by sense with a carved header per group, the bias row last
  const inY = [], parts = [];
  let y = TOP + 28, group = '';
  for (let i = 0; i <= nIn; i++) {
    const g = i < nIn ? GROUPS[labels[i].split(/[ :]/)[0]] || '' : '';
    if (g !== group || i === nIn) { y += i ? GAP * 2 : 0; if (g) { parts.push(s('text', { class: 'mg-bench-group', x: X.label + R + 8, y: y + 18, 'text-anchor': 'end' }, g)); y += HEAD; } group = g; }
    else if (g === 'Eyes' && /: near$/.test(labels[i])) y += GAP; // a breath between eye rays
    inY.push(y + ROW / 2); y += ROW;
  }
  const H = y + TOP, mid = (TOP + H) / 2;
  const spread = (n, step) => Array.from({ length: n }, (_, k) => mid + (k - (n - 1) / 2) * step);
  const hidY = spread(nH + 1, Math.min(ROW * 2.4, (H - 2 * TOP - 90) / (nH + 1))), outY = spread(nO, Math.min(110, H / 4));

  const svg = s('svg', { class: 'mg-bench-svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'group', 'aria-label': 'The creature’s brain. Arrow keys move between parts; Enter looks at one.' });
  svg.style.setProperty('--w', W);
  const wires = s('g', { class: 'mg-bench-wires' }), nodes = s('g', { class: 'mg-bench-nodes' });
  svg.append(s('rect', { class: 'mg-bench-bed', x: 0, y: 0, width: W, height: H }),
    ...[['Senses', X.label + R + 8, 'end'], ['Neurons', X.hid, 'middle'], ['Actions', X.out - R, 'start']].map(([t, x, a]) => s('text', { class: 'mg-bench-colhead', x, y: TOP + 12, 'text-anchor': a }, t)),
    ...parts, wires, nodes);

  // Wires: a fat invisible path for the finger, a thin visible one on top
  const wire = (layer, k, d) => {
    const g = s('g', { class: 'mg-bench-wire', 'data-layer': layer, 'data-k': k }, s('path', { class: 'mg-bench-hit', d }), s('path', { class: 'mg-bench-line', d }));
    wires.append(g);
    return g;
  };
  const w1 = [], w2 = [];
  for (let i = 0; i <= nIn; i++) for (let j = 0; j < nH; j++) w1[i * nH + j] = wire(1, i * nH + j, curve(X.in + R, inY[i], X.hid - R, hidY[j]));
  for (let j = 0; j <= nH; j++) for (let o = 0; o < nO; o++) w2[j * nO + o] = wire(2, j * nO + o, curve(X.hid + R, hidY[j], X.out - R, outY[o]));

  // Nodes: a dark glass bead, its glow, a brass ring
  const cols = [[], [], []], glows = [[], [], []], readouts = [];
  const node = (col, kind, i, x, cy, label, text, anchor) => {
    const glow = s('circle', { class: 'mg-bench-glow', cx: x, cy, r: R - 1.5 });
    const g = s('g', { class: `mg-bench-node mg-bench-node--${kind}${text === 'Always on' ? ' is-bias' : ''}`, tabindex: -1, role: 'button', 'aria-label': label, 'data-kind': kind, 'data-i': i },
      s('circle', { class: 'mg-bench-hitnode', cx: x, cy, r: R + 4 }), s('circle', { class: 'mg-bench-bead', cx: x, cy, r: R }), glow, s('circle', { class: 'mg-bench-ring', cx: x, cy, r: R }));
    if (text) g.append(s('text', { class: 'mg-bench-label', x: x + (anchor === 'end' ? -R - 6 : R + 6), y: cy + 4.5, 'text-anchor': anchor }, text));
    nodes.append(g); cols[col].push(g); glows[col].push(glow);
    return g;
  };
  for (let i = 0; i <= nIn; i++) node(0, 'in', i, X.in, inY[i], i < nIn ? labels[i] : 'Always on, a steady push into every neuron', i < nIn ? shortLabel(labels[i]) : 'Always on', 'end');
  for (let j = 0; j <= nH; j++) {
    const g = node(1, 'hid', j, X.hid, hidY[j], j < nH ? `Neuron ${j + 1}` : 'Always on, a steady push into every output', j < nH ? '' : 'Always on', 'middle');
    if (j < nH) g.append(s('text', { class: 'mg-bench-num', x: X.hid, y: hidY[j] - R - 5, 'text-anchor': 'middle' }, String(j + 1)));
    else g.lastChild.setAttribute('y', hidY[j] + R + 16), g.lastChild.setAttribute('x', X.hid);
  }
  for (let o = 0; o < nO; o++) {
    const g = node(2, 'out', o, X.out, outY[o], OUTPUTS[o], OUTPUTS[o], 'start');
    g.lastChild.classList.add('mg-bench-outname');
    const r = s('text', { class: 'mg-bench-readout', x: X.out + R + 6, y: outY[o] + 22 });
    g.append(r); readouts.push(r);
  }
  cols[0][0].setAttribute('tabindex', 0);
  host.append(svg);

  /* ---------- Picking, by pointer and by keyboard ---------- */
  const selOf = (t) => {
    const w = t.closest('.mg-bench-wire');
    if (w) return { kind: 'wire', layer: +w.dataset.layer, k: +w.dataset.k };
    const n = t.closest('.mg-bench-node');
    return n ? { kind: n.dataset.kind, i: +n.dataset.i } : null;
  };
  let tracing = -1;
  const traceTo = (o) => { if (o !== tracing) { tracing = o; on.trace(o < 0 ? null : o); } };
  svg.addEventListener('click', (e) => on.select(selOf(e.target))); // empty glass puts the selection down
  svg.addEventListener('pointerover', (e) => { const n = e.target.closest('.mg-bench-node--out'); traceTo(n ? +n.dataset.i : -1); });
  svg.addEventListener('pointerleave', () => traceTo(-1));
  svg.addEventListener('focusin', (e) => {
    const n = e.target.closest('.mg-bench-node');
    if (!n) return;
    for (const c of cols) for (const g of c) g.setAttribute('tabindex', g === n ? 0 : -1);
    traceTo(n.dataset.kind === 'out' ? +n.dataset.i : -1);
  });
  svg.addEventListener('focusout', (e) => { if (!svg.contains(e.relatedTarget)) traceTo(-1); });
  svg.addEventListener('keydown', (e) => {
    const n = e.target.closest('.mg-bench-node');
    if (!n) return;
    const c = ['in', 'hid', 'out'].indexOf(n.dataset.kind), i = cols[c].indexOf(n);
    let to = null;
    if (e.key === 'ArrowDown') to = cols[c][Math.min(cols[c].length - 1, i + 1)];
    else if (e.key === 'ArrowUp') to = cols[c][Math.max(0, i - 1)];
    else if (e.key === 'Home') to = cols[c][0];
    else if (e.key === 'End') to = cols[c][cols[c].length - 1];
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const nc = c + (e.key === 'ArrowRight' ? 1 : -1);
      if (nc < 0 || nc > 2) return;
      const cy = +n.querySelector('circle').getAttribute('cy');
      to = cols[nc].reduce((a, b) => (Math.abs(+b.querySelector('circle').getAttribute('cy') - cy) < Math.abs(+a.querySelector('circle').getAttribute('cy') - cy) ? b : a));
    } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on.select({ kind: n.dataset.kind, i: +n.dataset.i }); return; }
    else return;
    e.preventDefault();
    to.focus();
  });

  /* ---------- Painting ---------- */
  const look = (g, w, cut) => {
    g.classList.toggle('is-neg', w < 0);
    g.classList.toggle('is-cut', cut);
    g.lastChild.setAttribute('stroke-width', (0.6 + Math.min(4, Math.abs(w) * 1.3)).toFixed(2));
  };
  // Weights, cuts and silenced neurons as they are now
  function refresh() {
    for (let k = 0; k < w1.length; k++) look(w1[k], brain.w1[k], !!brain.cut1[k]);
    for (let k = 0; k < w2.length; k++) look(w2[k], brain.w2[k], !!brain.cut2[k]);
    for (let j = 0; j < nH; j++) {
      cols[1][j].classList.toggle('is-off', !!brain.off[j]);
      cols[1][j].setAttribute('aria-label', `Neuron ${j + 1}${brain.off[j] ? ', silenced' : ''}`);
    }
  }
  const glow = (el, a) => { el.style.fill = a < 0 ? 'var(--mg-bench-neg)' : 'var(--mg-bench-pos)'; el.style.fillOpacity = Math.min(1, Math.abs(a)).toFixed(2); };
  const TURN = (v) => (v > 0.15 ? 'right' : v < -0.15 ? 'left' : 'straight'), SAY = [TURN, (v) => `${Math.round((v + 1) * 50)}% speed`, (v) => (v > 0 ? 'biting' : 'not biting')];
  // Light the brain with one step's activations: nodes glow, wires carry what flows through them
  function light(act, mem) {
    if (!act) return;
    const val = (i) => (i < brain.nIn ? act.in[i] || 0 : i < nIn ? mem?.[i - brain.nIn] || 0 : 1);
    for (let i = 0; i <= nIn; i++) glow(glows[0][i], val(i));
    for (let j = 0; j <= nH; j++) glow(glows[1][j], j < nH ? act.hid[j] : 1);
    for (let o = 0; o < nO; o++) { glow(glows[2][o], act.out[o]); readouts[o].textContent = SAY[o] ? SAY[o](act.out[o]) : act.out[o].toFixed(2); }
    for (let i = 0; i <= nIn; i++) { const v = val(i); for (let j = 0; j < nH; j++) w1[i * nH + j].style.setProperty('--a', Math.min(1, Math.abs(v * brain.w1[i * nH + j]) / 1.5).toFixed(2)); }
    for (let j = 0; j <= nH; j++) { const v = j < nH ? act.hid[j] : 1; for (let o = 0; o < nO; o++) w2[j * nO + o].style.setProperty('--a', Math.min(1, Math.abs(v * brain.w2[j * nO + o]) / 1.5).toFixed(2)); }
  }
  // Bring some wires and nodes forward and dim the rest; null clears
  let hot = [];
  function highlight(set) {
    for (const el of hot) el.classList.remove('is-hot');
    hot = [];
    svg.classList.toggle('is-focus', !!set);
    if (!set) return;
    for (const [layer, k] of set.wires || []) hot.push(layer === 1 ? w1[k] : w2[k]);
    for (const [kind, i] of set.nodes || []) hot.push(cols[['in', 'hid', 'out'].indexOf(kind)][i]);
    for (const el of hot) { el.classList.add('is-hot'); if (el.classList.contains('mg-bench-wire')) wires.append(el); }
  }
  function mark(sel) {
    svg.querySelector('.is-picked')?.classList.remove('is-picked');
    if (!sel) return;
    const el = sel.kind === 'wire' ? (sel.layer === 1 ? w1 : w2)[sel.k] : cols[['in', 'hid', 'out'].indexOf(sel.kind)][sel.i];
    el?.classList.add('is-picked');
  }
  refresh();
  return { svg, refresh, light, highlight, mark };
}
