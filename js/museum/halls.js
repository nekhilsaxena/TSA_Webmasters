// The four themed rooms, each built in its own wing frame from layout.js:
//   I   Hall of Machines: an iron-and-glass nave, a stair down to the server vault
//   II  Grand Reading Room: a domed rotunda of books, galleries, green reading lamps
//   III Hall of Justice: a basilica with a colonnade, coffers, garnet drapery and an apse
//   IV  The Lab: a grand stair hall climbing to a Victorian laboratory under a skylight
//   V   The Workshop, through an arch in the Lab's side wall (workshop-hall.js)
//   VI  The Undercroft: a cut stair down to a dig through rock strata (undercroft.js)
//   VII The Menagerie: a passage off the rotunda to a gallery of glass terrarium cases (menagerie-hall.js)
// Static parts are merged per material; there are no new lights.
import * as THREE from 'three';
import { FONT, mat, archWall } from './scene.js';
import { HALL, DOOR, SLOTS, FLOOR, LAB_WINDOW } from './layout.js';
import { failuresBoard } from './failures-case.js';
import { workshop, workshopDoor } from './workshop-hall.js';
import { theatreHall } from './theatre-hall.js';
import { undercroft } from './undercroft.js';
import { menagerieHall } from './menagerie-hall.js';
import {
  PI, JEWEL, JEWEL_HI, GOLD, noop, tex, rng, goldFill, cofferTex, booksTex, MAT, bx, pl, uvScale, frame, batch, giltFrame, column,
  ringRect, rope, stanchion, readingLamp, urn, signStand, lightMats, panel, insideOf, polar, gearGeo, damask,
} from './craft.js';

const calm = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const stone = (B, w, h, d, x, y, z) => B.add(bx(w, h, d, 2), MAT.stone(), x, y, z);
/** A glowing arched window, used for clerestories, side lights and doors full of daylight. */
const windowTex = (() => { let t; return () => (t ??= tex(256, 512, (g, w, h) => {
  g.fillStyle = '#FFF6E0';
  g.beginPath(); g.moveTo(0, h); g.lineTo(0, w / 2); g.arc(w / 2, w / 2, w / 2, PI, 0); g.lineTo(w, h); g.closePath(); g.fill();
  g.strokeStyle = '#4A3A28'; g.lineWidth = 8;
  for (const x of [w / 3, (2 * w) / 3]) { g.beginPath(); g.moveTo(x, h); g.lineTo(x, w / 2 - Math.sqrt(Math.max(0, (w / 2) ** 2 - (x - w / 2) ** 2))); g.stroke(); }
  for (let y = w / 2 + 40; y < h; y += 70) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.lineWidth = 12; g.beginPath(); g.moveTo(4, h); g.lineTo(4, w / 2); g.arc(w / 2, w / 2, w / 2 - 4, PI, 0); g.lineTo(w - 4, h); g.stroke();
})); })();
const windowM = () => mat('archWindow', { map: windowTex(), transparent: true, emissive: '#FFEBC8', emissiveMap: windowTex(), emissiveIntensity: 1.7, roughness: 0.6 });
function chandelier(B, x, top, y, z) {
  B.add(new THREE.CylinderGeometry(0.014, 0.014, top - y - 0.4, 6), MAT.bronze(), x, (top + y + 0.4) / 2, z);
  B.add(new THREE.CylinderGeometry(0.05, 0.11, 0.5, 12), MAT.bronze(), x, y + 0.18, z);
  B.add(new THREE.SphereGeometry(0.09, 12, 8), MAT.gold(), x, y - 0.1, z);
  B.add(new THREE.TorusGeometry(0.6, 0.022, 6, 40).rotateX(PI / 2), MAT.bronze(), x, y, z);
  B.add(new THREE.TorusGeometry(0.32, 0.018, 6, 28).rotateX(PI / 2), MAT.gold(), x, y + 0.3, z);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2, px = x + Math.cos(a) * 0.6, pz = z + Math.sin(a) * 0.6;
    B.add(new THREE.CylinderGeometry(0.035, 0.025, 0.08, 8), MAT.gold(), px, y + 0.05, pz);
    B.add(new THREE.SphereGeometry(0.045, 10, 8), MAT.bulb(), px, y + 0.13, pz);
  }
}
/** Light pools under each station, and stands for their signs where no wall is behind them. */
export function pools(hall, n, { stands = true, skip = [] } = {}) {
  const LM = lightMats(), L = batch(), B = batch();
  SLOTS[n].forEach((s, i) => {
    if (skip.includes(i)) return;
    L.add(pl(2.8, 2.8).rotateX(-PI / 2), LM.pool, s.x, s.y + 0.008, s.z);
    if (stands) signStand(B, s.sign.x, s.sign.z, s.sign.ry, new THREE.Matrix4().makeTranslation(0, s.y, 0));
  });
  L.flush(hall, { renderOrder: 2 });
  B.flush(hall, { pick: [MAT.stone()] });
}

