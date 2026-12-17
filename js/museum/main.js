// Glassbox 3D museum: boots the scene, wires clicks, keys, progress and the glass panel.
import * as THREE from 'three';
import { getJSON, isCalm } from '../shell.js';
import * as P from '../progress.js';
import { createRenderer, createScene, buildBuilding, buildDesk, setPortalProgress, NUMERAL } from './scene.js';
import { buildBlackBox } from './blackbox.js';
import { buildExhibits, animateExhibits, openEscape } from './exhibits.js';
import { createNav, SPOTS, zoneOf } from './nav.js'; // [nav] guided stops
import { zoneAt, groundY } from './walkmap.js'; // [walk] cheap zone check for the render loop, floor height for picks
const FLOOR_HIT = { type: 'floor' }; // [walk]
import { createBlur } from './blur.js'; // [nav] glide motion blur
import { createHUD } from './hud.js';
import { buildDecor, showZone } from './decor.js';
import { createProgressHud } from './progress-hud.js'; // [achievements] level bar, XP pop-ups, rank ceremony
import { createLighting } from './lighting.js'; // [lighting]
import { useHDRI } from './env.js';
import { firstView } from './models/glb.js';
import { buildStatues } from './statues.js';
import { get as getSetting } from '../settings.js'; // [perf]
import { play, EASE } from '../motion.js';
import { startIntro } from './flyover.js'; // [intro] the cinematic landing

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('[data-hud="canvas"]');
const card = document.querySelector('[data-hud="card"]');
const status = document.querySelector('[data-hud="status"]');
const bar = document.querySelector('[data-hud="bar"]');
const enterBtn = document.querySelector('[data-hud="enter"]');
// The three ground-floor wings. The Lab has its own name upstairs.
const WING_NAMES = { 1: 'How It Works', 2: 'Learning With It', 3: 'Living With It' };

// Without WebGL, the visitor goes to the same museum without 3D.
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}
// The loading card: what is being built, and how far along it is.
function progress(text, f) { if (status) status.textContent = text; if (bar) bar.style.setProperty('--p', f); }

