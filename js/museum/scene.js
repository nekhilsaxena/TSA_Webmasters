// Renderer, light, materials, and the building shell from layout.js: the rotunda drum and portals,
// the vestibules, and marble floors. Hall architecture and ornament are in halls.js and decor.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { get as getSetting } from '../settings.js';

export const C = {
  wall: '#F3F2EE', stone: '#E4E2DC', white: '#FFFFFF', ink: '#121212',
  wing: { 1: '#1F7A55', 2: '#2F45B5', 3: '#C2412D', 4: '#5B2E86', 5: '#8A4416', 6: '#1F7F80', 7: '#5E7020' },
  lamp: '#E8A317', brass: '#C9A23A',
};
export const NUMERAL = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII' };
export const FONT = '"Libre Franklin", "Helvetica Neue", Arial, sans-serif';

// The plan lives in layout.js; these names stay for older callers.
import { ROT, DOOR, VEST, HALL, WINGS, DESK, FLOOR, hallToWorld, worldToHall } from './layout.js';
export { WINGS, hallToWorld, worldToHall };
export const LOBBY = ROT.r;
export const LOBBY_H = ROT.wallH;
export const HALL_W = HALL[1].nave;
export const HALL_LEN = -HALL[1].z1;
export const HALL_H = HALL[1].wallH;
export const DOOR_W = DOOR.w;
export const DOOR_H = DOOR.h;

/* ---------- Materials and small builders shared with exhibits ---------- */
const matCache = new Map();
export function mat(key, opts) {
  if (!matCache.has(key)) {
    const Cls = opts.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const o = { ...opts }; delete o.physical;
    const m = new Cls(o);
    m.name = key; // models/glb.js picks out a code model's solid parts by this name
    matCache.set(key, m);
  }
  return matCache.get(key);
}
export const M = {
  wall: () => mat('wall', { color: '#E7DCC6', roughness: 0.85 }),
  white: () => mat('white', { color: '#EFE8DB', roughness: 0.45 }), // ivory marble, not gallery white
  stone: () => mat('stone', { color: C.stone, roughness: 0.8 }),
  ink: () => mat('ink', { color: C.ink, roughness: 0.4 }),
  brass: () => mat('brass', { color: C.brass, metalness: 1, roughness: 0.32 }),
  chrome: () => mat('chrome', { color: '#D8D8D8', metalness: 1, roughness: 0.18 }),
  glass: () => mat('glass', { color: '#EAF3F5', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, physical: true, clearcoat: 1 }),
  lampGlow: () => mat('lampGlow', { color: C.lamp, emissive: C.lamp, emissiveIntensity: 1.6, roughness: 0.4 }),
  wing: (n) => mat('wing' + n, { color: C.wing[n], roughness: 0.6 }),
  wingMetal: (n) => mat('wingMetal' + n, { color: C.wing[n], roughness: 0.35, metalness: 0.55 }),
  color: (hex, rough = 0.6) => mat('c' + hex + rough, { color: hex, roughness: rough }),
};
export function box(w, h, d, m) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); return o; }
export function cyl(rt, rb, h, m, seg = 20) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); }
export function sph(r, m, ws = 20, hs = 14) { return new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); }
export function at(o, x, y, z) { o.position.set(x, y, z); return o; }

