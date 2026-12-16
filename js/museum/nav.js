// Getting around: free walking (arrow keys, WASD, the walk pad, clicking the floor) over the walkable plan
// in walkmap.js, plus the guided tour's curved glides between stops, and a gentle look that leans
// toward the pointer (hold the right button or Shift to look farther).
import * as THREE from 'three';
import { STOPS, zoneOf as layoutZone, waypoints } from './layout.js'; // positions and routes come from the plan
import { floorAt, groundY, fieldAt, fieldNormal, free, nearestFree, findPath, rayToFloor, warmGrid } from './walkmap.js';

const EYE = 1.62;
const WALK = 4.0, STRAFE = 2.8, TURN = 1.6;   // m/s, m/s, rad/s: arrow-key walking (2x the old 2.0 / 1.4)
const CLICK_WALK = 2.0;                       // m/s, slowest click-to-walk glide (kept at the old speed)
const GLIDE_MAX = 11;                         // m/s, top cruise speed of a tour glide
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LOOK_YAW = 0.13, LOOK_PITCH = 0.07; // how far the gentle look leans (radians)
const KEYS = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', KeyQ: 'sl', KeyE: 'sr' };
const KEY_NAMES = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', q: 'KeyQ', e: 'KeyE' };

export function lookAngles(pos, target) {
  const d = new THREE.Vector3().subVectors(target, pos);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** Which part of the building a point is in: 'lobby', 1, 2, 3, 4 or null. */
export const zoneOf = layoutZone;

export const SPOTS = {
  entrance: STOPS.entrance,
  lobby: STOPS.rotunda,
  blackbox: STOPS.rotunda,
  wing: STOPS.wing,
  door: STOPS.door,
  desk: STOPS.desk,
};

/* ---------- Routing: layout.js supplies waypoints that never cut through a wall, column or plinth ---------- */
function route(from, to) {
  const pts = waypoints(from, to);
  // Drop waypoints that sit on top of each other (e.g. starting at a doorway)
  const clean = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 0.35 || i === pts.length - 1);
  if (clean.length > 2 && clean[clean.length - 1].distanceTo(clean[clean.length - 2]) < 0.35) clean.splice(clean.length - 2, 1);
  // Drop hairpins: the door chain can run past a stop near the doorway and double back, which spins the camera.
  // The dropped tip lies on the same line, so the shortcut stays on the walking line.
  for (let i = 1; i < clean.length - 1; i++) {
    const u = clean[i].clone().sub(clean[i - 1]).setY(0), v = clean[i + 1].clone().sub(clean[i]).setY(0);
    if (u.lengthSq() > 1e-6 && v.lengthSq() > 1e-6 && u.normalize().dot(v.normalize()) < -0.9) { clean.splice(i, 1); i = Math.max(0, i - 2); }
  }
  // Stops stand 0.6 to 1.1 m off the walking line: join it on a slant instead of a short side step and a sharp turn
  if (clean.length > 2 && clean[1].distanceTo(clean[0]) < 1.5) clean.splice(1, 1);
  if (clean.length > 2 && clean[clean.length - 2].distanceTo(clean[clean.length - 1]) < 1.5) clean.splice(clean.length - 2, 1);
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

/* ---------- Path curve: clamped cubic B-spline (C2, so heading and turn rate never snap) ---------- */
function bspline(pts, rMax) {
  const ctl = [pts[0], pts[0], pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], p = pts[i], b = pts[i + 1];
    const r = Math.min(rMax, 0.5 * Math.min(a.distanceTo(p), p.distanceTo(b)));
    ctl.push(p.clone().addScaledVector(a.clone().sub(p).normalize(), r), p, p.clone().addScaledVector(b.clone().sub(p).normalize(), r));
  }
  const last = pts[pts.length - 1];
  ctl.push(last, last, last);
  const path = new THREE.CurvePath();
  const mix = (...wp) => { const v = new THREE.Vector3(); for (let k = 0; k < wp.length; k += 2) v.addScaledVector(wp[k], wp[k + 1]); return v; };
  for (let i = 0; i + 3 < ctl.length; i++) {
    const [p0, p1, p2, p3] = ctl.slice(i, i + 4);
    const b0 = mix(p0, 1 / 6, p1, 4 / 6, p2, 1 / 6), b3 = mix(p1, 1 / 6, p2, 4 / 6, p3, 1 / 6);
    if (b0.distanceTo(b3) < 1e-5) continue; // the tripled ends give zero-length pieces
    path.add(new THREE.CubicBezierCurve3(b0, mix(p1, 2 / 3, p2, 1 / 3), mix(p1, 1 / 3, p2, 2 / 3), b3));
  }
  return path;
}
// True when the original route is itself on blocked ground next to this point (tour routes may cross spots the
// walk map blocks, so only reject what the smoothing made worse).
function nearRouteBlocked(pts, x, z) {
  let bd = Infinity, bx = x, bz = z;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 > 1e-9 ? THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1) : 0;
    const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(px - x, pz - z);
    if (d < bd) { bd = d; bx = px; bz = pz; }
  }
  return !free(bx, bz);
}
function smoothCurve(pts, ground) {
  for (let r = 2; r > 0.1; r /= 2) {
    const c = bspline(pts, r), len = c.getLength();
    if (!(len > 1e-4)) break;
    let ok = true, y0 = floorAt(pts[0].x, pts[0].z);
    for (let s = 0, n = Math.ceil(len / 0.1); s <= n && ok; s++) {
      const q = c.getPointAt(s / n);
      if (!free(q.x, q.z) && !nearRouteBlocked(pts, q.x, q.z)) ok = false;
      const y = floorAt(q.x, q.z);
      if (ground && y0 != null && y != null && Math.abs(y - y0) > 0.3) ok = false; // never step off a stair
      y0 = y;
    }
    if (ok) return c;
  }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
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
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    if (n === 7) {
      // Through the north-west door to the Menagerie's glass cases (its game is menagerie.html)
      add('menagerie', 'The Menagerie', STOPS.menagerie(), { zone: 7 });
      order.push('menagerie');
    } else if (n === 5) {
      // Through the arch in the Lab's side wall to the Workshop
      // The Auditorium first, through the Lab's other arch, then the Workshop
      add('auditorium', 'The Auditorium', STOPS.auditorium(), { zone: 4 });
      add('workshop', 'The Workshop', STOPS.workshop(), { zone: 5 });
      order.push('auditorium', 'workshop');
    } else if (n === 4) {
      // Up the grand stair to the Lab
      add('stairs', 'The grand stair', STOPS.stairs(), { zone: 4 });
      add('lab', 'The Lab', STOPS.lab(), { zone: 4 });
      order.push('stairs', 'lab');
    } else if (n === 6) {
      // Down the cut stair to the Undercroft
      add('descent', 'The stair down', STOPS.descent(), { zone: 6 });
      add('undercroft', 'The Undercroft', STOPS.undercroft(), { zone: 6 });
      order.push('descent', 'undercroft');
    } else {
      add(`wing-${n}`, `Wing ${numeral[n]}: ${names[n]}`, SPOTS.wing(n), { zone: n });
      order.push(`wing-${n}`);
    }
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
  warmGrid(); // fill the click-to-walk route grid in idle time
  let here = 'entrance';
  let away = false;                 // walked off the current stop (the tour label then reads "Near")
  let lastWing = 1;
  let lastNow = performance.now();
  const motion = { gliding: false, walking: false, vel: new THREE.Vector3(), yawRate: 0, pitchRate: 0 };
  // Walking state: held keys (code -> action), how many inputs hold each action, smoothed speeds
  const held = new Map(), pad = new Set();
  const acts = { f: 0, b: 0, l: 0, r: 0, sl: 0, sr: 0 };
  const walk = { f: 0, s: 0, t: 0, idle: 1 };
  let paused = false;
  const N = { x: 0, z: 0 };          // scratch normal (no allocation per frame)
  const prevPos = new THREE.Vector3();
  const POSE = { yaw: 0, pitch: 0 }, POSE2 = { yaw: 0, pitch: 0 };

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
  /** Glide along a curved, wall-safe path to a position facing a target. Resolves on arrival.
   *  opts.path: walk these points instead of the tour route; opts.ground: follow the floor (a walk, no blur). */
  function glide(toPos, toTarget, { duration, path, ground = false } = {}) {
    return new Promise((resolve) => {
      const a = toTarget ? lookAngles(toPos, toTarget) : { yaw, pitch };
      if (isCalm()) { blink(() => { pos.copy(toPos); yaw = a.yaw; pitch = a.pitch; tween?.resolve?.(); tween = null; apply(); }).then(resolve); return; }
      // Already (almost) there: only turn the head. A zero-length curve makes getPointAt divide by zero.
      const pts = pos.distanceTo(toPos) < 0.05 ? null : (path || route(pos, toPos));
      const curve = pts && pts.length >= 2 ? smoothCurve(pts, ground) : null;
      const len = curve ? curve.getLength() : 0;
      if (curve && !(len > 1e-4)) {
        pos.copy(toPos); yaw = a.yaw; pitch = a.pitch; tween?.resolve?.(); tween = null; apply(); resolve(); return;
      }
      let dur = duration ?? THREE.MathUtils.clamp(1000 + len * 26, 1150, 2500);
      let prof = null;
      if (ground && curve) {
        // A walk: ease in over ~0.25 s, stroll, ease out over ~0.4 s (the same feel as walking with keys)
        const ta = 0.25, td = 0.4;
        let v = THREE.MathUtils.clamp(len / 4, CLICK_WALK, 4.2);
        if (len < v * (ta + td) / 2) v = (2 * len) / (ta + td);
        prof = { v, ta, td, T: len / v + (ta + td) / 2 };
        dur = prof.T * 1000;
      }
      // A tour glide: speed up, cruise, slow down. The cruise speed grows with the distance but is capped,
      // so a long move never whips past. (A cubic ease squeezed into 1.2 to 2.5 s peaked at 40 to 50 m/s,
      // which read as a teleport.) An explicit duration sets the pace, under the same cap.
      let cruise = null;
      if (!ground && curve) {
        const ta = 0.55, td = 0.7, ramps = (ta + td) / 2;
        let v = duration ? len / Math.max(0.4, duration / 1000 - ramps) : THREE.MathUtils.clamp(len / 1.6, 3, GLIDE_MAX);
        v = Math.min(v, GLIDE_MAX);
        if (len < v * ramps) v = len / ramps;
        cruise = { v, ta, td, T: len / v + ramps };
        dur = cruise.T * 1000;
      }
      tween?.resolve?.();
      tween = { t0: performance.now(), dur: curve ? dur : 700, curve, len, ground, prof, cruise, to: toPos.clone(), fromYaw: yaw, toYaw: a.yaw, fromPitch: pitch, toPitch: a.pitch, resolve };
    });
  }
  /** Calm mode and reduced motion skip the glide. A short dip to dark hides the cut so the jump is not
   *  jarring; only brightness changes, nothing moves. Resolves once the view is at its new place. */
  let blinkAnim = null, blinkPending = null;
  function blink(move) {
    blinkPending?.(); // a second jump while dimming: finish the first one now
    return new Promise((done) => {
      let fired = false;
      const go = () => {
        if (fired) return;
        fired = true; blinkPending = null;
        move(); done();
        blinkAnim?.cancel();
        blinkAnim = dom.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }) ?? null;
      };
      if (!dom.animate) { go(); return; }
      blinkPending = go;
      blinkAnim?.cancel();
      blinkAnim = dom.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
      blinkAnim.finished.then(go, () => {});
    });
  }
  /** Progress 0..1 along the current tour glide at time fraction t. */
  const progress = (tw, t) => (tw.cruise ? walked(tw.cruise, tw.len, t * tw.cruise.T) / tw.len : ease(t));
  /** The visitor takes over mid-glide: keep the current speed and let walking ease it from there. */
  function cancelGlide() {
    if (!tween) return;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    walk.f = THREE.MathUtils.clamp(motion.vel.x * fx + motion.vel.z * fz, -6, 6);
    walk.s = THREE.MathUtils.clamp(motion.vel.x * -fz + motion.vel.z * fx, -6, 6);
    walk.t = THREE.MathUtils.clamp(motion.yawRate, -2.5, 2.5);
    const r = tween.resolve; tween = null; away = true; r();
  }
  // Arc length walked after t seconds of a ground glide (smoothstep speed ramps at both ends)
  const S = (u) => u * u * u - (u * u * u * u) / 2;
  function walked(p, len, t) {
    if (t <= 0) return 0;
    if (t >= p.T) return len;
    if (t < p.ta) return p.v * p.ta * S(t / p.ta);
    if (t > p.T - p.td) return len - p.v * p.td * S((p.T - t) / p.td);
    return p.v * p.ta / 2 + p.v * (t - p.ta);
  }
  // Pose at eased progress e along the current tween
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
  function pose(tw, e, outPos, out) {
    e = THREE.MathUtils.clamp(e, 0, 1);
    if (tw.curve) tw.curve.getPointAt(e, outPos);
    else outPos.copy(tw.to);   // turning in place
    let y = tw.fromYaw + wrapAngle(tw.toYaw - tw.fromYaw) * e;
    let p = tw.fromPitch + (tw.toPitch - tw.fromPitch) * e;
    if (tw.len > 3) {
      // Long moves face the way they travel, then settle on the stop's view
      // Face a point 1.5 m ahead: it averages the heading over each bend instead of tracking every turn
      tw.curve.getPointAt(Math.min(1, e + 1.5 / tw.len), tmpT).sub(outPos);
      if (tmpT.x * tmpT.x + tmpT.z * tmpT.z < 0.01) tw.curve.getTangentAt(e, tmpT);
      const ty = Math.atan2(-tmpT.x, -tmpT.z);
      const a = smooth(0, 0.35, e), b = smooth(0.55, 1, e);
      // Keep each turn continuous with last frame's: a plain wrap flips to the other way round at 180 degrees
      const keep = (d, prev) => (prev == null ? d : d + 2 * Math.PI * Math.round((prev - d) / (2 * Math.PI)));
      const da = tw.da = keep(wrapAngle(ty - tw.fromYaw), tw.da);
      const y1 = tw.fromYaw + da * a;
      const db = tw.db = keep(wrapAngle(tw.toYaw - y1), tw.db);
      y = y1 + db * b;
      const p1 = tw.fromPitch + (-0.04 - tw.fromPitch) * a;
      p = p1 + (tw.toPitch - p1) * b;
    }
    out.yaw = y; out.pitch = p;
    return out;
  }

  /* ---------- Walking with collision ---------- */
  const input = (k) => acts[k] > 0 || pad.has(k);
  /**
   * Collide and slide: take the step; if it would end inside a wall or object, keep only the part of it that
   * runs along the surface (the field's normal), then ease back out to the surface. Corners stop the step.
   */
  const SOFT = 0.14;   // within this much of a surface, the part of a step heading into it fades out (no hard bump)
  function step(sx, sz) {
    const f0 = fieldAt(pos.x, pos.z);
    let nx = pos.x + sx, nz = pos.z + sz;
    let f = fieldAt(nx, nz);
    if (f >= 0 && f < SOFT && fieldNormal(nx, nz, N)) {
      const d = sx * N.x + sz * N.z;
      if (d < 0) {
        const k = 1 - f / SOFT;
        sx -= d * N.x * k; sz -= d * N.z * k;
        nx = pos.x + sx; nz = pos.z + sz;
        f = fieldAt(nx, nz);
      }
    }
    if (f < 0 && f < f0) {
      if (!fieldNormal(nx, nz, N)) return false;
      const d = sx * N.x + sz * N.z;
      if (d < 0) { sx -= d * N.x; sz -= d * N.z; }
      nx = pos.x + sx; nz = pos.z + sz;
      for (let i = 0; i < 3; i++) {
        f = fieldAt(nx, nz);
        if (f >= 0 || !fieldNormal(nx, nz, N)) break;
        nx += N.x * (-f + 1e-4); nz += N.z * (-f + 1e-4);
      }
      f = fieldAt(nx, nz);
      const moved = Math.hypot(nx - pos.x, nz - pos.z), want = Math.hypot(sx, sz);
      if ((f < 0 && f < f0 - 1e-5) || moved > want * 1.5 + 0.004) return false; // a corner, or a push that would jerk
    }
    // Never step off the edge of a stair
    const y0 = floorAt(pos.x, pos.z), y1 = floorAt(nx, nz);
    if (y0 != null && y1 != null && Math.abs(y1 - y0) > 0.3) return false;
    pos.x = nx; pos.z = nz;
    return true;
  }
  function moveBy(mx, mz) {
    const len = Math.hypot(mx, mz);
    if (len < 1e-7) return;
    const n = Math.ceil(len / 0.04);
    for (let i = 0; i < n; i++) if (!step(mx / n, mz / n)) break;
  }
  const TAU = 0.05, TAU_TURN = 0.07;   // ease time constants: about 150 ms to full speed or to a stop
  function walkUpdate(dt) {
    const f = (input('f') ? 1 : 0) - (input('b') ? 1 : 0);
    const t = (input('l') ? 1 : 0) - (input('r') ? 1 : 0);
    const s = (input('sr') ? 1 : 0) - (input('sl') ? 1 : 0);
    if (paused) { walk.f = walk.s = walk.t = 0; return false; }
    if ((f || t || s) && tween) cancelGlide(); // the visitor takes over, at the glide's current speed
    if (tween) { walk.idle += dt; return false; }
    const calm = isCalm();
    const k = calm ? 1 : 1 - Math.exp(-dt / TAU), kt = calm ? 1 : 1 - Math.exp(-dt / TAU_TURN);
    walk.f += (f * WALK - walk.f) * k;
    walk.s += (s * STRAFE - walk.s) * k;
    walk.t += (t * TURN - walk.t) * kt;
    if (!f && Math.abs(walk.f) < 0.01) walk.f = 0;
    if (!s && Math.abs(walk.s) < 0.01) walk.s = 0;
    if (!t && Math.abs(walk.t) < 0.01) walk.t = 0;
    if (!(walk.f || walk.s || walk.t)) { walk.idle += dt; return false; }
    walk.idle = 0;
    away = true;
    yaw += walk.t * dt;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const x0 = pos.x, z0 = pos.z;
    moveBy((fx * walk.f - fz * walk.s) * dt, (fz * walk.f + fx * walk.s) * dt);
    motion.vel.set((pos.x - x0) / dt, 0, (pos.z - z0) / dt);
    // Level the head while walking
    if (walk.f || walk.s) pitch += (0 - pitch) * (calm ? 1 : 1 - Math.exp(-dt * 1.6));
    return true;
  }
  /** After walking stops: the tour picks up from the nearest stop in this area. */
  function settle() {
    const z = zoneOf(pos);
    let best = null, bd = Infinity;
    for (const st of stops.values()) {
      if (st.zone !== z) continue;
      const d = Math.hypot(st.pos.x - pos.x, st.pos.z - pos.z) + Math.abs(st.pos.y - pos.y) * 2;
      if (d < bd) { bd = d; best = st; }
    }
    if (!best) return;
    here = best.id;
    if (typeof best.zone === 'number') lastWing = best.zone;
    away = bd > 0.6;
  }

  function update(now) {
    const dt = Math.max(1e-3, Math.min(0.1, (now - lastNow) / 1000));
    lastNow = now;
    const walking = walkUpdate(dt);
    motion.walking = walking;
    motion.gliding = !!tween && !tween.ground;   // blur for tour glides only
    if (tween && tween.prof) {
      // A click-to-walk: follow the route at walking pace, face the way you go, ride the floor
      const tw = tween, p = tw.prof;
      const t = Math.max(0, (now - tw.t0) / 1000);
      prevPos.copy(pos);
      tw.curve.getPointAt(THREE.MathUtils.clamp(walked(p, tw.len, t) / tw.len, 0, 1), tmpP);
      pos.x = tmpP.x; pos.z = tmpP.z;
      const gy = floorAt(pos.x, pos.z) ?? groundY(pos.x, pos.z);
      pos.y += (gy + EYE - pos.y) * (1 - Math.exp(-dt / 0.1));
      tw.curve.getTangentAt(THREE.MathUtils.clamp((walked(p, tw.len, t) + 0.5) / tw.len, 0, 1), tmpT);
      if (tmpT.x * tmpT.x + tmpT.z * tmpT.z > 1e-6) {
        const want = Math.atan2(-tmpT.x, -tmpT.z), prevYaw = yaw;
        yaw += wrapAngle(want - yaw) * (1 - Math.exp(-dt / 0.22));
        motion.yawRate = (yaw - prevYaw) / dt;
      }
      pitch += (-0.03 - pitch) * (1 - Math.exp(-dt / 0.3));
      motion.vel.subVectors(pos, prevPos).divideScalar(dt);
      if (t >= p.T) { pos.y = gy + EYE; const r = tw.resolve; tween = null; r(); }
    } else if (tween) {
      // The frame timestamp can be a little earlier than the glide's start time, so clamp to 0..1;
      // a negative position on the curve indexes point -1 and throws inside three.js.
      let t = THREE.MathUtils.clamp((now - tween.t0) / tween.dur, 0, 1);
      if (!Number.isFinite(t)) t = 1;
      if (freezeAt != null) t = Math.min(t, freezeAt);
      const e = progress(tween, t);
      const o = pose(tween, e, pos, POSE);
      yaw = o.yaw; pitch = o.pitch;
      // Analytic velocity (so a frozen debug glide still reports its speed)
      const h = 1 / 120;
      const t2 = Math.min(1, t + h / (tween.dur / 1000));
      const o2 = pose(tween, progress(tween, t2), tmpP, POSE2);
      const span = Math.max(1e-4, (t2 - t) * tween.dur / 1000);
      motion.vel.subVectors(tmpP, pos).divideScalar(span);
      motion.yawRate = wrapAngle(o2.yaw - yaw) / span;
      motion.pitchRate = (o2.pitch - pitch) / span;
      if (t >= 1) { const r = tween.resolve; tween = null; r(); }
    } else {
      if (!walking) motion.vel.set(0, 0, 0);
      motion.yawRate = walking ? walk.t : 0; motion.pitchRate = 0;
      // The eye rides the floor while walking (and settles for a moment after)
      if (walk.idle < 0.8) {
        const gy = floorAt(pos.x, pos.z) ?? groundY(pos.x, pos.z);
        pos.y += (gy + EYE - pos.y) * (isCalm() ? 1 : 1 - Math.exp(-dt / 0.1));
      }
      if (walk.idle >= 0.3 && walk.idle - dt < 0.3) settle();
    }
    // Gentle look: ease toward the pointer target, recentre when it leaves
    const calm = isCalm();
    const k = calm ? 1 : 1 - Math.exp(-dt * 3.2);
    lookYaw += ((calm ? 0 : lookTY) - lookYaw) * k;
    lookPitch += ((calm ? 0 : lookTP) - lookPitch) * k;
    // Exhibit shifts to the left third while a panel is open
    const ks = calm ? 1 : 1 - Math.exp(-dt * 7.7);
    shift += (shiftTarget - shift) * ks;
    if (Math.abs(shift - shiftTarget) < 0.001) shift = shiftTarget;
    if (shift > 0.0005) {
      const w = dom.clientWidth, hh = dom.clientHeight, narrow = w < 760;
      camera.setViewOffset(w, hh, narrow ? 0 : w * 0.22 * shift, narrow ? hh * 0.26 * shift : 0, w, hh);
    } else if (camera.view?.enabled) camera.clearViewOffset();
    apply();
    moveFns.forEach((fn) => fn(pos, yaw));
  }

  /* ---------- Look: gentle lean (mouse), right button or Shift to turn farther, swipe nudge (touch) ---------- */
  let swipe = null, swiped = false, turning = null, lastMouse = null;
  const turnBy = (dx, dy) => {
    if (tween) return;
    yaw -= dx * 0.0042;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0032, -0.85, 0.7);
  };
  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  dom.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      const prev = lastMouse;
      lastMouse = { x: e.clientX, y: e.clientY };
      if (turning || e.shiftKey) {
        if (prev) turnBy(e.clientX - prev.x, e.clientY - prev.y);
        return; // the gentle look holds still while turning
      }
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
  dom.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { lookTY = 0; lookTP = 0; lastMouse = null; } });
  document.addEventListener('mouseleave', () => { lookTY = 0; lookTP = 0; });
  dom.addEventListener('pointerdown', (e) => {
    swiped = false;
    if (e.pointerType === 'mouse' && e.button === 2) { turning = { id: e.pointerId }; lastMouse = { x: e.clientX, y: e.clientY }; dom.setPointerCapture?.(e.pointerId); return; }
    if (e.pointerType !== 'mouse') swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  const endSwipe = (e) => {
    if (turning && e.pointerId === turning.id && (e.type !== 'pointerup' || e.button === 2)) turning = null;
    if (!swipe || e.pointerId !== swipe.id) return;
    swiped = swipe.moved; swipe = null;
    lookTY = 0; lookTP = 0; // spring back
  };
  window.addEventListener('pointerup', endSwipe);
  window.addEventListener('pointercancel', endSwipe);
  window.addEventListener('blur', () => { releaseAll(); turning = null; });

  /* ---------- Stops ---------- */
  function resolveId(id) {
    if (id == null) return null;
    id = String(id);
    if (stops.has(id)) return id;
    if (id === 'lobby' || id === 'blackbox') return 'rotunda';
    if (/^(?:door-|wing-)?4$/.test(id)) return 'lab';
    if (/^(?:door-|wing-)?5$/.test(id)) return 'workshop';
    if (/^(?:door-|wing-)?6$/.test(id)) return 'undercroft';
    if (/^(?:door-|wing-)?7$/.test(id)) return 'menagerie';
    const m = /^(?:door-|wing-)?([123])$/.exec(id);
    if (m) return `wing-${m[1]}`;
    return null;
  }
  function goTo(id, opts) {
    const sid = resolveId(id);
    if (!sid) return Promise.resolve(false);
    here = sid; away = false;
    const st = stops.get(sid);
    if (typeof st.zone === 'number') lastWing = st.zone;
    return glide(st.pos, st.target, opts).then(() => {
      if (here === sid && !away) arriveFns.forEach((fn) => { try { fn(sid, st); } catch (err) { console.error(err); } });
      return true;
    });
  }
  function jumpTo(id) {
    const sid = resolveId(id);
    if (!sid) return false;
    here = sid; away = false; const st = stops.get(sid);
    if (typeof st.zone === 'number') lastWing = st.zone;
    set(st); return true;
  }
  function neighbour(dir) {
    if (here === 'desk') return dir > 0 ? 'rotunda' : 'entrance';
    if (away && dir < 0) return here;            // Back from a walk returns to the nearest stop first
    let i = order.indexOf(here);
    if (i < 0) i = 0;
    const j = i + dir;
    if (j >= order.length) return 'rotunda';   // after the last vault, walk back to the Black Box
    if (j < 0) return null;
    return order[j];
  }
  const step1 = (dir) => { const id = neighbour(dir); if (id) goTo(id); return id; };

  /** Walk to a floor point along a safe route (click or tap on the floor). */
  function walkTo(p) {
    const end = nearestFree(p.x, p.z, 1.2);
    if (!end) return Promise.resolve(false);
    const path = findPath(pos, end);
    if (!path) return Promise.resolve(false);
    const pts = path.map((q, i) => new THREE.Vector3(q.x, i === 0 ? pos.y : groundY(q.x, q.z) + EYE, q.z));
    pts[0].copy(pos);
    if (pts.length === 2) pts.splice(1, 0, pts[0].clone().lerp(pts[1], 0.5));
    const last = pts[pts.length - 1], prev = pts[pts.length - 2];
    const dir = new THREE.Vector3(last.x - prev.x, 0, last.z - prev.z);
    if (dir.lengthSq() < 1e-6) dir.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const target = last.clone().addScaledVector(dir.normalize(), 4).setY(last.y - 0.15);
    away = true; walk.idle = 1;
    return glide(last, target, { path: pts, ground: true }).then(() => { settle(); return true; });
  }

  /** Arrow keys and WASD walk (Q/E strafe), [ and ] step the tour. Returns true when the key was used. */
  function handleKey(e) {
    if (e.key === '[') { step1(-1); return true; }
    if (e.key === ']') { step1(1); return true; }
    const code = KEYS[e.code] ? e.code : KEY_NAMES[e.key?.toLowerCase?.()] || e.key;
    const act = KEYS[code];
    if (!act) return false;
    if (!held.has(code)) { held.set(code, act); acts[act]++; } // key repeat changes nothing
    return true;
  }
  function handleKeyUp(e) {
    const code = KEYS[e.code] ? e.code : KEY_NAMES[e.key?.toLowerCase?.()] || e.key;
    const act = held.get(code);
    if (!act) return false;
    held.delete(code); acts[act]--;
    return true;
  }
  function releaseAll() { held.clear(); pad.clear(); for (const k in acts) acts[k] = 0; }

  const api = {
    goTo: (id) => goTo(id),
    current: () => here,
    onArrive(fn) { arriveFns.add(fn); return () => arriveFns.delete(fn); },
  };

  return {
    get pos() { return pos; }, get yaw() { return yaw + lookYaw; },
    set, glide, update, goTo, jumpTo, handleKey, handleKeyUp, api, motion, walkTo,
    next: () => step1(1), prev: () => step1(-1),
    current: () => here,
    get away() { return away; },
    /** True when standing at stop id (not walked off it). */
    atStop: (id) => here === resolveId(id) && !away,
    setHere(id) { const sid = resolveId(id); if (sid) { here = sid; away = false; const z = stops.get(sid).zone; if (typeof z === 'number') lastWing = z; } },
    stop: (id) => stops.get(resolveId(id) || ''),
    nameOf: (id) => stops.get(id)?.name || '',
    neighbour,
    resolveId,
    freeze(t) { freezeAt = t; },
    consumeDrag() { const d = swiped; swiped = false; return d; },
    get busy() { return !!tween || motion.walking; },   // gliding or walking (the Black Box waits for this)
    get moving() { return !!tween || motion.walking; },
    setShift(on) { shiftTarget = on ? 1 : 0; },
    /** Hold or release a walk pad direction: 'f', 'b', 'l', 'r', 'sl', 'sr'. */
    press(dir, on) { if (on) pad.add(dir); else pad.delete(dir); },
    /** Stop walking and ignore walk input (while a room panel is open). */
    pause(on) { paused = !!on; releaseAll(); },
    /** Where a pick ray meets walkable floor, or null. */
    floorTarget(ray, maxDist) {
      const p = rayToFloor(ray, maxDist);
      if (!p) return null;
      const q = nearestFree(p.x, p.z, 1.0);
      return q ? { x: q.x, y: groundY(q.x, q.z), z: q.z } : null;
    },
    canStand: (x, z) => free(x, z),
    onMove(fn) { moveFns.add(fn); },
    onArrive: api.onArrive,
    EYE,
  };
}
