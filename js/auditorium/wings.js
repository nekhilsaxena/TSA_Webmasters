// Wings for the token tiles. Each tile grows a pair of feathered wings (an inner and an outer half, so
// the tip whips behind the stroke) and flies along a swooping curve: its word stays upright and turned
// to the camera, it leans into the way it is going and banks through turns, beats hard on the climb and
// glides on the way down, then folds its wings and springs to rest where it lands. Hoverers beat slowly.
import * as THREE from 'three';
import { canvasTex, hex, ramp } from './kit.js';

const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1), SPLIT = 0.42, INNER = 0.34, OUTER = 0.46;

/** The shared feather texture and the two wing halves, made once per stage build. */
export function wingKit(C) {
  const tex = canvasTex(256, 192, (g, w, h) => {
    const low = (x) => 96 + 84 * Math.pow(x / w, 0.8); // feathers lengthen toward the tip
    g.beginPath(); g.moveTo(0, 18); g.quadraticCurveTo(w * 0.55, 2, w - 4, 30);
    for (let i = 10; i >= 0; i--) { const x = (i / 10) * (w - 10); g.quadraticCurveTo(x + 9, low(x) + 10, x, low(x) - 8); }
    g.closePath();
    const fill = g.createLinearGradient(0, 0, 0, h); fill.addColorStop(0, hex(C.marble)); fill.addColorStop(1, hex(C.paper));
    g.fillStyle = fill; g.fill(); g.save(); g.clip();
    g.strokeStyle = hex(C.gold); g.lineWidth = 3;
    for (let i = 1; i <= 10; i++) { const x = (i / 10) * (w - 10); g.beginPath(); g.moveTo(x * 0.6, 22); g.lineTo(x, low(x) - 6); g.stroke(); }
    g.lineWidth = 2; g.globalAlpha = 0.5;
    for (let i = 0; i < 16; i++) { const x = (i / 16) * w; g.beginPath(); g.moveTo(x, 20); g.quadraticCurveTo(x + 10, 50, x + 4, 70); g.stroke(); }
    g.restore(); g.strokeStyle = hex(C.giltHi); g.lineWidth = 7;
    g.beginPath(); g.moveTo(0, 18); g.quadraticCurveTo(w * 0.55, 2, w - 4, 30); g.stroke();
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.25, emissive: C.giltHi, emissiveMap: tex, emissiveIntensity: 0.45 });
  const half = (w, u0, u1) => {
    const geo = new THREE.PlaneGeometry(w, 0.4).translate(w / 2, -0.04, 0), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
    return geo;
  };
  return { mat, inner: half(INNER, 0, SPLIT), outer: half(OUTER, SPLIT, 1) };
}

/** Give tile t a folded pair of wings. */
export function addWings(t, kit) {
  const pair = [-1, 1].map((s) => {
    const root = new THREE.Group(); root.position.set(s * 0.3, 0, -0.035); root.scale.x = s; // the left wing is the mirror image
    root.add(new THREE.Mesh(kit.inner, kit.mat));
    const tip = new THREE.Group(); tip.position.x = INNER; tip.add(new THREE.Mesh(kit.outer, kit.mat)); root.add(tip);
    root.visible = false; t.m.add(root);
    return { root, tip, s };
  });
  t.wing = { pair, spread: 0, phase: Math.random() * 6, beat: 0.6, hover: 0 };
}

const pos = new THREE.Vector3(), tan = new THREE.Vector3(), tan2 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(),
  m4 = new THREE.Matrix4(), qf = new THREE.Quaternion(), qr = new THREE.Quaternion();

/**
 * Fly tile t to `to` through `via` over len seconds. quat and scale are its pose on landing.
 * hover: stays aloft with wings beating; burst: leaves fast, as if thrown; onLand: called on arrival.
 */
