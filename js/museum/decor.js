// Gallery dressing: light pools and track lights, wing supergraphics, wall text, benches,
// and the lobby wordmark, desk details and floor inlay. No real lights; canvas textures only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, M, NUMERAL, FONT, LOBBY, LOBBY_H, HALL_W, HALL_LEN, HALL_H, DOOR_W, hallToWorld, worldToHall, mat, box, at, blobShadow, wrapText } from './scene.js';

const ANISO = 4;
const SRGB = THREE.SRGBColorSpace;
const fontsReady = Promise.race([
  Promise.all(['400 40px', '500 40px', '600 40px', '800 80px', '900 80px'].map((f) => document.fonts?.load(`${f} "Libre Franklin"`))),
  new Promise((r) => setTimeout(r, 3000)),
]).catch(() => {});

/** Canvas texture that redraws once Libre Franklin is ready. */
function tex(w, h, draw, { text = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = SRGB; t.anisotropy = ANISO;
  const paint = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  paint();
  if (text) fontsReady.then(paint);
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* Printed-on-the-wall decal: lit like the wall, sits a hair in front of it. */
function decalMat(key, map, color = '#FFFFFF', opacity = 1) {
  return mat('decal-' + key, { map, color, opacity, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
function plane(w, h, m) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); }
/** A plane flat against a hall side wall (side -1 left, 1 right), centered at z, y. */
function onSideWall(mesh, side, z, y, inset = 0.008) {
  mesh.position.set(side * (HALL_W - inset), y, z);
  mesh.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  return mesh;
}

/* ---------- Light: pools on the floor, scallops on the wall ---------- */
let poolTex, washTex;
function lightMats() {
  poolTex ??= tex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,214,150,0.85)'); r.addColorStop(0.45, 'rgba(255,200,130,0.42)');
    r.addColorStop(0.8, 'rgba(255,190,120,0.1)'); r.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  washTex ??= tex(256, 512, (g, w, h) => {
    g.save(); g.translate(w / 2, h * 0.06); g.scale(1, 2.1);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
    r.addColorStop(0, 'rgba(255,222,170,0.95)'); r.addColorStop(0.5, 'rgba(255,205,140,0.45)');
    r.addColorStop(0.85, 'rgba(255,195,125,0.08)'); r.addColorStop(1, 'rgba(255,195,125,0)');
    g.fillStyle = r; g.fillRect(-w, -h, w * 2, h * 2); g.restore();
  });
  const common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  return {
    pool: mat('pool', { ...common, map: poolTex, opacity: 0.44, color: '#FFFFFF' }),
    wash: mat('wash', { ...common, map: washTex, opacity: 0.4, color: '#FFFFFF' }),
  };
}
const basic = (key, o) => { const k = 'basic-' + key; if (!basicCache.has(k)) basicCache.set(k, new THREE.MeshBasicMaterial(o)); return basicCache.get(k); };
const basicCache = new Map();

/** Merge a list of [geometry, matrix] into one mesh. */
function merged(parts, m) {
  const geos = parts.map(([g, mx]) => { const c = g.index ? g.toNonIndexed() : g.clone(); c.applyMatrix4(mx); return c; });
  const out = new THREE.Mesh(mergeGeometries(geos), m);
  geos.forEach((g) => g.dispose());
  return out;
}

/* ---------- Wing supergraphics (drawn in white, tinted by the material) ---------- */
function drawNetwork(g, w, h) {
  const r = rng(7);
  const layers = [3, 5, 6, 4, 2];
  const pts = layers.map((count, li) => Array.from({ length: count }, (_, i) => ({
    x: w * (0.1 + li * 0.2) + (r() - 0.5) * 30,
    y: h * (0.5 + (i - (count - 1) / 2) * (0.8 / 5)) + (r() - 0.5) * 24,
  })));
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 5;
  for (let li = 0; li < pts.length - 1; li++) for (const a of pts[li]) for (const b of pts[li + 1]) {
    if (r() < 0.45) continue;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // one bold path through the net, like a signal
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round';
  const path = [pts[0][1], pts[1][1], pts[2][3], pts[3][2], pts[4][1]];
  g.beginPath(); path.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
  for (const layer of pts) for (const p of layer) {
    const on = path.includes(p);
    const rad = on ? 40 : 26 + r() * 10;
    g.beginPath(); g.arc(p.x, p.y, rad, 0, Math.PI * 2);
    if (on || r() < 0.35) { g.fillStyle = '#FFFFFF'; g.fill(); } else { g.lineWidth = 10; g.strokeStyle = '#FFFFFF'; g.stroke(); }
  }
}
function drawNotebook(g, w, h) {
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
  for (let y = h * 0.14; y < h * 0.97; y += h / 11) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.14, 0); g.lineTo(w * 0.14, h); g.stroke(); // margin
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (const f of [0.22, 0.5, 0.78]) { g.beginPath(); g.arc(w * 0.06, h * f, 16, 0, Math.PI * 2); g.lineWidth = 5; g.stroke(); }
  // the big pencil stroke: a looping underline
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 46; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(w * 0.22, h * 0.66);
  g.bezierCurveTo(w * 0.42, h * 0.5, w * 0.55, h * 0.38, w * 0.5, h * 0.3);
  g.bezierCurveTo(w * 0.44, h * 0.22, w * 0.34, h * 0.4, w * 0.48, h * 0.6);
  g.bezierCurveTo(w * 0.58, h * 0.74, w * 0.72, h * 0.62, w * 0.8, h * 0.5);
  g.stroke();
  // graphite grain
  g.globalCompositeOperation = 'destination-out';
  const r = rng(11);
  for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.35})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 1.5); }
  g.globalCompositeOperation = 'source-over';
  // the pencil itself, finishing the stroke
  g.save(); g.translate(w * 0.8, h * 0.5); g.rotate(-0.85);
  g.fillStyle = '#FFFFFF';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(52, -24); g.lineTo(52, 24); g.closePath(); g.fill();
  g.fillRect(60, -24, 240, 48);
  g.fillRect(308, -24, 30, 48);
  g.restore();
}
function drawScale(g, w, h) {
  // diagonal hatching across the right side
  g.save(); g.beginPath(); g.rect(w * 0.55, 0, w * 0.45, h); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 7;
  for (let x = -h; x < w; x += 34) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  g.restore();
  // the balance, tipped a little
  const cx = w * 0.4, top = h * 0.2, base = h * 0.92;
  g.strokeStyle = '#FFFFFF'; g.fillStyle = '#FFFFFF'; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, base); g.stroke();
  g.beginPath(); g.moveTo(cx - 120, base); g.lineTo(cx + 120, base); g.stroke();
  g.beginPath(); g.arc(cx, top - 6, 18, 0, Math.PI * 2); g.fill();
  const tilt = 0.12, arm = w * 0.28;
  const ends = [-1, 1].map((s) => ({ x: cx + s * arm * Math.cos(tilt), y: top + s * arm * Math.sin(tilt) }));
  g.beginPath(); g.moveTo(ends[0].x, ends[0].y); g.lineTo(ends[1].x, ends[1].y); g.stroke();
  g.lineWidth = 6;
  for (const e of ends) {
    const py = e.y + h * 0.34;
    g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x - 90, py); g.moveTo(e.x, e.y); g.lineTo(e.x + 90, py); g.stroke();
    g.beginPath(); g.moveTo(e.x - 110, py); g.quadraticCurveTo(e.x, py + 90, e.x + 110, py); g.closePath(); g.fill();
  }
}
const MOTIF = { 1: drawNetwork, 2: drawNotebook, 3: drawScale };
const motifTex = {};
function motif(n) { return (motifTex[n] ??= tex(1024, 756, MOTIF[n])); }

