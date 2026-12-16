// Attention (U.3 Attention, by hand): one real attention head over a 12-word sentence.
// A live heatmap of softmax(Q·Kᵀ / √d); click a row for its arithmetic, or mark cells and let gradient descent learn W_Q and W_K.
import { h } from '../shell.js';
import { DIMS, VEC, SENTENCE, DK, createHead, attend, trainStep, topOf } from './attention-core.js';
import { tabs, code, challenges, fireTrain, n2 } from './undercroft-kit.js';

const STEPS = 60; const RATE = 0.5;

export default function mount(el, config, ctx) {
  let head = createHead(); let words = [...SENTENCE]; let view = 'soft'; let mode = 'math'; let row = words.indexOf('it');
  const targets = {}; let steps = 0; let timer = 0; let lossV = null; let done = false;
  const IT = SENTENCE.indexOf('it'); const TROPHY = SENTENCE.indexOf('trophy');

  const status = h('p', { class: 'attention-status', role: 'status' });
  const say = (t) => { status.textContent = t; };
  const tries = challenges([
    { id: 'trophy', title: 'Make "it" mean the trophy.', text: 'Mark the cell where the "it" row meets "trophy", then train the head.' },
    { id: 'self', title: 'Every word looks at itself.', text: 'Mark the diagonal and train. Easy or hard?' },
    { id: 'small', title: 'Swap "big" for "small".', text: 'Now "it" should mean the suitcase. Does the trained head change its mind?' },
  ], (id) => { if (id === 'trophy' && !done) { done = true; ctx.complete({ success: true }); } });

  const chip = (label, k, group, on) => h('button', { class: 'attention-chip', type: 'button', 'aria-pressed': String(k === on), 'data-k': k, onclick: (e) => { group(k); e.currentTarget.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))); } }, label);
  const heat = h('div', { class: 'attention-heat', role: 'grid', 'aria-label': 'Attention heatmap: rows are the word asking, columns the word it looks at' });
  const arith = h('div', { class: 'attention-math', 'aria-live': 'polite' });
  const readout = h('p', { class: 'attention-readout' });
  const trainBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => (timer ? stop() : play()) }, 'Train the head');
  const lastWord = h('button', { class: 'attention-chip', type: 'button', 'aria-pressed': 'false', onclick: () => {
    words[11] = words[11] === 'big' ? 'small' : 'big'; lastWord.setAttribute('aria-pressed', String(words[11] === 'small'));
    lastWord.textContent = words[11] === 'big' ? 'Swap "big" for "small"' : 'Swap back to "big"';
    if (words[11] === 'small') tries.done('small');
    paint();
    const top = words[topOf(attend(head, words).A, IT)];
    say(`The sentence now ends "${words[11]}". "It" still looks most at "${top}": one head sees only each word's own vector, not the words around it, so its query for "it" never changed. Real models stack many layers so context can flow in first.`);
  } }, 'Swap "big" for "small"');

  const vecTable = h('table', { class: 'attention-vecs' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Word'), DIMS.map((d) => h('th', { scope: 'col' }, d)))),
    h('tbody', {}, [...new Set([...SENTENCE, 'small'])].map((w) => h('tr', {}, h('th', { scope: 'row' }, w), VEC[w].map((v) => h('td', {}, n2(v)))))));

  const lab = h('div', { class: 'attention-lab' },
    h('div', { class: 'attention-bar' },
      h('div', { class: 'attention-chips', role: 'group', 'aria-label': 'Show' }, chip('softmax(QKᵀ / √d)', 'soft', (k) => { view = k; paint(); }, view), chip('Raw Q · K', 'raw', (k) => { view = k; paint(); }, view)),
      h('div', { class: 'attention-chips', role: 'group', 'aria-label': 'A click on a cell' }, chip('Click shows the math', 'math', (k) => { mode = k; say('Click any cell to see its row’s arithmetic.'); }, mode), chip('Click marks targets', 'mark', (k) => { mode = k; say('Click the cells you want lit. A row with marks shares its attention among them.'); }, mode))),
    h('div', { class: 'attention-grid' }, heat,
      h('div', { class: 'attention-side' },
        h('div', { class: 'btn-row' }, trainBtn,
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { stop(); stepOnce(); } }, 'One step'),
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { stop(); head = createHead(); steps = 0; lossV = null; paint(); say('A fresh, untrained head.'); } }, 'New head'),
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { Object.keys(targets).forEach((k) => delete targets[k]); paint(); } }, 'Clear marks')),
        readout, lastWord, arith)),
    h('details', { class: 'attention-details' }, h('summary', {}, 'Every word’s vector'), vecTable));

  el.replaceChildren(h('div', { class: 'attention' },
    config.task ? h('p', { class: 'attention-task' }, config.task) : null,
    tabs('attention', [{ label: 'Lab', body: lab }, { label: 'Code', body: code([
      ['Queries and keys', 'Q = X · W_Q, K = X · W_K (X holds a row per word)'],
      ['Scores', 'S = Q · Kᵀ / √d, with d = 3'],
      ['Attention', 'A = softmax of each row of S'],
      ['Loss', 'L = −log (attention on the marked cells)'],
      ['Gradients', '∂L/∂S = A − target; ∂W_Q = Xᵀ (∂S · K); ∂W_K = Xᵀ (∂Sᵀ · Q)'],
    ], [attend, trainStep]) }]),
    status, tries.el));

  /* ---------- Training ---------- */
  const marked = () => Object.keys(targets).some((k) => targets[k].length);
  function stepOnce() {
    if (!marked()) { say('Switch to "Click marks targets" and mark at least one cell first.'); return false; }
    if (!steps) fireTrain(config.station, Object.values(targets).flat().length);
    lossV = trainStep(head, words, targets, RATE); steps++;
    paint(); check(); return true;
  }
  function play() {
    if (!stepOnce()) return;
    if (ctx.calm) { for (let i = 1; i < STEPS; i++) lossV = trainStep(head, words, targets, RATE); steps += STEPS - 1; paint(); check(); return; }
    trainBtn.textContent = 'Pause'; let n = 1;
    timer = setInterval(() => { stepOnce(); if (++n >= STEPS) stop(); }, 40);
  }
  function stop() { clearInterval(timer); timer = 0; trainBtn.textContent = 'Train the head'; }
  function check() {
    const A = attend(head, words).A;
    if (words[11] === 'big' && targets[IT]?.includes(TROPHY) && topOf(A, IT) === TROPHY) {
      if (!tries.has('trophy')) say(`"It" now attends most to "trophy" (${Math.round(A[IT][TROPHY] * 100)}%). Gradient descent changed W_Q and W_K until the query for "it" lined up with the key for "trophy".`);
      tries.done('trophy');
    }
    if (words.every((_, i) => targets[i]?.includes(i)) && words.every((_, i) => topOf(A, i) === i)) tries.done('self');
  }

  /* ---------- Drawing ---------- */
  function paint() {
    const { Q, K, S, A } = attend(head, words);
    const M = view === 'soft' ? A : S.map((r) => r.map((v) => v * Math.sqrt(DK)));
    const hi = Math.max(1e-6, ...M.flat().map(Math.abs));
    heat.replaceChildren(
      h('div', { class: 'attention-row', role: 'row' }, h('span', { class: 'attention-corner', role: 'columnheader' }), words.map((w) => h('span', { class: 'attention-col', role: 'columnheader' }, w))),
      ...words.map((w, i) => h('div', { class: 'attention-row', role: 'row', 'data-on': String(i === row) },
        h('span', { class: 'attention-rowname', role: 'rowheader' }, w),
        words.map((c, j) => {
          const v = M[i][j]; const mark = targets[i]?.includes(j);
          return h('button', {
            class: 'attention-cell', type: 'button', role: 'gridcell', 'data-mark': String(!!mark), 'data-neg': String(v < 0),
            style: `--a: ${(Math.abs(v) / hi).toFixed(3)}`, // a string: h() can't set custom properties through Object.assign
            'aria-label': `${w} to ${c}: ${view === 'soft' ? `${Math.round(v * 100)}%` : n2(v)}${mark ? ', marked' : ''}`,
            onclick: () => cell(i, j),
          }, h('span', {}, view === 'soft' ? Math.round(v * 100) : v.toFixed(1)));
        }))));
    const top = topOf(A, IT);
    readout.textContent = `Step ${steps}${lossV == null ? '' : `, loss ${lossV.toFixed(3)}`}. "It" looks most at "${words[top]}" (${Math.round(A[IT][top] * 100)}%).`;
    paintMath(Q, K, S, A);
  }
  function cell(i, j) {
    row = i;
    if (mode === 'mark') { const t = (targets[i] ||= []); const k = t.indexOf(j); if (k >= 0) t.splice(k, 1); else t.push(j); }
    paint();
    heat.querySelectorAll('.attention-row')[i + 1]?.querySelectorAll('.attention-cell')[j]?.focus(); // repainted: keep focus on the same cell
  }
  function paintMath(Q, K, S, A) {
    const q = Q[row]; const e = S[row].map((v) => Math.exp(v - Math.max(...S[row]))); const sum = e.reduce((a, b) => a + b, 0);
    arith.replaceChildren(
      h('p', { class: 'attention-label' }, `The "${words[row]}" row`),
      h('p', { class: 'attention-eq' }, `q = [${q.map(n2).join(', ')}]`),
      h('table', { class: 'attention-rowmath' },
        h('thead', {}, h('tr', {}, ['Word', 'q · k', '÷ √3', 'softmax'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, words.map((w, j) => h('tr', { 'data-top': String(j === topOf(A, row)) },
          h('th', { scope: 'row' }, w), h('td', {}, n2(S[row][j] * Math.sqrt(DK))), h('td', {}, n2(S[row][j])), h('td', {}, `${Math.round((e[j] / sum) * 100)}%`))))),
      h('p', { class: 'small' }, `Each k is that word's vector times W_K. The softmax column is e^(score) divided by the row's total, ${sum.toFixed(2)}, after shifting the scores so the biggest is 0.`));
  }

  paint();
  say('Each cell shows how much the row word looks at the column word. Right now "it" is unsure what it means.');
  return () => clearInterval(timer);
}
