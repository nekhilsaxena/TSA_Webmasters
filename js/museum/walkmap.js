// The walkable floor plan, built from layout.js: where a visitor can stand, how high the floor is there,
// a ray-to-floor test for click-to-walk, and a grid path finder for safe routes. Nothing here draws.
//
// Regions say where the visitor's centre may be (already kept BODY away from walls), each with a floor
// height. Obstacles (columns, plinths, pedestals, furniture) are subtracted. Levels never overlap in plan,
// so the floor height is a function of x and z alone.
import { ROT, VEST, HALL, FLOOR, SLOTS, ESCAPES, DESK, WINGS, STATUES, THEATRE, theatreHas, menagerieHas } from './layout.js';

export const BODY = 0.3;                 // the visitor's radius (m)
const PI = Math.PI;
const H4 = HALL[4], H1 = HALL[1], H5 = HALL[5], H6 = HALL[6], H7 = HALL[7];
// The Auditorium off the Lab's -x wall, in Lab coordinates: the Lab wall at x = -x0, the stage wall at x = x1
const TH = { x0: H4.lab.hw, x1: -H4.lab.hw - H4.lab.theatre.d, z: H4.lab.door.z, hw: H4.lab.theatre.hw };

/* ---------- Frames: world <-> wing coordinates (wings turn by quarter turns, so this stays cheap) ---------- */
const FR = { 0: { px: 0, pz: 0, c: 1, s: 0, ry: 0 } };
for (const n of [1, 2, 3, 4, 5, 6, 7]) {
  const ry = WINGS[n].ry;
  FR[n] = { px: WINGS[n].pos.x, pz: WINGS[n].pos.z, c: Math.cos(ry), s: Math.sin(ry), ry };
}
const L = { x: 0, z: 0 };
function toLocal(f, x, z, out = L) { const dx = x - f.px, dz = z - f.pz; out.x = dx * f.c - dz * f.s; out.z = dx * f.s + dz * f.c; return out; }
function toWorld(f, lx, lz) { return { x: lx * f.c + lz * f.s + f.px, z: -lx * f.s + lz * f.c + f.pz }; }

/* ---------- Floor heights ---------- */
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** The grand stair to the Lab: 0 at its foot, FLOOR[4] at its top. */
const stairY = (lx, lz) => clamp01((H4.foot - lz) / (H4.foot - H4.top)) * H4.rise;
/** Wing I's stair down to the server vault (eleven steps, then the vault landing). */
const V0 = H1.z1 - 0.24, VL = V0 - 0.4 * (Math.round(H1.stair.depth / 0.25) - 1);
const vaultY = (lx, lz) => -clamp01((V0 - lz) / (V0 - VL)) * H1.stair.depth;
/** The Undercroft stair: 0 at its head, FLOOR[6] at its foot. */
const S6 = H6.stair;
const underY = (lx, lz) => -clamp01((S6.z0 - lz) / (S6.z0 - S6.z1)) * H6.rise;

