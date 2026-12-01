// Guided stops: a fixed tour graph, curved glides routed through the doorways,
// and a gentle look that leans toward the pointer. No floor walking.
import * as THREE from 'three';
import { LOBBY, HALL_W, HALL_LEN, WINGS, hallToWorld, worldToHall } from './scene.js';

const EYE = 1.62;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LOOK_YAW = 0.13, LOOK_PITCH = 0.07; // how far the gentle look leans (radians)
const BOX_R = 2.7;                        // keep glides this far from the Black Box

export function lookAngles(pos, target) {
  const d = new THREE.Vector3().subVectors(target, pos);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** Which part of the building a point is in: 'lobby', 1, 2, 3 or null. */
export function zoneOf(p) {
  if (Math.abs(p.x) <= LOBBY && Math.abs(p.z) <= LOBBY) return 'lobby';
  for (const n of [1, 2, 3]) {
    const l = worldToHall(n, p);
    if (Math.abs(l.x) <= HALL_W && l.z <= 0.2 && l.z >= -HALL_LEN) return n;
  }
  return null;
}

export const SPOTS = {
  entrance: () => ({ pos: new THREE.Vector3(0, 1.7, LOBBY - 0.6), target: new THREE.Vector3(0, 1.9, -LOBBY) }),
  lobby: () => ({ pos: new THREE.Vector3(0.4, EYE, 2.9), target: new THREE.Vector3(0, 1.45, 0) }),
  blackbox: () => ({ pos: new THREE.Vector3(0.4, EYE, 2.9), target: new THREE.Vector3(0, 1.45, 0) }),
  wing: (n) => ({ pos: hallToWorld(n, 0, EYE, -1.2), target: hallToWorld(n, 0, 1.5, -HALL_LEN) }),
  door: (n) => ({ pos: WINGS[n].pos.clone().multiplyScalar(0.55).setY(EYE), target: hallToWorld(n, 0, 2.1, -HALL_LEN * 0.5) }),
  desk: () => ({ pos: new THREE.Vector3(2.6, EYE, 6.4), target: new THREE.Vector3(5.6, 1.2, 4.2) }),
};

/* ---------- Routing: waypoints that never cut through a wall or the Black Box ---------- */
function aroundBox(a, b, out) {
  // If the lobby segment a->b passes too close to the Black Box, bend it around the near side.
  const ab = new THREE.Vector2(b.x - a.x, b.z - a.z);
  const len2 = ab.lengthSq();
  if (len2 < 1e-6) return;
  const t = THREE.MathUtils.clamp(-(a.x * ab.x + a.z * ab.y) / len2, 0, 1);
  const cx = a.x + ab.x * t, cz = a.z + ab.y * t;
  const d = Math.hypot(cx, cz);
  if (d >= BOX_R || t <= 0.02 || t >= 0.98) return;
  let nx = cx, nz = cz;
  if (d < 0.05) { nx = -ab.y; nz = ab.x; } // dead centre: pick a side
  const k = (BOX_R + 0.6) / Math.hypot(nx, nz);
  out.push(new THREE.Vector3(nx * k, EYE, nz * k));
}
function route(from, to) {
  const za = zoneOf(from) ?? 'lobby', zb = zoneOf(to) ?? 'lobby';
  const pts = [from.clone()];
  const lobbyLeg = (a, b) => aroundBox(a, b, pts);
  if (za === zb) {
    if (za === 'lobby') lobbyLeg(from, to);
  } else {
    let last = from;
    if (za !== 'lobby') {
      const inA = hallToWorld(za, 0, EYE, -1.0), outA = hallToWorld(za, 0, EYE, 1.0);
      pts.push(inA, outA); last = outA;
    }
    if (zb !== 'lobby') {
      const outB = hallToWorld(zb, 0, EYE, 1.0), inB = hallToWorld(zb, 0, EYE, -1.0);
      lobbyLeg(last, outB);
      pts.push(outB, inB);
    } else lobbyLeg(last, to);
  }
  pts.push(to.clone());
  // Drop waypoints that sit on top of each other (e.g. starting at a doorway)
  const clean = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 0.35 || i === pts.length - 1);
  if (clean.length > 2 && clean[clean.length - 1].distanceTo(clean[clean.length - 2]) < 0.35) clean.splice(clean.length - 2, 1);
  if (clean.length === 2) {
    // Two points: bend gently through a midpoint so the move reads as a walk, not a slide
    const [a, b] = clean;
    const mid = a.clone().lerp(b, 0.5);
    const side = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x);
    const bend = Math.min(0.55, a.distanceTo(b) * 0.07);
    if (side.lengthSq() > 1e-6) mid.addScaledVector(side.normalize(), bend);
    mid.y += Math.min(0.06, a.distanceTo(b) * 0.01);
    clean.splice(1, 0, mid);
  }
  return clean;
}

