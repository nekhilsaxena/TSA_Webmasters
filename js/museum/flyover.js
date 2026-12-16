// The cinematic first landing: a drone flight that loops through the museum behind the title card
// (down from the oculus, along each wing, up the Lab stair, through the Workshop and back, out over the rotunda), and the captions from
// museum.json "intro" that tell a first-time visitor what Glassbox is, one per leg of the flight.
// Calm mode, reduced motion and low performance mode get no flight: the still image stays and the
// same captions step through on their own. main.js calls update() from its render loop instead of
// nav.update while the drone flies, and end() when the visitor goes in.
import * as THREE from 'three';
import { hallToWorld as H } from './layout.js';
import { h, isCalm } from '../shell.js';
import { play, settleIn } from '../motion.js';

const KEY = 'glassbox.introSeen';
const V_MAX = 3.4, V_MIN = 1.7;    // metres a second: a slow, steady drone that eases off on turns
const STILL_STEP = 7;               // seconds per caption without the flight
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** A point on a circle round the rotunda's centre: 0 degrees toward Wing II, 90 toward Wing III. */
const R = (deg, r, y) => { const a = (deg * Math.PI) / 180; return v3(r * Math.sin(a), y, -r * Math.cos(a)); };

/** A hall flown in along one side, round a wide turn at the far end, and back out along the other. */
function hallLoop(n, { far, y = 3.6, w = 2 }) {
  return [
    [H(n, 0, 3.2, 3.5), H(n, 0, 3, -10)],
    [H(n, 0, 3.4, -4), H(n, 0, 3.2, -20)],
    [H(n, -w * 0.5, y, (far - 4) / 2 - 2), H(n, 0, 3.4, far - 2)],
    [H(n, -w, y + 0.2, far + 4), H(n, w + 2, 3, far - 1)],
    [H(n, 0, y + 0.3, far), H(n, w + 4, 3, far + 3)],
    [H(n, w, y + 0.2, far + 4), H(n, w * 0.5, 3.2, far / 2)],
    [H(n, w * 0.5, y, (far - 4) / 2 - 2), H(n, 0, 3, -4)],
    [H(n, 0.4, 3.4, -5), H(n, 0, 2.6, 5)],
    [H(n, 0, 3.2, 1.5), null],
  ];
}
/** The reading room: in through the door, once round the central desk, and out. */
function roundLoop(c = -15.5, r = 3.3, y = 4.2) {
  const at = (deg, rad, yy) => { const a = (deg * Math.PI) / 180; return H(2, Math.sin(a) * rad, yy, c + Math.cos(a) * rad); };
  return [
    [H(2, 0, 3.3, 3), H(2, 0, 3.6, c)],
    [H(2, 0.6, 3.8, -5), H(2, 0, 3, c)],
    ...[40, 110, 180, 250, 320].map((d) => [at(d, r, y), at(d + 60, 9, 3)]),
    [H(2, -0.6, 3.6, -5), H(2, 0, 2.6, 6)],
    [H(2, 0, 3.3, 2.5), null],
  ];
}
/** The flight, one leg per caption. Each point is [position, look-at]; a null look-at faces the next point's. */
function legs() {
  return [
    [[R(100, 1, 14.5), R(280, 4, 1)], [R(170, 3, 11.5), R(350, 3, 1.5)], [R(220, 5, 7.5), v3(0, 1.2, 0)], [R(262, 5.2, 4.2), H(1, 0, 3, -8)]],
    [...hallLoop(1, { far: -29 }), [R(-45, 5.2, 3.6), H(2, 0, 3, -4)]],
    [...roundLoop(), [R(45, 5.2, 3.5), H(3, 0, 3, -4)]],
    [...hallLoop(3, { far: -27, y: 3.8 }), [R(135, 5.2, 3.3), H(4, 0, 3, -6)]],
    [
      [H(4, 0, 3.0, 2.5), H(4, 0, 6, -12)], [H(4, 0, 3.4, -1.5), H(4, 0, 9, -17)], [H(4, 0, 5.6, -7.5), H(4, 0, 11, -17)],
      [H(4, 0, 7.8, -13), H(4, 0, 8, -24)], [H(4, 0, 8.0, -18), H(4, 0, 7.4, -30)], [H(4, -2.4, 8.1, -23), H(4, 0, 7.2, -33)],
      [H(4, 0, 8.3, -28.5), H(4, 8, 7.4, -24.75)], [H(4, 3.4, 8.0, -24.75), H(4, 8, 7.4, -24.75)],
    ],
    // The Workshop: through the arch in the Lab's side wall (+z here is back toward the Lab), round the end bench, out and down the stair
    [
      [H(5, 0, 7.7, 1.2), H(5, 0, 7.4, -10)], [H(5, 0, 8.4, -6), H(5, 0, 7, -20)], [H(5, -2.2, 8.8, -14), H(5, 3, 7, -17)],
      [H(5, 0, 9.0, -17), H(5, 4, 7.2, -8)], [H(5, 2.2, 8.8, -12), H(5, 0, 7.6, 0)], [H(5, 0, 7.7, -1.5), H(5, 0, 7.6, 6)],
      [H(4, 2.4, 8.1, -23), H(4, 0, 6.5, -12)], [H(4, 0.8, 7.9, -17.5), H(4, 0, 4, -6)],
      [H(4, 0, 6.5, -11), H(4, 0, 2.5, 4)], [H(4, 0, 4.0, -3.5), v3(0, 2, 0)], [H(4, 0, 3.3, 1.5), v3(0, 2.5, 0)],
    ],
    [[R(215, 4.8, 4.5), v3(0, 1.5, 0)], [R(270, 5, 7), v3(0, 1.2, 0)], [R(330, 4, 10.5), R(150, 3, 1)], [R(30, 2.4, 13.2), R(210, 3, 1)]],
  ];
}

