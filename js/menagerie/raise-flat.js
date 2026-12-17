// The raise screen without WebGL: the three rooms as 2D canvases (draw.js), with the same paths and floating
// points as the 3D view. Same shape as trioScene in raise-stage.js.
import { h } from '../shell.js';
import { drawWorld, drawCreature, fit, palette } from './draw.js';
import { sign } from './raise-stage.js';

const RISE = 0.9;

/** Points as small walnut tags rising from where they were earned: floats are { x, y, text, age } in room units. */
export function paintFloats(g, v, floats, pal, family) {
  g.save(); g.font = `700 ${Math.round(13 * v.dpr)}px ${family}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const f of floats) {
    const X = v.ox + f.x * v.scale, Y = v.oy + f.y * v.scale, y = Y - (12 + f.age * 40) * v.dpr, wd = g.measureText(f.text).width + 10 * v.dpr;
    g.globalAlpha = Math.max(0, 1 - f.age / RISE);
    g.fillStyle = pal.walnut; g.fillRect(X - wd / 2, y - 9 * v.dpr, wd, 18 * v.dpr);
    g.fillStyle = pal.paper; g.fillText(f.text, X, y);
  }
  g.restore();
}

export function trioFlat(el, body) {
  const pal = palette();
  const rooms = ['A', 'B', 'C'].map((n) => h('figure', { class: 'mg-raise-flat__room' },
    h('canvas', { class: 'mg-arena', role: 'img', 'aria-label': `Room ${n}, seen from above` }), h('figcaption', {}, n)));
  const cans = rooms.map((r) => r.firstChild);
  const box = h('div', { class: 'mg-hud mg-raise-flat' }, rooms);
  el.prepend(box);
  let worlds = [], agents = [[], [], []], ghostly = false, trails = [[], [], []], floats = [], views = [], sees = false, was = '';
  const pts = [null, null, null];
  const api = { show, mark, float, frame, focus, dispose, roomAt, led, setBrain() {}, surfaces: cans, aiming: false };
  const onMove = (e) => { e.currentTarget.style.cursor = api.aiming && roomAt(e.clientX, e.clientY) ? 'crosshair' : ''; };
  cans.forEach((c) => c.addEventListener('pointermove', onMove));
  const refit = () => { views = cans.map((c, i) => (worlds[i] && c.clientWidth ? fit(c, worlds[i]) : null)); };
  const ro = new ResizeObserver(() => { refit(); paint(); });
  cans.forEach((c) => ro.observe(c));

  function paint() {
    cans.forEach((c, i) => {
      const v = views[i], l = agents[i], g = c.getContext('2d');
      if (!v || !l.length) return;
      g.clearRect(0, 0, c.width, c.height);
      drawWorld(g, worlds[i], v, { agent: l[0] });
      const P = (x, y) => [v.ox + x * v.scale, v.oy + y * v.scale];
      if (trails[i].length > 2) {
        g.save(); g.strokeStyle = pal.gilt; g.globalAlpha = 0.7; g.lineWidth = Math.max(1.5, v.scale * 0.08); g.lineJoin = g.lineCap = 'round';
        g.beginPath();
        for (let k = 0; k < trails[i].length; k += 2) (k ? g.lineTo : g.moveTo).call(g, ...P(trails[i][k], trails[i][k + 1]));
        g.stroke(); g.restore();
      }
      if (pts[i] && !ghostly) {
        const [ax, ay] = P(l[0].x, l[0].y), [bx, by] = P(pts[i].x, pts[i].y), u = v.dpr;
        g.save(); g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by);
        g.strokeStyle = pal.walnut; g.lineWidth = 7 * u; g.stroke(); g.strokeStyle = pal.gilt; g.lineWidth = 3.5 * u; g.stroke();
        g.beginPath(); g.arc(bx, by, 6 * u, 0, 7); g.fillStyle = pal.gilt; g.fill(); g.strokeStyle = pal.walnut; g.lineWidth = 2 * u; g.stroke(); g.restore();
      }
      if (ghostly) for (const a of l) drawCreature(g, a, v, { ghost: true });
      else drawCreature(g, l[0], v, { rays: sees, attention: sees, glow: 1 });
      paintFloats(g, v, floats.filter((f) => f.i === i), pal, getComputedStyle(c).fontFamily);
    });
  }

  function show(ws, lists, { ghosts = false } = {}) {
    worlds = ws; agents = lists; ghostly = ghosts; trails = [[], [], []]; floats = [];
    refit(); paint();
    return Promise.resolve();
  }
  function mark(i) { const a = agents[i][0]; if (a) trails[i].push(a.x, a.y); }
  function float(i, id, value) { const a = agents[i][0]; if (a) floats.push({ i, id, x: a.x, y: a.y, text: sign(value), age: 0 }); }
  // Paint only when something moved, a point is still rising, or the eye rays were switched
  function frame(dt, t, on) {
    const now = `${on}|${agents.flat().reduce((s, a) => s + a.x + a.y * 7, 0)}`, rising = dt && floats.length;
    if (rising) { for (const f of floats) f.age += dt; floats = floats.filter((f) => f.age < RISE); } // Calm (dt 0): the points stay
    sees = on;
    if (now === was && !rising) return;
    was = now;
    paint();
  }
  /** The room under a point of the window and where on its floor, in room units; with i, always room i, kept just inside. */
  function roomAt(cx, cy, only) {
    const at = (i) => {
      const c = cans[i], v = views[i], r = c.getBoundingClientRect();
      if (!v || !r.width) return null;
      return { i, x: ((cx - r.left) * (c.width / r.width) - v.ox) / v.scale, y: ((cy - r.top) * (c.height / r.height) - v.oy) / v.scale };
    };
    if (only != null) {
      const p = at(only), w = worlds[only];
      return p && { i: only, x: Math.min(Math.max(p.x, 0.05), w.w - 0.05), y: Math.min(Math.max(p.y, 0.05), w.h - 0.05) };
    }
    for (let i = 0; i < 3; i++) { const p = at(i), w = worlds[i]; if (p && p.x >= 0 && p.x <= w.w && p.y >= 0 && p.y <= w.h) return p; }
    return null;
  }
  function led(i, point) { pts[i] = point ? { x: point.x, y: point.y } : null; paint(); }
  /** One room larger (i), or all three (null). */
  function focus(i) {
    rooms.forEach((r, k) => r.classList.toggle('is-shown', i === k));
    box.classList.toggle('is-one', i != null);
    refit(); paint();
  }
  function dispose() { ro.disconnect(); cans.forEach((c) => c.removeEventListener('pointermove', onMove)); box.remove(); }
  return api;
}
