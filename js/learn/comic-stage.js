// One comic panel on the big stage: the layered art (SVG), then the words as real text on top of it.
// buildPage(panel, i, n, c, uid) returns the page element; layoutWords(page) places the caption and
// bubbles over the art with tails pointing at each speaker, or under the art when they don't fit.
import { h } from '../shell.js';
import { drawScene, W, H } from './comic-scenes.js?v=20261216-1'; // ?v= matches LEARN_V in panel.js
import { drawPerson } from './comic-cast.js?v=20261216-1';

export const NAMES = { maya: 'Maya', leo: 'Leo', bot: 'Chatbot', teacher: 'Teacher', parent: 'Mom' };
const HEAD_Y = { maya: 318, leo: 314, teacher: 298, parent: 302, bot: 318 };
const HEAD_TOP = { bot: 70 };   // from the head's centre up to its top (the antenna stays out of the way)
const CLOSE = 1.32;             // how much nearer a close shot stands
const sideOf = (m, k, n) => (m.side === 'left' || m.side === 'right' ? m.side : n === 1 ? 'center' : k ? 'right' : 'left');

/** Where each actor stands, in stage units, after the shot's zoom. */
export function placeCast(p) {
  const cast = (p.cast || []).slice(0, 3);
  const base = { left: 205, center: 400, right: 595 };
  const groups = {};
  cast.forEach((m, k) => (groups[sideOf(m, k, cast.length)] ??= []).push(k));
  const z = p.shot === 'close' ? CLOSE : 1;
  const out = [];
  for (const [side, ks] of Object.entries(groups)) {
    ks.forEach((k, j) => {
      const m = cast[k];
      const x = base[side] + (j - (ks.length - 1) / 2) * 150 * (side === 'left' ? 1 : -1);
      const y = HEAD_Y[m.who] ?? 300;
      out[k] = { m, side, x, y, sx: 400 + (x - 400) * z, top: H + (y - (HEAD_TOP[m.who] ?? 52) - H) * z };
    });
  }
  return out;
}

/** The art alone: defs, three scenery layers and the cast. Used for the stage and the filmstrip. */
export function drawArt(p, c, id) {
  const ids = { shade: `${id}-sh`, vfade: `${id}-vf`, floor: `${id}-fl`, sky: `${id}-sk`, glow: `${id}-gl`, vig: `${id}-vg` };
  const sc = drawScene(p.scene, c, ids);
  const actors = placeCast(p).map((a) => `<g class="cx-actor" data-side="${a.side}">${drawPerson({ ...a.m, side: a.side === 'center' ? 'left' : a.side }, a.x, a.y, c, ids)}</g>`).join('');
  const z = p.shot === 'close' ? CLOSE : 1;
  const zoom = (k) => (k === 1 ? '' : ` transform="translate(${400 * (1 - k)} ${H * (1 - k)}) scale(${k})"`);
  return `<svg class="cx-art" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">
    <defs>
      <linearGradient id="${ids.shade}" x1="0" x2="1"><stop offset="0" stop-color="${c.ink}" stop-opacity="0.24"/><stop offset="0.3" stop-color="${c.ink}" stop-opacity="0.24"/><stop offset="0.3" stop-color="${c.ink}" stop-opacity="0"/></linearGradient>
      <linearGradient id="${ids.vfade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.paper}" stop-opacity="0.18"/><stop offset="1" stop-color="${c.ink}" stop-opacity="0.16"/></linearGradient>
      <linearGradient id="${ids.floor}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.ink}" stop-opacity="0.22"/><stop offset="1" stop-color="${c.ink}" stop-opacity="0"/></linearGradient>
      <linearGradient id="${ids.sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky}"/><stop offset="1" stop-color="${c.cloud}"/></linearGradient>
      <radialGradient id="${ids.glow}" cx="0.82" cy="0.62" r="0.6"><stop offset="0" stop-color="${c.lamp}" stop-opacity="0.9"/><stop offset="1" stop-color="${c.lamp}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${ids.vig}" cx="0.5" cy="0.45" r="0.75"><stop offset="0.6" stop-color="${c.ink}" stop-opacity="0"/><stop offset="1" stop-color="${c.ink}" stop-opacity="0.32"/></radialGradient>
    </defs>
    <g${zoom(z === 1 ? 1 : 1.12)}><g class="cx-bg">${sc.bg}<rect x="-40" y="-20" width="${W + 80}" height="${H + 40}" fill="${c.paper}" opacity="0.14"/></g><g class="cx-mid">${sc.mid}</g></g>
    <g${zoom(z)}>${actors}</g>
    <g${zoom(z === 1 ? 1 : 1.12)}><g class="cx-fg">${sc.fg}</g></g>
    <rect width="${W}" height="${H}" fill="url(#${ids.vig})" pointer-events="none"/>
  </svg>`;
}

