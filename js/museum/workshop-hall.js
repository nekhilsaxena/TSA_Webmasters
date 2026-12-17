// V. The Workshop: a maker's hall upstairs, through a grand arch in the Lab's side wall. Marble and walnut
// workbenches, tool racks hung with gilt tools, drafting boards, and blueprints in gilt frames under a skylight.
// Built in its own wing frame (layout.js WINGS[5]); the arch itself is cut into the Lab wall (workshopDoor).
import * as THREE from 'three';
import { mat, archWall } from './scene.js';
import { HALL, FLOOR } from './layout.js';
import {
  PI, JEWEL, noop, tex, rng, cofferTex, MAT, bx, pl, frame, batch, giltFrame, readingLamp, panel, introTexture, roundelTexture, engraveTexture,
} from './craft.js';
import { pools } from './halls.js';
import { isCalm } from '../shell.js';

const copper = () => mat('copper', { color: '#B0643A', metalness: 0.9, roughness: 0.32 });
const copperDS = () => mat('copperDS', { color: '#B0643A', metalness: 0.9, roughness: 0.32, side: THREE.DoubleSide });
const stone = (B, w, h, d, x, y, z) => B.add(bx(w, h, d, 2), MAT.stone(), x, y, z);

/** One screw in the master plan's gilt frame sits proud and crooked; clicking turns it home (the loose-screw secret). */
function looseScrew(secret) {
  const holder = new THREE.Group(), s = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 16).rotateX(PI / 2), MAT.gold());
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.01, 0.008), MAT.dark()); slot.position.z = 0.013;
  s.add(head, slot); s.position.z = 0.03; s.rotation.set(0.3, -0.25, 0.5); holder.add(s);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); holder.add(hit);
  let tight = false, turn = 0;
  secret(hit, 'loose-screw', () => !tight && (tight = true));
  head.onBeforeRender = () => {
    if (!tight || turn >= 1) return;
    turn = isCalm() ? 1 : Math.min(1, turn + 0.035);
    s.position.z = 0.03 - turn * 0.02;
    s.rotation.set(0.3 * (1 - turn), -0.25 * (1 - turn), 0.5 + turn * 5.6);
  };
  return holder;
}

/* ---------- Blueprints: white line drawings on deep blue paper ---------- */
const prints = {};
function blueprint(kind) {
  return (prints[kind] ??= tex(512, 384, (g, w, h) => {
    g.fillStyle = '#1D3A5F'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220,235,255,0.12)'; g.lineWidth = 1;
    for (let x = 0; x <= w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(236,244,255,0.9)'; g.lineWidth = 3; g.lineCap = 'round';
    const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.stroke(); };
    const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const r = rng(kind * 7 + 3);
    if (kind === 0) { // a gear train
      [[170, 190, 92, 18], [318, 150, 60, 12], [330, 270, 44, 10]].forEach(([x, y, rad, n]) => {
        circle(x, y, rad); circle(x, y, rad * 0.25);
        for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; line(x + Math.cos(a) * rad, y + Math.sin(a) * rad, x + Math.cos(a) * (rad + 12), y + Math.sin(a) * (rad + 12)); }
      });
    } else if (kind === 1) { // an arch, its keystone and a measured span
      g.beginPath(); g.arc(256, 260, 150, PI, 0); g.stroke(); g.beginPath(); g.arc(256, 260, 110, PI, 0); g.stroke();
      line(106, 260, 106, 340); line(406, 260, 406, 340); line(146, 260, 146, 340); line(366, 260, 366, 340);
      line(236, 110, 276, 110); line(240, 150, 236, 110); line(272, 150, 276, 110);
      line(106, 360, 406, 360); line(106, 352, 106, 368); line(406, 352, 406, 368);
    } else if (kind === 2) { // a small neural network
      const cols = [[3, 110], [4, 256], [2, 402]].map(([n, x]) => Array.from({ length: n }, (_, i) => [x, h / 2 + (i - (n - 1) / 2) * 76]));
      for (let c = 0; c < 2; c++) for (const a of cols[c]) for (const b of cols[c + 1]) line(a[0] + 22, a[1], b[0] - 22, b[1]);
      for (const col of cols) for (const [x, y] of col) circle(x, y, 22);
    } else { // an automaton's arm
      g.strokeRect(80, 270, 120, 60); circle(140, 250, 22);
      line(140, 250, 250, 150); line(250, 150, 380, 190); circle(250, 150, 16); circle(380, 190, 12);
      line(380, 190, 420, 170); line(380, 190, 420, 214);
    }
    g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const y = 30 + i * 14; line(w - 170, y, w - 40 - r() * 60, y); } // notes in the corner
    g.strokeRect(w - 180, 18, 160, 66);
  }));
}
const printM = (kind) => mat('blueprint' + kind, { map: blueprint(kind), roughness: 0.7 });

