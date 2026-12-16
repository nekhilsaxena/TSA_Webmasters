// A tiny convolutional network, in plain JS (V.2 Inside a CNN): conv 3×3 → ReLU → maxpool 2×2 → dense → softmax.
// Plus a generator of hand-drawn-looking shapes to train it on. No DOM, so tools/check-models.mjs runs it in Node.
import { rng, randn, softmax } from './mlp.js';

export const SIZE = 20;            // the input is 20 × 20 pixels
export const FILTERS = 8;          // 8 filters, each 3 × 3
export const CONV = SIZE - 2;      // 18 × 18 after a 3 × 3 convolution with no padding
export const POOL = CONV / 2;      // 9 × 9 after 2 × 2 max pooling
export const LABELS = ['circle', 'square', 'triangle', 'cross', 'line'];

/* ---------- Shapes ---------- */
/** Strokes for one shape: a list of polylines, each a list of [x, y] points, any scale. */
export function shapeStrokes(label, r) {
  const j = () => randn(r) * 0.09; // the wobble of a hand
  const turn = (r() - 0.5) * 1.2;
  const sx = 0.7 + r() * 0.6; // a little squashed or stretched
  const at = (a, rad = 1) => [Math.cos(a) * rad * sx + j(), Math.sin(a) * rad + j()];
  if (label === 'circle') { const gap = r() * 0.15; const a0 = r() * 6.3; return [Array.from({ length: 25 }, (_, i) => at(a0 + (i / 24) * 2 * Math.PI * (1 - gap)))]; }
  if (label === 'square') { const c = [0, 1, 2, 3, 0].map((i) => at(turn + Math.PI / 4 + (i * Math.PI) / 2)); return [c]; }
  if (label === 'triangle') { const c = [0, 1, 2].map((i) => at(turn - Math.PI / 2 + (i * 2 * Math.PI) / 3 + (r() - 0.5) * 0.5)); return [[...c, c[0]]]; }
  if (label === 'cross') { const a = (r() < 0.5 ? 0 : Math.PI / 4) + turn * 0.4; const c = (r() - 0.5) * 0.5; return [[at(a), at(a + Math.PI)], [at(a + Math.PI / 2, 1 + c), at(a - Math.PI / 2, 1 - c)]]; }
  const a = r() * Math.PI; return [[at(a), at(a + Math.PI)]]; // line
}

/** Fit strokes into the middle of the 20 × 20 grid and draw them as soft 1.5-pixel lines. */
export function rasterize(strokes) {
  const all = strokes.flat();
  const xs = all.map((p) => p[0]); const ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = 13 / Math.max(x1 - x0, y1 - y0, 1e-6);
  const fit = ([x, y]) => [(x - (x0 + x1) / 2) * k + SIZE / 2, (y - (y0 + y1) / 2) * k + SIZE / 2];
  const segs = [];
  for (const s of strokes) for (let i = 1; i < s.length; i++) segs.push([fit(s[i - 1]), fit(s[i])]);
  if (strokes.some((s) => s.length === 1)) strokes.filter((s) => s.length === 1).forEach((s) => segs.push([fit(s[0]), fit(s[0])]));
  const img = new Float32Array(SIZE * SIZE);
  for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
    let d = Infinity;
    for (const [a, b] of segs) d = Math.min(d, segDist(px + 0.5, py + 0.5, a, b));
    img[py * SIZE + px] = Math.max(0, Math.min(1, (1.4 - d) / 0.8));
  }
  return img;
}
function segDist(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax; const dy = by - ay; const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
/** n labelled pictures, the five shapes in turn. */
export function makeShapes(n, seed = 5) {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => ({ img: rasterize(shapeStrokes(LABELS[i % 5], r)), y: i % 5 }));
}

/* ---------- The network ---------- */
export function createCNN(seed = 2) {
  const r = rng(seed);
  return {
    K: Array.from({ length: FILTERS }, () => Array.from({ length: 9 }, () => randn(r) * Math.sqrt(2 / 9))),
    kb: Array(FILTERS).fill(0),
    W: Array.from({ length: LABELS.length }, () => Array.from({ length: FILTERS * POOL * POOL }, () => randn(r) * Math.sqrt(1 / (FILTERS * POOL * POOL)))),
    b: Array(LABELS.length).fill(0),
  };
}

/** One output square of a convolution: the 3 × 3 patch times the filter, summed, plus the bias. */
export function convCell(img, k, bias, x, y) {
  let s = bias;
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) s += img[(y + dy) * SIZE + x + dx] * k[dy * 3 + dx];
  return s;
}

/** The forward pass, keeping every layer so the widget can draw it. */
export function forward(net, img) {
  const conv = net.K.map((k, f) => { const m = new Float32Array(CONV * CONV); for (let y = 0; y < CONV; y++) for (let x = 0; x < CONV; x++) m[y * CONV + x] = convCell(img, k, net.kb[f], x, y); return m; });
  const relu = conv.map((m) => m.map((v) => (v > 0 ? v : 0)));
  const arg = []; const pool = relu.map((m) => {
    const p = new Float32Array(POOL * POOL); const a = new Int32Array(POOL * POOL);
    for (let y = 0; y < POOL; y++) for (let x = 0; x < POOL; x++) {
      let best = -1; let at = 0;
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = (2 * y + oy) * CONV + 2 * x + ox; if (m[i] > best) { best = m[i]; at = i; } }
      p[y * POOL + x] = best; a[y * POOL + x] = at;
    }
    arg.push(a); return p;
  });
  const flat = pool.flatMap((p) => [...p]);
  const logits = net.W.map((w, c) => w.reduce((s, v, i) => s + v * flat[i], net.b[c]));
  return { img, conv, relu, pool, arg, flat, logits, probs: softmax(logits) };
}

/** One training step on one picture: cross-entropy loss, backprop through dense, pool, ReLU and conv. */
export function trainOne(net, { img, y }, rate) {
  const f = forward(net, img);
  const dz = f.probs.map((p, c) => p - (c === y ? 1 : 0)); // softmax + cross-entropy: the error is p − target
  const dflat = new Float32Array(f.flat.length);
  dz.forEach((d, c) => { const w = net.W[c]; for (let i = 0; i < w.length; i++) { dflat[i] += d * w[i]; w[i] -= rate * d * f.flat[i]; } net.b[c] -= rate * d; });
  for (let k = 0; k < FILTERS; k++) {
    const g = Array(9).fill(0); let gb = 0;
    for (let i = 0; i < POOL * POOL; i++) {
      const d = dflat[k * POOL * POOL + i]; const at = f.arg[k][i];
      if (!d || f.relu[k][at] <= 0) continue; // only the max of each 2 × 2 window, and only if ReLU let it through
      const x = at % CONV; const yy = (at - x) / CONV;
      for (let j = 0; j < 9; j++) g[j] += d * img[(yy + Math.floor(j / 3)) * SIZE + x + (j % 3)];
      gb += d;
    }
    for (let j = 0; j < 9; j++) net.K[k][j] -= rate * g[j];
    net.kb[k] -= rate * gb;
  }
  return -Math.log(Math.max(1e-9, f.probs[y]));
}

export const predict = (net, img) => { const p = forward(net, img).probs; return p.indexOf(Math.max(...p)); };
export const accuracy = (net, set) => set.filter((s) => predict(net, s.img) === s.y).length / set.length;