/* ---------- I. Hall of Machines ---------- */
function machines(hall, secret) {
  const H = HALL[1], B = batch();
  const zA = H.z0 - 0.3, zB = H.z1, len = zA - zB, zc = (zA + zB) / 2, W = H.wallH, R = H.nave;
  for (const s of [-1, 1]) {
    stone(B, 0.24, W, len, s * (H.hw + 0.12), W / 2, zc);
    B.add(bx(H.hw - R + 0.3, 0.22, len), MAT.plaster(), s * (R + (H.hw - R) / 2), W + 0.1, zc);      // aisle ceiling
    B.add(bx(H.hw - R, 0.2, len), MAT.iron(), s * (R + (H.hw - R) / 2), H.gallery - 0.1, zc);         // gallery floor
    B.add(bx(0.05, 0.06, len), MAT.gold(), s * (R + 0.02), H.gallery - 0.2, zc);
    for (const y of [H.gallery + 0.15, H.gallery + 1.0]) B.add(bx(0.06, 0.06, len), MAT.iron(), s * (R + 0.05), y, zc);
    for (let z = zA - 0.25; z > zB; z -= 0.5) B.add(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6), MAT.iron(), s * (R + 0.05), H.gallery + 0.575, z);
    // brass pipes along the aisle wall, with flanges and valve wheels
    for (const [y, r] of [[3.2, 0.07], [3.45, 0.05]]) B.add(new THREE.CylinderGeometry(r, r, len, 12).rotateX(PI / 2), MAT.gold(), s * (H.hw - 0.12), y, zc);
    H.ribs.forEach((z, k) => {
      B.add(new THREE.TorusGeometry(0.09, 0.025, 6, 12).rotateY(PI / 2), MAT.gold(), s * (H.hw - 0.12), 3.2, z);
      if (k % 2 === 0) {
        B.add(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 10), MAT.gold(), s * (H.hw - 0.2), 1.6, z - 2);
        B.add(new THREE.TorusGeometry(0.2, 0.025, 6, 20).rotateY(PI / 2), MAT.bronze(), s * (H.hw - 0.28), 1.5, z - 2);
      }
    });
    // windows above the gallery and gears below it
    for (let k = 0; k < H.ribs.length - 1; k++) {
      const z = (H.ribs[k] + H.ribs[k + 1]) / 2;
      B.add(pl(1.7, 2.9), windowM(), s * (H.hw - 0.01), 5.95, z, 0, -s * PI / 2, 0);
      if (k % 2 === 1) {
        B.add(gearGeo(0.85, 18, 0.08), MAT.gold(), s * (H.hw - 0.08), 1.6, z + 0.5, 0, -s * PI / 2, 0);
        B.add(gearGeo(0.5, 11, 0.08), MAT.bronze(), s * (H.hw - 0.09), 2.35, z - 0.86, 0, -s * PI / 2, 0.15);
      }
    }
    // cast-iron columns under each rib
    for (const z of H.ribs) {
      B.add(bx(0.56, 0.3, 0.56), MAT.iron(), s * R, 0.15, z);
      B.add(new THREE.CylinderGeometry(0.13, 0.15, W - 0.6, 16), MAT.iron(), s * R, 0.3 + (W - 0.6) / 2, z);
      B.add(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 16), MAT.jewelStone(1), s * R, 2.0, z);
      for (const y of [0.4, 1.86, 2.14, H.gallery - 0.25]) B.add(new THREE.TorusGeometry(0.155, 0.025, 6, 16).rotateX(PI / 2), MAT.gold(), s * R, y, z);
      B.add(new THREE.CylinderGeometry(0.34, 0.15, 0.36, 16), MAT.iron(), s * R, W - 0.18, z);
    }
  }
  // Glass barrel roof on iron ribs
  const glassT = tex(256, 256, (g, w) => {
    const gr = g.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, '#F4F7F4'); gr.addColorStop(1, '#E4ECEA');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.fillStyle = '#2C3431';
    for (let i = 0; i <= 4; i++) { g.fillRect(i * (w / 4) - 3, 0, 6, w); g.fillRect(0, i * (w / 4) - 3, w, 6); }
  }, { repeat: true });
  glassT.repeat.set(10, len / 2);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(R, R, len, 48, 1, true, PI / 2, PI).rotateX(PI / 2), new THREE.MeshBasicMaterial({ map: glassT, color: new THREE.Color(1.9, 1.85, 1.7), side: THREE.BackSide, fog: false }));   // daylight: bright enough to bloom
  roof.position.set(0, W, zc); roof.raycast = noop; hall.add(roof);
  for (const z of H.ribs) {
    B.add(new THREE.TorusGeometry(R - 0.05, 0.09, 4, 48, PI), MAT.iron(), 0, W, z);
    B.add(new THREE.TorusGeometry(R - 0.42, 0.045, 4, 48, PI), MAT.iron(), 0, W, z);
    for (let a = 0; a <= 12; a++) { const t = (a / 12) * PI; B.add(bx(0.04, 0.4, 0.04), MAT.iron(), Math.cos(t) * (R - 0.24), W + Math.sin(t) * (R - 0.24), z, 0, 0, t - PI / 2); }
  }
  for (const deg of [12, 35, 58, 82, 98, 122, 145, 168]) { const t = (deg * PI) / 180; B.add(bx(0.06, 0.06, len), MAT.iron(), Math.cos(t) * (R - 0.06), W + Math.sin(t) * (R - 0.06), zc); }
  // Lunettes: plaster over the entrance, a fan window over the far end
  B.add(new THREE.CircleGeometry(R, 40, 0, PI), MAT.plaster(), 0, W, zA - 0.02, 0, PI, 0);
  const fanT = tex(512, 512, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#E6D9BF'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#FFF4DA'; g.beginPath(); g.arc(c, c, c * 0.8, PI, 0); g.closePath(); g.fill();
    g.strokeStyle = '#2C3431'; g.lineWidth = 7;
    for (let i = 0; i <= 10; i++) { const a = PI + (i / 10) * PI; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.22, c + Math.sin(a) * c * 0.22); g.lineTo(c + Math.cos(a) * c * 0.8, c + Math.sin(a) * c * 0.8); g.stroke(); }
    for (const r of [0.22, 0.5, 0.8]) { g.beginPath(); g.arc(c, c, c * r, PI, 0); g.stroke(); }
  });
  const fan = new THREE.Mesh(new THREE.CircleGeometry(R, 40, 0, PI), new THREE.MeshBasicMaterial({ map: fanT, color: new THREE.Color(1.3, 1.25, 1.15) }));
  fan.position.set(0, W, zB + 0.01); fan.raycast = noop; hall.add(fan);
  // End wall with the great arch down to the server vault
  const end = archWall(H.hw + 0.24, W, 0.24, H.stair.hw, DOOR.h); end.position.z = zB - 0.24; end.raycast = noop; hall.add(end);
  B.add(new THREE.TorusGeometry(H.stair.hw + 0.12, 0.12, 8, 40, PI), MAT.iron(), 0, DOOR.h, zB + 0.06);
  B.add(new THREE.TorusGeometry(H.stair.hw + 0.02, 0.03, 6, 40, PI), MAT.gold(), 0, DOOR.h, zB + 0.16);
  for (const s of [-1, 1]) B.add(bx(0.26, DOOR.h, 0.14), MAT.iron(), s * (H.stair.hw + 0.13), DOOR.h / 2, zB + 0.07);
  B.add(gearGeo(0.9, 16, 0.1), MAT.bronze(), 5.0, 1.7, zB + 0.02, 0, 0, 0.1);
  // The big gear: click it three times (it turns a little each time)
  const big = new THREE.Mesh(gearGeo(1.45, 26, 0.12), mat('bigGear', { color: GOLD, metalness: 1, roughness: 0.3 }));
  big.position.set(-4.75, 4.1, zB + 0.03);
  let clicks = 0, turning = null;
  secret(big, 'big-gear', () => {
    clicks++;
    const from = big.rotation.z, to = from - PI / 13;
    if (calm()) big.rotation.z = to;
    else { const t0 = performance.now(); cancelAnimationFrame(turning); const step = (now) => { const k = Math.min(1, (now - t0) / 450); big.rotation.z = from + (to - from) * (1 - (1 - k) ** 3); if (k < 1) turning = requestAnimationFrame(step); }; turning = requestAnimationFrame(step); }
    return clicks === 3;
  });
  hall.add(big);
  B.add(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 16).rotateX(PI / 2), MAT.iron(), -4.75, 4.1, zB + 0.1);
  // The stair down
  const S = H.stair, D = S.depth, z0 = zB - 0.24, run = 0.4, n = Math.round(D / 0.25) - 1;
  for (let i = 0; i < n; i++) {
    const top = -(i + 1) * 0.25, h = D + top;
    B.add(bx(S.hw * 2, h, run), MAT.marble(), 0, -D + h / 2, z0 - run * (i + 0.5));
  }
  const zl = z0 - run * n;
  B.add(pl(S.hw * 2, zl - S.z1).rotateX(-PI / 2), MAT.marble(), 0, -D + 0.002, (zl + S.z1) / 2);
  const sl = z0 - S.z1, sc = (z0 + S.z1) / 2, sh = D + DOOR.h + S.hw;
  for (const s of [-1, 1]) {
    stone(B, 0.24, sh, sl, s * (S.hw + 0.12), -D + sh / 2, sc);
    B.add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(s * (S.hw - 0.12), 0.95, z0), new THREE.Vector3(s * (S.hw - 0.12), -D + 0.95, zl)), 4, 0.03, 8), MAT.gold());
  }
  stone(B, S.hw * 2 + 0.48, sh, 0.24, 0, -D + sh / 2, S.z1 - 0.12);
  const sv = new THREE.Mesh(new THREE.CylinderGeometry(S.hw, S.hw, sl, 24, 1, true, PI / 2, PI).rotateX(PI / 2), insideOf(MAT.plaster()));
  sv.position.set(0, DOOR.h, sc); sv.raycast = noop; hall.add(sv);
  const glowT = tex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(120,255,190,0.9)'); r.addColorStop(0.5, 'rgba(60,200,140,0.35)'); r.addColorStop(1, 'rgba(40,160,110,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  const glow = new THREE.Mesh(pl(5.2, 5.2), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.position.set(0, -D + 1.75, S.z1 + 0.02); glow.raycast = noop; hall.add(glow);
  // Floor: emerald inlay lines along the nave and dark borders under the columns
  for (const s of [-1, 1]) {
    B.add(pl(0.06, len - 1).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(1)), s * 1.45, 0.004, zc);
    B.add(pl(0.2, len - 1).rotateX(-PI / 2), MAT.inlay(MAT.dark()), s * 3.6, 0.004, zc);
  }
  pools(hall, 1);
  B.flush(hall, { pick: [MAT.stone()] });
}

