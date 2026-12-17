// The museum plan in one place: a domed rotunda at the centre, three themed halls on a cross, each
// reached through a short vaulted vestibule, a grand stair hall to the south that climbs to the Lab, and a
// narrow stair through the north-east diagonal wall down to the Undercroft (wing 6), a dig below ground.
// Upstairs, a grand arch in the Lab's side wall opens into the Workshop (wing 5). Through the north-west diagonal
// wall, level with the rotunda, a short passage leads to the Menagerie (wing 7), a gallery of glass cases.
// scene.js, halls.js and decor.js build from it, exhibits.js places objects at its slots, and nav.js
// reads its stops and the waypoints between areas.
//
// Every wing has its own frame: x runs across (right is +x when facing into the wing), z runs along
// it (0 on the rotunda wall, negative going in), y is up. hallToWorld / worldToHall convert.
import * as THREE from 'three';

const PI = Math.PI;
export const EYE = 1.62;
export const ROT = { r: 9, wallH: 8.6, colR: 7.4, nCol: 16, oculus: 1.4 };
export const DOOR = { w: 2.4, h: 3.8 };                       // half width; the round arch springs at h
export const VEST = { hw: 4, z0: 0.94, z1: -4.5, h: 8.6, spring: 4.6 }; // vestibule between rotunda and hall
// The wing statues: a pair flanking each hall portal at the far end of its vestibule, turned a little toward the door
export const STATUES = [{ x: -3.2, z: -3.85, ry: 0.3 }, { x: 3.2, z: -3.85, ry: -0.3 }]; // 1.25x the model: 3.1 m tall, 1.08 m plinth
export const WINGS = {
  1: { pos: new THREE.Vector3(-ROT.r, 0, 0), ry: PI / 2, type: 'machines', title: 'Hall of Machines' },
  2: { pos: new THREE.Vector3(0, 0, -ROT.r), ry: 0, type: 'reading', title: 'Grand Reading Room' },
  3: { pos: new THREE.Vector3(ROT.r, 0, 0), ry: -PI / 2, type: 'justice', title: 'Hall of Justice' },
  4: { pos: new THREE.Vector3(0, 0, ROT.r), ry: PI, type: 'lab', title: 'The Lab' },
  // The Workshop: its frame starts on the Lab's side wall (Lab x = 8, z = -24.75) and runs away from the Lab
  5: { pos: new THREE.Vector3(-8, 0, ROT.r + 24.75), ry: PI / 2, type: 'workshop', title: 'The Workshop' },
  6: { pos: new THREE.Vector3(ROT.r * Math.SQRT1_2, 0, -ROT.r * Math.SQRT1_2), ry: -PI / 4, type: 'undercroft', title: 'The Undercroft' },
  7: { pos: new THREE.Vector3(-ROT.r * Math.SQRT1_2, 0, -ROT.r * Math.SQRT1_2), ry: PI / 4, type: 'menagerie', title: 'The Menagerie' },
};
/** Hall shapes, in wing coordinates. */
export const HALL = {
  1: { hw: 6.6, nave: 4.4, z0: VEST.z1, z1: -36.5, wallH: 7.6, gallery: 4.2, ribs: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => -6.5 - 4 * k), stair: { hw: 2.6, z1: -44, depth: 3 } },
  2: { R: 11, c: -15.5, wallH: 9, galleries: [3.0, 6.0], deskR: [1.25, 1.9], spokes: [60, 120, -60, -120], spokeR: [4.0, 8.6] },
  3: { hw: 7, nave: 4, z0: VEST.z1, z1: -34.5, colZ: [-7.5, -12.5, -17.5, -22.5, -27.5, -32.5], entH: 6.0, clereH: 10, apseR: 4 },
  4: { hw: 6.5, foot: -1.2, top: -13.8, rise: 5.4, steps: 30, stairHW: 3.0, landing: -17.0, ceil: 15, arch: { w: 2.2, spring: 3.2 },
    lab: { hw: 8, z0: -17.3, z1: -35.3, wallH: 7, door: { z: -24.75, hw: 2.6 },  // door: the Workshop arch in the Lab's +x wall
      theatre: { d: 12, hw: 5, wallH: 6.5 } } },  // the Auditorium: through the same arch, mirrored, in the Lab's -x wall (theatre-hall.js)
  5: { hw: 6.5, z0: -0.24, z1: -20.3, wallH: 7, arch: { w: 1.9, spring: 3.0 }, zs: [-5, -10.5, -16], px: 3.4 },
  // The Undercroft: a door in the drum, twenty steps down a cut passage, then a dig 5 m below the rotunda.
  // Its plan keeps clear of the Reading Room and the Hall of Justice, so levels never overlap (walkmap.js).
  6: { door: { w: 1.2, h: 2.4 }, stair: { hw: 1.4, z0: -1, z1: -11, steps: 20, ceil: 3.2 }, hw: 5.5, z0: -11, z1: -27, wallH: 4.4, rise: 5 },
  // The Menagerie: the Undercroft's door mirrored in the north-west wall, a vaulted passage, then a 10 x 14 m gallery
  // on the rotunda's floor. In its frame Wing I's hall front corner is at (-4.5, -5.4) and the Reading Room's centre
  // at (17.3, -8.3) (R 11), so a hall 5.3 wide each side (walls included) starting at z = -7 clears both by 0.8 m.
  7: { door: { w: 1.2, h: 2.4 }, pass: { hw: 1.5, spring: 2.7 }, hw: 5, z0: -7, z1: -21, wallH: 5.6, cases: [-9.9, -13.8, -17.7], cx: 4.1 },
};
/** The Auditorium's furniture, in Lab coordinates (x along the room, toward the stage at x = -20): stage depth,
 *  the seat rows' x, half the centre aisle and each seat block's length. Shared by theatre-hall.js and walkmap.js. */
