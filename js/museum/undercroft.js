// V The Undercroft: a door in the rotunda drum, twenty worn steps down a passage cut through rock, then a dig
// 5 m below ground. Strata walls, timber shoring, iron lanterns, a marble walk between excavated earth, and four
// stations on iron-and-turquoise pedestals (exhibits.js places them at SLOTS[6]). Built in wing 6's frame (layout.js).
import * as THREE from 'three';
import { FONT, mat } from './scene.js';
import { HALL, FLOOR } from './layout.js';
import { pools } from './halls.js';
import { PI, noop, tex, rng, once, goldFill, MAT, bx, pl, batch, panel, giltFrame } from './craft.js';

const U = HALL[6], S = U.stair, F = FLOOR[6];
const RUN = (S.z0 - S.z1) / S.steps, RISE = U.rise / S.steps;
const CEIL = { z: 0.4, y: 3.75, z1: S.z1, y1: F + 3.0 };               // the passage roof slopes with the stair
const roofY = (z) => CEIL.y + ((z - CEIL.z) / (CEIL.z1 - CEIL.z)) * (CEIL.y1 - CEIL.y);
const stairFloor = (z) => -Math.min(1, Math.max(0, (S.z0 - z) / (S.z0 - S.z1))) * U.rise;

/* ---------- Materials: rock strata, packed earth, timber ---------- */
const BANDS = ['#6E5238', '#7D6044', '#8E7050', '#665444', '#76593E', '#957857', '#5F4A36', '#86694A']; // close tones: rock, not stripes
const strataTex = once(() => tex(512, 512, (g, w, h) => {
  const r = rng(51);
  let y = 0, k = 0;
  while (y < h) {
    // Wavy band edges with whole cycles across the width, so the texture tiles sideways
    const bh = 18 + r() * 46, amp = 2 + r() * 5, cyc = 1 + Math.floor(r() * 3), ph = r() * PI * 2;
    g.fillStyle = BANDS[k++ % BANDS.length];
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin((x / w) * cyc * PI * 2 + ph) * amp);
    g.lineTo(w, h); g.closePath(); g.fill();
    y += bh;
  }
  for (let i = 0; i < 260; i++) { // pebbles and grit
    const x = r() * w, py = r() * h, s = 1 + r() * (r() < 0.1 ? 7 : 2.5);
    g.fillStyle = r() < 0.5 ? 'rgba(30,22,14,0.45)' : 'rgba(235,215,180,0.35)';
    g.beginPath(); g.ellipse(x, py, s * 1.4, s, r() * PI, 0, PI * 2); g.fill();
  }
}, { repeat: true }));
const earthTex = once(() => tex(256, 256, (g, w, h) => {
  const r = rng(9);
  g.fillStyle = '#6A4E34'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,28,18' : '170,140,100'},${0.15 + r() * 0.25})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
}, { repeat: true }));
const strataM = () => mat('strata', { map: strataTex(), roughness: 0.95, envMapIntensity: 0.4 });
const roofM = () => mat('digRoof', { color: '#3E3126', roughness: 0.95 });
const timberM = () => mat('timber', { color: '#5A3D22', roughness: 0.78 });
const earthM = () => mat('earth', { map: earthTex(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
const stepM = () => mat('stepStone', { color: '#B9A585', roughness: 0.7 });

/** A carved line of gold on walnut: the room's title and the stair's warning. */
function carved(lines, w, h) {
  return tex(w, h, (g, cw, ch) => {
    g.fillStyle = '#2A1B12'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = 'rgba(201,162,58,0.7)'; g.lineWidth = 4; g.strokeRect(14, 14, cw - 28, ch - 28);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([text, size, y]) => { g.font = `700 ${size}px ${FONT}`; g.fillStyle = goldFill(g, y - size / 2, y + size / 2); g.fillText(text, cw / 2, y); });
  }, { text: true });
}

/** An iron miner's lantern hung on a wall bracket; x is the wall face, s the side it hangs from. */
function lantern(B, x, y, z, s) {
  B.add(bx(0.32, 0.04, 0.04), MAT.iron(), x - s * 0.16, y + 0.3, z);
  B.add(new THREE.CylinderGeometry(0.075, 0.09, 0.26, 8), MAT.iron(), x - s * 0.3, y, z);
  B.add(new THREE.SphereGeometry(0.06, 12, 8), MAT.bulb(), x - s * 0.3, y, z);
  B.add(new THREE.ConeGeometry(0.1, 0.1, 8), MAT.iron(), x - s * 0.3, y + 0.18, z);
}

/** An ammonite in the strata of the passage's right wall; clicking it shows it gold (the fossil secret). */
function fossil(hall, secret, x, y, z) {
  const g = new THREE.Group(), bone = mat('fossil', { color: '#BFA982', roughness: 0.85 });
  const pts = [];
  for (let a = 0; a <= PI * 5; a += 0.2) { const r = 0.012 + a * 0.0085; pts.push(new THREE.Vector3(0, Math.sin(a) * r, Math.cos(a) * r)); }
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.009, 6), bone);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.012, 24).rotateZ(PI / 2), bone);
  coil.position.x = -0.012; g.add(disc, coil); g.position.set(x, y, z);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); g.add(hit);
  let found = false;
  secret(hit, 'fossil', () => { if (found) return false; found = true; coil.material = disc.material = MAT.gold(); return true; });
  hall.add(g);
}

