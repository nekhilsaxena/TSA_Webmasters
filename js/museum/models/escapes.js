// Escape-room set pieces, each buildable on its own. Origin at floor center, back face at z = 0
// (so it can stand against a wall), front toward +z. userData: moving part, motion, badge spot, focus height.
import { THREE, C, FONT, PI, G, V, at, rot, MX, rbox, box, cyl, sph, torus, tube, rod, plane, textTexture, mergeStatic } from './kit.js';
import { PM, JEWEL } from './pedestal.js';
import { vaultDoor } from './vault.js';

// Settings' latch buttons open each piece: open(p) poses it for p from 0 (as built) to 1 (opened)
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const span = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

function brassPlate(text, w, h, px = 64) {
  const tex = textTexture(512, Math.round((512 * h) / w), (g, cw, ch) => {
    const grd = g.createLinearGradient(0, 0, 0, ch); grd.addColorStop(0, '#E9CC74'); grd.addColorStop(1, '#A57E25');
    g.fillStyle = grd; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = 'rgba(60,40,8,0.8)'; g.lineWidth = 5; g.strokeRect(8, 8, cw - 16, ch - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${px}px ${FONT}`;
    g.fillStyle = 'rgba(255,244,205,0.6)'; g.fillText(text, cw / 2 + 2, ch / 2 + 5);
    g.fillStyle = '#33240A'; g.fillText(text, cw / 2, ch / 2 + 3);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, metalness: 0.7, roughness: 0.32 }));
}

/* I.E: the server room's vault door, with status lights and vents on its steel surround. */
function serverVault() {
  const g = G();
  const door = vaultDoor(1); door.position.set(0, 1.75, 0.16);
  g.add(door);
  const deco = G();
  // A slim server rack beside the door: status lights over vent slats
  deco.add(at(rbox(0.36, 1.9, 0.14, 0.02, MX.inkGloss()), -1.98, 0.95, 0.07));
  deco.add(at(box(0.38, 0.03, 0.15, MX.steel()), -1.98, 1.91, 0.07), at(box(0.38, 0.03, 0.15, MX.steel()), -1.98, 0.02, 0.07));
  const ledM = [MX.glow(1), MX.glow(1), MX.lamp(), MX.glow(1), MX.wingMatte(3)];
  for (let r = 0; r < 10; r++) {
    deco.add(at(box(0.3, 0.004, 0.01, MX.steel()), -1.98, 1.06 + r * 0.075, 0.142));
    for (let c = 0; c < 3; c++) deco.add(at(sph(0.012, ledM[(r * 3 + c * 2) % 5], 8, 6), -2.08 + c * 0.05, 1.09 + r * 0.075, 0.145));
  }
  for (let i = 0; i < 8; i++) deco.add(at(rbox(0.28, 0.022, 0.03, 0.008, MX.steel()), -1.98, 0.2 + i * 0.07, 0.14));
  // Cable conduits from the rack up into the wall
  for (const [x, r] of [[-2.05, 0.035], [-1.92, 0.025]]) deco.add(tube([[x, 1.9, 0.08], [x, 2.6, 0.08], [x - 0.05, 3.2, 0.05], [x - 0.1, 3.6, 0.03]], r, MX.inkGloss(), 16, 8));
  g.add(mergeStatic(deco));
  const wheel = door.userData.wheel, leaf = door.userData.leaf;
  let z0 = null;
  // The wheel turns the bolts back, then the leaf swings out on its hinges onto the gold-lined chamber
  const open = (p) => { z0 ??= wheel.rotation.z; wheel.rotation.z = z0 - ease(span(p, 0, 0.4)) * PI * 3; leaf.rotation.y = 1.75 * ease(span(p, 0.4, 1)); };
  g.userData = { moving: wheel, motion: 'spin', badgeAt: [1.76, 1.75, 0.24], focusY: 1.75, open };
  return g;
}

/* II.E: a brass cage of rare books with a combination padlock. */
function booksCage() {
  const g = G();
  const st = G();
  const wal = PM.walnut(), dark = PM.walnutDark(), brass = PM.gold();
  const W = 2.4, H = 2.5, D = 0.85;
  st.add(at(rbox(W + 0.12, 0.16, D + 0.06, 0.02, dark), 0, 0.08, D / 2));
  st.add(at(box(W, H - 0.3, 0.04, wal), 0, H / 2, 0.02));
  for (const x of [-W / 2, W / 2]) st.add(at(rbox(0.08, H - 0.16, D, 0.01, wal), x, H / 2, D / 2));
  st.add(at(rbox(W + 0.16, 0.14, D + 0.1, 0.02, dark), 0, H - 0.04, D / 2), at(box(W + 0.1, 0.03, 0.02, brass), 0, H - 0.12, D + 0.02));
  // Shelves of books, merged by cover color
  const covers = ['#6B2E2E', '#24503A', '#1C3A9E', '#3A2414', '#7A5A3A', '#2B2B2B'].map((c) => MX.matte(c, 0.6));
  let seed = 11;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const glowSlot = [2, 9];
  for (let s = 0; s < 4; s++) {
    const y = 0.18 + s * 0.55;
    st.add(at(box(W - 0.08, 0.035, D - 0.12, wal), 0, y, (D - 0.12) / 2 + 0.04));
    let x = -W / 2 + 0.1, idx = 0;
    while (x < W / 2 - 0.14) {
      const bw = 0.04 + rnd() * 0.05, bh = 0.3 + rnd() * 0.16;
      const glow = s === glowSlot[0] && idx === glowSlot[1];
      const lean = rnd() < 0.08 ? 0.2 : 0;
      const book = rbox(bw, bh, 0.26 + rnd() * 0.06, 0.006, glow ? MX.glow(2) : covers[Math.floor(rnd() * covers.length)]);
      book.position.set(x + bw / 2, y + 0.018 + bh / 2, 0.36); book.rotation.z = lean;
      st.add(book);
      if (!glow) st.add(at(box(bw + 0.002, 0.012, 0.005, brass), x + bw / 2, y + 0.018 + bh * 0.8, 0.36 + 0.15));
      x += bw + 0.004 + (lean ? 0.05 : 0); idx++;
    }
  }
  // The cage: brass bars, rails and an arched crest
  for (let i = 0; i <= 30; i++) st.add(at(cyl(0.011, 0.011, H - 0.3, brass, 8), -W / 2 + 0.04 + (i * (W - 0.08)) / 30, H / 2 - 0.02, D + 0.02));
  for (const y of [0.2, 1.1, 2.18]) st.add(at(box(W, 0.035, 0.03, brass), 0, y, D + 0.02));
  for (let i = 0; i < 29; i++) st.add(at(sph(0.02, brass, 8, 6), -W / 2 + 0.04 + ((i + 0.5) * (W - 0.08)) / 29, 2.22, D + 0.02));
  const crest = tube([[-0.5, H + 0.02, D], [0, H + 0.32, D], [0.5, H + 0.02, D]], 0.022, brass, 24, 8);
  st.add(crest, at(sph(0.06, brass, 14, 10), 0, H + 0.33, D));
  g.add(mergeStatic(st));
  const plate = brassPlate('Rare books', 0.9, 0.16, 70); plate.position.set(0, H - 0.04, D + 0.051); g.add(plate);
  // Padlock hanging on the center rail, its dial turns
  const lock = G(); lock.position.set(0, 1.0, D + 0.08);
  lock.add(rbox(0.22, 0.2, 0.08, 0.03, brass));
  lock.add(at(torus(0.075, 0.016, MX.chrome(), 10, 24, PI), 0, 0.1, 0));
  const dial = G(); dial.position.z = 0.045;
  dial.add(rot(cyl(0.065, 0.065, 0.02, MX.ink(), 28), PI / 2, 0, 0));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; dial.add(at(box(0.006, 0.02, 0.005, brass), Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.012)); }
  dial.add(at(rot(cyl(0.015, 0.015, 0.03, brass, 12), PI / 2, 0, 0), 0, 0, 0.012));
  lock.add(dial);
  g.add(lock);
  let d0 = null;
  // The dial finds the combination, the shackle springs and the padlock drops to the plinth
  const shackle = lock.children[1];
  const open = (p) => {
    d0 ??= dial.rotation.z; dial.rotation.z = d0 + ease(span(p, 0, 0.45)) * PI * 4;
    shackle.position.y = 0.1 + 0.05 * span(p, 0.42, 0.5);
    const q = span(p, 0.5, 0.85) ** 2;
    lock.position.set(0, 1.0 - 0.74 * q, D + 0.08 + 0.22 * span(p, 0.5, 0.85));
    lock.rotation.z = 0.5 * q;
  };
  g.userData = { moving: dial, motion: 'spin', badgeAt: [1.0, 0.75, D + 0.08], focusY: 1.25, open };
  return g;
}

/* III.E: a judge's bench with gavel and scales of justice. */
function judgesBench() {
  const g = G();
  const st = G();
  const wal = PM.walnut(), dark = PM.walnutDark(), brass = PM.gold(), garnet = PM.jewel(3), marble = PM.marble();
  // Dais and the raised bench
  st.add(at(rbox(3.2, 0.22, 1.6, 0.02, PM.darkMarble()), 0, 0.11, 0.8));
  st.add(at(rbox(2.9, 1.15, 0.14, 0.02, wal), 0, 0.22 + 0.575, 1.35));
  st.add(at(rbox(3.1, 0.07, 0.8, 0.015, dark), 0, 1.41, 1.1), at(box(3.0, 0.025, 0.02, brass), 0, 1.36, 1.43));
  for (const x of [-1, 0, 1]) { // raised panels with brass molding
    const px = x * 0.92;
    st.add(at(rbox(0.74, 0.78, 0.03, 0.012, x === 0 ? garnet : dark), px, 0.8, 1.43));
    st.add(at(box(0.8, 0.02, 0.02, brass), px, 1.2, 1.44), at(box(0.8, 0.02, 0.02, brass), px, 0.4, 1.44));
    st.add(at(box(0.02, 0.8, 0.02, brass), px - 0.4, 0.8, 1.44), at(box(0.02, 0.8, 0.02, brass), px + 0.4, 0.8, 1.44));
  }
  for (const x of [-1.5, 1.5]) { // marble pilasters at each end
    st.add(at(rbox(0.18, 1.2, 0.2, 0.02, marble), x, 0.82, 1.36), at(rbox(0.24, 0.06, 0.26, 0.01, brass), x, 1.44, 1.36), at(rbox(0.24, 0.06, 0.26, 0.01, brass), x, 0.25, 1.36));
  }
  // Judge's chair behind
  st.add(at(rbox(0.8, 1.2, 0.14, 0.05, garnet), 0, 1.4, 0.4), at(rbox(0.9, 0.1, 0.16, 0.03, dark), 0, 2.03, 0.4));
  for (let i = 0; i < 9; i++) st.add(at(sph(0.014, brass, 8, 6), -0.36 + i * 0.09, 1.96, 0.475));
  st.add(at(rbox(0.7, 0.08, 0.6, 0.02, garnet), 0, 0.72, 0.7), at(rbox(0.08, 0.5, 0.08, 0.01, dark), -0.3, 0.47, 0.7), at(rbox(0.08, 0.5, 0.08, 0.01, dark), 0.3, 0.47, 0.7));
  // Sound block and gavel
  st.add(at(cyl(0.11, 0.12, 0.04, dark, 24), 0.75, 1.465, 1.1));
  const gavel = G(); gavel.position.set(0.82, 1.52, 1.12); gavel.rotation.y = 0.5;
  gavel.add(rot(cyl(0.05, 0.05, 0.18, wal, 18), 0, 0, PI / 2));
  for (const x of [-0.075, 0.075]) gavel.add(at(rot(cyl(0.053, 0.053, 0.015, brass, 18), 0, 0, PI / 2), x, 0, 0));
  gavel.add(at(rot(cyl(0.016, 0.02, 0.32, wal, 10), PI / 2, 0, 0), 0, 0, 0.17));
  g.add(gavel); // its own part, so it can strike
  // Scales: base and pillar (static)
  st.add(at(cyl(0.12, 0.15, 0.05, brass, 24), -0.75, 1.47, 1.05), at(cyl(0.02, 0.025, 0.55, brass, 12), -0.75, 1.77, 1.05), at(sph(0.035, brass, 12, 8), -0.75, 2.07, 1.05));
  g.add(mergeStatic(st));
  const plate = brassPlate('The court is in session', 1.1, 0.12, 44); plate.position.set(0, 1.27, 1.446); g.add(plate);
  const seal = textTexture(256, 256, (c, w) => {
    c.fillStyle = '#E9CC74'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 4, 0, PI * 2); c.fill();
    c.strokeStyle = '#7A5A1A'; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 20, 0, PI * 2); c.stroke();
    c.fillStyle = '#5A1420'; c.font = `900 96px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('III', w / 2, w / 2 + 6);
  });
  const sealM = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), new THREE.MeshStandardMaterial({ map: seal, metalness: 0.7, roughness: 0.3 }));
  sealM.position.set(0, 0.82, 1.448); g.add(sealM);
  // Scales: the beam and pans rock
  const beam = G(); beam.position.set(-0.75, 2.04, 1.05);
  beam.add(rot(cyl(0.012, 0.012, 0.6, brass, 10), 0, 0, PI / 2));
  for (const x of [-0.3, 0.3]) {
    const pan = G(); pan.position.set(x, 0, 0);
    for (const [dx, dz] of [[0.06, 0], [-0.03, 0.05], [-0.03, -0.05]]) pan.add(rod(V(0, 0, 0), V(dx, -0.28, dz), 0.003, brass, 5));
    pan.add(at(cyl(0.1, 0.06, 0.03, brass, 20), 0, -0.29, 0));
    beam.add(pan);
  }
  g.add(beam);
  let b0 = null;
  // The gavel strikes twice, then the scales come to rest level
  const open = (p) => {
    const lift = Math.abs(Math.sin(span(p, 0, 0.55) * PI * 2)) * 0.14;
    gavel.position.y = 1.52 + lift; gavel.rotation.x = -lift * 2.5;
    b0 ??= beam.rotation.z; beam.rotation.z = b0 * (1 - ease(span(p, 0.55, 1)));
  };
  g.userData = { moving: beam, motion: 'rock', badgeAt: [1.2, 0.95, 1.46], focusY: 1.3, open };
  return g;
}

/** Build the escape-room piece for a wing (1: server vault, 2: rare-books cage, 3: judge's bench). */
export function buildEscapeObject(n) {
  return n === 2 ? booksCage() : n === 3 ? judgesBench() : serverVault();
}
export { JEWEL };
