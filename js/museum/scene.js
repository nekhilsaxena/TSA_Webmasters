// Renderer, light, and the building: lobby, three wing halls, Black Box, info desk.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const C = {
  wall: '#F3F2EE', stone: '#E4E2DC', white: '#FFFFFF', ink: '#121212',
  wing: { 1: '#1F7A55', 2: '#2F45B5', 3: '#C2412D' },
  lamp: '#E8A317', brass: '#C9A23A',
};
export const NUMERAL = { 1: 'I', 2: 'II', 3: 'III' };
export const FONT = '"Libre Franklin", "Helvetica Neue", Arial, sans-serif';

// Layout (meters). Lobby is a square; each hall runs outward from one lobby wall.
export const LOBBY = 9;          // half size
export const LOBBY_H = 6.2;
export const HALL_W = 4;         // half width
export const HALL_LEN = 26;
export const HALL_H = 4.6;
export const DOOR_W = 2.4;       // half width of the lobby doorways
export const DOOR_H = 3.8;
export const WINGS = {
  1: { pos: new THREE.Vector3(-LOBBY, 0, 0), ry: Math.PI / 2 },
  2: { pos: new THREE.Vector3(0, 0, -LOBBY), ry: 0 },
  3: { pos: new THREE.Vector3(LOBBY, 0, 0), ry: -Math.PI / 2 },
};
const UP = new THREE.Vector3(0, 1, 0);
/** Hall-local point (x across, z along: 0 at the lobby wall, negative going in) to world. */
export function hallToWorld(wing, x, y, z) {
  const w = WINGS[wing];
  return new THREE.Vector3(x, y, z).applyAxisAngle(UP, w.ry).add(w.pos);
}
export function worldToHall(wing, p) {
  const w = WINGS[wing];
  return p.clone().sub(w.pos).applyAxisAngle(UP, -w.ry);
}

/* ---------- Materials and small builders shared with exhibits ---------- */
const matCache = new Map();
export function mat(key, opts) {
  if (!matCache.has(key)) {
    const Cls = opts.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const o = { ...opts }; delete o.physical;
    matCache.set(key, new Cls(o));
  }
  return matCache.get(key);
}
export const M = {
  wall: () => mat('wall', { color: C.wall, roughness: 0.92 }),
  white: () => mat('white', { color: C.white, roughness: 0.55 }),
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  return renderer;
}

export function createScene(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#EDEBE5');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#CBC4B6', 1.15));
  const sun = new THREE.DirectionalLight('#FFF6E8', 1.1);
  sun.position.set(1.5, 14, 2.5); // skylight: mostly overhead so both hall walls read the same
  scene.add(sun);
  return scene;
}

/* ---------- The building ---------- */
function floorTexture() {
  const t = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#DAD6CC'; g.fillRect(0, 0, w, h);
    // faint stone mottling
    for (let i = 0; i < 900; i++) {
      const v = 200 + Math.floor(Math.random() * 30);
      g.fillStyle = `rgba(${v},${v - 4},${v - 12},0.18)`;
      const r = 2 + Math.random() * 10;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(120,112,98,0.35)'; g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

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

/** Wall segment as a thin box from (x0..x1) along an axis. */
function wallBox(w, h, d, m) { return box(w, h, d, m); }

export function buildBuilding(scene) {
  const building = new THREE.Group();
  const pick = []; // meshes that block or receive clicks
  const wallM = M.wall();
  const T = 0.24;

  // Floor: one stone plane under everything
  const ft = floorTexture();
  ft.repeat.set(40, 40);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.3, metalness: 0, envMapIntensity: 1.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -12);
  floor.userData.action = { type: 'floor' };
  building.add(floor); pick.push(floor);

  // Lobby walls with doorways on three sides
  const L = LOBBY, H = LOBBY_H;
  const sideLen = L - DOOR_W;
  const addDoorWall = (cx, cz, ry) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz); g.rotation.y = ry;
    const a = at(wallBox(sideLen, H, T, wallM), -(DOOR_W + sideLen / 2), H / 2, 0);
    const b = at(wallBox(sideLen, H, T, wallM), DOOR_W + sideLen / 2, H / 2, 0);
    const lintel = at(wallBox(DOOR_W * 2, H - DOOR_H, T, wallM), 0, DOOR_H + (H - DOOR_H) / 2, 0);
    g.add(a, b, lintel); pick.push(a, b, lintel);
    building.add(g);
    return g;
  };
  addDoorWall(0, -L, 0);              // Wing II, straight ahead
  addDoorWall(-L, 0, Math.PI / 2);    // Wing I, left
  addDoorWall(L, 0, -Math.PI / 2);    // Wing III, right
  // Entrance wall behind the visitor: glass doors full of daylight
  const south = new THREE.Group();
  south.position.set(0, 0, L);
  const sa = at(wallBox(sideLen, H, T, wallM), -(DOOR_W + sideLen / 2), H / 2, 0);
  const sb = at(wallBox(sideLen, H, T, wallM), DOOR_W + sideLen / 2, H / 2, 0);
  const sl = at(wallBox(DOOR_W * 2, H - DOOR_H, T, wallM), 0, DOOR_H + (H - DOOR_H) / 2, 0);
  const daylight = at(new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * 2, DOOR_H), new THREE.MeshBasicMaterial({ color: '#FBFAF6' })), 0, DOOR_H / 2, 0.05);
  daylight.rotation.y = Math.PI;
  const mull = at(box(0.06, DOOR_H, 0.08, M.ink()), 0, DOOR_H / 2, 0);
  south.add(sa, sb, sl, daylight, mull); pick.push(sa, sb, sl, daylight);
  building.add(south);

  // Lobby ceiling with a skylight
  const ceil = at(box(L * 2, 0.2, L * 2, M.white()), 0, H + 0.1, 0);
  building.add(ceil);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  sky.rotation.x = Math.PI / 2; sky.position.set(0, H - 0.01, 0);
  building.add(sky);
  for (let i = -2; i <= 2; i++) {
    building.add(at(box(9, 0.12, 0.08, M.ink()), 0, H - 0.07, i * 2.25));
    building.add(at(box(0.08, 0.12, 9, M.ink()), i * 2.25, H - 0.07, 0));
  }
  // Skirting: a black reveal line along the lobby walls
  const skirtM = M.ink();
  for (const [x, z, w, d] of [[0, -L + 0.13, L * 2, 0.02], [0, L - 0.13, L * 2, 0.02], [-L + 0.13, 0, 0.02, L * 2], [L - 0.13, 0, 0.02, L * 2]]) {
    building.add(at(box(w, 0.08, d, skirtM), x, 0.04, z));
  }

  // Wing halls
  const halls = {};
  for (const n of [1, 2, 3]) halls[n] = buildHall(n, building, pick);

  scene.add(building);
  return { building, pick, floor, halls };
}

