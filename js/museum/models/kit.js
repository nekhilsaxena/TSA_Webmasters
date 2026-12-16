// Shared parts for the exhibit models: materials, rounded shapes, tubes and text textures.
// Every model is built in meters, sitting on y = 0 (the plinth top), front facing +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, mat, canvasTexture, FONT } from '../scene.js';

export { THREE, C, FONT };
/** Wing colors, with The Lab (4, amethyst) added until scene.js defines it. */
export const WING = { 4: '#5B2E86', ...C.wing };
export const PI = Math.PI;
export const G = () => new THREE.Group();
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function at(o, x, y, z) { o.position.set(x, y, z); return o; }
export function rot(o, x, y, z) { o.rotation.set(x, y, z); return o; }

/* ---------- Materials (cached, so every exhibit shares them) ---------- */
export const MX = {
  brass: () => mat('x-brass', { color: '#C9A23A', metalness: 0.9, roughness: 0.3 }),
  darkBrass: () => mat('x-dbrass', { color: '#8E6B24', metalness: 0.9, roughness: 0.4 }),
  chrome: () => mat('x-chrome', { color: '#E4E4E4', metalness: 1, roughness: 0.16 }),
  steel: () => mat('x-steel', { color: '#9DA3A8', metalness: 0.85, roughness: 0.38 }),
  ink: () => mat('x-ink', { color: C.ink, roughness: 0.45 }),
  inkGloss: () => mat('x-inkg', { color: '#1A1A1A', roughness: 0.18, metalness: 0.2 }),
  paper: () => mat('x-paper', { color: '#F8F4EA', roughness: 0.95 }),
  white: () => mat('x-white', { color: '#FFFFFF', roughness: 0.5 }),
  stone: () => mat('x-stone', { color: C.stone, roughness: 0.85 }),
  wood: () => mat('x-wood', { color: '#B5834F', roughness: 0.62, map: woodTex() }),
  darkWood: () => mat('x-dwood', { color: '#6B4428', roughness: 0.55, map: woodTex() }),
  plastic: (hex) => mat('x-pl' + hex, { color: hex, roughness: 0.22, metalness: 0 }),
  matte: (hex, r = 0.7) => mat('x-m' + hex + r, { color: hex, roughness: r }),
  glass: () => mat('x-glass', { color: '#DDEFF3', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.16, envMapIntensity: 2.6, depthWrite: false, side: THREE.DoubleSide }),
  glassFront: () => mat('x-glassF', { color: '#DDEFF3', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.2, envMapIntensity: 2.6, depthWrite: false }),
  // A tall pane in front of a dark coloured panel: a slate tint (a pale one, spotlit, veils the colour grey) and a clear reflection
  glassCase: () => mat('x-glassC', { color: '#3A4652', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.1, envMapIntensity: 2, depthWrite: false }),
  glassDrop: () => mat('x-drop', { color: '#4E9BE6', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.5, envMapIntensity: 2.6, depthWrite: false }),
  halo: (hex) => mat('x-halo' + hex, { color: hex, emissive: hex, emissiveIntensity: 1, transparent: true, opacity: 0.3, depthWrite: false }),
  glow: (n) => mat('x-glow' + n, { color: WING[n], emissive: WING[n], emissiveIntensity: 0.9, roughness: 0.35 }),
  softGlow: (n) => mat('x-sglow' + n, { color: WING[n], emissive: WING[n], emissiveIntensity: 0.45, roughness: 0.4 }),
  lamp: () => mat('x-lamp', { color: '#FFE9B0', emissive: '#FFC94D', emissiveIntensity: 1.4, roughness: 0.3 }),
  wingMetal: (n) => mat('x-wm' + n, { color: WING[n], metalness: 0.55, roughness: 0.32 }),
  wingMatte: (n) => mat('x-wmat' + n, { color: WING[n], roughness: 0.6 }),
  felt: (n) => mat('x-felt' + n, { color: WING[n], roughness: 0.95 }),
};

/** A solid part: one a Blender model can stand in for (kit or palace material; not glass, glow, halo or lamp, not a drawn texture). */
export const isSolid = (m) => /^[xp]-/.test(m?.name || '') && !/^(x-(glass|drop|halo|glow|sglow|lamp)|p-amglass)/.test(m.name);

/** The solid meshes anywhere under root, leaving out the subtree `skip` (a part that moves). */
export function solidParts(root, skip) {
  const out = [];
  root.traverse((o) => {
    let p = o;
    while (p && p !== skip) p = p.parent;
    if (!p && o.isMesh && isSolid(o.material)) out.push(o);
  });
  return out;
}

let woodCache = null;
function woodTex() {
  if (woodCache) return woodCache;
  woodCache = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const y = Math.random() * h, a = 0.05 + Math.random() * 0.12;
      g.strokeStyle = `rgba(90,55,25,${a})`; g.lineWidth = 1 + Math.random() * 3;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4);
      g.stroke();
    }
  });
  woodCache.wrapS = woodCache.wrapT = THREE.RepeatWrapping;
  return woodCache;
}

