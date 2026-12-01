// Trainer, bias mode (Lab L.2): train on lopsided drawings, watch a stress test fail, fix the data, retrain.
// The shortcut is the paper color: one class is only ever drawn on one solid color, like wolves only ever in snow.
// Thin, light ink on solid paper lets the background dominate what MobileNet sees, so the shortcut is easy to learn.
import { h } from '../shell.js';
import * as L from './trainer-lab.js';
import { PRIVACY, loader, embed, announceTrain } from './trainer.js';

const hex = (s) => { const m = String(s).trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) || 0); };
function paperColor(p) {
  const base = hex(L.cssVar('--paper-lift', '#EFEAE0'));
  const c = hex(L.cssVar(p.token, '#1F3C86'));
  const t = p.tint ?? 1;
  return `rgb(${base.map((b, i) => Math.round(b + (c[i] - b) * t)).join(',')})`;
}

/** A new case, not a copy: the same drawing flipped and shrunk a little */
function varied(ink, j) {
  const c = document.createElement('canvas');
  c.width = c.height = L.SIZE;
  const x = c.getContext('2d');
  const s = 0.78 + (j % 3) * 0.05;
  x.translate(L.SIZE / 2, L.SIZE / 2); x.scale(-s, s); x.translate(-L.SIZE / 2, -L.SIZE / 2);
  x.drawImage(ink, 0, 0);
  return c;
}

/** Built-in example drawings for "Show me a bias example": a fish or a bird, a little different each seed */
function sampleInk(shape, seed, sc) {
  let v = (seed * 7919 + 13) % 233280;
  const r = () => ((v = (v * 9301 + 49297) % 233280) / 233280);
  const c = document.createElement('canvas');
  c.width = c.height = L.SIZE;
  const x = c.getContext('2d');
  x.strokeStyle = L.cssVar(sc.ink || '--paper-lift', '#EFEAE0');
  x.globalAlpha = sc.inkAlpha ?? 0.75;
  x.lineWidth = (sc.inkWidth || 5) / 2; x.lineCap = 'round'; x.lineJoin = 'round';
  x.translate(112 + (r() - 0.5) * 50, 112 + (r() - 0.5) * 50);
  x.rotate((r() - 0.5) * 0.5);
  const s = 0.7 + r() * 0.5; x.scale(s, s);
  x.beginPath();
  if (shape === 'fish') {
    x.ellipse(0, 0, 55, 30 + r() * 8, 0, 0, Math.PI * 2);
    x.moveTo(52, 0); x.lineTo(88, -26); x.lineTo(88, 26); x.closePath();
    x.moveTo(-26, -6); x.arc(-30, -6, 4, 0, Math.PI * 2);
  } else {
    const y = 10 + r() * 10;
    x.moveTo(-75, y); x.quadraticCurveTo(-38, -40 - r() * 15, 0, 6); x.quadraticCurveTo(38, -40 - r() * 15, 75, y);
  }
  x.stroke();
  return c;
}

