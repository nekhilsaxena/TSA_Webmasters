// use layout.js to check where you can walk
//
// leave enough room for the whole visitor around each point
import { ROT, VEST, HALL, FLOOR, SLOTS, ESCAPES, DESK, WINGS, STATUES, THEATRE, theatreHas, menagerieHas } from './layout.js';

export const BODY = 0.3;                 // how much space you take up in meters
const PI = Math.PI;
const H4 = HALL[4], H1 = HALL[1], H5 = HALL[5], H6 = HALL[6], H7 = HALL[7];
// measure the theater from the Lab's left wall
const TH = { x0: H4.lab.hw, x1: -H4.lab.hw - H4.lab.theatre.d, z: H4.lab.door.z, hw: H4.lab.theatre.hw };

/* switch between the wing's coordinates and the whole museum */
const FR = { 0: { px: 0, pz: 0, c: 1, s: 0, ry: 0 } };
for (const n of [1, 2, 3, 4, 5, 6, 7]) {
  const ry = WINGS[n].ry;
  FR[n] = { px: WINGS[n].pos.x, pz: WINGS[n].pos.z, c: Math.cos(ry), s: Math.sin(ry), ry };
}
const L = { x: 0, z: 0 };
function toLocal(f, x, z, out = L) { const dx = x - f.px, dz = z - f.pz; out.x = dx * f.c - dz * f.s; out.z = dx * f.s + dz * f.c; return out; }
function toWorld(f, lx, lz) { return { x: lx * f.c + lz * f.s + f.px, z: -lx * f.s + lz * f.c + f.pz }; }

/* figure out how high the floor is */
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** climb from zero to the Lab floor */
const stairY = (lx, lz) => clamp01((H4.foot - lz) / (H4.foot - H4.top)) * H4.rise;
/** take eleven steps down to the vault landing */
const V0 = H1.z1 - 0.24, VL = V0 - 0.4 * (Math.round(H1.stair.depth / 0.25) - 1);
const vaultY = (lx, lz) => -clamp01((V0 - lz) / (V0 - VL)) * H1.stair.depth;
/** drop from lobby level to the dig floor */
const S6 = H6.stair;
const underY = (lx, lz) => -clamp01((S6.z0 - lz) / (S6.z0 - S6.z1)) * H6.rise;

