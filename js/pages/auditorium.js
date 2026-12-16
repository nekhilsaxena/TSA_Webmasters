// The Auditorium page: a 3D theatre, framed by black bars, where the Expedition plays as a film.
// Sets up the renderer, picture passes, camera rig, score and player, then hands the timeline to
// js/auditorium/director.js. ?chapter=N starts at chapter N (judge tour and testing).
import * as THREE from 'three';
import { getJSON, isCalm } from '../shell.js';
import * as Settings from '../settings.js';
import { palette, mats, hex } from '../auditorium/kit.js';
import { createRig } from '../auditorium/rig.js';
import { createPost } from '../auditorium/post.js';
import { createScore } from '../auditorium/score.js';
import { createPlayer } from '../auditorium/player.js';
import { createDirector } from '../auditorium/director.js';
import { createTouch } from '../auditorium/touch.js';
import { SEAT } from '../auditorium/theatre.js';

const root = document.querySelector('[data-film]');
const canvas = root.querySelector('canvas');
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, String(v)); } catch {} return null; };

async function boot() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { root.querySelector('.au-loading').textContent = 'The Auditorium needs 3D graphics, which this browser has turned off.'; return; }
  const perf = Settings.get('performance') === true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, perf ? 1 : 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const C = palette();
  const scene = new THREE.Scene();
  scene.background = C.walnutDeep.clone().multiplyScalar(0.25);
  scene.fog = new THREE.FogExp2(C.walnutDeep.clone().multiplyScalar(0.4), 0.012);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);
  const [data, map] = await Promise.all([getJSON('data/expedition.json'), getJSON('data/expedition/map.json')]);

  const prefs = { C, M: mats(C), gentle: store('glassbox.film.gentle') === '1', read: false, cc: store('glassbox.film.captions') !== '0',
    muted: Settings.get('sound') === false || store('glassbox.film.muted') === '1', volume: Number(store('glassbox.film.volume') ?? 0.8) };
  const score = createScore({ muted: prefs.muted, volume: prefs.volume });
  let dipEl = root.querySelector('.au-dip');
  const dip = (fn) => new Promise((res) => { dipEl.classList.add('is-on'); setTimeout(() => { fn(); dipEl.classList.remove('is-on'); res(); }, 220); });
  const rig = createRig(camera, { calm: isCalm, gentle: () => prefs.gentle, dip });
  rig.set(SEAT.pos, SEAT.target);
  const post = createPost(renderer, scene, camera, { perf });

  let director = null;
  const on = {
    onward: () => director.onward(), seek: (s) => director.seek(s), toggle: () => director.toggle(), skip: () => director.skip(),
    /** Back to the start of this chapter, or to the one before if you are already near its start. */
    prev: () => { const i = director.chapter, into = director.time - director.starts[i]; director.seek(director.starts[into > 3 || i === 0 ? i : i - 1]); },
    mute(m) { prefs.muted = m; score.setOn(!m); player.setMuted(m); store('glassbox.film.muted', m ? 1 : 0); },
    volume(v) { prefs.volume = v; score.setVolume(v); store('glassbox.film.volume', v); if (prefs.muted && v > 0) on.mute(false); },
    cc(v) { prefs.cc = v; player.setCC(v); store('glassbox.film.captions', v ? 1 : 0); },
    gentle(v) { prefs.gentle = v; store('glassbox.film.gentle', v ? 1 : 0); if (v) rig.drift(false); },
    read(v) { prefs.read = v; if (!v) speechSynthesis?.cancel(); },
    exit() { speechSynthesis?.cancel(); score.stop(); location.href = 'index.html?view=auditorium'; }, // back to your seat in the museum's theatre
  };
  const player = createPlayer({ overlay: root.querySelector('.au-overlay'), top: root.querySelector('.au-top'), bottom: root.querySelector('.au-bottom') }, { chapters: data.chapters, starts: data.chapters.map((_, i) => data.chapters.slice(0, i).reduce((a, c) => a + c.duration, 0)), total: data.chapters.reduce((a, c) => a + c.duration, 0), state: prefs, on });
  const pointer = { x: 0, y: 0, on: false }; // where the mouse is over the picture, for the candles to shy away from
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1; pointer.y = 1 - ((e.clientY - r.top) / r.height) * 2; pointer.on = true; });
  canvas.addEventListener('pointerleave', () => { pointer.on = false; });
  director = createDirector({ data, map, scene, camera, renderer, rig, post, score, player, prefs, pointer,
    onFinish: () => player.showEnd('The end of the expedition', `Your question, "${director.question}", went in as words and came out as one likely next word. Now take the parts apart yourself.`, [
      { label: 'Go to the Undercroft', href: 'index.html?view=undercroft' },
      { label: 'Back to the museum', href: 'index.html?view=auditorium' },
      { label: 'Watch again', onClick: () => director.replay() },
    ]) });
  const touch = createTouch({ canvas, camera, overlay: root.querySelector('.au-overlay'), getSets: () => director.touchable, C });
  window.__auditorium = { director, rig, scene, camera, renderer, prefs };

  /* ---------- Size, input, loop ---------- */
  const stage = root.querySelector('.au-stage');
  const resize = () => {
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1; // the picture between the bars
    renderer.setSize(w, h, false); post.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
    camera.aspect = w / h;
    rig.setBaseFov(w / h < 0.8 ? 72 : 50); // phones see more of the stage
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage); resize();
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input[type="text"], textarea')) { if (e.key === 'Escape') e.target.blur(); return; }
    if (rig.key(e, true)) { e.preventDefault(); return; }
    const k = e.key;
    if (k === 'Escape') { if (!player.closeMenu()) on.exit(); }
    else if (k === ' ' || k === 'k') { if (e.target.closest?.('button, a, input')) return; e.preventDefault(); if (director.held) director.onward(); else director.toggle(); }
    else if (k === 'ArrowRight' && !e.target.closest?.('input')) director.seek(director.time + 5);
    else if (k === 'ArrowLeft' && !e.target.closest?.('input')) director.seek(director.time - 5);
    else if (k === 'n') director.skip();
    else if (k === 'c') on.cc(!prefs.cc);
    else if (k === 'm') on.mute(!prefs.muted);
    else return;
    player.show();
  });
  addEventListener('keyup', (e) => rig.key(e, false));
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; rig.drag(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY }; });

  const n = Number(new URLSearchParams(location.search).get('chapter'));
  if (n > 1) director.seek(director.starts[Math.min(n, director.chapters.length) - 1]);
  const clock = new THREE.Clock();
  let errors = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
    try { director.tick(dt, t); touch.update(dt); post.render(t); }
    catch (err) { if (errors++ < 3) console.error(err); }
  });
  root.querySelector('.au-loading').remove();
  root.classList.add('is-ready');
  document.documentElement.style.setProperty('--au-bg', hex(scene.background));
}
boot().catch((err) => { console.error(err); const l = root.querySelector('.au-loading'); if (l) l.textContent = 'The Auditorium could not open. Try reloading the page.'; });
