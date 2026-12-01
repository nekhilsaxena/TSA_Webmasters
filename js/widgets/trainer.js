// Trainer: teach a real image classifier in the browser (Lab L.1 and L.2).
// Camera or drawing pad -> MobileNet turns each picture into 256 numbers -> k-nearest neighbors votes.
// config: { station, task, classes: [{ name }], maxClasses, minExamples, testTarget, mode: "bias", scenario }
import { h } from '../shell.js';
import * as L from './trainer-lab.js';
import mountBias from './trainer-bias.js';

export const PRIVACY = 'Everything stays on this device. Nothing is uploaded.';

export function ensureCss() {
  if (document.querySelector('link[data-trainer-css]')) return;
  document.head.append(h('link', { rel: 'stylesheet', href: new URL('../../css/widgets/trainer.css', import.meta.url).href, 'data-trainer-css': '' }));
}

/** Shared load bar. Resolves to the ML kit, or keeps offering "Try again". */
export function loader(onReady) {
  const bar = h('progress', { class: 'trainer-load__bar', max: 100, value: 0, 'aria-label': 'Loading the model' });
  const text = h('p', { class: 'trainer-load__text', role: 'status' }, 'Getting the model ready');
  const el = h('div', { class: 'trainer-load' }, text, bar);
  const go = () => L.loadML((t, p) => { text.textContent = `${t}…`; bar.value = Math.round(p * 100); })
    .then((ml) => { text.textContent = 'Model ready. It runs on this device.'; bar.value = 100; el.dataset.ready = ''; onReady(ml); })
    .catch((err) => {
      console.warn(err);
      text.textContent = "The model couldn't load. Check the internet connection, then try again.";
      el.append(h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: (e) => { e.currentTarget.remove(); go(); } }, 'Try again'));
    });
  go();
  return el;
}

export function embed(ml, canvas) { return ml.tf.tidy(() => ml.net.infer(canvas, true)); }

export function announceTrain(station, examples) {
  window.dispatchEvent(new CustomEvent('glassbox:train', { detail: { station, examples } }));
}

