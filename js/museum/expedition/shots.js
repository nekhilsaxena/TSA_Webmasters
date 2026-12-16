// Camera moves for the Expedition, on top of nav.glide: dolly, crane, push-in, a fall, plus
// dolly-zoom (the field of view eases while the camera travels), impact shake and handheld drift.
// nav.update poses the camera each frame; update() here adds the shake, drift and zoom after it.
// Calm mode: nav.glide already cuts instead of gliding, and nothing here shakes, drifts or zooms.
import * as THREE from 'three';
import { hallToWorld } from '../layout.js';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
/** A cue's point in world metres; "in": n reads it in that wing's hall frame. */
export const toWorld = (a, hall) => (hall ? hallToWorld(hall, a[0], a[1], a[2]) : v3(a));

export function createShots(nav, camera, { gentle }) {
  let shake = 0, shakeT = 0, shakeLen = 0;
  let drift = 0, t = 0;
  let fovMul = 1, fovFrom = 1, fovTo = 1, fovT = 1, fovLen = 1;
  let baseFov = camera.fov, setFov = camera.fov;
  const lean = () => !gentle();

  /** Run a shot cue. Resolves when the camera arrives. */
  function run(c, { instant = false } = {}) {
    const to = toWorld(c.pos, c.in), target = toWorld(c.target, c.in);
    if (instant || c.shot === 'cut') { nav.set({ pos: to, target }); zoom(c.fovTo || 1, 0); return Promise.resolve(); }
    const via = (c.via || []).map((p) => toWorld(p, c.in));
    const path = [nav.pos.clone(), ...via, to];
    // A short push-in or a crane gets a midpoint so the curve has something to bend through
    if (path.length === 2) path.splice(1, 0, path[0].clone().lerp(to, 0.5));
    if (path[0].distanceTo(to) < 0.05) path.length = 0;
    const dur = c.duration || 3000;
    if (c.fovTo) zoom(c.fovTo, dur);
    return nav.glide(to, target, { duration: dur, path: path.length ? path : undefined });
  }
  function zoom(to, ms) {
    fovFrom = fovMul; fovTo = lean() ? to : 1; fovT = 0; fovLen = Math.max(0.001, ms / 1000);
    if (!ms) { fovMul = fovTo; fovT = 1; }
  }

  const noise = (x) => Math.sin(x * 1.7) * 0.6 + Math.sin(x * 3.1 + 1.3) * 0.3 + Math.sin(x * 7.3 + 0.4) * 0.1;
  function update(dt) {
    t += dt;
    // Someone else (a resize) changed the field of view: take it as the new base
    if (Math.abs(camera.fov - setFov) > 1e-3) baseFov = camera.fov;
    if (fovT < 1) { fovT = Math.min(1, fovT + dt / fovLen); const e = fovT * fovT * (3 - 2 * fovT); fovMul = fovFrom + (fovTo - fovFrom) * e; }
    const want = baseFov * (lean() ? fovMul : 1);
    if (Math.abs(camera.fov - want) > 1e-3) { camera.fov = want; camera.updateProjectionMatrix(); }
    setFov = camera.fov;
    if (!lean()) return;
    let amt = 0;
    if (shakeT < shakeLen) { shakeT += dt; const k = 1 - shakeT / shakeLen; amt = shake * k * k; }
    const d = drift * 0.012;
    if (amt <= 0 && d <= 0) return;
    const s = t * 23;
    camera.position.x += (noise(s) * amt) + noise(t * 0.5) * d;
    camera.position.y += (noise(s + 40) * amt) + noise(t * 0.4 + 9) * d;
    camera.rotation.z += noise(s + 80) * amt * 0.25 + noise(t * 0.3 + 3) * d * 0.4;
  }

  return {
    run,
    update,
    shake(amount, len = 0.5) { if (amount > shake * (1 - shakeT / Math.max(shakeLen, 1e-3))) { shake = amount; shakeT = 0; shakeLen = len; } },
    drift(on) { drift = on ? 1 : 0; },
    reset() {
      shake = 0; shakeLen = 0; drift = 0; fovMul = fovTo = 1; fovT = 1;
      camera.fov = baseFov; camera.updateProjectionMatrix(); setFov = camera.fov;
    },
  };
}