/* ---------- Regions (centre-allowed areas) ---------- */
const REG = [];
const rect = (n, x0, x1, z0, z1, y = 0) => REG.push({ f: FR[n], k: 0, x0, x1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), y });
const disc = (n, cx, cz, r, y = 0) => REG.push({ f: FR[n], k: 1, cx, cz, r2: r * r, y });
const F4 = FLOOR[4];
// Wing IV first: its stair must win over the flat foot where they overlap
rect(4, -2.6, 2.6, -14.5, -1.1, stairY);                 // the stair, between its balustrades
rect(4, -2.1, 2.1, -0.9, 1.5);                           // through the portal
rect(4, -6.2, 6.2, -1.35, -0.48);                        // the foot of the stair hall
rect(4, 3.3, 6.2, -13.5, -1.1); rect(4, -6.2, -3.3, -13.5, -1.1); // aisles beside the stair
rect(4, -6.2, 6.2, -16.7, -14.15, F4);                   // the landing
rect(4, -1.9, 1.9, -17.9, -16.4, F4);                    // the Lab arch
rect(4, -H4.lab.hw + 0.3, H4.lab.hw - 0.3, H4.lab.z1 + 0.3, H4.lab.z0 - 0.3, F4); // the Lab
rect(4, -TH.x0 - 0.7, -TH.x0 + 0.5, TH.z - H5.arch.w + 0.35, TH.z + H5.arch.w - 0.35, F4); // the Auditorium arch, in the Lab's -x wall
rect(4, TH.x1 + 0.3, -TH.x0 - 0.4, TH.z - TH.hw + 0.3, TH.z + TH.hw - 0.3, F4);             // the Auditorium
rect(5, -H5.arch.w + 0.35, H5.arch.w - 0.35, -0.8, 0.6, F4);              // the Workshop arch, through the Lab wall
rect(5, -H5.hw + 0.3, H5.hw - 0.3, H5.z1 + 0.3, -0.54, F4);               // the Workshop
// The Undercroft before the rotunda disc, so its doorway wins where they overlap
rect(6, -H6.door.w + 0.35, H6.door.w - 0.35, -0.9, 1.5);           // through the door in the drum
rect(6, -S6.hw + 0.3, S6.hw - 0.3, S6.z1 - 0.6, -0.9, underY);      // down the stair
rect(6, -H6.hw + 0.35, H6.hw - 0.35, H6.z1 + 0.35, H6.z0 - 0.35, FLOOR[6]); // the dig
// The Menagerie, level with the rotunda: its door, the passage, the gallery (menagerie-hall.js)
rect(7, -H7.door.w + 0.35, H7.door.w - 0.35, -0.9, 1.5);
rect(7, -H7.pass.hw + 0.3, H7.pass.hw - 0.3, H7.z0 - 0.5, -0.6);
rect(7, -H7.hw + 0.3, H7.hw - 0.3, H7.z1 + 0.3, H7.z0 - 0.35);
disc(0, 0, 0, ROT.r - 0.3);                              // the rotunda
for (const n of [1, 2, 3]) {
  rect(n, -2.1, 2.1, -0.9, 1.5);                         // rotunda portal
  rect(n, -3.7, 3.7, -4.2, -0.48);                       // vestibule
  rect(n, -2.1, 2.1, -5.4, -3.9);                        // hall portal
}
rect(1, -H1.hw + 0.5, H1.hw - 0.5, H1.z1 + 0.3, H1.z0 - 0.6);  // Hall of Machines (pipes line the walls)
rect(1, -2.3, 2.3, H1.z1 - 0.7, H1.z1 + 0.6, vaultY);          // the arch down to the vault
rect(1, -H1.stair.hw + 0.3, H1.stair.hw - 0.3, H1.stair.z1 + 0.3, H1.z1, vaultY); // vault stair and landing
disc(2, 0, HALL[2].c, HALL[2].R - 0.5);                        // Grand Reading Room
rect(3, -HALL[3].hw + 0.3, HALL[3].hw - 0.3, HALL[3].z1 + 0.3, HALL[3].z0 - 0.6); // Hall of Justice
disc(3, 0, HALL[3].z1 - 0.15, HALL[3].apseR - 0.4);           // the apse