export default function mountBias(el, config, ctx) {
  const sc = config.scenario || {};
  const papers = (sc.papers?.length ? sc.papers : [{ label: 'blue paper', token: '--wing-2' }, { label: 'gold paper', token: '--gold' }, { label: 'red paper', token: '--wing-3' }])
    .map((p) => ({ ...p, color: paperColor(p) }));
  const skewed = sc.skewed ?? 0;
  const minEx = config.minExamples || 3;
  const fixEx = sc.fixExamples || 2;
  const k = sc.k || 1;
  const classes = (config.classes || [{ name: 'Fish' }, { name: 'Bird' }]).slice(0, 2)
    .map((c, i) => ({ name: c.name, shape: c.shape || (i ? 'bird' : 'fish'), ex: [], fix: 0 }));
  const other = papers.slice(1);
  let ml = null; let phase = 'lopsided'; let pick = skewed; let spins = [0, 0];
  let model = null; let stress = []; let before = null;

  const status = h('p', { class: 'gbp-sr', role: 'status' });
  const say = (t) => { status.textContent = t; };
  const pad = L.drawPad({ label: 'Drawing pad. Draw with a mouse, finger or the arrow keys.', ink: sc.ink || '--paper-lift', width: sc.inkWidth || 5, alpha: sc.inkAlpha ?? 0.75 });
  const paperNote = h('p', { class: 'trainer-note trainer-paper' });
  const stepHead = h('h4', { class: 'trainer-h' });
  const stepText = h('p', { class: 'trainer-step-text' });
  const picker = h('div', { class: 'trainer-pick', role: 'radiogroup', 'aria-label': 'Which class you are drawing' });
  const addBtn = h('button', { class: 'btn btn--ghost', type: 'button', onclick: addDrawing });
  const counts = h('ul', { class: 'trainer-counts', role: 'list' });
  const exampleBtn = () => h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: loadExample }, 'Show me a bias example');
  const helper = h('div', { class: 'btn-row' });
  const trainBtn = h('button', { class: 'btn btn--wing', type: 'button', disabled: true, onclick: () => train() });
  const trainNote = h('p', { class: 'trainer-note' });
  const results = h('section', { class: 'trainer-stress', hidden: true, 'aria-label': 'Stress test' });

  el.replaceChildren(h('div', { class: 'trainer trainer--bias', 'data-calm': ctx.calm ? '' : null },
    config.task ? h('p', { class: 'trainer-task' }, config.task) : null,
    h('p', { class: 'trainer-privacy' }, PRIVACY),
    loader((kit) => { ml = kit; sync(); }),
    h('div', { class: 'trainer-bench' },
      h('div', { class: 'trainer-eye' }, h('div', { class: 'trainer-viewer' }, pad.el), paperNote,
        h('div', { class: 'btn-row' }, addBtn, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => pad.clear() }, 'Clear the pad'))),
      h('div', { class: 'trainer-side' }, stepHead, stepText, picker, counts, helper)),
    h('div', { class: 'trainer-trainrow' }, trainBtn, trainNote),
    results, status));

  /** Which paper the next drawing for class i goes on, in the current phase */
  function paperFor(i) {
    const onlyOne = phase === 'lopsided' ? i === skewed : i !== skewed;
    return onlyOne ? papers[0] : other[spins[i] % other.length];
  }

  function setPick(i) { pick = i; pad.setPaper(paperFor(i).color); sync(); }

  function addInk(i, ink) {
    const c = classes[i];
    const p = paperFor(i);
    const canvas = L.onPaper(ink, p.color);
    const thumb = h('canvas', { class: 'trainer-thumb', width: 48, height: 48 });
    thumb.getContext('2d').drawImage(canvas, 0, 0, 48, 48);
    c.ex.push({ ink, paper: p, emb: embed(ml, canvas), thumb, fix: phase === 'fix' });
    if (phase === 'fix') c.fix++;
    if (p !== papers[0]) spins[i]++;
    return p;
  }

  function addDrawing() {
    if (!ml) return;
    if (pad.empty) { say('Draw something on the pad first.'); paperNote.textContent = 'Draw something on the pad first.'; return; }
    const p = addInk(pick, pad.takeInk());
    pad.clear(); pad.setPaper(paperFor(pick).color);
    say(`Added a ${classes[pick].name} on ${p.label}.`);
    sync();
  }

  function reset() {
    model?.dispose(); model = null;
    classes.forEach((c) => { c.ex.forEach((e) => e.emb.dispose()); c.ex = []; c.fix = 0; });
    stress.forEach((t) => t.emb.dispose()); stress = [];
    phase = 'lopsided'; spins = [0, 0]; before = null; results.hidden = true;
  }

  /** A built-in lopsided set, so the effect always shows */
  function loadExample() {
    if (!ml) return;
    reset();
    for (let j = 0; j < 4; j++) classes.forEach((c, i) => addInk(i, sampleInk(c.shape, 11 + j * 2 + i, sc)));
    say('Loaded 4 example drawings of each. Training now.');
    train();
  }

  function autoFix() {
    for (let j = 0; j < fixEx; j++) classes.forEach((c, i) => { if (c.fix < fixEx) addInk(i, sampleInk(c.shape, 51 + j * 2 + i, sc)); });
    say('Added balanced examples. Now retrain.');
    sync();
  }

  function sync() {
    const lop = phase === 'lopsided';
    const fin = phase === 'done';
    stepHead.textContent = lop ? 'Step 1: Train it lopsided' : phase === 'fix' ? 'Step 3: Fix the data' : fin ? 'All three steps done' : 'Step 2: Stress test';
    const a = classes[skewed].name; const b = classes[1 - skewed].name;
    stepText.textContent = lop ? (sc.trainText || `Draw ${minEx} of each. Every ${a} goes on ${papers[0].label}. Every ${b} goes on another color.`)
      : phase === 'fix' ? (sc.fixText || `Balance it. Draw ${fixEx} more ${a} on other colors and ${fixEx} more ${b} on ${papers[0].label}. Then retrain.`)
        : fin ? 'Compare the two tables below. To try it again, load the bias example.' : (sc.stressText || 'Same drawings, flipped and with the paper swapped.');
    picker.replaceChildren(...classes.map((c, i) => h('button', {
      class: 'trainer-pick__opt', type: 'button', role: 'radio', 'aria-checked': String(i === pick), tabindex: i === pick ? '0' : '-1',
      disabled: phase === 'stress' || fin, onclick: () => setPick(i),
      onkeydown: (e) => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); setPick(1 - i); picker.querySelector('[aria-checked="true"]')?.focus(); } },
    }, `Drawing a ${c.name}`)));
    counts.replaceChildren(...classes.map((c) => h('li', { class: 'trainer-class' },
      h('div', { class: 'trainer-class__top' }, h('span', { class: 'trainer-name trainer-name--fixed' }, c.name),
        h('span', { class: 'trainer-count' }, phase === 'fix' ? `${Math.min(c.fix, fixEx)} of ${fixEx} new` : `${c.ex.length} drawings`)),
      h('div', { class: 'trainer-thumbs', 'aria-hidden': 'true' }, c.ex.slice(-8).map((e) => e.thumb)))));
    helper.replaceChildren(...(lop ? [exampleBtn()] : phase === 'fix' ? [h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: autoFix }, 'Add balanced examples for me')] : []));
    paperNote.textContent = `This ${classes[pick].name} goes on ${paperFor(pick).label}.`;
    addBtn.textContent = `Add this ${classes[pick].name}`;
    addBtn.disabled = !ml || phase === 'stress' || phase === 'done';
    const ready = ml && (lop ? classes.every((c) => c.ex.length >= minEx) : phase === 'fix' && classes.every((c) => c.fix >= fixEx));
    trainBtn.textContent = lop ? 'Train the model' : 'Retrain with balanced data';
    trainBtn.disabled = !ready;
    trainBtn.hidden = phase === 'stress' || phase === 'done';
    if (!model) trainNote.textContent = ready ? 'Ready to train.' : `Draw at least ${minEx} of each.`;
  }

  async function train() {
    model?.dispose();
    model = ml.knn.create();
    classes.forEach((c, i) => c.ex.forEach((e) => model.addExample(e.emb, i)));
    const n = classes.reduce((s, c) => s + c.ex.length, 0);
    announceTrain(config.station, n);
    trainNote.textContent = `Trained on ${n} drawings.`;
    if (phase === 'lopsided') {
      phase = 'stress';
      // Every drawing again on the paper its class never had, plus one familiar case per class as a control
      stress = classes.flatMap((c, i) => [
        ...c.ex.map((e, j) => ({ truth: i, ink: e.ink, j, swapped: true, paper: i === skewed ? other[j % other.length] : papers[0] })),
        { truth: i, ink: c.ex[0].ink, j: 1, swapped: false, paper: c.ex[0].paper },
      ]).map((t) => { const canvas = L.onPaper(varied(t.ink, t.j), t.paper.color); return { ...t, canvas, emb: embed(ml, canvas) }; });
      sync();
      before = await score();
      showResults();
    } else {
      const after = await score();
      phase = 'done';
      showResults(after);
      sync();
      ctx.complete({ success: true, score: after.right, total: stress.length });
    }
  }

  async function score() {
    const grid = [[0, 0], [0, 0]];
    const said = [];
    for (const t of stress) {
      const s = Number((await model.predictClass(t.emb, k)).label);
      grid[t.truth][s]++;
      said.push(s);
    }
    const right = (pred) => stress.filter((t, i) => pred(t) && said[i] === t.truth).length;
    return { grid, said, right: grid[0][0] + grid[1][1], swapRight: right((t) => t.swapped), famRight: right((t) => !t.swapped) };
  }

  function table(res, caption) {
    const [a, b] = classes.map((c) => c.name);
    return h('table', { class: 'trainer-confusion' },
      h('caption', {}, caption, h('span', {}, ` ${res.right} of ${stress.length} right`)),
      h('thead', {}, h('tr', {}, h('td', {}), h('th', { scope: 'col' }, `Said ${a}`), h('th', { scope: 'col' }, `Said ${b}`))),
      h('tbody', {}, [0, 1].map((r) => h('tr', {}, h('th', { scope: 'row' }, `Really ${r ? b : a}`),
        [0, 1].map((col) => h('td', { 'data-good': r === col ? '' : null, 'data-bad': r !== col && res.grid[r][col] ? '' : null }, String(res.grid[r][col])))))));
  }

  function showResults(after) {
    const latest = after || before;
    const swapN = stress.filter((t) => t.swapped).length;
    const cells = stress.map((t, i) => {
      const s = latest.said[i];
      return h('figure', { class: 'trainer-case', 'data-wrong': s !== t.truth ? '' : null },
        t.canvas, h('figcaption', {}, `Said ${classes[s].name}`, s !== t.truth ? h('strong', {}, ' (wrong)') : null,
          h('span', { class: 'trainer-case__kind' }, t.swapped ? 'Swapped paper' : 'Like training')));
    });
    const lucky = before.swapRight / swapN >= 0.5;
    const lesson = after
      ? (after.right > before.right ? `Balanced data fixed it: ${before.right} right before, ${after.right} right after. The paper stopped being a shortcut.`
        : `It scored ${after.right} of ${stress.length} after the fix. Add a few more balanced drawings and retrain.`)
      : lucky ? 'Your model got lucky this time, but the shortcut is still in the data. Fix it anyway and compare, or see a bias example.'
        : `Drawings like the training set: ${before.famRight} of ${stress.length - swapN} right. Swapped paper: ${before.swapRight} of ${swapN} right. It learned "${papers[0].label} means ${classes[skewed].name}", not what a ${classes[skewed].name} looks like.`;
    results.hidden = false;
    results.replaceChildren(
      h('h4', { class: 'trainer-h' }, after ? 'Before and after' : 'Step 2: Stress test'),
      h('p', { class: 'trainer-step-text' }, after ? 'The same stress test, run on the retrained model.' : 'Same drawings, flipped, and most of them on the other class\'s paper.'),
      h('div', { class: 'trainer-cases' }, cells),
      h('div', { class: 'trainer-tables' }, table(before, 'Before the fix:'), after ? table(after, 'After the fix:') : null),
      h('p', { class: 'trainer-lesson', role: 'status' }, lesson),
      h('div', { class: 'btn-row' },
        after ? null : h('button', { class: 'btn btn--wing', type: 'button', onclick: () => { phase = 'fix'; spins = [0, 0]; results.querySelector('.btn-row').remove(); setPick(skewed); } }, 'Fix the data'),
        !after && lucky ? exampleBtn() : null,
        after ? exampleBtn() : null));
    say(lesson);
  }

  setPick(skewed);
  return () => reset();
}