export function undercroft(hall, secret, museum) {
  const B = batch();
  const hw = S.hw;

  /* ----- The passage: strata walls, a sloping rock roof, timber shoring, handrails, lanterns ----- */
  const pz0 = 0.3, pz1 = U.z0, plen = pz0 - pz1, pzc = (pz0 + pz1) / 2;
  for (const s of [-1, 1]) B.add(bx(0.3, CEIL.y - F + 0.4, plen, 1.8), strataM(), s * (hw + 0.15), (CEIL.y + F) / 2, pzc);
  const roofLen = Math.hypot(CEIL.z - CEIL.z1, CEIL.y - CEIL.y1), tilt = Math.atan2(CEIL.y - CEIL.y1, CEIL.z - CEIL.z1);
  B.add(bx(hw * 2 + 0.6, 0.25, roofLen, 3), roofM(), 0, (CEIL.y + CEIL.y1) / 2 + 0.12, (CEIL.z + CEIL.z1) / 2, -tilt, 0, 0);
  for (let z = -1.6; z > S.z1 + 0.5; z -= 2.4) {
    const y0 = stairFloor(z), y1 = roofY(z);
    for (const s of [-1, 1]) B.add(bx(0.16, y1 - y0, 0.16), timberM(), s * (hw - 0.02), (y0 + y1) / 2, z);
    B.add(bx(hw * 2 + 0.1, 0.2, 0.2), timberM(), 0, y1 - 0.1, z);
  }
  for (const s of [-1, 1]) {
    const x = s * (hw - 0.12);
    B.add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x, 0.95, S.z0 + 0.4), new THREE.Vector3(x, F + 0.95, S.z1 - 0.2)), 4, 0.03, 8), MAT.bronze());
  }
  for (const [z, s] of [[-2.8, -1], [-5.2, 1], [-7.6, -1]]) lantern(B, s * hw, stairFloor(z) + 2.1, z, s);
  fossil(hall, secret, hw - 0.005, stairFloor(-3.2) + 1.25, -3.2);

  // Twenty worn steps, each a block down to the dig's floor, with a brass nosing (clicking them walks)
  const steps = batch();
  for (let i = 0; i < S.steps - 1; i++) {
    const top = -RISE * (i + 1), z = S.z0 - RUN * (i + 0.5);
    steps.add(bx(hw * 2, top - F + 0.02, RUN, 1.2), stepM(), 0, (top + F - 0.02) / 2, z);
    steps.add(bx(hw * 2, 0.025, 0.04), MAT.gold(), 0, top + 0.012, z + RUN / 2 - 0.02);
  }
  const stepGroup = new THREE.Group(); hall.add(stepGroup);
  steps.flush(stepGroup, { pick: true });
  stepGroup.traverse((o) => { if (o.isMesh) o.userData.action = { type: 'floor' }; });

  // At the head of the stair: what is down there
  const warn = panel(1.6, 0.62, carved([['For experts', 54, 60], ['Code and math ahead', 38, 120]], 512, 192), 'uWarn');
  warn.position.set(-hw + 0.01, 2.0, -0.95); warn.rotation.y = PI / 2; hall.add(warn);
  giltFrame(B, 1.6, 0.62, 0, 2.0, 0, new THREE.Matrix4().makeRotationY(PI / 2).setPosition(-hw + 0.005, 0, -0.95), 0.05);
  B.flush(hall, { pick: [strataM(), roofM()] });

  /* ----- The dig: its own group, so it hides where it can't be seen (decor.js) ----- */
  const dig = new THREE.Group(); dig.userData.deepHall = 6; hall.add(dig);
  const top = F + U.wallH, zc = (U.z0 + U.z1) / 2, len = U.z0 - U.z1;
  for (const s of [-1, 1]) {
    B.add(bx(0.3, U.wallH + 0.2, len, 1.8), strataM(), s * (U.hw + 0.15), F + U.wallH / 2, zc);
    // The front wall either side of the passage, and its lintel down to the passage roof
    B.add(bx(U.hw - hw, U.wallH + 0.2, 0.3, 1.8), strataM(), s * (hw + (U.hw - hw) / 2), F + U.wallH / 2, U.z0 + 0.15);
  }
  const ly = roofY(U.z0 + 0.3);                                         // the lintel meets the roof's last foot
  B.add(bx(hw * 2, top - ly + 0.1, 0.3, 1.8), strataM(), 0, (top + ly) / 2 + 0.05, U.z0 + 0.15);
  B.add(bx(U.hw * 2 + 0.6, U.wallH + 0.2, 0.3, 1.8), strataM(), 0, F + U.wallH / 2, U.z1 - 0.15);
  B.add(pl(U.hw * 2, len).rotateX(PI / 2), roofM(), 0, top, zc);
  for (let z = U.z0 - 2; z > U.z1 + 1; z -= 3) {                         // shoring: beams across, posts at the walls
    B.add(bx(U.hw * 2, 0.26, 0.26), timberM(), 0, top - 0.13, z);
    for (const s of [-1, 1]) B.add(bx(0.16, U.wallH, 0.22), timberM(), s * (U.hw - 0.08), F + U.wallH / 2, z);
  }
  // Excavated earth either side of a marble walk, strung into a survey grid
  for (const s of [-1, 1]) {
    const w = U.hw - 1.3;
    B.add(pl(w, len - 0.4, 2).rotateX(-PI / 2), earthM(), s * (1.3 + w / 2), F + 0.003, zc);
    B.add(bx(0.06, 0.06, len - 0.4), MAT.bronze(), s * 1.27, F + 0.03, zc);
    for (let z = U.z0 - 1.5; z > U.z1 + 0.5; z -= 1.5) B.add(bx(w, 0.008, 0.008), MAT.plaster(), s * (1.3 + w / 2), F + 0.07, z);
  }
  for (const s of [-1, 1]) B.add(pl(0.07, len - 0.6).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(6)), s * 0.5, F + 0.004, zc); // two turquoise lines down the marble walk
  for (const s of [-1, 1]) for (const z of [-14.2, -19.8, -25.4]) lantern(B, s * U.hw, F + 2.6, z, s);

  // The title on the far wall
  const title = museum?.undercroft?.name || 'The Undercroft';
  const sign = panel(4.2, 1.15, carved([[title, 92, 110], ['For expert geologists', 44, 196]], 1024, 280), 'uTitle');
  sign.position.set(0, F + 2.9, U.z1 + 0.01); dig.add(sign);
  giltFrame(B, 4.2, 1.15, 0, F + 2.9, U.z1 + 0.005, null, 0.08);
  pools(dig, 6);
  B.flush(dig, { pick: [strataM()] });
  sign.raycast = noop;
  return hall;
}
