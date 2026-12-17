// put one creature in the 3D test room
import { createArena } from './stage/arena.js';
import { createCreature } from './stage/creature.js';
import { trailLine, farOf, floater } from './raise-stage.js';
import { tags } from './workbench-tags.js';

const LIT = { key: 1.8, fill: 0.6, env: 0.35, bg: '#B9AC92' }; // start at full brightness
const mix = (a, b, e) => a + (b - a) * e;

/** fade the lights down to the room's level */
function dim(stage, to, ms) {
  const { THREE } = stage, from = new THREE.Color(LIT.bg), end = new THREE.Color(to.bg), bg = new THREE.Color();
  return stage.tween(ms, (e) => stage.light({ ...to, key: mix(LIT.key, to.key, e), fill: mix(LIT.fill, to.fill, e), env: mix(LIT.env, to.env, e),
    bg: bg.copy(from).lerp(end, e), fog: to.fog && e > 0.05 ? [to.fog[0] / e, to.fog[1] / e] : null }));
}

export function proveScene(stage, body, brain, el) {
  const rig = createCreature(body, { brain }), trail = trailLine(stage.THREE), label = tags(stage, el), fl = floater(stage.THREE, label);
  let arena = null, agent = null, lights = 0, w = 0, h = 0;
  const off = stage.onFrame((dt, t) => { if (!stage.calm && agent) rig.animate(dt, t); if (dt) fl.tick(dt); });
  return {
    /** put the creature back at the start of a fresh room */
    start(world, a, { enter = false } = {}) {
      const old = arena;
      arena = createArena(world);
      arena.group.add(rig.group, trail.line);
      stage.set.add(arena.group);
      if (old) { stage.set.remove(old.group); old.dispose(); }
      agent = a; w = world.w; h = world.h; fl.clear(); trail.clear(); arena.follow(a); this.draw(false);
      const p = arena.pose(), lit = arena.lighting(), dark = (world.light ?? 1) < 1, n = ++lights;
      if (!enter) { stage.light(lit); return; }
      stage.orbit(false);
      if (dark) stage.light({ ...lit, ...LIT, fog: null }); else stage.light(lit);
      stage.fly(farOf(p, 2.2), 0);
      stage.fly(p, 1800).then(() => {
        if (n !== lights) return;   // ignore the old room once we've switched
        stage.orbit(true, { yaw: 0.7 });
        if (dark) dim(stage, lit, 1800);
      });
    },
    mark(x, y) { trail.push(x, y); },
    /** float the points above the creature */
    float(id, value) { if (agent) fl.add(agent.x - w / 2, agent.y - h / 2, value, id); },
    draw(live) { rig.place(agent); arena.update(agent); arena.rays(agent, live); },
    dispose() {
      if (arena) { arena.group.remove(rig.group, trail.line); stage.set.remove(arena.group); arena.dispose(); }
      off(); fl.clear(); label.dispose(); rig.dispose(); trail.dispose();
    },
  };
}