/** A full page: art, a layer for tails, the words, and a text description for screen readers. */
export function buildPage(p, i, n, c, uid, desc) {
  const cast = placeCast(p);
  const words = h('div', { class: 'cx-words' },
    p.caption ? h('p', { class: 'cx-cap' }, p.caption) : null,
    (p.say || []).map((s) => {
      const a = cast.find((x) => x.m.who === s.who);
      return h('p', { class: `cx-bubble${s.kind === 'thought' ? ' cx-bubble--thought' : ''}`, 'data-side': a ? a.side : 'center', 'data-who': s.who },
        h('span', { class: 'cx-who' }, `${NAMES[s.who] || s.who}: `), s.text);
    }));
  const page = h('div', { class: 'cx-page', role: 'group', 'aria-roledescription': 'panel', 'aria-label': `Panel ${i + 1} of ${n}` },
    h('div', { class: 'cx-art-wrap', html: drawArt(p, c, `${uid}-p${i}`) }),
    h('div', { class: 'cx-sr' }, desc),
    words);
  page.cxCast = cast;
  page.cxSay = p.say || [];
  return page;
}

/** Place the words over the art; if anything would cover a face, set them under the art instead. */
export function layoutWords(page, c) {
  const art = page.querySelector('.cx-art');
  const words = page.querySelector('.cx-words');
  page.querySelectorAll('.cx-tails').forEach((t) => t.remove());
  page.classList.remove('cx-page--below');
  const w = art.clientWidth;
  if (!w) return;
  const k = w / W;
  const hp = w * (H / W);
  const below = () => { page.classList.add('cx-page--below'); words.querySelectorAll('[style]').forEach((e) => e.removeAttribute('style')); };
  if (w < 540) return below();

  const pad = Math.max(10, w * 0.022);
  const gap = Math.max(8, w * 0.014);
  const boxes = [];
  const cap = words.querySelector('.cx-cap');
  if (cap) {
    Object.assign(cap.style, { left: `${pad}px`, top: `${pad}px`, maxWidth: `${w * 0.44}px` });
    boxes.push({ x: pad, y: pad, w: cap.offsetWidth, h: cap.offsetHeight });
  }
  const tails = [];
  const bubbles = [...words.querySelectorAll('.cx-bubble')];
  // Lowest free y for a box at x: slide it under anything it would overlap.
  const drop = (x, y, bw, bh) => {
    for (let moved = true; moved;) {
      moved = false;
      for (const o of boxes) if (x < o.x + o.w + gap && o.x < x + bw + gap && y < o.y + o.h + gap && y + bh + gap > o.y) { y = o.y + o.h + gap; moved = true; }
    }
    return y;
  };
  let prev = null;
  const placed = [];
  for (const [j, b] of bubbles.entries()) {
    const a = page.cxCast.find((x) => x.m.who === b.dataset.who);
    b.style.maxWidth = `${w * (bubbles.length === 1 ? 0.5 : 0.4)}px`;
    b.style.left = '0px'; b.style.top = '0px';
    const bw = b.offsetWidth, bh = b.offsetHeight;
    const ax = a ? a.sx * k : w / 2;
    const lean = a?.side === 'left' ? 0.08 : a?.side === 'right' ? -0.08 : 0;
    const clampX = (x) => Math.max(pad, Math.min(w - pad - bw, x));
    const want = clampX(ax + lean * w - bw / 2);
    // Try the natural spot, then spots beside whatever is in the way, as long as the tail still reaches.
    const xs = [want, ...boxes.flatMap((o) => [o.x + o.w + gap, o.x - gap - bw])].map(clampX)
      .filter((x) => Math.abs(x + bw / 2 - ax) <= w * 0.3 || x === want);
    let best = null;
    for (const x of xs) {
      // Reading order: a bubble left of the last one must sit clearly lower than it.
      const floorY = !prev ? pad : (x + bw / 2 < prev.x + prev.w / 2 ? prev.y + prev.h * 0.7 : prev.y + 6);
      const y = drop(x, Math.max(pad, floorY), bw, bh);
      if (!best || y < best.y - 2 || (Math.abs(y - best.y) <= 2 && Math.abs(x - want) < Math.abs(best.x - want))) best = { x, y };
    }
    const { x, y } = best;
    const tipY = a ? a.top * k - 6 : hp;
    if (y + bh + 16 > tipY) return below();
    Object.assign(b.style, { left: `${x}px`, top: `${y}px` });
    prev = { x, y, w: bw, h: bh, a, ax, tipY, j, thought: b.classList.contains('cx-bubble--thought') };
    boxes.push(prev);
    placed.push(prev);
  }
  // Tails: to the speaker's head, or, when the same speaker talks again just below, a short link to that bubble.
  for (const [q, p] of placed.entries()) {
    if (!p.a) continue;
    const next = placed.slice(q + 1).find((o) => o.a === p.a && o.x < p.x + p.w && p.x < o.x + o.w);
    if (next) tails.push(tail(p, Math.max(p.x, next.x) / 2 + Math.min(p.x + p.w, next.x + next.w) / 2, next.y + 4, true));
    else tails.push(tail(p, p.ax + (p.a.side === 'right' ? -10 : 10) * k, p.tipY));
  }
  const svg = (cls, part) => `<svg class="${cls}" width="${w}" height="${hp}" viewBox="0 0 ${w} ${hp}" aria-hidden="true">${tails.map((t) => t[part]).join('')}</svg>`;
  words.insertAdjacentHTML('afterbegin', svg('cx-tails', 0) + svg('cx-tails cx-tails--seam', 1));
}

