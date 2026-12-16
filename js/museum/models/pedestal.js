// Display furniture built from each hall's own materials: pedestals, turntables, glass vitrines and engraved brass plaques.
import { THREE, C, WING, FONT, PI, G, at, rot, MX, rbox, box, cyl, sph, torus, textTexture, wrap, roundRect, mergeStatic } from './kit.js';
import { mat, canvasTexture } from '../scene.js';

// Same jewels and gilt as the halls (craft.js on feat/halls): emerald, sapphire, garnet, amethyst
export const JEWEL = { 1: '#0E5A3D', 2: '#1D2D86', 3: '#7C1D1A', 4: '#5B2E86', 5: '#7A3E12', 6: '#135A5E' };
const GOLD = '#C9A23A';

let marbleCache = null;
function marbleTex() {
  if (marbleCache) return marbleCache;
  marbleCache = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#F4F1EA'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { // soft clouding
      g.fillStyle = `rgba(${200 + Math.random() * 30},${196 + Math.random() * 30},${188 + Math.random() * 30},0.08)`;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 50, 0, PI * 2); g.fill();
    }
    const vein = (alpha, lw) => {
      g.strokeStyle = `rgba(110,104,96,${alpha})`; g.lineWidth = lw;
      g.beginPath(); let x = Math.random() * w, y = -10; g.moveTo(x, y);
      while (y < h + 10) { x += (Math.random() - 0.45) * 26; y += 8 + Math.random() * 18; g.lineTo(x, y); }
      g.stroke();
    };
    g.filter = 'blur(1.2px)';
    for (let i = 0; i < 7; i++) vein(0.18 + Math.random() * 0.2, 1 + Math.random() * 2.5);
    g.filter = 'blur(0.4px)';
    for (let i = 0; i < 10; i++) vein(0.1 + Math.random() * 0.12, 0.6);
    g.filter = 'none';
  });
  marbleCache.wrapS = marbleCache.wrapT = THREE.RepeatWrapping;
  return marbleCache;
}
export const PM = {
  marble: () => mat('p-marble', { color: '#FBF7EF', map: marbleTex(), roughness: 0.22, metalness: 0 }),        // white colonnade marble
  cream: () => mat('p-cream', { color: '#F1E6CF', map: marbleTex(), roughness: 0.3, metalness: 0 }),          // cream stone of the Hall of Machines
  darkMarble: () => mat('p-dmarble', { color: '#4A4743', map: marbleTex(), roughness: 0.2, metalness: 0 }),
  walnut: () => mat('p-walnut', { color: '#5A3824', map: MX.wood().map, roughness: 0.42 }),                   // reading-room shelves and desks
  walnutDark: () => mat('p-walnutd', { color: '#3A2414', map: MX.wood().map, roughness: 0.45 }),
  disc: () => mat('p-disc', { color: '#3E2716', map: MX.wood().map, roughness: 0.75 }),
  gold: () => mat('p-gold', { color: GOLD, metalness: 1, roughness: 0.28 }),                                     // the halls' gilt
  bronze: () => mat('p-bronze', { color: '#6E4B2A', metalness: 0.85, roughness: 0.38 }),
  iron: () => mat('p-iron', { color: '#2C3431', metalness: 0.6, roughness: 0.45 }),                            // the hall's cast-iron columns
  leather: (n) => mat('p-leather' + n, { color: JEWEL[n], roughness: 0.68 }),
  jewel: (n) => mat('p-jewel' + n, { color: JEWEL[n], metalness: 0.45, roughness: 0.22, envMapIntensity: 1.4 }),
  copper: () => mat('p-copper', { color: '#B0643A', metalness: 0.9, roughness: 0.3 }),                          // the Workshop's copper
  amethystGlass: () => mat('p-amglass', { color: '#5B2E86', emissive: '#3A1A5C', emissiveIntensity: 0.35, metalness: 0.2, roughness: 0.06, envMapIntensity: 2 }),
};

