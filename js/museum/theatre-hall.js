// The Auditorium: a small velvet theatre upstairs, through a grand arch in the Lab's -x wall (the Workshop's arch,
// mirrored). Three rows of seats either side of an aisle face a stage in a gilt frame, garnet curtains drawn back
// from a lit screen. Click the screen to take your seat: the Expedition plays in auditorium.html.
// Built in the Lab's own frame and group (halls.js lab()), so it counts as area 4 and hides with the Lab.
import * as THREE from 'three';
import { mat, archWall, FONT } from './scene.js';
import { HALL, FLOOR, THEATRE } from './layout.js';
import { PI, JEWEL, noop, tex, cofferTex, goldFill, MAT, bx, pl, frame, giltFrame, panel, engraveTexture } from './craft.js';

const L = HALL[4].lab, T = L.theatre, D = L.door, A = HALL[5].arch, F = FLOOR[4];
const XA = -L.hw - 0.24, XB = -L.hw - T.d, XC = (XA + XB) / 2, LEN = XA - XB; // inner face of the Lab wall, the stage wall, the middle
const Z = D.z, W = T.wallH;

/** The screen: what's showing, drawn on walnut with gilt letters. */
function screenTexture(name) {
  return tex(1024, 560, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, '#3A2618'); g.addColorStop(1, '#140D08');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(201,162,58,0.75)'; c.lineWidth = 5; c.strokeRect(30, 30, w - 60, h - 60);
    c.textAlign = 'center';
    c.fillStyle = '#EADBB8'; c.font = `500 40px ${FONT}`; c.fillText('Now showing', w / 2, 150);
    c.fillStyle = goldFill(c, 190, 330); c.font = `900 96px ${FONT}`; c.fillText(name, w / 2, 300);
    c.fillStyle = '#EADBB8'; c.font = `500 38px ${FONT}`; c.fillText('A guided film about how a chatbot answers', w / 2, 380);
    c.fillStyle = '#F3D98B'; c.font = `700 44px ${FONT}`; c.fillText('Click the screen to take your seat', w / 2, 470);
  }, { text: true });
}

