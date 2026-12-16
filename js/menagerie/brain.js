// The neural network: a tanh MLP with an optional Elman memory loop and an evolved attention query.
import { rng, gauss } from './rng.js';
import { inputCount, memoryCells, OUTPUTS, PARTS, SENSE_ORDER } from './parts.js';

export function createBrain(nIn, nHid, nOut, { memory = 0, query = false, seed = 1 } = {}) {
  const rand = rng(seed), nMem = memory;
  const w1 = new Float32Array((nIn + nMem + 1) * nHid), w2 = new Float32Array((nHid + 1) * nOut);
  const s1 = 1.5 / Math.sqrt(nIn + nMem + 1), s2 = 1.5 / Math.sqrt(nHid + 1);
  for (let i = 0; i < w1.length; i++) w1[i] = gauss(rand) * s1;
  for (let i = 0; i < w2.length; i++) w2[i] = gauss(rand) * s2;
  let q = null;
  if (query) { q = new Float32Array(5); for (let i = 0; i < 5; i++) q[i] = gauss(rand); }
  return make(nIn, nHid, nOut, nMem, w1, w2, new Uint8Array(w1.length), new Uint8Array(w2.length), new Uint8Array(nHid), q, null);
}

// Every brain is built here so they all share one object shape (keeps think() fast).
function make(nIn, nHid, nOut, nMem, w1, w2, cut1, cut2, off, q, senses) {
  cut1 = padded(cut1);
  return { nIn, nHid, nOut, nMem, w1, w2, cut1, cut2, off, q, senses, _cuts: new Float64Array(cut1.buffer) };
}
// Cut flags live in a buffer padded to 8 bytes, so think() can ask "any cut?" 8 flags at a time.
function padded(a) {
  const p = new Uint8Array(new ArrayBuffer(Math.ceil(a.length / 8) * 8 || 8), 0, a.length);
  p.set(a);
  return p;
}
function anyCut(b) {
  const v = b._cuts;
  if (!v || v.buffer !== b.cut1.buffer) return b.cut1.includes(1); // cut1 was replaced by hand
  for (let i = 0; i < v.length; i++) if (v[i] !== 0) return true;
  return false;
}

export function brainFor(body, seed) {
  const b = createBrain(inputCount(body), body.neurons, OUTPUTS.length,
    { memory: memoryCells(body), query: body.senses.includes('antennae'), seed });
  b.senses = SENSE_ORDER.filter((id) => id !== 'memory' && body.senses.includes(id));
  return b;
}

export function newState(brain) {
  return { mem: new Float32Array(brain.nMem), act: { in: new Float32Array(brain.nIn), hid: new Float32Array(brain.nHid), out: new Float32Array(brain.nOut) } };
}

// tanh, as a rational curve (within 0.02 of Math.tanh and many times faster, which matters in the sim loop).
export const tanh = (x) => (x > 3 ? 1 : x < -3 ? -1 : (x * (27 + x * x)) / (27 + 9 * x * x));
const ACC = new Float64Array(64);

export function think(brain, inputs, state) {
  const nIn = brain.nIn, nHid = brain.nHid, nOut = brain.nOut, nMem = brain.nMem, w1 = brain.w1, w2 = brain.w2;
  const cut1 = brain.cut1, cut2 = brain.cut2, off = brain.off, mem = state.mem, hid = state.act.hid, out = state.act.out;
  state.act.in = inputs;
  const bias = (nIn + nMem) * nHid;
  for (let j = 0; j < nHid; j++) ACC[j] = cut1[bias + j] ? 0 : w1[bias + j];
  const cuts = anyCut(brain); // the bench's cut connections; without any, skip the checks (the sim's hot loop)
  for (let i = 0; i < nIn + nMem; i++) { // row by row: input i (then memory cell i - nIn) into every hidden neuron
    const v = i < nIn ? inputs[i] : mem[i - nIn];
    if (v === 0) continue;
    const row = i * nHid;
    if (cuts) { for (let j = 0; j < nHid; j++) if (!cut1[row + j]) ACC[j] += v * w1[row + j]; }
    else for (let j = 0; j < nHid; j++) ACC[j] += v * w1[row + j];
  }
  for (let j = 0; j < nHid; j++) hid[j] = off[j] ? 0 : tanh(ACC[j]);
  for (let m = 0; m < nMem; m++) mem[m] = m < nHid ? hid[m] : 0;
  for (let o = 0; o < nOut; o++) {
    let s = 0, idx = o;
    for (let j = 0; j < nHid; j++, idx += nOut) if (!cut2[idx]) s += hid[j] * w2[idx];
    out[o] = tanh(cut2[idx] ? s : s + w2[idx]);
  }
  return out;
}

