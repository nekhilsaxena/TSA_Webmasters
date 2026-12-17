// The night over the temple: a starfield, a faint nebula, and the map of meaning high over the sanctum
// (a hand-placed sketch, and it says so): every word on it is a floating candle that drifts on the air,
// in a sea of unlabelled candles four times as wide, tall and deep. The camera flies up into it, the
// tiles fly up over their candles and draw constellations to their neighbours; then they swoop down
// to become a gallery of mirrors for attention.
import * as THREE from 'three';
import { canvasTex, hex, glow, flame, ease, settle, ramp, glowTex } from './kit.js';
import { SANCTUM } from './temple.js';
import { flyTile } from './wings.js';
import { buildMirrorHall } from './mirrors.js';

/** Where the camera hovers among the candles, and the middle of the word map in front of it. */
export const HOVER = new THREE.Vector3(0, 34, -44);
const MID = new THREE.Vector3(0, 36, -72), SPAN = new THREE.Vector3(62, 30, 20); // the word map: 62 wide, 30 tall, 20 deep
/** A chart point (u 0..100 across, v 0..50 down) in the sky, d -0.5..0.5 front to back. */
const inSky = (u, v, d = 0) => new THREE.Vector3((u / 100 - 0.5) * SPAN.x, (0.5 - v / 50) * SPAN.y, d * SPAN.z).add(MID);
const hash = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
const EYE_MIRRORS = new THREE.Vector3(0, 3.0, -42.5);
const NF = 3000; // the sea of candles around the map: four times its width, height and depth