/* ---------- Wing intro wall text ---------- */
function introTexture(wing) {
  const n = wing.n;
  return tex(1024, 714, (g, w, h) => {
    g.textBaseline = 'alphabetic';
    g.fillStyle = C.wing[n]; g.fillRect(0, 0, 200, 200);
    g.fillStyle = '#FFFFFF'; g.font = `900 ${n === 3 ? 104 : 128}px ${FONT}`; g.textAlign = 'center';
    g.fillText(NUMERAL[n], 100, 146);
    g.textAlign = 'left';
    g.fillStyle = C.ink; g.font = `600 38px ${FONT}`;
    g.fillText(`Wing ${NUMERAL[n]}`, 240, 66);
    g.font = `800 92px ${FONT}`;
    g.fillText(wing.name, 236, 168);
    g.fillStyle = C.wing[n]; g.fillRect(0, 250, 140, 10);
    g.fillStyle = '#2A2A2A'; g.font = `400 44px ${FONT}`;
    const lines = wrapText(g, wing.intro, 900).slice(0, 6);
    lines.forEach((l, i) => g.fillText(l, 0, 340 + i * 64));
    g.fillStyle = '#6A6A6A'; g.font = `500 30px ${FONT}`;
    g.fillText(`${wing.rooms.length} rooms and one escape room`, 0, 340 + lines.length * 64 + 36);
  }, { text: true });
}

