// start the 3D museum and connect the controls to the rooms
import * as THREE from 'three';
import { getJSON, isCalm } from '../shell.js';
import * as P from '../progress.js';
import { createRenderer, createScene, buildBuilding, buildDesk, setPortalProgress, NUMERAL } from './scene.js';
import { buildBlackBox } from './blackbox.js';
import { buildExhibits, animateExhibits, openEscape } from './exhibits.js';
import { createNav, SPOTS, zoneOf } from './nav.js'; // bring in the tour stops
import { zoneAt, groundY } from './walkmap.js'; // check where we're walking each frame
const FLOOR_HIT = { type: 'floor' }; // mark a floor click as a place to walk
import { createBlur } from './blur.js'; // blur the view a little during a glide
import { createHUD } from './hud.js';
import { buildDecor, showZone } from './decor.js';
import { createProgressHud } from './progress-hud.js'; // show XP and celebrate rank changes
import { createLighting } from './lighting.js'; // light the current room
import { useHDRI } from './env.js';
import { firstView } from './models/glb.js';
import { buildStatues } from './statues.js';
import { get as getSetting } from '../settings.js'; // check what graphics settings you picked
import { play, EASE } from '../motion.js';
import { startIntro } from './flyover.js'; // bring in the opening flyover

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('[data-hud="canvas"]');
const card = document.querySelector('[data-hud="card"]');
const status = document.querySelector('[data-hud="status"]');
const bar = document.querySelector('[data-hud="bar"]');
const enterBtn = document.querySelector('[data-hud="enter"]');
// group the three main wings separately from the Lab
const WING_NAMES = { 1: 'How It Works', 2: 'Learning With It', 3: 'Living With It' };

// go to the classic museum if WebGL isn't available
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}
// tell the visitor what's loading and how far we got
function progress(text, f) { if (status) status.textContent = text; if (bar) bar.style.setProperty('--p', f); }

