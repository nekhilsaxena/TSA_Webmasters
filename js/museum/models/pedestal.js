// Palace display furniture: marble or walnut pedestals with brass trim, glass vitrines and engraved brass plaques.
import { THREE, C, WING, FONT, PI, G, at, rot, MX, rbox, box, cyl, sph, torus, textTexture, wrap, roundRect, mergeStatic } from './kit.js';
import { mat, canvasTexture } from '../scene.js';

export const JEWEL = { 1: '#0E6B45', 2: '#1C3A9E', 3: '#8E1D2C', 4: '#4A2470' }; // emerald, sapphire, garnet, amethyst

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
  marble: () => mat('p-marble', { color: '#FFFFFF', map: marbleTex(), roughness: 0.22, metalness: 0 }),
  darkMarble: () => mat('p-dmarble', { color: '#4A4743', map: marbleTex(), roughness: 0.2, metalness: 0 }),
  walnut: () => mat('p-walnut', { color: '#5A3820', map: MX.wood().map, roughness: 0.4 }),
  disc: () => mat('p-disc', { color: '#3E2716', map: MX.wood().map, roughness: 0.75 }),
  gold: () => mat('p-gold', { color: '#D4AF37', metalness: 0.92, roughness: 0.26 }),
  bronze: () => mat('p-bronze', { color: '#8C6A3F', metalness: 0.88, roughness: 0.34 }),
  iron: () => mat('p-iron', { color: '#34383B', metalness: 0.7, roughness: 0.42 }),
  ironDark: () => mat('p-irond', { color: '#1E2123', metalness: 0.6, roughness: 0.5 }),
  walnutDark: () => mat('p-walnutd', { color: '#3A2414', map: MX.wood().map, roughness: 0.45 }),
  leather: () => mat('p-leather', { color: '#24503A', roughness: 0.7 }),
  jewel: (n) => mat('p-jewel' + n, { color: JEWEL[n], metalness: 0.45, roughness: 0.22, envMapIntensity: 1.4 }),
};

/* Hall styles: iron and brass machines (I), walnut reading desks (II), marble with garnet (III). */
const STYLES = {
  1: () => ({ body: PM.iron(), base: PM.ironDark(), trim: PM.gold(), panel: PM.ironDark(), rivets: PM.gold() }),
  2: () => ({ body: PM.walnut(), base: PM.walnutDark(), trim: PM.gold(), panel: PM.leather(), knobs: PM.gold() }),
  3: () => ({ body: PM.marble(), base: PM.darkMarble(), trim: PM.jewel(3), panel: PM.marble(), line: PM.gold() }),
  4: () => ({ body: PM.walnutDark(), base: PM.ironDark(), trim: PM.gold(), panel: PM.jewel(4), line: PM.gold(), posts: PM.gold() }),
};
/** Pedestal in wing n's hall style: stepped base, shaft with framed panels, cornice top. y = 0 to h. */
export function pedestal(n = 1, h = 1.0) {
  const g = G();
  const S = (STYLES[n] || STYLES[3])();
  g.add(at(rbox(1.14, 0.08, 1.14, 0.012, S.base), 0, 0.04, 0));
  g.add(at(rbox(1.06, 0.06, 1.06, 0.01, S.body), 0, 0.11, 0));
  g.add(at(box(0.98, 0.022, 0.98, S.trim), 0, 0.151, 0));
  const shaftH = h - 0.162 - 0.13, y0 = 0.162 + shaftH / 2;
  g.add(at(box(0.92, shaftH, 0.92, S.body), 0, y0, 0));
  for (let k = 0; k < 4; k++) {
    const face = G(); face.rotation.y = (k * PI) / 2;
    const ph = shaftH - 0.12, pw = 0.72;
    face.add(at(box(pw - 0.02, ph - 0.02, 0.008, S.panel), 0, y0, 0.462));
    face.add(at(box(pw, 0.016, 0.014, S.trim), 0, y0 + ph / 2, 0.464), at(box(pw, 0.016, 0.014, S.trim), 0, y0 - ph / 2, 0.464));
    face.add(at(box(0.016, ph, 0.014, S.trim), -pw / 2, y0, 0.464), at(box(0.016, ph, 0.014, S.trim), pw / 2, y0, 0.464));
    if (S.rivets) { // machine-age rivets around the iron panel
      for (let i = 0; i < 7; i++) for (const yy of [y0 + ph / 2 + 0.03, y0 - ph / 2 - 0.03]) face.add(at(sph(0.009, S.rivets, 8, 6), -0.33 + i * 0.11, yy, 0.462));
      for (const xx of [-0.43, 0.43]) for (let i = 0; i < 4; i++) face.add(at(sph(0.009, S.rivets, 8, 6), xx, y0 - ph / 2 + (i * ph) / 3, 0.462));
    }
    if (S.knobs && k !== 0) face.add(at(sph(0.018, S.knobs, 10, 8), 0, y0 + ph / 2 - 0.06, 0.475)); // desk drawer pulls
    if (S.line) face.add(at(box(pw - 0.08, 0.006, 0.01, S.line), 0, y0 + ph / 2 - 0.04, 0.466), at(box(pw - 0.08, 0.006, 0.01, S.line), 0, y0 - ph / 2 + 0.04, 0.466));
    g.add(face);
  }
  if (S.rivets) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(cyl(0.03, 0.03, shaftH, S.trim, 12), x * 0.46, y0, z * 0.46));
  if (S.posts) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { // lab: glass tubes in brass caps at the corners
    g.add(at(cyl(0.035, 0.035, 0.03, S.posts, 14), x * 0.47, 0.18, z * 0.47), at(cyl(0.035, 0.035, 0.03, S.posts, 14), x * 0.47, h - 0.145, z * 0.47));
    g.add(at(cyl(0.02, 0.02, shaftH - 0.06, MX.glow(4), 10), x * 0.47, y0, z * 0.47));
  }
  const top = h - 0.13;
  g.add(at(box(0.96, 0.024, 0.96, S.trim), 0, top + 0.012, 0));
  g.add(at(rbox(1.02, 0.05, 1.02, 0.01, S.body), 0, top + 0.049, 0));
  g.add(at(rbox(1.1, 0.03, 1.1, 0.008, S.base), 0, top + 0.089, 0));
  g.add(at(rbox(1.06, 0.026, 1.06, 0.008, S.body), 0, h - 0.013, 0));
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
  const face = new THREE.MeshStandardMaterial({ map: plaqueTexture(room, n), metalness: 0.7, roughness: 0.34 });
  g.add(rbox(0.6, 0.19, 0.016, 0.006, PM.gold()));
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.18), face), 0, 0, 0.0085));
  for (const [x, y] of [[-0.28, 0.08], [0.28, 0.08], [-0.28, -0.08], [0.28, -0.08]]) g.add(at(sph(0.006, PM.bronze(), 8, 6), x, y, 0.009));
  return mergeStatic(g);
}
