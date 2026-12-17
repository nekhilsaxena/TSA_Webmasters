// everything the trainer needs to get a picture into the model
import { h } from '../shell.js';

export const LIBS = [
  { name: 'TensorFlow.js', global: 'tf', url: 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js' },
  { name: 'MobileNet', global: 'mobilenet', url: 'https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js' },
  { name: 'k-nearest neighbors', global: 'knnClassifier', url: 'https://cdn.jsdelivr.net/npm/@tensorflow-models/knn-classifier@1.2.6/dist/knn-classifier.min.js' },
];
export const SIZE = 224; // MobileNet expects a 224 by 224 square

let loading = null;

function script(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.crossOrigin = 'anonymous';
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Couldn't load ${src}`));
    document.head.append(s);
  });
}

/** load TensorFlow.js, the smallest MobileNet and k-NN when we need them */
export function loadML(onStep = () => {}) {
  if (!loading) {
    loading = (async () => {
      for (const [i, lib] of LIBS.entries()) {
        onStep(`Loading ${lib.name}`, i / 5);
        if (!window[lib.global]) await script(lib.url);
      }
      onStep('Downloading the MobileNet eyes (about 2 MB)', 3 / 5);
      const net = await window.mobilenet.load({ version: 1, alpha: 0.25 });
      onStep('Warming up', 4 / 5);
      window.tf.tidy(() => net.infer(window.tf.zeros([SIZE, SIZE, 3]), true));
      onStep('Ready', 1);
      return { tf: window.tf, net, knn: window.knnClassifier };
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}

/** keep ink separate so we can change the paper without redrawing anything */
export function drawPad({ label = 'Drawing pad', onStroke = () => {}, ink: inkToken = '--walnut-deep', width = 18, alpha = 1 } = {}) {
  const view = h('canvas', { class: 'trainer-pad', width: SIZE * 2, height: SIZE * 2, role: 'img', 'aria-label': label, tabindex: '0' });
  const ink = document.createElement('canvas');
  ink.width = ink.height = SIZE * 2;
  const ic = ink.getContext('2d');
  const vc = view.getContext('2d');
  let paper = '#EFEAE0';
  let last = null;
  let strokes = 0;
  let stamp = 0; // keep counting so we know if you've tested this sketch already

  const paint = () => { vc.fillStyle = paper; vc.fillRect(0, 0, view.width, view.height); vc.drawImage(ink, 0, 0); };
  const at = (e) => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * (view.width / r.width), (e.clientY - r.top) * (view.height / r.height)]; };
  const line = (a, b) => {
    ic.strokeStyle = cssVar(inkToken, '#1C130D');
    ic.globalAlpha = alpha;
    ic.lineWidth = width; ic.lineCap = 'round'; ic.lineJoin = 'round';
    ic.beginPath(); ic.moveTo(...a); ic.lineTo(...b); ic.stroke();
    paint();
  };
  view.addEventListener('pointerdown', (e) => { e.preventDefault(); view.setPointerCapture(e.pointerId); last = at(e); line(last, last); });
  view.addEventListener('pointermove', (e) => { if (!last) return; const p = at(e); line(last, p); last = p; });
  const up = () => { if (!last) return; last = null; strokes++; stamp++; onStroke(); };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  // start in the middle so you can draw with just the arrow keys
  let cursor = [SIZE, SIZE];
  view.addEventListener('keydown', (e) => {
    const d = { ArrowUp: [0, -24], ArrowDown: [0, 24], ArrowLeft: [-24, 0], ArrowRight: [24, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = [Math.max(10, Math.min(view.width - 10, cursor[0] + d[0])), Math.max(10, Math.min(view.height - 10, cursor[1] + d[1]))];
    line(cursor, next); cursor = next; strokes++; stamp++; onStroke();
  });
  paint();

  return {
    el: view,
    get empty() { return strokes === 0; },
    get stamp() { return stamp; },
    setPaper(color) { paper = color; paint(); },
    clear() { ic.clearRect(0, 0, ink.width, ink.height); strokes = 0; cursor = [SIZE, SIZE]; paint(); },
    /** save just the strokes so we can try other backgrounds */
    takeInk() { const c = document.createElement('canvas'); c.width = c.height = SIZE; c.getContext('2d').drawImage(ink, 0, 0, SIZE, SIZE); return c; },
  };
}

export function cssVar(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** combine the ink and paper into the square the model actually sees */
export function onPaper(inkCanvas, color) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, SIZE, SIZE);
  x.drawImage(inkCanvas, 0, 0);
  return c;
}

/** start with the selfie camera unless we asked for the rear one */
export async function startCamera(facing = 'user') {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access here.');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 320 }, height: { ideal: 240 } }, audio: false });
  } catch (err) {
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    throw new Error(denied ? 'Camera permission was turned off.' : 'No camera was found.');
  }
  const front = facing === 'user';
  const video = h('video', { class: `trainer-video${front ? '' : ' trainer-video--back'}`, playsinline: true, muted: true, autoplay: true, 'aria-label': front ? 'Live camera view, mirrored' : 'Live view from the back camera' });
  video.muted = true;
  video.srcObject = stream;
  await video.play().catch(() => {});
  return { video, facing, stop: () => { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; } };
}

/** see if there's another camera to flip to */
export async function cameraCount() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length; } catch { return 0; }
}

/** crop the middle of the frame and resize it to 224 by 224 */
export function grabFrame(video) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const s = Math.min(video.videoWidth, video.videoHeight) || SIZE;
  const sx = ((video.videoWidth || SIZE) - s) / 2;
  const sy = ((video.videoHeight || SIZE) - s) / 2;
  const x = c.getContext('2d');
  x.translate(SIZE, 0); x.scale(-1, 1); // flip it to match what you saw
  x.drawImage(video, sx, sy, s, s, 0, 0, SIZE, SIZE);
  return c;
}

/** give each class a bar and update them with every guess */
export function bars(names) {
  const rows = names.map((n) => {
    const fill = h('span', { class: 'trainer-bar__fill' });
    const pct = h('span', { class: 'trainer-bar__pct' }, '0%');
    const row = h('li', { class: 'trainer-bar' }, h('span', { class: 'trainer-bar__name' }, n), h('span', { class: 'trainer-bar__track' }, fill), pct);
    return { row, fill, pct };
  });
  return {
    el: h('ul', { class: 'trainer-bars', role: 'list' }, rows.map((r) => r.row)),
    set(conf, winner) {
      rows.forEach((r, i) => {
        const p = conf[i] || 0;
        r.fill.style.width = `${Math.round(p * 100)}%`;
        r.pct.textContent = `${Math.round(p * 100)}%`;
        r.row.toggleAttribute('data-win', i === winner);
      });
    },
  };
}

/** each tick shows one of the numbers MobileNet pulled from the picture */
export function fingerprint(values) {
  const c = h('canvas', { class: 'trainer-print', width: 512, height: 48, role: 'img', 'aria-label': `The ${values.length} numbers MobileNet made from your last example` });
  const x = c.getContext('2d');
  const max = Math.max(...values, 1e-6);
  const w = c.width / values.length;
  x.fillStyle = cssVar('--gold', '#C3A050');
  values.forEach((v, i) => { const hgt = Math.max(1, (v / max) * c.height); x.fillRect(i * w, c.height - hgt, Math.max(1, w - 0.5), hgt); });
  return c;
}