export function flyTile(S, t, to, len, { via = [], quat = null, scale = null, hover = false, burst = false, floor = null, onLand = null } = {}) {
  const from = t.m.position.clone(), q0 = t.m.quaternion.clone(), q1 = quat || q0.clone(), s0 = t.m.scale.x, s1 = scale ?? s0;
  t.home = null; t.kick = null; t.floor = floor;
  const path = new THREE.CatmullRomCurve3([from, ...via, to.clone()], false, 'centripetal');
  const L = path.getLength();
  const pace = burst ? (p) => 1 - Math.pow(1 - p, 2.2) : (p) => 0.35 * p + 0.65 * p * p * (3 - 2 * p);
  t.wing.hover = hover ? 1 : 0;
  S.tw.add(len, (p) => {
    const e = pace(p);
    path.getPointAt(e, pos); t.m.position.copy(pos);
    // the flying pose: the word upright and turned to the camera, leaning toward where it goes and into turns
    path.getTangentAt(e, tan); path.getTangentAt(Math.min(1, e + 0.02), tan2);
    Z.subVectors(S.camera.position, pos).normalize();
    Y.copy(UP).addScaledVector(Z, -Z.dot(UP)).normalize(); X.crossVectors(Y, Z);
    qf.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
    const roll = THREE.MathUtils.clamp(-tan.dot(X) * 0.6 - tan2.sub(tan).dot(X) * 20, -0.8, 0.8);
    qf.multiply(qr.setFromAxisAngle(FWD, roll));
    t.m.quaternion.copy(q0).slerp(qf, ramp(p, 0, 0.14)).slerp(q1, ramp(p, 0.8, 1));
    t.m.scale.setScalar(s0 + (s1 - s0) * ramp(p, 0, 1));
    // wings: open at take-off, fold for landing (unless it hovers); beat harder climbing than diving
    t.wing.spread = ramp(p, 0, 0.1) * (hover ? 1 - 0.3 * ramp(p, 0.85, 1) : 1 - ramp(p, 0.82, 0.97));
    t.wing.beat = THREE.MathUtils.clamp(0.45 + tan.y * 0.9, 0.12, 1);
    if (p >= 1) {
      t.home = to.clone();
      // arrive with momentum: a spring carries the overshoot back to rest
      if (len > 0 && !S.calm()) t.kick = { o: new THREE.Vector3(), v: tan.clone().multiplyScalar((L / len) * 0.2) };
      onLand?.(t);
    }
  });
}

/** Every frame: beat the wings, bob the hovering tiles, settle the ones that just landed. */
export function updateWings(tiles, dt, clock, calm) {
  for (const t of tiles) {
    const w = t.wing; if (!w) continue;
    const s = w.spread;
    if (!calm) w.phase += dt * Math.PI * 2 * (w.hover && !t.kick && t.home ? 1.6 : 1.8 + 5.5 * w.beat);
    const amp = calm ? 0 : s * (t.home && w.hover ? 0.45 : 0.25 + 0.75 * w.beat);
    for (const { root, tip, s: side } of w.pair) {
      root.visible = s > 0.03;
      if (!root.visible) continue;
      root.scale.set(side * (0.35 + 0.65 * s), 0.35 + 0.65 * s, 1);
      // y folds the wing back behind the card (and sweeps it a little); z is the stroke, up and down
      root.rotation.y = side * ((1 - s) * 2.7 + 0.3);
      root.rotation.z = side * (0.15 + amp * Math.sin(w.phase));
      tip.rotation.set(0, (1 - s) * 2.5, 0.6 * amp * Math.sin(w.phase - 0.9)); // inside the mirrored root, so no side sign
    }
    if (!t.home) continue;
    let ox = 0, oy = 0, oz = 0;
    if (t.kick) {
      const k = t.kick; // a damped spring
      k.v.addScaledVector(k.o, -60 * dt).multiplyScalar(Math.exp(-7 * dt)); k.o.addScaledVector(k.v, dt);
      ox = k.o.x; oy = k.o.y; oz = k.o.z;
      if (k.o.lengthSq() + k.v.lengthSq() < 1e-6) t.kick = null;
    }
    if (w.hover && !calm) { const sc = t.m.scale.x; ox += Math.sin(clock * 0.9 + t.i) * 0.05 * sc; oy += Math.sin(clock * 1.3 + t.i * 2) * 0.08 * sc - Math.cos(w.phase) * 0.02 * sc; }
    if (!t.kick && !w.hover) continue;
    t.m.position.set(t.home.x + ox, t.floor != null ? Math.max(t.floor, t.home.y + oy) : t.home.y + oy, t.home.z + oz);
  }
}