/* ---------- Benches ---------- */
function bench(len) {
  const g = new THREE.Group();
  const seat = at(box(0.52, 0.1, len, mat('leather', { color: '#1E1E1E', roughness: 0.62 })), 0, 0.43, 0);
  const frameM = mat('benchFrame', { color: '#BDBDBD', metalness: 0.9, roughness: 0.35 });
  const legs = [-1, 1].map((s) => at(box(0.46, 0.38, 0.05, frameM), 0, 0.19, s * (len / 2 - 0.18)));
  const rail = at(box(0.05, 0.04, len - 0.36, frameM), 0, 0.08, 0);
  g.add(seat, ...legs, rail, blobShadow(1.0, len + 0.6));
  return g;
}

/* ---------- Halls ---------- */
function buildHallDecor(n, hall, wing, exhibits, L) {
  const H = HALL_H;
  const sm = decalMat('wall' + n, motif(n), C.wing[n]);
  // Supergraphic: the big one opposite the intro, echoes in the gaps between exhibits
  hall.add(onSideWall(plane(4.4, 3.25, sm), 1, -2.6, 1.65));
  for (const [z, s] of [[-9, -1], [-9, 1], [-15, -1], [-15, 1]]) {
    const p = onSideWall(plane(3.2, 2.36, sm), s, z, 1.75);
    if (s < 0) p.scale.x = -1;
    hall.add(p);
  }
  // End wall: the same motif, tone on tone behind the vault
  const em = decalMat('end' + n, motif(n), '#FFFFFF', 0.16);
  hall.add(at(plane(6.2, 4.58, em), 0, 2.29, -HALL_LEN + 0.006));
  // Intro wall text at the entrance
  if (wing) {
    const it = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.65), decalMat('intro' + n, introTexture(wing)));
    hall.add(onSideWall(it, -1, -2.6, 1.9));
  }
  // Threshold strip in the doorway
  const strip = at(plane(DOOR_W * 2, 0.34, M.wing(n)), 0, 0.004, 0);
  strip.rotation.x = -Math.PI / 2;
  hall.add(strip);

  // Light pools, wall scallops, and track fixtures aimed at each plinth
  const pools = [], washes = [], cans = [], lenses = [];
  const canGeo = new THREE.CylinderGeometry(0.06, 0.045, 0.2, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.05);
  const capGeo = new THREE.CircleGeometry(0.045, 12).rotateY(Math.PI).translate(0, 0, -0.05);
  const lensGeo = new THREE.CircleGeometry(0.055, 14).translate(0, 0, 0.145);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6);
  const dummy = new THREE.Object3D();
  const railX = 1.9;
  const aim = (from, to) => {
    dummy.position.copy(from); dummy.lookAt(to); dummy.updateMatrix();
    cans.push([canGeo, dummy.matrix.clone()], [capGeo, dummy.matrix.clone()]);
    lenses.push([lensGeo, dummy.matrix.clone()]);
    cans.push([stemGeo, new THREE.Matrix4().makeTranslation(from.x, from.y + 0.09, from.z)]);
  };
  const id = new THREE.Matrix4();
  for (const ex of exhibits) {
    if (ex.kind !== 'room') continue;
    const l = worldToHall(n, ex.anchor);
    const side = Math.sign(l.x) || 1;
    pools.push([new THREE.PlaneGeometry(2.7, 2.7).rotateX(-Math.PI / 2), id.clone().makeTranslation(l.x, 0.006, l.z)]);
    const wm = new THREE.Matrix4().makeRotationY(side < 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(side * (HALL_W - 0.005), 2.35, l.z);
    washes.push([new THREE.PlaneGeometry(2.8, 4.3), wm]);
    aim(new THREE.Vector3(side * railX, H - 0.2, l.z + 0.5), new THREE.Vector3(l.x, 1.1, l.z));
    aim(new THREE.Vector3(side * railX, H - 0.2, l.z - 0.6), new THREE.Vector3(side * HALL_W, 2.0, l.z - 0.2));
  }
  // fixtures for the gap graphics and the vault
  for (const z of [-9, -15]) for (const s of [-1, 1]) aim(new THREE.Vector3(s * railX, H - 0.2, z), new THREE.Vector3(s * HALL_W, 1.6, z));
  for (const s of [-1, 1]) aim(new THREE.Vector3(s * railX, H - 0.2, -HALL_LEN + 3), new THREE.Vector3(0, 1.8, -HALL_LEN));
  const lm = lightMats();
  if (pools.length) {
    const pm = merged(pools, lm.pool); pm.renderOrder = 0; hall.add(pm);
    hall.add(merged(washes, lm.wash));
  }
  hall.add(merged(cans, mat('fixture', { color: '#161616', roughness: 0.45, metalness: 0.3, side: THREE.DoubleSide })));
  hall.add(merged(lenses, basic('lens', { color: '#FFF3D6', toneMapped: false })));
  // end-wall pool in front of the vault
  const vp = at(plane(4.4, 3.0, lm.pool), 0, 0.006, -HALL_LEN + 1.3); vp.rotation.x = -Math.PI / 2; hall.add(vp);
  // Two ceiling tracks
  for (const s of [-1, 1]) hall.add(at(box(0.05, 0.04, HALL_LEN - 1.2, M.ink()), s * railX, H - 0.02, -HALL_LEN / 2 - 0.2));

  // Bench on the center line, between the middle pair of plinths
  const b = at(bench(1.9), 0, 0, -12);
  hall.add(b);
  L.obstacles.push(...[-11.45, -12.55].map((z) => { const p = hallToWorld(n, 0, 0, z); return { x: p.x, z: p.z, r: 0.62 }; }));
}