/* ---------- Furniture ---------- */
/** A walnut workbench with a marble top and tools laid on it; P puts it against a wall (front +z). */
function bench(B, P) {
  B.add(bx(2.3, 0.82, 0.66), MAT.walnut(), 0, 0.41, 0, 0, 0, 0, P);
  B.add(bx(2.4, 0.07, 0.78), MAT.marble(), 0, 0.855, 0.02, 0, 0, 0, P);
  B.add(bx(2.42, 0.03, 0.03), MAT.gold(), 0, 0.82, 0.41, 0, 0, 0, P);
  for (const x of [-0.6, 0, 0.6]) B.add(new THREE.SphereGeometry(0.025, 10, 8), MAT.gold(), x, 0.62, 0.34, 0, 0, 0, P); // drawer pulls
  B.add(bx(0.22, 0.12, 0.14), copper(), -0.85, 0.95, 0.05, 0, 0, 0, P);                                                  // vise
  B.add(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8).rotateZ(PI / 2), MAT.gold(), -0.85, 0.95, 0.16, 0, 0, 0, P);
  B.add(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 8).rotateZ(PI / 2), MAT.walnut(), 0.1, 0.91, 0.12, 0, 0.4, 0, P); // mallet
  B.add(bx(0.09, 0.08, 0.14), MAT.bronze(), 0.26, 0.93, 0.05, 0, 0.4, 0, P);
  B.add(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 14).rotateZ(PI / 2), printM(2), 0.7, 0.94, -0.1, 0, 0, 0, P);        // a rolled plan
  for (const [x, hgt] of [[0.45, 0.16], [0.52, 0.11]]) B.add(new THREE.CylinderGeometry(0.04, 0.04, hgt, 14), copper(), x, 0.89 + hgt / 2, 0.2, 0, 0, 0, P);
}
/** A walnut pegboard hung with gilt tools: hammers, a saw, dividers and a set square. */
function rack(B, P) {
  B.add(bx(2.2, 1.2, 0.04), MAT.walnut(), 0, 1.95, 0.02, 0, 0, 0, P);
  giltFrame(B, 2.2, 1.2, 0, 1.95, 0.04, P, 0.05);
  const g = MAT.gold();
  for (const x of [-0.85, -0.6]) { B.add(bx(0.03, 0.42, 0.02), MAT.bronze(), x, 1.92, 0.07, 0, 0, 0, P); B.add(bx(0.16, 0.06, 0.04), g, x, 2.14, 0.07, 0, 0, 0, P); }
  B.add(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.55, 0), new THREE.Vector2(0.55, 0.16)])), g, -0.3, 1.6, 0.06, 0, 0, 0, P); // saw blade
  B.add(bx(0.12, 0.16, 0.03), MAT.walnut(), -0.32, 1.66, 0.07, 0, 0, 0, P);
  for (const a of [-0.18, 0.18]) B.add(bx(0.018, 0.5, 0.018), g, 0.42 + a * 0.4, 1.95, 0.07, 0, 0, a, P);             // dividers
  B.add(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.4, 0), new THREE.Vector2(0, 0.4)])), g, 0.62, 1.55, 0.06, 0, 0, 0, P);
  B.add(bx(0.03, 0.9, 0.02), g, 0.98, 1.95, 0.07, 0, 0, 0, P);                                                        // rule
}
/** A tilted drafting board on a walnut stand, a plan pinned to it and a brass T-square. */
function drafting(B, P, kind) {
  for (const [x, z] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.25], [0.6, 0.25]]) B.add(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 8), MAT.walnut(), x, 0.475, z, 0, 0, 0, P);
  B.add(bx(1.3, 0.04, 0.6), MAT.walnut(), 0, 0.3, 0, 0, 0, 0, P);
  const tilt = -1.0;
  B.add(bx(1.5, 1.0, 0.04), MAT.walnut(), 0, 1.25, 0, tilt, 0, 0, P);
  const n = [Math.sin(-tilt), Math.cos(tilt)], up = [Math.cos(tilt), Math.sin(tilt)]; // the board's normal and its up, as (y, z)
  B.add(pl(1.3, 0.85), printM(kind), 0, 1.25 + n[0] * 0.026, n[1] * 0.026, tilt, 0, 0, P);
  B.add(bx(1.4, 0.02, 0.05), MAT.gold(), 0, 1.25 - up[0] * 0.36 + n[0] * 0.04, -up[1] * 0.36 + n[1] * 0.04, tilt, 0, 0, P);
}