// Build the museum in stages, so the loading card can say what it is doing.
async function boot() {
  if (!hasWebGL()) { location.replace('classic.html'); return; }
  progress('Hanging the signs', 0.15);
  const fontsReady = Promise.all([
    document.fonts?.load(`800 80px "Libre Franklin"`), document.fonts?.load(`900 80px "Libre Franklin"`), document.fonts?.load(`600 40px "Libre Franklin"`),
  ]).catch(() => {});
  const [museum] = await Promise.all([getJSON('data/museum.json'), Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2500))])]);
  progress('Building the galleries', 0.45);
  await new Promise((r) => requestAnimationFrame(r));

  const renderer = createRenderer(canvas);
  const scene = createScene(renderer);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 120);
  const { building, halls } = buildBuilding(scene);
  buildStatues(halls); // Blender statues flanking each hall portal (first, so Wing II's pair downloads while the rest builds)
  const box = buildBlackBox(scene);
  buildDesk(scene);
  const exhibits = buildExhibits(scene, museum, halls);
  const byId = new Map(exhibits.map((e) => [e.id, e]));
  buildDecor(scene, museum, halls); // rotunda, vestibules and the four themed halls (decor.js, halls.js)
  const lighting = createLighting(renderer, scene, camera, { exhibits, isCalm }); // [lighting] key, shadows, spots, haze, dust
  showZone(exhibits, 'lobby'); // [perf] the first view's visibility (low performance mode hides the far halls' exhibits too)
  progress('Placing the exhibits', 0.8);

  // [nav] Guided stops, plus [walk] free walking: keys, the walk pad and clicking the floor.
  const nav = createNav(camera, canvas, { isCalm, exhibits, hero: box.hero });
  const blur = createBlur(renderer, scene, camera, { isCalm, nav, force: params.has('glide') });
  window.museumNav = nav.api; // [nav] public API: goTo(stopIdOrRoomId), current(), onArrive(fn)

  /* ---------- Progress on the Black Box and plinths ---------- */
  const syncProgress = () => {
    box.setLatches(P.latches());
    for (const e of exhibits) e.badge.visible = P.isDone(e.id);
    for (const n of [1, 2, 3, 4]) setPortalProgress(n, P.punches(n).length / (P.ROOM_IDS[n]?.length || 1)); // gold arcs on the portals
  };
  syncProgress();
  P.onChange(() => { syncProgress(); hud.refresh(); needFrame = true; });
  window.addEventListener('storage', () => { syncProgress(); hud.refresh(); });

  /* ---------- Opening exhibits ---------- */
  let openId = null;
  let needFrame = true; // [perf] draw the next frame even if low performance mode would hold the view
  let selfDispatch = null;
  // Turn the camera to an exhibit, and hold still while its room panel is open.
  async function frameExhibit(id) {
    const ex = byId.get(id);
    if (!ex) return;
    hud.setZone(ex.wing, { force: true });
    openId = id;
    document.body.dataset.open = id;
    nav.pause(true); showRing(null); // [walk] no walking while a room is open
    nav.setHere(id); // [nav]
    await nav.glide(ex.view.pos, ex.view.target);
    if (openId === id) nav.setShift(true);
  }
  async function openExhibit(id) {
    hud.showTip(null); // the hover name tag would sit on top of the room panel
    await frameExhibit(id);
    if (openId !== id) return;
    if (window.__gbNoPanel) { location.href = `room.html?id=${encodeURIComponent(id)}`; return; }
    selfDispatch = id;
    // Where the exhibit stands on screen: the room panel unfolds out of it (js/motion.js unfold)
    const v = byId.get(id).view.target.clone().project(camera);
    const c = renderer.domElement.getBoundingClientRect();
    const origin = { x: c.x + (v.x + 1) / 2 * c.width, y: c.y + (1 - v.y) / 2 * c.height };
    window.dispatchEvent(new CustomEvent('glassbox:open', { detail: { id, origin } }));
    selfDispatch = null;
  }
  window.addEventListener('glassbox:open', (e) => {
    const id = e.detail?.id;
    if (!id || id === selfDispatch) return;
    frameExhibit(id); // the panel's "Next exhibit" button
  });
  window.addEventListener('glassbox:close', (e) => {
    const ex = byId.get(e.detail?.id || openId);
    openId = null;
    delete document.body.dataset.open;
    nav.pause(false); // [walk]
    nav.setShift(false);
    if (ex) nav.glide(ex.back.pos, ex.back.target);
  });

  // Walk to the escape piece, open it, open its latch, then walk back: the Black Box plays the latch on arrival
  async function openVault(ex) {
    hud.setZone(ex.wing, { force: true });
    await nav.goTo(ex.id);
    await openEscape(ex);
    P.completeEscape(ex.wing);
    P.earnCard(ex.id);
    if (!isCalm()) await new Promise((r) => setTimeout(r, 900));
    nav.goTo('rotunda');
  }

  /* ---------- Going places ---------- */
  // [nav] every move goes to a tour stop
  function jump(key) {
    if (openId) return;
    nav.goTo(key);
  }
  function activate(key) {
    if (key === 'desk') { if (nav.current() === 'desk') location.href = 'desk.html'; else nav.goTo('desk'); return; }
    if (key === 'blackbox') { nav.setHere('rotunda'); return box.click(); } // [nav] box.click glides to the hero spot
    if (key === 'lobby') return nav.goTo('rotunda');
    if (key === 'auditorium') return nav.goTo('auditorium'); // the theatre off the Lab (theatre-hall.js)
    if (key.startsWith('door-')) { const n = Number(key.slice(5)); hud.setZone(n, { force: true }); return nav.goTo(`wing-${n}`); }
    return openExhibit(key);
  }
  let previewed = null;
  function preview(key, { hoverOnly } = {}) {
    if (previewed) previewed.hovered = false;
    previewed = key ? byId.get(key) : null;
    if (previewed) previewed.hovered = true;
    if (hoverOnly || !key || openId) return;
    nav.goTo(previewed ? previewed.id : key); // [nav]
  }

  const hud = createHUD({
    exhibits, isDone: P.isDone, latchCount: () => P.latches().length,
    onPreview: preview, onActivate: activate, onJump: (k) => { hud.setZone(k, { force: true }); jump(k); },
    onTour: (dir) => { if (!openId) (dir > 0 ? nav.next() : nav.prev()); }, // [nav]
    onWalk: (dir, on) => { if (!openId || !on) nav.press(dir, on); }, // [walk] the on-screen walk pad
  });
  createProgressHud(); // [achievements]
  box.wire({ nav, hud, goTo: (id) => { const ex = byId.get(id); if (ex) hud.setZone(ex.wing, { force: true }); nav.goTo(id); } }); // [nav] goTo routes via tour stops
  // [nav] keep the Prev/Next control and list in step with the tour
  const syncTour = () => {
    const id = nav.current();
    hud.setTour(nav.nameOf(id), nav.nameOf(nav.neighbour(-1)), nav.nameOf(nav.neighbour(1)), { near: nav.away }); // [walk] "Near" once walked off a stop
    const z = nav.stop(id)?.zone;
    if (z != null && !nav.away) hud.setZone(z); // [walk] while walking, the zone comes from where you stand
  };
  let tourAt = null;
  nav.onMove(() => { const k = `${nav.current()}|${nav.away}`; if (k !== tourAt) { tourAt = k; syncTour(); } }); // [walk]

  /* ---------- Pointer: hover and click ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointer = null; // { x, y } in client px
  let needPick = false;
  let hoverAction = null;
  const pickRoots = scene.children.filter((o) => !o.isLight);

  function pickAt(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickRoots, true);
    for (const hit of hits) {
      let o = hit.object;
      while (o && !o.userData.action) o = o.parent;
      // [walk] a flat decal lying on the floor (the Black Box's soft shadow) counts as floor, not as its owner
      if (o?.userData.action?.type !== 'floor' && hit.point.y - groundY(hit.point.x, hit.point.z) < 0.03) return { action: FLOOR_HIT, point: hit.point, dist: hit.distance };
      return { action: o?.userData.action || null, point: hit.point, dist: hit.distance }; // [walk] dist bounds the floor search
    }
    return { action: null, dist: 60 };
  }
  // [walk] Floor under the pointer: a walkable spot, or null. Call right after pickAt (it reuses the ray).
  const floorUnder = (hit) => (!hit.action || hit.action.type === 'floor' ? nav.floorTarget(ray.ray, (hit.dist ?? 60) + 0.3) : null);
  // [walk] A soft gold ring on the floor marks where a click will walk to
  const ring = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 30, 64, 64, 62);
    grd.addColorStop(0, 'rgba(242,193,78,0)'); grd.addColorStop(0.55, 'rgba(242,193,78,0.95)'); grd.addColorStop(0.75, 'rgba(242,193,78,0.6)'); grd.addColorStop(1, 'rgba(242,193,78,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 }));
    m.renderOrder = 5; m.visible = false; m.raycast = () => {};
    scene.add(m);
    return m;
  })();
  const showRing = (p) => { ring.visible = !!p; if (p) ring.position.set(p.x, p.y + 0.02, p.z); };
  let clickWalk = false; // [walk] a click-to-walk is under way
  function infoFor(a) {
    if (!a) return null;
    if (a.tip) return a.tip; // e.g. the Hall of Failures board
    if (a.type === 'exhibit') { const ex = byId.get(a.id); return { chip: ex.id, cls: `w${ex.wing}`, title: ex.title, note: P.isDone(ex.id) ? 'Finished' : (ex.kind === 'escape' ? 'Escape room' : null) }; }
    if (a.type === 'blackbox') return { chip: '', cls: 'box', title: 'The Black Box', note: `${P.latches().length} of 3 latches open` };
    if (a.type === 'desk') return { chip: 'i', cls: 'desk', title: 'Visitor Desk', note: 'Sources and credits' };
    if (a.type === 'door') return { chip: NUMERAL[a.wing], cls: `w${a.wing}`, title: `Wing ${NUMERAL[a.wing]}`, note: WING_NAMES[a.wing] };
    return null;
  }
  canvas.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY, type: e.pointerType }; needPick = true; });
  canvas.addEventListener('pointerleave', () => { pointer = null; needPick = true; });
  canvas.addEventListener('click', (e) => {
    if (nav.consumeDrag()) return;
    hud.dismissHint();
    const hit = pickAt(e.clientX, e.clientY); // [walk]
    const { action } = hit;
    if (!action || action.type === 'floor') { // [walk] click or tap the floor to walk there
      if (openId) return;
      const p = floorUnder(hit);
      if (p) { showRing(p); clickWalk = true; nav.walkTo(p).then(() => { clickWalk = false; needPick = true; }); }
      return;
    }
    // [nav] click glides to that stop; clicking an exhibit at its stop opens it
    if (action.secret) window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: action.secret } })); // e.g. the gavel
    if (action.type === 'secret') return action.click?.(); // hidden clickables in decor.js and halls.js
    if (action.type === 'stop') return openId ? undefined : nav.goTo(action.id); // a sign that walks you somewhere, e.g. the Auditorium marquee
    if (action.type === 'exhibit') return (openId || (nav.atStop(action.id) && !nav.busy)) ? openExhibit(action.id) : nav.goTo(action.id); // [walk] atStop: not just nearby
    if (openId) return; // walking is paused while a room is open
    if (action.type === 'door') { hud.setZone(action.wing, { force: true }); return nav.goTo(`wing-${action.wing}`); }
    if (action.type === 'blackbox') return activate('blackbox');
    if (action.type === 'desk') return activate('desk');
  });

  /* ---------- Keyboard ---------- */
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select, [contenteditable], .gbp, [role="dialog"]')) return;
    if (openId || card && !card.hidden && !('started' in document.body.dataset)) return;
    if (e.altKey || e.ctrlKey || e.metaKey || !nav.handleKey(e)) return; // [walk] arrows and WASD walk, [ ] step the tour
    e.preventDefault();
    hud.dismissHint();
  });
  window.addEventListener('keyup', (e) => { if (nav.handleKeyUp(e)) e.preventDefault(); }); // [walk] always release

  /* ---------- Resize and render loop ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // [mobile] a phone held upright saw a 36° slot through a fixed 70° vertical view; widen it until about 50° shows across (up to 85°)
    camera.fov = Math.min(85, Math.max(w < 700 ? 70 : 62, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) * h / w))));
    camera.updateProjectionMatrix();
    blur.setSize(w, h); // [nav]
    needFrame = true; // [perf] a resize clears the canvas, so draw even while the view is held
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------- [perf] Low performance mode: about 30fps, and no frames the visitor can't see ---------- */
  let perf = getSetting('performance') === true;
  let lastDraw = 0;
  const camWas = new Float32Array(23);
  function cameraStill() {
    // position, rotation and projection (the panel's view shift changes the projection, not the pose)
    const p = camera.position, q = camera.quaternion, e = camera.projectionMatrix.elements;
    let same = true;
    const check = (i, v) => { if (Math.abs(v - camWas[i]) > 1e-5) { same = false; camWas[i] = v; } };
    check(0, p.x); check(1, p.y); check(2, p.z); check(3, q.x); check(4, q.y); check(5, q.z); check(6, q.w);
    for (let i = 0; i < 16; i++) check(7 + i, e[i]);
    return same;
  }
  window.addEventListener('glassbox:settings', (e) => {
    const k = e.detail?.key;
    if (k === 'performance' || k == null) { perf = getSetting('performance') === true; hud.setPerf(perf); needFrame = true; }
  });
  // Auto quality running under ~30fps for three seconds in a row (counted from the title card on): offer low performance mode once the visitor is in
  const slow = { t0: 0, frames: 0, secs: 0, done: false };
  let qualityAuto = getSetting('quality') === 'auto';
  window.addEventListener('glassbox:settings', () => { qualityAuto = getSetting('quality') === 'auto'; });
  function watchSpeed(now) {
    if (slow.done) return;
    const watching = !perf && qualityAuto && document.documentElement.dataset.museum === 'ready' && !openId;
    if (!watching) { slow.t0 = 0; return; }
    if (!slow.t0) { slow.t0 = now; slow.frames = 0; return; }
    slow.frames++;
    if (now - slow.t0 < 1000) return;
    const fps = (slow.frames * 1000) / (now - slow.t0);
    slow.secs = fps < 30 ? slow.secs + 1 : 0;
    slow.t0 = now; slow.frames = 0;
    if (slow.secs >= 3 && 'started' in document.body.dataset) { slow.done = true; hud.offerPerf(); }
  }
  document.addEventListener('visibilitychange', () => { slow.t0 = 0; needFrame = true; });
  // [comic] While a lesson comic's 3D stage is live (js/learn/dig/stage.js), the museum behind it stops drawing
  let comicLive = false;
  window.addEventListener('glassbox:comic', (e) => { comicLive = e.detail?.live === true; if (!comicLive) needFrame = true; });

  const clock = new THREE.Clock();
  let lastZone = 'lobby';
  let zoneSeen = null, wasMoving = false; // [walk]
  let mapTick = 0;
  let intro = null; // [intro] the title card's drone flight and captions (js/museum/flyover.js)
  let held = true; // no frames before the first view's models are in: the first frame compiles every shader, blocking their loading for seconds
  renderer.setAnimationLoop((now) => {
    if (document.hidden || held) return; // [perf] nothing at all while the tab is hidden
    if (perf && now - lastDraw < 1000 / 30 - 4) return; // [perf] about 30 frames a second
    lastDraw = now;
    watchSpeed(now); // [perf]
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    const calm = isCalm();
    const flying = intro?.update(dt) === true; // [intro] the drone has the camera; nav holds still until it lands
    if (!flying) nav.update(now);
    const eye = flying ? camera.position : nav.pos;
    // [perf] A room panel covers the view and the camera has settled: keep showing the last frame
    const still = cameraStill();
    if (((perf && openId && still) || comicLive) && !needFrame) return; // [comic] a lesson comic's 3D stage is drawing over the view
    needFrame = false;
    // [walk] No raycasting while the view moves (it stutters walking): hide the hover marks, re-pick once it stops
    const moving = nav.moving;
    if (moving !== wasMoving) { wasMoving = moving; if (moving) { if (!clickWalk) showRing(null); hud.showTip(null); } else needPick = true; }
    if (needPick && !moving) {
      needPick = false;
      let a = null, under = null;
      if (pointer && pointer.type !== 'touch') {
        const hit = pickAt(pointer.x, pointer.y);
        a = hit.action;
        if (!openId) under = floorUnder(hit); // [walk] gold ring where a click would walk
        if (a?.type === 'floor') a = null;
      }
      if (!clickWalk) showRing(under); // [walk] keep the clicked ring while walking there
      const key = a ? JSON.stringify(a) : null;
      if (key !== hoverAction) {
        hoverAction = key;
        a?.hover?.(); // e.g. the shy creature in the Menagerie ducks
        for (const ex of exhibits) ex.hovered = ex === previewed || (a?.type === 'exhibit' && a.id === ex.id);
        canvas.style.cursor = a && a.type !== 'floor' ? 'pointer' : '';
      }
      hud.showTip(a && a.type !== 'floor' && !openId ? infoFor(a) : null, pointer?.x || 0, pointer?.y || 0); // no name tag over an open room
    }
    animateExhibits(exhibits, t, dt, calm || perf); // [perf] no idle turntables in low performance mode
    box.update(dt, calm);
    if (++mapTick % 3 === 0) {
      const z = zoneAt(eye.x, eye.z); // [walk] allocation-free zone check
      // [walk] change zone only once two checks in a row agree, so a doorway never flickers between areas
      if (z && z !== lastZone && z === zoneSeen) { lastZone = z; hud.setZone(z); showZone(exhibits, z); } // draw only what this area can see
      zoneSeen = z;
      hud.setYou(nav.pos.x, nav.pos.z, nav.yaw);
    }
    lighting.update(dt, eye); // [lighting]
    blur.render(); // [nav] sharp when still, motion blur while gliding
    if (window.__museum) window.__museum.frames++; // [perf] frames actually drawn, for measuring
  });

  /* ---------- Start ---------- */
  const view = params.get('view');
  const startId = () => nav.resolveId(view) || 'rotunda'; // [nav] start at a tour stop
  const startSpot = () => nav.stop(startId());
  window.__museum = { nav, exhibits, box, P, renderer, camera, scene }; // handy in the console ([walk] camera, scene for tests)
  Object.assign(window.__museum, { lighting, frames: 0 }); // [lighting], [perf] frames drawn
  await firstView(4000); // the Blender Black Box and Wing II statues, so the still fades into what it shows (capped for slow devices)
  held = false;
  // [walk] Pre-warm while the title card shows: compile every shader and upload every texture once,
  // so walking into a wing (where showZone reveals its exhibits) never stalls on first sight.
  try {
    const hidden = [];
    scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); // the floor ring, badges, arcs too
    renderer.compile(scene, camera);
    for (const o of hidden) o.visible = false;
    const seen = new Set();
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap', 'bumpMap']) {
        const tex = m[k];
        if (tex?.isTexture && !seen.has(tex)) { seen.add(tex); renderer.initTexture(tex); }
      }
    });
  } catch { /* a warm-up is only an optimisation */ }
  await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 500); }); // one frame drawn, so the still fades into it (a hidden tab draws none)
  progress('Ready', 1);
  document.documentElement.dataset.museum = 'ready';
  useHDRI(renderer, scene); // the photographed rotunda light, after the first view (js/museum/env.js)

  let started = false;
  const begin = () => {
    if (started) return;
    started = true;
    // [intro] Stop the drone where it is and take the walk from there, so the glide in starts without a jump
    const pose = intro?.end();
    intro = null;
    if (pose) nav.set(pose);
    // The title card draws back like a curtain from the right while its words lift away, as the camera walks in
    card.style.pointerEvents = 'none';
    play(card.firstElementChild, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-1.5rem)', opacity: 0 }], { duration: 520, easing: EASE.in, fill: 'forwards' });
    play(card, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 100% 0 0)' }], { duration: 1200, delay: 120, easing: EASE.glide, fill: 'forwards' })
      .then(() => { card.hidden = true; card.style.pointerEvents = ''; card.getAnimations({ subtree: true }).forEach((a) => a.cancel()); });
    document.body.dataset.started = '';
    const spot = startSpot();
    const z = zoneOf(spot.pos);
    if (z) hud.setZone(z, { force: true });
    if (params.get('open')) { openExhibit(params.get('open')); return; }
    const latch = P.ESCAPE_IDS[params.get('latch')];
    if (latch) { // Settings' latch buttons: the wing's vault opens, then its latch on the Black Box
      history.replaceState(null, '', location.pathname); // a reload doesn't replay it
      openVault(byId.get(latch)).catch((err) => console.error(err));
      return;
    }
    // [nav] debug: ?glide=<stop> starts a glide from ?view (or the entrance) and freezes it half way
    if (params.get('glide')) { if (!view) nav.jumpTo('entrance'); nav.freeze(Number(params.get('t')) || 0.5); nav.goTo(params.get('glide')); return; }
    nav.goTo(startId(), { duration: 2200 });
    import('../onboarding.js').then((o) => o.maybeAsk({ onDone: (ids) => activate(ids[0]) })).catch((err) => console.error(err));
  };
  if (params.has('autostart') || params.has('view') || params.has('open') || params.has('latch')) {
    nav.jumpTo(startId()); // [nav]
    begin();
  } else {
    nav.jumpTo('entrance'); // [nav]
    enterBtn.disabled = false;
    enterBtn.focus({ preventScroll: true });
    enterBtn.addEventListener('click', begin, { once: true });
    // [intro] Every plain visit to the front page: the drone flight and captions behind the card. Deep links, judge tours and the glide debug skip it.
    let judge = false;
    try { judge = sessionStorage.getItem('glassbox.judge') != null; } catch {}
    if (museum.intro?.length && !judge && !params.has('judge') && !params.has('glide')) {
      intro = startIntro({ card, camera, canvas, captions: museum.intro, perf, start: (Number(params.get('intro')) || 1) - 1, onEnter: begin });
    }
  }
}

boot().catch((err) => {
  console.error(err);
  progress("The 3D museum couldn't start here. Use the museum without 3D instead.", 0);
});
