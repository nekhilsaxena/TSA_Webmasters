// Shared craft for the architecture: canvas textures (marble, walnut, damask, coffers, book spines),
// the shared palace materials, a batcher that merges static parts per material, and small builders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, NUMERAL, FONT, mat, wrapText, drawMarble, stoneM } from './scene.js';

export const PI = Math.PI;
export const JEWEL = { 1: '#0E5A3D', 2: '#1D2D86', 3: '#7C1D1A', 4: '#5B2E86', 5: '#7A3E12', 6: '#135A5E' };    // emerald, sapphire, garnet, amethyst, topaz copper, turquoise
export const JEWEL_HI = { 1: '#4DB089', 2: '#6F86E6', 3: '#E06A5A', 4: '#9B6FC6', 5: '#D9925A', 6: '#5FBDB6' };
export const GOLD = '#C9A23A';
export const noop = () => {};
const ANISO = 4;
export const fontsReady = Promise.race([
  Promise.all(['400 40px', '500 40px', '600 40px', '700 40px', '800 80px', '900 80px'].map((f) => document.fonts?.load(`${f} "Libre Franklin"`))),
  new Promise((r) => setTimeout(r, 3000)),
]).catch(() => {});

/* ---------- Textures ---------- */
export function tex(w, h, draw, { text = false, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const paint = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  paint();
  if (text) fontsReady.then(paint);
  return t;
}
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const once = (fn) => { let v; return () => (v ??= fn()); };
export function goldFill(g, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#F3D98B'); gr.addColorStop(0.5, '#C9A23A'); gr.addColorStop(1, '#8E6B1F');
  return gr;
}
const marbleTex = once(() => tex(512, 512, (g, w) => drawMarble(g, 0, 0, w, w, { seed: 3, veins: 7 }), { repeat: true }));
const walnutTex = once(() => tex(512, 512, (g, w, h) => {
  const r = rng(17);
  g.fillStyle = '#3A2315'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) {
    const y = r() * h, a = 0.05 + r() * 0.12, dark = r() < 0.6;
    g.strokeStyle = dark ? `rgba(30,16,8,${a})` : `rgba(140,96,60,${a})`; g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.012 + i) * 5 + (r() - 0.5) * 2);
    g.stroke();
  }
}, { repeat: true }));
const damaskTex = {};
export function damask(n) {
  return (damaskTex[n] ??= tex(512, 512, (g, w) => {
    g.fillStyle = JEWEL[n]; g.fillRect(0, 0, w, w);
    const hi = 'rgba(255,240,200,0.10)', s = w / 2;
    g.strokeStyle = hi; g.fillStyle = hi; g.lineWidth = 4;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const cx = i * s + s / 2, cy = j * s + s / 2;
      g.beginPath(); g.moveTo(cx, cy - s / 2); g.lineTo(cx + s / 2, cy); g.lineTo(cx, cy + s / 2); g.lineTo(cx - s / 2, cy); g.closePath(); g.stroke();
      for (let k = 0; k < 4; k++) { const a = (k * PI) / 2; g.beginPath(); g.ellipse(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 30, 16, a, 0, PI * 2); g.fill(); }
      g.beginPath(); g.arc(cx, cy, 14, 0, PI * 2); g.fill();
      for (const [dx, dy] of [[0, -s / 2], [s / 2, 0], [0, s / 2], [-s / 2, 0]]) { g.beginPath(); g.arc(cx + dx, cy + dy, 9, 0, PI * 2); g.fill(); }
    }
  }, { repeat: true }));
}
/** Coffers: cols x rows of stepped, shaded recesses with a gilt boss. */
export function cofferTex(cols, rows, w, h, { inner = '#7D6849', frame = '#B39C76', rosette = GOLD, top = 0, bottom = 0, skip = [] } = {}) {
  return tex(w, h, (g) => {
    g.fillStyle = frame; g.fillRect(0, 0, w, h);
    const y0 = top * h, y1 = h - bottom * h, cw = w / cols, chh = (y1 - y0) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (skip.includes(i)) continue;
      const x = i * cw, y = y0 + j * chh;
      for (const [k, dark, light] of [[0.1, '#8C7752', '#C7B18A'], [0.2, '#756141', '#AE9872'], [0.3, inner, inner]]) {
        const ix = x + cw * k, iy = y + chh * k, iw = cw * (1 - 2 * k), ih = chh * (1 - 2 * k);
        g.fillStyle = dark; g.fillRect(ix, iy, iw, ih);
        g.fillStyle = light; g.beginPath(); g.moveTo(ix + iw, iy + ih); g.lineTo(ix, iy + ih); g.lineTo(ix + iw * 0.12, iy + ih * 0.88); g.lineTo(ix + iw * 0.88, iy + ih * 0.88); g.lineTo(ix + iw * 0.88, iy + ih * 0.12); g.lineTo(ix + iw, iy); g.closePath(); g.fill();
      }
      g.fillStyle = rosette; g.beginPath(); g.arc(x + cw / 2, y + chh / 2, Math.min(cw, chh) * 0.09, 0, PI * 2); g.fill();
    }
    if (top) { g.fillStyle = '#A89170'; g.fillRect(0, 0, w, y0); g.fillStyle = GOLD; g.fillRect(0, y0 - 6, w, 4); }
    if (bottom) { g.fillStyle = '#A89170'; g.fillRect(0, y1, w, h - y1); g.fillStyle = GOLD; g.fillRect(0, y1 + 2, w, 4); }
  }, { repeat: true });
}
/** Leather-bound books on shelves: one 2 m wide, 1.5 m tall bay per repeat. */
export const booksTex = once(() => tex(512, 384, (g, w, h) => {
  const r = rng(23), shelf = h / 4;
  g.fillStyle = '#3A2416'; g.fillRect(0, 0, w, h);
  const hues = ['#5C1E1A', '#1F3D2C', '#24315E', '#6B4A22', '#3E2A1E', '#7A5A2A', '#2C2C2C', '#5A3A5A'];
  for (let s = 0; s < 4; s++) {
    let x = 4; const base = (s + 1) * shelf - 8;
    while (x < w - 6) {
      const bw = 6 + r() * 12, bh = shelf * (0.62 + r() * 0.3);
      g.fillStyle = hues[Math.floor(r() * hues.length)]; g.fillRect(x, base - bh, bw, bh);
      g.fillStyle = 'rgba(232,200,120,0.55)'; g.fillRect(x + 1, base - bh * 0.82, bw - 2, 2); g.fillRect(x + 1, base - bh * 0.3, bw - 2, 2);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + bw - 2, base - bh, 2, bh);
      x += bw + (r() < 0.08 ? 10 : 0.5);
    }
    g.fillStyle = '#5A3A22'; g.fillRect(0, base, w, 8); g.fillStyle = 'rgba(201,162,58,0.6)'; g.fillRect(0, base, w, 2);
  }
  g.fillStyle = '#4A2E1E'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
}, { repeat: true }));