/* mark the areas wide enough to stand in */
const REG = [];
const rect = (n, x0, x1, z0, z1, y = 0) => REG.push({ f: FR[n], k: 0, x0, x1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), y });
const disc = (n, cx, cz, r, y = 0) => REG.push({ f: FR[n], k: 1, cx, cz, r2: r * r, y });
const F4 = FLOOR[4];
// check the stairs before the flat floor where they overlap
rect(4, -2.6, 2.6, -14.5, -1.1, stairY);                 // stay between the rails
rect(4, -2.1, 2.1, -0.9, 1.5);                           // go through the entrance
rect(4, -6.2, 6.2, -1.35, -0.48);                        // stand at the foot of the stairs
rect(4, 3.3, 6.2, -13.5, -1.1); rect(4, -6.2, -3.3, -13.5, -1.1); // walk beside the stairs
rect(4, -6.2, 6.2, -16.7, -14.15, F4);                   // step onto the landing
rect(4, -1.9, 1.9, -17.9, -16.4, F4);                    // pass under the Lab arch
rect(4, -H4.lab.hw + 0.3, H4.lab.hw - 0.3, H4.lab.z1 + 0.3, H4.lab.z0 - 0.3, F4); // walk around the Lab
rect(4, -TH.x0 - 0.7, -TH.x0 + 0.5, TH.z - H5.arch.w + 0.35, TH.z + H5.arch.w - 0.35, F4); // go through the left arch
rect(4, TH.x1 + 0.3, -TH.x0 - 0.4, TH.z - TH.hw + 0.3, TH.z + TH.hw - 0.3, F4);             // enter the theater
rect(5, -H5.arch.w + 0.35, H5.arch.w - 0.35, -0.8, 0.6, F4);              // cross the Lab wall at the Workshop door
rect(5, -H5.hw + 0.3, H5.hw - 0.3, H5.z1 + 0.3, -0.54, F4);               // walk around the Workshop
// check the downstairs door before the round lobby
rect(6, -H6.door.w + 0.35, H6.door.w - 0.35, -0.9, 1.5);           // pass through the curved wall
rect(6, -S6.hw + 0.3, S6.hw - 0.3, S6.z1 - 0.6, -0.9, underY);      // follow the steps down
rect(6, -H6.hw + 0.35, H6.hw - 0.35, H6.z1 + 0.35, H6.z0 - 0.35, FLOOR[6]); // walk around the dig
// keep the greenhouse route level with the lobby
rect(7, -H7.door.w + 0.35, H7.door.w - 0.35, -0.9, 1.5);
rect(7, -H7.pass.hw + 0.3, H7.pass.hw - 0.3, H7.z0 - 0.5, -0.6);
rect(7, -H7.hw + 0.3, H7.hw - 0.3, H7.z1 + 0.3, H7.z0 - 0.35);
disc(0, 0, 0, ROT.r - 0.3);                              // stand inside the round lobby
for (const n of [1, 2, 3]) {
  rect(n, -2.1, 2.1, -0.9, 1.5);                         // leave through a lobby arch
  rect(n, -3.7, 3.7, -4.2, -0.48);                       // cross the passage
  rect(n, -2.1, 2.1, -5.4, -3.9);                        // step through the hall entrance
}
rect(1, -H1.hw + 0.5, H1.hw - 0.5, H1.z1 + 0.3, H1.z0 - 0.6);  // leave room for the machine hall pipes
rect(1, -2.3, 2.3, H1.z1 - 0.7, H1.z1 + 0.6, vaultY);          // go under the vault arch
rect(1, -H1.stair.hw + 0.3, H1.stair.hw - 0.3, H1.stair.z1 + 0.3, H1.z1, vaultY); // take the stairs to the landing
disc(2, 0, HALL[2].c, HALL[2].R - 0.5);                        // walk between the reading desks
rect(3, -HALL[3].hw + 0.3, HALL[3].hw - 0.3, HALL[3].z1 + 0.3, HALL[3].z0 - 0.6); // enter the courtroom
disc(3, 0, HALL[3].z1 - 0.15, HALL[3].apseR - 0.4);           // step into the curved end