export function clone(brain) {
  const b = brain;
  return make(b.nIn, b.nHid, b.nOut, b.nMem, b.w1.slice(), b.w2.slice(), b.cut1.slice(), b.cut2.slice(), b.off.slice(),
    b.q ? b.q.slice() : null, b.senses ? b.senses.slice() : null);
}

export function mutate(brain, rand, { rate = 0.1, scale = 0.5 } = {}) {
  const b = clone(brain);
  for (let i = 0; i < b.w1.length; i++) if (!b.cut1[i] && rand() < rate) b.w1[i] += gauss(rand) * scale;
  for (let i = 0; i < b.w2.length; i++) if (!b.cut2[i] && rand() < rate) b.w2[i] += gauss(rand) * scale;
  if (b.q) for (let i = 0; i < 5; i++) if (rand() < rate) b.q[i] += gauss(rand) * scale;
  return b;
}

// Keep what still fits after a body or neuron change; everything new starts small and random.
export function resize(brain, body, rand = Math.random) {
  const nb = brainFor(body, Math.floor(rand() * 4294967296));
  for (let i = 0; i < nb.w1.length; i++) nb.w1[i] *= 0.2;
  for (let i = 0; i < nb.w2.length; i++) nb.w2[i] *= 0.2;
  // Map each new first-layer row to an old one: same sensor block, same memory cell, or the bias.
  const rowOf = (b) => {
    const map = new Map(); let r = 0;
    for (const id of b.senses || []) for (let i = 0; i < PARTS[id].inputs; i++) map.set(`${id}${i}`, r++);
    if (!b.senses) for (; r < b.nIn; r++) map.set(`in${r}`, r);
    for (let m = 0; m < b.nMem; m++) map.set(`mem${m}`, b.nIn + m);
    map.set('bias', b.nIn + b.nMem);
    return map;
  };
  const oldRows = rowOf(brain), hid = Math.min(brain.nHid, nb.nHid);
  for (const [key, r] of rowOf(nb)) {
    const or = oldRows.get(key);
    if (or === undefined) continue;
    for (let j = 0; j < hid; j++) { nb.w1[r * nb.nHid + j] = brain.w1[or * brain.nHid + j]; nb.cut1[r * nb.nHid + j] = brain.cut1[or * brain.nHid + j]; }
  }
  for (let j = 0; j <= nb.nHid; j++) {
    const oj = j === nb.nHid ? brain.nHid : j;
    if (j < nb.nHid && j >= brain.nHid) continue;
    for (let o = 0; o < nb.nOut; o++) { nb.w2[j * nb.nOut + o] = brain.w2[oj * brain.nOut + o]; nb.cut2[j * nb.nOut + o] = brain.cut2[oj * brain.nOut + o]; }
  }
  for (let j = 0; j < hid; j++) nb.off[j] = brain.off[j];
  if (nb.q && brain.q) nb.q.set(brain.q);
  return nb;
}

const r3 = (x) => Math.round(x * 1000) / 1000;
const ones = (a) => { const o = []; for (let i = 0; i < a.length; i++) if (a[i]) o.push(i); return o; };
// Plain JSON; cut1, cut2 and off are stored as the indexes that are set.
export function toJSON(b) {
  return { nIn: b.nIn, nHid: b.nHid, nOut: b.nOut, nMem: b.nMem, w1: Array.from(b.w1, r3), w2: Array.from(b.w2, r3),
    cut1: ones(b.cut1), cut2: ones(b.cut2), off: ones(b.off), q: b.q ? Array.from(b.q, r3) : null, senses: b.senses };
}
export function fromJSON(o) {
  const set = (n, idx) => { const a = new Uint8Array(n); for (const i of idx || []) a[i] = 1; return a; };
  return make(o.nIn, o.nHid, o.nOut, o.nMem || 0, Float32Array.from(o.w1), Float32Array.from(o.w2),
    set(o.w1.length, o.cut1), set(o.w2.length, o.cut2), set(o.nHid, o.off), o.q ? Float32Array.from(o.q) : null, o.senses || null);
}

export function connections(b) {
  const out = [], rows = b.nIn + b.nMem + 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < b.nHid; j++) { const k = i * b.nHid + j; out.push({ layer: 1, from: i, to: j, w: b.w1[k], cut: !!b.cut1[k] }); }
  for (let j = 0; j <= b.nHid; j++) for (let o = 0; o < b.nOut; o++) { const k = j * b.nOut + o; out.push({ layer: 2, from: j, to: o, w: b.w2[k], cut: !!b.cut2[k] }); }
  return out;
}
