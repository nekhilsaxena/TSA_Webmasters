// Canvas drawing: arenas as museum spaces seen from above, creatures whose parts show, and live mini brains.
// Colors come only from css/tokens.css (read once through palette()) and, for food, from FOODS.
import { FOODS } from './jobs.js';
import { inputLabels, OUTPUTS } from './parts.js';
import { rng } from './rng.js';
import { RADIUS } from './world.js';

let PAL = null;
export function palette(refresh = false) {
  if (PAL && !refresh) return PAL;
  const cs = getComputedStyle(document.body || document.documentElement);
  const v = (name, fb) => cs.getPropertyValue(name).trim() || (fb ? v(fb) : '#888');
  PAL = {
    marble: v('--marble'), marbleDeep: v('--marble-deep'), vein: v('--tier-marble-vein'), paper: v('--paper'), paperDeep: v('--paper-deep'),
    ink: v('--ink'), inkSoft: v('--ink-soft'), gilt: v('--gold'), giltBright: v('--gold-bright'), walnut: v('--walnut'), walnutLift: v('--walnut-lift'),
    bronze: v('--tier-bronze'), bronzeLift: v('--tier-bronze-lift'), hedge: v('--wing-1'), water: v('--wing-6'), waterDeep: v('--wing-2'),
    thorn: v('--wing-3'), right: v('--right'), wrong: v('--wrong'), wing: v('--wing-7', '--wing'), pale: v('--wing-ink'), food: {},
  };
  for (const k in FOODS) PAL.food[k] = `rgb(${FOODS[k].color.map((c) => Math.round(c * 255)).join(',')})`;
  return PAL;
}

export function fit(canvas, world) {
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const cw = canvas.clientWidth || 300, ch = canvas.clientHeight || (cw * world.h) / world.w;
  const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const pad = 6 * dpr, scale = Math.min((W - 2 * pad) / world.w, (H - 2 * pad) / world.h);
  return { scale, ox: (W - world.w * scale) / 2, oy: (H - world.h * scale) / 2, dpr };
}

const FLOORS = new WeakMap(); // the floor never changes, so it is painted once per world and scale
function floor(world, view) {
  const hit = FLOORS.get(world);
  if (hit && hit.scale === view.scale) return hit.canvas;
  const P = palette(), s = view.scale, c = document.createElement('canvas');
  c.width = Math.ceil(world.w * s); c.height = Math.ceil(world.h * s);
  const x = c.getContext('2d'), R = rng(world.seed ^ 0x5eed), kind = (world.ground && world.ground.floor) || 'marble';
  const rect = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a * s, b * s, w * s, h * s); };
  rect(kind === 'parquet' ? P.bronze : kind === 'stone' ? P.paperDeep : kind === 'gravel' || kind === 'grass' ? P.paper : P.marble, 0, 0, world.w, world.h);
  if (kind === 'parquet') { // herringbone-ish planks
    for (let b = 0; b < world.h; b += 0.8) for (let a = (b / 0.8) % 2 ? -1 : 0; a < world.w; a += 2.4) {
      rect(R() < 0.5 ? P.bronzeLift : P.bronze, a, b, 2.4, 0.8);
      x.strokeStyle = P.walnutLift; x.globalAlpha = 0.35; x.strokeRect(a * s, b * s, 2.4 * s, 0.8 * s); x.globalAlpha = 1;
    }
  } else if (kind === 'tile' || kind === 'marble' || kind === 'stone') {
    const t = kind === 'tile' ? 1.5 : kind === 'stone' ? 2 : 4;
    for (let b = 0; b < world.h; b += t) for (let a = 0; a < world.w; a += t) {
      if (kind === 'tile' && ((a + b) / t) % 2) rect(P.marbleDeep, a, b, t, t);
      x.strokeStyle = kind === 'stone' ? P.inkSoft : P.vein; x.globalAlpha = 0.3; x.strokeRect(a * s, b * s, t * s, t * s); x.globalAlpha = 1;
    }
    if (kind === 'marble') for (let i = 0; i < 6; i++) { // a few soft veins
      x.strokeStyle = P.vein; x.lineWidth = Math.max(1, s * 0.05); x.beginPath();
      let a = R() * world.w, b = R() * world.h; x.moveTo(a * s, b * s);
      for (let k = 0; k < 4; k++) { a += (R() - 0.3) * 5; b += (R() - 0.5) * 3; x.quadraticCurveTo((a - 1) * s, (b + R()) * s, a * s, b * s); }
      x.stroke();
    }
  } else { // gravel paths or garden lawn
    if (kind === 'grass') { x.fillStyle = P.hedge; x.globalAlpha = 0.18; x.fillRect(0, 0, c.width, c.height); }
    x.fillStyle = kind === 'grass' ? P.hedge : P.paperDeep;
    for (let i = 0; i < world.w * world.h * 2; i++) { x.globalAlpha = 0.25 + R() * 0.3; x.fillRect(R() * c.width, R() * c.height, s * 0.08, s * 0.08); }
    x.globalAlpha = 1;
  }
  FLOORS.set(world, { scale: s, canvas: c });
  return c;
}