/* ---------- Materials (shared through scene.js's cache) ---------- */
const inlays = new Map();
export const MAT = {
  gold: () => mat('gilt', { color: GOLD, metalness: 1, roughness: 0.28 }),
  goldDS: () => mat('giltDS', { color: GOLD, metalness: 1, roughness: 0.28, side: THREE.DoubleSide }),
  walnutDS: () => mat('walnutDS', { color: '#FFFFFF', map: walnutTex(), roughness: 0.36, envMapIntensity: 0.8, side: THREE.DoubleSide }),
  bronze: () => mat('bronze', { color: '#6E4B2A', metalness: 0.85, roughness: 0.38 }),
  iron: () => mat('castIron', { color: '#2C3431', metalness: 0.6, roughness: 0.45 }),
  walnut: () => mat('walnut', { color: '#FFFFFF', map: walnutTex(), roughness: 0.36, envMapIntensity: 0.8 }),
  marble: () => mat('marbleIvory', { color: '#F4ECDD', map: marbleTex(), roughness: 0.18, envMapIntensity: 0.85 }),
  dark: () => mat('marbleDark', { color: '#26221E', roughness: 0.18 }),
  plaster: () => mat('plaster', { color: '#D6C3A0', roughness: 0.85 }),
  plasterDS: () => mat('plasterDS', { color: '#D3C09D', roughness: 0.85, side: THREE.DoubleSide }),
  stone: () => stoneM(),
  velvet: (n) => mat('velvet' + n, { physical: true, color: JEWEL[n], roughness: 0.8, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(JEWEL_HI[n]) }),
  jewelStone: (n) => mat('jewelStone' + n, { color: JEWEL[n], roughness: 0.18 }),
  damask: (n) => mat('damask' + n, { color: '#FFFFFF', map: damask(n), roughness: 0.82 }),
  bulb: () => mat('bulb', { color: '#FFE7B5', emissive: '#FFD08A', emissiveIntensity: 4.5, roughness: 0.3 }),            // blooms
  greenGlass: () => mat('greenShade', { color: '#1F6B3A', emissive: '#2E9A52', emissiveIntensity: 1.1, roughness: 0.2, side: THREE.DoubleSide }),
  /** A floor inlay or decal: the same material pulled toward the camera, so it never fights the floor under it. */
  inlay: (m) => inlays.get(m) || inlays.set(m, Object.assign(m.clone(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })).get(m),
  glow: () => mat('windowGlow', { color: '#FFF6E2', emissive: '#FFE2B0', emissiveIntensity: 2.4, roughness: 0.6 }),
};

