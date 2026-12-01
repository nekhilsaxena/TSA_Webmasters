// Palace display furniture: marble or walnut pedestals with brass trim, glass vitrines and engraved brass plaques.
import { THREE, C, FONT, PI, G, at, rot, MX, rbox, box, cyl, sph, torus, textTexture, wrap, roundRect, mergeStatic } from './kit.js';
import { mat, canvasTexture } from '../scene.js';

export const JEWEL = { 1: '#0E6B45', 2: '#1C3A9E', 3: '#8E1D2C' }; // emerald, sapphire, garnet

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
  jewel: (n) => mat('p-jewel' + n, { color: JEWEL[n], metalness: 0.45, roughness: 0.22, envMapIntensity: 1.4 }),
};

/** Stepped base, shaft, cornice top. Sits on y = 0, top at y = h. */
export function pedestal(kind, h = 1.0, n = 1) {
  const g = G();
  const body = kind === 'walnut' ? PM.walnut() : PM.marble();
  const trim = kind === 'walnut' ? PM.gold() : PM.bronze();
  const dark = PM.darkMarble();
  g.add(at(rbox(1.14, 0.08, 1.14, 0.012, dark), 0, 0.04, 0));
  g.add(at(rbox(1.06, 0.06, 1.06, 0.01, body), 0, 0.11, 0));
  g.add(at(box(0.98, 0.022, 0.98, trim), 0, 0.151, 0));
  const shaftH = h - 0.162 - 0.13;
  g.add(at(box(0.92, shaftH, 0.92, body), 0, 0.162 + shaftH / 2, 0));
  // Recessed panel moldings on all four faces
  for (let k = 0; k < 4; k++) {
    const face = G(); face.rotation.y = (k * PI) / 2;
    const ph = shaftH - 0.12, pw = 0.72, y0 = 0.162 + shaftH / 2;
    face.add(at(box(pw, 0.014, 0.012, trim), 0, y0 + ph / 2, 0.462), at(box(pw, 0.014, 0.012, trim), 0, y0 - ph / 2, 0.462));
    face.add(at(box(0.014, ph, 0.012, trim), -pw / 2, y0, 0.462), at(box(0.014, ph, 0.012, trim), pw / 2, y0, 0.462));
    g.add(face);
  }
  const top = h - 0.13;
  g.add(at(box(0.96, 0.024, 0.96, trim), 0, top + 0.012, 0));
  g.add(at(rbox(1.02, 0.05, 1.02, 0.01, body), 0, top + 0.049, 0));
  g.add(at(rbox(1.1, 0.03, 1.1, 0.008, dark), 0, top + 0.089, 0));
  g.add(at(rbox(1.06, 0.026, 1.06, 0.008, body), 0, h - 0.013, 0));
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
