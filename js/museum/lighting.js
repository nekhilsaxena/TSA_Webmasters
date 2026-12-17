// Light with intent: one warm key per area that comes down through its oculus or skylight and casts
// real shadows (re-aimed and re-fitted when the visitor changes area), a cool sky fill, a few spotlights
// on the exhibits nearest the camera, warm lamps, distance haze and dust drifting in the beams.
// Quality tiers come from Settings (3D quality) or ?quality=low|auto|high for testing.
//   low:  no shadows, no AO, no bloom, 1x pixels, two spotlights
//   auto: 1024 shadows, bloom, AO only while the GPU holds 50fps+ (blur.js decides); phones drop to low
//   high: 2048 shadows, bloom and AO
//   [perf] low performance mode: the low tier and less: one hemisphere plus the key (no shadows), no fill,
//   spots, lamps or other point lights, no haze, dust or light cones. Emissive and painted light stays.
import * as THREE from 'three';
import { get as getSetting, weakDevice } from '../settings.js';
import { ROT, HALL, VEST, DESK, FLOOR, hallToWorld } from './layout.js';
import { onZone, onBuilt } from './decor.js';

/* ---------- Quality ---------- */
const PARAM = new URLSearchParams(location.search).get('quality');
export { weakDevice };
/** [perf] Low performance mode (Settings, the top-bar switch, or ?preview=performance:1 for testing). */
export const perfMode = () => getSetting('performance') === true;
/** The tier in force: 'low' | 'auto' | 'high'. Low performance mode is always 'low'. */
export function tier() {
  if (perfMode()) return 'low'; // [perf]
  const q = ['low', 'auto', 'high'].includes(PARAM) ? PARAM : getSetting('quality');
  return q === 'auto' && weakDevice() ? 'low' : (q || 'auto');
}
/** Shared with blur.js (the post chain): what this frame should draw. */
export const post = { tier: 'auto', bloom: true, ao: false, calm: false, perf: false };

