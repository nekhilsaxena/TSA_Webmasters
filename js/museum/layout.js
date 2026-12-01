// The museum plan in one place: a domed rotunda at the centre and three themed halls on a cross,
// each reached through a short vaulted vestibule. scene.js and decor.js build from it, exhibits.js
// places objects at its slots, and nav.js reads its stops and the waypoints between areas.
//
// Every wing has its own frame: x runs across (right is +x when facing into the wing), z runs along
// it (0 on the rotunda wall, negative going in). hallToWorld / worldToHall convert.
import * as THREE from 'three';

const PI = Math.PI;
export const EYE = 1.62;
export const ROT = { r: 9, wallH: 8.6, colR: 7.4, nCol: 16, oculus: 1.4 };
export const DOOR = { w: 2.4, h: 3.8 };                       // half width; the round arch springs at h
export const VEST = { hw: 4, z0: 0.94, z1: -4.5, h: 7.2 };      // vestibule between rotunda and hall
export const WINGS = {
  1: { pos: new THREE.Vector3(-ROT.r, 0, 0), ry: PI / 2, type: 'machines', title: 'Hall of Machines' },
  2: { pos: new THREE.Vector3(0, 0, -ROT.r), ry: 0, type: 'reading', title: 'Grand Reading Room' },
  3: { pos: new THREE.Vector3(ROT.r, 0, 0), ry: -PI / 2, type: 'justice', title: 'Hall of Justice' },
};
/** Hall shapes, in wing coordinates. */
export const HALL = {
  1: { hw: 6.6, nave: 4.4, z0: VEST.z1, z1: -36.5, wallH: 7.6, gallery: 4.2, ribs: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => -6.5 - 4 * k), stair: { hw: 2.6, z1: -44, depth: 3 } },
  2: { R: 11, c: -15.5, wallH: 9, galleries: [3.0, 6.0], deskR: 1.9, spokes: [60, 120, -60, -120], spokeR: [4.0, 8.6] },
  3: { hw: 7, nave: 4, z0: VEST.z1, z1: -34.5, colZ: [-7.5, -12.5, -17.5, -22.5, -27.5, -32.5], entH: 6.0, clereH: 10, apseR: 4 },
};
export const DESK = { x: 3.9, z: 3.9, ry: -PI * 0.75 };   // visitor desk, inside the colonnade, facing the centre

const UP = new THREE.Vector3(0, 1, 0);
export function hallToWorld(n, x, y, z) {
  const w = WINGS[n];
  return new THREE.Vector3(x, y, z).applyAxisAngle(UP, w.ry).add(w.pos);
}
export function worldToHall(n, p) {
  const w = WINGS[n];
  return p.clone().sub(w.pos).applyAxisAngle(UP, -w.ry);
}

/* ---------- Exhibit slots ---------- */
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** A room slot: where the pedestal stands, which way its front faces, its sign, and two camera stops. */
function roomSlot(n, x, z, ry, toward) {
  const f = v3(Math.sin(ry), 0, Math.cos(ry));                  // the way the exhibit's front faces
  const E = v3(x, 0, z);
  const at = (d, t, y) => E.clone().addScaledVector(f, d).addScaledVector(toward, t).setY(y);
  const back = at(-0.85, 0, 0);
  return {
    x, z, ry,
    sign: { x: back.x, y: 2.45, z: back.z, ry },
    anchor: hallToWorld(n, x, 1.75, z),
    view: { pos: toWorld(n, at(2.4, 0.35, 1.62)), target: hallToWorld(n, x, 1.36, z) },
    back: { pos: toWorld(n, at(2.9, n === 2 ? 1.0 : 3.3, 1.68)), target: hallToWorld(n, x, 1.35, z) },
  };
}
const toWorld = (n, p) => hallToWorld(n, p.x, p.y, p.z);