/* ---------- Obstacles (world space; sizes are the object's own, BODY is added when testing) ---------- */
const OBS = [];
function circle(n, lx, lz, r) { const p = toWorld(FR[n], lx, lz); OBS.push({ k: 1, x: p.x, z: p.z, r, b: r }); }
function box(n, lx, lz, hx, hz, rot = 0) {
  const p = toWorld(FR[n], lx, lz), a = rot + FR[n].ry;
  OBS.push({ k: 0, x: p.x, z: p.z, hx, hz, c: Math.cos(a), s: Math.sin(a), b: Math.hypot(hx, hz) });
}
// Rotunda: the Black Box, sixteen columns, two urns, the desk, the jambs of the four portals
circle(0, 0, 0, 1.55);
for (let i = 0; i < ROT.nCol; i++) { const a = ((i + 0.5) / ROT.nCol) * PI * 2; circle(0, Math.sin(a) * ROT.colR, Math.cos(a) * ROT.colR, 0.5); }
for (const th of [PI / 4, -PI / 4]) circle(0, Math.sin(th) * (ROT.r - 0.75), Math.cos(th) * (ROT.r - 0.75), 0.45); // the urns (SE, SW)
box(0, DESK.x, DESK.z, 1.42, 0.46, DESK.ry);
for (const n of [1, 2, 3, 4]) for (const s of [-1, 1]) box(n, s * 2.58, 0.25, 0.2, 0.45);
for (const s of [-1, 1]) box(6, s * (H6.door.w + 0.18), 0.25, 0.2, 0.45); // the Undercroft door's jambs
for (const n of [1, 2, 3]) for (const s of STATUES) circle(n, s.x, s.z, 0.62); // the wing statues (js/museum/statues.js)
// The Menagerie's glass cases down both walls, the great case at the end, potted palms in the corners
for (const s of [-1, 1]) {
  for (const z of H7.cases) box(7, s * H7.cx, z, 0.58, 0.95);
  for (const z of [H7.z0 - 0.8, H7.z1 + 0.8]) circle(7, s * (H7.hw - 0.75), z, 0.42);
}
box(7, 0, H7.z1 + 0.85, 1.7, 0.62);
// Pedestals and their sign stands
for (const n of [1, 2, 3, 4, 5, 6]) {
  SLOTS[n].forEach((sl, i) => {
    if (n === 2 && i === 6) { box(n, sl.x + Math.sin(sl.ry) * 0.3, sl.z + Math.cos(sl.ry) * 0.3, 0.95, 0.35, sl.ry); return; } // Tool Gallery cabinet
    circle(n, sl.x, sl.z, 0.62);
    box(n, sl.sign.x, sl.sign.z, 0.72, 0.12, sl.ry);
  });
}
// Escape pieces stand with their backs to a wall, front +z
const ESC = { 1: [1.5, 1.1], 2: [1.6, 1.6], 3: [1.9, 1.7] };
for (const n of [1, 2, 3]) { const r = ESCAPES[n].root, [hx, d] = ESC[n]; box(n, r.x, r.z + d / 2, hx, d / 2); }
// Wing I: cast-iron columns
for (const z of H1.ribs) for (const s of [-1, 1]) circle(1, s * H1.nave, z, 0.4);
// Wing II: the round desk, four radial reading desks with chairs, the curved desks behind the stations
{
  const H = HALL[2], c = H.c;
  circle(2, 0, c, H.deskR[1] + 0.1);
  for (const deg of H.spokes) { const t = (deg * PI) / 180, rm = (H.spokeR[0] + H.spokeR[1]) / 2; box(2, Math.sin(t) * rm, c + Math.cos(t) * rm, 1.12, (H.spokeR[1] - H.spokeR[0]) / 2 + 0.05, t); }
  SLOTS[2].slice(0, 6).forEach((sl) => { const t = Math.atan2(sl.x, sl.z - c); box(2, Math.sin(t) * 8.05, c + Math.cos(t) * 8.05, 1.12, 0.32, t); });
}
// Wing III: columns with their drapes, pews in the aisles
for (const z of HALL[3].colZ) for (const s of [-1, 1]) box(3, s * (HALL[3].nave + 0.15), z, 0.45, 1.25);
for (const z of [-15, -25]) for (const s of [-1, 1]) box(3, s * (HALL[3].hw - 0.9), z, 0.3, 1.55);
// Wing IV: newel posts, the Lab's cabinets and instruments
for (const s of [-1, 1]) {
  circle(4, s * (H4.stairHW - 0.08), H4.foot + 0.15, 0.22);
  for (const z of [-20.2, -25, -30.4]) if (z !== -25) box(4, s * (H4.lab.hw - 0.45), z, 0.5, 1.65); // the Workshop and Auditorium arches replace one each
  circle(4, s * 6.2, H4.lab.z0 - 1.6, 0.4);
}
// The Workshop: workbenches and drafting boards along the walls (the intro panel's spot is clear), the plan table
for (const s of [-1, 1]) [-2.4, -7.75, -13.25, -18.4].forEach((z, k) => {
  if (k === 0 && s < 0) return;
  const d = k % 2 === 0 ? 0.42 : 0.6;
  box(5, s * (H5.hw - (k % 2 === 0 ? 0.42 : 0.85)), z, d, k % 2 === 0 ? 1.2 : 0.78);
});
box(5, 0, H5.z1 + 1.2, 1.32, 0.56);
// The Auditorium: the stage across the far end, three rows of seats either side of the aisle (theatre-hall.js)
box(4, TH.x1 + THEATRE.stage / 2, TH.z, THEATRE.stage / 2, TH.hw);
for (const x of THEATRE.rows) for (const s of [-1, 1]) box(4, x, TH.z + s * (THEATRE.aisle + THEATRE.seats / 2), 0.4, THEATRE.seats / 2);

