// Motion: the museum comes alive. Things unfold from their exhibit, are carved, gilded and lit.
// One small engine on the Web Animations API, no library. Every duration is scaled by --motion
// (0 in Calm Mode or with reduced motion), and isCalm() skips the animation entirely.
import { isCalm } from './shell.js';

export const EASE = {
  glide: 'cubic-bezier(0.22, 0.8, 0.24, 1)',    // camera-like travel
  settle: 'cubic-bezier(0.16, 1, 0.3, 1)',      // long soft landing
  unfold: 'cubic-bezier(0.65, 0, 0.18, 1.12)',  // a hinge opening, a touch past and back
  thud: 'cubic-bezier(0.3, 1.6, 0.5, 1)',
  in: 'cubic-bezier(0.55, 0, 0.75, 0.2)',
};

/** Run keyframes on an element; resolves when done. Calm: nothing moves, resolves at once. */
export function play(el, frames, opts = {}) {
  if (!el?.animate || isCalm()) return Promise.resolve();
  const a = el.animate(frames, { duration: 400, easing: EASE.settle, fill: 'none', ...opts });
  return a.finished.then(() => a, () => a);
}

/** The rectangle an element would move from: { x, y, width, height } in viewport pixels. */
export const rectOf = (el) => el.getBoundingClientRect();

/** FLIP: the element is already in its final place; animate it there from `from` (a rect or a point). */
export function flip(el, from, opts = {}) {
  const to = rectOf(el);
  const fw = from.width || 1, fh = from.height || 1;
  const sx = Math.max(0.02, fw / to.width), sy = Math.max(0.02, fh / to.height);
  const dx = (from.x + fw / 2) - (to.x + to.width / 2);
  const dy = (from.y + fh / 2) - (to.y + to.height / 2);
  return play(el, [
    { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, ...(opts.fromStyle || {}) },
    { transform: 'none', ...(opts.toStyle || {}) },
  ], { duration: 620, easing: EASE.glide, ...opts });
}

/** A glass vitrine opening out of a point on screen (where the exhibit stands), then a sheen crossing it. */
export async function unfold(el, origin) {
  if (isCalm()) return;
  const r = rectOf(el);
  const o = origin || { x: r.x + r.width, y: r.y + r.height / 2 };
  const ox = o.x - r.x, oy = o.y - r.y;
  el.style.transformOrigin = `${ox}px ${oy}px`;
  const opening = play(el, [
    { transform: 'perspective(1400px) rotateY(-24deg) scale(0.12)', opacity: 0, filter: 'brightness(1.8) blur(6px)', clipPath: `circle(6% at ${ox}px ${oy}px)` },
    { transform: 'perspective(1400px) rotateY(-8deg) scale(0.86)', opacity: 1, filter: 'brightness(1.25) blur(1px)', clipPath: `circle(70% at ${ox}px ${oy}px)`, offset: 0.55 },
    { transform: 'none', opacity: 1, filter: 'none', clipPath: `circle(150% at ${ox}px ${oy}px)` },
  ], { duration: 760, easing: EASE.unfold });
  sheen(el, 260);
  await opening;
  el.style.transformOrigin = '';
}

/** The same path run backwards: the vitrine folds back into its exhibit. */
export async function fold(el, origin) {
  if (isCalm()) return;
  const r = rectOf(el);
  const o = origin || { x: r.x + r.width, y: r.y + r.height / 2 };
  const ox = o.x - r.x, oy = o.y - r.y;
  el.style.transformOrigin = `${ox}px ${oy}px`;
  await play(el, [
    { transform: 'none', opacity: 1, clipPath: `circle(150% at ${ox}px ${oy}px)` },
    { transform: 'perspective(1400px) rotateY(-18deg) scale(0.16)', opacity: 0, filter: 'brightness(1.6) blur(4px)', clipPath: `circle(5% at ${ox}px ${oy}px)` },
  ], { duration: 440, easing: EASE.in, fill: 'forwards' });
  el.style.transformOrigin = '';
}

/** A band of light sweeps across a surface once, like a lamp catching glass. */
export function sheen(el, delay = 0) {
  if (isCalm() || !el) return;
  const s = document.createElement('span');
  s.className = 'mo-sheen';
  s.setAttribute('aria-hidden', 'true');
  el.append(s);
  play(s, [{ transform: 'translateX(-120%) skewX(-18deg)' }, { transform: 'translateX(260%) skewX(-18deg)' }],
    { duration: 1100, delay, easing: EASE.glide }).then(() => s.remove());
}

