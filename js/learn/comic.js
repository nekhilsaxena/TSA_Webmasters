// Comic tab: a short strip drawn in SVG from data. Scenes, cast and speech bubbles are all drawn here.
// Colors come from the --cm-* tokens in css/tokens.css (read once), plus the wing color.
import { h } from '../shell.js';
import { drawScene } from './comic-scenes.js?v=20261215-2'; // ?v= matches LEARN_V in panel.js
import { drawPerson } from './comic-cast.js?v=20261215-2';

const W = 300;
const H = 300;
const NAMES = { maya: 'Maya', leo: 'Leo', bot: 'the chatbot', teacher: 'the teacher', parent: 'Mom' };
const SAYS = { maya: 'Maya', leo: 'Leo', bot: 'Chatbot', teacher: 'Teacher', parent: 'Mom' };
const SCENES = { classroom: 'A classroom', bedroom: 'A bedroom at night', library: 'The library', lab: 'A science lab', courtroom: 'A courtroom', phone: 'A phone screen', kitchen: 'A kitchen', museum: 'A museum gallery' };
const MOOD_WORDS = { happy: 'looks happy', confused: 'looks confused', thinking: 'is thinking', surprised: 'looks surprised', worried: 'looks worried', proud: 'looks proud' };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Colors: tokens read once from the live stylesheet ---------- */
function palette(el) {
  const cs = getComputedStyle(el);
  const cache = {};
  return new Proxy(cache, { get: (o, k) => (o[k] ??= (cs.getPropertyValue(k === 'wing' ? '--wing' : `--cm-${k}`).trim() || '#777')) });
}

/* ---------- Text measuring and wrapping (canvas metrics, so bubbles fit the real font) ---------- */
let ctx2d;
function width(text, fs, italic) {
  ctx2d ??= document.createElement('canvas').getContext('2d');
  ctx2d.font = italic ? `400 ${fs}px "Libre Caslon Text", Georgia, serif` : `600 ${fs}px "Libre Franklin", Arial, sans-serif`;
  return ctx2d.measureText(text).width;
}
function wrap(text, fs, max, italic) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const tryLine = line ? `${line} ${word}` : word;
    if (line && width(tryLine, fs, italic) > max) { lines.push(line); line = word; } else line = tryLine;
  }
  if (line) lines.push(line);
  return lines;
}
/** Wrap at max, then shrink the measure while the line count holds, so bubbles come out balanced. */
function balanced(text, fs, max, italic) {
  let best = wrap(text, fs, max, italic);
  let lo = 40, hi = max;
  while (hi - lo > 4) {
    const mid = (lo + hi) / 2;
    const tryLines = wrap(text, fs, mid, italic);
    if (tryLines.length <= best.length && Math.max(...tryLines.map((l) => width(l, fs, italic))) <= mid) { best = tryLines; hi = mid; } else lo = mid;
  }
  return best;
}

/* ---------- Public ---------- */
export function renderComic(el, comic, { uid }) {
  const panels = comic.panels || [];
  const c = palette(el);
  const grid = h('ol', { class: 'lx-comic__grid', role: 'list' });
  panels.forEach((p, i) => {
    const desc = describe(p, i, panels.length);
    grid.append(h('li', { class: 'lx-comic__cell' },
      h('figure', { class: 'lx-panel' },
        h('div', { class: 'lx-panel__art', 'aria-hidden': 'true', html: drawPanel(p, i, c, uid) }),
        h('figcaption', { class: 'lx-sr' }, desc))));
  });

  const transcript = h('ol', { class: 'lx-comic__text', id: `${uid}-text`, hidden: true },
    panels.map((p, i) => h('li', {},
      h('p', { class: 'lx-comic__scene' }, `Panel ${i + 1}. ${SCENES[p.scene] || 'A scene'}.`),
      p.caption ? h('p', { class: 'lx-comic__cap' }, p.caption) : null,
      (p.say || []).map((s) => h('p', { class: 'lx-comic__line' }, h('strong', {}, `${SAYS[s.who] || cap1(String(s.who || 'Someone'))}: `), s.text)))));
  const toggle = h('button', { class: 'lx-link', type: 'button', 'aria-expanded': 'false', 'aria-controls': transcript.id }, 'Read it as text');
  toggle.addEventListener('click', () => {
    const open = transcript.hidden;
    transcript.hidden = !open;
    grid.hidden = open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Show the comic' : 'Read it as text';
  });

  el.append(h('div', { class: 'lx-comic' },
    h('header', { class: 'lx-comic__head' }, h('h3', { class: 'lx-comic__title' }, comic.title || 'Comic'), toggle),
    grid, transcript));
}