// A speech tail is a wedge from the bubble's bottom edge toward the speaker's head. It is drawn under the
// bubbles; a small seam patch over them hides the bubble border where the two meet, so they read as one shape.
// Returns [tail, seam].
function tail(p, tx, ty, link = false) {
  const bottom = p.y + p.h - 1.5;
  const bx = link ? tx : Math.max(p.x + 26, Math.min(p.x + p.w - 26, p.x + p.w / 2 + (tx - (p.x + p.w / 2)) * 0.5));
  const half = link ? 9 : 11;
  const g = (inner) => `<g class="cx-tail" data-for="${p.j}">${inner}</g>`;
  if (p.thought && !link) {
    return [g([0.35, 0.65, 0.9].map((t, q) => `<circle cx="${bx + (tx - bx) * t}" cy="${bottom + (ty - bottom) * t}" r="${7 - q * 2}"/>`).join('')), ''];
  }
  const T = [tx, ty];
  const L = [bx - half, bottom], R = [bx + half, bottom];
  const up = (q, d) => [q[0] + (q[0] - T[0]) * (d / (ty - bottom)), q[1] - d];
  const [Li, Ri] = [[L[0] + 2.5, L[1]], [R[0] - 2.5, R[1]]];
  const seam = (d) => `M${up(Li, d)} L${up(Ri, d)} L${up(Ri, -3)} L${up(Li, -3)} Z`;
  return [g(`<path class="cx-tail__fill" d="M${up(L, 3)} L${up(R, 3)} L${T} Z"/><path class="cx-tail__line" d="M${L} L${T} L${R}"/>`),
    g(`<path class="cx-tail__fill" d="${seam(3)}"/>`)];
}