/* ---------- Queries ---------- */
function regionAt(x, z) {
  for (const g of REG) {
    toLocal(g.f, x, z);
    if (g.k === 0 ? (L.x >= g.x0 && L.x <= g.x1 && L.z >= g.z0 && L.z <= g.z1) : ((L.x - g.cx) ** 2 + (L.z - g.cz) ** 2 <= g.r2)) return g;
  }
  return null;
}
/** Floor height where the visitor can stand, or null outside the walkable plan. */
export function floorAt(x, z) {
  const g = regionAt(x, z);
  if (!g) return null;
  return typeof g.y === 'function' ? g.y(L.x, L.z) : g.y;
}
/** Floor height anywhere inside the building (also under furniture and beside the stair). */
export function groundY(x, z) {
  const y = floorAt(x, z);
  if (y != null) return y;
  toLocal(FR[5], x, z);
  if (L.z < 0.1 && L.z > H5.z1 - 0.5 && Math.abs(L.x) < H5.hw + 0.5) return F4;
  toLocal(FR[4], x, z);
  if (L.x < -TH.x0 && L.x > TH.x1 - 0.5 && Math.abs(L.z - TH.z) < TH.hw + 0.5) return F4; // the Auditorium
  if (L.z < 1 && Math.abs(L.x) < H4.lab.hw + 0.5) {
    if (L.z < H4.top) return F4;
    return Math.abs(L.x) <= H4.stairHW ? stairY(L.x, L.z) : 0;
  }
  toLocal(FR[1], x, z);
  if (L.z < H1.z1 && Math.abs(L.x) < H1.stair.hw + 0.5) return vaultY(L.x, L.z);
  toLocal(FR[6], x, z);
  if (L.z < 0 && Math.abs(L.x) < H6.hw + 0.5) return L.z < S6.z1 ? FLOOR[6] : Math.abs(L.x) < S6.hw + 0.5 ? underY(L.x, L.z) : 0;
  return 0;
}
// Obstacles bucketed on a coarse 4 m grid, so a query only looks at the few nearby
const BK = 4, BX = -56, BZ = -40, BNX = 28, BNZ = 23;
const BUCKETS = Array.from({ length: BNX * BNZ }, () => []);
for (const o of OBS) {
  const r = o.b + BODY + 0.5;
  for (let j = Math.max(0, Math.floor((o.z - r - BZ) / BK)); j <= Math.min(BNZ - 1, Math.floor((o.z + r - BZ) / BK)); j++) {
    for (let i = Math.max(0, Math.floor((o.x - r - BX) / BK)); i <= Math.min(BNX - 1, Math.floor((o.x + r - BX) / BK)); i++) BUCKETS[j * BNX + i].push(o);
  }
}
const NONE = [];
/** Distance from the visitor's edge to the nearest obstacle (negative when overlapping). */
export function clearance(x, z) {
  let best = Infinity;
  const i = Math.floor((x - BX) / BK), j = Math.floor((z - BZ) / BK);
  const list = i < 0 || j < 0 || i >= BNX || j >= BNZ ? NONE : BUCKETS[j * BNX + i];
  for (let k = 0; k < list.length; k++) {
    const o = list[k];
    const dx = x - o.x, dz = z - o.z, lim = o.b + BODY + 0.5;
    if (dx > lim || dx < -lim || dz > lim || dz < -lim) continue;
    let d;
    if (o.k === 1) d = Math.hypot(dx, dz) - o.r;
    else {
      const bx = Math.abs(dx * o.c - dz * o.s) - o.hx, bz = Math.abs(dx * o.s + dz * o.c) - o.hz;
      d = Math.hypot(Math.max(bx, 0), Math.max(bz, 0)) + Math.min(Math.max(bx, bz), 0);
    }
    if (d - BODY < best) best = d - BODY;
  }
  return best;
}
/** Can the visitor stand here (with `margin` metres to spare around obstacles)? */
export function free(x, z, margin = 0) { return floorAt(x, z) != null && clearance(x, z) >= margin; }

/**
 * Room to spare at a point, in metres: positive where the visitor can stand, negative inside a wall or object.
 * A smooth-ish field (union of regions, minus obstacles), so walking can slide along its gradient. No allocation.
 */
export function fieldAt(x, z) {
  let inside = -Infinity;
  for (const g of REG) {
    toLocal(g.f, x, z);
    const d = g.k === 0 ? Math.min(L.x - g.x0, g.x1 - L.x, L.z - g.z0, g.z1 - L.z) : Math.sqrt(g.r2) - Math.hypot(L.x - g.cx, L.z - g.cz);
    if (d > inside) inside = d;
  }
  const c = clearance(x, z);
  return c < inside ? c : inside;
}
/** Unit direction that leads out of walls and objects at (x, z), written into out {x, z}. Returns false if flat. */
export function fieldNormal(x, z, out) {
  const h = 0.02;
  const gx = fieldAt(x + h, z) - fieldAt(x - h, z), gz = fieldAt(x, z + h) - fieldAt(x, z - h);
  const len = Math.hypot(gx, gz);
  if (len < 1e-6) return false;
  out.x = gx / len; out.z = gz / len;
  return true;
}

