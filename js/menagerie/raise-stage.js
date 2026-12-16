// The raise screen in 3D: a glasshouse terrarium with the whole generation in it. The best brain walks solid and
// lit from inside, with its eye rays and a gilt trail; the other brains are faint ghosts. Between generations the
// losers fade out and the newborns fade in. Clicking a creature rides along behind it.
// Contract: docs/superpowers/specs/2026-12-16-menagerie-design.md ("The 3D rebuild")
import { createArena } from './stage/arena.js';
import { createCreature } from './stage/creature.js';

const GHOST = 0.16, FADE = 450;
export const TRAIL_MAX = 140; // a whole episode at one point every 3 steps

/** A gilt line along a creature's path, at most max points. push() writes in place: nothing allocated per frame. */
export function trailLine(THREE, max = TRAIL_MAX) {
  const pos = new Float32Array(max * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const attr = geo.attributes.position;
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#F5CF63', transparent: true, opacity: 0.9 }));
  line.frustumCulled = false;
  let n = 0;
  geo.setDrawRange(0, 0);
  return {
    line,
    clear() { n = 0; geo.setDrawRange(0, 0); },
    push(x, y) {
      if (n === max) { pos.copyWithin(0, 3, n * 3); n--; }
      pos[n * 3] = x; pos[n * 3 + 1] = 0.05; pos[n * 3 + 2] = y; n++;
      geo.setDrawRange(0, n); attr.needsUpdate = true;
    },
    dispose() { geo.dispose(); line.material.dispose(); },
  };
}

/** A pose further out along the same line of sight, so a flight in from it never turns the camera. */
export const farOf = ({ pos, look }, k = 2) => ({ pos: pos.map((p, i) => look[i] + (p - look[i]) * k), look });

/**
 * stage: ctx.stage. body: the creature's body. ghosts: how many of the rest to show. trail: points kept.
 * onRide(i): a creature was clicked (0 is the best). Returns { episode, mark, frame, cull, ride, dispose }.
 */
export function raiseScene(stage, body, { ghosts: count, trail: keep, onRide }) {
  const { THREE, camera, calm } = stage;
  const best = createCreature(body, {});
  const ghosts = Array.from({ length: count }, () => createCreature(body, { ghost: true, size: 0.5 }));
  const mats = ghosts.map((g) => { let m = null; g.group.traverse((o) => { if (o.material) m = o.material; }); return m; });
  const trail = trailLine(THREE, keep);
  const offs = calm ? [] : [best, ...ghosts].map((r, i) => stage.pickable(r.group, () => onRide(i)));
  let arena = null, agents = [], brain = null, home = null, ride = -1, back = false;
  const cam = camera.position, look = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();

  async function enter(first) {
    if (first) stage.fly(farOf(home), 0);
    await stage.fly(home, first ? 1600 : 800);
    if (ride < 0 && !back) stage.orbit(true, { yaw: 0.9 });
  }

  /** A new replayed episode: a fresh arena, every rig moved into it. born[i]: ghost i is new this generation. */
  function episode(world, bestAgent, others, born = null) {
    const old = arena;
    arena = createArena(world);
    arena.group.add(best.group, trail.line, ...ghosts.map((g) => g.group));
    stage.set.add(arena.group);
    if (old) { stage.set.remove(old.group); old.dispose(); }
    if (bestAgent.brain !== brain) { brain = bestAgent.brain; best.setBrain(brain); }
    agents = [bestAgent, ...others];
    ghosts.forEach((g, i) => { g.group.visible = i < others.length; });
    trail.clear();
    arena.follow(bestAgent);
    stage.light(arena.lighting());
    // Fly only when the room grows (several grounds take turns), never on every episode
    const p = arena.pose();
    if (!home || p.pos[1] > home.pos[1] + 0.01) { const first = !home; home = p; if (ride < 0) enter(first); }
    if (born) {
      born.forEach((b, i) => { mats[i].opacity = b ? 0 : GHOST; });
      stage.tween(FADE, (e) => { for (let i = 0; i < born.length; i++) if (born[i]) mats[i].opacity = GHOST * e; });
    }
  }

  /** Losing ghosts fade out (lost[i] for ghost i). Resolves when they have gone. */
  function cull(lost) {
    return stage.tween(FADE, (e) => { for (let i = 0; i < lost.length; i++) if (lost[i]) mats[i].opacity = GHOST * (1 - e); });
  }

  /** Every frame (and once for a Calm still): put the rigs where their agents are. */
  function frame(dt, t, sees) {
    if (!arena) return;
    best.place(agents[0]);
    for (let i = 1; i < agents.length; i++) ghosts[i - 1].place(agents[i]);
    arena.update(agents[0]);
    arena.rays(agents[0], sees);
    if (calm) return;
    best.animate(dt, t);
    for (let i = 1; i < agents.length; i++) ghosts[i - 1].animate(dt, t);
    if (ride >= 0 || back) chase(dt);
  }

  // Ride along: the camera follows behind the creature, eased; going back eases to the whole-room pose, then lands
  function chase(dt) {
    const k = 1 - Math.exp(-dt * 3.5);
    if (back) { want.fromArray(home.pos); wantLook.fromArray(home.look); }
    else {
      const a = agents[ride] || agents[0], ox = arena.group.position.x, oz = arena.group.position.z;
      const c = Math.cos(a.heading), s = Math.sin(a.heading);
      want.set(ox + a.x - c * 2.6, 1.6, oz + a.y - s * 2.6);
      wantLook.set(ox + a.x + c * 2, 0.25, oz + a.y + s * 2);
    }
    cam.lerp(want, k); look.lerp(wantLook, k); camera.lookAt(look);
    if (back && cam.distanceToSquared(want) < 0.02) { back = false; stage.fly(home, 0); stage.orbit(true, { yaw: 0.9 }); }
  }
  /** Ride along with creature i (0 is the best), or -1 to watch the whole room again. */
  function rideAlong(i) {
    if (calm || !arena) return;
    if (i >= 0) {
      if (ride < 0 && !back) look.copy(camera.getWorldDirection(look)).multiplyScalar(6).add(cam);
      ride = i; back = false; stage.orbit(false);
    } else if (ride >= 0) { ride = -1; back = true; }
  }

  return {
    episode, cull, frame, ride: rideAlong,
    mark(x, y) { trail.push(x, y); },
    dispose() {
      offs.forEach((off) => off());
      if (arena) { arena.group.remove(best.group, trail.line, ...ghosts.map((g) => g.group)); stage.set.remove(arena.group); arena.dispose(); }
      best.dispose(); ghosts.forEach((g) => g.dispose()); trail.dispose();
    },
  };
}
