// VII The Menagerie: the Undercroft's door mirrored in the rotunda's north-west wall, a short vaulted passage, then
// a glasshouse gallery on the rotunda's own floor. Walnut-and-gilt terrarium cases line both walls, each lit from
// within, with moss, ferns and a small creature that idles (held still in Calm mode, reduced motion and Low
// performance). A great case and a carved sign close the far end. Clicking a case or the sign opens menagerie.html.
// Built in wing 7's frame (layout.js); its floors are in scene.js, its walk plan in walkmap.js.
import * as THREE from 'three';
import { mat, archWall, FONT } from './scene.js';
import { HALL } from './layout.js';
import { PI, tex, rng, once, goldFill, cofferTex, MAT, bx, pl, frame, batch, giltFrame, panel, engraveTexture, insideOf, uvScale, lightMats } from './craft.js';
import { isCalm } from '../shell.js';
import { get as getSetting } from '../settings.js';

const M = HALL[7], P = M.pass, D = M.door, W = M.wallH, LEN = M.z0 - M.z1, ZC = (M.z0 + M.z1) / 2;
const PERIDOT = '#4F5F17';
const ENTER = { chip: '', cls: 'box', title: 'The Menagerie', note: 'Click a case to enter' };
const WALK = { chip: '', cls: 'box', title: 'The Menagerie', note: 'Glass cases of small creatures' };
const enter = { type: 'secret', tip: ENTER, click: () => { location.href = 'menagerie.html'; } };
const hidden = new THREE.MeshBasicMaterial({ visible: false });

/* ---------- Textures and materials: botanical wallpaper, glasshouse glazing, painted case backdrops ---------- */
function sprig(g, x, y, a) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.strokeStyle = 'rgba(214,180,90,0.65)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(8, -26, 0, -54); g.stroke();
  for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) {
    const len = 17 - k * 2.6;
    g.fillStyle = k % 2 ? '#5E7024' : '#71852F';
    g.beginPath(); g.ellipse(sd * len * 0.6 + k, -10 - k * 9, len * 0.6, 3.8, -sd * 0.5, 0, PI * 2); g.fill();
  }
  g.restore();
}
const paperTex = once(() => tex(256, 256, (g, w) => {
  g.fillStyle = '#2F3A15'; g.fillRect(0, 0, w, w);
  for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) {      // drawn nine times so the repeat has no seams
    sprig(g, 64 + dx, 112 + dy, -0.3); sprig(g, 192 + dx, 240 + dy, 0.3);
    g.fillStyle = 'rgba(214,180,90,0.7)';
    for (const [x, y] of [[192, 70], [64, 198]]) { g.beginPath(); g.arc(x + dx, y + dy, 3, 0, PI * 2); g.fill(); }
  }
}, { repeat: true }));
const glazeTex = once(() => tex(256, 256, (g, w) => {
  const gr = g.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, '#FFF8E8'); gr.addColorStop(1, '#EFE3C6');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
  g.fillStyle = '#2A2F22'; for (let i = 0; i <= 4; i++) g.fillRect(i * (w / 4) - 3, 0, 6, w);
  for (let i = 0; i <= 2; i++) g.fillRect(0, i * (w / 2) - 4, w, 8);
}, { repeat: true }));
const backTex = once(() => tex(512, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#F8E6B8'); gr.addColorStop(0.55, '#D1B872'); gr.addColorStop(1, '#5A6624');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 34; i++) {                                    // a far-off jungle in silhouette
    const x = r() * w, y = h * (0.5 + r() * 0.45), s = 18 + r() * 44;
    g.fillStyle = `rgba(${40 + r() * 30 | 0},${62 + r() * 30 | 0},22,${0.45 + r() * 0.4})`;
    g.beginPath(); g.ellipse(x, y, s * 0.38, s, (r() - 0.5) * 1.3, 0, PI * 2); g.fill();
  }
}));
const signTex = once(() => tex(1024, 300, (g, w, h) => {
  g.fillStyle = '#2A1B12'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(201,162,58,0.7)'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 104px ${FONT}`; g.fillStyle = goldFill(g, 66, 170); g.fillText('The Menagerie', w / 2, 118);
  g.font = `500 46px ${FONT}`; g.fillStyle = '#EADBB8'; g.fillText('Click a case to enter', w / 2, 220);
}, { text: true }));
const vaultTex = once(() => { const t = cofferTex(3, 2, 512, 512, { inner: PERIDOT }); t.repeat.set(1, 3); return t; });

