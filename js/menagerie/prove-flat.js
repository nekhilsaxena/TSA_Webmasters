// The proving room without WebGL: the arena from above on a canvas, a faint gold line where the creature has
// been, and the points it earns rising from where it stands. Same shape as proveScene in prove-stage.js:
// { start(world, agent), mark(x, y), float(id, value), draw(live), tick(dt) }.
import { drawWorld, drawCreature, fit, palette } from './draw.js';
import { paintFloats } from './raise-flat.js';
import { sign } from './raise-stage.js';

const RISE = 0.9;

export function proveFlat(canvas) {
  const g = canvas.getContext('2d'), pal = palette();
  let world = null, agent = null, trail = [], floats = [];
  return {
    start(w, ag) { world = w; agent = ag; trail = []; floats = []; this.draw(false); },
    mark(x, y) { trail.push(x, y); },
    float(id, value) { if (agent) floats.push({ id, x: agent.x, y: agent.y, text: sign(value), age: 0 }); },
    tick(dt) { if (floats.length && dt) { for (const f of floats) f.age += dt; floats = floats.filter((f) => f.age < RISE); this.draw(true); } },
    draw(live) {
      if (!world) return;
      const view = fit(canvas, world);
      g.clearRect(0, 0, canvas.width, canvas.height);
      drawWorld(g, world, view, { agent });
      if (trail.length > 2) {
        g.save();
        g.strokeStyle = pal.gilt; g.globalAlpha = live ? 0.35 : 0.6; g.lineWidth = Math.max(1, view.scale * 0.08);
        g.lineJoin = g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i < trail.length; i += 2) g[i ? 'lineTo' : 'moveTo'](view.ox + trail[i] * view.scale, view.oy + trail[i + 1] * view.scale);
        g.lineTo(view.ox + agent.x * view.scale, view.oy + agent.y * view.scale);
        g.stroke();
        g.restore();
      }
      drawCreature(g, agent, view, { rays: live, attention: live });
      paintFloats(g, view, floats, pal, getComputedStyle(canvas).fontFamily);
    },
  };
}
