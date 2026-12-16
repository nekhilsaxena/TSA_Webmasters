// A small multilayer perceptron, in plain JS: forward pass, backprop and a gradient step.
// Shared by netlab (U.1) and attention (U.3). It touches no DOM, so tools/check-models.mjs runs it in Node.

/** Seeded random numbers (mulberry32), so a class sees the same starting network. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A normal random number (Box-Muller). */
export const randn = (r) => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
/** A rows × cols matrix, filled by fn(i, j). */
export const matrix = (rows, cols, fn = () => 0) => Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => fn(i, j)));
export const transpose = (A) => A[0].map((_, j) => A.map((row) => row[j]));
export function matmul(A, B) {
  return A.map((row) => B[0].map((_, j) => row.reduce((s, v, k) => s + v * B[k][j], 0)));
}
/** Turn scores into chances that add up to 1. Subtracting the max keeps exp() from overflowing. */
export function softmax(z) {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}
/** The gradient step itself: every weight moves a little against its gradient. Works on nested arrays. */
export function sgd(params, grads, rate) {
  for (let i = 0; i < params.length; i++) {
    if (Array.isArray(params[i])) sgd(params[i], grads[i], rate);
    else params[i] -= rate * grads[i];
  }
}

export const ACT = {
  tanh: { f: Math.tanh, d: (z, a) => 1 - a * a },
  relu: { f: (z) => (z > 0 ? z : 0), d: (z) => (z > 0 ? 1 : 0) },
};
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

/** sizes like [2, 4, 4, 1]: 2 inputs, two hidden layers of 4, one output (the chance of the orange group). */
export function createNet(sizes, act = 'tanh', seed = 1) {
  const r = rng(seed);
  const W = []; const b = [];
  for (let l = 1; l < sizes.length; l++) {
    const scale = Math.sqrt((act === 'relu' ? 2 : 1) / sizes[l - 1]); // He / Xavier start, so signals neither vanish nor explode
    W.push(matrix(sizes[l], sizes[l - 1], () => randn(r) * scale));
    b.push(Array(sizes[l]).fill(act === 'relu' && l < sizes.length - 1 ? 0.1 : 0));
  }
  return { sizes, act, W, b };
}

/** Forward pass: z = W·a + b, then a = act(z). The last layer uses a sigmoid to give a chance from 0 to 1. */
export function forward(net, x) {
  const a = [x]; const z = [];
  for (let l = 0; l < net.W.length; l++) {
    const zl = net.W[l].map((w, j) => w.reduce((s, wi, i) => s + wi * a[l][i], net.b[l][j]));
    const last = l === net.W.length - 1;
    z.push(zl);
    a.push(zl.map((v) => (last ? sigmoid(v) : ACT[net.act].f(v))));
  }
  return { a, z, p: a[a.length - 1][0] };
}

/** Backprop for one example with cross-entropy loss. Adds this example's gradients into g. */
export function backward(net, { a, z }, y, g) {
  const L = net.W.length;
  let delta = [a[L][0] - y]; // dLoss/dz at a sigmoid output with cross-entropy is just p − y
  for (let l = L - 1; l >= 0; l--) {
    for (let j = 0; j < delta.length; j++) {
      g.b[l][j] += delta[j];
      for (let i = 0; i < a[l].length; i++) g.W[l][j][i] += delta[j] * a[l][i];
    }
    if (l === 0) break;
    // chain rule: push the error back through the weights, then through the activation
    delta = a[l].map((al, i) => net.W[l].reduce((s, w, j) => s + w[i] * delta[j], 0) * ACT[net.act].d(z[l - 1][i], al));
  }
}

/** One gradient step on a batch of points { x: [x, y], c: 0 | 1 }. Returns the batch's average loss. */
export function step(net, batch, rate) {
  const g = { W: net.W.map((m) => matrix(m.length, m[0].length)), b: net.b.map((v) => v.map(() => 0)) };
  let loss = 0;
  for (const pt of batch) {
    const cache = forward(net, pt.x);
    backward(net, cache, pt.c, g);
    loss += bce(cache.p, pt.c);
  }
  sgd(net.W, g.W, rate / batch.length);
  sgd(net.b, g.b, rate / batch.length);
  return loss / batch.length;
}

const bce = (p, y) => { const q = Math.min(1 - 1e-7, Math.max(1e-7, p)); return -(y ? Math.log(q) : Math.log(1 - q)); };
export const lossOf = (net, pts) => (pts.length ? pts.reduce((s, pt) => s + bce(forward(net, pt.x).p, pt.c), 0) / pts.length : 0);
export const accuracyOf = (net, pts) => (pts.length ? pts.filter((pt) => (forward(net, pt.x).p > 0.5 ? 1 : 0) === pt.c).length / pts.length : 0);

/** One pass over the points in shuffled batches of 10. */
export function epoch(net, pts, rate, r = Math.random) {
  const order = pts.map((pt) => [r(), pt]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  for (let i = 0; i < order.length; i += 10) step(net, order.slice(i, i + 10), rate);
}

/** The datasets, in the square from −1 to 1. Each point is { x: [x, y], c }. */
export function dataset(kind, n = 200, seed = 3) {
  const r = rng(seed); const noise = () => randn(r) * 0.08; const pts = [];
  for (let i = 0; i < n; i++) {
    const c = i % 2; let x; let y;
    if (kind === 'xor') { x = (r() * 0.85 + 0.1) * (r() < 0.5 ? -1 : 1); y = (r() * 0.85 + 0.1) * (r() < 0.5 ? -1 : 1); pts.push({ x: [x, y], c: x * y > 0 ? 1 : 0 }); continue; }
    if (kind === 'circle') { const rad = c ? r() * 0.4 : 0.6 + r() * 0.35; const t = r() * 2 * Math.PI; x = rad * Math.cos(t); y = rad * Math.sin(t); }
    else if (kind === 'spiral') { const f = i / n; const t = f * 2.5 * Math.PI + c * Math.PI; const rad = 0.08 + f * 0.88; x = rad * Math.cos(t) + noise() * 0.4; y = rad * Math.sin(t) + noise() * 0.4; } // two arms, 1.25 turns each
    else { x = (c ? 0.45 : -0.45) + noise() * 2.6; y = (c ? 0.4 : -0.4) + noise() * 2.6; } // two groups
    pts.push({ x: [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))], c });
  }
  return pts;
}
/** Every fourth point is held back to test on: the network never trains on it. */
export const split = (pts) => ({ train: pts.filter((_, i) => i % 4 !== 3), test: pts.filter((_, i) => i % 4 === 3) });