/* ---------- II. Grand Reading Room ---------- */
function reading(hall, secret) {
  const H = HALL[2], B = batch(), c = H.c, R = H.R;
  const gap = Math.asin((DOOR.w + 0.2) / R);
  const books = mat('books', { map: booksTex(), roughness: 0.82, side: THREE.BackSide });
  const lower = new THREE.Mesh(uvScale(new THREE.CylinderGeometry(R, R, 6.3, 96, 1, true, gap, PI * 2 - gap * 2), (R * (PI * 2 - gap * 2)) / 2, 6.3 / 1.5), books);
  lower.position.set(0, 3.15, c); hall.add(lower);
  const upper = new THREE.Mesh(uvScale(new THREE.CylinderGeometry(R, R, H.wallH - 6.3, 96, 1, true), (R * PI * 2) / 2, (H.wallH - 6.3) / 1.5), books);
  upper.position.set(0, (H.wallH + 6.3) / 2, c); hall.add(upper);
  // Two galleries with brass railings, open over the door
  for (const y of H.galleries) {
    const g2 = Math.asin((DOOR.w + 0.25) / (R - 0.85));
    B.add(new THREE.LatheGeometry([new THREE.Vector2(R - 0.85, y - 0.15), new THREE.Vector2(R + 0.02, y - 0.15), new THREE.Vector2(R + 0.02, y), new THREE.Vector2(R - 0.85, y), new THREE.Vector2(R - 0.85, y - 0.15)], 96, g2, PI * 2 - g2 * 2), MAT.walnutDS(), 0, 0, c);
    for (const ry of [y + 0.95, y + 0.08]) B.add(new THREE.LatheGeometry([new THREE.Vector2(R - 0.9, ry), new THREE.Vector2(R - 0.84, ry), new THREE.Vector2(R - 0.84, ry + 0.05), new THREE.Vector2(R - 0.9, ry + 0.05), new THREE.Vector2(R - 0.9, ry)], 96, g2, PI * 2 - g2 * 2), MAT.goldDS(), 0, 0, c);
    for (let t = g2 + 0.02; t < PI * 2 - g2; t += 0.035) B.add(new THREE.CylinderGeometry(0.011, 0.011, 0.87, 5), MAT.gold(), Math.sin(t) * (R - 0.87), y + 0.5, c + Math.cos(t) * (R - 0.87));
  }
  // Dome: sapphire coffers, a ring of windows at its foot, a lantern on top
  const t0 = Math.asin(2.2 / R);
  const domeT = cofferTex(24, 5, 1024, 512, { inner: '#1E2C66', frame: '#9AA4BC', top: 0.06, bottom: 0.16 });
  const emi = tex(1024, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); });
  for (const [t, col] of [[domeT, '#FFF5DC'], [emi, '#FFFFFF']]) {
    const g = t.image.getContext('2d'), w = 1024, h = 512, y1 = h * 0.97, y0 = h * 0.86, ww = w / 24 * 0.5;
    g.fillStyle = col;
    for (let i = 0; i < 24; i++) { const x = (i + 0.5) * (w / 24); g.beginPath(); g.moveTo(x - ww / 2, y1); g.lineTo(x - ww / 2, y0 + ww / 2); g.arc(x, y0 + ww / 2, ww / 2, PI, 0); g.lineTo(x + ww / 2, y1); g.closePath(); g.fill(); }
    t.needsUpdate = true;
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 20, 0, PI * 2, t0, PI / 2 - t0), mat('readingDome', { map: domeT, emissive: '#FFEBC8', emissiveMap: emi, emissiveIntensity: 1.8, roughness: 0.75, side: THREE.BackSide }));
  dome.position.set(0, H.wallH, c); dome.raycast = noop; hall.add(dome);
  const topY = H.wallH + R * Math.cos(t0);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.3, 24, 1, true), mat('lantern', { map: windowTex(), transparent: true, emissive: '#FFEBC8', emissiveMap: windowTex(), emissiveIntensity: 2.2, side: THREE.BackSide, roughness: 0.6 }));
  lantern.position.set(0, topY + 0.6, c); lantern.raycast = noop; hall.add(lantern);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(2.25, 24).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF3DC').multiplyScalar(3), fog: false }));
  cap.position.set(0, topY + 1.25, c); cap.raycast = noop; hall.add(cap);
  B.add(ringRect(R - 0.45, R + 0.02, H.wallH - 0.2, H.wallH), MAT.plasterDS(), 0, 0, c);
  B.add(ringRect(R - 0.5, R - 0.3, H.wallH - 0.05, H.wallH), MAT.goldDS(), 0, 0, c);
  // Carpet
  const carpet = tex(1024, 1024, (g, w) => {
    const k = w / 19.6, cx = w / 2;
    const ring = (r0, r1, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cx, r1 * k, 0, PI * 2); g.arc(cx, cx, r0 * k, 0, PI * 2, true); g.fill(); };
    ring(0, 9.6, JEWEL[2]); ring(9.1, 9.3, GOLD); ring(8.6, 8.66, GOLD); ring(2.4, 2.5, GOLD);
    g.strokeStyle = 'rgba(232,200,120,0.18)'; g.lineWidth = 3;
    for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 2.6 * k, cx + Math.sin(a) * 2.6 * k); g.lineTo(cx + Math.cos(a) * 8.5 * k, cx + Math.sin(a) * 8.5 * k); g.stroke(); }
    for (let r = 3.2; r < 8.5; r += 1.1) ring(r, r + 0.04, 'rgba(232,200,120,0.25)');
  });
  const cm = new THREE.Mesh(pl(19.6, 19.6).rotateX(-PI / 2), mat('carpet', { map: carpet, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  cm.position.set(0, 0.004, c); cm.raycast = noop; cm.renderOrder = 1; hall.add(cm);
  // The superintendent's round desk in the centre, with green lamps
  const [d0, d1] = H.deskR;
  B.add(ringRect(d0, d1, 0, 0.98, 48), MAT.walnutDS(), 0, 0, c);
  B.add(ringRect(d0 - 0.05, d1 + 0.08, 0.98, 1.04, 48), MAT.goldDS(), 0, 0, c);
  B.add(new THREE.CylinderGeometry(d0 - 0.1, d0 - 0.1, 0.25, 32), MAT.marble(), 0, 0.125, c);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3; readingLamp(B, Math.sin(a) * (d0 + d1) / 2, 1.04, c + Math.cos(a) * (d0 + d1) / 2); }
  B.add(new THREE.SphereGeometry(0.5, 24, 16), mat('globe', { color: '#2C4A7A', roughness: 0.4, metalness: 0.2 }), 0, 1.55, c);
  B.add(new THREE.TorusGeometry(0.56, 0.02, 6, 32), MAT.gold(), 0, 1.55, c, 0, 0.4, 0.4);
  B.add(new THREE.CylinderGeometry(0.05, 0.18, 0.85, 12), MAT.bronze(), 0, 0.68, c);
  // Radial reading desks with lamps and chairs
  for (const deg of H.spokes) {
    const t = (deg * PI) / 180, [r0, r1] = H.spokeR, rm = (r0 + r1) / 2, L = r1 - r0;
    const at = (r, side) => [Math.sin(t) * r + Math.cos(t) * side, c + Math.cos(t) * r - Math.sin(t) * side];
    B.add(bx(0.98, 0.06, L), MAT.walnut(), ...[at(rm, 0)].map(([x, z]) => [x, 0.76, z]).flat(), 0, t, 0);
    B.add(bx(0.7, 0.72, L - 0.2), MAT.walnut(), ...[at(rm, 0)].map(([x, z]) => [x, 0.36, z]).flat(), 0, t, 0);
    B.add(bx(0.05, 0.3, L - 0.1), MAT.walnut(), ...[at(rm, 0)].map(([x, z]) => [x, 0.94, z]).flat(), 0, t, 0);
    for (const r of [r0 + 0.6, r0 + 1.75, r0 + 2.9, r0 + 4.0]) {
      const [lx, lz] = at(r, 0); readingLamp(B, lx, 0.79, lz, t);
      for (const side of [-0.85, 0.85]) {
        const [x, z] = at(r, side);
        B.add(bx(0.42, 0.05, 0.42), MAT.velvet(2), x, 0.46, z, 0, t, 0);
        B.add(bx(0.42, 0.46, 0.04), MAT.walnut(), x + Math.cos(t) * Math.sign(side) * 0.2, 0.72, z - Math.sin(t) * Math.sign(side) * 0.2, 0, t + PI / 2, 0);
        for (const [ox, oz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) B.add(bx(0.035, 0.44, 0.035), MAT.walnut(), x + ox, 0.22, z + oz);
      }
    }
  }
  // A curved reading desk behind each station, lamps at its ends
  SLOTS[2].slice(0, 6).forEach((s) => {
    const t = Math.atan2(s.x, s.z - c);
    B.add(new THREE.LatheGeometry([new THREE.Vector2(7.75, 0), new THREE.Vector2(8.35, 0), new THREE.Vector2(8.35, 0.78), new THREE.Vector2(7.75, 0.78), new THREE.Vector2(7.75, 0)], 12, t - 0.13, 0.26), MAT.walnutDS(), 0, 0, c);
    for (const e of [-0.1, 0.1]) readingLamp(B, Math.sin(t + e) * 8.05, 0.78, c + Math.cos(t + e) * 8.05, t);
  });
  // A rubber duck on a high shelf (a secret)
  const duck = new THREE.Group();
  const yel = mat('duckYellow', { color: '#F5C518', roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), yel); body.scale.set(1.3, 0.85, 1); duck.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), yel); head.position.set(0.05, 0.07, 0); duck.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 8).rotateZ(-PI / 2), mat('duckBeak', { color: '#E8731A', roughness: 0.5 })); beak.position.set(0.1, 0.065, 0); duck.add(beak);
  const td = (-112 * PI) / 180;
  duck.position.set(Math.sin(td) * (R - 0.16), 7.78, c + Math.cos(td) * (R - 0.16)); duck.rotation.y = td + PI / 2;
  B.add(bx(0.34, 0.03, 0.22), MAT.gold(), duck.position.x, 7.7, duck.position.z, 0, td, 0);
  duck.traverse((o) => { if (o.isMesh) secret(o, 'hidden-duck'); });
  // An invisible, larger hit target around the duck: easier to click, no easier to see
  const duckHit = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
  duckHit.position.set(0.03, 0.05, 0); secret(duckHit, 'hidden-duck'); duck.add(duckHit);
  hall.add(duck);
  pools(hall, 2, { skip: [6] });
  B.flush(hall, { pick: [MAT.stone()] });
}

