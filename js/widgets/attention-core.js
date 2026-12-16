// One attention head, in plain JS (V.3 Attention, by hand): softmax(Q·Kᵀ / √d), and gradient descent on W_Q and W_K.
// No DOM, so tools/check-models.mjs runs it in Node.
import { rng, randn, matrix, matmul, transpose, softmax, sgd } from './mlp.js';

export const DIMS = ['thing', 'size', 'points back', 'small word'];
// Every word's small vector, one number per dimension above. Hand-made, so a visitor can read them.
export const VEC = {
  The: [0, 0, 0, 1], trophy: [1, 0.8, 0, 0], "didn't": [-0.3, 0, 0.2, 0.6], fit: [0.2, 0.4, 0, 0.2],
  in: [0, -0.2, 0, 0.9], the: [0, 0, 0, 1], suitcase: [1, 0.3, 0, 0], because: [0, 0, 0.3, 0.8],
  it: [0.5, 0, 1, 0], was: [0, 0, 0.2, 0.5], too: [0, 0.5, 0, 0.5], big: [0, 1, 0, 0.1], small: [0, -1, 0, 0.1],
};
export const SENTENCE = ['The', 'trophy', "didn't", 'fit', 'in', 'the', 'suitcase', 'because', 'it', 'was', 'too', 'big'];
export const DK = 3; // queries and keys have 3 numbers each

// Seed 6 starts with "it" looking at "suitcase", so training has something to fix.
export function createHead(seed = 6) {
  const r = rng(seed);
  return { Wq: matrix(DIMS.length, DK, () => randn(r) * 0.7), Wk: matrix(DIMS.length, DK, () => randn(r) * 0.7) };
}

/** Q = X·W_Q, K = X·W_K, scores = Q·Kᵀ / √d, and each row of scores through softmax. */
export function attend(head, words) {
  const X = words.map((w) => VEC[w]);
  const Q = matmul(X, head.Wq); const K = matmul(X, head.Wk);
  const S = matmul(Q, transpose(K)).map((row) => row.map((v) => v / Math.sqrt(DK)));
  return { X, Q, K, S, A: S.map(softmax) };
}

/** One gradient step toward the target cells. targets: { row: [cols] }; each marked row should share its attention among its cols. */
export function trainStep(head, words, targets, rate) {
  const { X, Q, K, A } = attend(head, words);
  let loss = 0;
  // softmax + cross-entropy: the error on each score is (attention − target)
  const dS = A.map((row, i) => {
    const cols = targets[i];
    if (!cols?.length) return row.map(() => 0);
    loss -= Math.log(Math.max(1e-9, cols.reduce((s, j) => s + row[j], 0)));
    return row.map((a, j) => (a - (cols.includes(j) ? 1 / cols.length : 0)) / Math.sqrt(DK));
  });
  // chain rule through scores = Q·Kᵀ, then Q = X·W_Q and K = X·W_K
  const dQ = matmul(dS, K); const dK = matmul(transpose(dS), Q);
  sgd(head.Wq, matmul(transpose(X), dQ), rate);
  sgd(head.Wk, matmul(transpose(X), dK), rate);
  return loss;
}

/** The column a row attends to most. */
export const topOf = (A, row) => A[row].indexOf(Math.max(...A[row]));
