// pick a camera angle for each panel

// match the glide curve in motion.js
const bez = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
export function glideAt(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let lo = 0, hi = 1;
  for (let k = 0; k < 30; k++) { const s = (lo + hi) / 2; if (bez(0.22, 0.24, s) < t) lo = s; else hi = s; }
  return bez(0.8, 1, (lo + hi) / 2);
}

const FOV = { wide: 40, low: 44, top: 36, medium: 32, close: 26, over: 32 };
const rad = (deg) => (deg * Math.PI) / 360; // halve the angle in radians

// look down the camera marker's -z axis
function fromEmpty(world, i, shot) {
  const cam = world.cam(i, shot), pos = cam.getWorldPosition(world.scene.position.clone());
  const dir = cam.getWorldDirection(pos.clone()).negate(); // flip the direction since the camera looks down -z
  const dist = world.centre(i).distanceTo(pos);
  return { pos, look: pos.clone().addScaledVector(dir, dist), fov: FOV[shot] };
}

/** position the cast before framing the shot */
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
    const width = Math.max(...xs) - Math.min(...xs) + 1; // leave room for one more body width
    const mid = cast.reduce((s, c) => s.add(c.at).add(c.feet), up.clone().set(0, 0, 0)).multiplyScalar(0.5 / cast.length);
    const t = Math.tan(rad(FOV.medium));
    const dist = Math.max((hi - lo) / 0.8 / 2 / t, width / 0.8 / 2 / (t * aspect));
    if (dist >= wide.pos.distanceTo(mid)) return { ...wide, fov: FOV.medium }; // stay inside the wide shot
    return { pos: mid.clone().addScaledVector(dir, -dist), look: mid, fov: FOV.medium };
  }
  const first = cast.find((c) => c.who === world.speaker(i)) || cast[0];
  // allow for the crew's oversized heads
  if (shot === 'close' || cast.length < 2) {
    const front = first.front.clone().setY(0).normalize();
    const pos = first.at.clone().addScaledVector(up, -0.38).addScaledVector(front, 2);
    return { pos, look: first.at.clone().addScaledVector(up, -0.36), fov: FOV.close };
  }
  // look over the first character's shoulder
  const a = cast[0], b = cast[1];
  const dir = b.at.clone().sub(a.at).setY(0).normalize();
  const side = up.clone().cross(dir);
  if (side.z < 0) side.negate();
  const shoulder = a.at.clone().addScaledVector(up, a.who === 'geode' ? -0.4 : -0.62);
  const pos = shoulder.addScaledVector(dir, -0.8).addScaledVector(side, 1.2).addScaledVector(up, 0.4);
  // aim past the second character for depth
  return { pos, look: b.at.clone().addScaledVector(up, -0.3).addScaledVector(side, -0.9), fov: FOV.over };
}

/** cut straight to the shot */
export function place(camera, s) {
  camera.position.copy(s.pos);
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(s.look);
}

/** glide between shots and report progress along the way */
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
