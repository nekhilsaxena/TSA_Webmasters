// The dig comic's 3D stage: one renderer for the open comic, in a 16:10 frame.
// Renders on demand: frames only while the camera glides or (not calm, not Low performance) the idle runs,
// and never while the canvas is off screen or the page hidden. Going live or not dispatches
// glassbox:comic { live } on window, so the museum behind can stop drawing.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isCalm } from '../../shell.js';
import { get } from '../../settings.js';
import { checkComic, setOf } from './rules.js?v=20261217-1';
import { createWorld } from './world.js?v=20261217-1';
import { frameShot, glide, place } from './shots.js?v=20261217-1';

const W = 800, H = 500; // stage units, the frame's 16:10 (comic-stage.js layoutWords)
const DARK = 0x1c130d; // --walnut-deep: the dark gallery around the case
const low = () => get('performance') === true;

/**
 * A stage for one comic in frame. Rejects with Error('invalid' | 'no-webgl' | 'models').
 * show(i, { animate }) resolves true if it was still the latest show() when it finished, false if overtaken.
 */
export async function createDigStage(frame, comic) {
  if (checkComic(comic).length) throw new Error('invalid');
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'low-power' });
  if (!gl) throw new Error('no-webgl');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  // A malformed model (a missing contract node) throws in createWorld: the same text fallback as a missing one
  const world = await createWorld(comic).catch((err) => { console.warn('Dig comic models are not usable.', err); return null; });
  if (!world) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw new Error('models');
  }

  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;
  const { scene } = world;
  scene.background = new THREE.Color(DARK);
  scene.fog = new THREE.Fog(DARK, 9, 18);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = env; // the gilt is metal: without an environment it goes black
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 40);
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
  canvas.setAttribute('aria-hidden', 'true');
  frame.append(canvas);

  const size = () => {
    const w = frame.clientWidth || W, h = frame.clientHeight || Math.round(w * H / W);
    renderer.setPixelRatio(low() ? 1 : Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const draw = () => renderer.render(scene, camera);
  size();

  let disposed = false, live = false, raf = 0, inView = true, gliding = 0;
  let seq = 0, current = -1, shotNow = null, move = null;
  const t0 = performance.now();
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (!isCalm() && !low()) world.idle((now - t0) / 1000);
    draw();
  };
  // Run the loop only when there is something to move and someone to see it.
  const sync = () => {
    const want = !disposed && inView && !document.hidden && (gliding > 0 || (!isCalm() && !low()));
    if (want && !raf) raf = requestAnimationFrame(tick);
    if (!want && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (want !== live) {
      live = want;
      window.dispatchEvent(new CustomEvent('glassbox:comic', { detail: { live } }));
    }
  };
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); });
  io.observe(canvas);
  const onVis = () => sync();
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(() => { size(); if (!raf) draw(); });
  ro.observe(frame);
  const onSettings = () => { size(); sync(); if (!raf) draw(); };
  window.addEventListener('glassbox:settings', onSettings);

  // A short lantern-dark fade on the canvas; resolves at its end.
  const fade = (a, b) => canvas.animate([{ filter: `brightness(${a})` }, { filter: `brightness(${b})` }], { duration: 150, easing: 'ease-in-out', fill: 'forwards' })
    .finished.then((f) => { if (b === 1) f.cancel(); }, () => {});
  const stopFades = () => canvas.getAnimations().forEach((a) => a.cancel()); // anything else lands at full brightness

  // Resolves true if this call is still the latest when it finishes, false if a later show() overtook it
  // (then the world is staged for that later panel: drop this call's result).
  async function show(i, { animate = true } = {}) {
    const my = ++seq;
    const latest = () => my === seq && !disposed;
    move?.cancel();
    move = null;
    const calm = isCalm() || low();
    const newSet = current < 0 || setOf(comic, i) !== setOf(comic, current);
    const faded = newSet && current >= 0 && animate && !isCalm();
    if (faded) {
      await fade(1, 0);
      if (!latest()) return false;
    } else stopFades();
    current = i;
    world.stage(i);
    const to = frameShot(world, i, camera.aspect);
    if (animate && !calm && !newSet && shotNow) {
      // From where the camera is now, which may be partway through a glide that was cut short
      const dir = camera.getWorldDirection(new THREE.Vector3());
      const from = { pos: camera.position.clone(), fov: camera.fov, look: camera.position.clone().addScaledVector(dir, camera.position.distanceTo(shotNow.look)) };
      shotNow = to;
      move = glide(camera, from, to, 700, (k) => world.blend(k));
      gliding++;
      sync();
      await move.done;
      gliding--;
      sync();
      if (!raf && !disposed) draw();
      return latest();
    }
    shotNow = to;
    world.blend(1);
    place(camera, to);
    if (!raf) draw();
    if (faded) await fade(0, 1);
    return latest();
  }

  return {
    canvas,
    renderer,
    show,
    /** Each staged cast member's head-top in stage units (800 x 500): [{ who, sx, top }]. */
    heads() {
      camera.updateMatrixWorld();
      return world.heads().map(({ who, at }) => {
        const p = at.project(camera);
        return { who, sx: (p.x + 1) / 2 * W, top: (1 - p.y) / 2 * H };
      });
    },
    /** Panel i's final shot, small, as an image URL; the visible picture doesn't move. */
    async thumb(i, width = 160) {
      const cam = camera.clone();
      world.stage(i, false);
      world.blend(1);
      place(cam, frameShot(world, i, camera.aspect));
      renderer.render(scene, cam);
      const out = document.createElement('canvas');
      out.width = width;
      out.height = Math.round(width * H / W);
      out.getContext('2d').drawImage(canvas, 0, 0, out.width, out.height); // same task as the render, so the buffer is still there
      if (current >= 0) { world.stage(current, false); world.blend(1); }
      draw(); // put the visible picture back before the browser paints
      return out.toDataURL('image/webp', 0.8);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      move?.cancel();
      sync();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('glassbox:settings', onSettings);
      world.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