/* ---------- Canvas text ---------- */
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function wrapText(g, text, maxW) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
/** A wall sign: wing-colored number block, black title on white. */
export function signTexture(id, title, wing) {
  return canvasTexture(1024, 400, (g, w, h) => {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
    g.fillStyle = C.wing[wing]; g.fillRect(0, 0, 300, h);
    g.fillStyle = '#FFFFFF';
    g.font = `800 ${id.length > 4 ? 92 : 112}px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(id, 150, h / 2 + 4);
    g.textAlign = 'left';
    g.fillStyle = C.ink;
    g.font = `800 78px ${FONT}`;
    const lines = wrapText(g, title, 640).slice(0, 3);
    const lh = 86;
    const y0 = h / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => g.fillText(l, 348, y0 + i * lh + 4));
  });
}
export function signMesh(tex, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  return m;
}

/* ---------- Renderer and lighting ---------- */
export function createRenderer(canvas) {
  performance.mark?.('glassbox:build');            // build-to-first-frame timing starts here
  // [perf] Antialiasing is fixed when the context is made, so low performance mode drops it from the next load
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: getSetting('performance') !== true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.4; // brighter overall; the lighting pass keeps its contrast
  renderer.shadowMap.enabled = true;               // lighting.js turns it off on the low tier
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;                 // blur.js resets once per frame, so info counts the whole frame
  return renderer;
}

/** A warm palace interior for reflections and ambient light: dark walnut and stone walls,
 *  a bright skylight overhead and a few warm windows, so polished floors and gilt pick up warm highlights. */
function warmRoom() {
  const s = new THREE.Scene();
  const basic = (hex, k = 1, side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side });
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), basic('#4A3A2A', 1, THREE.BackSide));
  room.position.y = 5; s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), basic('#6B5640'));
  floor.position.y = -1.9; s.add(floor);
  const sky = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32).rotateX(Math.PI / 2), basic('#FFF0D8', 9));
  sky.position.y = 11.8; s.add(sky);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 9, 32).rotateX(Math.PI / 2), basic('#7A6248', 1.2));
  ring.position.y = 11.85; s.add(ring);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.2), basic(i % 2 ? '#FFD9A6' : '#FFE8C6', 2.6));
    win.position.set(Math.sin(a) * 11.8, 6.5, Math.cos(a) * 11.8); win.lookAt(0, 6.5, 0); s.add(win);
  }
  return s;
}

export function createScene(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2E241B');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(warmRoom(), 0.035).texture;
  scene.environmentIntensity = 0.42;                // fill only; lighting.js adds the key, spots and lamps
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight('#FFE7C7', '#3B2C1E', 0.42));
  return scene;
}

/* ---------- Marble and stone ---------- */
function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** Draw marble veining into a rect: cloudy ground plus a few wandering veins. */
export function drawMarble(g, x, y, w, h, { base = '#EDE4D3', vein = '90,78,64', seed = 1, veins = 5, cloud = 'rgba(160,140,112,0.07)' } = {}) {
  const r = rand(seed);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = base; g.fillRect(x, y, w, h);
  for (let i = 0; i < 60; i++) {
    const cx = x + r() * w, cy = y + r() * h, rad = (0.08 + r() * 0.25) * Math.max(w, h);
    const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grd.addColorStop(0, cloud); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  for (let v = 0; v < veins; v++) {
    let px = x + r() * w, py = y + r() * h, a = r() * Math.PI * 2;
    const width = 0.6 + r() * (v === 0 ? 3 : 1.4);
    g.strokeStyle = `rgba(${vein},${0.22 + r() * 0.3})`; g.lineWidth = width;
    g.beginPath(); g.moveTo(px, py);
    for (let s = 0; s < 70; s++) {
      a += (r() - 0.5) * 0.7; px += Math.cos(a) * 9; py += Math.sin(a) * 9;
      g.lineTo(px, py);
      if (r() < 0.04) { g.stroke(); g.lineWidth = Math.max(0.4, width * (0.4 + r() * 0.8)); g.beginPath(); g.moveTo(px, py); }
    }
    g.stroke();
  }
  g.restore();
}
function floorTexture() {
  // Four cream slabs per tile, dark green cabochons where the corners meet
  const t = canvasTexture(1024, 1024, (g, w) => {
    const s = w / 2;
    for (let i = 0; i < 4; i++) drawMarble(g, (i % 2) * s, Math.floor(i / 2) * s, s, s, { seed: 11 + i * 7, veins: 6 });
    g.strokeStyle = 'rgba(110,96,78,0.55)'; g.lineWidth = 2;
    for (const p of [1, s, w - 1]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, w); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
    const cab = (cx, cy) => {
      g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4);
      const k = 52;
      g.fillStyle = '#C9A23A'; g.fillRect(-k - 5, -k - 5, (k + 5) * 2, (k + 5) * 2);
      g.beginPath(); g.rect(-k, -k, k * 2, k * 2); g.clip();
      drawMarble(g, -k, -k, k * 2, k * 2, { base: '#1E3B30', vein: '200,214,200', seed: cx + cy, veins: 3, cloud: 'rgba(80,120,100,0.15)' });
      g.restore();
    };
    for (const cx of [0, s, w]) for (const cy of [0, s, w]) cab(cx, cy);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
let ashlar, ashlarRough;
function ashlarTexture() {
  // 2 m square of warm limestone: 0.5 m courses, 1 m blocks, offset each course; each block its own tint
  ashlar ??= canvasTexture(512, 512, (g, w) => {
    const r = rand(5);
    g.fillStyle = '#CDB993'; g.fillRect(0, 0, w, w);
    const ch = w / 4;
    for (let row = 0; row < 4; row++) for (let col = -1; col < 2; col++) {
      const x = col * (w / 2) + (row % 2) * (w / 4), y = row * ch;
      const v = Math.floor(r() * 26) - 13, warm = Math.floor(r() * 10);
      g.fillStyle = `rgb(${214 + v + warm},${196 + v},${164 + v - warm})`; g.fillRect(x + 1, y + 1, w / 2 - 2, ch - 2);
      // soft mottling and a darker lower edge on each block
      for (let k = 0; k < 6; k++) {
        const cx = x + r() * (w / 2), cy = y + r() * ch, rad = 18 + r() * 50;
        const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grd.addColorStop(0, r() < 0.5 ? 'rgba(120,96,64,0.10)' : 'rgba(255,240,210,0.08)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.fillRect(x, y, w / 2, ch);
      }
      const edge = g.createLinearGradient(0, y + ch * 0.6, 0, y + ch);
      edge.addColorStop(0, 'rgba(70,52,30,0)'); edge.addColorStop(1, 'rgba(70,52,30,0.12)');
      g.fillStyle = edge; g.fillRect(x + 1, y + 1, w / 2 - 2, ch - 2);
    }
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.7 ? `rgba(110,88,60,${r() * 0.12})` : `rgba(255,246,226,${r() * 0.12})`; g.fillRect(r() * w, r() * w, 1 + r() * 3, 1 + r() * 3); }
    g.fillStyle = 'rgba(92,74,52,0.55)';
    for (let row = 0; row <= 4; row++) g.fillRect(0, row * ch - 1.5, w, 3);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) g.fillRect(col * (w / 2) + (row % 2) * (w / 4) - 1.5, row * ch, 3, ch);
  });
  ashlar.wrapS = ashlar.wrapT = THREE.RepeatWrapping;
  return ashlar;
}
function ashlarRoughness() {
  // Honed block faces with rougher patches, mortar joints fully rough (green channel is read)
  ashlarRough ??= canvasTexture(256, 256, (g, w) => {
    const r = rand(9);
    g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 90; i++) { const v = 150 + Math.floor(r() * 105); g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.beginPath(); g.arc(r() * w, r() * w, 4 + r() * 22, 0, Math.PI * 2); g.fill(); }
    const ch = w / 4;
    g.fillStyle = 'rgb(255,255,255)';
    for (let row = 0; row <= 4; row++) g.fillRect(0, row * ch - 1, w, 2);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) g.fillRect(col * (w / 2) + (row % 2) * (w / 4) - 1, row * ch, 2, ch);
  });
  ashlarRough.colorSpace = THREE.NoColorSpace;
  ashlarRough.wrapS = ashlarRough.wrapT = THREE.RepeatWrapping;
  return ashlarRough;
}
/** Rescale a box's UVs so a texture repeats every `tile` meters on every face. */
export function meterUV(geo, w, h, d, tile = 2) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const f = dims[Math.floor(i / 4)]; uv.setXY(i, (uv.getX(i) * f[0]) / tile, (uv.getY(i) * f[1]) / tile); }
  return geo;
}
export function stoneM() { return mat('stoneWall', { color: '#FFFFFF', map: ashlarTexture(), roughnessMap: ashlarRoughness(), roughness: 0.95, envMapIntensity: 0.6 }); }

/* ---------- The building ---------- */
function blobTexture() {
  return canvasTexture(128, 128, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(40,34,26,0.42)');
    grd.addColorStop(0.55, 'rgba(40,34,26,0.16)');
    grd.addColorStop(1, 'rgba(40,34,26,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}
let blobTex;
export function blobShadow(w, d) {
  blobTex ??= blobTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.renderOrder = 1;
  return m;
}

/** Wall segment: a box in warm ashlar stone. */
function wallBox(w, h, d) { return new THREE.Mesh(meterUV(new THREE.BoxGeometry(w, h, d), w, h, d), stoneM()); }
const stoneDS = () => mat('stoneWallDS', { color: '#FFFFFF', map: ashlarTexture(), roughnessMap: ashlarRoughness(), roughness: 0.95, side: THREE.DoubleSide });
/** A wall `hw` wide either side of x = 0 and `h` tall, with a round-arched doorway (half width dw) cut through it. */
export function archWall(hw, h, depth, dw = DOOR_W, spring = DOOR_H) {
  const s = new THREE.Shape();
  s.moveTo(-hw, 0); s.lineTo(-hw, h); s.lineTo(hw, h); s.lineTo(hw, 0); s.lineTo(dw, 0); s.lineTo(dw, spring);
  s.absarc(0, spring, dw, 0, Math.PI, false);
  s.lineTo(-dw, 0); s.lineTo(-hw, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 24 });
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
  return new THREE.Mesh(geo, stoneM());
}
/** Floor geometry in world space with UVs from world x/z, so the marble runs on across rooms. */
let floorM;
function floorPiece(geo, matrix, y = 0) {
  geo.rotateX(-Math.PI / 2).applyMatrix4(matrix).translate(0, y, 0);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, -p.getZ(i) / 3);
  floorM ??= new THREE.MeshStandardMaterial({ map: floorTexture(), color: '#E4D8C4', roughness: 0.13, metalness: 0, envMapIntensity: 0.7 }); // polished: lighting.js gives it its own env strength
  const m = new THREE.Mesh(geo, floorM);
  m.userData.action = { type: 'floor' };
  return m;
}
const frameOf = (n) => new THREE.Matrix4().makeRotationY(WINGS[n].ry).setPosition(WINGS[n].pos);
/** The drum's solid arcs, [start, length] in radians (0 = +z, going toward +x): the wall between the four axis
 *  portals, the Undercroft door on the north-east diagonal and the Menagerie door on the north-west. decor.js dresses the same arcs. */
export function drumArcs() {
  const R = ROT.r, gap = Math.asin((DOOR_W + 0.35) / R), g6 = Math.asin((HALL[6].door.w + 0.3) / R), t6 = WINGS[6].ry + Math.PI;
  const g7 = Math.asin((HALL[7].door.w + 0.3) / R), t7 = WINGS[7].ry + Math.PI;
  const cuts = [[0, gap], [Math.PI / 2, gap], [t6, g6], [Math.PI, gap], [t7, g7], [Math.PI * 1.5, gap]];
  return cuts.map(([a, ga], k) => { const [b, gb] = cuts[(k + 1) % cuts.length]; const t0 = a + ga; return [t0, (k === cuts.length - 1 ? b + Math.PI * 2 : b) - gb - t0]; });
}

export function buildBuilding(scene) {
  const building = new THREE.Group();
  const pick = []; // meshes that block or receive clicks
  const R = ROT.r, H = ROT.wallH;

  // Rotunda: a round marble floor and a drum wall opened by four arched portals and the Undercroft door
  const floor = floorPiece(new THREE.CircleGeometry(R + 0.2, 72), new THREE.Matrix4());
  building.add(floor); pick.push(floor);
  const pw = DOOR_W + 0.35, gap = Math.asin(pw / R);
  const U = HALL[6], pw6 = U.door.w + 0.3;
  for (const [t0, len] of drumArcs()) {
    const geo = new THREE.CylinderGeometry(R + 0.12, R + 0.12, H, Math.max(6, Math.round(len * 26)), 1, true, t0, len);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * R * len) / 2, (uv.getY(i) * H) / 2);
    const w = new THREE.Mesh(geo, stoneDS()); w.position.y = H / 2;
    building.add(w); pick.push(w);
  }
  const portals = [1, 2, 3, 4].map((n) => ({ m: frameOf(n), n }));
  const door6 = archWall(pw6, H, 0.7, U.door.w, U.door.h); door6.geometry.translate(0, 0, -0.18); door6.applyMatrix4(frameOf(6));
  building.add(door6); pick.push(door6);
  // The Menagerie door: a thinner wall, flush with the drum, so the wordmark above it stays in front (decor.js)
  const pw7 = HALL[7].door.w + 0.3, door7 = archWall(pw7, H, 0.4, HALL[7].door.w, HALL[7].door.h);
  door7.geometry.translate(0, 0, -0.4); door7.applyMatrix4(frameOf(7));
  building.add(door7); pick.push(door7);
  for (const { m, n } of portals) {
    const p = archWall(pw, H, 0.7); p.geometry.translate(0, 0, -0.18); p.applyMatrix4(m);
    building.add(p); pick.push(p);
    building.add(portalRing(n, m));
    if (n < 4) {
      // Click target filling the opening
      const door = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * 2, DOOR_H), new THREE.MeshBasicMaterial({ visible: false }));
      door.position.set(0, DOOR_H / 2, 0.1); door.applyMatrix4(m);
      door.userData.action = { type: 'door', wing: n };
      building.add(door); pick.push(door);
    }
  }

  // Vestibules and hall floors, in each wing's frame
  const halls = {};
  {
    // The Undercroft (undercroft.js builds its stair and walls): the threshold floor at ground level, and the dig 5 m down
    const F = frameOf(6), g = new THREE.Group();
    g.position.copy(WINGS[6].pos); g.rotation.y = WINGS[6].ry;
    building.add(g); halls[6] = g;
    const piece = (w, z0, z1, y) => floorPiece(new THREE.PlaneGeometry(w, z0 - z1).translate(0, -(z0 + z1) / 2, 0), F, y);
    const sill = piece(pw6 * 2, 0.6, U.stair.z0, -0.004), dig = piece(U.hw * 2, U.z0, U.z1, FLOOR[6]);
    dig.userData.deepHall = 6;
    building.add(sill, dig); pick.push(sill, dig);
  }
  {
    // The Menagerie (menagerie-hall.js builds its passage and gallery): the passage floor, then the gallery's
    const M7 = HALL[7], F = frameOf(7), g = new THREE.Group();
    g.position.copy(WINGS[7].pos); g.rotation.y = WINGS[7].ry;
    building.add(g); halls[7] = g;
    const piece = (w, z0, z1, y) => floorPiece(new THREE.PlaneGeometry(w, z0 - z1).translate(0, -(z0 + z1) / 2, 0), F, y);
    const sill = piece(pw7 * 2, 0.6, M7.z0 - 0.1, -0.004), hall = piece(M7.hw * 2, M7.z0, M7.z1 - 0.3, 0);
    hall.userData.deepHall = 7;
    building.add(sill, hall); pick.push(sill, hall);
  }
  for (const n of [1, 2, 3, 4, 5]) {
    const F = frameOf(n), Hh = HALL[n];
    const g = new THREE.Group();
    g.position.copy(WINGS[n].pos); g.rotation.y = WINGS[n].ry;
    building.add(g);
    halls[n] = g;
    if (n === 5) {
      // The Workshop upstairs, from the face of the Lab wall to its end wall (walls are in workshop-hall.js)
      const wf = floorPiece(new THREE.PlaneGeometry(Hh.hw * 2, -Hh.z1 + 0.1).translate(0, -(Hh.z1 - 0.1) / 2, 0), F, FLOOR[5] - 0.004);
      wf.userData.deepHall = 5; building.add(wf); pick.push(wf);
      continue;
    }
    if (n === 4) {
      // The stair hall at ground level, the landing and the Lab upstairs (stairs and walls are in halls.js)
      const piece = (w, z0, z1, y) => floorPiece(new THREE.PlaneGeometry(w, z0 - z1).translate(0, -(z0 + z1) / 2, 0), F, y);
      // Pieces that tuck under a neighbouring floor sit 4 mm below it (never at an inlay's height), so nothing z-fights
      building.add(piece(Hh.hw * 2, 2.8, Hh.top, -0.004), piece(Hh.hw * 2, Hh.top, Hh.landing - 0.3, FLOOR[4]), Object.assign(piece(Hh.lab.hw * 2, Hh.lab.z0 + 0.1, Hh.lab.z1, FLOOR[4] - 0.004), { userData: { action: { type: 'floor' }, deepHall: 4 } }));
      continue;
    }
    const vl = VEST.z0 + 0.1 - VEST.z1;
    building.add(floorPiece(new THREE.PlaneGeometry(VEST.hw * 2 + 0.5, vl), new THREE.Matrix4().makeTranslation(0, 0, (VEST.z0 + 0.1 + VEST.z1) / 2).premultiply(F), -0.004)); // under the rotunda and hall floors
    for (const s of [-1, 1]) {
      const w = at(wallBox(0.24, 4.6, vl), s * (VEST.hw + 0.12), 2.3, (VEST.z0 + 0.1 + VEST.z1) / 2);
      g.add(w); pick.push(w);
    }
    // The hall-side portal wall, as wide as the hall front
    const front = n === 2 ? VEST.hw + 0.24 : Hh.hw + 0.24, fh = n === 3 ? Hh.clereH : 8.6;
    const fw = archWall(front, fh, 0.3); fw.position.z = VEST.z1 - 0.3;
    g.add(fw); pick.push(fw);
    // Hall floor
    let geo;
    if (n === 2) geo = new THREE.CircleGeometry(Hh.R + 0.1, 72).translate(0, -Hh.c, 0);
    else geo = new THREE.PlaneGeometry(Hh.hw * 2, Hh.z0 - Hh.z1 + 0.6).translate(0, -(Hh.z0 + Hh.z1) / 2, 0);
    const hf = floorPiece(geo, F, 0); hf.userData.deepHall = n; building.add(hf); pick.push(hf);   // decor.js hides it where it can't be seen
    if (n === 3) {
      const apse = floorPiece(new THREE.CircleGeometry(Hh.apseR, 40, 0, Math.PI).translate(0, -Hh.z1, 0), F, -0.004);
      apse.userData.deepHall = n; building.add(apse);
    }
  }
  scene.add(building);
  return { building, pick, floor, halls };
}

/* ---------- Portal completion: a gold arc over each hall portal fills as its rooms are finished ---------- */
const portalArcs = {};
const arcM = () => mat('portalArc', { color: '#F2C14E', emissive: '#E8A317', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 });
const trackM = () => mat('portalTrack', { color: '#3A2E1E', roughness: 0.6 });
function portalRing(n, m) {
  const g = new THREE.Group();
  const r0 = DOOR_W + 0.34, r1 = DOOR_W + 0.42;
  const track = new THREE.Mesh(new THREE.RingGeometry(r0 - 0.02, r1 + 0.02, 48, 1, 0, Math.PI), trackM());
  const arc = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48, 1, Math.PI, 0.0001), arcM());
  track.position.set(0, DOOR_H, 0.6); arc.position.set(0, DOOR_H, 0.61);
  arc.visible = false;
  g.add(track, arc);
  g.applyMatrix4(m);
  portalArcs[n] = { arc, r0, r1 };
  return g;
}
/** Show how much of wing n is finished (0..1) on its portal: n 1-3 the hall portals, 4 the stair to the Lab. */
export function setPortalProgress(n, fraction) {
  const p = portalArcs[n];
  if (!p) return;
  const f = Math.max(0, Math.min(1, fraction || 0));
  p.arc.visible = f > 0.001;
  if (!p.arc.visible) return;
  p.arc.geometry.dispose();
  p.arc.geometry = new THREE.RingGeometry(p.r0, p.r1, 48, 1, Math.PI - Math.PI * f, Math.PI * f);
}

/* ---------- Info desk ---------- */
export function buildDesk(scene) {
  const g = new THREE.Group();
  g.position.set(DESK.x, 0, DESK.z);
  g.rotation.y = DESK.ry;
  const front = at(box(2.6, 1.0, 0.7, mat('deskWalnut', { color: '#5A3824', roughness: 0.45 })), 0, 0.5, 0);
  const top = at(box(2.76, 0.07, 0.86, mat('deskMarble', { color: '#EFE6D6', roughness: 0.2 })), 0, 1.035, 0);
  const kick = at(box(2.66, 0.1, 0.76, mat('deskBase', { color: '#26221E', roughness: 0.2 })), 0, 0.05, 0);
  const trim = at(box(2.78, 0.03, 0.03, M.brass()), 0, 0.995, 0.43);
  g.add(front, top, kick, trim, blobShadow(3.6, 1.8));
  const tex = canvasTexture(1024, 256, (c, w, h) => {
    c.fillStyle = '#121212'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#FFFFFF'; c.font = `800 120px ${FONT}`; c.textBaseline = 'middle';
    c.fillText('Visitor Desk', 60, h / 2 + 6);
    c.fillStyle = C.lamp; c.beginPath(); c.arc(w - 110, h / 2, 46, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#121212'; c.font = `900 70px ${FONT}`; c.textAlign = 'center'; c.fillText('i', w - 110, h / 2 + 4);
  });
  const sign = signMesh(tex, 2.0, 0.5);
  sign.position.set(0, 2.45, -0.2);
  const rodM = M.brass();
  g.add(sign, at(cyl(0.014, 0.014, 1.22, rodM, 8), -0.8, 1.7, -0.22), at(cyl(0.014, 0.014, 1.22, rodM, 8), 0.8, 1.7, -0.22));
  const face = signMesh(tex, 1.6, 0.4);
  face.position.set(0, 0.6, 0.352);
  g.add(face);
  g.traverse((o) => { if (o.isMesh) o.userData.action = { type: 'desk' }; });
  scene.add(g);
  return g;
}
