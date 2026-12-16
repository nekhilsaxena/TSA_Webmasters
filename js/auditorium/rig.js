// The Auditorium's camera rig: glides along CatmullRom curves while the eye eases between targets,
// plus dolly-zoom (field of view), impact shake, handheld drift, and a free look while a chapter holds
// (WASD or arrows turn and step, a drag looks around). Calm mode cuts instead of gliding, behind a short dip to dark.
import * as THREE from 'three';
import { ease, easeIn, easeOut } from './kit.js';

const EASES = { inout: ease, in: easeIn, out: easeOut, linear: (p) => p };
const noise = (x) => Math.sin(x * 1.7) * 0.6 + Math.sin(x * 3.1 + 1.3) * 0.3 + Math.sin(x * 7.3 + 0.4) * 0.1;

export function createRig(camera, { calm, gentle, dip }) {
  const pos = new THREE.Vector3(), look = new THREE.Vector3(0, 0, -1);
  let move = null, t = 0;
  let shake = 0, shakeT = 0, shakeLen = 0, drift = 0;
  let fovBase = camera.fov, fov = 1, fovFrom = 1, fovTo = 1, fovT = 1, fovLen = 1;
  // free look while held
  const free = { on: false, yaw: 0, pitch: 0, fwd: 0, keys: new Set() };
  const lean = () => !gentle() && !calm();

  function set(p, target) { pos.copy(p); look.copy(target); move?.resolve(); move = null; }
  /** Glide to `to`, looking at `target`. via: points to pass; lookVia: where to look half way. */
  function glide({ to, target, via = [], lookVia = null, duration = 3000, curve = 'inout', fovTo: f = null }) {
    if (f) zoom(f, duration);
    if (calm()) { return dip(() => set(to, target)); }
    return new Promise((resolve) => {
      move?.resolve();
      const pts = [pos.clone(), ...via, to.clone()];
      if (pts.length === 2) pts.splice(1, 0, pts[0].clone().lerp(to, 0.5));
      const path = pts[0].distanceTo(to) < 0.01 ? null : new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      move = { path, t: 0, len: duration / 1000, ease: EASES[curve] || ease, from: look.clone(), mid: lookVia, to: target.clone(), resolve };
    });
  }
  function zoom(to, ms) { fovFrom = fov; fovTo = lean() ? to : 1; fovT = 0; fovLen = Math.max(0.001, ms / 1000); if (!ms) { fov = fovTo; fovT = 1; } }

  const tmp = new THREE.Vector3(), m1 = new THREE.Vector3();
  function update(dt) {
    t += dt;
    if (move) {
      move.t += dt;
      const p = Math.min(1, move.t / move.len), e = move.ease(p);
      if (move.path) move.path.getPointAt(e, pos);
      if (move.mid) {
        if (e < 0.5) look.lerpVectors(move.from, m1.copy(move.mid), ease(e * 2));
        else look.lerpVectors(m1.copy(move.mid), move.to, ease(e * 2 - 1));
      } else look.lerpVectors(move.from, move.to, e);
      if (p >= 1) { const r = move.resolve; move = null; r(); }
    }
    // Free look: turn, tilt and step a little from the held pose; it eases back when the film goes on
    const k = 1 - Math.exp(-dt * 6);
    if (free.on) {
      const turn = (free.keys.has('l') - free.keys.has('r')) * 1.3 * dt;
      free.yaw = THREE.MathUtils.clamp(free.yaw + turn, -1.4, 1.4);
      free.fwd = THREE.MathUtils.clamp(free.fwd + (free.keys.has('f') - free.keys.has('b')) * 2 * dt, -2.5, 2.5);
    } else { free.yaw *= 1 - k; free.pitch *= 1 - k; free.fwd *= 1 - k; }
    camera.position.copy(pos);
    tmp.subVectors(look, pos);
    if (free.yaw || free.pitch || free.fwd) {
      tmp.applyAxisAngle(new THREE.Vector3(0, 1, 0), free.yaw);
      const flat = new THREE.Vector3(tmp.x, 0, tmp.z).normalize();
      camera.position.addScaledVector(flat, free.fwd);
      tmp.y += free.pitch * tmp.length();
    }
    camera.lookAt(camera.position.clone().add(tmp));
    // Field of view
    if (fovT < 1) { fovT = Math.min(1, fovT + dt / fovLen); fov = fovFrom + (fovTo - fovFrom) * ease(fovT); }
    const want = fovBase * (lean() ? fov : 1);
    if (Math.abs(camera.fov - want) > 1e-3) { camera.fov = want; camera.updateProjectionMatrix(); }
    if (!lean()) return;
    let amt = 0;
    if (shakeT < shakeLen) { shakeT += dt; const q = 1 - shakeT / shakeLen; amt = shake * q * q; }
    const d = drift * 0.014;
    if (amt <= 0 && d <= 0) return;
    const s = t * 23;
    camera.position.x += noise(s) * amt + noise(t * 0.5) * d;
    camera.position.y += noise(s + 40) * amt + noise(t * 0.4 + 9) * d;
    camera.rotateZ(noise(s + 80) * amt * 0.3 + noise(t * 0.3 + 3) * d * 0.5);
  }

  const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b' };
  return {
    pos, look, set, glide, update,
    get moving() { return !!move; },
    setBaseFov(f) { fovBase = f; },
    shake(a, len = 0.5) { if (a > shake * (1 - shakeT / Math.max(shakeLen, 1e-3))) { shake = a; shakeT = 0; shakeLen = len; } },
    drift(on) { drift = on ? 1 : 0; },
    zoom,
    /** Free look while a chapter holds. Returns true when a key was used. */
    freeLook(on) { free.on = on; if (!on) free.keys.clear(); },
    key(e, down) { const k = KEYS[e.code]; if (!k || !free.on) return false; if (down) free.keys.add(k); else free.keys.delete(k); return true; },
    drag(dx, dy) { if (!free.on) return; free.yaw = THREE.MathUtils.clamp(free.yaw - dx * 0.004, -1.4, 1.4); free.pitch = THREE.MathUtils.clamp(free.pitch - dy * 0.004, -0.6, 0.6); },
    reset() { shake = 0; shakeLen = 0; drift = 0; fov = fovTo = 1; fovT = 1; free.on = false; free.keys.clear(); },
  };
}
