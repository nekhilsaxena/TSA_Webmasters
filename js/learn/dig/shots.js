// Dig comic cameras: where each shot stands and looks, and the glide between two shots.
// No three.js import, so node can test glideAt: vectors are cloned from the world's own Vector3s.

// EASE.glide in js/motion.js: cubic-bezier(0.22, 0.8, 0.24, 1). Solve x(s) = t by bisection, return y(s).
const bez = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
export function glideAt(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let lo = 0, hi = 1;
  for (let k = 0; k < 30; k++) { const s = (lo + hi) / 2; if (bez(0.22, 0.24, s) < t) lo = s; else hi = s; }
  return bez(0.8, 1, (lo + hi) / 2);
}

const FOV = { wide: 40, low: 44, top: 36, medium: 32, close: 26, over: 32 };
const rad = (deg) => (deg * Math.PI) / 360; // half the angle, in radians

// A set camera: its empty's place, looking down its -z as far as mark-center.
function fromEmpty(world, i, shot) {
  const cam = world.cam(i, shot), pos = cam.getWorldPosition(world.scene.position.clone());
  const dir = cam.getWorldDirection(pos.clone()).negate(); // getWorldDirection gives +z; cameras look down -z
  const dist = world.centre(i).distanceTo(pos);
  return { pos, look: pos.clone().addScaledVector(dir, dist), fov: FOV[shot] };
}

/** The camera for panel i (the world must be staged at panel i). */
export function frameShot(world, i, aspect) {
  const shot = world.shot(i);
  const cast = world.heads();
  if (shot === 'wide' || shot === 'low' || shot === 'top' || !cast.length) return fromEmpty(world, i, ['low', 'top'].includes(shot) ? shot : 'wide');
  const up = world.scene.up.clone();
  if (shot === 'medium') {
    const wide = fromEmpty(world, i, 'wide');
    const dir = wide.look.clone().sub(wide.pos).normalize();
    const lo = Math.min(...cast.map((c) => c.feet.y)), hi = Math.max(...cast.map((c) => c.at.y));
    const xs = cast.flatMap((c) => [c.at.x, c.feet.x]);
    const width = Math.max(...xs) - Math.min(...xs) + 1; // + a figure's width
    const mid = cast.reduce((s, c) => s.add(c.at).add(c.feet), up.clone().set(0, 0, 0)).multiplyScalar(0.5 / cast.length);
    const t = Math.tan(rad(FOV.medium));
    const dist = Math.max((hi - lo) / 0.8 / 2 / t, width / 0.8 / 2 / (t * aspect));
    if (dist >= wide.pos.distanceTo(mid)) return { ...wide, fov: FOV.medium }; // never farther back than the wide
    return { pos: mid.clone().addScaledVector(dir, -dist), look: mid, fov: FOV.medium };
  }
  const first = cast.find((c) => c.who === world.speaker(i)) || cast[0];
  // The crew are chibi (a 0.6 m head on a 1.5 m figure), so the brief's 1.1 m close and 0.9 m over cameras are
  // pulled back to frame a head and shoulders and to keep the near head from filling the picture.
  if (shot === 'close' || cast.length < 2) {
    const front = first.front.clone().setY(0).normalize();
    const pos = first.at.clone().addScaledVector(up, -0.38).addScaledVector(front, 2);
    return { pos, look: first.at.clone().addScaledVector(up, -0.36), fov: FOV.close };
  }
  // over: behind cast[0]'s shoulder and toward the diorama's front, looking past it at cast[1]'s head
  const a = cast[0], b = cast[1];
  const dir = b.at.clone().sub(a.at).setY(0).normalize();
  const side = up.clone().cross(dir);
  if (side.z < 0) side.negate();
  const shoulder = a.at.clone().addScaledVector(up, a.who === 'geode' ? -0.4 : -0.62);
  const pos = shoulder.addScaledVector(dir, -0.8).addScaledVector(side, 1.2).addScaledVector(up, 0.4);
  // Aim a little behind cast[1], so the view runs into the set (not past its open sides) and cast[0] stays in frame
  return { pos, look: b.at.clone().addScaledVector(up, -0.3).addScaledVector(side, -0.9), fov: FOV.over };
}

/** Put a camera at a shot at once. */
export function place(camera, s) {
  camera.position.copy(s.pos);
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(s.look);
}

/** Glide a camera from one shot to another; onStep(k) gets the eased progress 0..1 each frame. */
export function glide(camera, from, to, ms = 700, onStep = () => {}) {
  let raf = 0, finish;
  const done = new Promise((r) => { finish = r; });
  const look = from.look.clone(), t0 = performance.now();
  const step = (now) => {
    const k = glideAt(Math.min(1, (now - t0) / ms));
    camera.position.lerpVectors(from.pos, to.pos, k);
    camera.fov = from.fov + (to.fov - from.fov) * k;
    camera.updateProjectionMatrix();
    camera.lookAt(look.lerpVectors(from.look, to.look, k));
    onStep(k);
    if (k < 1) raf = requestAnimationFrame(step); else finish();
  };
  raf = requestAnimationFrame(step);
  return { done, cancel() { cancelAnimationFrame(raf); finish(); } };
}
