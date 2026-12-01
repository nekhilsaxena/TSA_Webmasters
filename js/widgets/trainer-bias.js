// Trainer, bias mode (Lab L.2): train on lopsided drawings, watch a stress test fail, fix the data, retrain.
// The shortcut is the paper color: one class is only ever drawn on one color, like wolves only ever in snow.
import { h } from '../shell.js';
import * as L from './trainer-lab.js';
import { PRIVACY, loader, embed, announceTrain } from './trainer.js';

const hex = (s) => { const m = String(s).trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) || 0); };
function paperColor(p) {
  const base = hex(L.cssVar('--paper-lift', '#EFEAE0'));
  const c = hex(L.cssVar(p.token, '#EFEAE0'));
  const t = p.tint ?? 1;
  return `rgb(${base.map((b, i) => Math.round(b + (c[i] - b) * t)).join(',')})`;
}

/** A new case, not a copy: the same drawing flipped and shrunk a little, so the model can't match it pixel for pixel */
function varied(ink, j) {
  const c = document.createElement('canvas');
  c.width = c.height = L.SIZE;
  const x = c.getContext('2d');
  const s = 0.78 + (j % 3) * 0.05;
  x.translate(L.SIZE / 2, L.SIZE / 2); x.scale(-s, s); x.translate(-L.SIZE / 2, -L.SIZE / 2);
  x.drawImage(ink, 0, 0);
  return c;
}