/* ---------- Lobby ---------- */
function buildLobbyDecor(scene, museum) {
  const g = new THREE.Group();
  const L = LOBBY;
  // Wordmark on the back wall, left of the Wing II doorway
  const word = tex(1024, 300, (c, w, h) => {
    const s = 124; // logo mark: a black box with three lit windows
    c.fillStyle = C.ink; c.fillRect(0, 22, s, s);
    c.fillStyle = C.lamp; [0, 1, 2].forEach((i) => c.fillRect(20 + i * 32, 48, 20, 20));
    c.fillStyle = C.ink; c.font = `900 170px ${FONT}`; c.textBaseline = 'alphabetic';
    c.fillText('Glassbox', s + 40, 150);
    c.font = `500 48px ${FONT}`; c.fillStyle = '#3A3A3A';
    c.fillText(museum?.tagline?.replace(/\.$/, '') || 'A museum for opening the black box of AI', 4, 252);
  }, { text: true });
  g.add(at(plane(5.7, 1.67, decalMat('wordmark', word)), -5.75, 3.55, -L + 0.125));
  // Floor inlay: a compass ring around the Black Box, one arc per wing pointing to its hall
  const inlay = tex(1024, 1024, (c, w) => {
    const k = w / 6.4, cx = w / 2;
    c.fillStyle = 'rgba(228,226,220,0.55)'; c.beginPath(); c.arc(cx, cx, 2.45 * k, 0, Math.PI * 2); c.fill();
    c.strokeStyle = C.ink; c.lineWidth = 3;
    c.beginPath(); c.arc(cx, cx, 2.95 * k, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, cx, 2.45 * k, 0, Math.PI * 2); c.stroke();
    for (let a = 0; a < 72; a++) {
      const t = (a / 72) * Math.PI * 2, r0 = (a % 6 === 0 ? 2.72 : 2.84) * k;
      c.lineWidth = a % 6 === 0 ? 4 : 2;
      c.beginPath(); c.moveTo(cx + Math.cos(t) * r0, cx + Math.sin(t) * r0); c.lineTo(cx + Math.cos(t) * 2.95 * k, cx + Math.sin(t) * 2.95 * k); c.stroke();
    }
    // canvas: up = north (Wing II), left = west (Wing I), right = east (Wing III)
    const dirs = { 1: Math.PI, 2: -Math.PI / 2, 3: 0 };
    c.lineWidth = 0.16 * k; c.lineCap = 'butt';
    for (const n of [1, 2, 3]) {
      c.strokeStyle = C.wing[n];
      c.beginPath(); c.arc(cx, cx, 2.6 * k, dirs[n] - 0.62, dirs[n] + 0.62); c.stroke();
    }
  });
  const ring = plane(6.4, 6.4, mat('inlay', { map: inlay, transparent: true, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.005;
  g.add(ring);
  // Desk details, in the desk's own frame
  const d = new THREE.Group();
  d.position.set(5.6, 0, 4.2); d.rotation.y = -0.6;
  d.add(at(box(2.72, 0.025, 0.025, M.brass()), 0, 0.99, 0.41));
  [1, 2, 3].forEach((n, i) => d.add(at(box(0.86, 0.07, 0.01, M.wing(n)), -0.87 + i * 0.87, 0.16, 0.355)));
  [1, 2, 3].forEach((n, i) => { const b = at(box(0.21, 0.012, 0.3, M.wing(n)), -0.95 + i * 0.05, 1.068 + i * 0.012, 0.05 - i * 0.02); b.rotation.y = 0.2 - i * 0.18; d.add(b); });
  const tab = at(box(0.36, 0.24, 0.012, M.ink()), 0.65, 1.2, -0.05); tab.rotation.x = -0.35; d.add(tab);
  d.add(at(box(0.08, 0.14, 0.06, M.ink()), 0.65, 1.1, -0.12));
  const bell = at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.brass()), 0.1, 1.06, 0.12); d.add(bell);
  d.traverse((o) => { if (o.isMesh) o.userData.action = { type: 'desk' }; });
  g.add(d);
  // Lobby track: a square of track lights around the skylight
  const H = LOBBY_H;
  for (const s of [-1, 1]) {
    g.add(at(box(11, 0.04, 0.05, M.ink()), 0, H - 0.02, s * 5.5));
    g.add(at(box(0.05, 0.04, 11, M.ink()), s * 5.5, H - 0.02, 0));
  }
  scene.add(g);
}

/** Dress the building. Returns extra walk obstacles ({x, z, r}) for the benches. */
export function buildDecor(scene, museum, halls, exhibits = []) {
  const L = { obstacles: [] };
  for (const n of [1, 2, 3]) {
    const wing = museum?.wings?.find((w) => w.n === n);
    buildHallDecor(n, halls[n], wing, exhibits.filter((e) => e.wing === n), L);
  }
  buildLobbyDecor(scene, museum);
  return L.obstacles;
}
