// share one Three.js renderer across game screens
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export { THREE };

/** check whether this browser can draw WebGL */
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

  // give every set the same warm main light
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

  const set = new THREE.Group();   // clear the current scene when we switch screens
  scene.add(set);

  /* fit the stage to its space */
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  /* set the mood with lighting */
  /** point the main light across the set */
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

  /* frame the scene */
  const target = controls.target;
  let flight = null;
  /** glide to the new position and finish when we arrive */
  function fly({ pos, look, fov = camera.fov }, ms = 1400) {
    const p0 = camera.position.clone(), t0 = target.clone(), f0 = camera.fov;
    const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...look);
    flight?.done();
    // drop the old drag limits while moving
    controls.minDistance = 0; controls.maxDistance = Infinity; controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
    if (calm || ms <= 0) {
      camera.position.copy(p1); target.copy(t1); camera.fov = fov; camera.updateProjectionMatrix(); controls.update();
      if (orbiting) orbit(true, orbitOpts);
      return Promise.resolve();
    }
    controls.enabled = false;
    // arc over the scenery on longer moves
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
  /** drag to look around the current view */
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

  /* register the things you can tap */
  const picks = new Map();   // save the click and hover actions together
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let hovered = null, downAt = null;
  /** let the whole object respond including its children */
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
    if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return; // ignore the click after orbiting
    const o = hit(e);
    if (o) picks.get(o).click?.(e);
  });

  /* run the animation loop */
  const jobs = new Set();
  /** call this every frame until we unsubscribe */
  function onFrame(fn) { jobs.add(fn); return () => jobs.delete(fn); }
  /** ease from 0 to 1 over the requested time */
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

  /** clear the set before building the next screen */
  function clear() {
    for (const o of [...set.children]) { set.remove(o); dispose(o); }
    picks.clear(); hovered = null; canvas.style.cursor = '';
    jobs.clear(); orbit(false);
  }

  return {
    THREE, scene, camera, renderer, canvas, set, calm, light, fly, orbit, pickable, onFrame, tween, clear,
    /** where the camera is looking */
    target,
    describe(text) { canvas.setAttribute('aria-label', text); },
    destroy() { renderer.setAnimationLoop(null); ro.disconnect(); clear(); renderer.dispose(); canvas.remove(); },
  };
}

/** free the object's own stuff and keep shared models */
export function dispose(root) {
  root.traverse((o) => {
    if (o.userData.shared) return;
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) if (!m.userData?.shared) { m.map?.dispose(); m.dispose(); }
  });
}