/**
 * A page of the vitrine turns: the old step leaves like a vellum leaf, the new one lands and its
 * pieces settle in one after another. dir: 1 forward, -1 back.
 */
export async function turnPage(oldEl, newEl, dir = 1, swap) {
  if (isCalm() || !oldEl || oldEl === newEl) { swap(); return; }
  await play(oldEl, [
    { transform: 'none', opacity: 1, filter: 'none' },
    { transform: `perspective(900px) translateX(${-40 * dir}px) rotateY(${14 * dir}deg)`, opacity: 0, filter: 'blur(2px) brightness(0.8)' },
  ], { duration: 200, easing: EASE.in, fill: 'forwards' });
  swap();
  oldEl.getAnimations().forEach((a) => a.cancel());
  play(newEl, [
    { transform: `perspective(900px) translateX(${48 * dir}px) rotateY(${-10 * dir}deg)`, opacity: 0, filter: 'brightness(1.3)' },
    { transform: 'none', opacity: 1, filter: 'none' },
  ], { duration: 520, easing: EASE.settle });
  settleIn([...newEl.children], 90);
}

/** Children rise into place one after another, as if set down on a shelf. */
export function settleIn(els, delay0 = 0) {
  els.slice(0, 10).forEach((el, i) => play(el, [
    { transform: 'translateY(14px)', opacity: 0 },
    { transform: 'none', opacity: 1 },
  ], { duration: 460, delay: delay0 + i * 55, easing: EASE.settle, fill: 'backwards' }));
}

/** Numbers climb to their value, like the dial of a counter. */
export function countUp(el, to, { from = 0, duration = 900, format = (n) => String(n) } = {}) {
  if (isCalm() || to === from) { el.textContent = format(to); return Promise.resolve(); }
  el.textContent = format(from);
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / duration);
      const e = 1 - Math.pow(1 - k, 4);
      el.textContent = format(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
}

/** Gold dust blooms from a point: right answers, burst relics. */
export function dust(host, x, y, { count = 18, spread = 90 } = {}) {
  if (isCalm() || !host) return;
  const box = rectOf(host);
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'mo-dust';
    p.setAttribute('aria-hidden', 'true');
    p.style.left = `${x - box.x}px`;
    p.style.top = `${y - box.y}px`;
    host.append(p);
    const a = Math.random() * Math.PI * 2;
    const d = spread * (0.35 + Math.random() * 0.65);
    const s = 0.5 + Math.random() * 0.9;
    play(p, [
      { transform: `translate(-50%, -50%) scale(${s})`, opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 24}px)) scale(0)`, opacity: 0 },
    ], { duration: 700 + Math.random() * 500, easing: EASE.glide }).then(() => p.remove());
  }
}

/** A copy of `el` flies into `target` (the passport in the header), and the target answers with a glow. */
export async function flyTo(el, target) {
  if (isCalm() || !el || !target) return;
  const from = rectOf(el), to = rectOf(target);
  if (!to.width) return;
  const ghost = el.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('mo-ghost');
  Object.assign(ghost.style, { left: `${from.x}px`, top: `${from.y}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(ghost);
  const dx = to.x + to.width / 2 - (from.x + from.width / 2);
  const dy = to.y + to.height / 2 - (from.y + from.height / 2);
  const s = Math.max(0.08, to.height / from.height);
  await play(ghost, [
    { transform: 'none', opacity: 1 },
    { transform: `translate(${dx * 0.35}px, ${dy * 0.15 - 60}px) rotate(-8deg) scale(0.7)`, opacity: 1, offset: 0.4 },
    { transform: `translate(${dx}px, ${dy}px) rotate(4deg) scale(${s})`, opacity: 0.2 },
  ], { duration: 900, easing: EASE.glide, fill: 'forwards' });
  ghost.remove();
  play(target, [
    { transform: 'scale(1)', boxShadow: '0 0 0 0 var(--lamp-soft)' },
    { transform: 'scale(1.12)', boxShadow: '0 0 0 10px var(--lamp-soft)', offset: 0.35 },
    { transform: 'scale(1)', boxShadow: '0 0 0 18px transparent' },
  ], { duration: 650, easing: EASE.thud });
}