/** The camera flight. update(dt) moves the camera; chapter tells which leg it is on. */
export function createFlyover(camera) {
  const L = legs(), P = [], T = [], first = [];
  for (const leg of L) { first.push(P.length); for (const [p, t] of leg) { P.push(p); T.push(t); } }
  T.forEach((t, i) => { if (!t) T[i] = T[(i + 1) % T.length].clone(); });
  const path = new THREE.CatmullRomCurve3(P, true, 'centripetal');
  const look = new THREE.CatmullRomCurve3(T, true, 'centripetal');
  path.arcLengthDivisions = 2400;
  const len = path.getLength(), lens = path.getLengths();
  const starts = first.map((i) => lens[Math.round((i / P.length) * path.arcLengthDivisions)]);
  const p = v3(0, 0, 0), q = v3(0, 0, 0), ta = v3(0, 0, 0), tb = v3(0, 0, 0);
  let s = 0, v = V_MIN, clock = 0, prevYaw = null, yawRate = 0, roll = 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  function update(dt) {
    const u = s / len, t = path.getUtoTmapping(u);
    // Slow on the turns: how far the heading swings over the next 3 m
    path.getTangentAt(u, ta); path.getTangentAt(((s + 3) % len) / len, tb);
    const turn = Math.acos(THREE.MathUtils.clamp(ta.dot(tb), -1, 1));
    const want = V_MAX - (V_MAX - V_MIN) * Math.min(1, turn / 1.1);
    v += (want - v) * (1 - Math.exp(-dt * 1.2));
    s = (s + v * dt) % len;
    path.getPoint(t, p); look.getPoint(t, q);
    // A hovering drone: a slow bob and a little sway
    clock += dt;
    p.y += 0.05 * Math.sin(clock * 1.3) + 0.025 * Math.sin(clock * 0.47 + 1);
    p.x += 0.03 * Math.sin(clock * 0.71); p.z += 0.03 * Math.cos(clock * 0.53);
    camera.position.copy(p);
    camera.up.set(0, 1, 0);
    camera.lookAt(q);
    // Bank into the turn: roll with the rate the heading changes
    const yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z));
    if (prevYaw != null && dt > 0) yawRate += (wrap(yaw - prevYaw) / dt - yawRate) * (1 - Math.exp(-dt * 2));
    prevYaw = yaw;
    roll += (THREE.MathUtils.clamp(yawRate * 0.22, -0.09, 0.09) - roll) * (1 - Math.exp(-dt * 2));
    camera.rotateZ(roll);
  }
  const chapter = () => { let i = 0; while (i + 1 < starts.length && s >= starts[i + 1]) i++; return i; };
  const fraction = (i) => (s - starts[i]) / ((starts[i + 1] ?? len) - starts[i]);
  function seek(i) { s = starts[i] ?? 0; v = V_MIN; prevYaw = null; yawRate = 0; }
  return { update, chapter, fraction, seek, legs: L.length };
}