/* ---------- Areas: where each key comes from and the box its shadows must cover ---------- */
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const WARM = '#FFD9A6';
// box: [x0, x1, y0, y1, z0, z1] in the wing's own frame (lobby: world); dir: toward the light, same frame
const AREAS = {
  lobby: { box: [-9.4, 9.4, 0, 8.8, -9.4, 9.4], dir: v3(0.3, 1, -0.42), key: 3.4, fog: [30, 120] },   // backlit from the far side, so shadows fall toward the visitor
  1: { n: 1, box: [-6.9, 6.9, -3.2, 8.2, -44.4, 1.2], dir: v3(0.42, 1, -0.5), key: 3.6, fog: [16, 80] },
  2: { n: 2, box: [-11.3, 11.3, 0, 9.4, HALL[2].c - 11.4, 1.2], dir: v3(0.22, 1, -0.3), key: 3.0, fog: [18, 90] },
  3: { n: 3, box: [-7.4, 7.4, 0, 10.2, HALL[3].z1 - 4.4, 1.2], dir: v3(0.38, 1, -0.45), key: 3.4, fog: [16, 80] },
  4: { n: 4, box: [-8.4, 8.4, 0, FLOOR[4] + 7.3, HALL[4].lab.z1 - 0.5, 3.0], dir: v3(0.25, 1, -0.38), key: 3.2, fog: [18, 90] },
  5: { n: 5, box: [-6.9, 6.9, FLOOR[5], FLOOR[5] + 7.3, HALL[5].z1 - 0.5, 1.2], dir: v3(0.3, 1, -0.4), key: 3.2, fog: [18, 90] },
  // Underground: the key is weak and the lanterns and spots do the work, so the dig stays dim and warm
  6: { n: 6, box: [-5.9, 5.9, FLOOR[6], 3.4, HALL[6].z1 - 0.4, 1.0], dir: v3(0.2, 1, 0.6), key: 0.9, fog: [10, 50] },
  // The Menagerie's glasshouse: daylight through the glazed roof, the pendants warm the cases
  7: { n: 7, box: [-5.4, 5.4, 0, 5.8, HALL[7].z1 - 0.4, 1.0], dir: v3(0.25, 1, -0.4), key: 2.4, fog: [16, 80] },
};
function areaFrame(id) {
  const A = AREAS[id], [x0, x1, y0, y1, z0, z1] = A.box;
  const toW = (x, y, z) => (A.n ? hallToWorld(A.n, x, y, z) : v3(x, y, z));
  const corners = [];
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) corners.push(toW(x, y, z));
  const center = toW((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const origin = toW(0, 0, 0);
  const dir = toW(A.dir.x, A.dir.y, A.dir.z).sub(origin).normalize();
  const up = toW(0, 0, -1).sub(origin).normalize();   // shadow camera's "up": along the hall
  return { corners, center, dir, up, key: A.key, fog: A.fog };
}

/* ---------- Spotlight and lamp candidates per area ---------- */
function spotFor(target, front, { up = 3.4, out = 1.3, lux = 5, angle = 0.42 } = {}) {
  const f = front.clone().setY(0).normalize();
  const pos = target.clone().addScaledVector(f, out).add(v3(0, up, 0));
  return { pos, target: target.clone(), power: lux * pos.distanceToSquared(target), angle };
}
function spotCandidates(exhibits) {
  const by = { lobby: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
  // The oculus spot on the Black Box always comes first in the rotunda
  by.lobby.push({ key: 'oculus', fixed: true, pos: v3(0.9, 17.4, 1.5), target: v3(0, 1.5, 0), power: 4.5 * 17 * 17, angle: 0.15, penumbra: 0.6 });
  const desk = v3(DESK.x, 1.05, DESK.z);
  by.lobby.push({ key: 'desk', ...spotFor(desk, desk.clone().negate(), { up: 3.6, out: 1.2, lux: 4 }) });
  for (const th of [-Math.PI * 0.75, Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.25]) {
    const r = ROT.r - 0.4, t = v3(Math.sin(th) * r, th === Math.PI * 0.25 || th === -Math.PI * 0.25 ? 1.6 : 3.3, Math.cos(th) * r);
    by.lobby.push({ key: 'wall' + th.toFixed(2), ...spotFor(t, t.clone().negate(), { up: 3.0, out: 2.2, lux: 3.2, angle: 0.5 }) });
  }
  for (const e of exhibits) {
    const t = e.view.target.clone(), front = e.view.pos.clone().sub(t);
    const esc = e.kind === 'escape';
    by[e.wing]?.push({ key: e.id, ...spotFor(t, front, esc ? { up: 4.2, out: 2.4, lux: 4.5, angle: 0.5 } : { up: 3.3, out: 1.25, lux: 6 }) });
  }
  return by;
}
function lampCandidates() {
  const L = (n, x, y, z, color, power) => ({ pos: hallToWorld(n, x, y, z), color, power });
  const H2 = HALL[2], H4 = HALL[4], F = FLOOR[4], lz = (H4.lab.z0 + H4.lab.z1) / 2, vz = (VEST.z0 + 0.1 + VEST.z1) / 2;
  return {
    lobby: [1, 2, 3].map((n) => L(n, 0, 5.8, vz, '#FFC98A', 22)),
    1: [L(1, 0, 5.8, vz, '#FFC98A', 22), L(1, 0, -1.4, HALL[1].stair.z1 + 1.2, '#5BFFB0', 10)],
    2: [L(2, 0, 1.5, H2.c, '#FFCF7A', 9), ...[60, 120, -60, -120].map((d) => { const t = (d * Math.PI) / 180; return L(2, Math.sin(t) * 6.3, 1.25, H2.c + Math.cos(t) * 6.3, '#FFD58A', 5); })],
    3: [-10, -20, -30].map((z) => L(3, 0, 6.8, z, '#FFC58A', 40)),
    4: [L(4, 0, 10.3, -7, '#FFC58A', 40), L(4, 0, F + 4.6, lz, '#FFD9A0', 18), L(4, 0, 1.9, H4.foot + 0.15, '#FFC98A', 6), L(4, -H4.lab.hw - 6, F + 4.6, H4.lab.door.z, '#FFC98A', 16)], // ... and the Auditorium
    5: HALL[5].zs.map((z) => L(5, 0, FLOOR[5] + 4.5, z, '#FFC98A', 16)),   // the Workshop's copper pendants
    6: [L(6, 0, FLOOR[6] + 3.4, -15.5, '#FFB870', 22), L(6, 0, FLOOR[6] + 3.4, -23.5, '#FFB870', 22), L(6, 0, -1.2, -5.5, '#FFB870', 8)], // the dig's lanterns
    7: HALL[7].cases.map((z) => L(7, 0, 3.4, z, '#FFD49A', 14)),   // the Menagerie's brass pendants
  };
}

/* ---------- Dust motes: a small Points system per beam, drifting on the GPU ---------- */
const DUST = {
  lobby: [{ c: v3(0.45, 0, 0.75), r: 1.6, y: [0.6, 14], n2: 420 }],
  1: [{ n: 1, box: [-3.6, 3.6, 0.6, 7.2, -35, -4], n2: 900 }],
  2: [{ n: 2, c: [0, HALL[2].c], r: 2.3, y: [1.2, 15], n2: 520 }],
  3: [{ n: 3, box: [-3.4, 3.4, 0.6, 9.2, -33, -5], n2: 760 }],
  4: [{ n: 4, box: [-2.4, 2.4, FLOOR[4] + 0.8, FLOOR[4] + 6.8, -32, -20], n2: 420 }, { n: 4, box: [-3, 3, 1, 13, -14, -1], n2: 260 }],
  5: [{ n: 5, box: [-1.6, 1.6, FLOOR[5] + 0.8, FLOOR[5] + 6.8, -18, -2], n2: 380 }],
  6: [{ n: 6, box: [-4.5, 4.5, FLOOR[6] + 0.3, FLOOR[6] + 4, -26, -12], n2: 520 }],   // stone dust in the lantern light
};
const dustMat = () => new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uScale: { value: 500 }, uColor: { value: new THREE.Color('#FFE4B8') }, uOpacity: { value: 0.55 } },
  vertexShader: /* glsl */`
    attribute float aSeed;
    uniform float uTime, uScale;
    varying float vA;
    void main() {
      vec3 p = position;
      float s = aSeed * 6.2831;
      p.x += sin(uTime * 0.11 + s) * 0.35 + sin(uTime * 0.37 + s * 3.0) * 0.06;
      p.z += cos(uTime * 0.09 + s * 1.7) * 0.35;
      p.y += sin(uTime * 0.05 + s * 2.3) * 0.5;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = uScale * (0.010 + 0.014 * fract(aSeed * 13.7)) / -mv.z;
      vA = (0.35 + 0.65 * fract(aSeed * 7.3)) * (0.6 + 0.4 * sin(uTime * 0.6 + s * 5.0)) * smoothstep(0.4, 2.5, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uOpacity;
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d) * vA * uOpacity;
      gl_FragColor = vec4(uColor * a, a);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
function buildDust(scene, mat) {
  const out = {};
  for (const [zone, vols] of Object.entries(DUST)) {
    const pos = [], seed = [];
    let s = 7 + zone.length * 31;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (const V of vols) {
      const count = V.n2;
      for (let i = 0; i < count; i++) {
        let p;
        if (V.box) { const [x0, x1, y0, y1, z0, z1] = V.box; p = hallToWorld(V.n, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), z0 + r() * (z1 - z0)); }
        else {
          const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * V.r, y = V.y[0] + r() * (V.y[1] - V.y[0]);
          p = V.n ? hallToWorld(V.n, V.c[0] + Math.cos(a) * rr, y, V.c[1] + Math.sin(a) * rr) : v3(V.c.x + Math.cos(a) * rr * (0.5 + y / 28), y, V.c.z + Math.sin(a) * rr * (0.5 + y / 28));
        }
        pos.push(p.x, p.y, p.z); seed.push(r());
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false; pts.visible = false; pts.raycast = () => {};
    scene.add(pts);
    out[zone] = pts;
  }
  return out;
}

/* ---------- Faint light cones over the exhibits (fake volumetrics, one merged mesh per area) ---------- */
function buildCones(scene, exhibits) {
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color('#FFE0AE') }, strength: { value: 0.075 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = uv.y; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 color; uniform float strength; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.5); float a = f * strength * smoothstep(1.0, 0.35, vY) * smoothstep(0.0, 0.3, vY); gl_FragColor = vec4(color * a, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const parts = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const e of exhibits) {
    if (e.kind !== 'room' || !parts[e.wing]) continue;
    const t = e.view.target, base = FLOOR[e.wing] + 0.9, top = base + 4.4;
    const g = new THREE.CylinderGeometry(0.1, 0.72, top - base, 20, 1, true).translate(t.x, (top + base) / 2, t.z);
    parts[e.wing].push(g);
  }
  const out = {};
  for (const [n, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const merged = list.length === 1 ? list[0] : mergeList(list);
    const mesh = new THREE.Mesh(merged, m);
    mesh.renderOrder = 3; mesh.visible = false; mesh.raycast = () => {};
    scene.add(mesh); out[n] = mesh;
  }
  return out;
}
function mergeList(list) {
  // Small local merge (positions, normals, uvs; all non-indexed after toNonIndexed)
  const geos = list.map((g) => g.toNonIndexed());
  const total = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of geos) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

/* ---------- Shadow flags, set once by walking the finished scene ---------- */
function isLit(m) { return m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial); }
function flagShadows(root) {
  const box = new THREE.Box3();
  let top = root; while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);                                   // world boxes need world matrices
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!isLit(m) || m.visible === false) return;
    const glassy = m.transparent && (m.opacity < 0.9 || m.depthWrite === false);
    if (glassy || m.blending === THREE.AdditiveBlending) return;
    o.receiveShadow = true;
    if (m.side === THREE.BackSide) return;                        // domes, vaults, inside walls: light comes through
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    const flat = box.max.y - box.min.y < 0.06;
    if (flat && box.min.y > 3.5) return;                          // coffered ceiling planes stay open to the sky
    if (flat && box.max.y < 0.05) return;                         // floor inlays don't need to cast
    o.castShadow = true;
  });
}

/** Per-material reflections: polished marble, lacquer and gilt keep strong reflections while matte stone
 *  and plaster take the low global fill. (scene.environmentIntensity overrides envMapIntensity unless a
 *  material has its own envMap, so those materials get one.) */
function tuneReflections(root, env) {
  const seen = new Set();
  if (!env) return;
  root.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      if (seen.has(m) || !m.isMeshStandardMaterial || m.envMap) continue;
      seen.add(m);
      if (m.envMapIntensity !== 1) m.envMap = env;                                   // set on purpose (floors, stone)
      else if (m.metalness >= 0.5) { m.envMap = env; m.envMapIntensity = 0.9; }       // gilt, brass, iron
      else if (m.roughness <= 0.25) { m.envMap = env; m.envMapIntensity = 0.55; }     // polished marble, lacquer
      else continue;
      m.needsUpdate = true;
    }
  });
}

/* ---------- The rig ---------- */
export function createLighting(renderer, scene, camera, { exhibits = [], isCalm = () => false } = {}) {
  const tierNow = () => tier();
  post.tier = tierNow();
  // Depth precision: a 5 cm near plane left 3 mm floor inlays fighting the floor 30 m down a hall
  if (camera.near < 0.1) { camera.near = 0.1; camera.updateProjectionMatrix(); }

  // Hemisphere and environment are fill only now: low, so the key and the lamps carry the scene
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  if (hemi) { hemi.color.set('#FFE7C7'); hemi.groundColor.set('#3B2C1E'); hemi.intensity = 0.28; }
  scene.environmentIntensity = 0.3;

  // Warm key with shadows, re-aimed per area
  const key = new THREE.DirectionalLight(WARM, 2.6);
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.035; key.shadow.radius = 3;
  scene.add(key, key.target);
  // Cool sky fill from the opposite side, no shadows
  const fill = new THREE.DirectionalLight('#A9BEDD', 0.3);
  scene.add(fill, fill.target);

  // Spotlights (a fixed pool, so shader programs never change) and two warm lamps
  const SPOTS = 4, LAMPS = 2;
  const spots = Array.from({ length: SPOTS }, () => {
    const l = new THREE.SpotLight('#FFE3B8', 0, 0, 0.42, 0.65, 2);
    scene.add(l, l.target);
    return { l, key: null, c: null, k: 0 };
  });
  const lamps = Array.from({ length: LAMPS }, () => {
    const l = new THREE.PointLight('#FFC98A', 0, 0, 2);
    scene.add(l);
    return { l, c: null, k: 0 };
  });
  const spotC = spotCandidates(exhibits), lampC = lampCandidates();

  // Haze
  const fogColor = new THREE.Color('#2E241B');
  const fog = new THREE.Fog(fogColor, 30, 120);
  scene.fog = fog;
  scene.background = fogColor.clone();

  // Dust and cones
  const dm = dustMat();
  const dust = buildDust(scene, dm);
  const cones = buildCones(scene, exhibits);

  flagShadows(scene);
  tuneReflections(scene, scene.environment);
  onBuilt((g) => { flagShadows(g); tuneReflections(g, scene.environment); });   // halls built after first paint

  /* Area changes: blend the key's direction and the shadow box over half a second */
  const frames = Object.fromEntries(Object.keys(AREAS).map((k) => [k, areaFrame(k)]));
  let zone = 'lobby', from = null, to = frames.lobby, blend = 1, blendAt = 0, first = true;
  const cur = { center: to.center.clone(), dir: to.dir.clone(), up: to.up.clone(), key: to.key, fog: [...to.fog], corners: to.corners.map((c) => c.clone()) };
  const tmp = new THREE.Vector3();
  function fit() {
    key.position.copy(cur.center).addScaledVector(cur.dir, 40);
    key.target.position.copy(cur.center);
    fill.position.copy(cur.center).add(tmp.set(-cur.dir.x * 30, 18, -cur.dir.z * 30));
    fill.target.position.copy(cur.center);
    key.updateMatrixWorld(); key.target.updateMatrixWorld();
    const cam = key.shadow.camera;
    cam.position.copy(key.position); cam.up.copy(cur.up); cam.lookAt(cur.center); cam.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const c of cur.corners) {
      tmp.copy(c).applyMatrix4(cam.matrixWorldInverse);
      x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); z0 = Math.min(z0, tmp.z); z1 = Math.max(z1, tmp.z);
    }
    cam.left = x0 - 0.3; cam.right = x1 + 0.3; cam.bottom = y0 - 0.3; cam.top = y1 + 0.3;
    cam.near = Math.max(0.1, -z1 - 2); cam.far = -z0 + 2;
    cam.updateProjectionMatrix();
    key.intensity = cur.key;
    if (scene.fog) { scene.fog.near = cur.fog[0]; scene.fog.far = cur.fog[1]; }
  }
  fit();

  function setZone(z) {
    const id = z == null ? 'lobby' : String(z);
    if (!AREAS[id] || id === zone) return;
    zone = id;
    from = { center: cur.center.clone(), dir: cur.dir.clone(), up: cur.up.clone(), key: cur.key, fog: [...cur.fog], corners: cur.corners.map((c) => c.clone()) };
    to = frames[id];
    blend = isCalm() || first ? 1 : 0; blendAt = performance.now(); first = false;   // arriving by a jump: no blend
    if (blend === 1) applyBlend(1);
    for (const [k, p] of Object.entries(dust)) p.visible = k === id && post.tier !== 'low';
    for (const [k, m] of Object.entries(cones)) m.visible = k === id && !post.perf; // [perf]
    pickTick = 0;
  }
  function applyBlend(k) {
    const e = k * k * (3 - 2 * k);
    const A = from || to;
    cur.center.lerpVectors(A.center, to.center, e);
    cur.dir.lerpVectors(A.dir, to.dir, e).normalize();
    cur.up.lerpVectors(A.up, to.up, e);
    if (cur.up.lengthSq() < 1e-4) cur.up.copy(to.up); else cur.up.normalize();
    cur.key = A.key + (to.key - A.key) * e;
    cur.fog = [A.fog[0] + (to.fog[0] - A.fog[0]) * e, A.fog[1] + (to.fog[1] - A.fog[1]) * e];
    cur.corners.forEach((c, i) => c.lerpVectors(A.corners[i], to.corners[i], e));
    fit();
  }
  onZone(setZone);

  /* Spots and lamps follow the camera within the area */
  let pickTick = 0;
  function assign(pool, wanted, place) {
    const keep = new Set(wanted.map((c) => c.key ?? c));
    for (const s of pool) if (s.c && !keep.has(s.c.key ?? s.c)) { s.c = null; }
    for (const c of wanted) {
      if (pool.some((s) => s.c === c)) continue;
      const free = pool.find((s) => !s.c);
      if (!free) break;
      free.c = c; free.k = 0; place(free.l, c);
    }
  }
  function pick(camPos) {
    const nSpots = post.tier === 'low' ? 2 : SPOTS;
    const list = spotC[zone] || [];
    const fixed = list.filter((c) => c.fixed);
    const near = list.filter((c) => !c.fixed).sort((a, b) => a.target.distanceToSquared(camPos) - b.target.distanceToSquared(camPos));
    assign(spots, [...fixed, ...near].slice(0, nSpots), (l, c) => {
      l.position.copy(c.pos); l.target.position.copy(c.target); l.target.updateMatrixWorld();
      l.angle = c.angle ?? 0.42; l.penumbra = c.penumbra ?? 0.65;
    });
    const lc = (lampC[zone] || []).slice().sort((a, b) => a.pos.distanceToSquared(camPos) - b.pos.distanceToSquared(camPos)).slice(0, LAMPS);
    assign(lamps, lc, (l, c) => { l.position.copy(c.pos); l.color.set(c.color); });
  }

  /* Quality */
  function applyTier() {
    post.tier = tierNow();
    const shadows = post.tier !== 'low';
    const size = post.tier === 'high' ? 2048 : 1024;
    if (renderer.shadowMap.enabled !== shadows) {
      renderer.shadowMap.enabled = shadows;
      scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    }
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    key.castShadow = shadows;
    if (key.shadow.mapSize.x !== size) { key.shadow.mapSize.set(size, size); key.shadow.map?.dispose(); key.shadow.map = null; }
    post.bloom = post.tier !== 'low';
    for (const [k, p] of Object.entries(dust)) p.visible = k === zone && post.tier !== 'low';
    applyPerf();
  }
  // [perf] Low performance mode: one hemisphere plus the key, nothing else. Hiding a light (rather than
  // dimming it to 0) takes it out of every shader, so this one switch recompiles the scene's programs once.
  const ours = new Set([key, fill, ...spots.map((s) => s.l), ...lamps.map((s) => s.l)]);
  let perfSet = null;
  function applyPerf() {
    const on = perfMode();
    if (on === perfSet) return;
    perfSet = post.perf = on;
    fill.visible = !on;
    for (const s of [...spots, ...lamps]) s.l.visible = !on;
    scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight || o.isRectAreaLight) && !ours.has(o)) o.visible = !on; }); // the Black Box lamp
    scene.fog = on ? null : fog;                                                   // no haze
    if (hemi) hemi.intensity = on ? 0.95 : 0.28;                                   // the hemisphere carries what the spots and lamps did
    scene.environmentIntensity = on ? 0.55 : 0.3;
    for (const [k, m] of Object.entries(cones)) m.visible = k === zone && !on;      // no light cones
    pickTick = 0;                                                                  // off again: place spots and lamps now
    fit();
  }
  applyTier();
  window.addEventListener('glassbox:settings', (e) => { const k = e.detail?.key; if (k === 'quality' || k === 'performance' || k == null) applyTier(); });

  let t = 0, last = performance.now();
  function update(frameDt, camPos) {
    // Fades run on the wall clock, so a slow device still finishes them on time
    const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
    post.calm = isCalm();
    if (blend < 1) { blend = Math.min(1, (now - blendAt) / 600); applyBlend(blend); }
    if (camPos && !post.perf && --pickTick <= 0) { pickTick = 12; pick(camPos); }   // [perf] no spots or lamps to place
    const fade = post.calm ? 1 : Math.min(1, dt * 2.5);
    for (const s of spots) { s.k += ((s.c ? 1 : 0) - s.k) * fade; s.l.intensity = s.c ? s.c.power * s.k : 0; }
    for (const s of lamps) { s.k += ((s.c ? 1 : 0) - s.k) * fade; s.l.intensity = s.c ? s.c.power * s.k : 0; }
    if (post.perf) return;                                        // [perf] no spots, lamps or dust to fade or drift
    if (!post.calm) t += Math.min(frameDt, 0.1);                 // Calm mode: the dust holds still
    dm.uniforms.uTime.value = t;
    dm.uniforms.uScale.value = renderer.domElement.height * 0.9;
  }

  return { update, setZone, applyTier, key, fill, spots, lamps, get zone() { return zone; } };
}