export const THEATRE = { stage: 3, rows: [-11.6, -13.1, -14.6], aisle: 0.9, seats: 3.4 };
export const FLOOR = { 1: 0, 2: 0, 3: 0, 4: HALL[4].rise, 5: HALL[4].rise, 6: -HALL[6].rise, 7: 0 };   // floor height of each wing's main room
const TOOL_GALLERY = { fy: 1.25 };                               // the II.T cabinet's focus height
export const DESK = { x: 3.9, z: 3.9, ry: -PI * 0.75 };     // visitor desk, inside the colonnade, facing the centre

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
/** A station slot: where the pedestal stands, which way its front faces, its sign, and two camera stops. */
function roomSlot(n, x, z, ry, toward, { lean = 3.3, dv = 2.4, db = 2.9, fd = 0, fy = 1.36, sign = null } = {}) {
  const f = v3(Math.sin(ry), 0, Math.cos(ry));                  // the way the exhibit's front faces
  const y0 = FLOOR[n];
  const E = v3(x, 0, z);
  const at = (d, t, y) => E.clone().addScaledVector(f, d).addScaledVector(toward, t).setY(y0 + y);
  const back = at(-0.85, 0, 0), focus = at(fd, 0, fy);
  return {
    x, y: y0, z, ry,
    sign: sign ? { ...sign, y: y0 + sign.y, ry } : { x: back.x, y: y0 + 2.45, z: back.z, ry },
    anchor: hallToWorld(n, x, y0 + 1.75, z),
    view: { pos: toWorld(n, at(dv, 0.35, 1.62)), target: toWorld(n, focus) },
    back: { pos: toWorld(n, at(db, lean, 1.68)), target: toWorld(n, focus.clone().setY(y0 + fy - 0.01)) },
  };
}
const toWorld = (n, p) => hallToWorld(n, p.x, p.y, p.z);