/* mark solid objects in museum coordinates */
const OBS = [];
function circle(n, lx, lz, r) { const p = toWorld(FR[n], lx, lz); OBS.push({ k: 1, x: p.x, z: p.z, r, b: r }); }
function box(n, lx, lz, hx, hz, rot = 0) {
  const p = toWorld(FR[n], lx, lz), a = rot + FR[n].ry;
  OBS.push({ k: 0, x: p.x, z: p.z, hx, hz, c: Math.cos(a), s: Math.sin(a), b: Math.hypot(hx, hz) });
}
// block out the box, columns, urns and desk
circle(0, 0, 0, 1.55);
for (let i = 0; i < ROT.nCol; i++) { const a = ((i + 0.5) / ROT.nCol) * PI * 2; circle(0, Math.sin(a) * ROT.colR, Math.cos(a) * ROT.colR, 0.5); }
for (const th of [PI / 4, -PI / 4]) circle(0, Math.sin(th) * (ROT.r - 0.75), Math.cos(th) * (ROT.r - 0.75), 0.45); // leave space for both south urns
box(0, DESK.x, DESK.z, 1.42, 0.46, DESK.ry);
for (const n of [1, 2, 3, 4]) for (const s of [-1, 1]) box(n, s * 2.58, 0.25, 0.2, 0.45);
for (const s of [-1, 1]) box(6, s * (H6.door.w + 0.18), 0.25, 0.2, 0.45); // block the sides of the downstairs door
for (const n of [1, 2, 3]) for (const s of STATUES) circle(n, s.x, s.z, 0.62); // match the statues in statues.js
// leave the aisle between the glass cases open
for (const s of [-1, 1]) {
  for (const z of H7.cases) box(7, s * H7.cx, z, 0.58, 0.95);
  for (const z of [H7.z0 - 0.8, H7.z1 + 0.8]) circle(7, s * (H7.hw - 0.75), z, 0.42);
}
box(7, 0, H7.z1 + 0.85, 1.7, 0.62);
// keep clear of the stands and their signs
for (const n of [1, 2, 3, 4, 5, 6]) {
  SLOTS[n].forEach((sl, i) => {
    if (n === 2 && i === 6) { box(n, sl.x + Math.sin(sl.ry) * 0.3, sl.z + Math.cos(sl.ry) * 0.3, 0.95, 0.35, sl.ry); return; } // block the tool cabinet
    circle(n, sl.x, sl.z, 0.62);
    box(n, sl.sign.x, sl.sign.z, 0.72, 0.12, sl.ry);
  });
}
// turn the puzzle fronts away from the wall
const ESC = { 1: [1.5, 1.1], 2: [1.6, 1.6], 3: [1.9, 1.7] };
for (const n of [1, 2, 3]) { const r = ESCAPES[n].root, [hx, d] = ESC[n]; box(n, r.x, r.z + d / 2, hx, d / 2); }
// avoid the iron columns
for (const z of H1.ribs) for (const s of [-1, 1]) circle(1, s * H1.nave, z, 0.4);
// leave space for the reading desks and chairs
{
  const H = HALL[2], c = H.c;
  circle(2, 0, c, H.deskR[1] + 0.1);
  for (const deg of H.spokes) { const t = (deg * PI) / 180, rm = (H.spokeR[0] + H.spokeR[1]) / 2; box(2, Math.sin(t) * rm, c + Math.cos(t) * rm, 1.12, (H.spokeR[1] - H.spokeR[0]) / 2 + 0.05, t); }
  SLOTS[2].slice(0, 6).forEach((sl) => { const t = Math.atan2(sl.x, sl.z - c); box(2, Math.sin(t) * 8.05, c + Math.cos(t) * 8.05, 1.12, 0.32, t); });
}
// account for curtains and benches too
for (const z of HALL[3].colZ) for (const s of [-1, 1]) box(3, s * (HALL[3].nave + 0.15), z, 0.45, 1.25);
for (const z of [-15, -25]) for (const s of [-1, 1]) box(3, s * (HALL[3].hw - 0.9), z, 0.3, 1.55);
// block the stair posts, cabinets and instruments
for (const s of [-1, 1]) {
  circle(4, s * (H4.stairHW - 0.08), H4.foot + 0.15, 0.22);
  for (const z of [-20.2, -25, -30.4]) if (z !== -25) box(4, s * (H4.lab.hw - 0.45), z, 0.5, 1.65); // leave both side arches clear
  circle(4, s * 6.2, H4.lab.z0 - 1.6, 0.4);
}
// keep the benches and drawing boards solid
for (const s of [-1, 1]) [-2.4, -7.75, -13.25, -18.4].forEach((z, k) => {
  if (k === 0 && s < 0) return;
  const d = k % 2 === 0 ? 0.42 : 0.6;
  box(5, s * (H5.hw - (k % 2 === 0 ? 0.42 : 0.85)), z, d, k % 2 === 0 ? 1.2 : 0.78);
});
box(5, 0, H5.z1 + 1.2, 1.32, 0.56);
// block out the stage and rows of seats
box(4, TH.x1 + THEATRE.stage / 2, TH.z, THEATRE.stage / 2, TH.hw);
for (const x of THEATRE.rows) for (const s of [-1, 1]) box(4, x, TH.z + s * (THEATRE.aisle + THEATRE.seats / 2), 0.4, THEATRE.seats / 2);

