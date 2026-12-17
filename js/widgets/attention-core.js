// one attention head in JS. we're teaching it which words go together
import { rng, randn, matrix, matmul, transpose, softmax, sgd } from './mlp.js';

export const DIMS = ['thing', 'size', 'points back', 'small word'];
// we picked these numbers by hand so you can see what each one means
export const VEC = {
  The: [0, 0, 0, 1], trophy: [1, 0.8, 0, 0], "didn't": [-0.3, 0, 0.2, 0.6], fit: [0.2, 0.4, 0, 0.2],
  in: [0, -0.2, 0, 0.9], the: [0, 0, 0, 1], suitcase: [1, 0.3, 0, 0], because: [0, 0, 0.3, 0.8],
  it: [0.5, 0, 1, 0], was: [0, 0, 0.2, 0.5], too: [0, 0.5, 0, 0.5], big: [0, 1, 0, 0.1], small: [0, -1, 0, 0.1],
};
export const SENTENCE = ['The', 'trophy', "didn't", 'fit', 'in', 'the', 'suitcase', 'because', 'it', 'was', 'too', 'big'];
export const DK = 3; // three numbers per query and key

// seed 6 gets "it" wrong on purpose so you can watch it learn
export function createHead(seed = 6) {
  const r = rng(seed);
  return { Wq: matrix(DIMS.length, DK, () => randn(r) * 0.7), Wk: matrix(DIMS.length, DK, () => randn(r) * 0.7) };
}

/** compare each query to every key, scale the scores and turn each row into percentages */
export function attend(head, words) {
  const X = words.map((w) => VEC[w]);
  const Q = matmul(X, head.Wq); const K = matmul(X, head.Wk);
  const S = matmul(Q, transpose(K)).map((row) => row.map((v) => v / Math.sqrt(DK)));
  return { X, Q, K, S, A: S.map(softmax) };
}

/** split the target evenly across the cells you picked, then take one step toward it */
export function trainStep(head, words, targets, rate) {
  const { X, Q, K, A } = attend(head, words);
  let loss = 0;
  // how far each cell is off = attention minus target
  const dS = A.map((row, i) => {
    const cols = targets[i];
    if (!cols?.length) return row.map(() => 0);
    loss -= Math.log(Math.max(1e-9, cols.reduce((s, j) => s + row[j], 0)));
    return row.map((a, j) => (a - (cols.includes(j) ? 1 / cols.length : 0)) / Math.sqrt(DK));
  });
  // work back from the scores to the two sets of weights
  const dQ = matmul(dS, K); const dK = matmul(transpose(dS), Q);
  sgd(head.Wq, matmul(transpose(X), dQ), rate);
  sgd(head.Wk, matmul(transpose(X), dK), rate);
  return loss;
}

/** which word got the most attention here? */
export const topOf = (A, row) => A[row].indexOf(Math.max(...A[row]));
