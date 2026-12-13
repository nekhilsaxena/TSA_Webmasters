// Textgen (L.3 Ghostwriter): a word-level Markov model trained on the visitor's own text.
// Counts which word follows each one-word (bigram) or two-word (trigram) context, then writes by sampling.
import { h } from '../shell.js';

/* ---------- The model: plain counting, no magic ---------- */
// Words, numbers and single punctuation marks, lowercased, with curly quotes straightened.
export function tokenize(text) {
  return (String(text).toLowerCase().replace(/[’‘]/g, "'").match(/[a-z0-9]+(?:'[a-z]+)?|[.,!?;:]/g)) || [];
}

/** Count every next word after each context of `n` words. Returns { n, table: Map<context, Map<word, count>>, words } */
export function train(words, n = 1) {
  const table = new Map();
  for (let i = n; i < words.length; i++) {
    const key = words.slice(i - n, i).join(' ');
    if (!table.has(key)) table.set(key, new Map());
    const row = table.get(key);
    row.set(words[i], (row.get(words[i]) || 0) + 1);
  }
  return { n, table, words };
}

/** Chances for each next word at a temperature. Temperature 1 = the raw counts; low sharpens, high flattens. */
export function nextProbs(model, key, temperature = 1) {
  const row = model.table.get(key);
  if (!row) return [];
  const t = Math.max(0.05, temperature);
  const weights = [...row].map(([word, count]) => ({ word, count, w: Math.pow(count, 1 / t) }));
  const total = weights.reduce((a, b) => a + b.w, 0);
  const totalCount = [...row.values()].reduce((a, b) => a + b, 0);
  return weights.map((x) => ({ word: x.word, count: x.count, raw: x.count / totalCount, p: x.w / total })).sort((a, b) => b.p - a.p);
}

export function sample(probs, rand = Math.random) {
  let r = rand();
  for (const x of probs) { if ((r -= x.p) < 0) return x; }
  return probs[probs.length - 1];
}

/** Write `count` words. Each step records the word, its chance, and how many choices there were. */
export function generate(model, { count = 24, temperature = 1, start, rand = Math.random } = {}) {
  const keys = [...model.table.keys()];
  const starts = keys.filter((k) => /^[a-z0-9]/.test(k));
  let ctxWords = (start && model.table.has(start) ? start : starts[Math.floor(rand() * starts.length)] || keys[0] || '').split(' ');
  const out = ctxWords.map((w) => ({ word: w, seed: true }));
  for (let i = 0; i < count; i++) {
    const key = ctxWords.slice(-model.n).join(' ');
    let probs = nextProbs(model, key, temperature);
    let jumped = false;
    if (!probs.length) { // dead end: this context only appeared at the very end of the text
      const k = starts[Math.floor(rand() * starts.length)];
      if (!k) break;
      ctxWords = k.split(' ');
      probs = nextProbs(model, k, temperature);
      jumped = true;
    }
    const pick = sample(probs, rand);
    out.push({ word: pick.word, p: pick.p, choices: probs.length, jumped });
    ctxWords.push(pick.word);
  }
  return out;
}

/** How much of the output was copied: share of 4-word runs that appear word for word in the training text. */
export function copiedShare(out, words) {
  const seen = new Set();
  for (let i = 0; i + 4 <= words.length; i++) seen.add(words.slice(i, i + 4).join(' '));
  const ws = out.map((x) => x.word);
  let runs = 0; let copied = 0;
  for (let i = 0; i + 4 <= ws.length; i++) { runs++; if (seen.has(ws.slice(i, i + 4).join(' '))) copied++; }
  return runs ? copied / runs : 0;
}

/* ---------- The widget ---------- */
// A chance as a short percentage, with the smallest ones spelled out.
const pct = (p) => (p < 0.01 ? '<1%' : `${Math.round(p * 100)}%`);
// Punctuation with its name, so a voice reading the text says "period".
const PUNCT = { '.': '. (period)', ',': ', (comma)', '?': '? (question)', '!': '! (exclaim)', ';': '; (semicolon)', ':': ': (colon)' };
let uid = 0;

// The widget's stylesheet, added once.
function loadCss(name) {
  if (document.querySelector(`link[data-widget-css="${name}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: new URL(`../../css/widgets/${name}.css`, import.meta.url).href, 'data-widget-css': name }));
}

// Put words back into a line: a space between words, none before punctuation.
function joinWords(list) {
  let s = '';
  list.forEach((w, i) => { s += (i && !/^[.,!?;:]$/.test(w) ? ' ' : '') + w; });
  return s;
}

export default function mount(el, config, ctx) {
  loadCss('textgen');
  const id = `textgen-${++uid}`;
  const samples = config.samples || [];
  const triedN = new Set();
  let model = null;
  let finished = false;

  const status = h('p', { class: 'textgen-status', role: 'status' });

  /* 1. Pick or paste the training text */
  const area = h('textarea', { class: 'textgen-text', id: `${id}-text`, rows: 7, spellcheck: 'false' });
  const wordCount = h('span', { class: 'textgen-count' });
  const sampleBtns = samples.map((s, i) => h('button', { class: 'textgen-chip', type: 'button', 'aria-pressed': 'false', onclick: () => pickSample(i) }, s.label));
  const ownBtn = h('button', { class: 'textgen-chip', type: 'button', 'aria-pressed': 'false', onclick: () => { area.value = ''; markSample(-1); area.focus(); countWords(); } }, 'My own text');
  function markSample(i) {
    sampleBtns.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    ownBtn.setAttribute('aria-pressed', String(i < 0));
  }
  function pickSample(i) { area.value = samples[i].text; markSample(i); countWords(); }
  function countWords() { const n = tokenize(area.value).length; wordCount.textContent = `${n} words`; trainBtn.disabled = n < 8; }
  area.addEventListener('input', () => { markSample(-1); countWords(); });

  /* 2. How much context to look back at */
  const ctxBtns = [1, 2].map((n) => h('button', { class: 'textgen-chip', type: 'button', 'aria-pressed': String(n === 1), 'data-n': n },
    n === 1 ? 'Look back 1 word' : 'Look back 2 words'));
  let nCtx = 1;
  ctxBtns.forEach((b) => b.addEventListener('click', () => {
    nCtx = Number(b.dataset.n);
    ctxBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (model) doTrain();
  }));

  const trainBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => doTrain() }, 'Train the model');
  const trainStats = h('p', { class: 'textgen-stats' });

  /* 3. Look inside: the learned table for one context */
  const pickSel = h('select', { class: 'textgen-select', id: `${id}-ctx` });
  const tableList = h('ol', { class: 'textgen-table', 'aria-live': 'polite' });
  pickSel.addEventListener('change', () => showTable());

  /* 4. Write with a temperature */
  const temp = h('input', { class: 'textgen-range', type: 'range', id: `${id}-temp`, min: 0.2, max: 2, step: 0.1, value: 1 });
  const tempOut = h('output', { class: 'textgen-temp', for: temp.id });
  const paintTemp = () => {
    tempOut.textContent = Number(temp.value).toFixed(1);
    temp.setAttribute('aria-valuetext', `${tempOut.textContent}${temp.value < 0.6 ? ', plays it safe' : temp.value > 1.4 ? ', takes risks' : ''}`);
    temp.style.setProperty('--fill', `${((temp.value - 0.2) / 1.8) * 100}%`);
  };
  temp.addEventListener('input', () => { paintTemp(); if (model) showTable(); });
  paintTemp();
  const writeBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => write() }, 'Write 30 words');
  const strip = h('p', { class: 'textgen-strip', 'aria-live': 'polite' });
  const meters = h('dl', { class: 'textgen-meters' });

  const bench = h('div', { class: 'textgen-bench', hidden: true },
    h('section', { class: 'textgen-panel' },
      h('h4', { class: 'textgen-h' }, 'Look inside the model'),
      h('label', { class: 'textgen-label', for: pickSel.id }, 'After the words'), pickSel,
      tableList,
      h('p', { class: 'small' }, 'Percents are counts from your text, adjusted by the temperature below.')),
    h('section', { class: 'textgen-panel textgen-panel--write' },
      h('h4', { class: 'textgen-h' }, 'Let it write'),
      h('div', { class: 'textgen-knob' }, h('label', { class: 'textgen-label', for: temp.id }, 'Temperature'), tempOut),
      temp,
      h('div', { class: 'textgen-ends', 'aria-hidden': 'true' }, h('span', {}, 'Safe'), h('span', {}, 'Risky')),
      writeBtn, strip, meters));

  const compare = h('aside', { class: 'textgen-compare' },
    h('h4', { class: 'textgen-h' }, 'Is this how chatbots work?'),
    (config.compare || []).map((p) => h('p', {}, p)));

  const root = h('div', { class: 'textgen' },
    config.task ? h('p', { class: 'textgen-task' }, config.task) : null,
    h('section', { class: 'textgen-feed' },
      h('div', { class: 'textgen-chips', role: 'group', 'aria-label': 'Training text' }, sampleBtns, ownBtn),
      h('label', { class: 'textgen-label', for: area.id }, 'Training text'),
      area,
      h('div', { class: 'textgen-row' }, wordCount,
        h('div', { class: 'textgen-chips', role: 'group', 'aria-label': 'Context size' }, ctxBtns)),
      h('div', { class: 'textgen-row' }, trainBtn, trainStats)),
    bench, status, compare);

  function doTrain() {
    const words = tokenize(area.value);
    if (words.length < 8) { status.textContent = 'Add a few more words first. The model needs at least 8.'; return; }
    model = train(words, nCtx);
    const pairs = [...model.table.values()].reduce((a, r) => a + [...r.values()].reduce((x, y) => x + y, 0), 0);
    trainStats.textContent = `Learned ${pairs} examples from ${words.length} words: ${model.table.size} different ${nCtx === 1 ? 'words' : 'word pairs'} to look up.`;
    bench.hidden = false;
    fillPicker();
    showTable();
    strip.replaceChildren();
    meters.replaceChildren();
    status.textContent = `Trained. It looks back ${nCtx === 1 ? 'one word' : 'two words'}.`;
    window.dispatchEvent(new CustomEvent('glassbox:train', { detail: { station: config.station, examples: pairs } }));
  }

  function fillPicker() {
    const keys = [...model.table].map(([k, row]) => [k, [...row.values()].reduce((a, b) => a + b, 0), row.size])
      .filter(([k]) => /^[a-z0-9]/.test(k))
      .sort((a, b) => (b[2] > 1) - (a[2] > 1) || b[1] - a[1]).slice(0, 40);
    const prefer = config.lookAt && model.table.has(config.lookAt) ? config.lookAt : keys[0]?.[0];
    pickSel.replaceChildren(...keys.map(([k, n]) => h('option', { value: k, selected: k === prefer || null }, `"${k}" (seen ${n} times)`)));
  }

  function showTable() {
    const probs = nextProbs(model, pickSel.value, Number(temp.value)).slice(0, 8);
    tableList.replaceChildren(...probs.map((x) => h('li', { class: 'textgen-row-p' },
      h('span', { class: 'textgen-word' }, PUNCT[x.word] || x.word),
      h('span', { class: 'textgen-track', 'aria-hidden': 'true' }, h('span', { class: 'textgen-fill', style: { transform: `scaleX(${x.p})` } })),
      h('span', { class: 'textgen-pct' }, pct(x.p)),
      h('span', { class: 'textgen-n small' }, `${x.count}×`))));
  }

  function write() {
    const out = generate(model, { count: 30, temperature: Number(temp.value) });
    let sentenceStart = true;
    strip.replaceChildren(...out.map((x) => {
      let shown = x.word === 'i' ? 'I' : x.word;
      if (sentenceStart && /^[a-z]/.test(shown)) shown = shown[0].toUpperCase() + shown.slice(1);
      sentenceStart = /^[.!?]$/.test(x.word);
      const punct = /^[.,!?;:]$/.test(x.word);
      return h('span', {
        class: `textgen-slug${x.seed ? ' is-seed' : ''}${x.jumped ? ' is-jump' : ''}${punct ? ' is-punct' : ''}`,
        title: x.seed ? 'Starting words' : `${pct(x.p)} chance, out of ${x.choices} choice${x.choices === 1 ? '' : 's'}`,
      }, h('span', { class: 'textgen-slug__w' }, shown), h('span', { class: 'textgen-slug__p' }, x.seed ? 'start' : pct(x.p)));
    }));
    const steps = out.filter((x) => !x.seed);
    const avgChoices = steps.reduce((a, x) => a + x.choices, 0) / (steps.length || 1);
    const forced = steps.filter((x) => x.choices === 1).length;
    const copied = copiedShare(out, model.words);
    meters.replaceChildren(
      h('div', {}, h('dt', {}, 'Choices per word'), h('dd', {}, avgChoices.toFixed(1))),
      h('div', {}, h('dt', {}, 'Words with only one option'), h('dd', {}, `${forced} of ${steps.length}`)),
      h('div', {}, h('dt', {}, 'Copied 4-word runs'), h('dd', {}, pct(copied))));
    strip.setAttribute('aria-label', `Generated text: ${joinWords(out.map((x) => x.word))}`);
    triedN.add(model.n);
    if (triedN.size < 2) {
      status.textContent = `${pct(copied)} of the 4-word runs were copied from your text. Now switch to "${model.n === 1 ? 'Look back 2 words' : 'Look back 1 word'}" and write again to compare.`;
    } else {
      status.textContent = model.n === 2
        ? `Looking back 2 words: ${pct(copied)} copied. More context means fewer choices, so it sticks to the original.`
        : `Looking back 1 word: ${pct(copied)} copied. Less context means more choices, so it wanders.`;
      if (!finished) { finished = true; ctx.complete({ success: true }); }
    }
  }

  if (samples.length) pickSample(0); else countWords();
  el.replaceChildren(root);
  return () => {};
}