function circle(ctx, x, y, r, fill, stroke, lw) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, 6.2832);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}

function drawFood(ctx, o, X, Y, s, P) {
  const f = FOODS[o.kind], r = o.r * s, col = P.food[o.kind];
  if (f.spiky) { // a burr of spikes
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, d = i % 2 ? r * 0.6 : r * 1.1; ctx.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d); }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(1, s * 0.03); ctx.stroke();
  } else if (o.kind === 'bluecap') { // a mushroom cap on a pale stem
    circle(ctx, X, Y + r * 0.35, r * 0.35, P.marble);
    ctx.beginPath(); ctx.arc(X, Y, r, Math.PI, 0); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = P.ink; ctx.stroke();
  } else {
    circle(ctx, X, Y, r, col, P.ink, Math.max(1, s * 0.03));
    circle(ctx, X - r * 0.35, Y - r * 0.35, r * 0.25, P.marble);
  }
}

/** A food as a small picture, drawn the way it looks in the rooms. Decorative: its name sits beside it. */
export function foodIcon(kind, size = 22) {
  const d = Math.min(2, window.devicePixelRatio || 1), c = document.createElement('canvas');
  c.width = c.height = Math.round(size * d);
  c.style.width = c.style.height = `${size}px`;
  c.setAttribute('aria-hidden', 'true');
  drawFood(c.getContext('2d'), { kind, r: 0.38 }, c.width / 2, c.height / 2, c.width, palette());
  return c;
}

/** A small picture for a goal rule that is not a food: a flag, a floor tile, a door or a thorn. Decorative: words sit beside it. */
export function markIcon(kind, size = 22) {
  const d = Math.min(2, window.devicePixelRatio || 1), c = document.createElement('canvas'), n = Math.round(size * d);
  c.width = c.height = n;
  c.style.width = c.style.height = `${size}px`;
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d'), P = palette(), u = n / 10;
  g.strokeStyle = P.ink; g.lineWidth = Math.max(1, u * 0.35); g.lineJoin = 'round';
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
  if (kind === 'flag') { g.beginPath(); g.moveTo(2.5 * u, 9 * u); g.lineTo(2.5 * u, 1 * u); g.stroke(); poly([[2.5, 1.2], [8.5, 3], [2.5, 5]], P.gilt); }
  else if (kind === 'floor') { for (let i = 0; i < 4; i++) { g.fillStyle = (i + (i >> 1)) % 2 ? P.paperDeep : P.marble; g.fillRect((1 + (i % 2) * 4) * u, (1 + (i >> 1) * 4) * u, 4 * u, 4 * u); } g.strokeRect(1 * u, 1 * u, 8 * u, 8 * u); }
  else if (kind === 'door') { g.beginPath(); g.moveTo(2 * u, 9.2 * u); g.lineTo(2 * u, 4 * u); g.arc(5 * u, 4 * u, 3 * u, Math.PI, 0); g.lineTo(8 * u, 9.2 * u); g.closePath(); g.fillStyle = P.walnutLift; g.fill(); g.stroke(); g.beginPath(); g.arc(6.6 * u, 6.4 * u, 0.55 * u, 0, 6.2832); g.fillStyle = P.giltBright; g.fill(); }
  else { const pts = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, r = i % 2 ? 2.4 : 4.4; pts.push([5 + Math.cos(a) * r, 5 + Math.sin(a) * r]); } poly(pts, P.thorn); }
  return c;
}