const paperM = () => mat('menPaper', { map: paperTex(), roughness: 0.85 });
const glazeM = () => mat('menGlaze', { map: glazeTex(), emissive: '#FFF1D6', emissiveMap: glazeTex(), emissiveIntensity: 0.85, roughness: 0.6 });
const backM = () => mat('menBack', { map: backTex(), emissive: '#FFFFFF', emissiveMap: backTex(), emissiveIntensity: 0.5, roughness: 0.9 });
const glassM = () => mat('menGlass', { color: '#E6F2EA', roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 1.4 });
const mossM = () => mat('menMoss', { color: '#55692A', roughness: 0.95 });
const leafM = () => mat('menLeaf', { color: '#4C6B22', roughness: 0.55, side: THREE.DoubleSide });
const potM = () => mat('menPot', { color: '#9A5A38', roughness: 0.75 });
const rockM = () => mat('menRock', { color: '#8E8474', roughness: 0.9 });
const capM = () => mat('menCap', { color: '#9C2A22', roughness: 0.5 });
const peridotM = () => mat('menPeridot', { color: '#3A4511', roughness: 0.35 });
const eyeM = () => mat('critterEye', { color: '#FFFDF4', roughness: 0.15 });
const pupilM = () => mat('critterPupil', { color: '#15100B', roughness: 0.1 });
const shineM = () => mat('critterShine', { color: '#FFFFFF', emissive: '#FFFFFF', emissiveIntensity: 1.2 });
const LEAF = once(() => new THREE.SphereGeometry(1, 8, 5).scale(0.022, 0.005, 0.15).translate(0, 0, 0.14));
const FROND = once(() => new THREE.SphereGeometry(1, 10, 5).scale(0.11, 0.012, 0.62).translate(0, 0, 0.58));
const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);

/* ---------- Plants ---------- */
function fern(B, Q, x, y, z, s, seed) {
  const r = rng(seed);
  for (let k = 0; k < 7; k++) B.add(LEAF().clone().scale(s, s, s), leafM(), x, y, z, -0.5 - r() * 0.5, (k / 7) * PI * 2 + r(), 0, Q);
}
function palm(B, x, z, seed) {
  const r = rng(seed);
  B.add(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 18), potM(), x, 0.275, z);
  B.add(new THREE.TorusGeometry(0.32, 0.03, 6, 24).rotateX(PI / 2), MAT.gold(), x, 0.55, z);
  B.add(new THREE.CylinderGeometry(0.29, 0.29, 0.02, 18), mossM(), x, 0.52, z);
  B.add(new THREE.CylinderGeometry(0.045, 0.07, 1.5, 8), mat('menTrunk', { color: '#6B5434', roughness: 0.8 }), x, 1.25, z);
  for (let k = 0; k < 9; k++) B.add(FROND(), leafM(), x, 2.0, z, 0.25 + r() * 0.45, (k / 9) * PI * 2 + r() * 0.3, 0);
  fern(B, null, x, 0.53, z, 1.4, seed + 1);
}