/* Each hall's own materials, so its pedestals look built into the room:
   I   Hall of Machines: cream stone in a dark-green cast-iron frame, brass bands and rivets, iron corner columns
   II  Reading Room: walnut like the shelves, sapphire leather inlay framed in brass, drawer pulls
   III Hall of Justice: white colonnade marble, garnet inlay framed in gold, gilt rosettes
   IV  The Lab: dark wood and brass, amethyst glass panels, glowing glass corner tubes
   V   The Workshop: ivory marble on a walnut plinth, topaz leather panels in gilt frames, copper rivets */
const STYLES = {
  1: () => ({ base: PM.iron(), step: PM.cream(), band: PM.iron(), body: PM.cream(), panel: PM.cream(), frame: PM.gold(), cornice: PM.iron(), lip: PM.iron(), cap: PM.cream(), columns: true, rivets: PM.gold() }),
  2: () => ({ base: PM.walnutDark(), step: PM.walnut(), band: PM.gold(), body: PM.walnut(), panel: PM.leather(2), frame: PM.gold(), cornice: PM.walnut(), lip: PM.walnutDark(), cap: PM.walnut(), knobs: PM.gold(), inlay: PM.leather(2) }),
  3: () => ({ base: PM.marble(), step: PM.marble(), band: PM.jewel(3), body: PM.marble(), panel: PM.jewel(3), frame: PM.gold(), cornice: PM.marble(), lip: PM.gold(), cap: PM.marble(), rosettes: PM.gold() }),
  4: () => ({ base: PM.walnutDark(), step: PM.walnutDark(), band: PM.gold(), body: PM.walnutDark(), panel: PM.amethystGlass(), frame: PM.gold(), cornice: PM.walnutDark(), lip: PM.gold(), cap: PM.walnutDark(), tubes: true }),
  5: () => ({ base: PM.walnutDark(), step: PM.walnut(), band: PM.copper(), body: PM.marble(), panel: PM.leather(5), frame: PM.gold(), cornice: PM.walnut(), lip: PM.copper(), cap: PM.marble(), rivets: PM.copper() }),
  6: () => ({ base: PM.iron(), step: PM.walnutDark(), band: PM.iron(), body: PM.walnutDark(), panel: PM.jewel(6), frame: PM.gold(), cornice: PM.iron(), lip: PM.gold(), cap: PM.walnutDark(), rivets: PM.gold() }), // the Undercroft: iron and turquoise
};
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
/** Pedestal in wing n's hall materials: stepped base, shaft with framed panels, cornice top. y = 0 to h. */
export function pedestal(n = 1, h = 1.0) {
  const g = G();
  const S = (STYLES[n] || STYLES[3])();
  g.add(at(rbox(1.14, 0.08, 1.14, 0.012, S.base), 0, 0.04, 0));
  g.add(at(rbox(1.06, 0.06, 1.06, 0.01, S.step), 0, 0.11, 0));
  g.add(at(box(0.98, 0.024, 0.98, S.band), 0, 0.152, 0));
  const shaftH = h - 0.164 - 0.13, y0 = 0.164 + shaftH / 2;
  g.add(at(box(0.92, shaftH, 0.92, S.body), 0, y0, 0));
  const ph = shaftH - 0.12, pw = 0.72;
  for (let k = 0; k < 4; k++) {
    const face = G(); face.rotation.y = (k * PI) / 2;
    face.add(at(box(pw - 0.02, ph - 0.02, 0.008, S.panel), 0, y0, 0.462));
    face.add(at(box(pw, 0.016, 0.014, S.frame), 0, y0 + ph / 2, 0.464), at(box(pw, 0.016, 0.014, S.frame), 0, y0 - ph / 2, 0.464));
    face.add(at(box(0.016, ph, 0.014, S.frame), -pw / 2, y0, 0.464), at(box(0.016, ph, 0.014, S.frame), pw / 2, y0, 0.464));
    if (S.rivets) for (let i = 0; i < 9; i++) for (const yy of [0.152, h - 0.118]) face.add(at(sph(0.008, S.rivets, 8, 6), -0.4 + i * 0.1, yy, 0.49));
    if (S.knobs && k !== 0) face.add(at(sph(0.018, S.knobs, 10, 8), 0, y0 + ph / 2 - 0.06, 0.475)); // desk drawer pulls
    if (S.rosettes) for (const [x, y] of CORNERS) face.add(at(sph(0.014, S.rosettes, 10, 8), (x * (pw - 0.06)) / 2, y0 + (y * (ph - 0.06)) / 2, 0.47));
    g.add(face);
  }
  if (S.columns) for (const [x, z] of CORNERS) { // little cast-iron columns with brass rings, like the hall's
    g.add(at(cyl(0.034, 0.038, shaftH, S.band, 14), x * 0.462, y0, z * 0.462));
    for (const yy of [0.2, y0 - 0.05, y0 + 0.05, h - 0.17]) g.add(at(cyl(0.042, 0.042, 0.016, S.frame, 14), x * 0.462, yy, z * 0.462));
    g.add(at(cyl(0.04, 0.04, 0.084, PM.jewel(1), 14), x * 0.462, y0, z * 0.462)); // emerald band, as on the hall's columns
  }
  if (S.tubes) for (const [x, z] of CORNERS) { // lab: glowing amethyst glass tubes in brass caps
    g.add(at(cyl(0.035, 0.035, 0.03, S.frame, 14), x * 0.47, 0.18, z * 0.47), at(cyl(0.035, 0.035, 0.03, S.frame, 14), x * 0.47, h - 0.145, z * 0.47));
    g.add(at(cyl(0.02, 0.02, shaftH - 0.06, MX.glow(4), 10), x * 0.47, y0, z * 0.47));
  }
  const top = h - 0.13;
  g.add(at(box(0.96, 0.024, 0.96, S.band), 0, top + 0.012, 0));
  g.add(at(rbox(1.02, 0.05, 1.02, 0.01, S.cornice), 0, top + 0.049, 0));
  g.add(at(rbox(1.1, 0.03, 1.1, 0.008, S.lip), 0, top + 0.089, 0));
  g.add(at(rbox(1.06, 0.026, 1.06, 0.008, S.cap), 0, h - 0.013, 0));
  if (S.inlay) g.add(at(box(0.94, 0.003, 0.94, S.inlay), 0, h + 0.0015, 0), at(box(0.96, 0.004, 0.012, S.frame), 0, h + 0.002, 0.474), at(box(0.96, 0.004, 0.012, S.frame), 0, h + 0.002, -0.474));
  return mergeStatic(g);
}

