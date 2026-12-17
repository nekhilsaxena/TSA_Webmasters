// The Menagerie's look in 3D: materials, the Blender props (models/menagerie-*.glb) with a code stand-in for each
// while they load or if they can't, foods, and floors painted on canvases (no image files).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { FOODS } from '../jobs.js';

const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';
const V = '20261216b'; // cache key: bump when the models change
const FILE = { desk: 'desk', letter: 'desk', seal: 'desk', lamp: 'desk', inkwell: 'desk', quill: 'desk',
  workbench: 'bench', turntable: 'bench', tray: 'bench', plinth: 'bench', magnifier: 'bench', tweezers: 'bench',
  vitrine: 'hall', vitrine_glass: 'hall', door: 'hall', lamppost: 'hall', palm: 'hall', mound: 'hall', bush: 'hall', wallunit: 'hall', hedge: 'hall',
  berry: 'foods', seed: 'foods', spike: 'foods', cap: 'foods', thistle: 'foods' };

/* ---------- Materials (shared: never disposed) ---------- */
const shared = (m) => { m.userData.shared = true; return m; };
export const MAT = {
  walnut: shared(new THREE.MeshStandardMaterial({ color: '#5E3A22', roughness: 0.42 })),
  gilt: shared(new THREE.MeshStandardMaterial({ color: '#D9B456', metalness: 1, roughness: 0.25 })),
  marble: shared(new THREE.MeshStandardMaterial({ color: '#F2ECE0', roughness: 0.22 })),
  ivory: shared(new THREE.MeshStandardMaterial({ color: '#FBF7EE', roughness: 0.2 })),
  ink: shared(new THREE.MeshStandardMaterial({ color: '#17130F', roughness: 0.15 })),
  dark: shared(new THREE.MeshStandardMaterial({ color: '#2A241C', roughness: 0.35 })),
  moss: shared(new THREE.MeshStandardMaterial({ color: '#5E7F2E', roughness: 0.9 })),
  paper: shared(new THREE.MeshStandardMaterial({ color: '#F4ECD8', roughness: 0.85 })),
  // Case glass is plain see-through, not transmissive: a glass creature behind transmissive glass would vanish
  glass: shared(new THREE.MeshPhysicalMaterial({ color: '#F2F6F0', roughness: 0.04, transparent: true, opacity: 0.14, clearcoat: 1, depthWrite: false })),
};
/** A creature's glass skin in a tint; ghosts are faint and flat (24 of them must stay cheap). */
export function skin(tint, ghost = false) {
  if (ghost) return new THREE.MeshStandardMaterial({ color: tint, transparent: true, opacity: 0.16, roughness: 0.5, depthWrite: false });
  return new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.12, transmission: 0.9, thickness: 0.6, ior: 1.33,
    clearcoat: 0.6, clearcoatRoughness: 0.05, attenuationColor: new THREE.Color(tint).multiplyScalar(0.6), attenuationDistance: 1.2 });
}
/** A self-lit material (brain beads, eye rays, the lamp). */
export const glow = (color, intensity = 1) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: intensity, roughness: 0.4 });

/* ---------- Blender props ---------- */
let loader = null;
const files = new Map();
function load(file) {
  if (!loader) loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO));
  if (!files.has(file)) {
    files.set(file, loader.loadAsync(`models/menagerie-${file}.glb?v=${V}`).then((g) => g.scene, (err) => {
      console.warn(`models/menagerie-${file}.glb didn't load; the built-in pieces stay.`, err);
      return null;
    }));
  }
  return files.get(file);
}
/** Start loading every prop file now (the page calls this at boot). */
export const preload = () => Promise.all(['desk', 'bench', 'hall', 'foods'].map(load));

/**
 * A prop by node name, as a group: the code stand-in at once, swapped for the Blender node when its file arrives.
 * opts.tint: { materialName: color } recolours a named material on this copy only. Resolves `ready` when dressed.
 */
export function prop(name, { tint = null, shadows = true } = {}) {
  const g = new THREE.Group();
  g.name = name;
  const stand = standIn(name);
  g.add(stand);
  g.userData.ready = load(FILE[name]).then((scene) => {
    const node = scene?.getObjectByName(name);
    if (!node) return g;
    const copy = node.clone(true);
    copy.position.set(0, 0, 0); copy.rotation.set(0, 0, 0);
    copy.traverse((o) => {
      if (!o.isMesh) return;
      o.userData.shared = true;
      o.castShadow = shadows; o.receiveShadow = true;
      if (tint && tint[o.material.name]) { o.material = o.material.clone(); o.material.color.set(tint[o.material.name]); o.userData.shared = false; o.material.userData.shared = false; }
      if (o.material.name === 'caseglass') { o.material = MAT.glass; o.castShadow = false; }
      else if (o.material.transmission > 0) o.castShadow = false;
    });
    g.remove(stand); g.add(copy);
    return g;
  });
  stand.traverse((o) => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = true; } });
  return g;
}