/* ---------- Creatures: small primitives with eyes and antennae, built facing +z ---------- */
function creature(kind, color, seed) {
  const g = new THREE.Group(), B = batch(), skin = mat('critter' + color, { color, roughness: 0.32 });
  const eye = (x, y, z, r) => { B.add(ball(r), eyeM(), x, y, z); B.add(ball(r * 0.52, 10, 8), pupilM(), x, y, z + r * 0.6); B.add(ball(r * 0.16, 6, 4), shineM(), x + r * 0.2, y + r * 0.32, z + r * 0.98); };
  const antenna = (x, y, z, len, lean, tip = MAT.gold()) => {
    B.add(new THREE.CylinderGeometry(0.006, 0.009, len, 6).translate(0, len / 2, 0), pupilM(), x, y, z, 0, 0, lean);
    B.add(ball(0.02, 8, 6), tip, x - Math.sin(lean) * len, y + Math.cos(lean) * len, z);
  };
  B.add(ball(0.001), skin);                                          // the skin first: the idle hook rides on its mesh
  if (kind === 'blob') {
    B.add(ball(0.14, 20, 14).scale(1, 0.85, 1), skin, 0, 0.12, 0);
    for (const s of [-1, 1]) { eye(s * 0.055, 0.19, 0.1, 0.042); antenna(s * 0.04, 0.23, -0.01, 0.13, -s * 0.35); B.add(ball(0.04, 10, 6).scale(1.3, 0.5, 1.6), skin, s * 0.07, 0.015, 0.06); }
  } else if (kind === 'beetle') {
    B.add(new THREE.SphereGeometry(0.15, 20, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.75, 1.25), skin, 0, 0.03, 0);
    B.add(bx(0.008, 0.006, 0.36), MAT.gold(), 0, 0.142, 0, -0.12);
    B.add(ball(0.07), pupilM(), 0, 0.07, 0.19);
    for (const s of [-1, 1]) {
      eye(s * 0.035, 0.1, 0.235, 0.026); antenna(s * 0.025, 0.12, 0.22, 0.17, -s * 0.5);
      for (const z of [-0.08, 0, 0.08]) B.add(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 5), pupilM(), s * 0.14, 0.03, z, 0, 0, s * 1.1);
    }
  } else if (kind === 'worm') {
    for (let i = 0; i < 5; i++) { const r = 0.055 + i * 0.006; B.add(ball(r), i % 2 ? MAT.gold() : skin, 0, r, -0.22 + i * 0.095); }
    for (const s of [-1, 1]) { eye(s * 0.03, 0.12, 0.2, 0.026); antenna(s * 0.03, 0.14, 0.17, 0.1, -s * 0.4); }
  } else if (kind === 'snail') {
    B.add(new THREE.CapsuleGeometry(0.045, 0.24, 4, 10).rotateX(PI / 2), skin, 0, 0.045, 0.02);
    B.add(ball(0.11, 18, 12), mat('menShell', { color: '#C9A24A', roughness: 0.3, metalness: 0.4 }), 0, 0.15, -0.05);
    for (const [r, t] of [[0.07, 0.012], [0.035, 0.01]]) for (const s of [-1, 1]) B.add(new THREE.TorusGeometry(r, t, 6, 20).rotateY(PI / 2), skin, s * 0.1, 0.15, -0.05);
    for (const s of [-1, 1]) { B.add(new THREE.CylinderGeometry(0.008, 0.01, 0.13, 6).translate(0, 0.065, 0), skin, s * 0.025, 0.07, 0.15, 0.3, 0, -s * 0.25); eye(s * 0.04, 0.19, 0.19, 0.022); }
  } else if (kind === 'moth') {
    B.add(new THREE.CapsuleGeometry(0.04, 0.14, 4, 10).rotateX(1.2), skin, 0, 0.1, 0);
    for (const s of [-1, 1]) for (const [y, z, a, sc] of [[0.13, -0.01, 0.5, 1], [0.08, -0.07, 1.0, 0.7]]) {
      B.add(ball(1, 14, 6).scale(0.13 * sc, 0.008, 0.07 * sc), mat('menWing', { color: '#E0A85A', roughness: 0.6, side: THREE.DoubleSide }), s * 0.11 * sc, y, z, 0, s * a * 0.4, s * a);
    }
    for (const s of [-1, 1]) { eye(s * 0.03, 0.17, 0.1, 0.03); antenna(s * 0.02, 0.19, 0.09, 0.15, -s * 0.55); }
  } else {                                                          // a frog-ish hopper
    B.add(ball(0.13, 20, 14).scale(1.15, 0.75, 1), skin, 0, 0.1, 0);
    for (const s of [-1, 1]) { B.add(ball(0.055), skin, s * 0.07, 0.17, 0.06); eye(s * 0.07, 0.19, 0.08, 0.04); B.add(ball(0.05, 10, 6).scale(1.4, 0.6, 1.8), skin, s * 0.13, 0.03, -0.02); }
  }
  B.flush(g);
  g.userData.phase = rng(seed)() * 10;
  g.userData.hop = kind === 'hopper' || kind === 'blob';
  return g;
}
let perf = getSetting('performance') === true;
addEventListener('glassbox:settings', () => { perf = getSetting('performance') === true; });
/** Idle: a bob or a hop, a slow look round, a little squash. Runs only while the creature is drawn; held still when calm. */
function idle(g) {
  const y0 = g.position.y, r0 = g.rotation.y, { phase, hop } = g.userData;
  g.children[0].onBeforeRender = () => {
    if (isCalm() || perf) { g.position.y = y0; g.rotation.y = r0; g.scale.setScalar(1); return; }
    const t = performance.now() / 1000 + phase, b = Math.max(0, Math.sin(t * (hop ? 3 : 1.7)));
    g.position.y = y0 + (hop ? b * b * 0.045 : b * 0.01);
    g.rotation.y = r0 + Math.sin(t * 0.43) * 0.55;
    const q = 1 + Math.sin(t * 3.4) * 0.035; g.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
  };
}

