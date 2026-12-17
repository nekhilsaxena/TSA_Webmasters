// The Menagerie's 3D stage: one three.js renderer behind every screen. A screen builds its set into stage.set,
// flies the camera to it, registers what can be clicked, and adds per-frame work; the stage clears all of that
// when the screen changes. Calm mode: the camera cuts instead of flying and tweens land at once.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export { THREE };

/** True when this browser can draw WebGL. */
export function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch { return false; }
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function createStage(host, { calm = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'mg-stage__canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The Menagerie');
  host.append(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1C130D');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  // Lights every set shares: a warm key that casts shadows, and a dim sky fill. Sets add their own lamps.
  const hemi = new THREE.HemisphereLight('#FFF1D6', '#3A2A1C', 0.9);
  const key = new THREE.DirectionalLight('#FFE7C4', 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(hemi, key, key.target);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 300);
  camera.position.set(0, 3, 6);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !calm;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enabled = false;

  const set = new THREE.Group();   // the current screen's scene; cleared on every screen change
  scene.add(set);

  /* ---------- Size ---------- */
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  /* ---------- Light and look ---------- */
  /** Aim the key light (from `from` toward `at`) over a square shadow area `size` wide; set the fill and background. */
  function light({ from = [4, 8, 5], at = [0, 0, 0], size = 12, key: k = 2.2, fill = 0.9, sky = '#FFF1D6', ground = '#3A2A1C', bg = '#1C130D', fog = null, env = 0.55 } = {}) {
    key.position.set(...from); key.target.position.set(...at); key.intensity = k;
    const c = key.shadow.camera; c.left = c.bottom = -size / 2; c.right = c.top = size / 2; c.near = 0.5; c.far = 60; c.updateProjectionMatrix();
    hemi.intensity = fill; hemi.color.set(sky); hemi.groundColor.set(ground);
    scene.background.set(bg);
    if (!fog) scene.fog = null;
    else if (scene.fog) { scene.fog.color.set(bg); [scene.fog.near, scene.fog.far] = fog; }
    else scene.fog = new THREE.Fog(bg, fog[0], fog[1]);
    scene.environmentIntensity = env;
  }

  /* ---------- Camera ---------- */
  const target = controls.target;
  let flight = null;
  /** Fly to a pose { pos, look, fov }. Resolves on arrival. In Calm mode it cuts. */
  function fly({ pos, look, fov = camera.fov }, ms = 1400) {
    const p0 = camera.position.clone(), t0 = target.clone(), f0 = camera.fov;
    const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...look);
    flight?.done();
    // Drag limits belong to the old pose: lift them for the flight, re-centre them on landing
    controls.minDistance = 0; controls.maxDistance = Infinity; controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
    if (calm || ms <= 0) {
      camera.position.copy(p1); target.copy(t1); camera.fov = fov; camera.updateProjectionMatrix(); controls.update();
      if (orbiting) orbit(true, orbitOpts);
      return Promise.resolve();
    }
    controls.enabled = false;
    // Arc up a little on the way, so long flights pass over the furniture rather than through it
    const lift = Math.min(2.5, p0.distanceTo(p1) * 0.15);
    return new Promise((resolve) => {
      const start = performance.now();
      flight = {
        step(now) {
          const t = Math.min(1, (now - start) / ms), e = ease(t);
          camera.position.lerpVectors(p0, p1, e).y += Math.sin(Math.PI * e) * lift;
          target.lerpVectors(t0, t1, e);
          camera.lookAt(target);
          camera.fov = f0 + (fov - f0) * e; camera.updateProjectionMatrix();
          if (t >= 1) this.done();
        },
        done() { flight = null; if (orbiting) orbit(true, orbitOpts); resolve(); },
      };
    });
  }
  let orbiting = false, orbitOpts = {};
  /** Let the visitor drag to look around the current pose, within limits (radians from the pose). */
  function orbit(on = true, opts = {}) {
    const { yaw = 0.6, pitch = [0.35, 1.35], dist = null } = opts;
    orbiting = on; orbitOpts = opts;
    controls.enabled = on && !flight;
    const a = controls.getAzimuthalAngle();
    controls.minAzimuthAngle = on ? a - yaw : -Infinity; controls.maxAzimuthAngle = on ? a + yaw : Infinity;
    [controls.minPolarAngle, controls.maxPolarAngle] = pitch;
    const d = camera.position.distanceTo(target);
    controls.minDistance = dist ? dist[0] : d * 0.6; controls.maxDistance = dist ? dist[1] : d * 1.4;
  }

  /* ---------- Things to click ---------- */
  const picks = new Map();   // object -> { click, hover }
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let hovered = null, downAt = null;
  /** Make obj (and its children) clickable. hover(on) is called as the pointer enters and leaves. */
  function pickable(obj, click, hover = null) {
    picks.set(obj, { click, hover });
    return () => { picks.delete(obj); if (hovered === obj) hovered = null; };
  }
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects([...picks.keys()], true);
    for (const h of hits) { for (let o = h.object; o; o = o.parent) if (picks.has(o)) return o; }
    return null;
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const o = hit(e);
    if (o === hovered) return;
    picks.get(hovered)?.hover?.(false);
    hovered = o;
    picks.get(o)?.hover?.(true);
    canvas.style.cursor = o ? 'pointer' : '';
  });
  canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('click', (e) => {
    if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return; // that was a drag to orbit
    const o = hit(e);
    if (o) picks.get(o).click?.(e);
  });

  /* ---------- Frames ---------- */
  const jobs = new Set();
  /** fn(dt, time) runs every frame until the returned off() is called or the screen changes. */
  function onFrame(fn) { jobs.add(fn); return () => jobs.delete(fn); }
  /** Run fn(e) for e from 0 to 1 over ms (eased); resolves at the end. Calm: fn(1) at once. */
  function tween(ms, fn, curve = ease) {
    if (calm || ms <= 0) { fn(1); return Promise.resolve(); }
    return new Promise((resolve) => {
      const start = performance.now();
      const off = onFrame(() => { const t = Math.min(1, (performance.now() - start) / ms); fn(curve(t)); if (t >= 1) { off(); resolve(); } });
    });
  }
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta()), now = performance.now();
    flight?.step(now);
    for (const fn of [...jobs]) fn(dt, now / 1000);
    if (controls.enabled) controls.update();
    renderer.render(scene, camera);
  });

  /** Empty the set for the next screen: its objects, clicks, frame work and orbit. */
  function clear() {
    for (const o of [...set.children]) { set.remove(o); dispose(o); }
    picks.clear(); hovered = null; canvas.style.cursor = '';
    jobs.clear(); orbit(false);
  }

  return {
    THREE, scene, camera, renderer, canvas, set, calm, light, fly, orbit, pickable, onFrame, tween, clear,
    /** The point the camera looks at (a THREE.Vector3; move it with the camera when driving the camera yourself). */
    target,
    describe(text) { canvas.setAttribute('aria-label', text); },
    destroy() { renderer.setAnimationLoop(null); ro.disconnect(); clear(); renderer.dispose(); canvas.remove(); },
  };
}

/** Free what an object made for itself. Shared models (userData.shared) keep their geometry and materials. */
export function dispose(root) {
  root.traverse((o) => {
    if (o.userData.shared) return;
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) if (!m.userData?.shared) { m.map?.dispose(); m.dispose(); }
  });
}