function buildHall(n, building, pick) {
  const g = new THREE.Group();
  g.position.copy(WINGS[n].pos); g.rotation.y = WINGS[n].ry;
  const wallM = M.wall();
  const len = HALL_LEN, hw = HALL_W, H = HALL_H, T = 0.24;
  const left = at(box(T, H, len, wallM), -hw - T / 2, H / 2, -len / 2 - 0.12);
  const right = at(box(T, H, len, wallM), hw + T / 2, H / 2, -len / 2 - 0.12);
  const end = at(box(hw * 2 + T * 2, H, T, M.wing(n)), 0, H / 2, -len - T / 2);
  const ceil = at(box(hw * 2 + 0.5, 0.2, len, M.white()), 0, H + 0.1, -len / 2);
  // Gap between the lobby doorway (narrow) and hall width: return walls on the hall side
  g.add(left, right, end, ceil);
  pick.push(left, right, end);
  // Long light strip down the middle of the ceiling
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.1, len - 2), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  strip.rotation.x = Math.PI / 2; strip.position.set(0, H - 0.01, -len / 2 - 0.5);
  g.add(strip);
  // Wing color band along both walls at shoulder height, like wayfinding
  for (const s of [-1, 1]) {
    g.add(at(box(0.02, 0.1, len - 0.4, M.wing(n)), s * (hw - 0.01), 3.35, -len / 2));
    g.add(at(box(0.02, 0.08, len, M.ink()), s * (hw - 0.01), 0.04, -len / 2));
  }
  // Doorway banner on the lobby side
  const bannerTex = canvasTexture(1024, 360, (c, w, h) => {
    c.fillStyle = C.wing[n]; c.fillRect(0, 0, w, h);
    c.fillStyle = '#FFFFFF'; c.textBaseline = 'middle';
    c.font = `900 210px ${FONT}`;
    c.fillText(NUMERAL[n], 56, h / 2 + 10);
    const nx = 56 + c.measureText(NUMERAL[n]).width + 44;
    c.font = `600 44px ${FONT}`;
    c.fillText(`Wing ${NUMERAL[n]}`, nx, h / 2 - 50);
    c.font = `800 76px ${FONT}`;
    c.fillText(['', 'How It Works', 'Learning With It', 'Living With It'][n], nx, h / 2 + 30);
  });
  const banner = signMesh(bannerTex, 4.6, 1.62);
  banner.position.set(0, DOOR_H + 1.15, 0.16);
  banner.rotation.y = 0; // faces +z local = into the lobby
  g.add(banner);
  // Doorway click target (invisible plane in the opening)
  const door = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * 2, DOOR_H), new THREE.MeshBasicMaterial({ visible: false }));
  door.position.set(0, DOOR_H / 2, 0.02);
  door.userData.action = { type: 'door', wing: n };
  g.add(door); pick.push(door);
  // Wing color jambs framing the doorway
  for (const s of [-1, 1]) g.add(at(box(0.14, DOOR_H, 0.32, M.wing(n)), s * (DOOR_W - 0.07), DOOR_H / 2, 0));
  g.add(at(box(DOOR_W * 2, 0.14, 0.32, M.wing(n)), 0, DOOR_H - 0.07, 0));
  building.add(g);
  return g;
}