/* ask the floor plan about a spot */
function regionAt(x, z) {
  for (const g of REG) {
    toLocal(g.f, x, z);
    if (g.k === 0 ? (L.x >= g.x0 && L.x <= g.x1 && L.z >= g.z0 && L.z <= g.z1) : ((L.x - g.cx) ** 2 + (L.z - g.cz) ** 2 <= g.r2)) return g;
  }
  return null;
}
/** return null where there's no walkable floor */
export function floorAt(x, z) {
  const g = regionAt(x, z);
  if (!g) return null;
  return typeof g.y === 'function' ? g.y(L.x, L.z) : g.y;
}
/** find the floor even under furniture */
export function groundY(x, z) {
  const y = floorAt(x, z);
  if (y != null) return y;
  toLocal(FR[5], x, z);
  if (L.z < 0.1 && L.z > H5.z1 - 0.5 && Math.abs(L.x) < H5.hw + 0.5) return F4;
  toLocal(FR[4], x, z);
  if (L.x < -TH.x0 && L.x > TH.x1 - 0.5 && Math.abs(L.z - TH.z) < TH.hw + 0.5) return F4; // include the theater floor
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
// group obstacles in four meter squares so we only check nearby ones
const BK = 4, BX = -56, BZ = -40, BNX = 28, BNZ = 23;
const BUCKETS = Array.from({ length: BNX * BNZ }, () => []);
for (const o of OBS) {
  const r = o.b + BODY + 0.5;
  for (let j = Math.max(0, Math.floor((o.z - r - BZ) / BK)); j <= Math.min(BNZ - 1, Math.floor((o.z + r - BZ) / BK)); j++) {
    for (let i = Math.max(0, Math.floor((o.x - r - BX) / BK)); i <= Math.min(BNX - 1, Math.floor((o.x + r - BX) / BK)); i++) BUCKETS[j * BNX + i].push(o);
  }
}
const NONE = [];
/** measure the gap from your edge to the nearest object */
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
/** is there room to stand here with a little extra space? */
export function free(x, z, margin = 0) { return floorAt(x, z) != null && clearance(x, z) >= margin; }

/** positive means room to spare and negative means we're overlapping something */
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
/** find which way would get us out of the obstacle */
export function fieldNormal(x, z, out) {
  const h = 0.02;
  const gx = fieldAt(x + h, z) - fieldAt(x - h, z), gz = fieldAt(x, z + h) - fieldAt(x, z - h);
  const len = Math.hypot(gx, gz);
  if (len < 1e-6) return false;
  out.x = gx / len; out.z = gz / len;
  return true;
}

/** look up the lobby or wing for this spot */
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

/** find the closest place to stand within maxR */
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

/** find the first floor or stair the click hits */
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

/* use A* to check eight directions and keep diagonals from cutting corners */
const CELL = 0.25, GX = -54.5, GZ = -38.5, NX = 420, NZ = 344, N = NX * NZ;
const PAD = 0.08;                                  // leave a little extra room around obstacles
const cellState = new Uint8Array(N);               // 0 means unchecked, 1 open and 2 blocked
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
// keep the lowest f score at the front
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
    if (y0 != null && Math.abs(y - y0) > 0.3) return false; // don't shortcut off the stairs
    y0 = y;
  }
  return true;
};
/** return the walking route including both ends or null if we can't get there */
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
  // skip extra turns when we can walk straight across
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

/** map a little more floor whenever the browser is idle */
export function warmGrid() {
  let i = 0;
  const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 6 }), 50));
  const work = (deadline) => {
    while (i < N && deadline.timeRemaining() > 1.5) { const end = Math.min(N, i + 600); for (; i < end; i++) open(i); }
    if (i < N) idle(work);
  };
  idle(work);
}

/** help draw and check the map */
export const WALK_DEBUG = { REG, OBS, regionAt };
