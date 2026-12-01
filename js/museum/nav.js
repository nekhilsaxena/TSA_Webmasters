// Click-to-walk camera: glide to spots, drag to look, arrow keys to turn and step.
import * as THREE from 'three';
import { LOBBY, HALL_W, HALL_LEN, WINGS, hallToWorld, worldToHall } from './scene.js';

const EYE = 1.62;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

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

/** Keep a walking target on the floor, inside the walls and off the plinths. */
export function clampWalk(p, obstacles) {
  const q = p.clone(); q.y = EYE;
  const z = zoneOf(q);
  if (z === 'lobby') {
    const m = LOBBY - 0.7;
    q.x = THREE.MathUtils.clamp(q.x, -m, m); q.z = THREE.MathUtils.clamp(q.z, -m, m);
  } else if (z) {
    const l = worldToHall(z, q);
    l.x = THREE.MathUtils.clamp(l.x, -HALL_W + 0.7, HALL_W - 0.7);
    l.z = THREE.MathUtils.clamp(l.z, -HALL_LEN + 2.2, 0.5);
    q.copy(hallToWorld(z, l.x, EYE, l.z));
  } else return null;
  for (const o of obstacles) {
    const d = Math.hypot(q.x - o.x, q.z - o.z);
    if (d < o.r) {
      const a = Math.atan2(q.z - o.z, q.x - o.x);
      q.x = o.x + Math.cos(a) * o.r; q.z = o.z + Math.sin(a) * o.r;
    }
  }
  return q;
}

export const SPOTS = {
  entrance: () => ({ pos: new THREE.Vector3(0, 1.7, LOBBY - 0.6), target: new THREE.Vector3(0, 1.9, -LOBBY) }),
  lobby: () => ({ pos: new THREE.Vector3(2.4, EYE, 7.6), target: new THREE.Vector3(-1.4, 1.5, -2.5) }),
  blackbox: () => ({ pos: new THREE.Vector3(0.4, EYE, 2.9), target: new THREE.Vector3(0, 1.45, 0) }),
  wing: (n) => ({ pos: hallToWorld(n, 0, EYE, -1.2), target: hallToWorld(n, 0, 1.5, -HALL_LEN) }),
  door: (n) => ({ pos: WINGS[n].pos.clone().multiplyScalar(0.55).setY(EYE), target: hallToWorld(n, 0, 2.1, -HALL_LEN * 0.5) }),
};

export function createNav(camera, dom, { isCalm }) {
  const pos = new THREE.Vector3();
  let yaw = 0, pitch = 0;
  let tween = null;
  const listeners = new Set();
  let shift = 0, shiftTarget = 0;

  function apply() {
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  function set(spot) {
    pos.copy(spot.pos);
    const a = lookAngles(spot.pos, spot.target);
    yaw = a.yaw; pitch = a.pitch;
    tween = null; apply();
  }
  /** Glide to a position, optionally facing a target. Resolves when done. */
  function glide(toPos, toTarget, { duration } = {}) {
    return new Promise((resolve) => {
      const a = toTarget ? lookAngles(toPos, toTarget) : { yaw, pitch };
      if (isCalm()) { pos.copy(toPos); yaw = a.yaw; pitch = a.pitch; tween = null; apply(); resolve(); return; }
      const dist = pos.distanceTo(toPos);
      const turn = Math.abs(wrapAngle(a.yaw - yaw));
      const dur = duration ?? THREE.MathUtils.clamp(700 + dist * 45 + turn * 160, 700, 1700);
      tween?.resolve?.();
      tween = {
        t0: performance.now(), dur, fromPos: pos.clone(), toPos: toPos.clone(),
        fromYaw: yaw, dYaw: wrapAngle(a.yaw - yaw), fromPitch: pitch, toPitch: a.pitch, resolve,
      };
    });
  }
  function update(now) {
    if (tween) {
      const t = Math.min(1, (now - tween.t0) / tween.dur);
      const e = ease(t);
      pos.lerpVectors(tween.fromPos, tween.toPos, e);
      // a little lift mid-glide reads as a step, not a slide
      yaw = tween.fromYaw + tween.dYaw * e;
      pitch = tween.fromPitch + (tween.toPitch - tween.fromPitch) * e;
      if (t >= 1) { const r = tween.resolve; tween = null; r(); }
    }
    // Exhibit shifts to the left third while a panel is open
    const k = isCalm() ? 1 : 0.12;
    shift += (shiftTarget - shift) * k;
    if (Math.abs(shift - shiftTarget) < 0.001) shift = shiftTarget;
    const w = dom.clientWidth, h = dom.clientHeight;
    if (shift > 0.0005) {
      const narrow = w < 760;
      camera.setViewOffset(w, h, narrow ? 0 : w * 0.22 * shift, narrow ? h * 0.26 * shift : 0, w, h);
    } else if (camera.view?.enabled) camera.clearViewOffset();
    apply();
    listeners.forEach((fn) => fn(pos, yaw));
  }

  /* ---------- Drag to look ---------- */
  let drag = null;
  let dragEnded = false;
  dom.addEventListener('pointerdown', (e) => {
    dragEnded = false;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false, id: e.pointerId };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; dom.setPointerCapture?.(e.pointerId); dom.classList.add('is-dragging'); if (tween) { tween.resolve(); tween = null; } }
    if (drag.moved) {
      const s = (e.pointerType === 'touch' ? 0.006 : 0.0042);
      yaw = drag.yaw + dx * s;
      pitch = THREE.MathUtils.clamp(drag.pitch + dy * s, -1.0, 0.8);
    }
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasDrag = drag.moved;
    drag = null; dom.classList.remove('is-dragging');
    if (wasDrag) e.preventDefault?.();
    dragEnded = wasDrag;
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  /* ---------- Keyboard: arrows turn and step ---------- */
  function step(dir, obstacles) {
    const f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(2.2 * dir);
    const to = clampWalk(pos.clone().add(f), obstacles);
    if (to) glide(to, null, { duration: 450 });
  }
  function turn(dir) {
    const to = pos.clone().add(new THREE.Vector3(-Math.sin(yaw + dir * 0.5), Math.tan(pitch), -Math.cos(yaw + dir * 0.5)));
    glide(pos.clone(), to, { duration: 380 });
  }

  return {
    get pos() { return pos; }, get yaw() { return yaw; },
    set, glide, update, step, turn,
    consumeDrag() { const d = dragEnded; dragEnded = false; return d; },
    get busy() { return !!tween; },
    setShift(on) { shiftTarget = on ? 1 : 0; },
    onMove(fn) { listeners.add(fn); },
    EYE,
  };
}
