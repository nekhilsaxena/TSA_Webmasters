// The Hall of Honors: a marble rotunda with every plaque on its own pedestal.
// Learning plaques ring the walls; the eight secrets stand on a dark walnut dais under the oculus.
// Built cheap for Chromebooks: shared geometry and materials, instanced pedestals, 512px canvas textures,
// no shadow-casting lights, pixel ratio capped at 1.5 (1 on "low" quality).
// [perf] Low performance mode: no antialiasing (from the next load), 0.75x pixels (1x on small screens), no haze
// or light beam, still gems and glows, about 30fps, and no frames while the tab is hidden. Switches live.
//   const room = createPlaqueRoom(canvas, { plaques, isCalm, quality, onArrive, onPick })
//   room.goTo(id)  room.next()  room.prev()  room.current()  room.setPlaque(id, look)  room.reveal(id)  room.pause()  room.resume()
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { drawFace, palette, veins } from '../plaque-face.js';
import { ICONS } from '../achievements.js';
import { get as getSetting } from '../settings.js';

const R_OUT = 7.6, R_IN = 2.5, WALL_R = 10.4, WALL_H = 7;
const PL_W = 0.92, PL_H = 0.61;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const cssVar = (n, f) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;

function canvasTex(w, h, draw, { repeat = null, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/* ---------- Plaque faces at 512px (drawn at full size, then scaled down) ---------- */
const big = document.createElement('canvas');
function faceCanvas(st, name, tier, into) {
  drawFace(big, st, name, tier, 'color');
  const c = into || document.createElement('canvas');
  c.width = 512; c.height = 340;
  c.getContext('2d').drawImage(big, 0, 0, 512, 340);
  return c;
}
function glowCanvas(icon) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 340;
  const ctx = c.getContext('2d');
  ctx.translate(256 - 96, 170 - 96);
  ctx.scale(8, 8);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = cssVar('--gold-bright', '#DDBF74');
  ctx.shadowColor = cssVar('--gold', '#C3A050');
  for (const [w, blur] of [[2.6, 2.2], [1.6, 0.8]]) { ctx.lineWidth = w; ctx.shadowBlur = blur * 8; try { ctx.stroke(new Path2D(ICONS[icon] || ICONS.ask)); } catch {} }
  return c;
}

export function createPlaqueRoom(canvas, { plaques, isCalm = () => false, quality = 'auto', onArrive = () => {}, onPick = () => {} }) {
  let perf = getSetting('performance') === true; // [perf]
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low' && !perf, powerPreference: 'high-performance' });
  const pixelRatio = () => {
    if (perf) return Math.min(window.devicePixelRatio || 1, Math.min(window.innerWidth, window.innerHeight) < 600 ? 1 : 0.75); // [perf]
    return getSetting('quality') === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
  };
  renderer.setPixelRatio(pixelRatio());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(cssVar('--walnut-deep', '#1C130D'));
  const fog = new THREE.Fog(scene.background, 14, 30);
  scene.fog = perf ? null : fog;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 60);

  /* ---------- Architecture ---------- */
  const gold = new THREE.MeshStandardMaterial({ color: cssVar('--gold', '#C3A050'), metalness: 1, roughness: 0.32 });
  const walnut = new THREE.MeshStandardMaterial({ color: cssVar('--walnut', '#2E2018'), roughness: 0.55 });
  const floorTex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = cssVar('--paper-lift', '#EFEAE0'); ctx.fillRect(0, 0, w, h);
    veins(ctx, w, h, 9, 'rgba(120, 100, 76, 0.18)');
    ctx.translate(w / 2, h / 2);
    ctx.strokeStyle = cssVar('--gold', '#C3A050');
    for (const [r, lw] of [[250, 6], [236, 2], [140, 3], [70, 4]]) { ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(195, 160, 80, 0.35)'; // a gilt compass star inside the dais ring
    for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -136); ctx.lineTo(10, -76); ctx.lineTo(-10, -76); ctx.fill(); }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(WALL_R, 64), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.22, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const wallTex = canvasTex(256, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, cssVar('--paper-deep', '#C9BDA8')); g.addColorStop(1, cssVar('--paper', '#DCD3C4'));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    veins(ctx, w, h, 4, 'rgba(110, 92, 70, 0.16)');
    ctx.fillStyle = 'rgba(255, 250, 240, 0.4)'; ctx.fillRect(w / 2 - 26, 0, 52, h); // pilaster
    ctx.fillStyle = 'rgba(60, 40, 22, 0.14)'; for (let i = -18; i <= 18; i += 9) ctx.fillRect(w / 2 + i - 1.5, 30, 3, h - 60);
    ctx.fillStyle = cssVar('--walnut', '#2E2018'); ctx.fillRect(0, h - 70, w, 70); // walnut wainscot
    ctx.fillStyle = cssVar('--gold', '#C3A050'); ctx.fillRect(0, h - 74, w, 4); ctx.fillRect(0, 0, w, 6);
  }, { repeat: [14, 1] });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R, WALL_R, WALL_H, 56, 1, true), new THREE.MeshStandardMaterial({ map: wallTex, side: THREE.BackSide, roughness: 0.8 }));
  wall.position.y = WALL_H / 2;
  scene.add(wall);

  const domeTex = canvasTex(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, cssVar('--paper-deep', '#C9BDA8')); g.addColorStop(1, cssVar('--paper-lift', '#EFEAE0'));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(60, 40, 22, 0.16)'; // coffers
    for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) ctx.fillRect(col * 64 + 10, row * 52 + 40, 44, 34);
    ctx.fillStyle = cssVar('--gold', '#C3A050'); for (let col = 0; col < 8; col++) ctx.fillRect(col * 64, 0, 3, h);
  }, { repeat: [3, 1] });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(WALL_R, 40, 14, 0, Math.PI * 2, 0.16, Math.PI / 2 - 0.16), new THREE.MeshStandardMaterial({ map: domeTex, side: THREE.BackSide, roughness: 0.9 }));
  dome.position.y = WALL_H;
  scene.add(dome);
  const oculus = new THREE.Mesh(new THREE.CircleGeometry(WALL_R * Math.sin(0.16), 32), new THREE.MeshBasicMaterial({ color: 0xfff3d6 }));
  oculus.rotation.x = Math.PI / 2;
  oculus.position.y = WALL_H + WALL_R * Math.cos(0.16) - 0.02;
  scene.add(oculus);
  // A soft beam of light down onto the secrets' dais
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.1, WALL_H + 9, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.03, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = (WALL_H + 9) / 2;
  beam.visible = !perf;
  scene.add(beam);

  for (const [y, r, tube] of [[0.02, WALL_R - 0.05, 0.05], [WALL_H, WALL_R - 0.1, 0.12], [WALL_H - 0.35, WALL_R - 0.05, 0.04]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 96), gold);
    ring.rotation.x = Math.PI / 2; ring.position.y = y;
    scene.add(ring);
  }
  // The dais for the secrets: dark walnut, gold rim
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.6, 0.24, 48), new THREE.MeshStandardMaterial({ color: cssVar('--walnut-deep', '#1C130D'), roughness: 0.35, metalness: 0.1 }));
  dais.position.y = 0.12;
  scene.add(dais);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.035, 6, 96), gold);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.24;
  scene.add(rim);

  scene.add(new THREE.HemisphereLight(0xfff2dc, 0x3a2a1e, 1.1));
  const sun = new THREE.DirectionalLight(0xffe7bd, 1.4); sun.position.set(2, 12, 3); scene.add(sun);

  /* ---------- Pedestals (instanced) and plaques ---------- */
  const marble = new THREE.MeshStandardMaterial({ color: cssVar('--tier-marble', '#F4F0E8'), roughness: 0.28 });
  const blackMarble = new THREE.MeshStandardMaterial({ color: 0x241811, roughness: 0.25, metalness: 0.1 });
  const geo = {
    base: new THREE.BoxGeometry(0.9, 0.22, 0.9),
    column: new THREE.CylinderGeometry(0.27, 0.32, 0.95, 20),
    cap: new THREE.BoxGeometry(0.78, 0.07, 0.6),
    body: new THREE.BoxGeometry(PL_W + 0.04, PL_H + 0.04, 0.05),
    face: new THREE.PlaneGeometry(PL_W - 0.02, PL_H - 0.02),
    gem: new THREE.OctahedronGeometry(0.03, 0),
  };
  const n = plaques.length;
  const inst = (g, m) => { const im = new THREE.InstancedMesh(g, m, n); scene.add(im); return im; };
  const bases = inst(geo.base, walnut), caps = inst(geo.cap, gold);
  const colsOut = inst(geo.column, marble), colsIn = inst(geo.column, blackMarble);

  const tierBody = [0, 1, 2, 3, 4].map((t) => {
    const p = palette(t);
    return new THREE.MeshStandardMaterial({ color: t === 4 ? p.hi : p.lo, metalness: t === 0 || t === 4 ? 0 : 1, roughness: [0.9, 0.38, 0.25, 0.22, 0.3][t] });
  });
  const blackBody = new THREE.MeshStandardMaterial({ color: 0x0c0907, roughness: 0.85, metalness: 0 });
  const blackFace = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.95 });
  const gemMats = ['--wing-1', '--wing-2', '--wing-3', '--wing-4'].map((v) => { const c = cssVar(v, '#5B2E86'); return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.1, metalness: 0.3 }); });

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const outer = plaques.filter((p) => !p.secret), inner = plaques.filter((p) => p.secret);
  const spots = new Map(); // id -> { pos, target, group, face, body, angle, ... }
  const pickables = [bases, colsOut, colsIn];
  const instanceIds = [];
  let colOut = 0, colIn = 0;

  function place(p, i, angle, radius, inward) {
    const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius;
    const y0 = p.secret ? 0.24 : 0;
    const face = inward ? angle + Math.PI : angle; // yaw so the plaque faces the visitor's stop
    q.setFromAxisAngle(up, face);
    m4.compose(new THREE.Vector3(x, y0 + 0.11, z), q, one); bases.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, y0 + 0.69, z), q, one); (p.secret ? colsIn : colsOut).setMatrixAt(p.secret ? colIn++ : colOut++, m4);
    instanceIds.push({ mesh: p.secret ? 'in' : 'out', id: p.id });
    m4.compose(new THREE.Vector3(x, y0 + 1.2, z), q, one); caps.setMatrixAt(i, m4);

    const group = new THREE.Group();
    group.position.set(x, y0 + 1.55, z);
    group.rotation.set(0, face, 0, 'YXZ');
    group.rotateX(-0.22); // lean back like a lectern
    const body = new THREE.Mesh(geo.body, blackBody);
    const front = new THREE.Mesh(geo.face, blackFace);
    front.position.z = 0.026;
    group.add(body, front);
    group.userData.id = p.id;
    scene.add(group);
    pickables.push(group);

    const dir = new THREE.Vector3(Math.sin(face), 0, Math.cos(face));
    const target = new THREE.Vector3(x, y0 + 1.45, z);
    const pos = target.clone().addScaledVector(dir, 1.8).setY(y0 + 1.7);
    spots.set(p.id, { id: p.id, pos, target, group, body, front, gems: null, glow: null, glowT: 0, title: p.title, secret: p.secret });
  }
  outer.forEach((p, i) => place(p, plaques.indexOf(p), (28 + i * (304 / (outer.length - 1))) * Math.PI / 180, R_OUT, true));
  inner.forEach((p, i) => place(p, plaques.indexOf(p), (Math.PI * 2 * i) / inner.length + Math.PI / inner.length, R_IN, false));
  colsOut.count = colOut; colsIn.count = colIn;
  for (const im of [bases, caps, colsOut, colsIn]) im.instanceMatrix.needsUpdate = true;
  const order = [...outer, ...inner].map((p) => p.id);
  const inOrder = inner.map((p) => p.id), outOrder = outer.map((p) => p.id);

  const OVERVIEW = { id: 'overview', pos: new THREE.Vector3(0, 4.4, 9.9), target: new THREE.Vector3(0, 0.9, -2.2), title: 'The whole hall' };
  spots.set('overview', OVERVIEW);
  const stops = ['overview', ...order];

  /** look: { earned, tier, st, name } or { earned: false } */
  function setPlaque(id, look) {
    const s = spots.get(id);
    if (!s?.group) return;
    if (s.gems) { s.gems.forEach((g) => s.group.remove(g)); s.gems = null; }
    if (!look.earned) {
      s.body.material = blackBody;
      if (s.front.material !== blackFace) { s.front.material.map?.dispose(); s.front.material.dispose(); s.front.material = blackFace; }
      return;
    }
    s.body.material = tierBody[look.tier];
    const c = faceCanvas(look.st, look.name, look.tier, s.front.material.map?.image);
    if (s.front.material === blackFace) {
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      s.front.material = new THREE.MeshStandardMaterial({ map, roughness: 0.3, metalness: look.tier === 4 ? 0 : 0.85 });
    } else { s.front.material.map.needsUpdate = true; s.front.material.metalness = look.tier === 4 ? 0 : 0.85; }
    if (look.tier === 4) {
      s.gems = gemMats.map((m, i) => { const g = new THREE.Mesh(geo.gem, m); g.position.set((i % 2 ? 1 : -1) * (PL_W / 2 - 0.07), (i < 2 ? 1 : -1) * (PL_H / 2 - 0.07), 0.04); s.group.add(g); return g; });
    }
  }

  /** Fade a glowing icon onto a black plaque (undiscovered plaques show their icon, never the earned look). */
  function reveal(id, icon) {
    const s = spots.get(id);
    if (!s?.group || s.front.material !== blackFace) return;
    if (!s.glow) {
      const t = new THREE.CanvasTexture(glowCanvas(icon)); t.colorSpace = THREE.SRGBColorSpace;
      s.glow = new THREE.Mesh(geo.face, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.glow.position.z = 0.03;
      s.group.add(s.glow);
    }
    s.glowT = isCalm() ? 1 : Math.max(s.glowT, 0.001);
    s.glow.material.opacity = isCalm() ? 1 : s.glow.material.opacity;
  }
  function hideReveals(except) {
    for (const s of spots.values()) if (s.glow && s.id !== except) { s.glowT = 0; s.glow.material.opacity = 0; }
  }

  /* ---------- Camera: guided stops, glides around the rotunda, gentle mouse look ---------- */
  let here = 'overview', tween = null;
  const pos = OVERVIEW.pos.clone(), tgt = OVERVIEW.target.clone();
  const polar = (v) => ({ a: Math.atan2(v.x, v.z), r: Math.hypot(v.x, v.z), y: v.y });
  const fromPolar = ({ a, r, y }, out) => out.set(Math.sin(a) * r, y, Math.cos(a) * r);
  function lerpPolar(A, B, e, lift, out) {
    let da = B.a - A.a;
    da = ((da + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return fromPolar({ a: A.a + da * e, r: A.r + (B.r - A.r) * e, y: A.y + (B.y - A.y) * e + lift }, out);
  }
  function goTo(id, { instant = false } = {}) {
    const s = spots.get(id);
    if (!s) return;
    here = id;
    hideReveals(id);
    if (instant || isCalm()) { pos.copy(s.pos); tgt.copy(s.target); tween = null; onArrive(id); return; }
    const A = polar(pos), B = polar(s.pos);
    let da = Math.abs(((B.a - A.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const dist = da * Math.max(A.r, B.r) + Math.abs(A.r - B.r) + Math.abs(A.y - B.y);
    tween = { A, B, TA: polar(tgt), TB: polar(s.target), t0: performance.now(), dur: THREE.MathUtils.clamp(500 + dist * 140, 700, 2200), lift: Math.min(0.8, dist * 0.06), id };
  }
  const step = (d) => { const i = stops.indexOf(here); goTo(stops[(i + d + stops.length) % stops.length]); };

  let lookX = 0, lookY = 0, aimX = 0, aimY = 0;
  window.addEventListener('pointermove', (e) => {
    aimX = (e.clientX / window.innerWidth) * 2 - 1;
    aimY = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { aimX = aimY = 0; });

  /* ---------- Picking ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObjects(pickables, true)) {
      if (hit.object === bases && hit.instanceId != null) return plaques[hit.instanceId]?.id;
      if (hit.object === colsOut) return outOrder[hit.instanceId];
      if (hit.object === colsIn) return inOrder[hit.instanceId];
      let o = hit.object;
      while (o && !o.userData.id) o = o.parent;
      if (o) return o.userData.id;
    }
    return null;
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('click', (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const id = pick(e.clientX, e.clientY);
    if (id) onPick(id);
  });
  let hoverAt = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (performance.now() - hoverAt < 80) return;
    hoverAt = performance.now();
    canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : '';
  });

  /* ---------- Loop ---------- */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // [mobile] keep about 50° across on a phone held upright, as in main.js
    camera.fov = Math.min(85, Math.max(w < 700 ? 68 : 56, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) * h / w))));
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // [perf] Switching live: pixels, haze and the beam follow the setting (antialiasing waits for a reload)
  window.addEventListener('glassbox:settings', (e) => {
    const k = e.detail?.key;
    if (k !== 'performance' && k !== 'quality' && k != null) return;
    perf = getSetting('performance') === true;
    renderer.setPixelRatio(pixelRatio());
    resize();
    scene.fog = perf ? null : fog;
    beam.visible = !perf;
  });

  const clock = new THREE.Clock();
  const look = new THREE.Vector3();
  let lastDraw = 0;
  function frame(now) {
    if (document.hidden) return; // [perf] nothing while the tab is hidden
    if (perf && now - lastDraw < 1000 / 30 - 4) return; // [perf] about 30 frames a second
    lastDraw = now;
    const dt = Math.min(clock.getDelta(), 0.1);
    const calm = isCalm();
    const still = calm || perf; // [perf] gems spin and glows pulse only outside low performance mode
    if (tween) {
      const t = Math.min(1, (performance.now() - tween.t0) / tween.dur);
      const e = ease(t);
      lerpPolar(tween.A, tween.B, e, Math.sin(Math.PI * e) * tween.lift, pos);
      lerpPolar(tween.TA, tween.TB, e, 0, tgt);
      if (t >= 1) { const id = tween.id; tween = null; onArrive(id); }
    }
    const k = calm ? 1 : 1 - Math.exp(-dt * 2.5);
    lookX += ((calm ? 0 : aimX) - lookX) * k;
    lookY += ((calm ? 0 : aimY) - lookY) * k;
    camera.position.copy(pos);
    camera.lookAt(look.copy(tgt));
    camera.rotateY(-lookX * 0.14);
    camera.rotateX(-lookY * 0.08);
    for (const s of spots.values()) {
      if (s.glow && s.glowT > 0) {
        s.glowT = Math.min(1, s.glowT + dt * 1.2);
        s.glow.material.opacity = calm ? 1 : ease(s.glowT) * (perf ? 1 : 0.85 + 0.15 * Math.sin(clock.elapsedTime * 2.4));
      }
      if (s.gems && !still) s.gems.forEach((g, i) => { g.rotation.z += dt * (0.8 + i * 0.1); });
    }
    renderer.render(scene, camera);
  }
  let running = false;
  const resume = () => { if (!running) { running = true; clock.getDelta(); renderer.setAnimationLoop(frame); } };
  const pause = () => { running = false; renderer.setAnimationLoop(null); };
  resume();

  return {
    goTo, next: () => step(1), prev: () => step(-1), current: () => here, stops: () => stops,
    titleOf: (id) => spots.get(id)?.title || '', setPlaque, reveal, pause, resume,
  };
}
