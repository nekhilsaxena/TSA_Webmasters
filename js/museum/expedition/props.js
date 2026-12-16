// The Expedition's stagecraft, part two: the token tiles, the star map on Wing I's ceiling, the mirrors
// and their beams, the stone rings of the descent, the golden idols, the floor plates and the stone sphere.
// Everything in the Wing I hall sits in a group set to that hall's frame, so its numbers are hall metres.
import * as THREE from 'three';
import { WINGS } from '../layout.js';
import { createTweens, ease } from './fx.js';

const hex = (c) => `#${c.getHexString()}`;
const MAP = { w: 12, d: 6, y: 7.25, z: -16 };             // the star chart on the ceiling (hall metres)
const chartToHall = (u, v) => new THREE.Vector3((u / 100 - 0.5) * MAP.w, MAP.y, MAP.z - MAP.d / 2 + (v / 50) * MAP.d);

export function createProps(scene, camera, { calm, tokens, map, C, fx }) {
  const hall = new THREE.Group();
  hall.position.copy(WINGS[1].pos); hall.rotation.y = WINGS[1].ry;
  scene.add(hall);
  const world = new THREE.Group(); scene.add(world);
  const tw = createTweens(calm), always = createTweens(() => false);
  const glowBasic = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });

  /* ---------- Token tiles ---------- */
  const tileGeo = new THREE.BoxGeometry(0.4, 0.25, 0.05);
  const edge = new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.8 });
  const mirror = new THREE.MeshStandardMaterial({ color: C.bright, roughness: 0.12, metalness: 1 });
  const tiles = tokens.map((tk, i) => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: C.bright, emissiveIntensity: 0 });
    const m = new THREE.Mesh(tileGeo, [edge, edge, edge, edge, face, edge]);
    m.visible = false; world.add(m);
    const t = { ...tk, i, m, cv, tex, face, stamped: false, star: null };
    draw(t); return t;
  });
  function draw(t) {
    const g = t.cv.getContext('2d');
    g.fillStyle = hex(C.marble); g.fillRect(0, 0, 256, 160);
    g.strokeStyle = hex(C.gold); g.lineWidth = 6; g.strokeRect(6, 6, 244, 148);
    g.fillStyle = hex(C.ink); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${t.text.length > 7 ? 34 : 46}px Cinzel, serif`; g.fillText(t.text, 128, t.stamped ? 62 : 80);
    if (t.stamped) { g.fillStyle = hex(C.gold.clone().multiplyScalar(0.7)); g.font = '600 30px "Libre Franklin", sans-serif'; g.fillText(String(t.id), 128, 120); }
    t.tex.needsUpdate = true;
  }
  const move = (t, to, len, { arc = 0, spin = null, grav = false } = {}) => {
    const from = t.m.position.clone(), q0 = t.m.quaternion.clone();
    tw.add(len, (p) => {
      const e = grav ? p * p : ease(p);
      t.m.position.lerpVectors(from, to, e); t.m.position.y += Math.sin(Math.PI * p) * arc;
      if (spin) t.m.quaternion.slerpQuaternions(q0, spin, ease(p));
    });
  };
  const toWorld = (v) => hall.localToWorld(v.clone());
  const down = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)); // face the floor, read from below
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

  /* ---------- Star map ---------- */
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
  const g = cv.getContext('2d');
  g.fillStyle = hex(C.walnut.clone().multiplyScalar(0.5)); g.fillRect(0, 0, 2048, 1024);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 30px Cinzel, serif'; g.fillStyle = hex(C.gold.clone().multiplyScalar(0.55));
  for (const cl of map.clusters) g.fillText(cl.id, cl.x / 100 * 2048, cl.y / 50 * 1024 - 54);
  for (const w of map.words) {
    const x = w.x / 100 * 2048, y = w.y / 50 * 1024;
    g.fillStyle = hex(C.bright); g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = hex(C.marble); g.font = '22px "Libre Caslon Text", serif'; g.fillText(w.w, x, y + 18);
  }
  g.fillStyle = hex(C.gold); g.font = 'italic 28px "Libre Caslon Text", serif';
  g.fillText('A hand-placed sketch, not a real model’s map', 1024, 1000);
  const chartTex = new THREE.CanvasTexture(cv); chartTex.colorSpace = THREE.SRGBColorSpace; chartTex.anisotropy = 8;
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(MAP.w, MAP.d).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: chartTex, transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  chart.position.set(0, MAP.y + 0.02, MAP.z); chart.visible = false; hall.add(chart);
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 32).rotateX(Math.PI / 2), glowBasic(C.bright, 0.9));
  mark.visible = false; hall.add(mark);
  // Where each token sits on the chart: its own word, or a spot by its letters (and it says so)
  const byWord = new Map(map.words.map((w) => [w.w, w]));
  for (const t of tiles) {
    const w = byWord.get(t.text);
    let h = 0; for (const ch of t.text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    t.star = w ? { u: w.x, v: w.y, known: true } : { u: 6 + (h % 88), v: 4 + ((h >> 8) % 42), known: false };
  }
  function neighbours(t, k = 4) {
    return map.words.map((w) => ({ w: w.w, d: Math.hypot(w.x - t.star.u, w.y - t.star.v) }))
      .filter((x) => x.w !== t.text).sort((a, b) => a.d - b.d).slice(0, k).map((x) => x.w);
  }

  /* ---------- Beams between mirrors ---------- */
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  const beams = Array.from({ length: 16 }, () => { const b = new THREE.Mesh(beamGeo, glowBasic(C.bright, 0)); b.visible = false; hall.add(b); return b; });
  const up = new THREE.Vector3(0, 1, 0);
  function lay(b, a, z, k) {
    const d = new THREE.Vector3().subVectors(z, a), len = d.length();
    b.position.copy(a).addScaledVector(d, 0.5); b.quaternion.setFromUnitVectors(up, d.normalize());
    b.scale.set(0.006 + 0.03 * k, len, 0.006 + 0.03 * k); b.material.opacity = 0.15 + 0.8 * k; b.visible = true;
  }
  const rowPos = (i) => new THREE.Vector3(tiles.length < 2 ? 0 : -3 + (6 * i) / (tiles.length - 1), 2.0 + (i % 2) * 0.3, -13);
  function weights(a) {
    const w = tiles.map((t, j) => (j === a ? 0.6 : Math.exp(-Math.hypot(t.star.u - tiles[a].star.u, t.star.v - tiles[a].star.v) / 14) + (Math.abs(j - a) === 1 ? 0.25 : 0)));
    const s = w.reduce((x, y) => x + y, 0) || 1;
    return w.map((x) => x / s);
  }
  let asker = -1;
  function aim(a) {
    asker = a;
    const w = weights(a), top = Math.max(...w);
    beams.forEach((b) => { b.visible = false; });
    lay(beams[0], new THREE.Vector3(0, 4.2, -4.6), rowPos(a), 1);
    tiles.forEach((t, j) => { if (j !== a) lay(beams[1 + (j % 15)], rowPos(a), rowPos(j), w[j] / top); t.face.emissiveIntensity = 0.05 + 0.6 * (w[j] / top); });
    return w;
  }

  /* ---------- Descent rings, idols, plates, sphere ---------- */
  const rings = Array.from({ length: 6 }, (_, k) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.09, 10, 56).rotateX(Math.PI / 2), glowBasic(C.wings[k % 5], 0.85));
    r.visible = false; r.position.set(0, 0, -24); hall.add(r); return { r, y: 0, on: false };
  });
  let ringsOn = false;
  const idolMat = new THREE.MeshStandardMaterial({ color: C.gold, metalness: 0.6, roughness: 0.3, emissive: C.gold, emissiveIntensity: 0.7 });
  const baseMat = new THREE.MeshStandardMaterial({ color: C.walnut, roughness: 0.6 });
  const idols = [0, 1, 2, 3, 4].map((k) => {
    const x = -2.4 + k * 1.2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), baseMat); base.position.set(x, -0.31, -30);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1, 20), idolMat); body.position.set(x, 0.6, -30);
    const lc = document.createElement('canvas'); lc.width = 256; lc.height = 128;
    const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: lt, transparent: true, depthWrite: false, toneMapped: false }));
    label.scale.set(0.9, 0.45, 1);
    hall.add(base, body, label); base.visible = body.visible = label.visible = false;
    return { base, body, label, lc, lt, h: 0.2, want: 0.2, word: '' };
  });
  const plates = [-1.5, -0.5, 0.5, 1.5].map((x) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.95), baseMat); p.position.set(x, 0.0, -27); p.visible = false; hall.add(p); return p; });
  const vc = document.createElement('canvas'); vc.width = 512; vc.height = 256;
  const vg = vc.getContext('2d'); vg.fillStyle = hex(C.marble); vg.fillRect(0, 0, 512, 256);
  vg.strokeStyle = hex(C.deep.clone().multiplyScalar(0.8)); vg.lineWidth = 2;
  for (let k = 0; k < 18; k++) { vg.beginPath(); let x = Math.random() * 512, y = Math.random() * 256; vg.moveTo(x, y); for (let s = 0; s < 8; s++) { x += 30 + Math.random() * 30; y += (Math.random() - 0.5) * 40; vg.lineTo(x, y); } vg.stroke(); }
  const sphereTex = new THREE.CanvasTexture(vc); sphereTex.colorSpace = THREE.SRGBColorSpace; sphereTex.wrapS = THREE.RepeatWrapping;
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.1, 48, 32), new THREE.MeshStandardMaterial({ map: sphereTex, roughness: 0.3, metalness: 0.05 }));
  sphere.visible = false; world.add(sphere);

  const run = {
    shatter(c, instant) {
      const n = tiles.length, T = fx.tablet;
      T.updateMatrixWorld();
      fx.setCracks(tiles.slice(1).map((t, i) => { const x = 60 + ((i + 1) / n) * 904; return [[x, 30], [x + 18, 200], [x - 14, 380], [x + 10, 610]]; }));
      tiles.forEach((t, i) => {
        t.m.visible = true; t.stamped = false; draw(t);
        t.m.position.copy(T.localToWorld(new THREE.Vector3(-0.38 + (0.76 * (i + 0.5)) / n, 0, 0.05)));
        t.m.quaternion.copy(T.quaternion);
        const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, n - 1));
        move(t, new THREE.Vector3(Math.cos(a) * 1.7 * -1 + 0.35, 0.03, 1.55 + Math.sin(a) * 0.55), instant ? 0 : 1.4 + i * 0.05, { grav: true, spin: flat });
      });
      fx.hideTablet();
    },
    stamp(c, instant) { tiles.forEach((t, i) => tw.add(instant ? 0 : 0.09 * i + 0.01, (p) => { if (p >= 1 && !t.stamped) { t.stamped = true; draw(t); } })); },
    rise(c, instant) { tiles.forEach((t, i) => { t.m.visible = true; move(t, toWorld(new THREE.Vector3(-2 + (i % 5), 4.5 + (i % 3) * 0.4, -6 - (i % 4))), instant ? 0 : 5 + i * 0.1, { arc: 1 }); }); },
    stars(c, instant) { chart.visible = true; tw.add(instant ? 0 : 2.4, (p) => { chart.material.opacity = ease(p); }); },
    fly(c, instant) {
      tiles.forEach((t, i) => move(t, toWorld(chartToHall(t.star.u, t.star.v).setY(MAP.y - 0.12)), instant ? 0 : 3 + i * 0.15,
        { arc: 0.3, spin: down }));
    },
    mirrors(c, instant) {
      mark.visible = false;
      tw.add(instant ? 0 : 3, (p) => { chart.material.opacity = 1 - ease(p); if (p >= 1) chart.visible = false; });
      const q = hall.quaternion.clone();
      tiles.forEach((t, i) => { t.m.material[0] = t.m.material[1] = t.m.material[2] = t.m.material[3] = t.m.material[5] = mirror; move(t, toWorld(rowPos(i)), instant ? 0 : 3.2 + i * 0.08, { arc: 0.5, spin: q }); });
    },
    beams(c) { aim(Math.max(0, tiles.findIndex((t) => /^(how|why|what|who|when|where|which|can|do|does|is|are)$/.test(t.text)))); },
    gather(c, instant) {
      beams.forEach((b) => { b.visible = false; });
      tiles.forEach((t, i) => move(t, camera.position.clone().add(new THREE.Vector3(0, -0.3, 0)), instant ? 0 : 1.6 + i * 0.04, { arc: 0.4 }));
      tw.add(instant ? 0 : 2.4, (p) => { if (p >= 1) tiles.forEach((t) => { t.m.visible = false; }); });
    },
    rings(c, instant) { ringsOn = true; rings.forEach((r, k) => { r.r.visible = true; r.y = calm() || instant ? 0.4 + k * 0.8 : k; r.r.position.y = r.y; r.r.material.opacity = 0.85; }); },
    layer(c) { fx.setGlow(C.wings[(c.n - 1) % 5], 0.7); rings[(c.n - 1) % 6].r.scale.setScalar(1.08); },
    ringsOut(c, instant) { tw.add(instant ? 0 : 2, (p) => rings.forEach((r) => { r.r.material.opacity = 0.85 * (1 - p); if (p >= 1) r.r.visible = false; })); ringsOn = false; fx.setGlow(C.gold, 0.25); },
    idols(c, instant) {
      fx.hideTablet();
      idols.forEach((d, k) => { d.base.visible = d.body.visible = d.label.visible = true; tw.add(instant ? 0 : 1.6 + k * 0.2, (p) => { d.base.position.y = -0.31 + 0.61 * ease(p); }); });
    },
    plates(c, instant) { plates.forEach((p) => { p.visible = true; }); tw.add(instant ? 0 : 0.35, (p) => plates.forEach((pl) => { pl.position.y = -0.05 * p; })); },
    sphere(c, instant) {
      sphere.visible = true;
      const a = c.from3, b = c.to3, axis = new THREE.Vector3().crossVectors(up, new THREE.Vector3().subVectors(b, a)).normalize();
      const len = a.distanceTo(b);
      // The stone keeps rolling in calm mode: it is the story's clock. Only the camera cuts.
      always.add(instant ? 0 : c.dur, (p) => {
        sphere.position.lerpVectors(a, b, p);
        sphere.quaternion.setFromAxisAngle(axis, (len * p) / 1.1);
        if (!instant && p < 1 && Math.random() < 0.15) fx.emit('dust', sphere.position.clone().setY(0.1), 3);
      });
    },
    land() {
      sphere.visible = false; plates.forEach((p) => { p.visible = false; }); idols.forEach((d) => { d.base.visible = d.body.visible = d.label.visible = false; });
      tiles.forEach((t) => { t.m.visible = false; }); rings.forEach((r) => { r.r.visible = false; }); chart.visible = false; beams.forEach((b) => { b.visible = false; });
    },
  };

  return {
    run, tiles, aim, weights, neighbours,
    get asker() { return asker; },
    /** Light one token's star (the star map beat). */
    showStar(t) { if (!t) { mark.visible = false; return; } mark.visible = true; mark.position.copy(chartToHall(t.star.u, t.star.v)).setY(MAP.y - 0.05); },
    setIdols(cands) {
      cands.forEach((c, k) => {
        const d = idols[k]; d.want = 0.12 + 2.1 * c.p;
        if (d.word !== `${c.word}|${Math.round(c.p * 100)}`) {
          d.word = `${c.word}|${Math.round(c.p * 100)}`;
          const lg = d.lc.getContext('2d'); lg.clearRect(0, 0, 256, 128);
          lg.textAlign = 'center'; lg.fillStyle = hex(C.bright); lg.font = '700 44px Cinzel, serif'; lg.fillText(c.word, 128, 54);
          lg.fillStyle = hex(C.marble); lg.font = '30px "Libre Franklin", sans-serif'; lg.fillText(`${Math.round(c.p * 100)}%`, 128, 104);
          d.lt.needsUpdate = true;
        }
      });
    },
    takeIdol(k) {
      const d = idols[k];
      idols.forEach((o, j) => { if (j !== k) tw.add(1.2, (p) => { o.base.position.y = 0.3 - 0.6 * ease(p); }); });
      const y0 = d.body.position.y;
      tw.add(1.4, (p) => { d.body.position.y = y0 + 1.2 * ease(p); d.body.rotation.y = p * 4; });
      fx.emit('sparks', toWorld(d.body.position), 40);
    },
    update(dt) {
      tw.update(dt); always.update(dt);
      for (const d of idols) {
        if (!d.body.visible) continue;
        d.h += (d.want - d.h) * (calm() ? 1 : 1 - Math.exp(-dt * 6));
        d.body.scale.y = d.h;
        if (d.base.position.y > 0) { d.body.position.y = d.base.position.y + 0.3 + d.h / 2; d.label.position.set(d.base.position.x, d.body.position.y + d.h / 2 + 0.35, -30); }
      }
      // chambers rise out of the floor past the sinking tablet, so the eye reads a descent
      if (ringsOn && !calm()) for (const r of rings) { r.y += dt * 0.9; if (r.y > 5) r.y -= 6; r.r.position.y = Math.max(0, r.y); r.r.material.opacity = 0.85 * Math.max(0, Math.min(1, r.y / 0.4, (5 - r.y) / 1.2)); }
    },
    finish() { tw.finish(); always.finish(); },
    dispose() {
      scene.remove(hall, world);
      [hall, world].forEach((gr) => gr.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); }));
    },
  };
}
