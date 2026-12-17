// The raise screen in 3D: three rooms side by side, one creature in each, so the visitor can compare them. The
// rooms share their geometry and materials (arena.copy()), and while they practise each room holds eight faint
// creatures. Points float up where they are earned. Same shape as raise-flat.js.
// Contract: docs/superpowers/specs/2026-12-16-menagerie-taste-design.md ("What the player does")
import { createArena } from './stage/arena.js';
import { floorTexture } from './stage/look.js';
import { createCreature } from './stage/creature.js';
import { tags } from './workbench-tags.js';

const GAP = 4, GHOSTS = 8, RISE = 0.9, TILT = 0.95;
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

/** Points that rise from a spot in the room and fade: add(x, z, value, id) in room units, tick(dt) each frame. */
export function floater(THREE, label) {
  const list = [];
  return {
    add(x, z, value, id) {
      const at = new THREE.Vector3(x, 1.1, z);
      const tag = label.add(sign(value), at, { cls: `mg-raise-float ${value > 0 ? 'is-up' : 'is-down'}`, ay: '-100%' });
      tag.el.dataset.id = id;
      tag.el.style.visibility = 'hidden';   // until the tags' next frame places it: never a moment at the canvas's top-left corner
      list.push({ tag, at, age: 0 });
    },
    tick(dt) {
      for (const f of [...list]) {
        f.age += dt; f.at.y = 1.1 + f.age * 1.4; f.tag.el.style.opacity = String(Math.max(0, 1 - f.age / RISE));
        if (f.age >= RISE) { f.tag.remove(); list.splice(list.indexOf(f), 1); }
      }
    },
    clear() { for (const f of list.splice(0)) f.tag.remove(); },
  };
}

/** The led line: per room a dark wide ribbon under a gilt narrow one (readable on any floor), and a mark at the point. In place, nothing per frame. */
const OFF = 999;   // a hidden mark waits high behind the camera: it draws over everything, so below the ground it would still show
function ledLine(THREE) {
  const rib = new Float32Array(72), col = new Float32Array(72), mk = new Float32Array(9).fill(OFF), idx = [];
  const dark = new THREE.Color('#1C130D'), gilt = new THREE.Color('#F5CF63');
  for (let q = 0; q < 6; q++) { const v = q * 4; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); for (let k = 0; k < 4; k++) (q % 2 ? gilt : dark).toArray(col, (v + k) * 3); }
  const g = new THREE.BufferGeometry(), pg = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(rib, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  pg.setAttribute('position', new THREE.BufferAttribute(mk, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, side: THREE.DoubleSide });
  const dm = new THREE.PointsMaterial({ color: dark, size: 18, sizeAttenuation: false, depthTest: false });
  const gm = new THREE.PointsMaterial({ color: gilt, size: 10, sizeAttenuation: false, depthTest: false });
  const mesh = new THREE.Mesh(g, mat), pd = new THREE.Points(pg, dm), pt = new THREE.Points(pg, gm);
  for (const o of [mesh, pd, pt]) { o.frustumCulled = false; o.renderOrder = 9; }
  pd.renderOrder = 8;
  const objs = [mesh, pd, pt];
  /** Room i: from (ax, az) to (bx, bz) in world units, or null to hide it. */
  function set(i, a) {
    const o = i * 24;
    if (!a) { rib.fill(0, o, o + 24); mk[i * 3 + 1] = OFF; }
    else {
      const [ax, az, bx, bz] = a, len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len, nz = (bx - ax) / len;
      [[0.13, 0.06], [0.06, 0.07]].forEach(([hw, y], l) => {
        const k = o + l * 12;
        [[ax, az, 1], [ax, az, -1], [bx, bz, 1], [bx, bz, -1]].forEach(([px, pz, sd], n) => { rib[k + n * 3] = px + nx * hw * sd; rib[k + n * 3 + 1] = y; rib[k + n * 3 + 2] = pz + nz * hw * sd; });
      });
      mk[i * 3] = bx; mk[i * 3 + 1] = 0.08; mk[i * 3 + 2] = bz;
    }
    g.attributes.position.needsUpdate = pg.attributes.position.needsUpdate = true;
  }
  return { objs, set, dispose() { g.dispose(); pg.dispose(); mat.dispose(); dm.dispose(); gm.dispose(); } };
}