/** A creature peeking over a palm pot's rim. The pointer coming onto it sends it down for a moment; hold still until it
    peeks back and click it (a tap catches it at once): the shy-creature secret. */
function shyCreature(g, secret, x, z) {
  const c = creature('blob', '#C98A3A', 99), y0 = 0.47;
  c.scale.setScalar(0.7); c.position.set(x, y0, z); g.add(c);
  let hideUntil = 0, dip = 0, caught = false;
  c.children[0].onBeforeRender = () => {
    const still = isCalm() || perf, want = performance.now() < hideUntil ? 1 : 0;
    dip += (want - dip) * (still ? 1 : want ? 0.35 : 0.06);
    c.position.y = y0 - dip * 0.25;
    c.rotation.y = -PI / 2 + (still ? 0 : Math.sin(performance.now() / 1600) * 0.5);
  };
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), hidden); hit.position.set(x, 0.62, z); g.add(hit);
  secret(hit, 'shy-creature', () => !caught && performance.now() >= hideUntil && (caught = true));
  hit.userData.action.hover = () => { if (!caught) hideUntil = performance.now() + 1800; };
}

/* ---------- A terrarium case on a walnut plinth, front +z in frame Q ---------- */
function terrarium(hall, B, Q, ry, { w, d, gh, critters, seed }) {
  const r = rng(seed), y0 = 0.9, top = y0 + gh, at = (geo, m, x, y, z) => B.add(geo, m, x, y, z, 0, 0, 0, Q);
  at(bx(w + 0.1, 0.1, d + 0.1), MAT.dark(), 0, 0.05, 0);
  at(bx(w, 0.78, d), MAT.walnut(), 0, 0.49, 0);
  at(bx(w + 0.12, 0.03, d + 0.12), MAT.gold(), 0, 0.85, 0);
  at(bx(w + 0.1, 0.05, d + 0.1), MAT.marble(), 0, y0 - 0.025, 0);
  at(bx(0.42, 0.12, 0.02), MAT.gold(), 0, 0.52, d / 2 + 0.01);                       // the brass name plate
  at(bx(w - 0.02, gh, d - 0.02), glassM(), 0, y0 + gh / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(bx(0.04, gh, 0.04), MAT.gold(), sx * (w / 2 - 0.02), y0 + gh / 2, sz * (d / 2 - 0.02));
  at(bx(w + 0.12, 0.12, d + 0.12), MAT.walnut(), 0, top + 0.06, 0);                    // cornice, gilt edge, stepped crest
  at(bx(w + 0.16, 0.03, d + 0.16), MAT.gold(), 0, top + 0.01, 0);
  at(bx(w * 0.55, 0.1, d * 0.55), MAT.walnut(), 0, top + 0.17, 0);
  at(bx(w * 0.55 + 0.03, 0.02, d * 0.55 + 0.03), MAT.gold(), 0, top + 0.22, 0);
  // Inside: a painted jungle, a moss bed, stones, ferns and a toadstool, a lamp under the lid
  at(pl(w - 0.08, gh - 0.05), backM(), 0, y0 + gh / 2, -d / 2 + 0.03);
  at(bx(w - 0.06, 0.08, d - 0.06), mossM(), 0, y0 + 0.04, 0);
  for (let k = 0; k < 4; k++) at(new THREE.DodecahedronGeometry(0.05 + r() * 0.06).scale(1, 0.6, 1), rockM(), (r() - 0.5) * (w - 0.3), y0 + 0.09, -d / 2 + 0.15 + r() * 0.25);
  for (let k = 0; k < 4; k++) fern(B, Q, (k - 1.5) * (w * 0.27) + (r() - 0.5) * 0.15, y0 + 0.08, -d / 2 + 0.18 + r() * 0.2, 0.9 + r() * 0.7, seed * 10 + k);
  const mx = (r() < 0.5 ? -1 : 1) * (w / 2 - 0.2);
  at(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 8), MAT.plaster(), mx, y0 + 0.12, d / 2 - 0.22);
  at(new THREE.SphereGeometry(0.045, 14, 6, 0, PI * 2, 0, PI / 2), capM(), mx, y0 + 0.15, d / 2 - 0.22);
  at(bx(w * 0.62, 0.04, 0.1), MAT.bronze(), 0, top - 0.04, d / 2 - 0.12);
  at(new THREE.CylinderGeometry(0.018, 0.018, w * 0.56, 8).rotateZ(PI / 2), MAT.bulb(), 0, top - 0.08, d / 2 - 0.12);
  critters.forEach(([kind, color, cx, cz], i) => {
    const c = creature(kind, color, seed * 7 + i);
    c.position.copy(new THREE.Vector3(cx, y0 + 0.08, cz).applyMatrix4(Q)); c.rotation.y = ry + (r() - 0.5) * 0.5;
    hall.add(c); idle(c);
  });
  // Click anywhere on the case to go to the game
  const hit = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, top + 0.3, d + 0.1), hidden);
  hit.applyMatrix4(new THREE.Matrix4().makeTranslation(0, (top + 0.3) / 2, 0).premultiply(Q));
  hit.userData.action = enter; hall.add(hit);
}