function slotsFor(n) {
  const H = HALL[n];
  if (n === 2) {
    // A ring of reading desks around the centre, left side first going round, then the right side back
    return [-30, -90, -150, 150, 90, 30].map((deg) => {
      const t = (deg * PI) / 180, r = 6.4;
      const x = Math.sin(t) * r, z = H.c + Math.cos(t) * r;
      const toward = v3(Math.cos(t), 0, -Math.sin(t)).multiplyScalar(deg > 0 ? -1 : 1); // along the ring, back toward the entrance
      return roomSlot(n, x, z, t + PI, toward);
    });
  }
  const zs = n === 1 ? [-12.5, -20.5, -28.5] : [-10, -20, -30];
  const px = n === 1 ? 2.3 : H.nave;
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const side = i % 2 === 0 ? -1 : 1;
    return roomSlot(n, side * px, zs[Math.floor(i / 2)], side < 0 ? PI / 2 : -PI / 2, v3(0, 0, 1));
  });
}
function escapeFor(n) {
  if (n === 1) {
    const S = HALL[1].stair, zd = S.z1 + 0.02;
    return {
      prop: 'vault', door: { x: 0, y: -S.depth + 1.75, z: zd, ry: 0 }, sign: { x: 0, y: 7.05, z: HALL[1].z1 + 0.16, ry: 0, w: 2.6, h: 1.0 },
      anchor: hallToWorld(1, 0, 1.0, zd),
      view: { pos: hallToWorld(1, 0, 1.6, -35.2), target: hallToWorld(1, 0, -1.3, zd) },
      back: { pos: hallToWorld(1, 0, 1.75, -30.5), target: hallToWorld(1, 0, -0.2, zd) },
    };
  }
  if (n === 2) {
    const zf = HALL[2].c - 8.0;
    return {
      prop: 'cage', door: { x: 0, y: 0, z: zf, ry: 0 }, sign: { x: 0, y: 3.55, z: zf + 0.05, ry: 0, w: 2.1, h: 0.82 },
      anchor: hallToWorld(2, 0, 2.6, zf),
      view: { pos: hallToWorld(2, 0, 1.65, zf + 4.2), target: hallToWorld(2, 0, 1.5, zf) },
      back: { pos: hallToWorld(2, 0, 1.75, HALL[2].c - 3.0), target: hallToWorld(2, 0, 1.8, zf) },
    };
  }
  const zb = HALL[3].z1 + 1.2;
  return {
    prop: 'bench', door: { x: 0, y: 0, z: zb, ry: 0 }, sign: { x: 0, y: 1.38, z: zb + 0.02, ry: 0, w: 2.1, h: 0.82 },
    anchor: hallToWorld(3, 0, 2.4, zb),
    view: { pos: hallToWorld(3, 0, 1.95, zb + 5.6), target: hallToWorld(3, 0, 1.7, zb) },
    back: { pos: hallToWorld(3, 0, 1.75, zb + 8.6), target: hallToWorld(3, 0, 2.2, zb - 1) },
  };
}
export const SLOTS = { 1: slotsFor(1), 2: slotsFor(2), 3: slotsFor(3) };
export const ESCAPES = { 1: escapeFor(1), 2: escapeFor(2), 3: escapeFor(3) };

/* ---------- Camera stops ---------- */
const WING_LOOK = { 1: v3(0, 3.2, -36), 2: v3(0, 3.4, HALL[2].c - 9), 3: v3(0, 2.8, -36) };
export const STOPS = {
  entrance: () => ({ pos: v3(0, 1.7, 8.0), target: v3(0, 2.2, -ROT.r) }),
  rotunda: () => ({ pos: v3(0.7, 1.8, 3.7), target: v3(0.35, 1.7, 0) }),
  desk: () => ({ pos: v3(1.5, EYE, 3.0), target: v3(DESK.x, 1.1, DESK.z) }),
  wing: (n) => ({ pos: hallToWorld(n, 0, EYE, -1.4), target: hallToWorld(n, WING_LOOK[n].x, WING_LOOK[n].y, WING_LOOK[n].z) }),
  door: (n) => ({ pos: hallToWorld(n, 0, EYE, 3.4), target: hallToWorld(n, 0, 2.6, -8) }),
};