function slotsFor(n) {
  const H = HALL[n];
  if (n === 2) {
    // A ring of reading desks around the centre: left side going round, then the right side back
    const along = (t, deg) => v3(Math.cos(t), 0, -Math.sin(t)).multiplyScalar(deg > 0 ? -1 : 1); // round the ring, toward the door
    const ring = [-40, -95, -150, 150, 95, 40].map((deg) => {
      const t = (deg * PI) / 180, r = 6.4;
      return roomSlot(n, Math.sin(t) * r, H.c + Math.cos(t) * r, t + PI, along(t, deg), { lean: 1.0, db: 3.6 }); // back far enough that the flag sign stays in frame
    });
    // II.T, the Tool Gallery: a wall cabinet against the shelves, just right of the door
    const t = (22 * PI) / 180, r = H.R - 0.15, gal = TOOL_GALLERY;
    const sx = Math.sin(t) * (H.R - 0.95), sz = H.c + Math.cos(t) * (H.R - 0.95);
    return [...ring, roomSlot(n, Math.sin(t) * r, H.c + Math.cos(t) * r, t + PI, along(t, 22), { lean: 0.9, dv: 3.3, db: 4.2, fd: 0.5, fy: gal.fy, sign: { x: sx, y: 3.5, z: sz } })];
  }
  if (n === 4) {
    const L = H.lab;
    return [[-4.4, -21.5], [4.4, -21.5], [-4.4, -28], [4.4, -28]].map(([x, z]) => roomSlot(n, x, z, x < 0 ? PI / 2 : -PI / 2, v3(0, 0, 1)))
      .concat([roomSlot(n, 0, L.z1 + 2.6, 0, v3(1, 0, 0), { lean: 1.3, db: 4.3 })]); // the tall feed machine needs a longer view
  }
  if (n === 6) return [[-3.3, -16.5], [3.3, -16.5], [-3.3, -23], [3.3, -23]].map(([x, z]) => roomSlot(n, x, z, x < 0 ? PI / 2 : -PI / 2, v3(0, 0, 1), { lean: 2.6, dv: 2.2, db: 2.5 }));
  if (n === 5) {
    // Three stations down each side of the Workshop, facing the centre aisle
    return [0, 1, 2, 3, 4, 5].map((i) => {
      const side = i % 2 === 0 ? -1 : 1;
      return roomSlot(n, side * H.px, H.zs[Math.floor(i / 2)], side < 0 ? PI / 2 : -PI / 2, v3(0, 0, 1));
    });
  }
  const zs = n === 1 ? [-12.5, -20.5, -28.5] : [-10, -20, -30];
  const px = n === 1 ? 2.3 : H.nave;
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const side = i % 2 === 0 ? -1 : 1;
    return roomSlot(n, side * px, zs[Math.floor(i / 2)], side < 0 ? PI / 2 : -PI / 2, v3(0, 0, 1));
  });
}
/** Escape set pieces stand with their back against a wall (origin at the floor, front +z). */
function escapeFor(n) {
  const piece = (x, y, z, sign, focusY, view, back) => ({
    root: { x, y, z, ry: 0 }, sign: { ...sign, ry: 0 },
    anchor: hallToWorld(n, x, y + focusY + 1.2, z),
    view: { pos: hallToWorld(n, ...view), target: hallToWorld(n, x, y + focusY, z + 0.4) },
    back: { pos: hallToWorld(n, ...back), target: hallToWorld(n, x, y + focusY + 0.3, z) },
  });
  if (n === 1) {
    const S = HALL[1].stair;   // down the stair beyond the end arch, on the landing
    return piece(0, -S.depth, S.z1, { x: 0, y: 7.05, z: HALL[1].z1 + 0.16, w: 2.6, h: 1.0 }, 1.75, [0, 1.9, -36.0], [0, 2.4, -33.0]);
  }
  if (n === 2) {
    const z = HALL[2].c - 10.85;
    return piece(0, 0, z, { x: 0, y: 2.95, z: z + 1.1, w: 2.1, h: 0.82 }, 1.25, [0, 1.65, z + 4.9], [0, 1.75, HALL[2].c - 3.0]);
  }
  const z = HALL[3].z1 - 3.6;   // against the apse wall
  return piece(0, 0, z, { x: 0, y: 3.05, z: z + 0.3, w: 2.1, h: 0.82 }, 1.3, [0, 1.95, z + 6.4], [0, 1.75, z + 10.5]);
}
export const SLOTS = { 1: slotsFor(1), 2: slotsFor(2), 3: slotsFor(3), 4: slotsFor(4), 5: slotsFor(5), 6: slotsFor(6) };
export const ESCAPES = { 1: escapeFor(1), 2: escapeFor(2), 3: escapeFor(3) };
/** Slot for an exhibit id: I.1-III.6 and II.T by order in their wing, L.1-L.5 in the Lab, W.1-W.6 in the Workshop, U.1-U.4 in the Undercroft. */
export function slotFor(n, i) { return SLOTS[n][i]; }

