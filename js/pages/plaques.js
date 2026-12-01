// The Plaque Hall: a wall of earned, locked and secret plaques, and a 3D viewer to turn, sign and upgrade them.
import { h, isCalm, toast } from '../shell.js';
import * as A from '../achievements.js';
import { drawFace } from '../plaque-face.js';

const wall = document.getElementById('ph-wall');
const nameInput = document.getElementById('ph-name');
const dlg = document.getElementById('ph-dialog');
const canvas = document.getElementById('ph-canvas');
const flat = document.getElementById('ph-flat');
const dName = document.getElementById('ph-d-name');
const fitBtn = document.getElementById('ph-fit');
const ribbon = document.getElementById('ph-ribbon');
const $ = (id) => document.getElementById(id);

let viewer = null;       // 3D viewer, created on first open
let viewerFailed = false;
let openId = null;
let viewTier = 1;        // tier currently drawn (may be a preview)
let opener = null;

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

/* ---------- Wall ---------- */
function plaqueButton(st) {
  const tierText = st.hidden ? 'Secret plaque' : st.earned ? `${A.TIERS[st.shown]}${st.upgradeReady ? ', upgrade ready' : ''}` : (st.next?.progress || 'Not yet earned');
  const b = h('button', {
    class: 'ph-plaque', type: 'button', id: `plaque-${st.id}`, 'data-tier': st.hidden ? 'secret' : String(st.earned ? st.shown : 0),
    'aria-label': st.hidden ? `Secret plaque. Hint: ${st.def.hint}` : `${st.def.title}. ${st.earned ? `${A.TIERS[st.shown]} plaque` : 'Not yet earned'}. Open in 3D.`,
  },
  A.miniPlaque(st, { size: 'lg' }),
  h('span', { class: 'ph-plaque__title' }, st.hidden ? '? ? ?' : st.def.title),
  h('span', { class: 'ph-plaque__line' }, st.hidden ? st.def.hint : st.def.what),
  h('span', { class: 'ph-plaque__tier' }, tierText),
  st.upgradeReady ? h('span', { class: 'ph-plaque__ready', 'aria-hidden': 'true' }, 'Upgrade') : null);
  b.addEventListener('click', () => open(st.id, b));
  return b;
}

function render() {
  const all = A.list();
  const c = A.counts();
  const learn = all.filter((s) => !s.def.secret);
  const secret = all.filter((s) => s.def.secret);
  wall.replaceChildren(
    h('div', { class: 'wrap' },
      A.preview() ? h('p', { class: 'notice notice--lamp ph-preview' }, 'Preview: every plaque is shown at its top tier. Nothing is saved.') : null,
      h('p', { class: 'ph-count' }, `${c.earned} of ${c.total} plaques earned. ${c.secrets} of ${c.secretTotal} secrets found.`),
      h('h2', { class: 'ph-wall__h' }, 'Learning plaques'),
      h('ul', { class: 'ph-grid', role: 'list' }, learn.map((s) => h('li', {}, plaqueButton(s)))),
      h('h2', { class: 'ph-wall__h' }, 'Secret plaques'),
      h('p', { class: 'ph-wall__sub' }, 'Hidden around the museum and the site. The hints are all you get.'),
      h('ul', { class: 'ph-grid ph-grid--secret', role: 'list' }, secret.map((s) => h('li', {}, plaqueButton(s))))));
}

/* ---------- Viewer ---------- */
async function ensureViewer() {
  if (viewer || viewerFailed) return viewer;
  if (!hasWebGL()) { viewerFailed = true; return null; }
  try {
    const { createPlaqueViewer } = await import('../museum/plaque-viewer.js');
    viewer = createPlaqueViewer(canvas, { isCalm });
  } catch (err) {
    console.warn('3D viewer unavailable, showing the flat plaque', err);
    viewerFailed = true;
  }
  return viewer;
}

function drawFlat(st) {
  const c = flat.querySelector('canvas') || flat.appendChild(h('canvas', { role: 'img' }));
  drawFace(c, st, A.name(), viewTier, 'color');
  c.setAttribute('aria-label', `${st.hidden ? 'Secret' : st.def.title} plaque, ${A.TIERS[viewTier]}`);
  flat.dataset.tier = String(viewTier);
}

function showTier(t, { ceremony = false } = {}) {
  const st = A.status(openId);
  viewTier = t;
  const preview = !A.preview() && t > st.tier;
  ribbon.hidden = !preview;
  ribbon.textContent = preview ? `Preview of ${A.TIERS[t].toLowerCase()}` : '';
  if (viewer) viewer.setTier(t, { ceremony }); else drawFlat(st);
  $('ph-d-tier').textContent = st.hidden ? 'Secret plaque' : st.earned ? `${A.TIERS[t]} plaque` : 'Not yet earned';
  $('ph-path').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.tier) === t)));
}