/* ---------- Zones and routes ---------- */
/** Which area a point is in: 'lobby' (the rotunda), 1, 2, 3 or null. */
export function zoneOf(p) {
  if (Math.hypot(p.x, p.z) <= ROT.r + 0.35) return 'lobby';
  for (const n of [1, 2, 3]) {
    const l = worldToHall(n, p), H = HALL[n];
    if (l.z > 1.2) continue;
    if (Math.abs(l.x) <= VEST.hw + 0.1 && l.z >= VEST.z1 - 0.1) return n;
    if (n === 2 && Math.hypot(l.x, l.z - H.c) <= H.R + 0.2) return n;
    if (n !== 2 && Math.abs(l.x) <= H.hw && l.z >= H.z1 - 10) return n;
  }
  return null;
}
/** Points a glide passes on its way out of a wing into the rotunda: hall mouth, vestibule, portal, inside the colonnade. */
function doorChain(n) {
  return [-5.4, -2.2, 0.6, ROT.r - 5.8].map((z) => hallToWorld(n, 0, EYE, z));
}
const SPINE = { 1: [v3(0, EYE, -5.4), v3(0, EYE, -34.6)], 3: [v3(0, EYE, -5.4), v3(0, EYE, -31)] };
const RING_R = 3.0;
function spineBetween(n, a, b) {
  const la = worldToHall(n, a), lb = worldToHall(n, b);
  const out = [];
  if (n === 2) {
    const c = HALL[2].c;
    const ang = (l) => Math.atan2(l.x, l.z - c);
    let t0 = ang(la), t1 = ang(lb);
    let d = Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0));
    const steps = Math.max(1, Math.ceil(Math.abs(d) / (PI / 6)));
    for (let i = 0; i <= steps; i++) { const t = t0 + (d * i) / steps; out.push(v3(Math.sin(t) * RING_R, EYE, c + Math.cos(t) * RING_R)); }
  } else {
    const [s0, s1] = SPINE[n];
    const proj = (l) => v3(0, EYE, THREE.MathUtils.clamp(l.z, s1.z, s0.z));
    out.push(proj(la), proj(lb));
  }
  return out.map((l) => hallToWorld(n, l.x, l.y, l.z));
}
const BOX_R = 2.7;
function rotundaLeg(a, b, pts) {
  const gate = (p) => {
    // A point outside the colonnade goes through the gap on its nearest axis
    if (Math.hypot(p.x, p.z) < ROT.colR - 0.8) return null;
    const ax = Math.abs(p.x) > Math.abs(p.z) ? v3(Math.sign(p.x), 0, 0) : v3(0, 0, Math.sign(p.z));
    return ax.multiplyScalar(ROT.colR - 1.6).setY(EYE);
  };
  const ga = gate(a), gb = gate(b);
  const A = ga || a, Bp = gb || b;
  if (ga) pts.push(ga);
  // Bend around the Black Box if the straight line passes too close
  const ab = new THREE.Vector2(Bp.x - A.x, Bp.z - A.z), len2 = ab.lengthSq();
  if (len2 > 1e-6) {
    const t = THREE.MathUtils.clamp(-(A.x * ab.x + A.z * ab.y) / len2, 0, 1);
    const cx = A.x + ab.x * t, cz = A.z + ab.y * t, d = Math.hypot(cx, cz);
    if (d < BOX_R && t > 0.02 && t < 0.98) {
      let nx = cx, nz = cz;
      if (d < 0.05) { nx = -ab.y; nz = ab.x; }
      const k = (BOX_R + 0.6) / Math.hypot(nx, nz);
      pts.push(v3(nx * k, EYE, nz * k));
    }
  }
  if (gb) pts.push(gb);
}
/** Waypoints from one camera position to another that keep clear of walls, columns and plinths. */
export function waypoints(from, to) {
  const za = zoneOf(from) ?? 'lobby', zb = zoneOf(to) ?? 'lobby';
  const pts = [from.clone()];
  if (za === zb) {
    if (za === 'lobby') rotundaLeg(from, to, pts);
    else pts.push(...spineBetween(za, from, to));
  } else {
    let last = from;
    if (za !== 'lobby') {
      const ch = doorChain(za);
      pts.push(...spineBetween(za, from, ch[0]), ...ch.slice(0, 3));
      last = ch[2];
    }
    if (zb !== 'lobby') {
      const ch = doorChain(zb).reverse();
      rotundaLeg(last, ch[1], pts);
      pts.push(...ch.slice(1), ...spineBetween(zb, ch[3], to));
    } else rotundaLeg(last, to, pts);
  }
  pts.push(to.clone());
  return pts;
}

/** Minimap shapes (plan view, x right, z down), for the HUD. */
export const MAP = {
  rotunda: { r: ROT.r },
  wings: {
    1: { x: -36.5 - ROT.r, y: -6.6, w: 36.5, h: 13.2 },
    2: { cx: 0, cy: -ROT.r + HALL[2].c, r: HALL[2].R },
    3: { x: ROT.r, y: -7, w: 34.5 + 4, h: 14 },
  },
};