/* ---------- Camera stops ---------- */
const WING_LOOK = { 1: v3(0, 3.2, -36), 2: v3(0, 3.4, HALL[2].c - 9), 3: v3(0, 2.8, -36) };
const S4 = HALL[4], H5 = HALL[5], H6 = HALL[6], H7 = HALL[7];
export const STOPS = {
  entrance: () => ({ pos: v3(0, 1.7, 7.6), target: v3(0, 2.2, -ROT.r) }),
  rotunda: () => ({ pos: v3(0.7, 2.05, 4.4), target: v3(0.35, 1.45, 0) }),   // matches HERO in blackbox.js
  desk: () => ({ pos: v3(1.5, EYE, 3.0), target: v3(DESK.x, 1.1, DESK.z) }),
  wing: (n) => ({ pos: hallToWorld(n, 0, EYE, -1.4), target: hallToWorld(n, WING_LOOK[n].x, WING_LOOK[n].y, WING_LOOK[n].z) }),
  door: (n) => ({ pos: hallToWorld(n, 0, EYE, 3.4), target: hallToWorld(n, 0, 2.6, -8) }),
  stairs: () => ({ pos: hallToWorld(4, 0, EYE, -0.5), target: hallToWorld(4, 0, 8.6, S4.landing) }),
  lab: () => ({ pos: hallToWorld(4, 0, S4.rise + EYE, -15.4), target: hallToWorld(4, 0, S4.rise + 1.6, -33) }),
  workshop: () => ({ pos: hallToWorld(5, 0, FLOOR[5] + EYE, -1.3), target: hallToWorld(5, 0, FLOOR[5] + 1.7, H5.z1) }),
  auditorium: () => { const [pos] = theatreHop(); return { pos, target: hallToWorld(4, -S4.lab.hw - S4.lab.theatre.d, S4.rise + 2.4, S4.lab.door.z) }; },
  descent: () => ({ pos: hallToWorld(6, 0, EYE, 0.9), target: hallToWorld(6, 0, -H6.rise + 0.6, -12) }),
  undercroft: () => ({ pos: hallToWorld(6, 0, -H6.rise + EYE, -12.2), target: hallToWorld(6, 0, -H6.rise + 1.4, -27) }),
  menagerie: () => ({ pos: hallToWorld(7, 0, EYE, H7.z0 - 0.9), target: hallToWorld(7, 0, 1.5, H7.z1) }),
};
/** Where the window at the head of the Lab stairs is (a secret clickable). */
export const LAB_WINDOW = { x: 0, y: S4.rise + S4.arch.spring + S4.arch.w + 2.3, z: S4.landing + 0.05, r: 1.15 };

/* ---------- Zones and routes ---------- */
/** Which area a point is in: 'lobby' (the rotunda), 1, 2, 3, 4 (stairs and Lab), 5 (the Workshop), 6 (the Undercroft),
 *  7 (the Menagerie) or null. */