/* ---------- Geometry helpers ---------- */
/** Box with UVs in meters, so wood and marble keep their scale on every face. */
export function bx(w, h, d, tile = 1.5) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const f = dims[Math.floor(i / 4)]; uv.setXY(i, (uv.getX(i) * f[0]) / tile, (uv.getY(i) * f[1]) / tile); }
  return g;
}
export function pl(w, h, tile = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  if (tile) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile); }
  return g;
}
/** Scale a geometry's UVs (cylinders and lathes, to keep textures in meters). */
export function uvScale(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
/** Matrix for a frame of reference: rotation about y, then position. */
export const frame = (x, z, ry, y = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
/** Collects transformed geometry per material and merges each material into one mesh. */
export function batch() {
  const parts = new Map();
  const o = new THREE.Object3D();
  const api = {
    add(geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = null) {
      o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.set(1, 1, 1); o.updateMatrix();
      const mx = parent ? parent.clone().multiply(o.matrix) : o.matrix;
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(mx);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!parts.has(m)) parts.set(m, []);
      parts.get(m).push(g);
      return api;
    },
    flush(parent, { renderOrder = 0, pick = false } = {}) {
      for (const [m, list] of parts) {
        const mesh = new THREE.Mesh(mergeGeometries(list), m);
        if (!(pick === true || (Array.isArray(pick) && pick.includes(m)))) mesh.raycast = noop; // walls stay solid to clicks
        mesh.renderOrder = renderOrder;
        parent.add(mesh);
        list.forEach((g) => g.dispose());
      }
      parts.clear();
      return parent;
    },
  };
  return api;
}
/** Gilt frame around a w x h rectangle centred at (x, y) on a plane facing +z. */
export function giltFrame(B, w, h, x, y, z, P, t = 0.08) {
  const g = MAT.gold();
  B.add(bx(w + t * 2, t, 0.05), g, x, y + h / 2 + t / 2, z, 0, 0, 0, P);
  B.add(bx(w + t * 2, t, 0.05), g, x, y - h / 2 - t / 2, z, 0, 0, 0, P);
  B.add(bx(t, h, 0.05), g, x - w / 2 - t / 2, y, z, 0, 0, 0, P);
  B.add(bx(t, h, 0.05), g, x + w / 2 + t / 2, y, z, 0, 0, 0, P);
}
export function flutedShaft(rb, rt, h, flutes = 16) {
  const g = new THREE.CylinderGeometry(rt, rb, h, flutes * 3, 1, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 - 0.07 * Math.pow(Math.abs(Math.sin((a * flutes) / 2)), 0.6);
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  g.computeVertexNormals();
  return g;
}
export function ringRect(ri, ro, y0, y1, seg = 64) {
  return new THREE.LatheGeometry([new THREE.Vector2(ri, y0), new THREE.Vector2(ro, y0), new THREE.Vector2(ro, y1), new THREE.Vector2(ri, y1), new THREE.Vector2(ri, y0)], seg);
}
/** A classical column: dark plinth, marble torus base, fluted shaft, gilt necking, capital and abacus. */
export function column(B, x, z, h, r, { shaftM = MAT.marble(), ry = 0, P = null } = {}) {
  const shaft = flutedShaft(r, r * 0.9, h - 0.9);
  B.add(bx(r * 2.7, 0.22, r * 2.7), MAT.dark(), x, 0.11, z, 0, ry, 0, P);
  B.add(new THREE.TorusGeometry(r * 1.15, r * 0.22, 8, 24).rotateX(PI / 2), MAT.marble(), x, 0.3, z, 0, 0, 0, P);
  B.add(new THREE.TorusGeometry(r * 1.03, r * 0.15, 8, 24).rotateX(PI / 2), MAT.marble(), x, 0.42, z, 0, 0, 0, P);
  B.add(shaft, shaftM, x, 0.45 + (h - 0.9) / 2, z, 0, 0, 0, P);
  B.add(new THREE.TorusGeometry(r * 0.94, r * 0.1, 6, 24).rotateX(PI / 2), MAT.gold(), x, h - 0.42, z, 0, 0, 0, P);
  B.add(new THREE.CylinderGeometry(r * 1.42, r * 0.92, 0.28, 24), MAT.plaster(), x, h - 0.26, z, 0, 0, 0, P);
  B.add(bx(r * 3.0, 0.14, r * 3.0), MAT.plaster(), x, h - 0.05, z, 0, ry, 0, P);
}
export function rope(B, a, b, y, sag, m, P = null) {
  const mid = new THREE.Vector3((a.x + b.x) / 2, y - sag * 2, (a.z + b.z) / 2);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a.x, y, a.z), mid, new THREE.Vector3(b.x, y, b.z));
  B.add(new THREE.TubeGeometry(curve, 16, 0.028, 6), m, 0, 0, 0, 0, 0, 0, P);
}
export function stanchion(B, x, z, P = null) {
  B.add(new THREE.CylinderGeometry(0.15, 0.18, 0.04, 16), MAT.gold(), x, 0.02, z, 0, 0, 0, P);
  B.add(new THREE.CylinderGeometry(0.025, 0.03, 0.9, 10), MAT.gold(), x, 0.47, z, 0, 0, 0, P);
  B.add(new THREE.SphereGeometry(0.05, 12, 8), MAT.gold(), x, 0.95, z, 0, 0, 0, P);
}
/** A green-shaded reading lamp standing on a desk top at height y. */
export function readingLamp(B, x, y, z, ry = 0, P = null) {
  B.add(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 14), MAT.bronze(), x, y + 0.01, z, 0, ry, 0, P);
  B.add(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), MAT.bronze(), x, y + 0.18, z, 0, ry, 0, P);
  B.add(new THREE.CylinderGeometry(0.05, 0.14, 0.1, 16, 1, true), MAT.greenGlass(), x, y + 0.38, z, 0, ry, 0, P);
  B.add(new THREE.SphereGeometry(0.035, 8, 6), MAT.bulb(), x, y + 0.34, z, 0, ry, 0, P);
}
export const URN = [[0, 0], [0.17, 0], [0.17, 0.05], [0.1, 0.09], [0.09, 0.16], [0.2, 0.3], [0.27, 0.48], [0.25, 0.64], [0.14, 0.8], [0.11, 0.9], [0.19, 0.96], [0.19, 1.0], [0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
/** An urn on a marble pedestal. */
export function urn(B, x, z, P = null) {
  B.add(bx(0.62, 0.1, 0.62), MAT.dark(), x, 0.05, z, 0, 0, 0, P);
  B.add(bx(0.5, 0.95, 0.5), MAT.marble(), x, 0.575, z, 0, 0, 0, P);
  B.add(bx(0.62, 0.08, 0.62), MAT.dark(), x, 1.09, z, 0, 0, 0, P);
  B.add(new THREE.LatheGeometry(URN, 24).scale(1.15, 1.15, 1.15), MAT.bronze(), x, 1.13, z, 0, 0, 0, P);
}
/** A sign stand: two brass posts on a dark base, for signs that hang away from a wall. */
export function signStand(B, x, z, ry, P = null) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-0.62, 0.62]) {
    const px = x + c * e, pz = z - s * e;
    B.add(new THREE.CylinderGeometry(0.018, 0.022, 2.15, 8), MAT.gold(), px, 1.075, pz, 0, 0, 0, P);
    B.add(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 14), MAT.dark(), px, 0.02, pz, 0, 0, 0, P);
  }
}

