// a small neural net that guesses, checks its mistake and adjusts the weights

/** use the same seed so everyone starts in the same place */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** use Box-Muller to get the usual bell curve */
export const randn = (r) => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
/** ask fn for the value at each row and column */
export const matrix = (rows, cols, fn = () => 0) => Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => fn(i, j)));
export const transpose = (A) => A[0].map((_, j) => A.map((row) => row[j]));
export function matmul(A, B) {
  return A.map((row) => B[0].map((_, j) => row.reduce((s, v, k) => s + v * B[k][j], 0)));
}
/** make the odds add up to 1. subtract the biggest score first so exp() stays manageable */
export function softmax(z) {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}
/** nudge each weight in the direction that brings the error down */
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

/** [2, 4, 4, 1] gives us two inputs, two layers of four and one final guess */
export function createNet(sizes, act = 'tanh', seed = 1) {
  const r = rng(seed);
  const W = []; const b = [];
  for (let l = 1; l < sizes.length; l++) {
    const scale = Math.sqrt((act === 'relu' ? 2 : 1) / sizes[l - 1]); // scale the starting weights so the signal doesn't die out or blow up
    W.push(matrix(sizes[l], sizes[l - 1], () => randn(r) * scale));
    b.push(Array(sizes[l]).fill(act === 'relu' && l < sizes.length - 1 ? 0.1 : 0));
  }
  return { sizes, act, W, b };
}

/** add up the weighted inputs and bias at each layer. the last sigmoid gives us a probability */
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

/** work backwards from one wrong guess and add its share to g */
export function backward(net, { a, z }, y, g) {
  const L = net.W.length;
  let delta = [a[L][0] - y]; // with this loss the last layer's error is just p minus y
  for (let l = L - 1; l >= 0; l--) {
    for (let j = 0; j < delta.length; j++) {
      g.b[l][j] += delta[j];
      for (let i = 0; i < a[l].length; i++) g.W[l][j][i] += delta[j] * a[l][i];
    }
    if (l === 0) break;
    // pass the error back through the weights and the activation function
    delta = a[l].map((al, i) => net.W[l].reduce((s, w, j) => s + w[i] * delta[j], 0) * ACT[net.act].d(z[l - 1][i], al));
  }
}

/** learn from a batch of dots and report the average loss */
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

/** mix up the dots and go through them ten at a time */
export function epoch(net, pts, rate, r = Math.random) {
  const order = pts.map((pt) => [r(), pt]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  for (let i = 0; i < order.length; i += 10) step(net, order.slice(i, i + 10), rate);
}

/** put the dots between -1 and 1 and give each one a class */
export function dataset(kind, n = 200, seed = 3) {
  const r = rng(seed); const noise = () => randn(r) * 0.08; const pts = [];
  for (let i = 0; i < n; i++) {
    const c = i % 2; let x; let y;
    if (kind === 'xor') { x = (r() * 0.85 + 0.1) * (r() < 0.5 ? -1 : 1); y = (r() * 0.85 + 0.1) * (r() < 0.5 ? -1 : 1); pts.push({ x: [x, y], c: x * y > 0 ? 1 : 0 }); continue; }
    if (kind === 'circle') { const rad = c ? r() * 0.4 : 0.6 + r() * 0.35; const t = r() * 2 * Math.PI; x = rad * Math.cos(t); y = rad * Math.sin(t); }
    else if (kind === 'spiral') { const f = i / n; const t = f * 2.5 * Math.PI + c * Math.PI; const rad = 0.08 + f * 0.88; x = rad * Math.cos(t) + noise() * 0.4; y = rad * Math.sin(t) + noise() * 0.4; } // wind both arms around one and a quarter times
    else { x = (c ? 0.45 : -0.45) + noise() * 2.6; y = (c ? 0.4 : -0.4) + noise() * 2.6; } // split the dots into two bunches
    pts.push({ x: [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))], c });
  }
  return pts;
}
/** save every fourth dot for a test the model hasn't seen */
export const split = (pts) => ({ train: pts.filter((_, i) => i % 4 !== 3), test: pts.filter((_, i) => i % 4 === 3) });
