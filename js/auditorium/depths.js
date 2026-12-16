// Under the sanctum: the shaft of layers (the altar's lift sinks past glowing rings), the idol chamber
// at the bottom (golden candidates for the next word, and a temperature lever), and the trap corridor
// where a stone sphere chases the camera. Chamber floor: y = -62, centre (0, -62, -50).
import * as THREE from 'three';
import { canvasTex, hex, glow, glowTex, flame, ease, easeIn, settle, rate } from './kit.js';
import { SANCTUM } from './temple.js';
import { springs } from './touch.js';

export const FLOOR = -62;
const C0 = new THREE.Vector3(0, FLOOR, -50);
const ALCOVE = -8.4;
const LIFT_H = 0.32; // the lift's disc hangs 0.3 below its origin (temple.js): it lands on the chamber floor, not sunk into it

export function buildDepths(S) {
  const { scene, C, M, tw, calm, emit, camera } = S;
  const g = new THREE.Group(); g.name = 'depths'; scene.add(g);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const inside = new THREE.MeshStandardMaterial({ map: M.stone.map, roughness: 0.95, side: THREE.BackSide, color: C.deep.clone().multiplyScalar(0.7) });

  /* ---------- The shaft and its layers ---------- */
  add(new THREE.CylinderGeometry(3, 3, SANCTUM.y - FLOOR - 11, 40, 1, true), inside, 0, (SANCTUM.y + FLOOR + 11) / 2, SANCTUM.z); // down to the chamber's ceiling
  const rings = [];
  for (let n = 1; n <= 6; n++) {
    const y = SANCTUM.y - 2 - n * 9;
    const r = add(new THREE.TorusGeometry(2.85, 0.1, 8, 64).rotateX(Math.PI / 2), glow(C.wings[(n - 1) % 5].clone().lerp(C.giltHi, 0.3).multiplyScalar(2.5), 0.5), 0, y, SANCTUM.z);
    const label = canvasTex(512, 128, (c, w, h) => { c.fillStyle = hex(C.giltHi); c.font = '700 64px Cinzel, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`Layer ${n}`, w / 2, h / 2); });
    const sign = add(new THREE.PlaneGeometry(2, 0.5), new THREE.MeshBasicMaterial({ map: label, transparent: true, toneMapped: false }), 0, y + 0.6, SANCTUM.z - 2.95);
    rings.push({ r, sign, y, n });
  }
  const SL = 70, sp = new Float32Array(SL * 6);
  const speed = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)),
    new THREE.LineBasicMaterial({ color: C.giltHi, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, toneMapped: false }));
  speed.frustumCulled = false; speed.visible = false; g.add(speed);
  const streaks = Array.from({ length: SL }, () => ({ a: Math.random() * Math.PI * 2, r: 1.6 + Math.random() * 1.2, y: Math.random() * 12 - 6, len: 0.6 + Math.random() * 1.6 }));

  // shafts of light falling from the open dome, slowly turning, and crystals in the walls that twinkle as you pass
  const TOP = SANCTUM.y, BOT = FLOOR + 11, SH = TOP - BOT;
  const beams = new THREE.Group(); beams.position.set(0, (TOP + BOT) / 2, SANCTUM.z); beams.visible = false; g.add(beams);
  const beamMats = [0, 1, 2, 3, 4].map((k) => {
    const m = glow(C.giltHi.clone().lerp(C.wings[k], 0.25), 0); m.depthWrite = false;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4 + k * 0.08, 1.3 + k * 0.18, SH, 16, 1, true), m);
    const a = k * 1.26; b.position.set(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1); b.rotation.set(Math.sin(a) * 0.05, 0, Math.cos(a) * 0.05); beams.add(b);
    return m;
  });
  let beamOn = 0;
  const NX = 1400, xp = new Float32Array(NX * 3), xc = new Float32Array(NX * 3), xBase = [], xSeed = [];
  for (let i = 0; i < NX; i++) {
    const a = Math.random() * Math.PI * 2;
    xp.set([Math.cos(a) * 2.9, BOT + Math.random() * SH, SANCTUM.z + Math.sin(a) * 2.9], i * 3);
    xBase.push(Math.random() < 0.6 ? C.giltHi : C.wings[(Math.random() * 5) | 0]); xSeed.push([Math.random() * 9, 1.5 + Math.random() * 3]);
  }
  const xg = new THREE.BufferGeometry(); xg.setAttribute('position', new THREE.BufferAttribute(xp, 3)); xg.setAttribute('color', new THREE.BufferAttribute(xc, 3));
  const crystals = new THREE.Points(xg, new THREE.PointsMaterial({ size: 0.34, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  crystals.frustumCulled = false; g.add(crystals);

  /* ---------- The idol chamber ---------- */
  add(new THREE.CylinderGeometry(12, 12, 11, 48, 1, true, 0.1 * Math.PI, 1.8 * Math.PI), inside, C0.x, FLOOR + 5.5, C0.z); // open toward the corridor
  add(new THREE.BoxGeometry(7.6, 4.7, 1), M.stone, 0, FLOOR + 8.65, C0.z + 11.6);
  add(new THREE.RingGeometry(3, 12, 48).rotateX(Math.PI / 2), inside, C0.x, FLOOR + 11, C0.z);
  add(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), M.stone, C0.x, FLOOR, C0.z);
  const chamberLight = new THREE.PointLight(C.lamp, 0, 26, 1.3); chamberLight.position.set(0, FLOOR + 7, C0.z - 3); g.add(chamberLight);
  // shafts of light slanting in from cracks in the chamber's ceiling, one onto each idol and two wide ones through the middle
  const rays = [];
  for (let k = 0; k < 7; k++) {
    const a = k < 5 ? -0.9 + k * 0.45 : (k - 5) * 2.2 + 0.4, r = k < 5 ? 6 : 2.5, top = new THREE.Vector3(Math.sin(a) * (r + 2.5), FLOOR + 11, C0.z - Math.cos(a) * (r + 2.5));
    const foot = new THREE.Vector3(Math.sin(a) * r, FLOOR, C0.z - Math.cos(a) * r), d = top.clone().sub(foot);
    const m = glow(C.giltHi.clone().lerp(C.wings[k % 5], 0.2), 0);
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.35 + (k >= 5) * 0.4, 1.1 + (k >= 5) * 0.9, d.length(), 16, 1, true), m);
    ray.position.copy(foot).addScaledVector(d, 0.5); ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    ray.visible = false; g.add(ray); rays.push({ ray, m, seed: k * 1.9 });
  }
  let chamberOn = 0;
  const idolLight = new THREE.SpotLight(C.giltHi, 0, 22, 0.55, 0.6, 1); idolLight.position.set(0, FLOOR + 10, C0.z + 2); idolLight.target.position.set(0, FLOOR, C0.z - 6); g.add(idolLight, idolLight.target);
  // A golden figure, turned on a lathe: base, waist, shoulders, head
  const prof = [[0, 0], [0.34, 0], [0.34, 0.08], [0.2, 0.16], [0.16, 0.45], [0.26, 0.66], [0.24, 0.74], [0.1, 0.8], [0.15, 0.9], [0.13, 0.98], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  const idolGeo = new THREE.LatheGeometry(prof, 24);
  const idolMat = new THREE.MeshStandardMaterial({ color: C.gold, metalness: 0.85, roughness: 0.25, emissive: C.gold, emissiveIntensity: 0.35 });
  const ws = springs(), pickables = [];
  let lastT = null;
  const idols = [0, 1, 2, 3, 4].map((k) => {
    const a = -0.9 + k * 0.45, x = Math.sin(a) * 6, z = C0.z - Math.cos(a) * 6;
    const ig = new THREE.Group(); g.add(ig); // one pickable: plinth, figure and its word
    const base = add(new THREE.CylinderGeometry(0.5, 0.6, 1, 20), M.stone, x, FLOOR - 0.5, z);
    const body = add(idolGeo, idolMat, x, FLOOR, z);
    const lc = canvasTex(256, 128, () => {});
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: lc, transparent: true, depthWrite: false, toneMapped: false })); label.scale.set(1.3, 0.65, 1);
    ig.add(base, body, label);
    base.visible = body.visible = label.visible = false;
    const d = { base, body, label, lc, h: 0.2, want: 0.2, word: '', x, z, up: 0, rock: ws.add(body, 'z', { k: 26, c: 2.2 }), ring: 0 };
    // a tap rocks it on its base and it rings like a bell, pitched by its height
    pickables.push({ obj: ig, name: 'Tap the idol', poke() {
      if (!body.visible || d.taken) return;
      d.rock.kick(1.4 * (Math.random() < 0.5 ? -1 : 1)); d.ring = 1;
      S.score.cue('bell', { f: 880 / (1 + d.h) }); emit('glint', body.position.clone().setY(body.position.y + d.h), 18, 0.4 * d.h);
    } });
    return d;
  });
  const lever = new THREE.Group(); lever.position.set(3.9, FLOOR, C0.z + 3.4); g.add(lever);
  const part = (parent, geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; parent.add(m); };
  part(lever, new THREE.BoxGeometry(0.6, 1.1, 0.6), M.stone, 0.55);
  const arm = new THREE.Group(); arm.position.y = 1.1; lever.add(arm);
  part(arm, new THREE.CylinderGeometry(0.05, 0.05, 1.2), M.gold, 0.6);
  part(arm, new THREE.SphereGeometry(0.12, 16, 12), M.gilt, 1.2);
  lever.visible = false;
  let leverAngle = 0, armZ = 0, bound = null; // bound: the lever beat, while it is open
  const yank = ws.add(null, 'z', { k: 30, c: 3 });
  pickables.push({ obj: lever, get name() { return bound ? 'Pull the lever, or drag it to set the temperature' : 'Rattle the lever'; },
    poke() { if (bound) { yank.kick(-5); bound.take(); } else { yank.kick(Math.random() < 0.5 ? -2.5 : 2.5); S.score.cue('knock'); } },
    drag(dx, dy) { if (bound) bound.set(bound.temp + (dx - dy) * 0.008); else yank.kick(dx * 0.02); } });

  /* ---------- Plates, corridor, alcove, the sphere ---------- */
  const plates = [-1.6, -0.5, 0.6, 1.7].map((x) => add(new THREE.BoxGeometry(1, 0.05, 1), M.walnut, x, FLOOR + 0.01, C0.z + 3.5));
  const CZ0 = C0.z + 11.6, CZ1 = 20;
  for (const s of [-1, 1]) {
    for (let z = CZ0; z < CZ1; z += 4) if (!(s > 0 && z > -14 && z < -8)) add(new THREE.BoxGeometry(0.6, 6, 4), M.stone, s * 2.8, FLOOR + 3, z + 2);
    for (let z = CZ0 + 3; z < CZ1; z += 8) { const f = flame(C.lamp, 1.4); f.position.set(s * 2.3, FLOOR + 3.6, z); g.add(f); }
  }
  // the corridor's torches throw real light, so the stone shows as it comes, and a cold glow at the far end backlights it
  const corridor = [-27.4, -11.4, 4.6].map((z, i) => { const l = new THREE.PointLight(C.lamp, 0, 16, 1.3); l.position.set(i % 2 ? 1.6 : -1.6, FLOOR + 4.2, z); g.add(l); return l; });
  const far = new THREE.PointLight(C.giltHi, 0, 30, 1.2); far.position.set(0, FLOOR + 4, CZ1 - 3); g.add(far);
  let corridorOn = 0, rolling = false;
  add(new THREE.BoxGeometry(6, 0.6, CZ1 - CZ0), M.stone, 0, FLOOR + 6.3, (CZ0 + CZ1) / 2);
  add(new THREE.BoxGeometry(5.4, 0.1, CZ1 - CZ0), M.stone, 0, FLOOR - 0.05, (CZ0 + CZ1) / 2);
  add(new THREE.BoxGeometry(0.6, 6, 4), M.stone, 5.6, FLOOR + 3, ALCOVE); // the alcove: a gap in the right wall
  add(new THREE.BoxGeometry(2.8, 0.1, 4), M.stone, 4.1, FLOOR - 0.05, ALCOVE);
  add(new THREE.BoxGeometry(2.8, 0.6, 4), M.stone, 4.1, FLOOR + 6.3, ALCOVE);
  const endWall = add(new THREE.BoxGeometry(6, 6.6, 0.8), M.stone, 0, FLOOR + 3, CZ1);
  const lantern = new THREE.PointLight(C.lamp, 0, 14, 1.4); g.add(lantern);
  const vein = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = hex(C.marble); c.fillRect(0, 0, w, h); c.strokeStyle = hex(C.deep.clone().multiplyScalar(0.7)); c.lineWidth = 3;
    for (let k = 0; k < 22; k++) { c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let s = 0; s < 8; s++) { x += 30 + Math.random() * 30; y += (Math.random() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); }
  });
  const sphere = add(new THREE.SphereGeometry(2.2, 48, 32), new THREE.MeshStandardMaterial({ map: vein, roughness: 0.35 }), 0, FLOOR + 2.2, C0.z);
  sphere.visible = false;
  const crack = add(new THREE.CircleGeometry(1.8, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (c) => {
    c.strokeStyle = 'rgba(10,6,4,1)'; c.lineCap = 'round';
    for (let k = 0; k < 12; k++) { let x = 128, y = 128, a = (k / 12) * Math.PI * 2; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); for (let s = 0; s < 6; s++) { a += (Math.random() - 0.5) * 0.8; x += Math.cos(a) * 20; y += Math.sin(a) * 20; c.lineTo(x, y); c.lineWidth = 6 - s; } c.stroke(); }
  }), transparent: true, depthWrite: false }), 4.1, FLOOR + 0.02, ALCOVE);
  crack.visible = false;

  const run = {
    sink(c, instant) {
      speed.visible = !calm() && !instant;
      S.temple.altar.visible = false; // the platform rides down bare, so the shaft stays in view
      beams.visible = true; tw.add(instant ? 0 : 3, (p) => { beamOn = p; });
      tw.add(instant ? 0 : c.len, (p) => {
        S.temple.lift.position.y = SANCTUM.y + (FLOOR + LIFT_H - SANCTUM.y) * ease(p);
        if (p >= 1) speed.visible = false;
      });
    },
    layer(c) {
      const r = rings[c.n - 1]; S.temple.run.glow({ wing: ((c.n - 1) % 5) + 1 });
      tw.add(1.4, (p) => { r.r.material.opacity = 0.5 + 0.5 * Math.sin(Math.PI * p); r.r.scale.setScalar(1 + 0.04 * Math.sin(Math.PI * p)); });
      emit('sparks', new THREE.Vector3(0, r.y, SANCTUM.z + 2.5), 24, 4);
    },
    chamber(c, instant) { rays.forEach((r) => { r.ray.visible = true; }); tw.add(instant ? 0 : 2.5, (p) => { chamberLight.intensity = 22 * p; idolLight.intensity = 90 * p; chamberOn = p; beamOn = Math.min(beamOn, 1 - p); if (p >= 1) beams.visible = false; }); },
    idols(c, instant) {
      lever.visible = true;
      // each idol grinds up out of the floor, rising a touch too far before it settles
      idols.forEach((d, k) => { d.base.visible = d.body.visible = d.label.visible = true; tw.add(instant ? 0 : 2 + k * 0.25, (p) => { d.base.position.y = FLOOR - 0.5 + 1.0 * settle(ease(p), 7) + (p < 1 && !calm() ? (Math.random() - 0.5) * 0.03 : 0); }); if (!instant) emit('dust', new THREE.Vector3(d.x, FLOOR + 0.3, d.z), 30, 1.2); });
    },
    plates(c, instant) { tw.add(instant ? 0 : 0.3, (p) => plates.forEach((pl) => { pl.position.y = FLOOR + 0.01 - 0.08 * p; })); },
    drop(c, instant) {
      sphere.visible = true; sphere.position.set(0, FLOOR + 24, C0.z);
      tw.add(instant ? 0 : 1.4, (p) => {
        // free fall (0.6 of the time), then two short hops as the stone loses its bounce
        const f = p / 0.6, hop = (a, b, hgt) => (p > a && p < b ? hgt * Math.sin(Math.PI * (p - a) / (b - a)) : 0);
        sphere.position.y = FLOOR + 2.2 + (p < 0.6 ? 21.8 * (1 - f * f) : hop(0.6, 0.85, 0.9) + hop(0.85, 1, 0.25));
        sphere.rotation.z = p * 0.6;
        if (!instant && Math.abs(p - 0.6) < 0.02 && !sphere.userData.hit) { sphere.userData.hit = true; emit('grit', new THREE.Vector3(0, FLOOR + 0.3, C0.z), 160, 5); }
      });
      S.temple.lift.visible = false; // crushed under it
    },
    /** keys: [[seconds after the cue, z], ...]; the sphere rolls between them at an even speed. */
    boulder(c, instant) {
      sphere.visible = true; sphere.position.y = FLOOR + 2.2;
      const keys = c.keys, end = keys[keys.length - 1][0];
      const zAt = (t) => { let i = 1; while (i < keys.length - 1 && keys[i][0] < t) i++; const [t0, z0] = keys[i - 1], [t1, z1] = keys[i]; return z0 + (z1 - z0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); };
      tw.add(instant ? 0 : end, (p) => {
        const z = zAt(p * end);
        sphere.position.z = z; sphere.rotation.x = (z - keys[0][1]) / 2.2; rolling = p < 1;
        if (!calm()) { sphere.position.x = Math.sin(z * 0.37) * 0.2; sphere.position.y = FLOOR + 2.2 + Math.abs(Math.sin(z * 0.9)) * 0.1; sphere.rotation.z = Math.sin(z * 0.37) * 0.08; } // not a perfect sphere on a perfect floor
        if (p < 1 && Math.random() < 0.4) emit('dust', new THREE.Vector3((Math.random() - 0.5) * 3, FLOOR + 0.2, z - 1.6), 4, 1);
      }, { always: true });
      idols.forEach((d) => { if (!d.taken) tw.add(instant ? 0 : 1.2, (p) => { d.base.position.y = FLOOR + 0.5 - 1.2 * p; }); });
    },
    smash(c, instant) {
      tw.add(instant ? 0 : 0.6, (p) => { endWall.scale.set(1 - 0.3 * p, 1 - 0.5 * p, 1); endWall.position.z = CZ1 + 2 * p; });
      if (!instant) for (let k = 0; k < 5; k++) emit('grit', new THREE.Vector3((Math.random() - 0.5) * 4, FLOOR + 1 + k, CZ1 - 1), 60, 2.5);
    },
    lantern(c) { lantern.intensity = c.on ? 16 : 0; },
    corridor(c, instant) { tw.add(instant ? 0 : 1.2, (p) => { corridorOn = p; }); },
    crack(c, instant) { crack.visible = true; tw.add(instant ? 0 : 1, (p) => crack.scale.setScalar(0.05 + 0.95 * ease(p))); },
  };

  return {
    run, group: g, pickables,
    setIdols(cands) {
      cands.forEach((c, k) => {
        const d = idols[k]; d.want = 0.3 + 3.2 * c.p;
        const key = `${c.word}|${Math.round(c.p * 100)}`;
        if (d.word === key) return;
        d.word = key;
        const lg = d.lc.userData.canvas.getContext('2d'); lg.clearRect(0, 0, 256, 128);
        lg.textAlign = 'center'; lg.fillStyle = hex(C.giltHi); lg.font = '700 46px Cinzel, serif'; lg.fillText(c.word, 128, 54);
        lg.fillStyle = hex(C.marble); lg.font = '32px "Libre Franklin", sans-serif'; lg.fillText(`${Math.round(c.p * 100)}%`, 128, 104);
        d.lc.needsUpdate = true;
      });
    },
    setLever(temp) { leverAngle = (temp - 1.1) * 0.6; },
    bindLever(api) { bound = api; },
    takeIdol(k) {
      const d = idols[k]; d.taken = true;
      const y0 = d.body.position.y;
      tw.add(1.6, (p) => { d.body.position.y = y0 + 1.6 * ease(p); d.body.rotation.y = p * 6; d.label.visible = p < 0.5; });
      emit('sparks', d.body.position.clone().setY(y0 + d.h), 60, 0.5);
    },
    update(dt, t) {
      const rdt = Math.min(0.1, Math.max(0, t - (lastT ?? t))); lastT = t; // real time: a tapped idol answers while paused
      if (!calm()) ws.update(rdt);
      idolMat.emissiveIntensity = 0.35 + 0.6 * Math.max(...idols.map((d) => (d.ring = Math.max(0, d.ring - rdt * 1.5))));
      armZ += (leverAngle - armZ) * Math.min(1, rdt * 8); arm.rotation.z = armZ + yank.x;
      for (const d of idols) {
        if (!d.body.visible || d.taken) continue;
        if (!calm()) d.body.rotation.y += dt * 0.35; // turning slowly on their bases, catching the light
        d.h += (d.want - d.h) * (calm() ? 1 : 1 - Math.exp(-dt * 5));
        d.body.scale.set(1, d.h, 1); d.body.position.y = d.base.position.y + 0.5;
        d.label.position.set(d.x, d.body.position.y + d.h + 0.45, d.z);
      }
      lantern.position.copy(camera.position).add(new THREE.Vector3(0.4, 0.3, 0));
      const cy = camera.position.y;
      if (speed.visible) for (let k = rate(30, dt); k > 0; k--) { const a = Math.random() * 6.3; emit('grit', new THREE.Vector3(Math.cos(a) * 2.8, cy + 2 + Math.random() * 6, SANCTUM.z + Math.sin(a) * 2.8), 1, 0.1); } // the shaft walls shed grit as you pass
      const inChamber = chamberLight.intensity > 2 && cy < FLOOR + 12 && camera.position.z < C0.z + 14;
      if (inChamber) {
        for (let k = rate(45, dt); k > 0; k--) { const a = Math.random() * 6.3, r = Math.random() * 9; emit('motes', new THREE.Vector3(Math.cos(a) * r, FLOOR + 0.5 + Math.random() * 8, C0.z + Math.sin(a) * r), 1, 0); }
        for (let k = rate(10, dt); k > 0; k--) { const d = idols[(Math.random() * 5) | 0]; if (d.body.visible && !d.taken) emit('glint', d.body.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * d.h, (Math.random() - 0.5) * 0.5)), 1, 0); }
        for (let k = rate(12, dt); k > 0; k--) { const r = rays[(Math.random() * rays.length) | 0].ray; emit('dust', r.position.clone().add(new THREE.Vector3((Math.random() - 0.5), 4 + Math.random() * 1.5, (Math.random() - 0.5))), 1, 0.2); } // grit sifting down the light
      }
      rays.forEach((r) => { r.m.opacity = chamberOn * (0.1 + (calm() ? 0 : 0.04 * Math.sin(t * 1.3 + r.seed))); });
      if (rolling) for (let k = rate(40, dt); k > 0; k--) emit('ash', new THREE.Vector3((Math.random() - 0.5) * 5, FLOOR + 5.9, sphere.position.z + (Math.random() - 0.3) * 14), 1, 0.3); // the ceiling shakes loose
      corridor.forEach((l, i) => { l.intensity = 24 * corridorOn * (calm() ? 1 : 0.85 + 0.15 * Math.sin(t * 9 + i * 2) * Math.sin(t * 5.3 + i)); });
      far.intensity = 32 * corridorOn;
      const inShaft = cy < TOP + 1 && cy > BOT - 2 && Math.abs(camera.position.z - SANCTUM.z) < 4;
      if (beams.visible) { // the light breathes and the shafts turn
        if (!calm()) beams.rotation.y += rdt * 0.3;
        beamMats.forEach((m, k) => { m.opacity = beamOn * (0.11 + (calm() ? 0 : 0.04 * Math.sin(t * 1.8 + k * 1.7))); });
      }
      if (inShaft || beams.visible) { // wall crystals: each one flares now and then, brightest near the lift
        const still = calm();
        for (let i = 0; i < NX; i++) {
          const [s, f] = xSeed[i], d = Math.abs(xp[i * 3 + 1] - cy), near = Math.max(0.25, 1 - d / 14);
          const k = (still ? 0.5 : 0.2 + 2.6 * Math.pow(Math.max(0, Math.sin(t * f + s)), 6)) * near;
          xc[i * 3] = xBase[i].r * k; xc[i * 3 + 1] = xBase[i].g * k; xc[i * 3 + 2] = xBase[i].b * k;
        }
        xg.attributes.color.needsUpdate = true;
      }
      if (speed.visible) { // dust hanging in the shafts of light, left above as you sink, and glints off the walls
        for (let k = rate(45, dt); k > 0; k--) { const a = Math.random() * 6.3, r = Math.random() * 2.6; emit('motes', new THREE.Vector3(Math.cos(a) * r, cy - 3 + Math.random() * 7, SANCTUM.z + Math.sin(a) * r), 1, 0.05); }
        for (let k = rate(8, dt); k > 0; k--) { const a = Math.random() * 6.3; emit('glint', new THREE.Vector3(Math.cos(a) * 2.85, cy - 4 + Math.random() * 6, SANCTUM.z + Math.sin(a) * 2.85), 1, 0); }
      }
      if (speed.visible) {
        streaks.forEach((s, i) => {
          s.y += dt * 26; if (s.y > 7) s.y -= 14;
          const x = Math.cos(s.a) * s.r, z = SANCTUM.z + Math.sin(s.a) * s.r;
          sp.set([x, cy + s.y, z, x, cy + s.y - s.len, z], i * 6);
        });
        speed.geometry.attributes.position.needsUpdate = true;
      }
    },
  };
}