/* ---------- Light: pools on the floor, scallops on walls (additive planes, no real lights) ---------- */
export const lightMats = once(() => {
  const pool = tex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,214,150,0.85)'); r.addColorStop(0.45, 'rgba(255,200,130,0.42)');
    r.addColorStop(0.8, 'rgba(255,190,120,0.1)'); r.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  const wash = tex(256, 512, (g, w, h) => {
    g.save(); g.translate(w / 2, h * 0.04); g.scale(1, 2.1);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
    r.addColorStop(0, 'rgba(255,222,170,0.95)'); r.addColorStop(0.5, 'rgba(255,205,140,0.45)');
    r.addColorStop(0.85, 'rgba(255,195,125,0.08)'); r.addColorStop(1, 'rgba(255,195,125,0)');
    g.fillStyle = r; g.fillRect(-w, -h, w * 2, h * 2); g.restore();
  });
  const common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  return {
    pool: new THREE.MeshBasicMaterial({ ...common, map: pool, opacity: 0.4 }),
    wash: new THREE.MeshBasicMaterial({ ...common, map: wash, opacity: 0.32 }),
  };
});

/* ---------- Text panels ---------- */
export function introTexture(wing, title, note = `${wing.rooms.length} rooms and one escape room`) {
  const n = wing.n;
  return tex(1024, 820, (g, w) => {
    g.fillStyle = '#F1E8D6'; g.fillRect(0, 0, w, 820);
    g.strokeStyle = 'rgba(140,110,60,0.5)'; g.lineWidth = 3; g.strokeRect(28, 28, w - 56, 820 - 56);
    g.fillStyle = JEWEL[n]; g.fillRect(70, 70, 190, 190);
    g.fillStyle = goldFill(g, 90, 240); g.font = `900 ${n === 3 ? 100 : 124}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(NUMERAL[n], 165, 210);
    g.textAlign = 'left'; g.fillStyle = '#5A4A32'; g.font = `600 38px ${FONT}`;
    g.fillText(`Wing ${NUMERAL[n]}, ${title}`, 300, 128);
    g.fillStyle = '#1C1712'; g.font = `800 ${wing.name.length > 14 ? 76 : 86}px ${FONT}`;
    g.fillText(wing.name, 296, 228);
    g.fillStyle = GOLD; g.fillRect(70, 310, 150, 8);
    g.fillStyle = '#2B241B'; g.font = `400 44px ${FONT}`;
    const lines = wrapText(g, wing.intro, 870).slice(0, 6);
    lines.forEach((l, i) => g.fillText(l, 70, 400 + i * 64));
    g.fillStyle = '#7A6748'; g.font = `500 32px ${FONT}`;
    g.fillText(note, 70, 400 + lines.length * 64 + 44);
  }, { text: true });
}
export function roundelTexture(n) {
  return tex(256, 256, (g, w) => {
    g.fillStyle = goldFill(g, 0, w); g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, PI * 2); g.fill();
    g.fillStyle = JEWEL[n]; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 18, 0, PI * 2); g.fill();
    g.fillStyle = goldFill(g, 60, 200); g.font = `900 ${n === 3 ? 92 : 116}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(NUMERAL[n], w / 2, w / 2 + 6);
  }, { text: true });
}
export function engraveTexture(text, size = 60) {
  return tex(1024, 96, (g, w, h) => {
    g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    try { g.letterSpacing = '6px'; } catch { /* older canvas */ }
    g.fillStyle = 'rgba(40,28,16,0.45)'; g.fillText(text, w / 2 + 2, h / 2 + 4);
    g.fillStyle = goldFill(g, 20, 76); g.fillText(text, w / 2, h / 2 + 2);
  }, { text: true });
}
export function bannerTexture(wing) {
  const n = wing.n;
  return tex(512, 1024, (g, w, h) => {
    g.fillStyle = JEWEL[n];
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.9); g.lineTo(w / 2, h); g.lineTo(0, h * 0.9); g.closePath(); g.fill();
    g.save(); g.clip(); g.globalAlpha = 0.9; g.drawImage(damask(n).image, 0, 0, w, w); g.drawImage(damask(n).image, 0, w, w, w); g.restore();
    g.strokeStyle = goldFill(g, 0, h); g.lineWidth = 10;
    g.beginPath(); g.moveTo(26, 22); g.lineTo(w - 26, 22); g.lineTo(w - 26, h * 0.885); g.lineTo(w / 2, h * 0.97); g.lineTo(26, h * 0.885); g.closePath(); g.stroke();
    g.fillStyle = goldFill(g, 120, 400); g.font = `900 ${n === 3 ? 190 : 240}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(NUMERAL[n], w / 2, 360);
    g.fillStyle = '#F1E3BE'; g.font = `600 40px ${FONT}`; g.fillText(`Wing ${NUMERAL[n]}`, w / 2, 470);
    g.font = `800 56px ${FONT}`;
    wrapText(g, wing.name, w - 100).forEach((l, i) => g.fillText(l, w / 2, 560 + i * 66));
  }, { text: true });
}
/** A flat text or picture panel that is lit like the wall it hangs on. */
export function panel(w, h, map, key, { transparent = false, metal = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(key, { map, transparent, roughness: 0.6, metalness: metal }));
  m.raycast = noop;
  return m;
}
export { C };
const insideCache = new Map();
/** The same material seen from inside a cylinder, sphere or lathe (back faces). */
export function insideOf(m) {
  if (!insideCache.has(m)) { const c = m.clone(); c.side = THREE.BackSide; insideCache.set(m, c); }
  return insideCache.get(m);
}
/** Place a part on a circle (theta 0 = +z, as three.js cylinders), its +z facing the centre. */
export function polar(B, geo, m, r, theta, y, cx = 0, cz = 0) {
  B.add(geo, m, cx + Math.sin(theta) * r, y, cz + Math.cos(theta) * r, 0, theta + PI, 0);
}
/** A gear outline, extruded: n teeth, outer radius r. */
export function gearGeo(r, n, depth = 0.08) {
  const s = new THREE.Shape(), ri = r * 0.86;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * PI * 2, a1 = ((i + 0.25) / n) * PI * 2, a2 = ((i + 0.5) / n) * PI * 2, a3 = ((i + 0.75) / n) * PI * 2;
    const p = (a, rr) => [Math.cos(a) * rr, Math.sin(a) * rr];
    i ? s.lineTo(...p(a0, ri)) : s.moveTo(...p(a0, ri));
    s.lineTo(...p(a1, r)); s.lineTo(...p(a2, r)); s.lineTo(...p(a3, ri));
  }
  s.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.22, 0, PI * 2, true); s.holes.push(hole);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2, w = new THREE.Path();
    w.absarc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.17, 0, PI * 2, true); s.holes.push(w);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
}
