// The Black Box: the lobby centerpiece. Three brass latches, one per wing; open all three and the lid slides back.
// Owns the model, its idle glow, the latch-open moment, the finale, and the click card.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toast, isCalm } from '../shell.js';
import { C, M, NUMERAL, FONT, mat, box, cyl, at, canvasTexture, wrapText, signMesh, blobShadow } from './scene.js';
import { zoneOf } from './nav.js';
import { get as getSetting } from '../settings.js';
import { dress } from './models/glb.js';

const SEEN_KEY = 'glassbox.latchSeen';
const ESCAPES = { 1: 'I.E', 2: 'II.E', 3: 'III.E' };
// Far and high enough that the box's label card clears the walking hint and the tour bar
const HERO = { pos: new THREE.Vector3(0.7, 2.05, 4.4), target: new THREE.Vector3(0.35, 1.45, 0) };
const TOP = 2.02;           // where the lid meets the body
const LATCH_X = [-0.48, 0, 0.48];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const backOut = (x) => { const c = 2.2; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

/* ---------- Seen latches (localStorage, or memory for ?latches=) ---------- */
const params = new URLSearchParams(location.search);
const forced = params.has('latches') ? [1, 2, 3].slice(0, Math.max(0, Math.min(3, Number(params.get('latches')) || 0))) : null;
function loadSeen() {
  // ?latches=N shows that end state at once; add &moment=1 to replay the newest latch's moment
  if (forced) return new Set(params.has('moment') ? forced.slice(0, -1) : forced);
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]').filter((n) => [1, 2, 3].includes(n))); } catch { return new Set(); }
}
function saveSeen(seen) {
  if (forced) return;
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].sort())); } catch {}
}

/* ---------- Sound: a short synthesized clunk, only after a gesture ---------- */
// The AudioContext is made on the first actual sound, not on the first gesture: creating one costs
// a few hundred milliseconds, which used to land as a hitch on the visitor's first click.
let actx = null, gestured = false;
const arm = () => {
  gestured = true;
  try { if (actx?.state === 'suspended') actx.resume(); } catch {}
};
window.addEventListener('pointerdown', arm, { capture: true });
window.addEventListener('keydown', arm, { capture: true });
function clunk() {
  if (!gestured || isCalm() || getSetting('sound') === false) return;
  try {
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime + 0.01;
    const out = actx.createGain(); out.gain.value = 0.55; out.connect(actx.destination);
    const env = (g, peak, end) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + end); };
    const thump = actx.createOscillator(); const tg = actx.createGain();
    thump.type = 'sine'; thump.frequency.setValueAtTime(160, t); thump.frequency.exponentialRampToValueAtTime(46, t + 0.2);
    env(tg, 0.9, 0.34); thump.connect(tg).connect(out); thump.start(t); thump.stop(t + 0.36);
    const len = Math.floor(actx.sampleRate * 0.07);
    const buf = actx.createBuffer(1, len, actx.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    for (const [delay, f, gain] of [[0, 2200, 0.7], [0.075, 3400, 0.35]]) {
      const n = actx.createBufferSource(); n.buffer = buf;
      const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.4;
      const g = actx.createGain(); g.gain.value = gain;
      n.connect(bp).connect(g).connect(out); n.start(t + delay);
    }
    const ring = actx.createOscillator(); const rg = actx.createGain();
    ring.type = 'triangle'; ring.frequency.value = 1245;
    env(rg, 0.06, 0.5); ring.connect(rg).connect(out); ring.start(t); ring.stop(t + 0.52);
  } catch {}
}