function fillSide(st) {
  $('ph-d-title').textContent = st.hidden ? '? ? ?' : st.def.title;
  $('ph-d-what').textContent = st.hidden ? `Hint: ${st.def.hint}` : st.def.what;
  dName.value = A.name();
  $('ph-path').replaceChildren(...st.steps.map((step) => h('li', { 'data-done': step.done ? '' : false },
    h('button', { type: 'button', class: 'ph-step', 'data-tier': step.tier, 'aria-pressed': 'false', disabled: st.hidden },
      h('span', { class: 'ph-step__swatch', 'data-tier': step.tier, 'aria-hidden': 'true' }),
      h('span', { class: 'ph-step__text' }, h('strong', {}, step.name), h('span', {}, step.done ? 'Earned' : st.hidden ? 'Find the plaque first' : step.text))))));
  $('ph-path').querySelectorAll('.ph-step').forEach((b) => b.addEventListener('click', () => {
    const t = Number(b.dataset.tier);
    if (t <= st.tier && st.earned) { A.fit(st.id, t); refreshFit(); }
    showTier(t);
  }));
  $('ph-next').textContent = st.next ? `Next: ${st.next.name}. ${st.next.text}${st.next.progress ? ` (${st.next.progress} so far)` : ''}.` : 'Fully upgraded. This plaque is marble with a gold inlay.';
  refreshFit();
}

function refreshFit() {
  const st = A.status(openId);
  fitBtn.hidden = !st.upgradeReady;
  if (st.upgradeReady) fitBtn.textContent = `Fit the ${A.TIERS[st.tier].toLowerCase()} upgrade`;
}

async function open(id, from) {
  openId = id;
  opener = from;
  const st = A.status(id);
  viewTier = st.earned ? st.shown : 1;
  fillSide(st);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  history.replaceState(null, '', `#${id}`);
  const v = await ensureViewer();
  canvas.hidden = !v;
  flat.hidden = !!v;
  dlg.querySelector('.ph-dialog__controls').hidden = !v;
  if (v) v.show(st, A.name(), viewTier);
  showTier(viewTier);
}

function close() {
  viewer?.stop();
  if (dlg.open) dlg.close();
  history.replaceState(null, '', location.pathname + location.search);
  openId = null;
  render();
  (opener && document.getElementById(opener.id))?.focus();
}

dlg.addEventListener('close', () => { if (openId) close(); });
$('ph-close').addEventListener('click', close);
dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
dlg.querySelector('.ph-dialog__controls').addEventListener('click', (e) => {
  const b = e.target.closest('[data-view]');
  if (!b || !viewer) return;
  const v = b.dataset.view;
  if (v === 'left') viewer.rotate(-1);
  if (v === 'right') viewer.rotate(1);
  if (v === 'in') viewer.zoom(1);
  if (v === 'out') viewer.zoom(-1);
  if (v === 'reset') viewer.reset();
});
fitBtn.addEventListener('click', () => {
  const st = A.status(openId);
  const t = A.fit(openId, st.tier);
  showTier(t, { ceremony: true });
  refreshFit();
  fillSide(A.status(openId));
  showTier(t);
  toast(`${A.TIERS[t]} upgrade fitted to ${st.def.title}.`);
});

/* ---------- Engraving ---------- */
let nameTimer;
function engrave(v, source) {
  A.setName(v);
  if (source !== nameInput) nameInput.value = A.name();
  if (source !== dName) dName.value = A.name();
  clearTimeout(nameTimer);
  nameTimer = setTimeout(() => {
    if (!openId) return;
    if (viewer) viewer.setName(A.name()); else drawFlat(A.status(openId));
  }, 60);
}
nameInput.value = A.name();
nameInput.addEventListener('input', () => engrave(nameInput.value, nameInput));
dName.addEventListener('input', () => engrave(dName.value, dName));
document.getElementById('ph-name-form').addEventListener('submit', (e) => e.preventDefault());

/* ---------- Start ---------- */
A.onChange(() => { if (!openId) render(); });
render();
document.fonts?.ready.then(() => { if (openId && viewer) viewer.setName(A.name()); });
const hash = decodeURIComponent(location.hash.slice(1));
if (hash && A.DEFS.some((d) => d.id === hash)) open(hash, document.getElementById(`plaque-${hash}`));