// Plain shapes in the same size and place as each Blender node
function standIn(name) {
  const box = (w, h, d, m, y = h / 2) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.y = y; return o; };
  const cyl = (r, h, m, y = h / 2) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), m); o.position.y = y; return o; };
  const ball = (r, m, y = r) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); o.position.y = y; return o; };
  const one = {
    desk: () => box(4, 0.1, 2.4, MAT.walnut, -0.05), letter: () => box(0.62, 0.006, 0.42, MAT.paper), seal: () => cyl(0.05, 0.012, MAT.gilt),
    lamp: () => cyl(0.16, 0.04, MAT.gilt), inkwell: () => cyl(0.11, 0.14, MAT.ink), quill: () => new THREE.Group(),
    workbench: () => box(4.2, 0.12, 2.4, MAT.walnut, -0.06), turntable: () => cyl(0.48, 0.07, MAT.gilt), tray: () => box(1.3, 0.08, 1.9, MAT.walnut),
    plinth: () => cyl(0.6, 0.1, MAT.marble), magnifier: () => new THREE.Group(), tweezers: () => new THREE.Group(),
    vitrine: () => box(2, 0.8, 1.2, MAT.walnut), vitrine_glass: () => box(1.9, 1.3, 1.1, MAT.glass, 1.49), door: () => box(1, 1.9, 0.12, MAT.walnut),
    lamppost: () => cyl(0.04, 1, MAT.gilt), palm: () => cyl(0.3, 0.5, MAT.walnut), mound: () => ball(1, MAT.moss, 0), bush: () => ball(1, MAT.dark, 0.2),
    wallunit: () => box(1, 0.4, 0.2, MAT.walnut), hedge: () => box(1, 1, 1, MAT.moss),
    berry: () => ball(1, MAT.ivory), seed: () => ball(1, MAT.gilt, 0.6), spike: () => ball(0.9, MAT.ivory, 1), cap: () => ball(1, MAT.ivory, 0.9), thistle: () => ball(1, MAT.dark, 1),
  }[name];
  const g = new THREE.Group();
  if (one) g.add(one());
  return g;
}

/* ---------- Foods ---------- */
const SHAPE = { redberry: 'berry', blueberry: 'berry', greenberry: 'berry', goldseed: 'seed', redspike: 'spike', bluecap: 'cap', thistle: 'thistle' };
const hex = (rgb) => new THREE.Color(...rgb).getStyle();
/** One food of a kind at radius r (world units), sitting on the floor. */
export function food(kind, r) {
  const f = FOODS[kind], shape = SHAPE[kind] || 'berry';
  const g = prop(shape, { tint: shape === 'berry' ? { berry_skin: hex(f.color) } : null });
  g.scale.setScalar(r * (shape === 'berry' ? 0.62 : 0.55));
  return g;
}

/* ---------- Floors, painted once per kind ---------- */
const floors = new Map();
/** A repeating floor texture: tile, marble, gravel, stone, grass or parquet. */
export function floorTexture(kind) {
  if (floors.has(kind)) return floors.get(kind);
  const c = document.createElement('canvas'), S = 512;
  c.width = c.height = S;
  const g = c.getContext('2d'), r = (a, b) => a + Math.random() * (b - a);
  const veins = (col, n, w) => { g.strokeStyle = col; g.lineWidth = w; for (let i = 0; i < n; i++) { g.beginPath(); let x = r(0, S), y = r(0, S); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += r(-60, 60); y += r(10, 70); g.lineTo(x, y); } g.stroke(); } };
  const speckle = (cols, n, s) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(r(0, S), r(0, S), s, s); } };
  if (kind === 'tile' || kind === 'marble') {
    g.fillStyle = '#EFE8DA'; g.fillRect(0, 0, S, S);
    if (kind === 'tile') { g.fillStyle = '#D6CAB4'; g.fillRect(0, 0, S / 2, S / 2); g.fillRect(S / 2, S / 2, S / 2, S / 2); }
    veins('rgba(150,130,105,0.35)', 7, 1.5);
  } else if (kind === 'gravel') { g.fillStyle = '#CDBB98'; g.fillRect(0, 0, S, S); speckle(['#B9A47E', '#DCCDAE', '#A89270'], 2600, 3); }
  else if (kind === 'stone') { g.fillStyle = '#6E665A'; g.fillRect(0, 0, S, S); g.strokeStyle = '#4E473E'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.strokeRect(0, (i * S) / 4, S, 0); for (let k = 0; k < 3; k++) g.strokeRect(((k + (i % 2) * 0.5) * S) / 3, (i * S) / 4, 0, S / 4); } speckle(['#7C7466', '#5F584C'], 1400, 3); }
  else if (kind === 'grass') { g.fillStyle = '#6E8F3A'; g.fillRect(0, 0, S, S); speckle(['#5E7F2E', '#86A846', '#7A9A40'], 5000, 3); }
  else if (kind === 'parquet') { for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#7A5232' : '#8E6340'; g.fillRect(x * 128, y * 64, 128, 64); } g.strokeStyle = '#4A3020'; g.lineWidth = 2; for (let y = 0; y <= 8; y++) g.strokeRect(0, y * 64, S, 0); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  floors.set(kind, t);
  return t;
}