/* ---------- The arch in the Lab wall (Lab frame, called from halls.js lab()) ---------- */
export function workshopDoor(hall, B, museum) {
  const L = HALL[4].lab, D = L.door, A = HALL[5].arch, F = FLOOR[4];
  const wall = archWall(D.hw, L.wallH, 0.24, A.w, A.spring);
  wall.rotation.y = PI / 2; wall.position.set(L.hw, F, D.z); wall.raycast = noop; hall.add(wall);
  const P = frame(L.hw, D.z, -PI / 2);   // facing into the Lab
  B.add(new THREE.TorusGeometry(A.w + 0.14, 0.14, 8, 40, PI), MAT.plaster(), 0, F + A.spring, 0.03, 0, 0, 0, P);
  B.add(new THREE.TorusGeometry(A.w + 0.02, 0.03, 6, 40, PI), MAT.gold(), 0, F + A.spring, 0.12, 0, 0, 0, P);
  for (const s of [-1, 1]) B.add(bx(0.3, A.spring, 0.12), MAT.plaster(), s * (A.w + 0.15), F + A.spring / 2, 0.06, 0, 0, 0, P);
  B.add(bx(0.4, 0.55, 0.3), MAT.marble(), 0, F + A.spring + A.w + 0.1, 0.12, 0, 0, 0, P);
  B.add(pl(A.w * 2, 0.5).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(5)), L.hw + 0.12, F + 0.006, D.z, 0, PI / 2, 0);
  const t = panel(4.6, 0.43, engraveTexture(museum?.workshop?.name || 'The Workshop', 64), 'workshopTitle', { transparent: true, metal: 0.4 });
  t.applyMatrix4(new THREE.Matrix4().makeTranslation(0, F + A.spring + A.w + 0.78, 0.04).premultiply(P)); hall.add(t);
}