/* ---------- Textures ---------- */
function badgeTexture(n) {
  return canvasTexture(256, 256, (g, w) => {
    const jewel = g.createRadialGradient(w * 0.42, w * 0.38, 6, w / 2, w / 2, w / 2);
    jewel.addColorStop(0, '#FFFFFF'); jewel.addColorStop(0.12, C.wing[n]); jewel.addColorStop(1, '#0A0A0A');
    g.fillStyle = C.wing[n]; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.55; g.fillStyle = jewel; g.fill(); g.globalAlpha = 1;
    const hi = g.createRadialGradient(w * 0.34, w * 0.28, 2, w * 0.34, w * 0.28, w * 0.34);
    hi.addColorStop(0, 'rgba(255,255,255,0.7)'); hi.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hi; g.fillRect(0, 0, w, w);
    g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${n === 3 ? 92 : 112}px ${FONT}`; g.fillText(NUMERAL[n], w / 2, w / 2 + 8);
  });
}
function glowTexture(stops) {
  return canvasTexture(128, 128, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    stops.forEach(([o, c]) => grd.addColorStop(o, c));
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}
function bandTexture() { // soft horizontal band: light leaking from a seam
  return canvasTexture(256, 64, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(255,190,90,0)'); v.addColorStop(0.5, 'rgba(255,200,110,1)'); v.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const hz = g.createLinearGradient(0, 0, w, 0);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(0.12, 'rgba(0,0,0,1)'); hz.addColorStop(0.88, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hz; g.fillRect(0, 0, w, h);
  });
}
function shaftTexture() {
  return canvasTexture(16, 256, (g, w, h) => {
    const v = g.createLinearGradient(0, h, 0, 0);
    v.addColorStop(0, 'rgba(255,214,140,0.9)'); v.addColorStop(0.45, 'rgba(255,214,140,0.25)'); v.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
}
function placardTexture() {
  return canvasTexture(1024, 480, (g, w, h) => {
    g.fillStyle = '#FBFAF6'; g.fillRect(0, 0, w, h);
    [1, 2, 3].forEach((n, i) => { g.fillStyle = C.wing[n]; g.fillRect(56 + i * 58, 56, 48, 12); });
    g.fillStyle = C.ink; g.textBaseline = 'alphabetic';
    g.font = `800 84px ${FONT}`; g.fillText('The Black Box', 56, 168);
    g.font = `400 38px ${FONT}`; g.fillStyle = '#3D3D3A'; g.fillText('Artificial intelligence, present day', 56, 224);
    g.font = `400 36px ${FONT}`; g.fillStyle = C.ink;
    wrapText(g, 'Lacquer, brass and enamel. Sealed with three latches, one for each wing. Learn enough in a wing to open its latch.', w - 112)
      .slice(0, 4).forEach((l, i) => g.fillText(l, 56, 300 + i * 48));
  });
}

function marbleTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#F4F1EA'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(120,112,100,${0.08 + Math.random() * 0.18})`;
      g.lineWidth = 0.6 + Math.random() * 2.2;
      g.beginPath();
      let x = Math.random() * w, y = -20;
      g.moveTo(x, y);
      while (y < h + 20) { x += (Math.random() - 0.45) * 60; y += 20 + Math.random() * 40; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

/* ---------- The model ---------- */
function trimRing(w, d, h, t, m) { // four thin bars around a rectangle
  const g = new THREE.Group();
  g.add(at(box(w, h, t, m), 0, 0, d / 2), at(box(w, h, t, m), 0, 0, -d / 2), at(box(t, h, d, m), w / 2, 0, 0), at(box(t, h, d, m), -w / 2, 0, 0));
  return g;
}

function buildModel(scene) {
  const root = new THREE.Group();
  const brass = mat('bb-gold', { color: '#D9B44A', metalness: 1, roughness: 0.16 });
  const lacquer = mat('bb-lacquer', { color: '#09090A', roughness: 0.2, metalness: 0, physical: true, clearcoat: 1, clearcoatRoughness: 0.04 });
  const marble = mat('bb-marble', { map: marbleTexture(), roughness: 0.18, metalness: 0 });

  // What the Blender model replaces (models/blackbox.glb, blender/models/blackbox.py); the rest is the rig
  const skin = { pedestal: [], body: [], lid: [], hasp: [[], [], []] };
  const as = (list, ...objs) => { list.push(...objs); return objs; };

  // Marble-and-gold pedestal, velvet pad and the museum placard (inside the pedestal's gilt front frame)
  root.add(...as(skin.pedestal, at(box(2.0, 0.82, 2.0, marble), 0, 0.47, 0), at(box(2.12, 0.06, 2.12, brass), 0, 0.03, 0), at(box(2.06, 0.03, 2.06, brass), 0, 0.075, 0),
    at(trimRing(2.02, 2.02, 0.035, 0.03, brass), 0, 0.88, 0)), blobShadow(4.2, 4.2));
  root.add(...as(skin.pedestal, at(box(1.66, 0.025, 1.66, M.ink()), 0, 0.912, 0)));
  const placard = signMesh(placardTexture(), 0.86, 0.4);
  placard.position.set(0, 0.48, 1.024);
  root.add(placard, at(box(0.9, 0.44, 0.012, M.ink()), 0, 0.48, 1.016));

  // Body with brass trim
  root.add(...as(skin.body, at(new THREE.Mesh(new RoundedBoxGeometry(1.5, TOP - 0.925, 1.5, 4, 0.06), lacquer), 0, (TOP + 0.925) / 2, 0)));
  const lowTrim = trimRing(1.5, 1.5, 0.03, 0.012, brass); lowTrim.position.y = 0.975; root.add(lowTrim);
  const topTrim = trimRing(1.5, 1.5, 0.018, 0.012, brass); topTrim.position.y = TOP - 0.05; root.add(topTrim);
  skin.body.push(lowTrim, topTrim);

  // Seam glow: a thin line plus soft bands that leak onto the lacquer
  const seamM = new THREE.MeshBasicMaterial({ color: '#FFC46B', transparent: true, opacity: 0.4, toneMapped: false });
  const seam = trimRing(1.502, 1.502, 0.014, 0.006, seamM); seam.position.y = TOP + 0.002; root.add(seam);
  const leakM = new THREE.MeshBasicMaterial({ map: bandTexture(), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.22), leakM);
    const a = (i * Math.PI) / 2;
    p.position.set(Math.sin(a) * 0.762, TOP, Math.cos(a) * 0.762); p.rotation.y = a;
    root.add(p);
  }

  // Warm interior (hidden under the lid), light shaft and lamp for the finale
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), new THREE.MeshBasicMaterial({ map: glowTexture([[0, '#FFF3D6'], [0.55, '#FFC25C'], [1, '#C77A18']]), toneMapped: false }));
  inner.rotation.x = -Math.PI / 2; inner.position.y = TOP + 0.004; inner.visible = false;
  root.add(inner);
  const shaftM = new THREE.MeshBasicMaterial({ map: shaftTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.7, 2.6, 40, 1, true), shaftM);
  shaft.position.y = TOP + 1.3; shaft.visible = false;
  root.add(shaft);
  const lamp = new THREE.PointLight('#FFB547', 0, 7, 1.4);
  lamp.position.set(0, TOP + 0.6, 0.3);
  root.add(lamp);

  // The glass lattice inside: a small glowing neural network
  const lattice = new THREE.Group();
  lattice.position.y = 1.45; lattice.visible = false;
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), new THREE.MeshStandardMaterial({ color: '#EAF3F5', transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cube.geometry), new THREE.LineBasicMaterial({ color: '#C9A23A', transparent: true, opacity: 0.9 }));
  lattice.add(cube, edges);
  const layers = [3, 4, 4, 2];
  const nodes = [];
  const pts = [];
  layers.forEach((k, li) => {
    const x = -0.33 + (li * 0.66) / (layers.length - 1);
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2 + li * 0.5;
      const p = new THREE.Vector3(x, Math.sin(a) * 0.27, Math.cos(a) * 0.27);
      const m = new THREE.MeshBasicMaterial({ color: '#FFD27A', toneMapped: false });
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12), m);
      s.position.copy(p); lattice.add(s);
      nodes.push({ mesh: s, li, p });
    }
  });
  for (const a of nodes) for (const b of nodes) if (b.li === a.li + 1) pts.push(a.p, b.p);
  lattice.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#E8A317', transparent: true, opacity: 0.75 })));
  root.add(lattice);

  // Lid with three brass latches hinged on its front edge
  const lid = new THREE.Group();
  lid.position.y = TOP;
  lid.add(...as(skin.lid, at(new THREE.Mesh(new RoundedBoxGeometry(1.54, 0.2, 1.54, 4, 0.06), lacquer), 0, 0.1, 0)));
  root.add(lid);
  const puffTex = glowTexture([[0, 'rgba(255,240,200,1)'], [0.35, 'rgba(255,200,110,0.6)'], [1, 'rgba(255,170,60,0)']]);
  const latches = LATCH_X.map((x, i) => {
    const n = i + 1;
    lid.add(...as(skin.lid, at(cyl(0.032, 0.032, 0.26, brass, 16), x, 0.13, 0.79).rotateZ(Math.PI / 2)));
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.13, 0.79);
    pivot.add(...as(skin.hasp[i], at(new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.42, 0.03, 2, 0.012), brass), 0, -0.2, 0.022)));
    pivot.add(...as(skin.hasp[i], at(box(0.08, 0.035, 0.045, brass), 0, -0.39, 0.045)));
    const bezel = at(cyl(0.082, 0.082, 0.02, brass, 32), 0, -0.19, 0.045); bezel.rotation.x = Math.PI / 2;
    skin.hasp[i].push(bezel);
    const tex = badgeTexture(n);
    const enamelM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.12, metalness: 0, emissive: '#FFFFFF', emissiveMap: tex, emissiveIntensity: 0.12 });
    const badge = at(new THREE.Mesh(new THREE.CircleGeometry(0.068, 40), enamelM), 0, -0.19, 0.056);
    pivot.add(bezel, badge);
    lid.add(pivot);
    // Keeper on the body: the hasp drops over it
    root.add(...as(skin.body, at(box(0.12, 0.045, 0.04, brass), x, TOP - 0.25, 0.765)));
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    puff.position.set(x, TOP, 0.86); puff.visible = false;
    root.add(puff);
    return { n, pivot, badge, enamelM, puff, amt: 0, flash: 0, puffT: -1 };
  });

  root.traverse((o) => { if (o.isMesh || o.isSprite) o.userData.action = { type: 'blackbox' }; });
  scene.add(root);
  dress('blackbox', [
    { node: 'bb_pedestal', parent: root, hide: skin.pedestal },
    { node: 'bb_body', parent: root, hide: skin.body },
    { node: 'bb_lid', parent: lid, hide: skin.lid },
    ...latches.map((l, i) => ({ node: 'bb_hasp', parent: l.pivot, hide: skin.hasp[i] })),
  ], { action: { type: 'blackbox' }, tune: { bb_lacquer: { envMapIntensity: 0.22, clearcoatRoughness: 0.08 } }, eager: true }); // black, not a mirror of the gilt dome
  return { root, lid, latches, seamM, leakM, inner, shaft, shaftM, lamp, lattice, nodes };
}