/* ---------- The Black Box ---------- */
export function buildBlackBox(scene) {
  const root = new THREE.Group();
  const plinth = at(box(1.7, 0.9, 1.7, M.white()), 0, 0.45, 0);
  const base = at(box(1.74, 0.06, 1.74, M.ink()), 0, 0.03, 0);
  root.add(plinth, base, blobShadow(3.4, 3.4));
  const blackM = mat('blackbox', { color: '#0A0A0A', roughness: 0.18, metalness: 0.1, physical: true, clearcoat: 1, clearcoatRoughness: 0.12 });
  const body = at(box(1.15, 1.0, 1.15, blackM), 0, 1.4, 0);
  root.add(body);
  // Warm glow inside, hidden under the lid until all three latches open
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ color: '#FFD27A', toneMapped: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(0, 1.905, 0);
  root.add(glow);
  const light = new THREE.PointLight('#FFB547', 0, 6, 1.6);
  light.position.set(0, 2.4, 0);
  root.add(light);
  // Lid hinged along the back edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.9, -0.585);
  const lid = at(box(1.19, 0.12, 1.19, blackM), 0, 0.06, 0.585);
  lidPivot.add(lid);
  root.add(lidPivot);
  // Three brass latches on the front face, one per wing
  const latches = [];
  [-0.36, 0, 0.36].forEach((x, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.97, 0.6);
    const plate = at(box(0.13, 0.24, 0.035, M.brass()), 0, -0.12, 0.0);
    const knob = at(sph(0.025, M.brass(), 10, 8), 0, -0.2, 0.03);
    pivot.add(plate, knob);
    root.add(pivot);
    const keeper = at(box(0.15, 0.05, 0.04, M.brass()), x, 1.73, 0.59);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), M.wing(i + 1));
    dot.position.set(x, 1.6, 0.578);
    root.add(keeper, dot);
    latches.push({ pivot, open: 0, target: 0 });
  });
  // Brass name plate on the plinth
  const plateTex = canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = '#121212'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFFFFF'; g.font = `800 56px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('The Black Box', 30, h / 2 + 2);
  });
  const plate = signMesh(plateTex, 0.8, 0.2);
  plate.position.set(0, 0.62, 0.852);
  root.add(plate);
  root.traverse((o) => { if (o.isMesh) o.userData.action = { type: 'blackbox' }; });
  scene.add(root);

  const state = { lid: 0, lidTarget: 0 };
  return {
    root,
    setLatches(open) {
      latches.forEach((l, i) => { l.target = open.includes(i + 1) ? 1 : 0; });
      state.lidTarget = open.length >= 3 ? 1 : 0;
    },
    update(dt, calm) {
      const k = calm ? 1 : Math.min(1, dt * 3);
      latches.forEach((l) => { l.open += (l.target - l.open) * k; l.pivot.rotation.x = -2.4 * l.open; });
      const lidReady = latches.every((l) => Math.abs(l.target - l.open) < 0.05);
      if (lidReady) state.lid += (state.lidTarget - state.lid) * (calm ? 1 : Math.min(1, dt * 1.5));
      lidPivot.rotation.x = -1.05 * state.lid;
      lidPivot.position.y = 1.9 + 0.08 * state.lid;
      light.intensity = 9 * state.lid;
    },
  };
}

/* ---------- Info desk ---------- */
export function buildDesk(scene) {
  const g = new THREE.Group();
  g.position.set(5.6, 0, 4.2);
  g.rotation.y = -0.6;
  const front = at(box(2.6, 1.0, 0.7, M.white()), 0, 0.5, 0);
  const top = at(box(2.7, 0.06, 0.8, M.ink()), 0, 1.03, 0);
  const kick = at(box(2.5, 0.08, 0.6, M.ink()), 0, 0.04, 0);
  g.add(front, top, kick, blobShadow(3.6, 1.8));
  const tex = canvasTexture(1024, 256, (c, w, h) => {
    c.fillStyle = '#121212'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#FFFFFF'; c.font = `800 120px ${FONT}`; c.textBaseline = 'middle';
    c.fillText('Visitor Desk', 60, h / 2 + 6);
    c.fillStyle = C.lamp; c.beginPath(); c.arc(w - 110, h / 2, 46, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#121212'; c.font = `900 70px ${FONT}`; c.textAlign = 'center'; c.fillText('i', w - 110, h / 2 + 4);
  });
  const sign = signMesh(tex, 2.0, 0.5);
  sign.position.set(0, 2.5, 0);
  const rodM = M.ink();
  g.add(sign, at(cyl(0.012, 0.012, 1.0, rodM, 6), -0.8, 2.75 + 0.5, 0), at(cyl(0.012, 0.012, 1.0, rodM, 6), 0.8, 2.75 + 0.5, 0));
  const face = signMesh(tex, 1.6, 0.4);
  face.position.set(0, 0.6, 0.352);
  g.add(face);
  g.traverse((o) => { if (o.isMesh) o.userData.action = { type: 'desk' }; });
  scene.add(g);
  return g;
}