/** The turntable the object rides on, in the hall's materials (y = 0 to 0.022). */
export function turntable(n = 1) {
  const g = G();
  const disc = { 1: PM.iron(), 2: PM.walnut(), 3: PM.marble(), 4: PM.walnutDark(), 5: PM.walnut() }[n] || PM.disc();
  g.add(at(cyl(0.44, 0.44, 0.022, disc, 48), 0, 0.011, 0));
  g.add(at(rot(torus(0.44, 0.008, PM.gold(), 6, 48), PI / 2, 0, 0), 0, 0.016, 0));
  if (n === 1) for (let i = 0; i < 32; i++) { // gear teeth around the iron disc
    const a = (i / 32) * PI * 2, t = box(0.03, 0.018, 0.03, PM.iron());
    t.position.set(Math.cos(a) * 0.455, 0.009, Math.sin(a) * 0.455); t.rotation.y = -a; g.add(t);
  }
  if (n === 2) g.add(at(cyl(0.38, 0.38, 0.004, PM.leather(2), 40), 0, 0.023, 0));
  if (n === 3) g.add(at(rot(torus(0.36, 0.01, PM.jewel(3), 6, 40), PI / 2, 0, 0), 0, 0.022, 0));
  if (n === 4) g.add(at(rot(torus(0.36, 0.01, PM.amethystGlass(), 6, 40), PI / 2, 0, 0), 0, 0.022, 0));
  if (n === 5) g.add(at(rot(torus(0.36, 0.01, PM.copper(), 6, 40), PI / 2, 0, 0), 0, 0.022, 0));
  return mergeStatic(g);
}