export default function mount(el, config, ctx) {
  ensureCss();
  if (config.mode === 'bias') return mountBias(el, config, ctx);

  const minEx = config.minExamples || 5;
  const testTarget = config.testTarget || 5;
  const maxClasses = Math.min(3, config.maxClasses || 3);
  // Default names fit the input: hand signs for the camera, simple shapes for the drawing pad
  const camNames = (config.classes?.length ? config.classes : [{ name: 'Thumbs up' }, { name: 'Thumbs down' }]).map((c) => c.name);
  const drawNames = (config.drawClasses?.length ? config.drawClasses : [{ name: 'Circle' }, { name: 'Triangle' }, { name: 'Square' }]).map((c) => c.name);
  const defaultName = (i, mode) => (mode === 'draw' ? drawNames : camNames)[i] || `Class ${i + 1}`;
  const classes = camNames.slice(0, Math.max(2, Math.min(maxClasses, camNames.length))).map((_, i) => ({ name: defaultName(i, 'cam'), ex: [], renamed: false }));

  let ml = null; let cam = null; let source = null; let classifier = null;
  let trainedOn = 0; let tests = 0; let finished = false; let alive = true; let loop = 0; let lastSaid = ''; let lastTested = -1;

  const status = h('p', { class: 'gbp-sr', role: 'status' });
  const say = (t) => { status.textContent = t; };
  const pad = L.drawPad({ label: 'Drawing pad. Draw with a mouse, finger or the arrow keys.' });
  const viewer = h('div', { class: 'trainer-viewer' });
  const camNote = h('p', { class: 'trainer-note', role: 'status' });
  const sourceBtns = h('div', { class: 'btn-row trainer-sources' },
    h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: useCamera }, 'Use my camera'),
    h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => useDraw() }, 'Draw instead'));
  const clearBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', hidden: true, onclick: () => pad.clear() }, 'Clear the pad');
  const testDrawBtn = h('button', { class: 'btn btn--wing btn--small', type: 'button', hidden: true, onclick: testDrawing }, 'Test this drawing');

  const list = h('ol', { class: 'trainer-classes', role: 'list' });
  const addClassBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: addClass }, 'Add a third class');
  const trainBtn = h('button', { class: 'btn btn--wing', type: 'button', disabled: true, onclick: train }, 'Train the model');
  const trainNote = h('p', { class: 'trainer-note' }, `Give every class at least ${minEx} examples.`);
  const meter = L.bars(classes.map((c) => c.name));
  const said = h('p', { class: 'trainer-said', 'aria-hidden': 'true' });
  const testCount = h('p', { class: 'trainer-note' });
  const testHow = h('p', { class: 'trainer-note' });
  const testBox = h('section', { class: 'trainer-test', hidden: true, 'aria-label': 'Test your model' },
    h('h4', { class: 'trainer-h' }, 'Test it'), testHow,
    said, meter.el, testCount);
  const explain = h('section', { class: 'trainer-explain', hidden: true });
  const doneBtn = h('button', { class: 'btn btn--ghost', type: 'button', disabled: true, onclick: () => finish() }, "I'm done exploring");

  const root = h('div', { class: 'trainer', 'data-calm': ctx.calm ? '' : null },
    config.task ? h('p', { class: 'trainer-task' }, config.task) : null,
    h('p', { class: 'trainer-privacy' }, PRIVACY),
    loader((kit) => { ml = kit; sync(); }),
    h('div', { class: 'trainer-bench' },
      h('div', { class: 'trainer-eye' }, viewer, h('div', { class: 'btn-row' }, testDrawBtn, clearBtn), sourceBtns, camNote),
      h('div', { class: 'trainer-side' }, h('h4', { class: 'trainer-h' }, 'Your classes'), list, addClassBtn)),
    h('div', { class: 'trainer-trainrow' }, trainBtn, trainNote),
    testBox, explain, h('div', { class: 'btn-row' }, doneBtn), status);

  viewer.append(h('p', { class: 'trainer-viewer__hint' }, 'Pick how to show the model examples.'));
  classes.forEach(renderClass);
  sync();
  el.replaceChildren(root);

  async function useCamera(facing) {
    facing = typeof facing === 'string' ? facing : 'user'; // the selfie camera first; Flip swaps to the back one
    camNote.textContent = 'Asking for the camera…';
    if (cam && cam.facing !== facing) { cam.stop(); cam = null; } // phones can't open both cameras at once
    try {
      const c = await L.startCamera(facing);
      if (!alive) { c.stop(); return; }
      cam?.stop(); cam = c; source = 'cam';
      viewer.replaceChildren(c.video); clearBtn.hidden = true;
      camNote.textContent = 'Camera on. Hold a class button to record examples.';
      const flip = h('button', { class: 'btn btn--ghost btn--small', type: 'button', hidden: true, onclick: () => useCamera(c.facing === 'user' ? 'environment' : 'user') }, 'Flip camera');
      sourceBtns.replaceChildren(h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => useDraw() }, 'Draw instead'), flip);
      L.cameraCount().then((n) => { flip.hidden = n < 2; });
      relabel(); runLoop();
    } catch (err) {
      useDraw(`${err.message} You can draw instead.`);
    }
  }

  function useDraw(note = '') {
    cam?.stop(); cam = null; source = 'draw'; cancelAnimationFrame(loop);
    viewer.replaceChildren(pad.el); clearBtn.hidden = false;
    camNote.textContent = note || 'Draw an example, then add it to a class.';
    sourceBtns.replaceChildren(h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: useCamera }, 'Use my camera'));
    relabel();
    if (note) say(note);
  }

  /** Swap untouched, empty classes to names that suit the input, then redraw the rows and bars */
  function relabel() {
    classes.forEach((c, i) => { if (!c.renamed && !c.ex.length) c.name = defaultName(i, source); });
    classes.forEach(renderClass);
    [...meter.el.children].forEach((row, i) => row.querySelector('.trainer-bar__name')?.replaceChildren(classes[i]?.name || ''));
    sync();
  }

  function renderClass(c, i) {
    const name = h('input', { class: 'trainer-name', type: 'text', value: c.name, maxlength: 24, 'aria-label': `Name of class ${i + 1}` });
    name.addEventListener('input', () => { c.renamed = true; c.name = name.value.trim() || `Class ${i + 1}`; c.paint(); meter.el.children[i]?.querySelector('.trainer-bar__name')?.replaceChildren(c.name); });
    const count = h('span', { class: 'trainer-count' });
    const thumbs = h('div', { class: 'trainer-thumbs', 'aria-hidden': 'true' });
    const add = h('button', { class: 'btn btn--ghost btn--small trainer-add', type: 'button', disabled: !source || !ml });
    c.paint = () => {
      count.textContent = `${c.ex.length} ${c.ex.length === 1 ? 'example' : 'examples'}`;
      thumbs.replaceChildren(...c.ex.slice(-8).map((e) => e.thumb));
      add.textContent = source === 'cam' ? `Hold to record ${c.name}` : `Add drawing to ${c.name}`;
      add.disabled = !source || !ml;
    };
    if (source === 'cam') holdToRecord(add, c); else add.addEventListener('click', () => addDrawing(c));
    const row = h('li', { class: 'trainer-class' }, h('div', { class: 'trainer-class__top' }, name, count), thumbs, add);
    c.row?.replaceWith(row); c.row = row;
    if (!row.isConnected) list.append(row);
    c.paint();
  }

  function holdToRecord(btn, c) {
    let timer = 0;
    const start = () => { if (timer || !cam || !ml) return; capture(c); timer = setInterval(() => capture(c), 120); btn.dataset.recording = ''; };
    const stop = () => { if (!timer) return; clearInterval(timer); timer = 0; delete btn.dataset.recording; say(`${c.name} has ${c.ex.length} examples.`); };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); start(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => btn.addEventListener(t, stop));
    btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
    btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stop(); });
    btn.addEventListener('blur', stop);
  }

  function capture(c) {
    if (c.ex.length >= 80) return;
    const frame = L.grabFrame(cam.video);
    keep(c, frame);
  }

  function addDrawing(c) {
    if (pad.empty) { say('Draw something on the pad first.'); camNote.textContent = 'Draw something on the pad first.'; return; }
    keep(c, L.onPaper(pad.takeInk(), L.cssVar('--paper-lift', '#EFEAE0')));
    pad.clear();
    say(`Added to ${c.name}. ${c.ex.length} examples.`);
  }

  function keep(c, canvas) {
    const thumb = h('canvas', { class: 'trainer-thumb', width: 48, height: 48 });
    thumb.getContext('2d').drawImage(canvas, 0, 0, 48, 48);
    c.ex.push({ emb: embed(ml, canvas), thumb });
    c.paint(); sync();
  }

  function addClass() {
    if (classes.length >= maxClasses) return;
    const c = { name: defaultName(classes.length, source), ex: [], renamed: false };
    classes.push(c); renderClass(c, classes.length - 1);
    const m = L.bars(classes.map((x) => x.name)); meter.el.replaceWith(m.el); Object.assign(meter, m);
    classifier = null; testBox.hidden = true; sync();
  }

  function sync() {
    classes.forEach((c) => c.paint?.());
    addClassBtn.hidden = classes.length >= maxClasses || !!classifier;
    const total = classes.reduce((n, c) => n + c.ex.length, 0);
    const ready = ml && classes.every((c) => c.ex.length >= minEx);
    trainBtn.disabled = !ready;
    if (classifier && total > trainedOn) trainNote.textContent = `${total - trainedOn} new examples. Train again to use them.`;
    else if (!classifier) trainNote.textContent = ready ? `Ready: ${total} examples.` : `Give every class at least ${minEx} examples.`;
    doneBtn.disabled = !classifier || finished;
    testDrawBtn.hidden = !(classifier && source === 'draw');
    testHow.textContent = source === 'cam' ? 'Show the camera something new. The bars move as the model decides.' : 'Draw a fresh picture, then press "Test this drawing".';
  }

  function train() {
    const t0 = performance.now();
    classifier?.dispose();
    classifier = ml.knn.create();
    classes.forEach((c, i) => c.ex.forEach((e) => classifier.addExample(e.emb, i)));
    trainedOn = classes.reduce((n, c) => n + c.ex.length, 0);
    const ms = Math.max(1, Math.round(performance.now() - t0));
    trainNote.textContent = `Trained. It learned from ${trainedOn} examples in ${ms} ms.`;
    say(`Trained on ${trainedOn} examples. Now test it.`);
    announceTrain(config.station, trainedOn);
    testBox.hidden = false;
    explain.hidden = false;
    explain.replaceChildren(...explainer(trainedOn, classes, kFor()));
    sync();
  }

  async function testDrawing() {
    if (pad.empty || pad.stamp === lastTested) {
      const t = pad.empty ? 'Draw something first, then test it.' : 'Draw something new, then test it.';
      camNote.textContent = t; say(t); return;
    }
    lastTested = pad.stamp;
    camNote.textContent = 'Clear the pad and draw another to test again.';
    await predict(pad.takeInk());
    countTest();
  }

  const kFor = () => Math.min(5, trainedOn);

  async function predict(input) {
    if (!classifier || !ml) return;
    const isVideo = input.tagName === 'VIDEO';
    const canvas = isVideo ? L.grabFrame(input) : L.onPaper(input, L.cssVar('--paper-lift', '#EFEAE0'));
    const x = embed(ml, canvas);
    try {
      const r = await classifier.predictClass(x, kFor());
      const conf = classes.map((_, i) => r.confidences[i] || 0);
      const win = Number(r.label);
      meter.set(conf, win);
      said.textContent = `Model says: ${classes[win]?.name}`;
      if (classes[win]?.name !== lastSaid) { lastSaid = classes[win]?.name; say(`Model says ${lastSaid}, ${Math.round(conf[win] * 100)} percent.`); }
    } finally { x.dispose(); }
  }

  function countTest() {
    tests++;
    testCount.textContent = tests >= testTarget ? `${tests} tests. Keep going, or press "I'm done exploring".` : `Tests so far: ${tests} of ${testTarget}`;
    if (tests >= testTarget) finish();
  }

  function runLoop() {
    let lastTick = 0; let lastCount = 0;
    const step = async (t) => {
      if (!alive || !cam) return;
      if (classifier && t - lastTick > (ctx.calm ? 400 : 150)) {
        lastTick = t;
        await predict(cam.video);
        if (t - lastCount > 1000) { lastCount = t; countTest(); }
      }
      loop = requestAnimationFrame(step);
    };
    loop = requestAnimationFrame(step);
  }

  function finish() {
    if (finished) return;
    finished = true; sync();
    ctx.complete({ success: true, score: Math.min(tests, testTarget), total: testTarget });
  }

  const stopAll = () => { cam?.stop(); cam = null; cancelAnimationFrame(loop); };
  window.addEventListener('glassbox:close', stopAll);
  return () => {
    alive = false; stopAll();
    window.removeEventListener('glassbox:close', stopAll);
    classifier?.dispose();
    classes.forEach((c) => c.ex.forEach((e) => e.emb.dispose()));
  };
}

/** "What just happened", in three steps, with the real numbers from the last example */
export function explainer(n, classes, k) {
  const last = classes.flatMap((c) => c.ex).at(-1);
  const values = last ? Array.from(last.emb.dataSync()).slice(0, 128) : [];
  return [
    h('h4', { class: 'trainer-h' }, 'What just happened'),
    h('ol', { class: 'trainer-steps' },
      h('li', {}, h('strong', {}, 'Each picture became numbers. '), `MobileNet, a network that already learned from over a million photos, turned each of your ${n} examples into a list of 256 numbers. Here are the first 128 from your last example:`,
        values.length ? L.fingerprint(values) : null),
      h('li', {}, h('strong', {}, 'Training stored them. '), 'k-nearest neighbors saves every list with its label. Nothing gets rewritten, so training takes milliseconds.'),
      h('li', {}, h('strong', {}, 'Testing is a vote. '), `A new picture becomes 256 numbers too. The ${k} stored lists closest to it vote, and the bars show the vote.`)),
    h('p', { class: 'trainer-note' }, 'Reusing a model that already knows how to see, and teaching only the last step, is called transfer learning.'),
  ];
}
