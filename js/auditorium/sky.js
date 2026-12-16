// The night over the temple: a starfield, a faint nebula, and the star map of meaning painted on a
// dome above the sanctum (a hand-placed sketch, and it says so). The tiles fly up to their words and
// draw constellations to their neighbours; then they come down as a gallery of mirrors for attention.
import * as THREE from 'three';
import { canvasTex, hex, glow, flame, ease, glowTex } from './kit.js';
import { SANCTUM } from './temple.js';

const R = 36, PHIL = 0.7 * Math.PI, PHI0 = 1.5 * Math.PI - PHIL / 2, TH0 = 0.04 * Math.PI, THL = 0.28 * Math.PI; // above the sanctum walls, in front of the eye
/** A chart point (u 0..100 across, v 0..50 down) on the dome, at radius r. */
const onDome = (u, v, r = R) => {
  const phi = PHI0 + (1 - u / 100) * PHIL, th = TH0 + (v / 50) * THL;
  return new THREE.Vector3(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th)).add(SANCTUM);
};
const EYE_STARS = new THREE.Vector3(0, 2.4, -45), EYE_MIRRORS = new THREE.Vector3(0, 3.0, -42.5);

export function buildSky(S) {
  const { scene, C, tw, calm, emit, map } = S;
  const g = new THREE.Group(); g.name = 'sky'; scene.add(g);

  /* ---------- Starfield and nebula ---------- */
  const N = 3500, p = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 150, s = Math.sqrt(1 - u * u);
    p[i * 3] = r * s * Math.cos(a); p[i * 3 + 1] = Math.abs(r * u) * 0.9 - 20; p[i * 3 + 2] = r * s * Math.sin(a) - 40;
    const c = (Math.random() < 0.2 ? C.giltHi : C.marble).clone().multiplyScalar(0.5 + Math.random());
    col.set([c.r, c.g, c.b], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
  g.add(stars);
  for (const [x, y, z, c, s] of [[-60, 60, -120, C.wings[1], 90], [50, 45, -110, C.wings[3], 80], [0, 80, -60, C.wings[0], 70]]) {
    const n = flame(c, s); n.material.opacity = 0.22; n.position.set(x, y, z); g.add(n);
  }

  /* ---------- The chart on the dome ---------- */
  const chartTex = canvasTex(2048, 1024, (c, w, h) => {
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 34px Cinzel, serif'; c.fillStyle = hex(C.gold.clone().multiplyScalar(0.8));
    for (const cl of map.clusters) c.fillText(cl.id, cl.x / 100 * w, cl.y / 50 * h - 58);
    for (const wd of map.words) {
      const x = wd.x / 100 * w, y = wd.y / 50 * h;
      const r = c.createRadialGradient(x, y, 0, x, y, 12); r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = r; c.fillRect(x - 12, y - 12, 24, 24);
      c.fillStyle = hex(C.marble); c.font = '24px "Libre Caslon Text", serif'; c.fillText(wd.w, x, y + 22);
    }
    c.fillStyle = hex(C.giltHi); c.font = 'italic 30px "Libre Caslon Text", serif';
    c.fillText('A hand-placed sketch, not a real model’s map', w / 2, h - 30);
  });
  chartTex.wrapS = THREE.RepeatWrapping; chartTex.repeat.x = -1; // read from inside the dome
  const chart = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 32, PHI0, PHIL, TH0, THL),
    new THREE.MeshBasicMaterial({ map: chartTex, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  chart.position.copy(SANCTUM); chart.visible = false; g.add(chart);
  const mark = flame(C.giltHi, 2.2); mark.visible = false; g.add(mark);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: C.giltHi, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false }));
  lines.visible = false; g.add(lines);

  const byWord = new Map(map.words.map((w) => [w.w, w]));
  const star = (t) => {
    if (!t.star) {
      const w = byWord.get(t.text);
      let hsh = 0; for (const ch of t.text) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
      t.star = w ? { u: w.x, v: w.y, known: true } : { u: 6 + (hsh % 88), v: 4 + ((hsh >> 8) % 40), known: false };
    }
    return t.star;
  };
  const near = (t, k = 4) => map.words.map((w) => ({ w, d: Math.hypot(w.x - star(t).u, w.y - star(t).v) })).filter((x) => x.w.w !== t.text).sort((a, b) => a.d - b.d).slice(0, k).map((x) => x.w);
  const face = (from, to) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(to, from, new THREE.Vector3(0, 1, 0)));

  /* ---------- Mirrors and beams ---------- */
  const mirror = new THREE.MeshStandardMaterial({ color: C.giltHi, metalness: 1, roughness: 0.08 });
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  const beams = Array.from({ length: 16 }, () => { const b = new THREE.Mesh(beamGeo, glow(C.giltHi, 0)); b.visible = false; g.add(b); return b; });
  const glints = Array.from({ length: 15 }, () => { const s = flame(C.giltHi, 0.001); g.add(s); return s; });
  const upV = new THREE.Vector3(0, 1, 0);
  const lay = (b, a, z, k) => {
    const d = new THREE.Vector3().subVectors(z, a), len = d.length();
    b.position.copy(a).addScaledVector(d, 0.5); b.quaternion.setFromUnitVectors(upV, d.normalize());
    b.scale.set(0.012 + 0.05 * k, len, 0.012 + 0.05 * k); b.material.opacity = 0.12 + 0.85 * k; b.visible = true;
  };
  const arcPos = (i, n) => { const a = n < 2 ? 0 : -0.85 + (1.7 * i) / (n - 1); return new THREE.Vector3(Math.sin(a) * 4.4, 3.2 + (i % 2) * 0.45, SANCTUM.z - Math.cos(a) * 4.4); };
  function weights(tiles, a) {
    const w = tiles.map((t, j) => (j === a ? 0.6 : Math.exp(-Math.hypot(star(t).u - star(tiles[a]).u, star(t).v - star(tiles[a]).v) / 14) + (Math.abs(j - a) === 1 ? 0.25 : 0)));
    const s = w.reduce((x, y) => x + y, 0) || 1;
    return w.map((x) => x / s);
  }
  let asker = -1, glintT = 0;
  function aim(a) {
    const tiles = S.temple.tiles; asker = a;
    const w = weights(tiles, a), top = Math.max(...w.filter((_, j) => j !== a)) || 1;
    beams.forEach((b) => { b.visible = false; }); glints.forEach((s) => s.scale.setScalar(0.001));
    const pa = tiles[a].m.position;
    lay(beams[0], new THREE.Vector3(0, SANCTUM.y + 24, SANCTUM.z), pa, 1);
    tiles.forEach((t, j) => {
      if (j === a) { t.face.emissiveIntensity = 0.55; return; }
      const k = w[j] / top;
      lay(beams[1 + (j % 15)], pa, t.m.position, k); t.face.emissiveIntensity = 0.05 + 0.7 * k;
      glints[j % 15].position.copy(t.m.position); glints[j % 15].userData.k = k;
    });
    glintT = 0;
    if (!calm()) emit('sparks', pa, 30);
    return w;
  }

  const run = {
    stars(c, instant) { chart.visible = true; tw.add(instant ? 0 : 4, (q) => { chart.material.opacity = 0.95 * ease(q); }); },
    fly(c, instant) {
      const tiles = S.temple.tiles, segs = [];
      tiles.forEach((t, i) => {
        const to = onDome(star(t).u, star(t).v, R - 1.2);
        S.moveTile(t, to, instant ? 0 : 3.5 + i * 0.18, { arc: 2, quat: face(to, EYE_STARS), scale: 5 });
        t.face.emissiveIntensity = 0.8;
        for (const w of near(t, 3)) segs.push(...to.toArray(), ...onDome(w.x, w.y, R - 0.3).toArray());
      });
      lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
      lines.geometry.setDrawRange(0, 0); lines.visible = true;
      const n = segs.length / 3;
      tw.add(instant ? 0 : 7, (q) => lines.geometry.setDrawRange(0, Math.floor(n * Math.max(0, (q - 0.4) / 0.6) / 2) * 2));
    },
    mirrors(c, instant) {
      const tiles = S.temple.tiles; mark.visible = false;
      tw.add(instant ? 0 : 3, (q) => { chart.material.opacity = 0.95 - 0.7 * ease(q); lines.material.opacity = 0.8 * (1 - q); });
      tiles.forEach((t, i) => {
        t.m.material = [mirror, mirror, mirror, mirror, t.face, mirror]; t.face.emissiveIntensity = 0.15;
        const to = arcPos(i, tiles.length);
        S.moveTile(t, to, instant ? 0 : 3.6 + i * 0.1, { arc: 1, quat: face(to, EYE_MIRRORS), scale: 1.8 });
      });
    },
    beams() { aim(Math.max(0, S.temple.tiles.findIndex((t) => /^(how|why|what|who|when|where|which|can|do|does|is|are)$/.test(t.text)))); },
    unbeam() { beams.forEach((b) => { b.visible = false; }); glints.forEach((s) => s.scale.setScalar(0.001)); lines.visible = false; },
  };

  return {
    run, aim, weights: (a) => weights(S.temple.tiles, a), star,
    neighbours: (t) => near(t).map((w) => w.w),
    get asker() { return asker; },
    showStar(t) { if (!t) { mark.visible = false; return; } mark.visible = true; mark.position.copy(onDome(star(t).u, star(t).v, R - 1.5)); },
    update(dt, t) {
      stars.rotation.y += calm() ? 0 : dt * 0.004;
      glintT += dt;
      for (const s of glints) if (s.userData.k) s.scale.setScalar(0.001 + (0.4 + 0.9 * s.userData.k) * (calm() ? 1 : 0.75 + 0.25 * Math.sin(glintT * 6 + s.position.x * 3)));
    },
  };
}