/* ---------- III. Hall of Justice ---------- */
function justice(hall, secret) {
  const H = HALL[3], B = batch();
  const zA = H.z0 - 0.3, zB = H.z1, len = zA - zB, zc = (zA + zB) / 2, E = H.entH, N = H.nave;
  for (const s of [-1, 1]) {
    stone(B, 0.24, E + 0.2, len, s * (H.hw + 0.12), (E + 0.2) / 2, zc);
    stone(B, 0.3, H.clereH - E - 0.9, len, s * (N + 0.15), E + 0.9 + (H.clereH - E - 0.9) / 2, zc);
    B.add(bx(1.0, 0.9, len), MAT.plaster(), s * N, E + 0.45, zc);
    B.add(bx(1.04, 0.05, len), MAT.gold(), s * N, E + 0.12, zc);
    B.add(bx(1.2, 0.14, len), MAT.plaster(), s * N, E + 0.95, zc);
    for (const z of H.colZ) column(B, s * N, z, E, 0.33);
    // garnet drapery drawn back to the columns in every bay, with gilt tiebacks and a swag
    for (let k = 0; k < H.colZ.length - 1; k++) {
      const z0 = H.colZ[k], z1 = H.colZ[k + 1], zm = (z0 + z1) / 2;
      for (const e of [-1, 1]) {
        const cz = zm + e * 1.75;
        const geo = new THREE.PlaneGeometry(0.95, E - 0.1, 16, 1);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const pinch = 1 - 0.55 * Math.exp(-((y + 0.6) ** 2) * 2); p.setXYZ(i, x * pinch, y, Math.sin(x * 22) * 0.05 * pinch); }
        geo.computeVertexNormals();
        B.add(geo, mat('drape', { physical: true, color: JEWEL[3], roughness: 0.8, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(JEWEL_HI[3]), side: THREE.DoubleSide }), s * (N + 0.28), (E - 0.1) / 2, cz, 0, PI / 2, 0);
        B.add(new THREE.TorusGeometry(0.16, 0.025, 6, 16).rotateY(PI / 2), MAT.gold(), s * (N + 0.3), E / 2 - 0.6, cz);
      }
      rope(B, { x: s * (N + 0.3), z: z0 + 0.4 }, { x: s * (N + 0.3), z: z1 - 0.4 }, E - 0.15, 0.22, MAT.velvet(3));
      B.add(pl(1.3, 2.2), windowM(), s * (N - 0.005), 8.4, zm, 0, -s * PI / 2, 0);
    }
    // pews in the aisles, facing the nave
    for (const z of [-15, -25]) {
      const x = s * (H.hw - 0.9);
      B.add(bx(0.5, 0.06, 3.0), MAT.walnut(), x, 0.45, z);
      B.add(bx(0.46, 0.06, 2.9), MAT.velvet(3), x, 0.51, z);
      B.add(bx(0.06, 0.6, 3.0), MAT.walnut(), x + s * 0.25, 0.8, z);
      for (const e of [-1.5, 1.5]) B.add(bx(0.55, 0.95, 0.06), MAT.walnut(), x, 0.47, z + e);
    }
    B.add(pl(H.hw - N - 0.5, len, 0), MAT.plaster(), s * (N + (H.hw - N) / 2 + 0.25), E, zc, PI / 2, 0, 0);
  }
  // Nave ceiling: garnet coffers
  const ct = cofferTex(4, 4, 512, 512, { inner: JEWEL[3] });
  ct.repeat.set(2, len / 4.3);
  const ceil = new THREE.Mesh(pl(N * 2 + 0.6, len).rotateX(PI / 2), mat('justiceCeil', { map: ct, roughness: 0.75 }));
  ceil.position.set(0, H.clereH, zc); ceil.raycast = noop; hall.add(ceil);
  for (const z of [-10, -20, -30]) chandelier(B, 0, H.clereH, 6.9, z);
  // Triumphal arch into the apse, the apse hung with garnet damask, a gilt half dome and the scales relief
  const arch = archWall(H.hw + 0.24, H.clereH, 0.3, H.apseR, E); arch.position.z = zB - 0.3; arch.raycast = noop; hall.add(arch);
  B.add(new THREE.TorusGeometry(H.apseR + 0.12, 0.13, 8, 40, PI), MAT.gold(), 0, E, zB + 0.05);
  const ac = zB - 0.15, AR = H.apseR;
  const apse = new THREE.Mesh(uvScale(new THREE.CylinderGeometry(AR, AR, E, 32, 1, true, PI / 2, PI), (AR * PI) / 0.75, E / 0.75), insideOf(MAT.damask(3)));
  apse.position.set(0, E / 2, ac); apse.raycast = noop; hall.add(apse);
  const hd = cofferTex(8, 4, 512, 256, { inner: '#B8902E', frame: '#E9D9A8' });
  const half = new THREE.Mesh(new THREE.SphereGeometry(AR, 32, 12, PI, PI, 0, PI / 2), mat('apseDome', { map: hd, roughness: 0.5, metalness: 0.4, side: THREE.BackSide }));
  half.position.set(0, E, ac); half.raycast = noop; hall.add(half);
  const scales = tex(512, 384, (g, w, h) => {
    g.strokeStyle = goldFill(g, 0, h); g.fillStyle = goldFill(g, 0, h); g.lineWidth = 14; g.lineCap = 'round';
    const cx = w / 2, top = 70;
    g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, h - 40); g.moveTo(cx - 90, h - 30); g.lineTo(cx + 90, h - 30); g.stroke();
    g.beginPath(); g.moveTo(cx - 190, top + 10); g.lineTo(cx + 190, top + 10); g.stroke();
    g.beginPath(); g.arc(cx, top - 10, 16, 0, PI * 2); g.fill();
    g.lineWidth = 5;
    for (const s of [-1, 1]) {
      const x = cx + s * 190;
      g.beginPath(); g.moveTo(x, top + 10); g.lineTo(x - 60, top + 150); g.moveTo(x, top + 10); g.lineTo(x + 60, top + 150); g.stroke();
      g.beginPath(); g.moveTo(x - 80, top + 150); g.quadraticCurveTo(x, top + 210, x + 80, top + 150); g.closePath(); g.fill();
    }
  });
  const relief = panel(3.0, 2.25, scales, 'scalesRelief', { transparent: true, metal: 0.7 });
  relief.position.set(0, 4.55, ac - AR + 0.25); hall.add(relief);
  // Floor: a garnet marble runner up the nave
  B.add(pl(2.4, len - 0.6).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(3)), 0, 0.004, zc);
  for (const s of [-1, 1]) B.add(pl(0.1, len - 0.6).rotateX(-PI / 2), MAT.inlay(MAT.gold()), s * 1.28, 0.005, zc);
  pools(hall, 3);
  hall.add(failuresBoard(secret));
  B.flush(hall, { pick: [MAT.stone()] });
}

