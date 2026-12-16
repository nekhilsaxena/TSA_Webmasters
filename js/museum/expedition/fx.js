// The Expedition's stagecraft, part one: one Points system for dust, grit and sparks, the torches,
// the stone tablet with the visitor's question, the great doors, the oculus beam and the floor crack.
// props.js has the token tiles, star map, mirrors, rings, idols and the stone sphere.
// Calm mode and reduced motion: no particles, and every move snaps to where it ends.
import * as THREE from 'three';

const css = (name) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#C3A050');
export const COLORS = () => ({
  gold: css('--gold'), bright: css('--gold-bright'), marble: css('--marble'), deep: css('--marble-deep'),
  walnut: css('--walnut'), ink: css('--ink'), lamp: css('--lamp'),
  wings: [1, 2, 3, 4, 5].map((n) => css(`--wing-${n}`)),
});
const hex = (c) => `#${c.getHexString()}`;

/** A small tween list driven by the director's clock, so pausing the film pauses the props too. */
export function createTweens(calm) {
  const list = [];
  return {
    add(len, fn) { if (calm() || len <= 0) { fn(1); return; } fn(0); list.push({ t: 0, len, fn }); },
    update(dt) { for (let i = list.length - 1; i >= 0; i--) { const w = list[i]; w.t += dt; w.fn(Math.min(1, w.t / w.len)); if (w.t >= w.len) list.splice(i, 1); } },
    finish() { list.splice(0).forEach((w) => w.fn(1)); },
  };
}
export const ease = (p) => p * p * (3 - 2 * p);

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createFx(scene, camera, { calm, question, C }) {
  const group = new THREE.Group(); group.name = 'expedition-fx';
  scene.add(group);
  const tw = createTweens(calm);
  const dot = dotTexture();

  /* ---------- Particles: dust (drifts down), grit (falls fast), sparks (gold, short) ---------- */
  const N = 900;
  const grav = new Float32Array(N), pos = new Float32Array(N * 3), col = new Float32Array(N * 4), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.06, map: dot, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
  points.frustumCulled = false;
  group.add(points);
  let next = 0;
  const KINDS = {
    dust: { c: C.deep, spread: 1.6, v: 0.15, g: -0.12, life: 5 },
    grit: { c: C.walnut.clone().lerp(C.deep, 0.5), spread: 0.4, v: 1.6, g: -7, life: 1.8 },
    sparks: { c: C.bright, spread: 0.08, v: 2.2, g: -3, life: 0.9 },
  };
  function emit(kind, at, count = 40) {
    if (calm()) return;
    const k = KINDS[kind];
    for (let n = 0; n < count; n++) {
      const i = next; next = (next + 1) % N;
      pos[i * 3] = at.x + (Math.random() - 0.5) * k.spread; pos[i * 3 + 1] = at.y + (Math.random() - 0.5) * k.spread * 0.5; pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * k.spread;
      const a = Math.random() * Math.PI * 2, s = k.v * (0.4 + Math.random());
      vel[i * 3] = Math.cos(a) * s; vel[i * 3 + 1] = (kind === 'dust' ? -0.2 : 0.6) * s; vel[i * 3 + 2] = Math.sin(a) * s;
      col[i * 4] = k.c.r; col[i * 4 + 1] = k.c.g; col[i * 4 + 2] = k.c.b; col[i * 4 + 3] = 1;
      max[i] = life[i] = k.life * (0.6 + Math.random() * 0.6);
      grav[i] = k.g;
    }
  }

  /* ---------- Torches: glowing flames round the rotunda, lit one by one ---------- */
  const glowMat = (c, o = 0.9) => new THREE.SpriteMaterial({ map: dot, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const torches = [];
  for (let k = 0; k < 10; k++) {
    const a = Math.PI + (k % 2 ? 1 : -1) * (0.35 + Math.floor(k / 2) * 0.55); // pairs from the doors toward the far side
    const p = new THREE.Vector3(Math.sin(a) * 7.0, 2.7, Math.cos(a) * -7.0);
    const s = new THREE.Sprite(glowMat(C.lamp)); s.position.copy(p); s.scale.setScalar(0.001);
    const core = new THREE.Sprite(glowMat(C.bright, 1)); core.position.copy(p); core.scale.setScalar(0.001);
    group.add(s, core);
    torches.push({ s, core, p, on: 0, seed: Math.random() * 10 });
  }

  /* ---------- The tablet ---------- */
  const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 640;
  const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  // The tablet ignores the museum's exposure, so it stays readable while the palace is dark
  const face = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(1.8, 1.8, 1.8) });
  const side = new THREE.MeshBasicMaterial({ color: C.deep.clone().multiplyScalar(0.55), toneMapped: false });
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.07), [side, side, side, side, face, side]);
  tablet.visible = false; group.add(tablet);
  let carved = 0, cracks = [], mode = 'carry', atPos = new THREE.Vector3(), bob = 0, held = false;
  function wrap(g, text, w) {
    const words = text.split(/\s+/), lines = [];
    let line = '';
    for (const word of words) { const t = line ? `${line} ${word}` : word; if (g.measureText(t).width > w && line) { lines.push(line); line = word; } else line = t; }
    if (line) lines.push(line);
    return lines.slice(0, 4);
  }
  function drawTablet() {
    const g = tc.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 1024, 640);
    bg.addColorStop(0, hex(C.marble)); bg.addColorStop(1, hex(C.deep));
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 640);
    g.strokeStyle = hex(C.gold); g.lineWidth = 10; g.strokeRect(28, 28, 968, 584);
    g.lineWidth = 2; g.strokeRect(46, 46, 932, 548);
    g.font = '700 60px Cinzel, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = wrap(g, question.text, 860);
    let left = carved;
    lines.forEach((ln, i) => {
      const show = ln.slice(0, Math.max(0, left)); left -= ln.length + 1;
      const y = 320 + (i - (lines.length - 1) / 2) * 92;
      const x = 512 - g.measureText(ln).width / 2;
      g.textAlign = 'left';
      g.fillStyle = 'rgba(36,24,17,0.55)'; g.fillText(show, x + 3, y + 3); // the cut's shadow
      g.fillStyle = hex(C.gold); g.fillText(show, x, y);
    });
    g.strokeStyle = 'rgba(36,24,17,0.85)'; g.lineWidth = 4;
    for (const c of cracks) { g.beginPath(); c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    tex.needsUpdate = true;
  }
  const total = () => question.text.length;
  drawTablet(); // blank stone until the carving starts
  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3(), down = new THREE.Vector3(), right = new THREE.Vector3();

  /* ---------- Doors, beam and crack ---------- */
  const wood = new THREE.MeshStandardMaterial({ color: C.walnut, roughness: 0.6, metalness: 0.1 });
  const trim = new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.35, metalness: 0.9 });
  const doors = [-1, 1].map((s) => {
    const d = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 4.4, 0.22), wood); slab.position.y = 2.2;
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.24), trim); band.position.y = 1.4;
    const band2 = band.clone(); band2.position.y = 3.2;
    d.add(slab, band, band2); d.position.set(s * 0.85, 0, 6.7); d.visible = false; d.userData.s = s;
    group.add(d); return d;
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.0, 15, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: C.bright, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.set(0, 9, 0); beam.visible = false; group.add(beam);
  const cc = document.createElement('canvas'); cc.width = cc.height = 512;
  const cg = cc.getContext('2d'); cg.strokeStyle = 'rgba(20,12,8,0.95)'; cg.lineCap = 'round';
  for (let k = 0; k < 14; k++) {
    let x = 256, y = 256, a = (k / 14) * Math.PI * 2;
    cg.lineWidth = 7; cg.beginPath(); cg.moveTo(x, y);
    for (let s = 0; s < 9; s++) { a += (Math.random() - 0.5) * 0.7; x += Math.cos(a) * 26; y += Math.sin(a) * 26; cg.lineTo(x, y); cg.lineWidth = Math.max(1.5, 7 - s * 0.7); }
    cg.stroke();
  }
  const hole = cg.createRadialGradient(256, 256, 0, 256, 256, 70);
  hole.addColorStop(0, 'rgba(10,6,4,1)'); hole.addColorStop(1, 'rgba(10,6,4,0)');
  cg.fillStyle = hole; cg.fillRect(0, 0, 512, 512);
  const crackTex = new THREE.CanvasTexture(cc); crackTex.colorSpace = THREE.SRGBColorSpace;
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  crack.visible = false; group.add(crack);

  const run = {
    tablet(c) {
      mode = c.mode; tablet.visible = true; held = !c.center; tablet.scale.setScalar(held ? 0.6 : 1);
      if (c.mode === 'at') { atPos.copy(c.at); tablet.position.set(0, -99, 0); }
    },
    carve(c, instant) {
      cracks = [];
      if (instant || calm()) { carved = total(); drawTablet(); return; }
      carved = 0;
      tw.add(Math.min(5, 0.06 * total() + 0.6), (p) => {
        const n = Math.round(p * total());
        if (n !== carved) { carved = n; drawTablet(); if (Math.random() < 0.5) { emit('sparks', tablet.position, 4); score?.cue('chisel'); } }
      });
    },
    doors() { doors.forEach((d) => { d.visible = true; d.position.x = d.userData.s * 0.85; d.rotation.y = 0; }); },
    doorsOpen(c, instant) {
      tw.add(instant ? 0 : 3.4, (p) => doors.forEach((d) => { const e = ease(p); d.position.x = d.userData.s * (0.85 + 1.9 * e); d.rotation.y = d.userData.s * 0.5 * e; }));
    },
    torches(c, instant) {
      torches.forEach((t, i) => {
        if (instant || calm()) { t.on = 1; return; }
        t.on = 0;
        tw.add(0.35 * i + 0.01, (p) => { if (p >= 1 && t.on < 1) { t.on = 1; emit('sparks', t.p, 10); } });
      });
    },
    beam(c, instant) { beam.visible = true; tw.add(instant ? 0 : 2.5, (p) => { beam.material.opacity = 0.22 * ease(p); }); },
    dust(c) { emit('dust', c.at, c.count); },
    grit(c) { emit('grit', c.at, c.count); },
    crack(c, instant) { crack.visible = true; crack.position.copy(c.at); tw.add(instant ? 0 : 1.2, (p) => crack.scale.setScalar(0.05 + 0.95 * ease(p))); },
    land() { crack.visible = false; doors.forEach((d) => { d.visible = false; }); beam.visible = false; torches.forEach((t) => { t.on = 0; }); },
  };
  let score = null;

  return {
    group, tablet, run, emit,
    useScore(s) { score = s; },
    setCracks(lines) { cracks = lines; drawTablet(); },
    setGlow(color, k) { face.color.setRGB(1, 1, 1).lerp(color, k * 0.6).multiplyScalar(1.8); },
    get carving() { return carved < total(); },
    redraw() { carved = Math.min(carved, total()); drawTablet(); },
    hideTablet() { tablet.visible = false; },
    update(dt, t) {
      tw.update(dt);
      if (tablet.visible) {
        if (mode === 'carry') {
          camera.getWorldDirection(fwd);
          down.set(0, 1, 0).applyQuaternion(camera.quaternion);
          bob += dt;
          right.set(1, 0, 0).applyQuaternion(camera.quaternion);
          tmp.copy(camera.position).addScaledVector(fwd, 1.45).addScaledVector(right, held ? 0.62 : 0).addScaledVector(down, (held ? -0.36 : -0.12) + (calm() ? 0 : Math.sin(bob * 1.6) * 0.012));
          tablet.position.copy(tmp); tablet.quaternion.copy(camera.quaternion);
        } else if (!tablet.position.equals(atPos)) { tablet.position.copy(atPos); tablet.lookAt(camera.position.x, atPos.y, camera.position.z); }
      }
      for (const tc2 of torches) {
        const f = calm() ? 1 : 0.85 + 0.15 * Math.sin(t * 13 + tc2.seed) * Math.sin(t * 7.3 + tc2.seed * 2);
        tc2.s.scale.setScalar(0.001 + 1.3 * tc2.on * f); tc2.core.scale.setScalar(0.001 + 0.35 * tc2.on * f);
        if (tc2.on > 0.9 && !calm() && Math.random() < dt * 2) emit('sparks', tc2.p, 1);
      }
      let live = false;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        live = true;
        life[i] -= dt;
        vel[i * 3 + 1] += grav[i] * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < 0.02) { pos[i * 3 + 1] = 0.02; vel[i * 3 + 1] *= -0.2; vel[i * 3] *= 0.6; vel[i * 3 + 2] *= 0.6; }
        col[i * 4 + 3] = Math.max(0, Math.min(1, life[i] / max[i] * 2));
      }
      if (live || points.visible) { geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; }
    },
    finish: () => tw.finish(),
    dispose() {
      scene.remove(group);
      group.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
    },
  };
}