export const sign = (v) => (v > 0 ? `+${v}` : `${v}`);
/** Room i's share of the row, for lining the cards up under the rooms: the gap between rooms over the whole row. */
export const gapOf = (w) => GAP / (3 * w + 2 * GAP);

/**
 * stage: ctx.stage. el: the screen (the floating points and room letters live in it). body: the creature's body.
 * Returns { show(worlds, agentLists, { ghosts }), mark(i), float(i, id, value), frame(dt, t, sees), focus(i | null), dispose(),
 * roomAt(cx, cy, i?), led(i, point | null), setBrain(i, brain), surfaces, aiming }.
 */
export function trioScene(stage, el, body) {
  const { THREE, camera, calm } = stage;
  const label = tags(stage, el);
  const holders = [0, 1, 2].map(() => { const g = new THREE.Group(); stage.set.add(g); return g; });
  const mains = holders.map(() => createCreature(body, {}));
  // Glass that refracts (transmission) costs a second pass over the whole scene; at this size plain see-through glass reads the same
  const glass = new THREE.MeshStandardMaterial({ color: '#A8C85A', transparent: true, opacity: 0.5, roughness: 0.15, depthWrite: false });
  mains.forEach((m) => m.group.traverse((o) => { if (o.material?.transmission > 0) o.material = glass; }));
  const ghosts = holders.map(() => Array.from({ length: GHOSTS }, () => createCreature(body, { ghost: true, size: 0.5 })));
  let faint = null; // one material for all 24 ghosts, a little stronger than usual: they are all there is to watch
  ghosts.flat().forEach((g) => g.group.traverse((o) => { if (o.material) { faint = faint || o.material; o.material = faint; } }));
  faint.opacity = 0.4;
  const trails = holders.map(() => trailLine(THREE));
  // The rooms stand on the glasshouse lawn, not in a void
  const turf = floorTexture('grass').clone();
  turf.needsUpdate = true; turf.repeat.set(60, 60);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map: turf, color: '#9A9878', roughness: 0.95 }));
  lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.32; lawn.receiveShadow = true;
  stage.set.add(lawn);
  const letters = holders.map((g, i) => label.add('ABC'[i], new THREE.Vector3(0, -99, 0), { cls: 'mg-raise-room' }));
  const fl = floater(THREE, label), brains = [];
  let base = null, rooms = [], key = '', shown = null, flown = false, builds = 0, agents = [[], [], []], ghostly = false, focused = null, w = 0, h = 0, slow = 0, lean = false;
  const api = { show, mark, float, frame, focus, dispose, roomAt, led, setBrain, surfaces: [stage.canvas], aiming: false };
  const lines = ledLine(THREE), pts = [null, null, null], ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  stage.set.add(...lines.objs);
  const onMove = (e) => { stage.canvas.style.cursor = api.aiming && roomAt(e.clientX, e.clientY) ? 'crosshair' : ''; };
  stage.canvas.addEventListener('pointermove', onMove);
  const x = (i) => (i - 1) * (w + GAP);

  // The rooms are built from the first world (all three are copies of it); the copies wait for the Blender props
  function build(world) {
    takeDown();
    let done;
    const built = new Promise((r) => { done = r; });
    const gen = ++builds;
    base = createArena(world); w = world.w; h = world.h;
    holders.forEach((g, i) => { g.position.x = x(i); letters[i].at.set(x(i), 0.6, h / 2 + 1.4); });
    const L = base.lighting(), span = 3 * w + 2 * GAP;
    stage.light({ ...L, from: [span * 0.2, 16, h * 0.6], size: span + 6, fog: L.fog && [span * 0.9, span * 2] });
    base.ready.then(() => {
      if (gen !== builds) return;
      rooms = [base, base.copy(), base.copy()];
      rooms.forEach((r, i) => { holders[i].add(r.group); r.group.add(mains[i].group, trails[i].line, ...ghosts[i].map((g) => g.group)); });
      frame(0, 0, false);
      requestAnimationFrame(() => { if (gen === builds) { if (!flown) stage.fly(farOf(poseOf(focused)), 0); flown = true; focus(focused);
        // The screen may still be turning in like a page, and the cards were measured on the way: frame again once it lies still
        const turning = el.closest('.mg-view')?.getAnimations() || [];
        if (turning.length) Promise.allSettled(turning.map((t) => t.finished)).then(() => { if (gen === builds) focus(focused); });
      } done(); });
    });
    return built;
  }
  function takeDown() {
    rooms.forEach((r, i) => { r.group.remove(mains[i].group, trails[i].line, ...ghosts[i].map((g) => g.group)); holders[i].remove(r.group); if (r !== base) r.dispose(); });
    base?.dispose(); base = null; rooms = [];
  }

  /** worlds: three copies of one room. agentLists[i]: the creatures in room i. ghosts: all faint (practice). Resolves when the rooms are up. */
  function show(worlds, lists, { ghosts: many = false } = {}) {
    const wd = worlds[0], k = `${wd.seed}|${wd.ground?.id || wd.ground?.name}|${wd.w}x${wd.h}`;
    agents = lists; ghostly = many;
    fl.clear();
    lists.forEach((l, i) => {
      mains[i].group.visible = trails[i].line.visible = !many;
      trails[i].clear();
      if (!many && brains[i] !== l[0].brain) { brains[i] = l[0].brain; mains[i].setBrain(l[0].brain); }
      ghosts[i].forEach((g, n) => { g.group.visible = many && n < l.length && !(lean && n >= 2); });
    });
    if (k !== key || !base) { key = k; return (shown = build(wd)); }
    rooms.forEach((r, i) => r.follow(lists[i][0]));
    return shown;
  }
  /** Where a point of the window falls on the floors, in room units; with i, always room i, kept just inside its edges. */
  function roomAt(cx, cy, only) {
    if (!base) return null;
    const r = stage.canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2);
    if (only == null && (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1)) return null;
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(floor, hit)) hit.set(x(only ?? 1), 0, 0); // above the horizon: only a clamped answer is still owed
    const at = (i) => [hit.x - x(i) + w / 2, hit.z + h / 2];
    if (only != null) { const [px, py] = at(only), c = (v, m) => Math.min(Math.max(v, 0.05), m - 0.05); return { i: only, x: c(px, w), y: c(py, h) }; }
    for (let i = 0; i < 3; i++) { const [px, py] = at(i); if (px >= 0 && px <= w && py >= 0 && py <= h) return { i, x: px, y: py }; }
    return null;
  }
  /** The gilt line from creature i to a point on its floor (room units); null hides it. It follows the creature each frame. */
  function led(i, point) { pts[i] = point ? { x: point.x, y: point.y } : null; ledFrame(i); }
  function ledFrame(i) {
    const p = pts[i], a = agents[i][0], ox = x(i) - w / 2, oz = -h / 2;
    lines.set(i, p && a ? [ox + a.x, oz + a.y, ox + p.x, oz + p.y] : null);
  }
  /** Room i's creature gets a new brain mid-run, so the network lit inside it matches. */
  function setBrain(i, brain) { brains[i] = brain; mains[i].setBrain(brain); }
  function mark(i) { const a = agents[i][0]; if (a) trails[i].push(a.x, a.y); }
  /** A gain floats up from where creature i stands: a sign and a number, never colour alone. */
  function float(i, id, value) {
    const a = agents[i][0];
    if (!a) return;
    fl.add(x(i) - w / 2 + a.x, -h / 2 + a.y, value, id);
  }
  function frame(dt, t, sees) {
    // Slow frames: the ghosts go first, down to two a room
    if (dt > 0 && ghostly) { slow = slow * 0.9 + dt * 0.1; if (!lean && slow > 1 / 20) { lean = true; ghosts.forEach((l) => l.forEach((g, n) => { if (n >= 2) g.group.visible = false; })); } }
    rooms.forEach((r, i) => {
      const l = agents[i];
      if (!l.length) return;
      if (ghostly) l.forEach((a, n) => { if (ghosts[i][n]?.group.visible) { ghosts[i][n].place(a); if (!calm) ghosts[i][n].animate(dt, t); } });
      else { mains[i].place(l[0]); if (!calm) mains[i].animate(dt, t); }
      r.update(l[0]);
      r.rays(l[0], sees && !ghostly);
    });
    for (let i = 0; i < 3; i++) if (pts[i]) ledFrame(i);
    if (!dt) return; // Calm and stills: the points stay where they were earned
    fl.tick(dt);
  }

  // Frame a span of the rooms inside the part of the canvas the strip and the cards leave free
  function box() {
    const c = stage.canvas.getBoundingClientRect(), r = (q) => (q && q.offsetParent ? q.getBoundingClientRect() : null);
    const top = r(el.querySelector('.mg-raise-banner')) || r(document.querySelector('.mg-goal')), deck = r(el.querySelector('.mg-raise-cards'));
    let y0 = top && top.bottom > c.top && top.bottom < c.bottom - 120 ? top.bottom : c.top, y1 = c.bottom, x0 = c.left, x1 = c.right;
    if (deck && deck.height && deck.top > y0 + 120 && deck.top < c.bottom) { y1 = deck.top; x0 = deck.left; x1 = deck.right; }
    return { x0: (x0 - c.left) / c.width, x1: (x1 - c.left) / c.width, y0: (y0 - c.top) / c.height, y1: (y1 - c.top) / c.height };
  }
  function poseOf(i) {
    // All three: the floors span the cards (their walnut rims may spill past); one room: the whole of it
    const W = i == null ? 3 * w + 2 * GAP : w + 3, cx = i == null ? 0 : x(i), b = box();
    const a = camera.aspect, tv = Math.tan((camera.fov * Math.PI) / 360), s = Math.sin(TILT), c = Math.cos(TILT);
    const d = 1.06 * Math.max(W / (2 * tv * a * (b.x1 - b.x0)), (h * s + 2) / (2 * tv * (b.y1 - b.y0)));
    // Slide the camera along the screen's own axes so the rooms' centre lands in the middle of the box
    const sx = -(b.x0 + b.x1 - 1) * d * tv * a, sy = (b.y0 + b.y1 - 1) * d * tv;
    const look = [cx + sx, sy * c, -sy * s];
    return { pos: [look[0], look[1] + d * s, look[2] + d * c], look };
  }
  /** Fly to room i, or back to all three (null). */
  function focus(i) {
    focused = i;
    if (base) stage.fly(poseOf(i), 900);
  }
  const onResize = () => { if (base) stage.fly(poseOf(focused), 0); };
  addEventListener('resize', onResize);

  function dispose() {
    removeEventListener('resize', onResize);
    stage.canvas.removeEventListener('pointermove', onMove); stage.canvas.style.cursor = '';
    stage.set.remove(...lines.objs); lines.dispose();
    builds++; takeDown();
    holders.forEach((g) => stage.set.remove(g));
    stage.set.remove(lawn); lawn.geometry.dispose(); lawn.material.dispose(); turf.dispose();
    label.dispose();
    fl.clear();
    mains.forEach((m) => m.dispose()); glass.dispose(); ghosts.flat().forEach((g) => g.dispose()); trails.forEach((t) => t.dispose());
  }
  return api;
}