/* ---------- IV. The stair hall and the Lab ---------- */
function lab(hall, secret, museum) {
  const H = HALL[4], L = H.lab, B = batch(), F = FLOOR[4];
  const z2 = 2.7, sl = z2 - H.landing, sc = (z2 + H.landing) / 2;
  for (const s of [-1, 1]) {
    stone(B, 0.24, H.ceil, sl, s * (H.hw + 0.12), H.ceil / 2, sc);
    B.add(pl(2.4, 4.6), windowM(), s * (H.hw - 0.01), 2.3, -5.5, 0, -s * PI / 2, 0);          // doors full of daylight
    for (const z of [-4, -10]) B.add(pl(2.0, 4.4), windowM(), s * (H.hw - 0.01), 9.6, z, 0, -s * PI / 2, 0);
    B.add(bx(0.05, 1.15, sl - 3), MAT.walnut(), s * (H.hw - 0.03), 0.58, sc + 1.5);
    stone(B, H.hw - H.stairHW, F, 0.3, s * (H.stairHW + (H.hw - H.stairHW) / 2), F / 2, H.top - 0.15);
  }
  stone(B, H.hw * 2 + 0.48, H.ceil - 8.6, 0.24, 0, 8.6 + (H.ceil - 8.6) / 2, 0.75);
  B.add(bx(H.hw * 2 + 0.48, 0.2, 2.3), MAT.plaster(), 0, 8.7, 1.75);
  const ct = cofferTex(3, 3, 512, 512, { inner: '#8E7AA8' }); ct.repeat.set(4, 6);
  const ceil = new THREE.Mesh(pl(H.hw * 2, sl).rotateX(PI / 2), mat('stairCeil', { map: ct, roughness: 0.75 }));
  ceil.position.set(0, H.ceil, sc); ceil.raycast = noop; hall.add(ceil);
  chandelier(B, 0, H.ceil, 10.5, -7);
  // The grand stair: thirty marble steps, gilt balustrades, newel posts with lamps
  const run = (H.foot - H.top) / H.steps, rise = F / H.steps;
  for (let i = 0; i < H.steps; i++) {
    const top = rise * (i + 1);
    B.add(bx(H.stairHW * 2, top, run), MAT.marble(), 0, top / 2, H.foot - run * (i + 0.5));
    B.add(pl(H.stairHW * 2 - 0.9, run).rotateX(-PI / 2), MAT.inlay(MAT.velvet(4)), 0, top + 0.004, H.foot - run * (i + 0.5));
    for (const s of [-1, 1]) B.add(new THREE.CylinderGeometry(0.02, 0.026, 0.9, 8), MAT.gold(), s * (H.stairHW - 0.08), top + 0.45, H.foot - run * (i + 0.5));
  }
  for (const s of [-1, 1]) {
    const x = s * (H.stairHW - 0.08);
    B.add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x, 0.95, H.foot + 0.1), new THREE.Vector3(x, F + 0.95, H.top)), 4, 0.04, 10), MAT.gold());
    B.add(bx(0.34, 1.25, 0.34), MAT.marble(), x, 0.625, H.foot + 0.15);
    B.add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), MAT.bronze(), x, 1.5, H.foot + 0.15);
    B.add(new THREE.SphereGeometry(0.16, 16, 12), MAT.bulb(), x, 1.85, H.foot + 0.15);
    // landing balustrade
    const lx = s * (H.stairHW + (H.hw - H.stairHW) / 2);
    B.add(bx(H.hw - H.stairHW, 0.06, 0.08), MAT.gold(), lx, F + 0.95, H.top - 0.05);
    for (let k = 0; k < 9; k++) B.add(new THREE.CylinderGeometry(0.02, 0.026, 0.9, 8), MAT.gold(), s * (H.stairHW + 0.2 + k * 0.38), F + 0.45, H.top - 0.05);
  }
  // The Lab arch, and the round window at the head of the stair (a secret)
  const arch = archWall(H.hw + 0.24, H.ceil - F, 0.3, H.arch.w, H.arch.spring); arch.position.set(0, F, H.landing - 0.3); arch.raycast = noop; hall.add(arch);
  B.add(new THREE.TorusGeometry(H.arch.w + 0.14, 0.14, 8, 40, PI), MAT.plaster(), 0, F + H.arch.spring, H.landing + 0.03);
  B.add(new THREE.TorusGeometry(H.arch.w + 0.02, 0.03, 6, 40, PI), MAT.gold(), 0, F + H.arch.spring, H.landing + 0.12);
  // Big enough to read from the foot of the stair
  const lt = panel(6.0, 0.56, (() => { const t = tex(1024, 96, (g, w, h) => { g.font = `700 76px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = goldFill(g, 10, 70); g.fillText(museum?.lab?.name || 'The Lab', w / 2, h / 2 + 2); }, { text: true }); return t; })(), 'labTitle', { transparent: true, metal: 0.4 });
  lt.position.set(0, F + H.arch.spring + H.arch.w + 0.6, H.landing + 0.02); hall.add(lt);
  const rose = tex(512, 512, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#FFF4DA'; g.beginPath(); g.arc(c, c, c - 4, 0, PI * 2); g.fill();
    g.fillStyle = 'rgba(155,111,198,0.55)';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; g.beginPath(); g.ellipse(c + Math.cos(a) * c * 0.55, c + Math.sin(a) * c * 0.55, c * 0.2, c * 0.1, a, 0, PI * 2); g.fill(); }
    g.strokeStyle = '#3A2A4A'; g.lineWidth = 8;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.22, c + Math.sin(a) * c * 0.22); g.lineTo(c + Math.cos(a) * (c - 6), c + Math.sin(a) * (c - 6)); g.stroke(); }
    for (const r of [0.22, 0.8, 0.99]) { g.beginPath(); g.arc(c, c, c * r - 4, 0, PI * 2); g.stroke(); }
  });
  const win = new THREE.Mesh(new THREE.CircleGeometry(LAB_WINDOW.r, 40), new THREE.MeshBasicMaterial({ map: rose, color: new THREE.Color(1.6, 1.55, 1.5), fog: false }));
  win.position.set(LAB_WINDOW.x, LAB_WINDOW.y, LAB_WINDOW.z); secret(win, 'lab-window'); hall.add(win);
  B.add(new THREE.TorusGeometry(LAB_WINDOW.r + 0.06, 0.08, 8, 48), MAT.gold(), LAB_WINDOW.x, LAB_WINDOW.y, LAB_WINDOW.z + 0.03);
  // The laboratory gets its own group, so it can be hidden where it can't be seen (decor.js)
  B.flush(hall, { pick: [MAT.stone()] });
  const labRoom = new THREE.Group(); labRoom.userData.deepHall = 4; hall.add(labRoom); hall = labRoom;
  // The laboratory: amethyst panels over glass cabinets, a skylight, an orrery, a blackboard
  const lz = (L.z0 + L.z1) / 2, ll = L.z0 - L.z1, top = F + L.wallH;
  const D = L.door;
  for (const s of [-1, 1]) {
    for (const [a, b] of [[L.z0, D.z + D.hw], [D.z - D.hw, L.z1]]) stone(B, 0.24, L.wallH, a - b, s * (L.hw + 0.12), F + L.wallH / 2, (a + b) / 2); // the Workshop (+x) and Auditorium (-x) arches go between
    stone(B, L.hw - H.hw, L.wallH, 0.3, s * (H.hw + (L.hw - H.hw) / 2 + 0.12), F + L.wallH / 2, L.z0 - 0.15);
    for (const z of [-20.2, -25, -30.4]) {
      if (z === -25) continue; // the Workshop and Auditorium arches stand here
      const x = s * (L.hw - 0.32);
      B.add(bx(0.06, 2.5, 3.2), MAT.walnut(), x + s * 0.27, F + 1.25, z);
      for (const y of [0.06, 2.46]) B.add(bx(0.6, 0.12, 3.2), MAT.walnut(), x, F + y, z);
      for (const e of [-1.57, 0, 1.57]) B.add(bx(0.6, 2.5, 0.06), MAT.walnut(), x, F + 1.25, z + e);
      B.add(pl(3.0, 2.0), mat('cabinetGlass', { color: '#DDEBEA', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false }), x - s * 0.31, F + 1.45, z, 0, -s * PI / 2, 0);
      for (const y of [0.75, 1.35, 1.95]) {
        B.add(bx(0.5, 0.03, 3.0), MAT.walnut(), x - s * 0.02, F + y, z);
        for (let k = 0; k < 7; k++) {
          const hue = [MAT.jewelStone(4), mat('flaskGreen', { color: '#2E8A4C', emissive: '#2E8A4C', emissiveIntensity: 0.35, roughness: 0.2 }), MAT.gold()][(k + Math.round(y * 3)) % 3];
          B.add(new THREE.CylinderGeometry(0.05, 0.07, 0.2 + (k % 3) * 0.06, 10), hue, x - s * 0.05, F + y + 0.13, z - 1.3 + k * 0.43);
        }
      }
      B.add(pl(3.0, 2.4, 0.75), MAT.damask(4), s * (L.hw - 0.01), F + 4.3, z, 0, -s * PI / 2, 0);
      giltFrame(B, 3.0, 2.4, 0, F + 4.3, 0.02, frame(s * (L.hw - 0.01), z, -s * PI / 2), 0.07);
    }
  }
  stone(B, L.hw * 2 + 0.48, L.wallH, 0.24, 0, F + L.wallH / 2, L.z1 - 0.12);
  workshopDoor(hall, B, museum);
  theatreHall(hall, B, museum);
  const board = tex(1024, 440, (g, w, h) => {
    g.fillStyle = '#25302B'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(240,240,230,0.8)'; g.fillStyle = 'rgba(240,240,230,0.8)'; g.lineWidth = 3;
    const r = rng(4), layers = [3, 4, 2];
    const pts = layers.map((cnt, li) => Array.from({ length: cnt }, (_, i) => [90 + li * 150, h / 2 + (i - (cnt - 1) / 2) * 80]));
    for (let li = 0; li < pts.length - 1; li++) for (const a of pts[li]) for (const b of pts[li + 1]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    for (const l of pts) for (const [x, y] of l) { g.beginPath(); g.arc(x, y, 14, 0, PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(520, 360); for (let x = 0; x <= 380; x += 10) g.lineTo(520 + x, 360 - 260 * Math.exp(-((x - 190) ** 2) / 6000) + (r() - 0.5) * 3); g.stroke();
    g.beginPath(); g.moveTo(520, 380); g.lineTo(920, 380); g.moveTo(520, 380); g.lineTo(520, 60); g.stroke();
  });
  const bb = panel(5.0, 2.15, board, 'blackboard'); bb.position.set(0, F + 3.0, L.z1 + 0.02); hall.add(bb);
  giltFrame(B, 5.0, 2.15, 0, F + 3.0, 0.03, frame(0, L.z1, 0), 0.1);
  const lc = cofferTex(3, 3, 512, 512, { inner: JEWEL[4] }); lc.repeat.set(5, 6);
  const lceil = new THREE.Mesh(pl(L.hw * 2, ll).rotateX(PI / 2), mat('labCeil', { map: lc, roughness: 0.75 }));
  lceil.position.set(0, top, lz); lceil.raycast = noop; hall.add(lceil);
  const skyT = tex(256, 256, (g, w) => { g.fillStyle = '#FBF8F0'; g.fillRect(0, 0, w, w); g.fillStyle = '#3A2A4A'; for (let i = 0; i <= 4; i++) { g.fillRect(i * (w / 4) - 3, 0, 6, w); g.fillRect(0, i * (w / 4) - 3, w, 6); } }, { repeat: true });
  skyT.repeat.set(3, 6);
  const sky = new THREE.Mesh(pl(5, 12).rotateX(PI / 2), new THREE.MeshBasicMaterial({ map: skyT, color: new THREE.Color(1.3, 1.27, 1.2), fog: false }) /* bright, not blown out through the arch */);
  sky.position.set(0, top - 0.02, lz); sky.raycast = noop; hall.add(sky);
  B.add(bx(5.3, 0.25, 0.2), MAT.gold(), 0, top - 0.12, lz + 6.1); B.add(bx(5.3, 0.25, 0.2), MAT.gold(), 0, top - 0.12, lz - 6.1);
  // Orrery under the skylight
  const oy = F + 4.6;
  B.add(new THREE.CylinderGeometry(0.012, 0.012, top - oy, 6), MAT.bronze(), 0, (top + oy) / 2, lz);
  B.add(new THREE.SphereGeometry(0.28, 20, 14), MAT.bulb(), 0, oy, lz);
  [[0.7, 0.07, MAT.jewelStone(2)], [1.15, 0.1, MAT.jewelStone(1)], [1.6, 0.09, MAT.jewelStone(3)], [2.1, 0.13, MAT.jewelStone(4)]].forEach(([r, pr, m], i) => {
    B.add(new THREE.TorusGeometry(r, 0.012, 4, 64).rotateX(PI / 2), MAT.gold(), 0, oy, lz);
    const a = i * 1.7;
    B.add(new THREE.SphereGeometry(pr, 14, 10), m, Math.cos(a) * r, oy, lz + Math.sin(a) * r);
  });
  // Brass instruments: a telescope and a globe by the door, amethyst floor inlay
  for (const s of [-1, 1]) {
    const x = s * 6.2, z = L.z0 - 1.6;
    for (let k = 0; k < 3; k++) { const a = (k / 3) * PI * 2; B.add(new THREE.CylinderGeometry(0.015, 0.015, 1.3, 6), MAT.walnut(), x + Math.cos(a) * 0.22, F + 0.62, z + Math.sin(a) * 0.22, Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17); }
    if (s < 0) B.add(new THREE.CylinderGeometry(0.06, 0.09, 1.3, 16), MAT.gold(), x, F + 1.45, z, 0, 0, -0.9);
    else { B.add(new THREE.SphereGeometry(0.32, 20, 14), mat('labGlobe', { color: '#3A5A7A', roughness: 0.4 }), x, F + 1.55, z); B.add(new THREE.TorusGeometry(0.36, 0.015, 6, 32), MAT.gold(), x, F + 1.55, z, 0, 0, 0.4); }
  }
  B.add(pl(2.0, ll - 1).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(4)), 0, F + 0.004, lz);
  for (const s of [-1, 1]) B.add(pl(0.08, ll - 1).rotateX(-PI / 2), MAT.inlay(MAT.gold()), s * 1.08, F + 0.005, lz);
  pools(hall, 4);
  B.flush(hall, { pick: [MAT.stone()] });
}

/** Build one themed room into its own group inside wing n's frame; returns the group. */
export function buildHall(n, museum, halls, { secret }) {
  const g = new THREE.Group();
  g.userData.interior = n;
  halls[n].add(g);
  ({ 1: machines, 2: reading, 3: justice, 4: lab, 5: workshop, 6: undercroft, 7: menagerieHall })[n](g, secret, museum);
  return g;
}
/** Build all five themed rooms and the Undercroft into their wing groups. */
export function buildHalls(scene, museum, halls, { secret }) {
  for (const n of [1, 2, 3, 4, 5, 6, 7]) buildHall(n, museum, halls, { secret });
}