function describe(p, i, n) {
  const cast = (p.cast || []).map((m) => `${cap1(NAMES[m.who] || m.who)} ${MOOD_WORDS[m.mood] || 'is here'}`);
  const lines = (p.say || []).map((s) => `${cap1(NAMES[s.who] || s.who)} says: ${s.text}`);
  return [`Panel ${i + 1} of ${n}. ${SCENES[p.scene] || 'A scene'}.`, p.caption ? `Caption: ${p.caption}` : '', cast.join('. '), lines.join(' ')]
    .filter(Boolean).map((s) => (/[.!?"”]$/.test(s) ? s : `${s}.`)).join(' ');
}

/* ---------- One panel ---------- */
function drawPanel(p, i, c, uid) {
  const cast = (p.cast || []).slice(0, 3);
  const xs = placeCast(cast);
  const say = (p.say || []).slice(0, 3);

  // Lay out caption and bubbles; drop the cast lower, then try wider bubbles, then smaller type, until it fits.
  let lay;
  for (const [fs, wide] of [14.5, 13.5, 12.5, 11.5].flatMap((s) => [[s, false], [s, true]])) {
    lay = layout(p.caption, say, xs, fs, wide);
    if (lay.fits) break;
  }
  const headY = lay.headY;

  const people = cast.map((m, k) => drawPerson(m, xs[k], headY, c)).join('');
  const caption = lay.caption ? captionBox(lay.caption, c) : '';
  const bubbles = lay.bubbles.map((b) => bubble(b, xs, cast, headY, c)).join('');
  const clip = `${uid}-clip-${i}`;
  // data-crowded marks a panel whose words didn't fit above the cast even at the smallest size: shorten its lines.
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" focusable="false"${lay.fits ? '' : ' data-crowded=""'}>
    <defs><clipPath id="${clip}"><rect width="${W}" height="${H}"/></clipPath></defs>
    <g clip-path="url(#${clip})">${drawScene(p.scene, c, W, H)}${people}${caption}${bubbles}</g></svg>`;
}

function placeCast(cast) {
  const base = { left: 76, center: 150, right: 224 };
  const groups = {};
  cast.forEach((m, k) => { const s = base[m.side] ? m.side : (cast.length === 1 ? 'center' : (k ? 'right' : 'left')); (groups[s] ??= []).push(k); });
  const xs = [];
  for (const [side, ks] of Object.entries(groups)) {
    ks.forEach((k, j) => { xs[k] = Math.max(44, Math.min(W - 44, base[side] + (j - (ks.length - 1) / 2) * 64)); });
  }
  return xs;
}

function layout(captionText, say, xs, fs, wide) {
  const lh = fs * 1.22;
  const padX = 11, padY = 8, gap = 7;
  let y = 7;
  let caption = null;
  if (captionText) {
    const cfs = fs - 1.5;
    const lines = wrap(captionText, cfs, W - 14 - 18, true);
    caption = { lines, fs: cfs, lh: cfs * 1.3, x: 7, y, w: Math.min(W - 14, Math.max(...lines.map((l) => width(l, cfs, true))) + 18), h: lines.length * cfs * 1.3 + 12 };
    y += caption.h + gap;
  }
  const bubbles = say.map((s) => {
    const max = W * (wide ? 0.9 : say.length > 1 ? 0.7 : 0.82) - padX * 2;
    const lines = balanced(s.text, fs, max);
    const w = Math.max(...lines.map((l) => width(l, fs))) + padX * 2 + 2;
    const bh = lines.length * lh + padY * 2;
    const b = { who: s.who, lines, fs, lh, w, h: bh, padX, padY, y };
    y += bh + gap + 4;
    return b;
  });
  // Heads sit below the last bubble with room for a tail; never higher than 186 or lower than 236.
  const need = y + 18 + 34;
  const headY = Math.max(186, need);
  return { caption, bubbles, headY: Math.min(236, headY), fits: need <= 236 };
}

function captionBox(cp, c) {
  const text = cp.lines.map((l, k) => `<tspan x="${cp.x + 9}" y="${cp.y + 6 + cp.fs + k * cp.lh}">${esc(l)}</tspan>`).join('');
  return `<g><rect x="${cp.x}" y="${cp.y}" width="${cp.w}" height="${cp.h}" fill="${c.caption}" stroke="${c.ink}" stroke-width="1.6"/>
    <text font-family="'Libre Caslon Text', Georgia, serif" font-size="${cp.fs}" fill="${c.ink}">${text}</text></g>`;
}

function bubble(b, xs, cast, headY, c) {
  const k = cast.findIndex((m) => m.who === b.who);
  const sx = k >= 0 ? xs[k] : W / 2;
  const side = k >= 0 ? (cast[k].side || 'center') : 'center';
  let x = side === 'left' ? sx - b.w * 0.3 : side === 'right' ? sx - b.w * 0.7 : sx - b.w / 2;
  x = Math.max(6, Math.min(W - 6 - b.w, x));
  b.x = x;
  const bottom = b.y + b.h;
  // Tail: from the bubble's bottom edge toward the speaker's head (or the bottom edge if off panel).
  const baseX = Math.max(x + 16, Math.min(x + b.w - 16, sx + (x + b.w / 2 - sx) * 0.35));
  const tipX = sx + (baseX - sx) * 0.25;
  const tipY = k >= 0 ? headY - (cast[k].who === 'bot' ? 52 : 44) : H - 8;
  const tail = `M${baseX - 7} ${bottom - 2} Q${(baseX + tipX) / 2 - 2} ${(bottom + tipY) / 2} ${tipX} ${tipY} Q${(baseX + tipX) / 2 + 4} ${(bottom + tipY) / 2} ${baseX + 7} ${bottom - 2} Z`;
  const r = Math.min(16, b.h / 2);
  const text = b.lines.map((l, j) => `<tspan x="${x + b.w / 2}" y="${b.y + b.padY + b.fs * 0.86 + j * b.lh}">${esc(l)}</tspan>`).join('');
  const showTail = tipY > bottom + 4;
  return `<g>
    ${showTail ? `<path d="${tail}" fill="${c.paper}" stroke="${c.ink}" stroke-width="4" stroke-linejoin="round"/>` : ''}
    <rect x="${x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${r}" fill="${c.paper}" stroke="${c.ink}" stroke-width="2"/>
    ${showTail ? `<path d="${tail}" fill="${c.paper}"/>` : ''}
    <text text-anchor="middle" font-family="'Libre Franklin', Arial, sans-serif" font-weight="600" font-size="${b.fs}" fill="${c.ink}">${text}</text></g>`;
}
