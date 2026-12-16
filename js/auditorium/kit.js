// Shared kit for the Auditorium: colours read from css/tokens.css, timeline tweens, canvas textures,
// stone and gold materials, and one particle system (dust, grit, sparks, embers) for every set.
import * as THREE from 'three';

const cssColor = (name, fallback) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);
export function palette() {
  return {
    gold: cssColor('--gold', '#C3A050'), bright: cssColor('--gold-bright', '#DDBF74'), giltHi: cssColor('--gilt-hi', '#E4CA88'),
    marble: cssColor('--marble', '#EFEAE0'), deep: cssColor('--marble-deep', '#E2DACB'), paper: cssColor('--paper', '#DCD3C4'),
    walnut: cssColor('--walnut', '#2E2018'), walnutDeep: cssColor('--walnut-deep', '#1C130D'), ink: cssColor('--ink', '#241811'),
    lamp: cssColor('--lamp', '#C9A24E'), wrong: cssColor('--wrong', '#9A2433'),
    wings: [1, 2, 3, 4, 5].map((n) => cssColor(`--wing-${n}`, '#8A1C2E')),
  };
}
export const hex = (c) => `#${c.getHexString()}`;
/** How many to emit this frame for `rate` per second (random rounding, so low rates still happen). */
export const rate = (perSec, dt) => Math.floor(perSec * dt + Math.random());
export const ease = (p) => p * p * (3 - 2 * p);
export const easeIn = (p) => p * p * p;
export const easeOut = (p) => 1 - Math.pow(1 - p, 3);
/** Runs past the end and swings back to rest, like something heavy on a hinge or a spring. */
export const settle = (p, k = 9) => 1 - (1 - p) * Math.exp(-4 * p) * Math.cos(k * p);
/** Smooth 0..1 ramp of x between a and b. */
export const ramp = (x, a, b) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };

/** Tweens on the film's clock: pausing or slowing the film pauses or slows them too. Calm snaps to the end. */
export function createTweens(calm) {
  const list = [];
  return {
    add(len, fn, { always = false } = {}) {
      if ((!always && calm()) || len <= 0) { fn(1); return; }
      fn(0); list.push({ t: 0, len, fn });
    },
    update(dt) { for (let i = list.length - 1; i >= 0; i--) { const w = list[i]; w.t += dt; w.fn(Math.min(1, w.t / w.len)); if (w.t >= w.len) list.splice(i, 1); } },
    finish() { list.splice(0).forEach((w) => w.fn(1)); },
  };
}

/** A canvas texture drawn once by `draw(ctx, w, h)`. */
export function canvasTex(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.userData.canvas = c;
  return t;
}
/** Veined stone: a pale ground with soft dark veins, tiled. */
export function stoneTex(C, { dark = 0.62, repeat = [4, 4] } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = hex(C.deep.clone().multiplyScalar(dark)); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 18, 3 + Math.random() * 18); }
    g.strokeStyle = 'rgba(20,12,8,0.35)'; g.lineWidth = 1.5;
    for (let k = 0; k < 14; k++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let s = 0; s < 10; s++) { x += (Math.random() - 0.3) * 60; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); // block joints
  }, { repeat });
}
export const glowTex = canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
}, { srgb: false });

export const mats = (C) => ({
  gold: new THREE.MeshStandardMaterial({ color: C.gold, metalness: 1, roughness: 0.28 }),
  gilt: new THREE.MeshStandardMaterial({ color: C.giltHi, metalness: 1, roughness: 0.22, emissive: C.gold, emissiveIntensity: 0.08 }),
  walnut: new THREE.MeshStandardMaterial({ color: C.walnut, roughness: 0.55 }),
  stone: new THREE.MeshStandardMaterial({ map: stoneTex(C), roughness: 0.9 }),
  marble: new THREE.MeshStandardMaterial({ color: C.marble, roughness: 0.35 }),
});
export const glow = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
export const flame = (c, s = 1) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.scale.setScalar(s); return m; };

