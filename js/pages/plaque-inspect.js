// The "Inspect" dialog of the Hall of Honors: orbit one plaque in 3D, engrave a name, see the upgrade path, fit upgrades.
// openInspect(id, { from, onClose })  refreshName()
import { h, isCalm, toast } from '../shell.js';
import * as A from '../achievements.js';
import { drawFace } from '../plaque-face.js';

const $ = (id) => document.getElementById(id);
const dlg = $('ph-dialog');
const canvas = $('ph-canvas');
const flat = $('ph-flat');
const dName = $('ph-d-name');
const fitBtn = $('ph-fit');
const ribbon = $('ph-ribbon');

let viewer = null;
let viewerFailed = false;
let openId = null;
let viewTier = 1;
let opener = null;
let closed = null;

// The turning plaque needs WebGL. Without it, the drawn plaque is used.
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

// Build one viewer for the dialog, and do not retry after a failure.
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

// The plaque as a flat drawing, for browsers without WebGL.
function drawFlat(st) {
  const c = flat.querySelector('canvas') || flat.appendChild(h('canvas', { role: 'img' }));
  drawFace(c, st, A.name(), viewTier, 'color');
  c.setAttribute('aria-label', `${st.def.title} plaque, ${A.TIERS[viewTier]}`);
}

// Show one tier, with a preview ribbon when it is above what has been earned.
function showTier(t, { ceremony = false } = {}) {
  const st = A.status(openId);
  viewTier = t;
  const preview = !A.preview() && t > st.tier;
  ribbon.hidden = !preview;
  ribbon.textContent = preview ? `Preview of ${A.TIERS[t].toLowerCase()}` : '';
  if (viewer) viewer.setTier(t, { ceremony }); else drawFlat(st);
  $('ph-d-tier').textContent = `${A.TIERS[t]} plaque`;
  $('ph-path').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.tier) === t)));
}

// The text panel: title, name field, upgrade path, and the step after this one.
function fillSide(st) {
  $('ph-d-title').textContent = st.def.title;
  $('ph-d-what').textContent = st.def.what;
  dName.value = A.name();
  $('ph-path').replaceChildren(...st.steps.map((step) => h('li', { 'data-done': step.done ? '' : false },
    h('button', { type: 'button', class: 'ph-step', 'data-tier': step.tier, 'aria-pressed': 'false' },
      h('span', { class: 'ph-step__swatch', 'data-tier': step.tier, 'aria-hidden': 'true' }),
      h('span', { class: 'ph-step__text' }, h('strong', {}, step.name), h('span', {}, step.done ? 'Earned' : step.text))))));
  $('ph-path').querySelectorAll('.ph-step').forEach((b) => b.addEventListener('click', () => {
    const t = Number(b.dataset.tier);
    if (t <= st.tier) { A.fit(st.id, t); refreshFit(); }
    showTier(t);
  }));
  $('ph-next').textContent = st.next ? `Next: ${st.next.name}. ${st.next.text}${st.next.progress ? ` (${st.next.progress} so far)` : ''}.` : 'Fully upgraded.';
  refreshFit();
}

function refreshFit() {
  const st = A.status(openId);
  fitBtn.hidden = !st.upgradeReady;
  if (st.upgradeReady) fitBtn.textContent = `Fit the ${A.TIERS[st.tier].toLowerCase()} upgrade`;
}

/** Only earned plaques can be inspected; undiscovered ones show their description card instead. */
export async function openInspect(id, { from = null, onClose = null } = {}) {
  const st = A.status(id);
  if (!st.earned) return false;
  openId = id; opener = from; closed = onClose;
  viewTier = st.shown;
  fillSide(st);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  const v = await ensureViewer();
  canvas.hidden = !v;
  flat.hidden = !!v;
  dlg.querySelector('.ph-dialog__controls').hidden = !v;
  if (v) v.show(st, A.name(), viewTier);
  showTier(viewTier);
  return true;
}

function close() {
  viewer?.stop();
  if (dlg.open) dlg.close();
  const id = openId;
  openId = null;
  closed?.(id);
  opener?.focus?.({ preventScroll: true });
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
  fillSide(A.status(openId));
  showTier(t, { ceremony: true });
  toast(`${A.TIERS[t]} upgrade fitted to ${st.def.title}.`);
});

let nameTimer;
dName.addEventListener('input', () => {
  A.setName(dName.value);
  clearTimeout(nameTimer);
  nameTimer = setTimeout(refreshName, 60);
});
export function refreshName() {
  if (!openId) return;
  if (dName !== document.activeElement) dName.value = A.name();
  if (viewer) viewer.setName(A.name()); else drawFlat(A.status(openId));
}
export const isOpen = () => !!openId;