export const introSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/**
 * Turn the title card into the cinematic intro. captions: museum.json "intro". perf: low performance mode.
 * start: the chapter to begin at (?intro=3 replays from the third). onEnter: go in (main.js begin). Returns { update(dt), end() }: update returns true while the drone has
 * the camera; end() stops everything and returns the drone's last pose ({ pos, target }) or null.
 */
export function startIntro({ card, camera, canvas, captions, perf, start = 0, onEnter }) {
  const fly = createFlyover(camera);
  const cap = card.querySelector('[data-hud="caption"]');
  const row = card.querySelector('[data-hud="chapters"]');
  const skip = card.querySelector('[data-hud="skip"]');
  const [capTitle, capText] = [cap.querySelector('[data-cap="title"]'), cap.querySelector('[data-cap="text"]')];
  const n = Math.min(captions.length, fly.legs);
  let mode = null, idx = -1, stillAt = performance.now(), flying = false, done = false;

  const dots = captions.slice(0, n).map((c, i) => h('button', {
    type: 'button', class: 'mu-card__chapter', 'aria-label': `Chapter ${i + 1} of ${n}: ${c.title}`,
    onclick: () => go(i),
  }, h('span', { 'aria-hidden': 'true' })));
  row.replaceChildren(...dots.map((d) => h('li', {}, d)));
  row.hidden = false; cap.hidden = false; skip.hidden = false;

  function show(i) {
    if (i === idx) return;
    idx = i;
    const c = captions[i];
    capTitle.textContent = c.title; capText.textContent = c.text;
    if (c.wing) cap.dataset.wing = c.wing; else delete cap.dataset.wing;
    dots.forEach((d, k) => {
      if (k === i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
      d.classList.toggle('is-past', k < i);
      d.style.setProperty('--p', k < i ? 1 : 0);
    });
    settleIn([capTitle, capText]); // the new chapter's words are set down as the drone arrives
  }
  /** Jump to a chapter: the flight cuts there behind a quick dip to dark. */
  function go(i) {
    stillAt = performance.now();
    if (flying) { fly.seek(i); play(canvas, [{ opacity: 0 }, { opacity: 1 }], { duration: 450 }); }
    show(i);
  }
  function setMode() {
    const m = isCalm() || perf ? 'still' : 'play';
    if (m === mode) return;
    mode = m; flying = m === 'play'; stillAt = performance.now();
    document.body.dataset.intro = m;
    if (flying && idx > 0) fly.seek(idx);
    if (idx < 0) show(0);
  }
  const calmWatch = new MutationObserver(setMode);
  calmWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-calm'] });
  // Any key goes in (Tab and modifiers move focus; Enter and Space on a control press it)
  const onKey = (e) => {
    if (['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button, a, input, select, textarea, summary')) return;
    e.preventDefault(); e.stopPropagation();
    onEnter();
  };
  window.addEventListener('keydown', onKey, true);
  skip.addEventListener('click', onEnter, { once: true });
  setMode();
  if (start > 0 && start < n) go(start);

  function update(dt) {
    if (done) return false;
    if (flying) {
      fly.update(dt);
      const c = Math.min(fly.chapter(), n - 1);
      show(c);
      dots[c].style.setProperty('--p', Math.min(1, fly.fraction(c)).toFixed(3));
      return true;
    }
    // The still steps on the wall clock, so a slow device keeps the same pace
    if (performance.now() - stillAt >= STILL_STEP * 1000) { stillAt = performance.now(); show((idx + 1) % n); }
    return false;
  }
  function end() {
    if (done) return null;
    done = true;
    try { localStorage.setItem(KEY, '1'); } catch {}
    calmWatch.disconnect();
    window.removeEventListener('keydown', onKey, true);
    delete document.body.dataset.intro;
    if (!flying) return null;
    const dir = camera.getWorldDirection(v3(0, 0, 0));
    return { pos: camera.position.clone(), target: camera.position.clone().addScaledVector(dir, 4) };
  }
  return { update, end };
}
