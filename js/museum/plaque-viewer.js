// The Plaque Hall's 3D viewer: a beveled plaque you can orbit, pan and zoom, in a museum niche.
// const v = createPlaqueViewer(canvas, { isCalm });  v.show(status, name, tier)  v.setTier(t)  v.setName(n)  v.stop()
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { drawFace, palette, veins, FACE_W, FACE_H } from '../plaque-face.js';

const PW = 3, PH = 2; // plaque size in world units (matches the 1024 x 680 face)

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function backdropTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 768;
  const ctx = c.getContext('2d');
  const css = (n, f) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;
  const g = ctx.createLinearGradient(0, 0, 0, 768);
  g.addColorStop(0, css('--paper-deep', '#C9BDA8')); g.addColorStop(1, css('--paper', '#DCD3C4'));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 768);
  veins(ctx, 1024, 768, 3, 'rgba(110, 92, 70, 0.16)');
  // A walnut niche with a gold arch, where the plaque hangs
  ctx.fillStyle = css('--walnut', '#2E2018');
  ctx.beginPath(); ctx.moveTo(262, 768); ctx.lineTo(262, 300); ctx.arc(512, 300, 250, Math.PI, 0); ctx.lineTo(762, 768); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = css('--gold', '#C3A050'); ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(250, 768); ctx.lineTo(250, 300); ctx.arc(512, 300, 262, Math.PI, 0); ctx.lineTo(774, 768); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(236, 768); ctx.lineTo(236, 300); ctx.arc(512, 300, 276, Math.PI, 0); ctx.lineTo(788, 768); ctx.stroke();
  // Pilasters
  for (const x of [80, 944]) { ctx.fillStyle = 'rgba(255, 250, 240, 0.35)'; ctx.fillRect(x - 34, 0, 68, 768); ctx.fillStyle = 'rgba(60, 40, 22, 0.12)'; for (let i = -24; i <= 24; i += 12) ctx.fillRect(x + i - 2, 0, 4, 768); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const BODY = {
  0: { metalness: 0, roughness: 0.92 },
  1: { metalness: 1, roughness: 0.38 },
  2: { metalness: 1, roughness: 0.24 },
  3: { metalness: 1, roughness: 0.2 },
  4: { metalness: 0, roughness: 0.3 },
};

export function createPlaqueViewer(canvas, { isCalm = () => false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--walnut-deep').trim() || '#1C130D');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  const HOME = new THREE.Vector3(0, 0.15, 5.4);
  camera.position.copy(HOME);

  // Museum backdrop: stone wall with a walnut niche, and a plinth ledge below
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({ map: backdropTexture(), roughness: 0.85 }));
  wall.position.set(0, 0.6, -2.6);
  scene.add(wall);
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 1.2), new THREE.MeshStandardMaterial({ color: 0x3d2b20, roughness: 0.6 }));
  ledge.position.set(0, -1.55, -0.4);
  scene.add(ledge);

  // Lights: a warm spotlight from above, a cool fill, a rim
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x2e2018, 0.55));
  const spot = new THREE.SpotLight(0xffe2a8, 60, 16, 0.55, 0.6, 1.6);
  spot.position.set(1.4, 4.2, 4.6);
  scene.add(spot, spot.target);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5); fill.position.set(-4, 1, 3); scene.add(fill);
  const glow = new THREE.PointLight(0xffd27a, 0, 8); glow.position.set(0, 0.4, 2.2); scene.add(glow);

  // The plaque
  const group = new THREE.Group();
  scene.add(group);
  const shape = roundedRect(PW, PH, 0.14);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 10 });
  bodyGeo.translate(0, 0, -0.06);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  const faceCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const metalCanvas = document.createElement('canvas');
  const map = new THREE.CanvasTexture(faceCanvas); map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  for (const t of [map, bumpMap, metalnessMap]) t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const faceMat = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3.2, metalnessMap, metalness: 1, roughness: 0.3 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.04, (PW - 0.04) * FACE_H / FACE_W), faceMat);
  face.position.z = 0.112;
  group.add(face);

  // Gem accents on the marble tier: one per wing, set in the corners
  const gemColors = ['--wing-1', '--wing-2', '--wing-3', '--wing-4'].map((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#5B2E86');
  const gems = gemColors.map((col, i) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ color: col, metalness: 0.3, roughness: 0.08, emissive: col, emissiveIntensity: 0.35 }));
    m.position.set((i % 2 ? 1 : -1) * (PW / 2 - 0.2), (i < 2 ? 1 : -1) * (PH / 2 - 0.2), 0.16);
    m.scale.z = 0.5;
    group.add(m);
    return m;
  });

  // Controls: orbit, pan and zoom, clamped
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.6;
  controls.maxDistance = 8;
  controls.minPolarAngle = 0.5;
  controls.maxPolarAngle = Math.PI - 0.6;
  controls.screenSpacePanning = true;
  controls.listenToKeyEvents(canvas);
  controls.keyPanSpeed = 20;
  const limit = new THREE.Vector3(1.6, 1.1, 0.5);
  controls.addEventListener('change', () => controls.target.clamp(limit.clone().negate(), limit));
  let lastTouch = -1e9;
  controls.addEventListener('start', () => { lastTouch = performance.now(); });
  controls.addEventListener('end', () => { lastTouch = performance.now(); });

  let st = null, name = '', tier = 1, spin = 0, pulse = 0;
  function paint() {
    if (!st) return;
    drawFace(faceCanvas, st, name, tier, 'color');
    drawFace(bumpCanvas, st, name, tier, 'bump');
    drawFace(metalCanvas, st, name, tier, 'metal');
    map.needsUpdate = bumpMap.needsUpdate = metalnessMap.needsUpdate = true;
    const p = palette(tier);
    const b = BODY[tier] || BODY[0];
    bodyMat.color.set(tier === 4 ? p.hi : p.lo);
    bodyMat.metalness = b.metalness; bodyMat.roughness = b.roughness;
    faceMat.roughness = b.roughness + 0.06;
    faceMat.metalness = tier === 0 ? 0 : 1; // the metal mask keeps marble stone and the inlay gold
    faceMat.bumpScale = tier === 4 ? 2 : 3.2;
    gems.forEach((g) => { g.visible = tier === 4; });
    if (tier === 4) { // a gold frame around the marble body
      bodyMat.color.set(p.hi);
    }
  }

  function resize() {
    const w = canvas.clientWidth || 600, h = canvas.clientHeight || 400;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);
  resize();

  const clock = new THREE.Clock();
  let running = false;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.1);
    const calm = isCalm();
    const idle = performance.now() - lastTouch > 3500;
    if (spin > 0) {
      const step = Math.min(spin, dt * 7);
      group.rotation.y += step; spin -= step;
    } else if (idle && !calm) group.rotation.y += dt * 0.35;
    if (pulse > 0) { pulse = Math.max(0, pulse - dt); glow.intensity = 30 * Math.sin((pulse / 1.2) * Math.PI); }
    gems.forEach((g, i) => { if (g.visible && !calm) g.rotation.z += dt * (0.6 + i * 0.1); });
    controls.update();
    renderer.render(scene, camera);
  }

  return {
    show(status, visitorName, t) {
      st = status; name = visitorName || ''; tier = t;
      group.rotation.set(0, 0, 0);
      this.reset();
      paint();
      if (!running) { running = true; clock.getDelta(); renderer.setAnimationLoop(frame); }
      lastTouch = performance.now();
    },
    setTier(t, { ceremony = false } = {}) {
      tier = t; paint();
      if (ceremony) { pulse = 1.2; if (!isCalm()) spin = Math.PI * 2; }
      lastTouch = performance.now();
    },
    setName(n) { name = n || ''; paint(); },
    reset() { camera.position.copy(HOME); controls.target.set(0, 0, 0); group.rotation.set(0, 0, 0); controls.update(); lastTouch = performance.now(); },
    rotate(dir) { group.rotation.y += dir * 0.35; lastTouch = performance.now(); },
    zoom(dir) {
      const d = camera.position.clone().sub(controls.target);
      const len = THREE.MathUtils.clamp(d.length() * (dir > 0 ? 0.85 : 1.18), controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(d.setLength(len));
      lastTouch = performance.now();
    },
    stop() { running = false; renderer.setAnimationLoop(null); },
    dispose() { this.stop(); ro?.disconnect(); controls.dispose(); renderer.dispose(); },
  };
}