/* ---------- Box: model + moments ---------- */
export function buildBlackBox(scene) {
  const mdl = buildModel(scene);
  const seen = loadSeen();
  let effective = [];
  const shown = new Set();       // latches drawn open
  let lidAmt = 0;                // 0 closed, 1 slid back
  let burst = 0;                 // extra light during the finale
  let t = 0;
  let playing = false;
  let ctx = null;                // { nav, hud, goTo } from main.js
  const tweens = [];
  const toasted = new Set();
  let introFinale = forced?.length === 3 && !params.has('moment');

  const tween = (dur, fn) => new Promise((resolve) => {
    if (isCalm()) { fn(1); resolve(); return; }
    tweens.push({ dur, t: 0, fn, resolve });
  });
  const pending = () => effective.filter((n) => !seen.has(n));
  const panelOpen = () => 'open' in document.body.dataset;
  const started = () => 'started' in document.body.dataset;

  function snap() {
    mdl.latches.forEach((l) => { l.amt = shown.has(l.n) ? 1 : 0; });
    lidAmt = shown.size === 3 ? 1 : 0;
  }

  /* ----- Animations ----- */
  async function flip(l) {
    let fired = false;
    await tween(0.95, (p) => {
      l.amt = backOut(p);
      if (!fired && p > 0.32) { fired = true; l.flash = 1; l.puffT = 0; clunk(); }
    });
    l.amt = 1;
  }
  async function openLid(dur = 2.8) {
    window.dispatchEvent(new CustomEvent('glassbox:blackbox-open')); // the rotunda's oculus beam may answer this
    await tween(dur, (p) => { lidAmt = easeInOut(p); burst = Math.sin(Math.PI * clamp01(p * 1.2)); });
    lidAmt = 1; burst = 0;
  }

  /* ----- Cards and text ----- */
  function finaleCard({ focus } = {}) {
    ctx?.hud.showBoxCard({
      tone: 'finale', focus,
      title: 'You opened the black box',
      text: 'No magic inside: just simple parts, tuned by data.',
      pips: [true, true, true],
      actions: [{ label: 'Print my certificate', href: 'certificate.html' }, { label: 'See my passport', href: 'passport.html', ghost: true }, { label: 'Take the expedition', onClick: () => window.dispatchEvent(new CustomEvent('glassbox:expedition-start')) }],
    });
  }
  function statusCard({ focus } = {}) {
    const open = effective.length;
    const left = [1, 2, 3].filter((n) => !effective.includes(n));
    const next = left[0];
    ctx?.hud.showBoxCard({
      tone: 'status', focus,
      title: 'The Black Box',
      text: `${open} of 3 latches open. Each wing's escape room opens one.`,
      pips: [1, 2, 3].map((n) => effective.includes(n)),
      actions: [{ label: `Walk to the Wing ${NUMERAL[next]} escape room`, onClick: () => { ctx?.hud.hideBoxCard(); ctx?.goTo(ESCAPES[next]); } }, { label: 'Take the expedition', onClick: () => window.dispatchEvent(new CustomEvent('glassbox:expedition-start')) }],
    });
  }
  const leftText = (k) => (k === 0 ? 'All three are open.' : k === 1 ? 'One latch to go.' : 'Two latches to go.');

  /* ----- The latch-open moment ----- */
  async function playMoment() {
    const list = pending().sort();
    if (!list.length) return;
    playing = true;
    ctx?.hud.hideBoxCard();
    try {
      if (!isCalm()) await ctx.nav.glide(HERO.pos, HERO.target, { duration: 1600 });
      for (const n of list) {
        const l = mdl.latches[n - 1];
        shown.add(n);
        if (isCalm()) l.amt = 1; else { await flip(l); await sleep(260); }
        seen.add(n); saveSeen(seen);
      }
      if (shown.size === 3 && lidAmt < 1) {
        if (!isCalm()) await sleep(350);
        await openLid();
        finaleCard();
      } else {
        const names = list.map((n) => NUMERAL[n]).join(' and ');
        toast(`Latch ${names} ${list.length > 1 ? 'are' : 'is'} open. ${leftText(3 - shown.size)}`);
      }
    } finally { playing = false; }
  }

  async function click() {
    if (playing || !ctx) return;
    if (pending().length && zoneOf(ctx.nav.pos) === 'lobby') return playMoment();
    playing = true;
    try {
      await ctx.nav.glide(HERO.pos, HERO.target);
      if (shown.size === 3) {
        if (!isCalm()) { // short replay: the lid settles back, then slides open again
          await tween(0.5, (p) => { lidAmt = 1 - 0.75 * easeOut(p); });
          clunk();
          await openLid(1.6);
        }
        finaleCard({ focus: true });
      } else statusCard({ focus: true });
    } finally { playing = false; }
  }

  // In a wing, after the escape panel closes: point the visitor back to the lobby
  window.addEventListener('glassbox:close', () => {
    setTimeout(() => {
      const n = pending().find((k) => !toasted.has(k));
      if (!n || !ctx || zoneOf(ctx.nav.pos) === 'lobby') return;
      toasted.add(n);
      toast(`Latch ${NUMERAL[n]} is open. Walk back to the lobby to see it.`);
    }, 600);
  });
  window.addEventListener('glassbox:open', () => ctx?.hud.hideBoxCard());

  return {
    root: mdl.root,
    hero: HERO,
    /** main.js passes the real latch list; ?latches=N overrides it for screenshots. */
    setLatches(open) {
      effective = forced ?? [...open];
      for (const n of [...shown]) if (!effective.includes(n)) shown.delete(n);
      for (const n of effective) if (seen.has(n)) shown.add(n);
      if (!playing) snap();
    },
    wire(c) { ctx = c; },
    click,
    update(dt, calm) {
      t += dt;
      for (let i = tweens.length - 1; i >= 0; i--) {
        const tw = tweens[i];
        tw.t += dt;
        const p = calm ? 1 : clamp01(tw.t / tw.dur);
        tw.fn(p);
        if (p >= 1) { tweens.splice(i, 1); tw.resolve(); }
      }
      // Latches and badges
      for (const l of mdl.latches) {
        l.pivot.rotation.x = -2.55 * l.amt;
        l.flash = calm ? 0 : Math.max(0, l.flash - dt * 1.6);
        l.enamelM.emissiveIntensity = 0.12 + 2.6 * l.flash * l.flash;
        l.badge.scale.setScalar(1 + (l.flash > 0 ? 0.35 * Math.sin(Math.PI * (1 - l.flash)) : 0));
        if (l.puffT >= 0) {
          l.puffT += dt;
          const q = l.puffT / 0.9;
          l.puff.visible = q < 1 && !calm;
          l.puff.scale.setScalar(0.15 + 1.1 * easeOut(clamp01(q)));
          l.puff.material.opacity = 0.95 * (1 - clamp01(q));
          l.puff.position.y = TOP + 0.12 * q;
          if (q >= 1) l.puffT = -1;
        }
      }
      // Lid: lift, slide back, then tip down to lean on the back of the box
      const lift = 0.4 * easeOut(clamp01(lidAmt / 0.3)) - 1.02 * easeInOut(clamp01((lidAmt - 0.6) / 0.4));
      mdl.lid.position.set(0, TOP + lift, -1.05 * easeInOut(clamp01((lidAmt - 0.2) / 0.5)));
      mdl.lid.rotation.x = -1.2 * easeInOut(clamp01((lidAmt - 0.55) / 0.45));
      // Light: idle seam pulse, brighter for each open latch; full spill when open
      const k = shown.size;
      const pulse = calm ? 1 : 0.72 + 0.28 * Math.sin(t * 1.7);
      mdl.seamM.opacity = Math.min(1, (0.28 + 0.24 * k) * pulse) * (1 - lidAmt);
      mdl.leakM.opacity = (0.12 + 0.2 * k) * pulse * (1 - lidAmt);
      mdl.inner.visible = lidAmt > 0.01;
      mdl.shaft.visible = lidAmt > 0.01;
      mdl.shaftM.opacity = 0.42 * lidAmt + 0.25 * burst;
      mdl.lamp.intensity = 2.2 * k * (1 - lidAmt) * pulse + 16 * lidAmt + 18 * burst;
      // The lattice rises out of the box and turns slowly
      const rise = easeOut(clamp01((lidAmt - 0.35) / 0.65));
      mdl.lattice.visible = lidAmt > 0.3;
      mdl.lattice.position.y = 1.45 + 1.2 * rise;
      mdl.lattice.scale.setScalar(0.8 + 0.2 * rise);
      if (!calm) mdl.lattice.rotation.y += dt * 0.32;
      else mdl.lattice.rotation.y = 0.6;
      for (const nd of mdl.nodes) {
        const w = calm ? 0.6 : 0.5 + 0.5 * Math.sin(t * 2.4 - nd.li * 1.3);
        nd.mesh.material.color.setRGB(1, 0.78 + 0.2 * w, 0.42 + 0.5 * w);
      }
      if (introFinale && ctx && started()) { introFinale = false; finaleCard(); }
      // Moments start on entering the lobby, once nothing else is moving
      if (ctx && !playing && started() && !panelOpen() && pending().length && !ctx.nav.busy && zoneOf(ctx.nav.pos) === 'lobby') playMoment();
      else if (ctx && !playing && zoneOf(ctx.nav.pos) !== 'lobby') ctx.hud.hideBoxCard();
    },
  };
}