/* ---------- The Workshop (its own frame) ---------- */
export function workshop(hall, secret, museum) {
  const H = HALL[5], F = FLOOR[5], W = H.wallH, B = batch();
  const len = -H.z1, zc = H.z1 / 2;
  for (const s of [-1, 1]) {
    stone(B, 0.24, W, len, s * (H.hw + 0.12), F + W / 2, zc);
    B.add(bx(0.05, 1.1, len - 0.5), MAT.walnut(), s * (H.hw - 0.03), F + 0.55, zc);               // wainscot
    B.add(bx(0.07, 0.05, len - 0.5), MAT.gold(), s * (H.hw - 0.04), F + 1.12, zc);
    B.add(bx(0.3, 0.24, len), MAT.plaster(), s * (H.hw - 0.15), F + W - 0.12, zc);                  // cornice
    B.add(bx(0.06, 0.05, len), MAT.gold(), s * (H.hw - 0.3), F + W - 0.26, zc);
    // Wall units between the stations: workbenches under tool racks, drafting boards, blueprints above
    [-2.4, -7.75, -13.25, -18.4].forEach((z, k) => {
      const P = frame(s * H.hw, z, -s * PI / 2, F);
      if (k === 0 && s < 0) {
        const it = panel(2.6, 2.08, introTexture({ ...(museum?.workshop || {}), n: 5, name: museum?.workshop?.name || 'The Workshop', intro: museum?.workshop?.intro || '', rooms: museum?.workshop?.rooms || [] }, 'upstairs', `${museum?.workshop?.rooms?.length || 6} rooms to build with`), 'intro5');
        it.position.set(-H.hw + 0.04, F + 2.5, z); it.rotation.y = PI / 2; hall.add(it);
        giltFrame(B, 2.6, 2.08, 0, 2.5, 0.02, P, 0.07);
      } else if (k % 2 === 0) { bench(B, new THREE.Matrix4().makeTranslation(0, 0, 0.4).premultiply(P)); rack(B, P); }
      else drafting(B, new THREE.Matrix4().makeTranslation(0, 0, 0.85).premultiply(P), (k + (s > 0 ? 1 : 0)) % 4);
      B.add(pl(2.0, 1.5), printM((k * 2 + (s > 0 ? 1 : 0)) % 4), 0, 4.45, 0.02, 0, 0, 0, P);
      giltFrame(B, 2.0, 1.5, 0, 4.45, 0.04, P, 0.08);
    });
  }
  // The end wall: the master plan in a gilt frame, a plan table before it
  stone(B, H.hw * 2 + 0.48, W, 0.24, 0, F + W / 2, H.z1 - 0.12);
  const end = frame(0, H.z1, 0, F);
  B.add(pl(4.8, 2.4), printM(3), 0, 3.7, 0.02, 0, 0, 0, end);
  giltFrame(B, 4.8, 2.4, 0, 3.7, 0.05, end, 0.12);
  const screw = looseScrew(secret); screw.applyMatrix4(new THREE.Matrix4().makeTranslation(2.46, 2.44, 0.075).premultiply(end)); hall.add(screw);
  const tz = H.z1 + 1.2;
  B.add(bx(2.6, 0.06, 1.1), MAT.marble(), 0, F + 0.88, tz);
  B.add(bx(2.4, 0.7, 0.9), MAT.walnut(), 0, F + 0.5, tz);
  B.add(bx(2.62, 0.03, 0.03), MAT.gold(), 0, F + 0.85, tz + 0.55);
  B.add(pl(1.6, 0.9).rotateX(-PI / 2), printM(1), -0.2, F + 0.915, tz, 0, 0.06, 0);
  readingLamp(B, 1.0, F + 0.91, tz - 0.25, 0);
  // The front wall from inside: the way back to the Lab, the wing's roundel above the arch
  const A = H.arch;
  B.add(new THREE.TorusGeometry(A.w + 0.14, 0.14, 8, 40, PI), MAT.plaster(), 0, F + A.spring, -0.27, 0, PI, 0);
  const rd = panel(0.9, 0.9, roundelTexture(5), 'roundel5', { transparent: true, metal: 0.3 });
  rd.position.set(0, F + A.spring + A.w + 0.95, -0.27); rd.rotation.y = PI; hall.add(rd);
  // Ceiling: copper coffers in walnut frames around a long skylight
  const ct = cofferTex(3, 3, 512, 512, { inner: JEWEL[5], frame: '#8A6A44' }); ct.repeat.set(4, 6);
  const ceil = new THREE.Mesh(pl(H.hw * 2, len).rotateX(PI / 2), mat('workshopCeil', { map: ct, roughness: 0.75 }));
  ceil.position.set(0, F + W, zc); ceil.raycast = noop; hall.add(ceil);
  const skyT = tex(256, 256, (g, w) => { g.fillStyle = '#FBF8F0'; g.fillRect(0, 0, w, w); g.fillStyle = '#4A2A14'; for (let i = 0; i <= 4; i++) { g.fillRect(i * (w / 4) - 3, 0, 6, w); g.fillRect(0, i * (w / 4) - 3, w, 6); } }, { repeat: true });
  skyT.repeat.set(2, 8);
  const sky = new THREE.Mesh(pl(3, len - 4).rotateX(PI / 2), new THREE.MeshBasicMaterial({ map: skyT, color: new THREE.Color(1.3, 1.27, 1.2), fog: false }));
  sky.position.set(0, F + W - 0.02, zc); sky.raycast = noop; hall.add(sky);
  for (const s of [-1, 1]) B.add(bx(0.18, 0.22, len - 3.8), MAT.gold(), s * 1.6, F + W - 0.11, zc);
  // Copper pendant lamps over the aisle
  for (const z of H.zs) {
    B.add(new THREE.CylinderGeometry(0.012, 0.012, 2.2, 6), MAT.bronze(), 0, F + W - 1.1, z);
    B.add(new THREE.ConeGeometry(0.34, 0.3, 20, 1, true), copperDS(), 0, F + W - 2.3, z);
    B.add(new THREE.SphereGeometry(0.09, 12, 8), MAT.bulb(), 0, F + W - 2.42, z);
  }
  // Floor: a copper runner with gilt borders
  B.add(pl(1.8, len - 1).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(5)), 0, F + 0.004, zc);
  for (const s of [-1, 1]) B.add(pl(0.08, len - 1).rotateX(-PI / 2), MAT.inlay(MAT.gold()), s * 0.98, F + 0.005, zc);
  pools(hall, 5);
  B.flush(hall, { pick: [MAT.stone()] });
}