export function buildSky(S) {
  const { scene, C, tw, calm, emit, map } = S;
  const g = new THREE.Group(); g.name = 'sky'; scene.add(g);
  const dome = new THREE.Group(); g.add(dome); // the map, its candles and lines: hidden while the camera is back in the theatre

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

  // shooting stars: a bright head and a fading tail, now and then while the map is up
  const meteors = [0, 1].map(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([...C.giltHi.clone().multiplyScalar(3).toArray(), 0, 0, 0]), 3));
    const tail = new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false }));
    const head = flame(C.giltHi, 1.6); tail.visible = head.visible = false; tail.frustumCulled = false; g.add(tail, head);
    return { tail, head, at: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 };
  });
  let nextMeteor = 2;

  /* ---------- The chart's cluster names and its disclaimer, hung in the air ---------- */
  const sign = (text, font, color, w, at) => {
    const tex = canvasTex(1024, 128, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; c.fillStyle = hex(color); c.fillText(text, 512, 64); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
    s.scale.set(w, w / 8, 1); s.position.copy(at); dome.add(s); return s;
  };
  const chart = new THREE.Group(); chart.visible = false; dome.add(chart);
  const signs = [...map.clusters.map((cl) => sign(cl.id, '700 64px Cinzel, serif', C.gold.clone().multiplyScalar(0.9), 12, inSky(cl.x, cl.y - 5, -0.5))),
    sign('A hand-placed sketch, not a real model’s map', 'italic 52px "Libre Caslon Text", serif', C.giltHi, 26, inSky(50, 56))];
  signs.forEach((s) => { dome.remove(s); chart.add(s); });
  const chartOpacity = (o) => signs.forEach((s) => { s.material.opacity = o; });
  const mark = flame(C.giltHi, 2.2); mark.visible = false; g.add(mark);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: C.giltHi.clone().multiplyScalar(4), transparent: true, opacity: 1, // overbright: WebGL lines are 1px, so the bloom gives them their glow
     blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false }));
  lines.visible = false; lines.frustumCulled = false; dome.add(lines);
  let pairs = [], reveal = 0;

  /* ---------- Floating candles: one for every word on the map, then the sea of them around it ---------- */
  const NW = map.words.length, NC = NW + NF, COLS = 8, ROWS = Math.ceil(NW / COLS), CW = 256, CH = 48;
  const bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.19, 1.2, 8).translate(0, -0.72, 0),
    new THREE.MeshStandardMaterial({ color: C.marble, roughness: 0.5, emissive: C.lamp, emissiveIntensity: 0.3 }), NC);
  bodies.frustumCulled = false; dome.add(bodies);
  const fp = new Float32Array(NC * 3), fc = new Float32Array(NC * 3), fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
  const flames = new THREE.Points(fg, new THREE.PointsMaterial({ size: 1.5, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  flames.frustumCulled = false; dome.add(flames);
  const atlas = canvasTex(CW * COLS, CH * ROWS, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '30px "Libre Caslon Text", serif'; c.fillStyle = hex(C.marble);
    map.words.forEach((w, i) => c.fillText(w.w, (i % COLS + 0.5) * CW, (Math.floor(i / COLS) + 0.5) * CH));
  });
  const candles = map.words.map((w, i) => {
    const tex = atlas.clone(); tex.repeat.set(1 / COLS, 1 / ROWS); tex.offset.set((i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
    label.scale.set(5.3, 1, 1); label.visible = false; dome.add(label);
    return { home: inSky(w.x, w.y, hash(i) - 0.5), at: new THREE.Vector3(), o: new THREE.Vector3(), v: new THREE.Vector3(), seed: Math.random() * 60, wake: 0.4 + (w.x / 100) * 3 + Math.random() * 0.5, lit: 0, flare: 0, word: false, label, b: 1 };
  });
  for (let i = 0; candles.length < NC; i++) { // 4x the map in every direction, clear of the camera's climb and the temple below
    const p = new THREE.Vector3((hash(i * 3 + 1) - 0.5) * 4 * SPAN.x, (hash(i * 3 + 2) - 0.5) * 4 * SPAN.y, (hash(i * 3 + 3) - 0.5) * 4 * SPAN.z).add(MID);
    p.z += SPAN.z * 1.2; // the sea reaches forward round the camera, not only behind the map
    if (p.y < 16 || Math.hypot(p.x - HOVER.x, p.z - HOVER.z) < 5) continue;
    candles.push({ home: p, at: new THREE.Vector3(), o: new THREE.Vector3(), v: new THREE.Vector3(), seed: Math.random() * 60, wake: 0.6 + (p.x / (4 * SPAN.x) + 0.5) * 3.4 + Math.random() * 0.8, lit: 0, flare: 0, word: false, label: null, b: 0.45 + 0.55 * hash(i + 999) });
  }
  const candleOf = new Map(map.words.map((w, i) => [w.w, i]));
  let candlesOn = false, dim = 1, sky = 0, lastT = null;
  const rayO = new THREE.Vector3(), rayD = new THREE.Vector3(), wv = new THREE.Vector3(), push = new THREE.Vector3();
  const cq = new THREE.Quaternion(), ce = new THREE.Euler(), cs = new THREE.Vector3(), cm = new THREE.Matrix4();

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
  const hall = buildMirrorHall(S, g, SANCTUM);
  mirror.envMap = hall.env; mirror.envMapIntensity = 1.4; mirror.roughness = 0.04; // the tiles turned to mirrors reflect the hall too
  const beams = Array.from({ length: 1 }, () => { const b = new THREE.Mesh(beamGeo, glow(C.giltHi, 0)); b.visible = false; g.add(b); return b; });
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
    // the asker's light ricochets round the hall's mirrors; each word lights only when its beam arrives
    const routes = [];
    tiles.forEach((t, j) => {
      if (j === a) { t.face.emissiveIntensity = 0.55; return; }
      const k = w[j] / top; t.face.emissiveIntensity = 0.05; glints[j % 15].userData.k = 0;
      routes.push({ to: t.m.position, k, arrive: () => { t.face.emissiveIntensity = 0.05 + 0.7 * k; glints[j % 15].position.copy(t.m.position); glints[j % 15].userData.k = k; if (!calm()) emit('sparks', t.m.position, 10, 0.3); } });
    });
    hall.fire(pa, routes, a);
    glintT = 0;
    if (!calm()) emit('sparks', pa, 30);
    return w;
  }

  const run = {
    /** The candles light in a wave across the sky, each one bobbing as it catches. */
    stars(c, instant) {
      chart.visible = true; candlesOn = true; candles.forEach((k) => { if (k.label) k.label.visible = true; });
      tw.add(instant ? 0 : 4, (q) => chartOpacity(0.95 * ease(q)));
      sky = instant ? 99 : 0; // update() counts it up
    },
    fly(c, instant) {
      const tiles = S.temple.tiles; pairs = [];
      tiles.forEach((t, i) => {
        const k = candleOf.get(t.text), to = (k != null ? candles[k].home.clone() : inSky(star(t).u, star(t).v)).add(new THREE.Vector3(0, 2.4, 0)); // hovering just over its candle
        if (k != null) candles[k].word = true;
        // up off the floor, once round the sanctum on a rising spiral, then the long climb to its word
        const a = (i / tiles.length) * Math.PI * 2 + 0.6, r = 5 + (i % 3);
        const via = [t.m.position.clone().add(new THREE.Vector3(0, 1.6, 0.6)),
          new THREE.Vector3(Math.cos(a) * r, SANCTUM.y + 4 + i * 0.3, SANCTUM.z + Math.sin(a) * r),
          new THREE.Vector3(Math.cos(a + 2.2) * r * 1.4, SANCTUM.y + 11 + i * 0.4, SANCTUM.z + Math.sin(a + 2.2) * r * 1.4)];
        flyTile(S, t, to, instant ? 0 : 4.4 + i * 0.26, { via, quat: face(to, HOVER), scale: 4, hover: true, onLand: () => { if (k != null) candles[k].flare = 1; } });
        t.face.emissiveIntensity = 0.8;
        for (const w of near(t, 3)) pairs.push([t, candles[candleOf.get(w.w)]]);
      });
      lines.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pairs.length * 6), 3));
      reveal = 0; lines.visible = true; lines.material.opacity = 1;
      tw.add(instant ? 0 : 9, (q) => { reveal = Math.max(0, (q - 0.5) / 0.5); });
    },
    mirrors(c, instant) {
      const tiles = S.temple.tiles; mark.visible = false;
      tw.add(instant ? 0 : 3, (q) => { chartOpacity(0.95 - 0.7 * ease(q)); lines.material.opacity = 1 - q; dim = 1 - 0.6 * ease(q); });
      hall.drop(instant);
      tiles.forEach((t, i) => {
        t.m.material = [mirror, mirror, mirror, mirror, t.face, mirror]; t.face.emissiveIntensity = 0.15;
        // a dive from the sky that pulls out level at the camera, then a turn into its place on the arc
        const to = arcPos(i, tiles.length), side = to.x >= 0 ? 1 : -1;
        const via = [t.m.position.clone().add(new THREE.Vector3(side * 3, -8, 4)), new THREE.Vector3(side * 5.5, 4.2 + (i % 3) * 0.6, EYE_MIRRORS.z - 1.5)];
        flyTile(S, t, to, instant ? 0 : 3.4 + i * 0.14, { via, quat: face(to, EYE_MIRRORS), scale: 1.8 });
      });
    },
    beams() { aim(Math.max(0, S.temple.tiles.findIndex((t) => /^(how|why|what|who|when|where|which|can|do|does|is|are)$/.test(t.text)))); },
    unbeam(c, instant) { beams.forEach((b) => { b.visible = false; }); glints.forEach((s) => s.scale.setScalar(0.001)); lines.visible = false; hall.lift(instant); },
  };

  return {
    run, aim, weights: (a) => weights(S.temple.tiles, a), star,
    neighbours: (t) => near(t).map((w) => w.w),
    get asker() { return asker; },
    showStar(t) { if (!t) { mark.visible = false; return; } mark.visible = true; const k = candleOf.get(t.text); mark.position.copy(k != null ? candles[k].at : inSky(star(t).u, star(t).v)); },
    update(dt, t) {
      stars.rotation.y += calm() ? 0 : dt * 0.004;
      dome.visible = S.camera.position.z < -20;
      nextMeteor -= dt;
      if (nextMeteor <= 0 && dome.visible && candlesOn && !calm()) {
        nextMeteor = 1.8 + Math.random() * 3.5;
        const m = meteors.find((x) => x.life <= 0);
        if (m) {
          const a = Math.PI * (1.15 + Math.random() * 0.7), side = Math.random() < 0.5 ? -1 : 1;
          m.at.set(Math.cos(a) * 70, 55 + Math.random() * 25, SANCTUM.z + Math.sin(a) * 70);
          m.v.set(side * (40 + Math.random() * 30), -(18 + Math.random() * 14), (Math.random() - 0.5) * 30); m.life = 0.9;
        }
      }
      for (const m of meteors) {
        m.tail.visible = m.head.visible = m.life > 0 && dome.visible;
        if (m.life <= 0) continue;
        m.life -= dt; m.at.addScaledVector(m.v, dt);
        const fade = Math.min(1, m.life * 3, (0.9 - m.life) * 6);
        const tp = m.tail.geometry.attributes.position;
        tp.setXYZ(0, m.at.x, m.at.y, m.at.z); tp.setXYZ(1, m.at.x - m.v.x * 0.3, m.at.y - m.v.y * 0.3, m.at.z - m.v.z * 0.3); tp.needsUpdate = true;
        m.tail.material.opacity = fade; m.head.position.copy(m.at); m.head.material.opacity = fade;
      }
      if (candlesOn) sky += dt;
      if (candlesOn && !S.seeking()) { // a seek only needs the clock; the next frame places the candles
        const still = calm(), rdt = Math.min(0.05, Math.max(0, t - (lastT ?? t))), P = S.pointer;
        // the pointer warps the air: candles within a cone round it are pushed out to its edge, and spring back when it moves on
        const warp = P?.on && !still && dome.visible;
        if (warp) { rayO.copy(S.camera.position); rayD.set(P.x, P.y, 0.5).unproject(S.camera).sub(rayO).normalize(); }
        candles.forEach((k, i) => {
          k.lit = still || sky >= 99 ? 1 : ramp(sky, k.wake, k.wake + 0.7); k.flare *= Math.exp(-dt * 2);
          const s = k.lit > 0 ? (still ? 1 : settle(k.lit, 11)) : 0, ts = sky + k.seed;
          // drifting on the warm air: slow wander, a little sway
          k.at.copy(k.home);
          if (!still) { k.at.x += Math.sin(ts * 0.31) * 0.7; k.at.y += Math.sin(ts * 0.47 + 1) * 0.5; k.at.z += Math.cos(ts * 0.27) * 0.7; }
          push.set(0, 0, 0);
          if (warp) {
            wv.subVectors(k.at, rayO); const along = wv.dot(rayD);
            if (along > 0) { wv.addScaledVector(rayD, -along); const d = wv.length(), R = 0.14 * along; if (d < R) push.copy(wv).multiplyScalar(((R - d) * 0.95) / Math.max(d, 0.05)); }
          }
          if (push.lengthSq() || k.o.lengthSq() > 1e-6 || k.v.lengthSq() > 1e-6) { // a stiff, slightly bouncy spring toward the pushed place (or home)
            k.v.addScaledVector(push.sub(k.o), 70 * rdt).multiplyScalar(Math.exp(-9 * rdt)); k.o.addScaledVector(k.v, rdt); k.at.add(k.o);
          }
          ce.set(still ? 0 : Math.sin(ts * 0.6) * 0.09 + k.v.z * 0.03, 0, still ? 0 : Math.cos(ts * 0.53) * 0.09 - k.v.x * 0.03); // and leans away as it is shoved
          bodies.setMatrixAt(i, cm.compose(k.at, cq.setFromEuler(ce), cs.setScalar(Math.max(1e-3, s))));
          const fl = (still ? 1 : 0.8 + 0.2 * Math.sin(ts * 11) * Math.sin(ts * 6.3)) * k.lit * dim * k.b * (1 + 1.5 * k.flare);
          fp.set([k.at.x, k.at.y + 0.08, k.at.z], i * 3); fc.set([fl * 1.3, fl * 1.05, fl * 0.6], i * 3);
          if (k.label) { k.label.position.set(k.at.x, k.at.y - 1.9, k.at.z); k.label.material.opacity = k.word ? 0 : 0.9 * k.lit * dim; }
        });
        bodies.instanceMatrix.needsUpdate = true; fg.attributes.position.needsUpdate = true; fg.attributes.color.needsUpdate = true; lastT = t;
      }
      if (lines.visible && pairs.length) {
        const a = lines.geometry.attributes.position;
        pairs.forEach(([tl, k], j) => { a.setXYZ(j * 2, tl.m.position.x, tl.m.position.y, tl.m.position.z); a.setXYZ(j * 2 + 1, k.at.x, k.at.y, k.at.z); });
        a.needsUpdate = true; lines.geometry.setDrawRange(0, Math.floor(pairs.length * reveal) * 2);
      }
      hall.update(dt, t);
      glintT += dt;
      for (const s of glints) if (s.userData.k) s.scale.setScalar(0.001 + (0.4 + 0.9 * s.userData.k) * (calm() ? 1 : 0.75 + 0.25 * Math.sin(glintT * 6 + s.position.x * 3)));
    },
  };
}