export function drawWorld(ctx, world, view, opt = {}) {
  const P = palette(), s = view.scale, X = (x) => view.ox + x * s, Y = (y) => view.oy + y * s, ag = opt.agent;
  const d = view.dpr || 1;
  ctx.fillStyle = P.walnut; // the frame: walnut with a gilt fillet
  ctx.fillRect(view.ox - 5 * d, view.oy - 5 * d, world.w * s + 10 * d, world.h * s + 10 * d);
  ctx.drawImage(floor(world, view), view.ox, view.oy);
  ctx.strokeStyle = P.gilt; ctx.lineWidth = 2 * d; ctx.strokeRect(view.ox, view.oy, world.w * s, world.h * s);
  const seen = opt.seen || (ag && opt.cells ? ag.seen : null);
  if (seen && world.cells) { // ground a surveyor has looked over
    const c = world.cells; ctx.fillStyle = P.gilt; ctx.globalAlpha = 0.22;
    for (let i = 0; i < seen.length; i++) if (seen[i]) ctx.fillRect(X((i % c.cols) * c.size), Y(Math.floor(i / c.cols) * c.size), c.size * s, c.size * s);
    ctx.globalAlpha = 1;
  }
  for (const p of world.water) {
    circle(ctx, X(p.x), Y(p.y), p.r * s, P.water, P.waterDeep, Math.max(1, s * 0.12));
    ctx.globalAlpha = 0.35; circle(ctx, X(p.x - p.r * 0.3), Y(p.y - p.r * 0.3), p.r * 0.35 * s, null, P.pale, Math.max(1, s * 0.05)); ctx.globalAlpha = 1;
  }
  const maze = world.ground && world.ground.layout === 'maze';
  for (const w of world.walls) {
    if (maze) { // clipped hedges
      ctx.fillStyle = P.hedge; ctx.fillRect(X(w.x), Y(w.y), w.w * s, w.h * s);
      ctx.globalAlpha = 0.3; ctx.fillStyle = P.pale; ctx.fillRect(X(w.x), Y(w.y), w.w * s, Math.min(w.h, 0.15) * s); ctx.globalAlpha = 1;
    } else { // a marble plinth with a statue's base on top
      ctx.fillStyle = P.ink; ctx.globalAlpha = 0.2; ctx.fillRect(X(w.x + 0.15), Y(w.y + 0.2), w.w * s, w.h * s); ctx.globalAlpha = 1;
      ctx.fillStyle = P.marbleDeep; ctx.fillRect(X(w.x), Y(w.y), w.w * s, w.h * s);
      ctx.strokeStyle = P.gilt; ctx.lineWidth = Math.max(1, s * 0.06); ctx.strokeRect(X(w.x), Y(w.y), w.w * s, w.h * s);
      circle(ctx, X(w.x + w.w / 2), Y(w.y + w.h / 2), Math.min(w.w, w.h) * 0.28 * s, P.marble, P.vein, Math.max(1, s * 0.04));
    }
  }
  for (const t of world.thorns) { // a rose bush: dark leaves, red buds, thorns
    circle(ctx, X(t.x), Y(t.y), t.r * s, P.hedge, P.ink, Math.max(1, s * 0.04));
    ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(1, s * 0.04); ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.moveTo(X(t.x + Math.cos(a) * t.r), Y(t.y + Math.sin(a) * t.r)); ctx.lineTo(X(t.x + Math.cos(a) * t.r * 1.35), Y(t.y + Math.sin(a) * t.r * 1.35)); }
    ctx.stroke();
    for (let i = 0; i < 3; i++) circle(ctx, X(t.x + Math.cos(i * 2.1) * t.r * 0.45), Y(t.y + Math.sin(i * 2.1) * t.r * 0.45), t.r * 0.18 * s, P.thorn);
  }
  for (const dr of world.doors || []) { // messenger doors: a colored panel in a walnut and gilt frame, a rug before it
    const col = dr.cue ? P.food.blueberry : P.food.redberry, x0 = X(dr.x - dr.r * 0.6), y0 = Y(dr.y - dr.r), dw = dr.r * 1.6 * s, dh = dr.r * 2 * s;
    ctx.fillStyle = P.marbleDeep; ctx.fillRect(X(dr.x - dr.r * 1.6), Y(dr.y - dr.r * 0.7), dr.r * s, dr.r * 1.4 * s);
    ctx.fillStyle = P.walnut; ctx.fillRect(x0 - 2 * d, y0 - 2 * d, dw + 4 * d, dh + 4 * d);
    ctx.fillStyle = col; ctx.fillRect(x0, y0, dw, dh);
    ctx.strokeStyle = P.gilt; ctx.lineWidth = Math.max(1, s * 0.08); ctx.strokeRect(x0, y0, dw, dh);
    circle(ctx, x0 + dw * 0.25, Y(dr.y), Math.max(1.5, s * 0.1), P.giltBright);
  }
  if (world.lamp) { // the lamp: lit in this round's color while the creature waits, dark once it sets off
    const L = world.lamp, cue = world.cues[(ag ? ag.round : 0) % world.cues.length], lit = ag ? ag.hold > 0 : true;
    const col = cue ? P.food.blueberry : P.food.redberry;
    if (lit) for (let k = 3; k >= 1; k--) { ctx.globalAlpha = 0.12 * (4 - k); circle(ctx, X(L.x), Y(L.y), L.r * s * (1 + k * 0.8), col); }
    ctx.globalAlpha = 1;
    circle(ctx, X(L.x), Y(L.y), L.r * s, lit ? col : P.walnut, P.gilt, Math.max(1, s * 0.08));
    circle(ctx, X(L.x), Y(L.y), L.r * s * 0.35, lit ? P.marble : P.walnutLift);
  }
  world.goals.forEach((g, i) => { // numbered pennants; the ones already reached fade
    ctx.globalAlpha = ag && i < ag.next ? 0.3 : ag && i > ag.next ? 0.6 : 1;
    circle(ctx, X(g.x), Y(g.y), g.r * s, P.marble, P.gilt, Math.max(1, s * 0.08));
    ctx.fillStyle = P.gilt; ctx.beginPath(); ctx.moveTo(X(g.x), Y(g.y - g.r * 0.7)); ctx.lineTo(X(g.x + g.r * 0.9), Y(g.y - g.r * 0.4)); ctx.lineTo(X(g.x), Y(g.y - g.r * 0.1)); ctx.fill();
    ctx.fillStyle = P.ink; ctx.font = `${Math.max(9, g.r * s * 0.9)}px "Libre Franklin", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), X(g.x - g.r * 0.25), Y(g.y + g.r * 0.35)); ctx.globalAlpha = 1;
  });
  world.objects.forEach((o, i) => { if (!(ag && ag.eaten[i])) drawFood(ctx, o, X(o.x), Y(o.y), s, P); });
  if (world.light < 1) { // dim rooms: an ink wash, deeper the darker it is
    ctx.fillStyle = P.ink; ctx.globalAlpha = (1 - world.light) * 0.6; ctx.fillRect(view.ox, view.oy, world.w * s, world.h * s); ctx.globalAlpha = 1;
  }
}

const RAY_ANGLES = [-1.0472, -0.5236, 0, 0.5236, 1.0472];
export function drawCreature(ctx, agent, view, { ghost = false, rays = false, attention = false, glow = 0 } = {}) {
  const P = palette(), s = view.scale, R = RADIUS * s, X = view.ox + agent.x * s, Y = view.oy + agent.y * s, has = (id) => agent.body.senses.includes(id);
  const lw = Math.max(1, s * 0.04);
  if (rays && agent.rays && has('eyes')) {
    ctx.strokeStyle = P.giltBright; ctx.lineWidth = lw; ctx.globalAlpha = 0.55; ctx.beginPath();
    for (let r = 0; r < 5; r++) { const a = agent.heading + RAY_ANGLES[r]; ctx.moveTo(X, Y); ctx.lineTo(X + Math.cos(a) * agent.rays[r] * s, Y + Math.sin(a) * agent.rays[r] * s); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (attention && agent.attn) for (const { obj, w } of agent.attn) {
    if (w < 0.03) continue;
    ctx.strokeStyle = P.wing; ctx.globalAlpha = 0.3 + 0.7 * w; ctx.lineWidth = lw + w * s * 0.25;
    ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(view.ox + obj.x * s, view.oy + obj.y * s); ctx.stroke(); ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.translate(X, Y); ctx.rotate(agent.heading);
  if (ghost) {
    ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.15, R * 0.9, 0, 0, 6.2832); ctx.fillStyle = P.wing; ctx.fill(); ctx.restore(); return;
  }
  if (glow > 0) {
    const gr = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 2.4);
    gr.addColorStop(0, P.giltBright); gr.addColorStop(1, 'transparent');
    ctx.globalAlpha = Math.min(1, glow) * 0.7; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R * 2.4, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1;
  }
  const step = Math.sin((agent.x + agent.y) * 5) * R * 0.18;
  if (agent.body.move === 'fins') { // side fins and a tail fin
    ctx.fillStyle = P.water;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(R * 0.2, sd * R * 0.7); ctx.lineTo(-R * 0.5, sd * R * 1.35); ctx.lineTo(-R * 0.4, sd * R * 0.6); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(-R * 1.6, -R * 0.5); ctx.lineTo(-R * 1.6, R * 0.5); ctx.fill();
  } else { // four little feet, stepping as it moves
    ctx.fillStyle = P.inkSoft;
    for (const [fx, fy] of [[0.45, -0.8], [0.45, 0.8], [-0.45, -0.8], [-0.45, 0.8]]) circle(ctx, fx * R + (fx * fy > 0 ? step : -step), fy * R, R * 0.2, P.inkSoft);
    ctx.strokeStyle = P.inkSoft; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(-R * 1.05, 0); ctx.quadraticCurveTo(-R * 1.5, step * 2, -R * 1.7, -R * 0.3); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, R * 1.15, R * 0.9, 0, 0, 6.2832); ctx.fillStyle = P.wing; ctx.fill();
  ctx.strokeStyle = P.ink; ctx.lineWidth = lw; ctx.stroke();
  ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.ellipse(R * 0.1, -R * 0.25, R * 0.7, R * 0.35, 0, 0, 6.2832); ctx.fillStyle = P.pale; ctx.fill(); ctx.globalAlpha = 1;
  if (has('memory')) { // a gilt loop on its back
    ctx.strokeStyle = P.giltBright; ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.arc(-R * 0.4, 0, R * 0.28, 0.6, 6.0); ctx.stroke();
  }
  if (has('whiskers')) {
    ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(0.75, lw * 0.6); ctx.beginPath();
    for (const sd of [-1, 1]) for (const k of [0.2, 0.5]) { ctx.moveTo(R * 0.95, sd * R * 0.15); ctx.lineTo(R * 1.7, sd * R * (0.15 + k)); }
    ctx.stroke();
  }
  if (has('antennae')) {
    ctx.strokeStyle = P.ink; ctx.lineWidth = lw; ctx.beginPath();
    for (const sd of [-1, 1]) { ctx.moveTo(R * 0.6, sd * R * 0.3); ctx.quadraticCurveTo(R * 1.1, sd * R * 0.4, R * 1.5, sd * R * 0.9); }
    ctx.stroke();
    for (const sd of [-1, 1]) circle(ctx, R * 1.5, sd * R * 0.9, R * 0.16, P.giltBright, P.ink, lw * 0.6);
  }
  if (has('eyes')) for (const sd of [-1, 1]) { circle(ctx, R * 0.5, sd * R * 0.38, R * 0.24, P.marble, P.ink, lw * 0.6); circle(ctx, R * 0.58, sd * R * 0.38, R * 0.11, P.ink); }
  else { ctx.strokeStyle = P.ink; ctx.lineWidth = lw; ctx.beginPath(); for (const sd of [-1, 1]) ctx.arc(R * 0.5, sd * R * 0.38, R * 0.14, 0.3, 2.8); ctx.stroke(); }
  if (has('nose')) circle(ctx, R * 1.1, 0, R * 0.17, P.thorn, P.ink, lw * 0.5);
  ctx.restore();
}

// A compact live network: inputs on the left, hidden neurons in the middle, outputs on the right.
export function drawBrain(ctx, brain, state, rect, { labels = false } = {}) {
  const P = palette(), nI = brain.nIn + brain.nMem, H = brain.nHid, O = brain.nOut;
  const lab = labels ? (brain.senses ? inputLabels({ senses: [...brain.senses, ...(brain.nMem ? ['memory'] : [])] }) : []) : null;
  const left = rect.x + (labels ? rect.w * 0.3 : rect.w * 0.06), right = rect.x + rect.w * (labels ? 0.82 : 0.94);
  const col = [left, (left + right) / 2, right], ys = (n, i) => rect.y + (rect.h * (i + 0.5)) / n;
  const act = state && state.act, mem = state && state.mem;
  const nodeR = (n) => Math.max(1.5, Math.min(rect.h / n / 2.6, rect.w / 30));
  const link = (x1, y1, x2, y2, w, cut) => {
    ctx.strokeStyle = w >= 0 ? P.wing : P.thorn; ctx.globalAlpha = cut ? 0.25 : Math.min(0.9, 0.15 + Math.abs(w) * 0.35);
    ctx.lineWidth = cut ? 1 : Math.min(4, 0.5 + Math.abs(w) * 1.2); ctx.setLineDash(cut ? [3, 3] : []);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  for (let i = 0; i < nI; i++) for (let j = 0; j < H; j++) { const k = i * H + j; link(col[0], ys(nI, i), col[1], ys(H, j), brain.w1[k], brain.cut1[k]); }
  for (let j = 0; j < H; j++) for (let o = 0; o < O; o++) { const k = j * O + o; link(col[1], ys(H, j), col[2], ys(O, o), brain.w2[k], brain.cut2[k]); }
  ctx.setLineDash([]); ctx.globalAlpha = 1;
  const node = (x, y, r, v, off) => { // lit by activation: gilt for positive, garnet for negative, dark when silenced
    circle(ctx, x, y, r, off ? P.walnut : P.marble, P.ink, 1);
    if (!off && v) { ctx.globalAlpha = Math.min(1, Math.abs(v)); circle(ctx, x, y, r, v > 0 ? P.giltBright : P.thorn); ctx.globalAlpha = 1; }
  };
  for (let i = 0; i < nI; i++) node(col[0], ys(nI, i), nodeR(nI), act ? (i < brain.nIn ? act.in[i] : mem[i - brain.nIn]) : 0, false);
  for (let j = 0; j < H; j++) node(col[1], ys(H, j), nodeR(H), act ? act.hid[j] : 0, brain.off[j]);
  for (let o = 0; o < O; o++) node(col[2], ys(O, o), nodeR(O), act ? act.out[o] : 0, false);
  if (!labels) return;
  ctx.fillStyle = P.ink; ctx.textBaseline = 'middle';
  ctx.font = `${Math.max(9, Math.min(13, rect.h / nI * 0.8))}px "Libre Franklin", sans-serif`; ctx.textAlign = 'right';
  for (let i = 0; i < nI; i++) ctx.fillText(lab[i] || `Input ${i + 1}`, col[0] - nodeR(nI) - 4, ys(nI, i));
  ctx.font = '12px "Libre Franklin", sans-serif'; ctx.textAlign = 'left';
  for (let o = 0; o < O; o++) ctx.fillText(OUTPUTS[o] || `Out ${o + 1}`, col[2] + nodeR(O) + 4, ys(O, o));
}