const CASES = [   // creatures: [kind, colour, x, z] in the case's own frame
  [['blob', '#7E9A2E', 0, 0.12]], [['beetle', '#8A1C2E', 0.1, 0.1]], [['snail', '#B98A6A', -0.1, 0.12]],
  [['worm', '#2B6F8A', 0, 0.05]], [['moth', '#5B2E86', 0, 0.12]], [['hopper', '#3E7A3A', 0.05, 0.12]],
];

export function menagerieHall(hall, secret, museum) {
  const B = batch(), L = batch(), stone = (w, h, d, x, y, z) => B.add(bx(w, h, d, 2), MAT.stone(), x, y, z);

  /* ----- On the rotunda side (always drawn): the door's trim, its engraved name ----- */
  const T = batch(), R = hall.parent;
  for (const s of [-1, 1]) T.add(bx(0.28, D.h, 0.12), MAT.plaster(), s * (D.w + 0.14), D.h / 2, 0.06);
  T.add(new THREE.TorusGeometry(D.w + 0.14, 0.13, 8, 32, PI), MAT.plaster(), 0, D.h, 0.05);
  T.add(new THREE.TorusGeometry(D.w + 0.02, 0.03, 6, 32, PI), MAT.gold(), 0, D.h, 0.13);
  T.add(bx(0.34, 0.48, 0.26), MAT.marble(), 0, D.h + D.w + 0.1, 0.1);
  T.flush(R);
  const name = panel(3.0, 0.28, engraveTexture('The Menagerie', 64), 'menagerieName', { transparent: true, metal: 0.4 });
  name.position.set(0, 4.1, 0.05); delete name.raycast; R.add(name);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(D.w * 2, D.h + D.w), hidden);
  door.position.set(0, (D.h + D.w) / 2, 0.02); R.add(door);
  name.userData.action = door.userData.action = { type: 'stop', id: 'menagerie', tip: WALK };

  /* ----- The passage: stone walls, wainscot and wallpaper, a coffered barrel vault with gilt ribs ----- */
  const pz0 = -0.4, plen = pz0 - M.z0, pzc = (pz0 + M.z0) / 2;
  for (const s of [-1, 1]) {
    stone(0.24, P.spring, plen, s * (P.hw + 0.12), P.spring / 2, pzc);
    B.add(bx(0.05, 1.0, plen), MAT.walnut(), s * (P.hw - 0.02), 0.5, pzc);
    B.add(bx(0.07, 0.05, plen), MAT.gold(), s * (P.hw - 0.03), 1.02, pzc);
    B.add(pl(plen, P.spring - 1.1, 0.9), paperM(), s * (P.hw - 0.005), 1.05 + (P.spring - 1.1) / 2, pzc, 0, -s * PI / 2, 0);
    B.add(bx(0.12, 0.3, 0.08), MAT.gold(), s * (P.hw - 0.06), 2.05, pzc);                // a sconce each side
    B.add(ball(0.08, 12, 8), MAT.bulb(), s * (P.hw - 0.16), 2.28, pzc);
  }
  B.add(uvScale(new THREE.CylinderGeometry(P.hw, P.hw, plen, 24, 1, true, PI / 2, PI), 1, 1).rotateX(PI / 2), insideOf(mat('menVault', { map: vaultTex(), roughness: 0.8 })), 0, P.spring, pzc);
  for (let z = pz0 - 1.1; z > M.z0 + 0.5; z -= 1.6) B.add(new THREE.TorusGeometry(P.hw - 0.02, 0.035, 6, 28, PI), MAT.gold(), 0, P.spring, z);
  B.add(pl(1.0, plen - 0.2).rotateX(-PI / 2), MAT.inlay(peridotM()), 0, 0.004, pzc);

  /* ----- The gallery: stone shell, an arch back to the passage, wainscot, botanical paper, a glasshouse roof ----- */
  const g = new THREE.Group(); hall.add(g);
  const front = archWall(M.hw + 0.24, W, 0.3, P.hw, P.spring); front.position.z = M.z0; g.add(front);
  for (const s of [-1, 1]) stone(0.24, W, LEN + 0.6, s * (M.hw + 0.12), W / 2, ZC);
  stone(M.hw * 2 + 0.48, W, 0.24, 0, W / 2, M.z1 - 0.12);
  B.add(new THREE.TorusGeometry(P.hw + 0.14, 0.13, 8, 32, PI), MAT.plaster(), 0, P.spring, M.z0 - 0.04);
  B.add(new THREE.TorusGeometry(P.hw + 0.02, 0.03, 6, 32, PI), MAT.gold(), 0, P.spring, M.z0 - 0.12);
  const dress = (len, x, z, ry, hp = W - 1.6) => {                     // one wall's dressing, centred at (x, z), facing ry
    const Q = frame(x, z, ry);
    B.add(bx(len, 1.1, 0.05), MAT.walnut(), 0, 0.55, 0.025, 0, 0, 0, Q);
    B.add(bx(len, 0.05, 0.07), MAT.gold(), 0, 1.12, 0.035, 0, 0, 0, Q);
    B.add(pl(len, hp, 0.9), paperM(), 0, 1.15 + hp / 2, 0.006, 0, 0, 0, Q);
    B.add(bx(len, 0.3, 0.22), MAT.plaster(), 0, W - 0.3, 0.11, 0, 0, 0, Q);               // cornice and its gilt line
    B.add(bx(len, 0.04, 0.24), MAT.gold(), 0, W - 0.47, 0.12, 0, 0, 0, Q);
  };
  for (const s of [-1, 1]) dress(LEN, s * M.hw, ZC, -s * PI / 2);
  dress(M.hw * 2, 0, M.z1, 0);
  const fw = M.hw - P.hw - 0.27;                                        // the front wall either side of the arch
  for (const s of [-1, 1]) dress(fw, s * (M.hw - fw / 2), M.z0, PI, W - 1.6);
  const roof = new THREE.Mesh(pl(M.hw * 2, LEN, 2.4).rotateX(PI / 2), glazeM()); roof.position.set(0, W, ZC); roof.raycast = () => {}; g.add(roof);
  for (let z = M.z0 - 1.75; z > M.z1; z -= 3.5) B.add(bx(M.hw * 2, 0.16, 0.12), MAT.iron(), 0, W - 0.08, z);
  B.add(bx(0.12, 0.16, LEN), MAT.iron(), 0, W - 0.08, ZC);
  // A peridot runner down the aisle, edged in gold
  B.add(pl(1.3, LEN - 2.6).rotateX(-PI / 2), MAT.inlay(peridotM()), 0, 0.004, ZC + 0.9);
  for (const s of [-1, 1]) B.add(pl(0.06, LEN - 2.6).rotateX(-PI / 2), MAT.inlay(MAT.gold()), s * 0.71, 0.005, ZC + 0.9);
  // Brass pendant lamps with green glass shades over the aisle
  for (const z of M.cases) {
    B.add(new THREE.CylinderGeometry(0.012, 0.012, W - 3.6, 6), MAT.bronze(), 0, (W + 3.6) / 2, z);
    B.add(new THREE.CylinderGeometry(0.1, 0.3, 0.26, 20, 1, true), MAT.greenGlass(), 0, 3.6, z);
    B.add(new THREE.TorusGeometry(0.3, 0.012, 6, 28).rotateX(PI / 2), MAT.gold(), 0, 3.47, z);
    B.add(ball(0.07, 12, 8), MAT.bulb(), 0, 3.52, z);
  }
  for (const s of [-1, 1]) for (const z of [M.z0 - 0.8, M.z1 + 0.8]) palm(B, s * (M.hw - 0.75), z, 11 + s + z);
  shyCreature(g, secret, M.hw - 0.75 - 0.12, M.z1 + 0.8);

  /* ----- The cases: three down each wall, facing the aisle, and the great case at the end ----- */
  const LM = lightMats();
  M.cases.forEach((z, k) => {
    for (const s of [-1, 1]) {
      const ry = s < 0 ? PI / 2 : -PI / 2, i = k * 2 + (s > 0 ? 1 : 0);
      terrarium(g, B, frame(s * M.cx, z, ry), ry, { w: 1.8, d: 1.1, gh: 1.15, critters: CASES[i], seed: 3 + i });
      L.add(pl(2.6, 2.6).rotateX(-PI / 2), LM.pool, s * (M.cx - 1.3), 0.008, z);
      L.add(pl(2.0, 3.6), LM.wash, s * (M.hw - 0.02), 3.6, z, 0, -s * PI / 2, 0);
    }
  });
  terrarium(g, B, frame(0, M.z1 + 0.85, 0), 0, { w: 3.2, d: 1.2, gh: 1.55, seed: 41,
    critters: [['blob', '#9BB53A', -0.7, 0.15], ['hopper', '#2F6B4A', 0.15, 0.2], ['beetle', '#1F3C86', 0.95, 0.05]] });
  L.add(pl(3.6, 3.0).rotateX(-PI / 2), LM.pool, 0, 0.008, M.z1 + 2.4);
  // The sign over it, lit from within like the cases
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.29), mat('menSign', { map: signTex(), emissive: '#FFFFFF', emissiveMap: signTex(), emissiveIntensity: 0.45, roughness: 0.6 }));
  sign.position.set(0, 3.8, M.z1 + 0.03); sign.userData.action = enter; g.add(sign);
  giltFrame(B, 4.4, 1.29, 0, 3.8, M.z1 + 0.02, null, 0.1);
  L.add(pl(5.2, 3.6), LM.wash, 0, 4.0, M.z1 + 0.01);

  L.flush(hall, { renderOrder: 2 });
  B.flush(hall, { pick: [MAT.stone()] });
  return hall;
}
