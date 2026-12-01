// Glassbox 3D museum: boots the scene, wires clicks, keys, progress and the glass panel.
import * as THREE from 'three';
import { getJSON, isCalm } from '../shell.js';
import * as P from '../progress.js';
import { createRenderer, createScene, buildBuilding, buildBlackBox, buildDesk, hallToWorld, NUMERAL, LOBBY, HALL_LEN } from './scene.js';
import { buildExhibits, animateExhibits } from './exhibits.js';
import { createNav, SPOTS, clampWalk, zoneOf } from './nav.js';
import { createHUD } from './hud.js';
import { buildDecor } from './decor.js';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('[data-hud="canvas"]');
const card = document.querySelector('[data-hud="card"]');
const status = document.querySelector('[data-hud="status"]');
const bar = document.querySelector('[data-hud="bar"]');
const enterBtn = document.querySelector('[data-hud="enter"]');
const WING_NAMES = { 1: 'How It Works', 2: 'Learning With It', 3: 'Living With It' };

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}
function progress(text, f) { if (status) status.textContent = text; if (bar) bar.style.setProperty('--p', f); }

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
  const box = buildBlackBox(scene);
  buildDesk(scene);
  const exhibits = buildExhibits(scene, museum, halls);
  const byId = new Map(exhibits.map((e) => [e.id, e]));
  const obstacles = [{ x: 0, z: 0, r: 1.9 }, { x: 5.6, z: 4.2, r: 1.8 }, ...exhibits.filter((e) => e.kind === 'room').map((e) => { const p = e.anchor; return { x: p.x, z: p.z, r: 0.95 }; })];
  obstacles.push(...buildDecor(scene, museum, halls, exhibits)); // halls and lobby dressing
  progress('Placing the exhibits', 0.8);

  // Floor cursor (Matterport-style ring) and fixed floor markers
  const ringGeo = new THREE.RingGeometry(0.2, 0.27, 40);
  const cursor = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#121212', transparent: true, opacity: 0.5, depthWrite: false }));
  cursor.rotation.x = -Math.PI / 2; cursor.visible = false; cursor.renderOrder = 2;
  scene.add(cursor);
  const markerM = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85, depthWrite: false });
  const markerGeo = new THREE.RingGeometry(0.16, 0.24, 32);
  const addMarker = (p) => {
    const m = new THREE.Mesh(markerGeo, markerM); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.015, p.z); m.renderOrder = 2;
    m.userData.action = { type: 'floor' };
    scene.add(m);
  };
  [[0, 5.6], [-5.4, 0], [5.4, 0], [0, -5.4]].forEach(([x, z]) => addMarker({ x, z }));
  for (const n of [1, 2, 3]) for (const z of [-3, -9, -15, -21]) addMarker(hallToWorld(n, 0, 0, z));

  const nav = createNav(camera, canvas, { isCalm });

  /* ---------- Progress on the Black Box and plinths ---------- */
  const syncProgress = () => {
    box.setLatches(P.latches());
    for (const e of exhibits) e.badge.visible = P.isDone(e.id);
  };
  syncProgress();
  P.onChange(() => { syncProgress(); hud.refresh(); });
  window.addEventListener('storage', () => { syncProgress(); hud.refresh(); });

  /* ---------- Opening exhibits ---------- */
  let openId = null;
  let selfDispatch = null;
  async function frameExhibit(id) {
    const ex = byId.get(id);
    if (!ex) return;
    hud.setZone(ex.wing, { force: true });
    openId = id;
    document.body.dataset.open = id;
    await nav.glide(ex.view.pos, ex.view.target);
    if (openId === id) nav.setShift(true);
  }
  async function openExhibit(id) {
    await frameExhibit(id);
    if (openId !== id) return;
    if (window.__gbNoPanel) { location.href = `room.html?id=${encodeURIComponent(id)}`; return; }
    selfDispatch = id;
    window.dispatchEvent(new CustomEvent('glassbox:open', { detail: { id } }));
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
    nav.setShift(false);
    if (ex) nav.glide(ex.back.pos, ex.back.target);
  });

  /* ---------- Going places ---------- */
  const go = (spot) => nav.glide(spot.pos, spot.target);
  function jump(key) {
    if (openId) return;
    if (key === 'lobby') go(SPOTS.lobby());
    else go(SPOTS.wing(Number(key)));
  }
  function activate(key) {
    if (key === 'blackbox') return go(SPOTS.blackbox());
    if (key === 'desk') { location.href = 'desk.html'; return; }
    if (key === 'lobby') return go(SPOTS.lobby());
    if (key.startsWith('door-')) { const n = Number(key.slice(5)); hud.setZone(n, { force: true }); return go(SPOTS.wing(n)); }
    return openExhibit(key);
  }
  let previewed = null;
  function preview(key, { hoverOnly } = {}) {
    if (previewed) previewed.hovered = false;
    previewed = key ? byId.get(key) : null;
    if (previewed) previewed.hovered = true;
    if (hoverOnly || !key || openId) return;
    if (previewed) go(previewed.back);
    else if (key === 'blackbox') go(SPOTS.blackbox());
    else if (key === 'desk') go({ pos: new THREE.Vector3(2.6, nav.EYE, 6.4), target: new THREE.Vector3(5.6, 1.2, 4.2) });
    else if (key.startsWith('door-')) go(SPOTS.door(Number(key.slice(5))));
    else if (key === 'lobby') go(SPOTS.lobby());
  }

  const hud = createHUD({
    exhibits, isDone: P.isDone, latchCount: () => P.latches().length,
    onPreview: preview, onActivate: activate, onJump: (k) => { hud.setZone(k, { force: true }); jump(k); },
  });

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
      if (hit.object === cursor) continue;
      let o = hit.object;
      while (o && !o.userData.action) o = o.parent;
      return { action: o?.userData.action || null, point: hit.point };
    }
    return { action: null };
  }
  function infoFor(a) {
    if (!a) return null;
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
    const { action, point } = pickAt(e.clientX, e.clientY);
    if (!action) return;
    if (action.type === 'exhibit') return openExhibit(action.id);
    if (openId) return; // walking is paused while a room is open
    if (action.type === 'door') { hud.setZone(action.wing, { force: true }); return go(SPOTS.wing(action.wing)); }
    if (action.type === 'blackbox') return go(SPOTS.blackbox());
    if (action.type === 'desk') { location.href = 'desk.html'; return; }
    if (action.type === 'floor') {
      const to = clampWalk(point, obstacles);
      if (to) nav.glide(to, null);
    }
  });

  /* ---------- Keyboard ---------- */
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select, [contenteditable], .gbp, [role="dialog"]')) return;
    if (openId || card && !card.hidden) return;
    const k = e.key;
    if (k === 'ArrowLeft') { nav.turn(1); e.preventDefault(); }
    else if (k === 'ArrowRight') { nav.turn(-1); e.preventDefault(); }
    else if (k === 'ArrowUp') { nav.step(1, obstacles); e.preventDefault(); }
    else if (k === 'ArrowDown') { nav.step(-1, obstacles); e.preventDefault(); }
    else return;
    hud.dismissHint();
  });

  /* ---------- Resize and render loop ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 700 ? 70 : 62;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  let lastZone = 'lobby';
  let mapTick = 0;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    const calm = isCalm();
    nav.update(now);
    if (needPick || (pointer && nav.busy)) {
      needPick = false;
      let a = null;
      if (pointer && pointer.type !== 'touch' && !canvas.classList.contains('is-dragging')) {
        const res = pickAt(pointer.x, pointer.y);
        a = res.action;
        const floorOk = a?.type === 'floor' && !openId && clampWalk(res.point, obstacles);
        cursor.visible = !!floorOk;
        if (floorOk) cursor.position.set(res.point.x, 0.02, res.point.z);
      } else cursor.visible = false;
      const key = a ? JSON.stringify(a) : null;
      if (key !== hoverAction) {
        hoverAction = key;
        for (const ex of exhibits) ex.hovered = ex === previewed || (a?.type === 'exhibit' && a.id === ex.id);
        canvas.style.cursor = a && a.type !== 'floor' ? 'pointer' : '';
      }
      hud.showTip(a && a.type !== 'floor' ? infoFor(a) : null, pointer?.x || 0, pointer?.y || 0);
    }
    animateExhibits(exhibits, t, dt, calm);
    box.update(dt, calm);
    if (++mapTick % 3 === 0) {
      const z = zoneOf(nav.pos);
      if (z && z !== lastZone) { lastZone = z; hud.setZone(z); }
      hud.setYou(nav.pos.x, nav.pos.z, nav.yaw);
    }
    renderer.render(scene, camera);
  });

  /* ---------- Start ---------- */
  const view = params.get('view');
  const startSpot = () => {
    if (!view || view === 'lobby') return SPOTS.lobby();
    if (view === 'blackbox') return SPOTS.blackbox();
    const m = /^wing-([123])$/.exec(view);
    if (m) return SPOTS.wing(Number(m[1]));
    const ex = byId.get(view);
    return ex ? ex.view : SPOTS.lobby();
  };
  window.__museum = { nav, exhibits, box, P }; // handy in the console
  progress('Ready', 1);
  document.documentElement.dataset.museum = 'ready';

  const begin = () => {
    card.hidden = true;
    document.body.dataset.started = '';
    const spot = startSpot();
    const z = zoneOf(spot.pos);
    if (z) hud.setZone(z, { force: true });
    if (params.get('open')) { openExhibit(params.get('open')); return; }
    nav.glide(spot.pos, spot.target, { duration: 2200 });
  };
  if (params.has('autostart') || params.has('view') || params.has('open')) {
    nav.set(startSpot());
    begin();
  } else {
    nav.set(SPOTS.entrance());
    enterBtn.disabled = false;
    enterBtn.focus({ preventScroll: true });
    enterBtn.addEventListener('click', begin, { once: true });
  }
}

boot().catch((err) => {
  console.error(err);
  progress("The 3D museum couldn't start here. Use the museum without 3D instead.", 0);
});