/** Build the arch and the theatre into the Lab's group. B: the Lab's batch (flushed by halls.js). */
export function theatreHall(hall, B, museum) {
  // The arch, cut into the Lab's -x wall, with the same trim as the Workshop's, facing into the Lab
  const wall = archWall(D.hw, L.wallH, 0.24, A.w, A.spring);
  wall.rotation.y = PI / 2; wall.position.set(-L.hw, F, D.z); wall.raycast = noop; hall.add(wall);
  const P = frame(-L.hw, Z, PI / 2);
  B.add(new THREE.TorusGeometry(A.w + 0.14, 0.14, 8, 40, PI), MAT.plaster(), 0, F + A.spring, 0.03, 0, 0, 0, P);
  B.add(new THREE.TorusGeometry(A.w + 0.02, 0.03, 6, 40, PI), MAT.gold(), 0, F + A.spring, 0.12, 0, 0, 0, P);
  for (const s of [-1, 1]) B.add(bx(0.3, A.spring, 0.12), MAT.plaster(), s * (A.w + 0.15), F + A.spring / 2, 0.06, 0, 0, 0, P);
  B.add(bx(0.4, 0.55, 0.3), MAT.marble(), 0, F + A.spring + A.w + 0.1, 0.12, 0, 0, 0, P);
  const t = panel(4.6, 0.43, engraveTexture('The Auditorium', 64), 'auditoriumTitle', { transparent: true, metal: 0.4 });
  t.applyMatrix4(new THREE.Matrix4().makeTranslation(0, F + A.spring + A.w + 0.78, 0.04).premultiply(P)); hall.add(t);

  // Walls, floor and a coffered walnut ceiling
  const stone = (w, h, d, x, y, z) => B.add(bx(w, h, d, 2), MAT.stone(), x, y, z);
  for (const s of [-1, 1]) {
    const z = Z + s * (T.hw + 0.12);
    stone(LEN + 0.48, W, 0.24, XC, F + W / 2, z);
    B.add(bx(LEN, 1.0, 0.05), MAT.walnut(), XC, F + 0.5, z - s * 0.15);                 // wainscot
    B.add(bx(LEN, 0.05, 0.07), MAT.gold(), XC, F + 1.02, z - s * 0.16);
    B.add(pl(LEN - 1, W - 2.4), MAT.damask(3), XC, F + 1.1 + (W - 2.4) / 2, z - s * 0.125, 0, s < 0 ? 0 : PI, 0); // garnet damask
    for (const x of [XA - 2.2, XA - 5.8, XB + 3.6]) {                                    // gilt sconces
      B.add(bx(0.16, 0.36, 0.1), MAT.gold(), x, F + 3.1, z - s * 0.17);
      B.add(new THREE.SphereGeometry(0.11, 12, 8), MAT.bulb(), x, F + 3.38, z - s * 0.3);
    }
  }
  stone(0.24, W, T.hw * 2 + 0.48, XB - 0.12, F + W / 2, Z);   // the stage wall (the Lab's own wall and arch close the other end)
  B.add(pl(LEN + 0.3, T.hw * 2).rotateX(-PI / 2), MAT.marble(), XC + 0.15, F, Z);
  B.add(pl(LEN - THEATRE.stage, THEATRE.aisle * 2 - 0.3).rotateX(-PI / 2), MAT.velvet(3), XA - (LEN - THEATRE.stage) / 2, F + 0.004, Z); // the aisle carpet
  const ct = cofferTex(4, 3, 512, 512, { inner: JEWEL[3], frame: '#5A3D2A' }); ct.repeat.set(3, 3);
  const ceil = new THREE.Mesh(pl(LEN, T.hw * 2).rotateX(PI / 2), mat('theatreCeil', { map: ct, roughness: 0.8 }));
  ceil.position.set(XC, F + W, Z); ceil.raycast = noop; hall.add(ceil);

  // The stage, its gilt frame, the curtains drawn back and the screen
  const SX = XB + THEATRE.stage, OW = T.hw * 2 - 1.2, OH = W - 1.6;   // stage front, opening width and height
  B.add(bx(THEATRE.stage, 0.6, T.hw * 2), MAT.walnut(), XB + THEATRE.stage / 2, F + 0.3, Z);
  B.add(bx(0.06, 0.06, T.hw * 2), MAT.gold(), SX + 0.02, F + 0.6, Z);
  const front = frame(SX, Z, PI / 2);
  giltFrame(B, OW, OH, 0, F + 0.6 + OH / 2, 0.02, front, 0.16);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {                                // folds of velvet, gathered at the sides
    B.add(new THREE.CylinderGeometry(0.13, 0.15, OH, 10), MAT.velvet(3), SX - 0.25, F + 0.6 + OH / 2, Z + s * (OW / 2 - 0.15 - k * 0.22));
  }
  B.add(bx(0.3, 0.7, OW), MAT.velvet(3), SX - 0.2, F + 0.6 + OH - 0.35, Z);              // the valance
  B.add(bx(0.32, 0.05, OW), MAT.gold(), SX - 0.18, F + 0.6 + OH - 0.72, Z);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.4), new THREE.MeshBasicMaterial({ map: screenTexture('The Expedition'), color: new THREE.Color(1.15, 1.12, 1.08) }));
  screen.position.set(XB + 0.02, F + 0.6 + 2.2, Z); screen.rotation.y = PI / 2; hall.add(screen);
  screen.userData.action = { type: 'secret', tip: { chip: '', cls: 'box', title: 'The Expedition', note: 'Take your seat for the film' }, click: () => { location.href = 'auditorium.html'; } };

  // Three rows of velvet seats either side of the aisle, facing the stage
  const n = Math.round(THEATRE.seats / 0.56), sw = THEATRE.seats / n;
  for (const x of THEATRE.rows) for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const z = Z + s * (THEATRE.aisle + sw * (k + 0.5));
    B.add(bx(0.5, 0.12, sw - 0.06), MAT.velvet(3), x, F + 0.46, z);                       // cushion
    B.add(bx(0.1, 0.62, sw - 0.06), MAT.velvet(3), x + 0.24, F + 0.78, z);                // back
    B.add(bx(0.56, 0.05, 0.05), MAT.walnut(), x, F + 0.66, z - sw / 2);                  // armrest
    B.add(bx(0.4, 0.4, 0.06), MAT.walnut(), x, F + 0.2, z - sw / 2);
  }
}
