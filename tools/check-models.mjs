// Self-check for the Undercroft's models: node tools/check-models.mjs
// Trains each core the widgets use and asserts it learns (or, for XOR with no hidden layer, that it can't).
import assert from 'node:assert/strict';
import * as M from '../js/widgets/mlp.js';
import * as C from '../js/widgets/convnet-core.js';
import * as T from '../js/widgets/attention-core.js';

function mlpOn(kind, sizes, epochs) {
  const { train, test } = M.split(M.dataset(kind));
  const net = M.createNet(sizes, 'tanh', 1); const r = M.rng(9);
  for (let e = 0; e < epochs; e++) M.epoch(net, train, 0.3, r);
  return M.accuracyOf(net, test);
}
const flat = mlpOn('xor', [2, 1], 300);
assert.ok(flat < 0.75, `XOR with no hidden layer should fail, got ${flat}`);
const deep = mlpOn('xor', [2, 4, 1], 300);
assert.ok(deep >= 0.95, `XOR with one hidden layer of 4 should reach 95%, got ${deep}`);
console.log(`MLP: XOR with no hidden layer ${Math.round(flat * 100)}%, with 4 hidden neurons ${Math.round(deep * 100)}%`);

const cnn = C.createCNN(2);
const shapes = C.makeShapes(1500, 5); const heldOut = C.makeShapes(300, 99);
for (let round = 0; round < 8; round++) for (const s of shapes) C.trainOne(cnn, s, 0.01);
const cnnAcc = C.accuracy(cnn, heldOut);
assert.ok(cnnAcc >= 0.8, `CNN should reach 80% on held-out shapes, got ${cnnAcc}`);
console.log(`CNN: ${Math.round(cnnAcc * 100)}% on 300 held-out shapes`);

const head = T.createHead(); const words = T.SENTENCE; const it = words.indexOf('it'); const trophy = words.indexOf('trophy');
assert.notEqual(T.topOf(T.attend(head, words).A, it), trophy, 'the untrained head should not already pick "trophy"');
for (let i = 0; i < 60; i++) T.trainStep(head, words, { [it]: [trophy] }, 0.5);
const A = T.attend(head, words).A;
assert.equal(T.topOf(A, it), trophy, '"it" should attend most to "trophy" after training');
console.log(`Attention: "it" gives ${Math.round(A[it][trophy] * 100)}% of its attention to "trophy"`);
console.log('All model checks passed.');