/** Which area a point is in: 'lobby', 1 to 7 or null. Same rules as layout.js zoneOf, without allocating. */
const LZ = { x: 0, z: 0 };
export function zoneAt(x, z) {
  if (Math.hypot(x, z) <= ROT.r + 0.35) return 'lobby';
  const w = toLocal(FR[5], x, z, LZ);
  if (w.z < -0.12 && w.z >= H5.z1 && Math.abs(w.x) <= H5.hw) return 5;
  if (menagerieHas(toLocal(FR[7], x, z, LZ))) return 7;
  for (const n of [1, 2, 3, 4, 6]) {
    const l = toLocal(FR[n], x, z, LZ), H = HALL[n];
    if (l.z > 1.2) continue;
    if (n === 6) { if ((Math.abs(l.x) <= H.stair.hw + 0.2 && l.z >= H.stair.z1 - 0.5) || (Math.abs(l.x) <= H.hw && l.z >= H.z1)) return 6; continue; }
    if (n === 4) { if ((Math.abs(l.x) <= H.hw && l.z >= H.landing) || (Math.abs(l.x) <= H.lab.hw && l.z >= H.lab.z1) || theatreHas(l)) return 4; continue; }
    if (Math.abs(l.x) <= VEST.hw + 0.1 && l.z >= VEST.z1 - 0.1) return n;
    if (n === 2 && Math.hypot(l.x, l.z - H.c) <= H.R + 0.2) return n;
    if (n !== 2 && Math.abs(l.x) <= H.hw && l.z >= H.z1 - 10) return n;
  }
  return null;
}

/** The nearest spot within maxR where the visitor can stand, or null. */
export function nearestFree(x, z, maxR = 1.2, margin = 0) {
  if (free(x, z, margin)) return { x, z };
  for (let r = 0.1; r <= maxR + 1e-6; r += 0.1) {
    const n = Math.max(8, Math.round((r * PI * 2) / 0.12));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (free(px, pz, margin)) return { x: px, z: pz };
    }
  }
  return null;
}

/** Where a pick ray first meets the floor (stairs included), up to maxDist. Returns {x, y, z} or null. */
export function rayToFloor(ray, maxDist = 60) {
  const o = ray.origin, d = ray.direction;
  const below = (t) => o.y + d.y * t <= groundY(o.x + d.x * t, o.z + d.z * t);
  let prev = 0;
  for (let t = 0.05; t <= maxDist; t += Math.min(0.25, 0.04 + t * 0.012)) {
    if (below(t)) {
      let a = prev, b = t;
      for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (below(m)) b = m; else a = m; }
      const x = o.x + d.x * b, z = o.z + d.z * b;
      return { x, y: groundY(x, z), z };
    }
    prev = t;
  }
  return null;
}