// build in stages so the loading bar shows real progress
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
  buildStatues(halls); // start the statues early so they can load while we build
  const box = buildBlackBox(scene);
  buildDesk(scene);
  const exhibits = buildExhibits(scene, museum, halls);
  const byId = new Map(exhibits.map((e) => [e.id, e]));
  buildDecor(scene, museum, halls); // put up the lobby, passages and halls
  const lighting = createLighting(renderer, scene, camera, { exhibits, isCalm }); // add the light, shadows and dust
  showZone(exhibits, 'lobby'); // start with just what's visible from here
  progress('Placing the exhibits', 0.8);

  // connect the tour stops and free walking controls
  const nav = createNav(camera, canvas, { isCalm, exhibits, hero: box.hero });
  const blur = createBlur(renderer, scene, camera, { isCalm, nav, force: params.has('glide') });
  window.museumNav = nav.api; // let other parts jump to a stop or check where we are

  /* show your progress on the box and stands */
  const syncProgress = () => {
    box.setLatches(P.latches());
    for (const e of exhibits) e.badge.visible = P.isDone(e.id);
    for (const n of [1, 2, 3, 4]) setPortalProgress(n, P.punches(n).length / (P.ROOM_IDS[n]?.length || 1)); // fill the gold arcs above the doors
  };
  syncProgress();
  P.onChange(() => { syncProgress(); hud.refresh(); needFrame = true; });
  window.addEventListener('storage', () => { syncProgress(); hud.refresh(); });

  /* open a room from its exhibit */
  let openId = null;
  let needFrame = true; // make sure we draw the change even if we're saving frames
  let selfDispatch = null;
  // face the exhibit and hold the camera there while you read
  async function frameExhibit(id) {
    const ex = byId.get(id);
    if (!ex) return;
    hud.setZone(ex.wing, { force: true });
    openId = id;
    document.body.dataset.open = id;
    nav.pause(true); showRing(null); // keep still while the room is open
    nav.setHere(id); // remember which stop we're at
    await nav.glide(ex.view.pos, ex.view.target);
    if (openId === id) nav.setShift(true);
  }
  async function openExhibit(id) {
    hud.showTip(null); // clear the label so it won't cover the panel
    await frameExhibit(id);
    if (openId !== id) return;
    if (window.__gbNoPanel) { location.href = `room.html?id=${encodeURIComponent(id)}`; return; }
    selfDispatch = id;
    // open the panel from the exhibit's spot on screen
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
    nav.pause(false); // let the visitor walk again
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

  /* get from one exhibit to another */
  // use a tour stop for each destination
  function jump(key) {
    if (openId) return;
    nav.goTo(key);
  }
  function activate(key) {
    if (key === 'desk') { if (nav.current() === 'desk') location.href = 'desk.html'; else nav.goTo('desk'); return; }
    if (key === 'blackbox') { nav.setHere('rotunda'); return box.click(); } // let the box handle its own closeup
    if (key === 'lobby') return nav.goTo('rotunda');
    if (key === 'auditorium') return nav.goTo('auditorium'); // enter the theater beside the Lab
    if (key.startsWith('door-')) { const n = Number(key.slice(5)); hud.setZone(n, { force: true }); return nav.goTo(`wing-${n}`); }
    return openExhibit(key);
  }
  let previewed = null;
  function preview(key, { hoverOnly } = {}) {
    if (previewed) previewed.hovered = false;
    previewed = key ? byId.get(key) : null;
    if (previewed) previewed.hovered = true;
    if (hoverOnly || !key || openId) return;
    nav.goTo(previewed ? previewed.id : key); // go to the previewed stop if there is one
  }

  const hud = createHUD({
    exhibits, isDone: P.isDone, latchCount: () => P.latches().length,
    onPreview: preview, onActivate: activate, onJump: (k) => { hud.setZone(k, { force: true }); jump(k); },
    onTour: (dir) => { if (!openId) (dir > 0 ? nav.next() : nav.prev()); }, // step through the tour while the room is closed
    onWalk: (dir, on) => { if (!openId || !on) nav.press(dir, on); }, // connect the walking buttons
  });
  createProgressHud(); // put your progress on screen
  box.wire({ nav, hud, goTo: (id) => { const ex = byId.get(id); if (ex) hud.setZone(ex.wing, { force: true }); nav.goTo(id); } }); // send the box to the right tour stop
  // update the tour buttons and list together
  const syncTour = () => {
    const id = nav.current();
    hud.setTour(nav.nameOf(id), nav.nameOf(nav.neighbour(-1)), nav.nameOf(nav.neighbour(1)), { near: nav.away }); // say Near if you've wandered away from the stop
    const z = nav.stop(id)?.zone;
    if (z != null && !nav.away) hud.setZone(z); // use your actual position while walking
  };
  let tourAt = null;
  nav.onMove(() => { const k = `${nav.current()}|${nav.away}`; if (k !== tourAt) { tourAt = k; syncTour(); } }); // refresh the tour only when the stop or distance status changes

  /* find what you're pointing at */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointer = null; // use pixels relative to the window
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
      // let clicks through flat floor decorations
      if (o?.userData.action?.type !== 'floor' && hit.point.y - groundY(hit.point.x, hit.point.z) < 0.03) return { action: FLOOR_HIT, point: hit.point, dist: hit.distance };
      return { action: o?.userData.action || null, point: hit.point, dist: hit.distance }; // stop looking for floor beyond this distance
    }
    return { action: null, dist: 60 };
  }
  // find a spot you can actually walk to
  const floorUnder = (hit) => (!hit.action || hit.action.type === 'floor' ? nav.floorTarget(ray.ray, (hit.dist ?? 60) + 0.3) : null);
  // mark the destination with a soft gold ring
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
  let clickWalk = false; // remember we're walking to a click
  function infoFor(a) {
    if (!a) return null;
    if (a.tip) return a.tip; // handle boards like the Hall of Failures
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
    const hit = pickAt(e.clientX, e.clientY); // find what you tapped
    const { action } = hit;
    if (!action || action.type === 'floor') { // walk there if you hit the floor
      if (openId) return;
      const p = floorUnder(hit);
      if (p) { showRing(p); clickWalk = true; nav.walkTo(p).then(() => { clickWalk = false; needPick = true; }); }
      return;
    }
    // move to the display when you click it
    if (action.secret) window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: action.secret } })); // handle props like the judge's gavel
    if (action.type === 'secret') return action.click?.(); // check the secret targets in decor.js and halls.js
    if (action.type === 'stop') return openId ? undefined : nav.goTo(action.id); // follow a sign to its destination
    if (action.type === 'exhibit') return (openId || (nav.atStop(action.id) && !nav.busy)) ? openExhibit(action.id) : nav.goTo(action.id); // check we've actually reached the stop
    if (openId) return; // keep walking paused until the room closes
    if (action.type === 'door') { hud.setZone(action.wing, { force: true }); return nav.goTo(`wing-${action.wing}`); }
    if (action.type === 'blackbox') return activate('blackbox');
    if (action.type === 'desk') return activate('desk');
  });

  /* hook up the keys */
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select, [contenteditable], .gbp, [role="dialog"]')) return;
    if (openId || card && !card.hidden && !('started' in document.body.dataset)) return;
    if (e.altKey || e.ctrlKey || e.metaKey || !nav.handleKey(e)) return; // walk with arrows or WASD and use brackets for the tour
    e.preventDefault();
    hud.dismissHint();
  });
  window.addEventListener('keyup', (e) => { if (nav.handleKeyUp(e)) e.preventDefault(); }); // always clear released keys so you don't keep moving

  /* keep the view sized and up to date */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // widen the view on upright phones so you can see around you
    camera.fov = Math.min(85, Math.max(w < 700 ? 70 : 62, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) * h / w))));
    camera.updateProjectionMatrix();
    blur.setSize(w, h); // resize the blur effect too
    needFrame = true; // draw again since resizing cleared the canvas
  }
  window.addEventListener('resize', resize);
  resize();

  /* aim for 30 fps in performance mode and skip idle frames */
  let perf = getSetting('performance') === true;
  let lastDraw = 0;
  const camWas = new Float32Array(23);
  function cameraStill() {
    // check the camera angle, position and framing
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
  // watch for three seconds below about 30 fps on auto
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
  // give the 3D comic a turn while it's open
  let comicLive = false;
  window.addEventListener('glassbox:comic', (e) => { comicLive = e.detail?.live === true; if (!comicLive) needFrame = true; });

  const clock = new THREE.Clock();
  let lastZone = 'lobby';
  let zoneSeen = null, wasMoving = false; // remember the previous area and movement
  let mapTick = 0;
  let intro = null; // let the intro handle its flight and captions
  let held = true; // wait for the first models before drawing
  renderer.setAnimationLoop((now) => {
    if (document.hidden || held) return; // stop drawing in hidden tabs
    if (perf && now - lastDraw < 1000 / 30 - 4) return; // space frames out to about 30 fps
    lastDraw = now;
    watchSpeed(now); // check how smoothly it's running
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    const calm = isCalm();
    const flying = intro?.update(dt) === true; // let the intro steer until you take over
    if (!flying) nav.update(now);
    const eye = flying ? camera.position : nav.pos;
    // save work when the panel covers a still view
    const still = cameraStill();
    if (((perf && openId && still) || comicLive) && !needFrame) return; // leave the graphics work to the open comic
    needFrame = false;
    // skip checking under the pointer while moving to avoid stutters
    const moving = nav.moving;
    if (moving !== wasMoving) { wasMoving = moving; if (moving) { if (!clickWalk) showRing(null); hud.showTip(null); } else needPick = true; }
    if (needPick && !moving) {
      needPick = false;
      let a = null, under = null;
      if (pointer && pointer.type !== 'touch') {
        const hit = pickAt(pointer.x, pointer.y);
        a = hit.action;
        if (!openId) under = floorUnder(hit); // show where the click would take you
        if (a?.type === 'floor') a = null;
      }
      if (!clickWalk) showRing(under); // keep the ring at the destination as you walk
      const key = a ? JSON.stringify(a) : null;
      if (key !== hoverAction) {
        hoverAction = key;
        a?.hover?.(); // let the shy creature duck when you point at it
        for (const ex of exhibits) ex.hovered = ex === previewed || (a?.type === 'exhibit' && a.id === ex.id);
        canvas.style.cursor = a && a.type !== 'floor' ? 'pointer' : '';
      }
      hud.showTip(a && a.type !== 'floor' && !openId ? infoFor(a) : null, pointer?.x || 0, pointer?.y || 0); // hide labels while a room is open
    }
    animateExhibits(exhibits, t, dt, calm || perf); // skip idle spinning in performance mode
    box.update(dt, calm);
    if (++mapTick % 3 === 0) {
      const z = zoneAt(eye.x, eye.z); // check the area without making new objects
      // wait for two matching checks so we don't flicker at doors
      if (z && z !== lastZone && z === zoneSeen) { lastZone = z; hud.setZone(z); showZone(exhibits, z); } // hide rooms we can't see from here
      zoneSeen = z;
      hud.setYou(nav.pos.x, nav.pos.z, nav.yaw);
    }
    lighting.update(dt, eye); // move the lighting with you
    blur.render(); // blur only while gliding
    if (window.__museum) window.__museum.frames++; // count just the frames we actually drew
  });

  /* open the museum */
  const view = params.get('view');
  const startId = () => nav.resolveId(view) || 'rotunda'; // pick a tour stop to start at
  const startSpot = () => nav.stop(startId());
  window.__museum = { nav, exhibits, box, P, renderer, camera, scene }; // make it easy to inspect the camera and scene in the console
  Object.assign(window.__museum, { lighting, frames: 0 }); // expose lighting and frame counts for testing
  await firstView(4000); // give the box and statues a chance to load
  held = false;
  // get the graphics ready behind the welcome card
  try {
    const hidden = [];
    scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); // include the floor marker and progress details
    renderer.compile(scene, camera);
    for (const o of hidden) o.visible = false;
    const seen = new Set();
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap', 'bumpMap']) {
        const tex = m[k];
        if (tex?.isTexture && !seen.has(tex)) { seen.add(tex); renderer.initTexture(tex); }
      }
    });
  } catch { /* keep going if the warmup fails */ }
  await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 500); }); // draw once so the still can fade into the scene
  progress('Ready', 1);
  document.documentElement.dataset.museum = 'ready';
  useHDRI(renderer, scene); // add the photo lighting after the first view

  let started = false;
  const begin = () => {
    if (started) return;
    started = true;
    // take over from the intro right where it stopped
    const pose = intro?.end();
    intro = null;
    if (pose) nav.set(pose);
    // pull the card back like a curtain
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
    // test a route with ?view=start&glide=stop
    if (params.get('glide')) { if (!view) nav.jumpTo('entrance'); nav.freeze(Number(params.get('t')) || 0.5); nav.goTo(params.get('glide')); return; }
    nav.goTo(startId(), { duration: 2200 });
    import('../onboarding.js').then((o) => o.maybeAsk({ onDone: (ids) => activate(ids[0]) })).catch((err) => console.error(err));
  };
  if (params.has('autostart') || params.has('view') || params.has('open') || params.has('latch')) {
    nav.jumpTo(startId()); // go straight to the requested stop
    begin();
  } else {
    nav.jumpTo('entrance'); // start by the entrance
    enterBtn.disabled = false;
    enterBtn.focus({ preventScroll: true });
    enterBtn.addEventListener('click', begin, { once: true });
    // play the flyover on a regular front page visit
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