/* ---------- Geometry helpers ---------- */
const geoCache = new Map();
function cached(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

export function rbox(w, h, d, r, m, seg = 3) {
  const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  return new THREE.Mesh(cached(`rb${w}|${h}|${d}|${rr}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, rr)), m);
}
export function box(w, h, d, m) { return new THREE.Mesh(cached(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), m); }
export function cyl(rt, rb, h, m, seg = 20) { return new THREE.Mesh(cached(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m); }
export function sph(r, m, ws = 20, hs = 14) { return new THREE.Mesh(cached(`s${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs)), m); }
export function torus(r, t, m, rs = 10, ts = 32, arc = PI * 2) { return new THREE.Mesh(cached(`t${r}|${t}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc)), m); }
/** Lathe from [[r, y], ...] points. */
export function lathe(pts, m, seg = 28) { return new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m); }
/** A tube through points (smooth). */
export function tube(points, r, m, seg = 24, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, false), m);
}
/** A straight rod between two points. */
export function rod(a, b, r, m, seg = 10) {
  const A = a.isVector3 ? a : V(...a), B = b.isVector3 ? b : V(...b);
  const d = new THREE.Vector3().subVectors(B, A);
  const o = cyl(r, r, d.length(), m, seg);
  o.position.copy(A).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return o;
}
/** Extrude a THREE.Shape with a soft bevel. */
export function extrude(shape, depth, m, bevel = 0.006, curveSeg = 16) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: curveSeg });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, m);
}
/** Rectangle outline shape (picture frame) with the opening as a hole. */
export function frameShape(w, h, b) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 - b, -h / 2 - b); s.lineTo(w / 2 + b, -h / 2 - b); s.lineTo(w / 2 + b, h / 2 + b); s.lineTo(-w / 2 - b, h / 2 + b); s.lineTo(-w / 2 - b, -h / 2 - b);
  const hole = new THREE.Path();
  hole.moveTo(-w / 2, -h / 2); hole.lineTo(-w / 2, h / 2); hole.lineTo(w / 2, h / 2); hole.lineTo(w / 2, -h / 2); hole.lineTo(-w / 2, -h / 2);
  s.holes.push(hole);
  return s;
}
/** A beveled picture frame with an optional picture plane. */
export function picFrame(w, h, b, frameM, tex, depth = 0.03) {
  const g = G();
  g.add(extrude(frameShape(w, h, b), depth, frameM, 0.006));
  if (tex) g.add(at(plane(w, h, picMat(tex)), 0, 0, -depth / 4));
  return g;
}
export function plane(w, h, m) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); }
export function picMat(tex, rough = 0.85) { return new THREE.MeshStandardMaterial({ map: tex, roughness: rough }); }

/* ---------- Text textures that redraw once Libre Franklin is ready ---------- */
const fontJobs = [];
let fontsReady = false;
if (document.fonts?.load) {
  Promise.all([
    document.fonts.load(`400 32px "Libre Franklin"`), document.fonts.load(`600 32px "Libre Franklin"`),
    document.fonts.load(`800 32px "Libre Franklin"`), document.fonts.load(`900 32px "Libre Franklin"`),
  ]).then(() => { fontsReady = true; for (const j of fontJobs.splice(0)) j(); }).catch(() => {});
}
export function textTexture(w, h, draw) {
  const tex = canvasTexture(w, h, draw);
  if (!fontsReady) {
    fontJobs.push(() => {
      const c = tex.image, g = c.getContext('2d');
      g.clearRect(0, 0, w, h); draw(g, w, h); tex.needsUpdate = true;
    });
  }
  return tex;
}
export function wrap(g, text, maxW) {
  const words = String(text).split(' ');
  const lines = []; let line = '';
  for (const wd of words) {
    const t = line ? line + ' ' + wd : wd;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = wd; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
export function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/* ---------- Merge static parts by material so each exhibit costs a few draw calls ---------- */
const KEEP_ATTRS = ['position', 'normal', 'uv'];
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map();
  const keep = [];
  const rel = (o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh || Array.isArray(o.material) || o.material.transparent || o.renderOrder) { keep.push(o); return; }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!KEEP_ATTRS.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv || !g.attributes.normal) { keep.push(o); return; }
    g.clearGroups();
    g.applyMatrix4(rel(o));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
  });
  const out = new THREE.Group();
  out.position.copy(group.position); out.quaternion.copy(group.quaternion); out.scale.copy(group.scale);
  out.userData = group.userData;
  for (const [m, geos] of byMat) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) out.add(new THREE.Mesh(merged, m));
  }
  for (const o of keep) {
    rel(o).decompose(o.position, o.quaternion, o.scale);
    out.add(o);
  }
  return out;
}