/* ---------- The tour graph ---------- */
function buildStops(exhibits, hero) {
  const stops = new Map();
  const add = (id, name, spot, extra = {}) => stops.set(id, { id, name, ...spot, ...extra });
  add('entrance', 'Entrance', SPOTS.entrance(), { zone: 'lobby' });
  add('rotunda', 'The Black Box', hero ? { pos: hero.pos.clone(), target: hero.target.clone() } : SPOTS.blackbox(), { zone: 'lobby' });
  add('desk', 'Visitor Desk', SPOTS.desk(), { zone: 'lobby' });
  const names = { 1: 'How It Works', 2: 'Learning With It', 3: 'Living With It' };
  const numeral = { 1: 'I', 2: 'II', 3: 'III' };
  const order = ['entrance', 'rotunda'];
  for (const n of [1, 2, 3]) {
    add(`wing-${n}`, `Wing ${numeral[n]}: ${names[n]}`, SPOTS.wing(n), { zone: n });
    order.push(`wing-${n}`);
    const inWing = exhibits.filter((e) => e.wing === n).sort((a, b) => (a.kind === 'escape') - (b.kind === 'escape'));
    for (const e of inWing) {
      add(e.id, `${e.id} ${e.title}`, { pos: e.back.pos.clone(), target: e.back.target.clone() }, { zone: n, exhibit: e.id });
      order.push(e.id);
    }
  }
  return { stops, order };
}

