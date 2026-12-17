// One comic panel's words over the 3D stage: buildPage(panel, i, n, uid, desc, heads) returns the page;
// layoutWords(page, width) places the caption and bubbles over the picture with tails pointing at each
// speaker's head (projected from 3D by js/learn/dig/stage.js), or under the picture when they don't fit.
import { h } from '../shell.js';
import { CREW, castOf } from './dig/rules.js?v=20261217-1'; // ?v= matches LEARN_V in panel.js

const W = 800, H = 500; // stage units: the 16:10 picture (dig/stage.js heads())

/** Each cast member with its head-top on the picture: { m, side, sx, top }. heads come from stage.heads(), in cast order. */
function placeCast(p, heads) {
  return castOf(p).map((m, k) => {
    const hd = heads[k] || { sx: W / 2, top: H / 2 };
    const side = ['left', 'center', 'right'].includes(m.mark) ? m.mark : hd.sx < W / 2 ? 'left' : 'right';
    return { m, side, sx: hd.sx, top: hd.top };
  });
}

/** A full page: a spacer the size of the picture, the words, and a text description for screen readers. */
export function buildPage(p, i, n, uid, desc, heads = []) {
  const cast = placeCast(p, heads);
  const words = h('div', { class: 'cx-words' },
    p.caption ? h('p', { class: 'cx-cap' }, p.caption) : null,
    (p.say || []).map((s) => {
      const a = cast.find((x) => x.m.who === s.who);
      return h('p', { class: `cx-bubble${s.kind === 'thought' ? ' cx-bubble--thought' : ''}`, 'data-side': a ? a.side : 'center', 'data-who': s.who },
        h('span', { class: 'cx-who' }, `${CREW[s.who] || s.who}: `), s.text);
    }));
  const page = h('div', { class: 'cx-page', role: 'group', 'aria-roledescription': 'panel', 'aria-label': `Panel ${i + 1} of ${n}` },
    h('div', { class: 'cx-art-wrap', 'aria-hidden': 'true' }),
    h('div', { class: 'cx-sr' }, desc),
    words);
  page.cxCast = cast;
  return page;
}

/** Place the words over the art; if anything would cover a face, set them under the art instead. */
export function layoutWords(page, width) {
  const words = page.querySelector('.cx-words');
  page.querySelectorAll('.cx-tails').forEach((t) => t.remove());
  page.classList.remove('cx-page--below');
  const w = width;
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