/** One Points system for every set: dust drifts, grit falls, sparks spit, embers rise, motes hang and
 *  wander in the light, ash sifts down, glints flash. Calm: none. */
export function createParticles(scene, calm, C) {
  const N = 3200;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), grav = new Float32Array(N), wander = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.frustumCulled = false; scene.add(pts);
  const KINDS = {
    dust: { c: C.deep.clone().multiplyScalar(0.5), spread: 2, v: 0.2, g: -0.15, life: 5, up: -0.2 },
    grit: { c: C.walnut.clone().lerp(C.deep, 0.4), spread: 0.6, v: 2, g: -9, life: 2, up: 0.5 },
    sparks: { c: C.bright.clone().multiplyScalar(1.6), spread: 0.1, v: 2.6, g: -4, life: 0.9, up: 0.7 },
    embers: { c: C.lamp.clone().multiplyScalar(1.4), spread: 0.3, v: 0.25, g: 0.5, life: 3, up: 0.6, wander: 0.6 },
    motes: { c: C.giltHi.clone().multiplyScalar(1.1), spread: 1, v: 0.05, g: 0.01, life: 7, up: 0.3, wander: 0.25 },
    ash: { c: C.deep.clone().multiplyScalar(0.55), spread: 1, v: 0.12, g: -0.22, life: 6, up: -0.4, wander: 0.4 },
    glint: { c: C.giltHi.clone().multiplyScalar(2.2), spread: 0.05, v: 0.02, g: 0, life: 0.5, up: 0 },
  };
  let next = 0;
  return {
    /** kind, where, how many, how wide; vel (optional) launches them all the same way. */
    emit(kind, at, count = 30, spread, v3 = null) {
      if (calm()) return;
      const k = KINDS[kind], s = spread ?? k.spread;
      for (let n = 0; n < count; n++) {
        const i = next; next = (next + 1) % N;
        pos[i * 3] = at.x + (Math.random() - 0.5) * s; pos[i * 3 + 1] = at.y + (Math.random() - 0.5) * s * 0.5; pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * s;
        const a = Math.random() * Math.PI * 2, v = k.v * (0.4 + Math.random());
        vel[i * 3] = Math.cos(a) * v; vel[i * 3 + 1] = k.up * v; vel[i * 3 + 2] = Math.sin(a) * v;
        if (v3) { vel[i * 3] += v3.x; vel[i * 3 + 1] += v3.y; vel[i * 3 + 2] += v3.z; }
        wander[i] = k.wander || 0;
        col[i * 4] = k.c.r; col[i * 4 + 1] = k.c.g; col[i * 4 + 2] = k.c.b; col[i * 4 + 3] = 1;
        max[i] = life[i] = k.life * (0.6 + Math.random() * 0.7); grav[i] = k.g;
      }
    },
    update(dt, floor = () => -1e9) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        vel[i * 3 + 1] += grav[i] * dt;
        if (wander[i]) { const w = wander[i] * dt; vel[i * 3] += (Math.random() - 0.5) * w; vel[i * 3 + 1] += (Math.random() - 0.5) * w * 0.5; vel[i * 3 + 2] += (Math.random() - 0.5) * w; } // air currents
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const f = floor(pos[i * 3], pos[i * 3 + 2]);
        if (pos[i * 3 + 1] < f) { pos[i * 3 + 1] = f; vel[i * 3 + 1] *= -0.25; vel[i * 3] *= 0.5; vel[i * 3 + 2] *= 0.5; }
        col[i * 4 + 3] = Math.max(0, Math.min(1, (life[i] / max[i]) * 2));
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}

/** Wrap words into at most `max` lines that fit `width` pixels. */
export function wrap(g, text, width, max = 4) {
  const lines = []; let line = '';
  for (const word of String(text).split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (g.measureText(t).width > width && line) { lines.push(line); line = word; } else line = t; }
  if (line) lines.push(line);
  return lines.slice(0, max);
}