export function createNav(camera, dom, { isCalm, exhibits = [], hero = null }) {
  const pos = new THREE.Vector3();
  let yaw = 0, pitch = 0;          // base view; the gentle look adds on top
  let lookYaw = 0, lookPitch = 0, lookTY = 0, lookTP = 0;
  let tween = null;
  let freezeAt = null;              // debug: hold a glide part-way (for screenshots)
  const moveFns = new Set(), arriveFns = new Set();
  let shift = 0, shiftTarget = 0;
  const { stops, order } = buildStops(exhibits, hero);
  let here = 'entrance';
  let lastWing = 1;
  let lastNow = performance.now();
  const motion = { gliding: false, vel: new THREE.Vector3(), yawRate: 0, pitchRate: 0 };

  function apply() {
    camera.position.copy(pos);
    camera.rotation.set(THREE.MathUtils.clamp(pitch + lookPitch, -1.2, 1.0), yaw + lookYaw, 0, 'YXZ');
  }
  function set(spot) {
    pos.copy(spot.pos);
    const a = lookAngles(spot.pos, spot.target);
    yaw = a.yaw; pitch = a.pitch;
    tween = null; apply();
  }
  /** Glide along a curved, wall-safe path to a position facing a target. Resolves on arrival. */
  function glide(toPos, toTarget, { duration } = {}) {
    return new Promise((resolve) => {
      const a = toTarget ? lookAngles(toPos, toTarget) : { yaw, pitch };
      if (isCalm()) { pos.copy(toPos); yaw = a.yaw; pitch = a.pitch; tween?.resolve?.(); tween = null; apply(); resolve(); return; }
      const curve = new THREE.CatmullRomCurve3(route(pos, toPos), false, 'centripetal');
      const len = curve.getLength();
      const dur = duration ?? THREE.MathUtils.clamp(1000 + len * 26, 1150, 2500);
      tween?.resolve?.();
      tween = { t0: performance.now(), dur, curve, len, fromYaw: yaw, toYaw: a.yaw, fromPitch: pitch, toPitch: a.pitch, resolve };
    });
  }
  // Pose at eased progress e along the current tween
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
  function pose(tw, e, outPos) {
    tw.curve.getPointAt(e, outPos);
    let y = tw.fromYaw + wrapAngle(tw.toYaw - tw.fromYaw) * e;
    let p = tw.fromPitch + (tw.toPitch - tw.fromPitch) * e;
    if (tw.len > 3) {
      // Long moves face the way they travel, then settle on the stop's view
      tw.curve.getTangentAt(Math.min(1, e + 0.04), tmpT);
      const ty = Math.atan2(-tmpT.x, -tmpT.z);
      const a = smooth(0, 0.35, e), b = smooth(0.55, 1, e);
      const y1 = tw.fromYaw + wrapAngle(ty - tw.fromYaw) * a;
      y = y1 + wrapAngle(tw.toYaw - y1) * b;
      const p1 = tw.fromPitch + (-0.04 - tw.fromPitch) * a;
      p = p1 + (tw.toPitch - p1) * b;
    }
    return { yaw: y, pitch: p };
  }
  function update(now) {
    const dt = Math.max(1e-3, Math.min(0.1, (now - lastNow) / 1000));
    lastNow = now;
    motion.gliding = !!tween;
    if (tween) {
      let t = Math.min(1, (now - tween.t0) / tween.dur);
      if (freezeAt != null) t = Math.min(t, freezeAt);
      const e = ease(t);
      const o = pose(tween, e, pos);
      yaw = o.yaw; pitch = o.pitch;
      // Analytic velocity (so a frozen debug glide still reports its speed)
      const h = 1 / 120;
      const t2 = Math.min(1, t + h / (tween.dur / 1000));
      const o2 = pose(tween, ease(t2), tmpP);
      const span = Math.max(1e-4, (t2 - t) * tween.dur / 1000);
      motion.vel.subVectors(tmpP, pos).divideScalar(span);
      motion.yawRate = wrapAngle(o2.yaw - yaw) / span;
      motion.pitchRate = (o2.pitch - pitch) / span;
      if (t >= 1) { const r = tween.resolve; tween = null; r(); }
    } else { motion.vel.set(0, 0, 0); motion.yawRate = 0; motion.pitchRate = 0; }
    // Gentle look: ease toward the pointer target, recentre when it leaves
    const calm = isCalm();
    const k = calm ? 1 : 1 - Math.exp(-dt * 3.2);
    lookYaw += ((calm ? 0 : lookTY) - lookYaw) * k;
    lookPitch += ((calm ? 0 : lookTP) - lookPitch) * k;
    // Exhibit shifts to the left third while a panel is open
    const ks = calm ? 1 : 0.12;
    shift += (shiftTarget - shift) * ks;
    if (Math.abs(shift - shiftTarget) < 0.001) shift = shiftTarget;
    const w = dom.clientWidth, hh = dom.clientHeight;
    if (shift > 0.0005) {
      const narrow = w < 760;
      camera.setViewOffset(w, hh, narrow ? 0 : w * 0.22 * shift, narrow ? hh * 0.26 * shift : 0, w, hh);
    } else if (camera.view?.enabled) camera.clearViewOffset();
    apply();
    moveFns.forEach((fn) => fn(pos, yaw));
  }

  /* ---------- Gentle look (mouse) and swipe nudge (touch) ---------- */
  let swipe = null, swiped = false;
  dom.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      const r = dom.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      lookTY = -nx * LOOK_YAW; lookTP = -ny * LOOK_PITCH;
    } else if (swipe && e.pointerId === swipe.id) {
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.hypot(dx, dy) > 8) swipe.moved = true;
      lookTY = THREE.MathUtils.clamp(dx * 0.003, -LOOK_YAW * 1.6, LOOK_YAW * 1.6);
      lookTP = THREE.MathUtils.clamp(dy * 0.003, -LOOK_PITCH * 1.6, LOOK_PITCH * 1.6);
    }
  });
  dom.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { lookTY = 0; lookTP = 0; } });
  document.addEventListener('mouseleave', () => { lookTY = 0; lookTP = 0; });
  dom.addEventListener('pointerdown', (e) => {
    swiped = false;
    if (e.pointerType !== 'mouse') swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  const endSwipe = (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    swiped = swipe.moved; swipe = null;
    lookTY = 0; lookTP = 0; // spring back
  };
  window.addEventListener('pointerup', endSwipe);
  window.addEventListener('pointercancel', endSwipe);

  /* ---------- Stops ---------- */
  function resolveId(id) {
    if (id == null) return null;
    id = String(id);
    if (stops.has(id)) return id;
    if (id === 'lobby' || id === 'blackbox') return 'rotunda';
    const m = /^(?:door-|wing-)?([123])$/.exec(id);
    if (m) return `wing-${m[1]}`;
    return null;
  }
  function goTo(id, opts) {
    const sid = resolveId(id);
    if (!sid) return Promise.resolve(false);
    here = sid;
    const st = stops.get(sid);
    if (typeof st.zone === 'number') lastWing = st.zone;
    return glide(st.pos, st.target, opts).then(() => {
      if (here === sid) arriveFns.forEach((fn) => { try { fn(sid, st); } catch (err) { console.error(err); } });
      return true;
    });
  }
  function jumpTo(id) {
    const sid = resolveId(id);
    if (!sid) return false;
    here = sid; const st = stops.get(sid);
    if (typeof st.zone === 'number') lastWing = st.zone;
    set(st); return true;
  }
  function neighbour(dir) {
    if (here === 'desk') return dir > 0 ? 'rotunda' : 'entrance';
    let i = order.indexOf(here);
    if (i < 0) i = 0;
    const j = i + dir;
    if (j >= order.length) return 'rotunda';   // after the last vault, walk back to the Black Box
    if (j < 0) return null;
    return order[j];
  }
  const step = (dir) => { const id = neighbour(dir); if (id) goTo(id); return id; };
  function inward() {
    const st = stops.get(here);
    if (here === 'entrance' || here === 'desk') return goTo('rotunda');
    if (here === 'rotunda') return goTo(`wing-${lastWing}`);
    if (here.startsWith('wing-')) return step(1);
    if (st?.exhibit && !st.exhibit.endsWith('.E')) return step(1);
    return null;
  }
  function outward() {
    const st = stops.get(here);
    if (st?.exhibit) return goTo(`wing-${st.zone}`);
    if (here.startsWith('wing-')) return goTo('rotunda');
    if (here === 'rotunda' || here === 'desk') return goTo('entrance');
    return null;
  }
  /** Arrow keys and W/S. Returns true when the key was used. */
  function handleKey(e) {
    const k = e.key;
    if (k === 'ArrowRight') step(1);
    else if (k === 'ArrowLeft') step(-1);
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') inward();
    else if (k === 'ArrowDown' || k === 's' || k === 'S') outward();
    else return false;
    return true;
  }

  const api = {
    goTo: (id) => goTo(id),
    current: () => here,
    onArrive(fn) { arriveFns.add(fn); return () => arriveFns.delete(fn); },
  };

  return {
    get pos() { return pos; }, get yaw() { return yaw + lookYaw; },
    set, glide, update, goTo, jumpTo, handleKey, api, motion,
    next: () => step(1), prev: () => step(-1),
    current: () => here,
    setHere(id) { const sid = resolveId(id); if (sid) { here = sid; const z = stops.get(sid).zone; if (typeof z === 'number') lastWing = z; } },
    stop: (id) => stops.get(resolveId(id) || ''),
    nameOf: (id) => stops.get(id)?.name || '',
    neighbour,
    resolveId,
    freeze(t) { freezeAt = t; },
    consumeDrag() { const d = swiped; swiped = false; return d; },
    get busy() { return !!tween; },
    setShift(on) { shiftTarget = on ? 1 : 0; },
    onMove(fn) { moveFns.add(fn); },
    onArrive: api.onArrive,
    EYE,
  };
}