/** A hairline crack runs through the stone, and the stone shudders once. */
export function crack(el) {
  if (!el) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'mo-crack');
  svg.setAttribute('viewBox', '0 0 30 60');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.left = `${55 + Math.random() * 25}%`;
  const j = () => (Math.random() * 6 - 3).toFixed(1);
  // a fracture from the top edge to the bottom, with one short branch
  svg.innerHTML = `<path pathLength="1" d="M14 0 L${17 + +j()} 12 L${10 + +j()} 22 L${18 + +j()} 33 L${12 + +j()} 46 L15 60"/>`
    + `<path pathLength="1" d="M${18 + +j()} 33 L26 38 L29 47"/>`;
  el.append(svg);
  if (isCalm()) return;
  [...svg.children].forEach((path, k) => play(path, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 320, delay: k * 200, easing: EASE.glide, fill: 'backwards' }));
  play(el, [
    { transform: 'translateX(0)' }, { transform: 'translateX(-7px) rotate(-0.6deg)' }, { transform: 'translateX(6px) rotate(0.4deg)' },
    { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' },
  ], { duration: 420, easing: 'ease-out' });
}

/** Gold leaf spreads from where the visitor pressed, then a check mark is engraved in. */
export function gild(el, x, y) {
  if (!el) return;
  const r = rectOf(el);
  const px = x == null ? r.width / 2 : x - r.x, py = y == null ? r.height / 2 : y - r.y;
  const mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  mark.setAttribute('class', 'mo-check');
  mark.setAttribute('viewBox', '0 0 24 24');
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = '<path pathLength="1" d="M4 12.5l5 5L20 6.5"/>';
  el.append(mark);
  if (isCalm()) return;
  // The leaf floods out from the press, then settles into the stone's own color underneath
  const leaf = document.createElement('span');
  leaf.className = 'mo-leaf';
  leaf.setAttribute('aria-hidden', 'true');
  el.prepend(leaf);
  const full = Math.hypot(r.width, r.height);
  play(leaf, [
    { clipPath: `circle(0 at ${px}px ${py}px)`, opacity: 1 },
    { clipPath: `circle(${full}px at ${px}px ${py}px)`, opacity: 1, offset: 0.55 },
    { clipPath: `circle(${full}px at ${px}px ${py}px)`, opacity: 0 },
  ], { duration: 1100, easing: EASE.settle }).then(() => leaf.remove());
  play(mark.firstChild, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, delay: 260, easing: EASE.glide, fill: 'backwards' });
  dust(el.closest('.gbp, main, body') || document.body, r.x + px, r.y + py, { count: 14, spread: 70 });
}

/* ---------- Light that follows the hand: cards tilt toward the pointer, their highlight with them ---------- */
const TILT = '[data-tilt]';
let tiltEl = null, raf = 0, last = null;
function paintTilt() {
  raf = 0;
  if (!tiltEl || !last) return;
  const r = rectOf(tiltEl);
  const nx = (last.x - r.x) / r.width - 0.5, ny = (last.y - r.y) / r.height - 0.5;
  tiltEl.style.setProperty('--tilt-x', `${(-ny * 7).toFixed(2)}deg`);
  tiltEl.style.setProperty('--tilt-y', `${(nx * 9).toFixed(2)}deg`);
  tiltEl.style.setProperty('--glint-x', `${((nx + 0.5) * 100).toFixed(1)}%`);
  tiltEl.style.setProperty('--glint-y', `${((ny + 0.5) * 100).toFixed(1)}%`);
}
function resetTilt(el) {
  if (!el) return;
  el.removeAttribute('data-tilting');
  ['--tilt-x', '--tilt-y'].forEach((p) => el.style.setProperty(p, '0deg'));
}
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('pointermove', (e) => {
    if (isCalm()) return;
    const el = e.target.closest?.(TILT);
    if (el !== tiltEl) { resetTilt(tiltEl); tiltEl = el; tiltEl?.setAttribute('data-tilting', ''); }
    last = { x: e.clientX, y: e.clientY };
    if (tiltEl && !raf) raf = requestAnimationFrame(paintTilt);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { resetTilt(tiltEl); tiltEl = null; });
}