/** A brass-framed glass case, w square, ht tall, sitting on y = 0. */
export function vitrine(w, ht) {
  const g = G();
  const b = 0.022, fr = PM.gold();
  const glass = MX.glassFront();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(b, ht, b, fr), (x * w) / 2, ht / 2, (z * w) / 2));
  for (const y of [b / 2, ht - b / 2]) {
    g.add(at(box(w + b, b, b, fr), 0, y, w / 2), at(box(w + b, b, b, fr), 0, y, -w / 2));
    g.add(at(box(b, b, w + b, fr), w / 2, y, 0), at(box(b, b, w + b, fr), -w / 2, y, 0));
  }
  const paneGeo = new THREE.PlaneGeometry(w, ht);
  for (let k = 0; k < 4; k++) {
    const p = new THREE.Mesh(paneGeo, glass); p.renderOrder = 3;
    const a = (k * PI) / 2; p.position.set(Math.sin(a) * w / 2, ht / 2, Math.cos(a) * w / 2); p.rotation.y = a;
    g.add(p);
  }
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(w, w), glass); lid.rotation.x = -PI / 2; lid.position.y = ht; lid.renderOrder = 3; g.add(lid);
  // Crown: a thin brass cap with corner finials
  g.add(at(rbox(w + 0.06, 0.03, w + 0.06, 0.008, fr), 0, ht + 0.015, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(sph(0.022, fr, 12, 8), (x * (w + 0.03)) / 2, ht + 0.045, (z * (w + 0.03)) / 2));
  return mergeStatic(g);
}

/** Engraved brass plaque texture: wing enamel badge, title and hook. */
export function plaqueTexture(room, n) {
  return textTexture(512, 160, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#B8902F'); grd.addColorStop(0.45, '#E9CC74'); grd.addColorStop(0.55, '#D9B653'); grd.addColorStop(1, '#A57E25');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,48,10,0.75)'; g.lineWidth = 3; g.strokeRect(9, 9, w - 18, h - 18);
    g.strokeStyle = 'rgba(255,240,200,0.6)'; g.lineWidth = 1; g.strokeRect(14, 14, w - 28, h - 28);
    // Enamel id badge in the wing's jewel color
    g.fillStyle = JEWEL[n]; roundRect(g, 26, 30, 96, 100, 10); g.fill();
    g.strokeStyle = 'rgba(255,236,180,0.9)'; g.lineWidth = 3; roundRect(g, 30, 34, 88, 92, 8); g.stroke();
    g.fillStyle = '#FFF6DC'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${room.id.length > 3 ? 32 : 38}px ${FONT}`; g.fillText(room.id, 74, 82);
    const engrave = (text, x, y) => {
      g.fillStyle = 'rgba(255,244,205,0.55)'; g.fillText(text, x + 1, y + 1.5);
      g.fillStyle = '#3A2806'; g.fillText(text, x, y);
    };
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = `800 32px ${FONT}`; engrave(room.title, 142, 66);
    g.font = `500 21px ${FONT}`;
    wrap(g, room.hook || '', w - 142 - 30).slice(0, 2).forEach((l, i) => engrave(l, 142, 100 + i * 26));
  });
}
export function plaque(room, n) {
  const g = G();
  const back = { 1: PM.iron(), 2: PM.walnutDark(), 3: PM.jewel(3), 4: PM.amethystGlass() }[n] || PM.walnutDark();
  const face = new THREE.MeshStandardMaterial({ map: plaqueTexture(room, n), metalness: 0.7, roughness: 0.34 });
  g.add(at(rbox(0.66, 0.24, 0.014, 0.008, back), 0, 0, -0.008));
  g.add(rbox(0.6, 0.19, 0.016, 0.006, PM.gold()));
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.18), face), 0, 0, 0.0085));
  for (const [x, y] of [[-0.305, 0.095], [0.305, 0.095], [-0.305, -0.095], [0.305, -0.095]]) g.add(at(sph(0.008, n === 1 ? PM.gold() : PM.bronze(), 8, 6), x, y, 0.0));
  return mergeStatic(g);
}