/* ---------- Grid path finder (A*, 8 neighbours, no corner cutting, then string pulling) ---------- */
const CELL = 0.25, GX = -54.5, GZ = -38.5, NX = 420, NZ = 344, N = NX * NZ;
const PAD = 0.08;                                  // extra room the route keeps from obstacles
const cellState = new Uint8Array(N);               // 0 unknown, 1 free, 2 blocked
const gScore = new Float32Array(N), came = new Int32Array(N), stamp = new Uint32Array(N), shut = new Uint32Array(N);
let gen = 0;
const cx = (i) => GX + (i % NX + 0.5) * CELL, cz = (i) => GZ + (Math.floor(i / NX) + 0.5) * CELL;
function open(i) {
  if (!cellState[i]) cellState[i] = free(cx(i), cz(i), PAD) ? 1 : 2;
  return cellState[i] === 1;
}
function cellOf(x, z) {
  const i = Math.floor((x - GX) / CELL), j = Math.floor((z - GZ) / CELL);
  return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i;
}
function nearestOpenCell(x, z) {
  const c0 = cellOf(x, z);
  if (c0 < 0) return -1;
  if (open(c0)) return c0;
  const i0 = c0 % NX, j0 = Math.floor(c0 / NX);
  for (let r = 1; r <= 10; r++) {
    let best = -1, bd = Infinity;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const i = i0 + di, j = j0 + dj;
      if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
      const c = j * NX + i, d = di * di + dj * dj;
      if (d < bd && open(c)) { bd = d; best = c; }
    }
    if (best >= 0) return best;
  }
  return -1;
}
// Binary heap keyed by f
let heapI = new Int32Array(4096), heapF = new Float32Array(4096), heapN = 0;
function push(i, f) {
  if (heapN === heapI.length) { const a = new Int32Array(heapN * 2); a.set(heapI); heapI = a; const b = new Float32Array(heapN * 2); b.set(heapF); heapF = b; }
  let k = heapN++;
  while (k > 0) { const p = (k - 1) >> 1; if (heapF[p] <= f) break; heapI[k] = heapI[p]; heapF[k] = heapF[p]; k = p; }
  heapI[k] = i; heapF[k] = f;
}
function pop() {
  const top = heapI[0], li = heapI[--heapN], lf = heapF[heapN];
  let k = 0;
  for (;;) {
    let c = 2 * k + 1;
    if (c >= heapN) break;
    if (c + 1 < heapN && heapF[c + 1] < heapF[c]) c++;
    if (heapF[c] >= lf) break;
    heapI[k] = heapI[c]; heapF[k] = heapF[c]; k = c;
  }
  heapI[k] = li; heapF[k] = lf;
  return top;
}
const segFree = (ax, az, bx, bz) => {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
  let y0 = floorAt(ax, az);
  for (let k = 1; k <= n; k++) {
    const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    if (!free(x, z, PAD * 0.5)) return false;
    const y = floorAt(x, z);
    if (y0 != null && Math.abs(y - y0) > 0.3) return false; // never step off a stair
    y0 = y;
  }
  return true;
};
/**
 * A safe walking route from one world point to another: [{x, z}, ...] (start and end included), or null.
 * The end point should already be a free spot (see nearestFree).
 */
export function findPath(from, to) {
  const s = nearestOpenCell(from.x, from.z), t = nearestOpenCell(to.x, to.z);
  if (s < 0 || t < 0) return null;
  gen++;
  heapN = 0;
  const tx = t % NX, tz = Math.floor(t / NX);
  const h = (i) => { const dx = Math.abs(i % NX - tx), dz = Math.abs(Math.floor(i / NX) - tz); return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)); };
  stamp[s] = gen; gScore[s] = 0; came[s] = -1; push(s, h(s));
  let found = false, guard = 0;
  while (heapN && guard++ < 200000) {
    const c = pop();
    if (shut[c] === gen) continue;
    shut[c] = gen;
    if (c === t) { found = true; break; }
    const ci = c % NX, cj = Math.floor(c / NX);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
      const nb = j * NX + i;
      if (shut[nb] === gen || !open(nb)) continue;
      if (di && dj && (!open(cj * NX + i) || !open(j * NX + ci))) continue;
      const g = gScore[c] + (di && dj ? Math.SQRT2 : 1);
      if (stamp[nb] === gen && gScore[nb] <= g) continue;
      stamp[nb] = gen; gScore[nb] = g; came[nb] = c;
      push(nb, g + h(nb));
    }
  }
  if (!found) return null;
  const cells = [];
  for (let c = t; c >= 0; c = came[c]) cells.push({ x: cx(c), z: cz(c) });
  cells.reverse();
  cells[0] = { x: from.x, z: from.z };
  cells[cells.length - 1] = { x: to.x, z: to.z };
  // String pulling: keep only the corners a straight walk can't skip
  const out = [cells[0]];
  let k = 0;
  while (k < cells.length - 1) {
    let j = cells.length - 1;
    while (j > k + 1 && !segFree(cells[k].x, cells[k].z, cells[j].x, cells[j].z)) j--;
    out.push(cells[j]);
    k = j;
  }
  return out;
}

/** Fill in the route grid a slice at a time while the browser is idle, so the first click never waits on it. */
export function warmGrid() {
  let i = 0;
  const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 6 }), 50));
  const work = (deadline) => {
    while (i < N && deadline.timeRemaining() > 1.5) { const end = Math.min(N, i + 600); for (; i < end; i++) open(i); }
    if (i < N) idle(work);
  };
  idle(work);
}

/** Debug and minimap helpers. */
export const WALK_DEBUG = { REG, OBS, regionAt };