export function zoneOf(p) {
  if (Math.hypot(p.x, p.z) <= ROT.r + 0.35) return 'lobby';
  const w = worldToHall(5, p);
  if (w.z < -0.12 && w.z >= H5.z1 && Math.abs(w.x) <= H5.hw) return 5;
  if (menagerieHas(worldToHall(7, p))) return 7;   // before Wing I: its loose test below reaches the passage's mouth
  for (const n of [1, 2, 3, 4, 6]) {
    const l = worldToHall(n, p), H = HALL[n];
    if (l.z > 1.2) continue;
    if (n === 6) { if ((Math.abs(l.x) <= H.stair.hw + 0.2 && l.z >= H.stair.z1 - 0.5) || (Math.abs(l.x) <= H.hw && l.z >= H.z1)) return 6; continue; }
    if (n === 4) { if ((Math.abs(l.x) <= H.hw && l.z >= H.landing) || (Math.abs(l.x) <= H.lab.hw && l.z >= H.lab.z1) || theatreHas(l)) return 4; continue; }
    if (Math.abs(l.x) <= VEST.hw + 0.1 && l.z >= VEST.z1 - 0.1) return n;
    if (n === 2 && Math.hypot(l.x, l.z - H.c) <= H.R + 0.2) return n;
    if (n !== 2 && Math.abs(l.x) <= H.hw && l.z >= H.z1 - 10) return n;
  }
  return null;
}
/** Whether a point in Menagerie coordinates is in its passage or gallery (shared with walkmap.js zoneAt). */
export function menagerieHas(l) {
  return l.z <= 1.2 && ((Math.abs(l.x) <= H7.pass.hw + 0.2 && l.z >= H7.z0) || (Math.abs(l.x) <= H7.hw + 0.2 && l.z >= H7.z1 - 0.3));
}
/** Whether a point in Lab coordinates is inside the Auditorium, the room off the Lab's -x wall (part of area 4). */
export function theatreHas(l) {
  const L = S4.lab, T = L.theatre;
  return l.x < -L.hw - 0.05 && l.x > -L.hw - T.d - 0.5 && Math.abs(l.z - L.door.z) <= T.hw + 0.5;
}
/** The way through the Auditorium arch: just inside the Auditorium, then just inside the Lab. */
const theatreHop = () => { const L = S4.lab, y = S4.rise + EYE; return [hallToWorld(4, -L.hw - 1.6, y, L.door.z), hallToWorld(4, -L.hw + 1.4, y, L.door.z)]; };
/** Points a glide passes going from a wing's mouth out to the colonnade gap on its axis. */
function doorChain(n) {
  const zs = n === 4 || n === 6 || n === 7 ? [-0.9, 0.6] : [-5.4, -2.2, 0.6];
  return [...zs, ROT.r - 5.8].map((z) => hallToWorld(n, 0, EYE, z));
}
/** Each wing's walking line, in wing coordinates (eye height included). */
const SPINE = {
  1: [v3(0, EYE, -5.4), v3(0, EYE, -34.6)],
  3: [v3(0, EYE, -5.4), v3(0, EYE, -31)],
  4: [v3(0, EYE, -0.9), v3(0, EYE, S4.foot), v3(0, S4.rise + EYE, S4.top), v3(0, S4.rise + EYE, -15.4), v3(0, S4.rise + EYE, -31)],
  5: [v3(0, FLOOR[5] + EYE, -1.3), v3(0, FLOOR[5] + EYE, H5.z1 + 3)],
  6: [v3(0, EYE, -0.9), v3(0, EYE, H6.stair.z0), v3(0, -H6.rise + EYE, H6.stair.z1), v3(0, -H6.rise + EYE, -12.2), v3(0, -H6.rise + EYE, -25)],
  7: [v3(0, EYE, -0.9), v3(0, EYE, H7.z0 - 0.9), v3(0, EYE, H7.z1 + 2.4)],
};
const RING_R = 3.0;
function projectPolyline(pts, p) {
  let best = { d: Infinity, i: 0, t: 0, q: pts[0] };
  const seg = new THREE.Line3(), q = new THREE.Vector3();
  for (let i = 0; i < pts.length - 1; i++) {
    seg.set(pts[i], pts[i + 1]);
    const t = seg.closestPointToPointParameter(p, true); seg.at(t, q);
    const d = q.distanceTo(p);
    if (d < best.d - 1e-6) best = { d, i, t, q: q.clone() };
  }
  return best;
}
function spineBetween(n, a, b) {
  const la = worldToHall(n, a), lb = worldToHall(n, b);
  const out = [];
  if (n === 2) {
    const c = HALL[2].c;
    const ang = (l) => Math.atan2(l.x, l.z - c);
    const t0 = ang(la), d = Math.atan2(Math.sin(ang(lb) - t0), Math.cos(ang(lb) - t0));
    const steps = Math.max(1, Math.ceil(Math.abs(d) / (PI / 6)));
    for (let i = 0; i <= steps; i++) { const t = t0 + (d * i) / steps; out.push(v3(Math.sin(t) * RING_R, EYE, c + Math.cos(t) * RING_R)); }
  } else {
    const pts = SPINE[n];
    const pa = projectPolyline(pts, la), pb = projectPolyline(pts, lb);
    // On level floors keep the camera's own height where it joins and leaves the spine (no dip)
    if (n !== 4 && n !== 6) { pa.q.y = la.y; pb.q.y = lb.y; }
    out.push(pa.q);
    const ka = pa.i + pa.t, kb = pb.i + pb.t;
    if (kb > ka) for (let i = pa.i + 1; i <= pb.i; i++) out.push(pts[i]);
    else for (let i = pa.i; i > pb.i; i--) out.push(pts[i]);
    out.push(pb.q);
  }
  return out.map((l) => hallToWorld(n, l.x, l.y, l.z));
}
const BOX_R = 2.7;
function rotundaLeg(a, b, pts) {
  const gate = (p) => {
    // A point outside the colonnade goes through the gap on its nearest axis, or on the diagonal of the
    // Undercroft or Menagerie door (the columns leave a gap on every eighth of the ring)
    if (Math.hypot(p.x, p.z) < ROT.colR - 0.8) return null;
    let ax = Math.abs(p.x) > Math.abs(p.z) ? v3(Math.sign(p.x), 0, 0) : v3(0, 0, Math.sign(p.z));
    const u = v3(p.x, 0, p.z).normalize();
    for (const n of [6, 7]) { const d = WINGS[n].pos.clone().normalize(); if (u.dot(d) > u.dot(ax)) ax = d; }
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
/** The way through the Workshop arch: just inside the Workshop, then just inside the Lab. */
const archHop = () => [hallToWorld(5, 0, FLOOR[5] + EYE, -1.3), hallToWorld(5, 0, FLOOR[5] + EYE, 1.6)];
/** Waypoints from one camera position to another that keep clear of walls, columns, plinths and stairs. */
export function waypoints(from, to) {
  let za = zoneOf(from) ?? 'lobby', zb = zoneOf(to) ?? 'lobby';
  const pts = [from.clone()];
  if (za === 5 && zb === 5) { pts.push(...spineBetween(5, from, to), to.clone()); return pts; }
  // The Workshop opens off the Lab: hop through its arch, then route as from (or to) the Lab
  let a = from, b = to, tail = [];
  const [inside, outside] = archHop();
  if (za === 5) { pts.push(...spineBetween(5, from, inside), inside, outside); a = outside; za = 4; }
  if (zb === 5) { tail = [outside, inside, ...spineBetween(5, inside, to)]; b = outside; zb = 4; }
  // The Auditorium opens off the Lab too: hop through its arch unless both ends are inside it
  const ta = theatreHas(worldToHall(4, a)), tb = theatreHas(worldToHall(4, b));
  if (ta && tb) { if (tail.length) pts.push(b.clone(), ...tail); pts.push(to.clone()); return pts; }
  const [tIn, tOut] = theatreHop();
  if (ta) { pts.push(tIn, tOut); a = tOut; }
  if (tb) { tail = [tOut, tIn, ...tail]; b = tOut; }
  route(a, b, za, zb, pts);
  if (tail.length) pts.push(b.clone(), ...tail);
  pts.push(to.clone());
  return pts;
}
function route(from, to, za, zb, pts) {
  if (za === zb) {
    if (za === 'lobby') rotundaLeg(from, to, pts);
    else pts.push(...spineBetween(za, from, to));
    return;
  }
  let last = from;
  if (za !== 'lobby') {
    const ch = doorChain(za);
    pts.push(...spineBetween(za, from, ch[0]), ...ch.slice(0, -1));
    last = ch[ch.length - 2];
  }
  if (zb !== 'lobby') {
    const ch = doorChain(zb).reverse();
    rotundaLeg(last, ch[1], pts);
    pts.push(...ch.slice(1), ...spineBetween(zb, ch[ch.length - 1], to));
  } else rotundaLeg(last, to, pts);
}