export default function mountBias(el, config, ctx) {
  const sc = config.scenario || {};
  const papers = (sc.papers?.length ? sc.papers : [{ label: 'blue paper', token: '--wing-2', tint: 0.55 }, { label: 'ivory paper', token: '--paper-lift' }, { label: 'gold paper', token: '--gold-bright' }])
    .map((p) => ({ ...p, color: paperColor(p) }));
  const skewed = sc.skewed ?? 0;
  const minEx = config.minExamples || 3;
  const fixEx = sc.fixExamples || 2;
  const classes = (config.classes || [{ name: 'Fish' }, { name: 'Bird' }]).slice(0, 2).map((c) => ({ name: c.name, ex: [], fix: 0 }));
  const other = papers.slice(1);
  let ml = null; let phase = 'lopsided'; let pick = skewed; let spin = 0;
  let model = null; let stress = []; let before = null; let done = false;

  const status = h('p', { class: 'gbp-sr', role: 'status' });
  const say = (t) => { status.textContent = t; };
  const pad = L.drawPad({ label: 'Drawing pad. Draw with a mouse, finger or the arrow keys.' });
  const paperNote = h('p', { class: 'trainer-note trainer-paper' });
  const stepHead = h('h4', { class: 'trainer-h' });
  const stepText = h('p', { class: 'trainer-step-text' });
  const picker = h('div', { class: 'trainer-pick', role: 'radiogroup', 'aria-label': 'Which class you are drawing' });
  const addBtn = h('button', { class: 'btn btn--ghost', type: 'button', onclick: addDrawing });
  const counts = h('ul', { class: 'trainer-counts', role: 'list' });
  const trainBtn = h('button', { class: 'btn btn--wing', type: 'button', disabled: true, onclick: () => train() });
  const trainNote = h('p', { class: 'trainer-note' });
  const results = h('section', { class: 'trainer-stress', hidden: true, 'aria-label': 'Stress test' });

  const root = h('div', { class: 'trainer trainer--bias', 'data-calm': ctx.calm ? '' : null },
    config.task ? h('p', { class: 'trainer-task' }, config.task) : null,
    h('p', { class: 'trainer-privacy' }, PRIVACY),
    loader((kit) => { ml = kit; sync(); }),
    h('div', { class: 'trainer-bench' },
      h('div', { class: 'trainer-eye' }, h('div', { class: 'trainer-viewer' }, pad.el), paperNote,
        h('div', { class: 'btn-row' }, addBtn, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => pad.clear() }, 'Clear the pad'))),
      h('div', { class: 'trainer-side' }, stepHead, stepText, picker, counts)),
    h('div', { class: 'trainer-trainrow' }, trainBtn, trainNote),
    results, status);
  el.replaceChildren(root);

  /** Which paper the next drawing for class i goes on, in the current phase */
  function paperFor(i) {
    const onlyOne = phase === 'lopsided' ? i === skewed : i !== skewed;
    return onlyOne ? papers[0] : other[spin % other.length];
  }

  function setPick(i) { pick = i; pad.setPaper(paperFor(i).color); sync(); }

  function addDrawing() {
    if (!ml) return;
    if (pad.empty) { say('Draw something on the pad first.'); paperNote.textContent = 'Draw something on the pad first.'; return; }
    const c = classes[pick];
    const ink = pad.takeInk();
    const p = paperFor(pick);
    const canvas = L.onPaper(ink, p.color);
    const thumb = h('canvas', { class: 'trainer-thumb', width: 48, height: 48 });
    thumb.getContext('2d').drawImage(canvas, 0, 0, 48, 48);
    c.ex.push({ ink, paper: p, emb: embed(ml, canvas), thumb, fix: phase === 'fix' });
    if (phase === 'fix') c.fix++;
    if (pick !== skewed || phase === 'fix') spin++;
    pad.clear(); pad.setPaper(paperFor(pick).color);
    say(`Added a ${c.name} on ${p.label}.`);
    sync();
  }

  function sync() {
    const lop = phase === 'lopsided';
    stepHead.textContent = lop ? 'Step 1: Train it lopsided' : phase === 'fix' ? 'Step 3: Fix the data' : 'Step 2: Stress test';
    const a = classes[skewed].name; const b = classes[1 - skewed].name;
    stepText.textContent = lop ? (sc.trainText || `Draw ${minEx} of each. Every ${a} goes on ${papers[0].label}. Every ${b} gets a different color.`)
      : phase === 'fix' ? (sc.fixText || `Balance it. Draw ${fixEx} more ${a} on other colors and ${fixEx} more ${b} on ${papers[0].label}. Then retrain.`)
        : (sc.stressText || 'We took your own drawings and swapped only the paper. Same shapes, new backgrounds.');
    picker.replaceChildren(...classes.map((c, i) => h('button', {
      class: 'trainer-pick__opt', type: 'button', role: 'radio', 'aria-checked': String(i === pick), tabindex: i === pick ? '0' : '-1',
      disabled: phase === 'stress', onclick: () => setPick(i),
      onkeydown: (e) => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); setPick(1 - i); picker.querySelector('[aria-checked="true"]')?.focus(); } },
    }, `Drawing a ${c.name}`)));
    counts.replaceChildren(...classes.map((c) => h('li', { class: 'trainer-class' },
      h('div', { class: 'trainer-class__top' }, h('span', { class: 'trainer-name trainer-name--fixed' }, c.name),
        h('span', { class: 'trainer-count' }, phase === 'fix' ? `${Math.min(c.fix, fixEx)} of ${fixEx} new` : `${c.ex.length} drawings`)),
      h('div', { class: 'trainer-thumbs', 'aria-hidden': 'true' }, c.ex.slice(-8).map((e) => e.thumb)))));
    const p = paperFor(pick);
    paperNote.textContent = `This ${classes[pick].name} goes on ${p.label}.`;
    addBtn.textContent = `Add this ${classes[pick].name}`;
    addBtn.disabled = !ml || phase === 'stress';
    const ready = ml && (lop ? classes.every((c) => c.ex.length >= minEx) : phase === 'fix' && classes.every((c) => c.fix >= fixEx));
    trainBtn.textContent = lop ? 'Train the model' : 'Retrain with balanced data';
    trainBtn.disabled = !ready || phase === 'stress' || done;
    trainBtn.hidden = phase === 'stress';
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
      // the stress set: every drawing so far, on the paper its class never had
      stress = classes.flatMap((c, i) => c.ex.map((e, j) => {
        const p = i === skewed ? other[j % other.length] : papers[0];
        const canvas = L.onPaper(varied(e.ink, j), p.color);
        return { truth: i, canvas, emb: embed(ml, canvas), paper: p };
      }));
      sync();
      before = await score();
      showResults();
    } else {
      const after = await score();
      showResults(after);
      done = true; sync();
      ctx.complete({ success: true, score: after.right, total: stress.length });
    }
  }

  async function score() {
    const k = Math.min(3, classes.reduce((s, c) => s + c.ex.length, 0));
    const grid = [[0, 0], [0, 0]];
    const said = [];
    for (const t of stress) {
      const r = await model.predictClass(t.emb, k);
      const s = Number(r.label);
      grid[t.truth][s]++;
      said.push(s);
    }
    return { grid, said, right: grid[0][0] + grid[1][1] };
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
    const cells = stress.map((t, i) => {
      const s = latest.said[i];
      return h('figure', { class: 'trainer-case', 'data-wrong': s !== t.truth ? '' : null },
        t.canvas, h('figcaption', {}, `Said ${classes[s].name}`, s !== t.truth ? h('strong', {}, ' (wrong)') : null));
    });
    const wrong = stress.length - before.right;
    const lesson = after
      ? (after.right > before.right ? `Balanced data fixed it: ${before.right} right before, ${after.right} right after. The paper stopped being a shortcut.`
        : after.right === stress.length ? `All ${stress.length} right after the fix. With both classes on every color, the paper can't be a shortcut.`
          : `It scored ${after.right} of ${stress.length} after the fix. Add a few more balanced drawings and retrain.`)
      : (wrong ? `The model got ${wrong} of ${stress.length} wrong. It learned "${papers[0].label} means ${classes[skewed].name}", not what a ${classes[skewed].name} looks like.` : 'Your model got lucky this time, but the shortcut is still in the data. Fix it anyway and compare.');
    results.hidden = false;
    results.replaceChildren(
      h('h4', { class: 'trainer-h' }, after ? 'Before and after' : 'Step 2: Stress test'),
      h('p', { class: 'trainer-step-text' }, after ? 'The same stress test, run on the retrained model.' : 'Your own drawings, with only the paper swapped.'),
      h('div', { class: 'trainer-cases' }, cells),
      h('div', { class: 'trainer-tables' }, table(before, 'Before the fix:'), after ? table(after, 'After the fix:') : null),
      h('p', { class: 'trainer-lesson', role: 'status' }, lesson),
      h('div', { class: 'btn-row', hidden: !!after }, h('button', { class: 'btn btn--wing', type: 'button', onclick: (e) => { e.currentTarget.remove(); phase = 'fix'; spin = 0; setPick(skewed); } }, 'Fix the data')));
    say(lesson);
  }

  setPick(skewed);
  return () => {
    model?.dispose();
    classes.forEach((c) => c.ex.forEach((e) => e.emb.dispose()));
    stress.forEach((t) => t.emb.dispose());
  };
}
