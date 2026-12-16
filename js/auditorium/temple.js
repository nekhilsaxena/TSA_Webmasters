// Behind the stage: a torch-lit avenue to the great doors, and the sanctum beyond them, a round stone
// chamber with an oculus beam on an altar. Owns the stone tablet carved with the visitor's question
// and the token tiles it shatters into. Sanctum centre: (0, 1.2, -50).
import * as THREE from 'three';
import { canvasTex, hex, glow, flame, ease, settle, wrap, rate } from './kit.js';
import { wingKit, addWings, flyTile, updateWings } from './wings.js';

export const SANCTUM = new THREE.Vector3(0, 1.2, -50);
const Y = 1.2;
const EYE_TILES = new THREE.Vector3(0, 3.0, -41.6); // where the camera watches the tiles hover after the shattering

export function buildTemple(S) {
  const { scene, C, M, tw, calm, emit, camera, question } = S;
  const g = new THREE.Group(); g.name = 'temple'; scene.add(g);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };

  /* ---------- The avenue: paving, pillars with fire bowls, the wall and its doors ---------- */
  add(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2), M.stone, 0, Y - 0.005, -23.5);
  const torches = [], pickables = [];
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const z = -12 - k * 5, tg = new THREE.Group(); g.add(tg); // one pickable: pillar, bowl and fire
    tg.add(add(new THREE.CylinderGeometry(0.42, 0.5, 6.2, 16), M.stone, s * 5, Y + 3.1, z), add(new THREE.CylinderGeometry(0.75, 0.35, 0.5, 16), M.gold, s * 5, Y + 6.45, z));
    const f = flame(C.lamp, 0.001), core = flame(C.giltHi, 0.001);
    f.position.set(s * 5, Y + 7.0, z); core.position.copy(f.position); tg.add(f, core);
    const tr = { f, core, p: f.position, on: 0, flare: 0, seed: Math.random() * 9, order: k * 2 + (s > 0) };
    torches.push(tr);
    // a touch lights a cold torch, or stokes a lit one into a roar of sparks
    pickables.push({ obj: tg, get name() { return tr.on > 0.9 ? 'Stoke the fire' : 'Light the torch'; },
      poke() { tr.on = 1; tr.flare = 1.4; emit('sparks', tr.p, 40, 0.6); emit('embers', tr.p, 20, 0.4); S.score.cue('flare'); } });
  }
  let lastT = null;
  const torchLights = [-14, -24].flatMap((z) => [-1, 1].map((s) => { const l = new THREE.PointLight(C.lamp, 0, 16, 1.4); l.position.set(s * 4.2, Y + 6.6, z); g.add(l); return l; }));
  for (const [x, w] of [[-8, 10], [8, 10]]) add(new THREE.BoxGeometry(w, 13, 2), M.stone, x, Y + 6.5, -37);
  add(new THREE.BoxGeometry(6, 3.8, 2), M.stone, 0, Y + 11.1, -37);
  add(new THREE.BoxGeometry(6.6, 0.35, 2.2), M.gilt, 0, Y + 9.1, -37);
  const doorTex = canvasTex(256, 768, (c, w, h) => {
    c.fillStyle = hex(C.walnut); c.fillRect(0, 0, w, h);
    c.strokeStyle = hex(C.gold); c.lineWidth = 8; c.strokeRect(20, 20, w - 40, h - 40); c.strokeRect(50, 60, w - 100, h / 2 - 90); c.strokeRect(50, h / 2 + 30, w - 100, h / 2 - 90);
    c.fillStyle = hex(C.bright); for (let y = 40; y < h; y += 64) for (const x of [34, w - 34]) { c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); }
  });
  const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.6, metalness: 0.2 });
  const doors = [-1, 1].map((s) => {
    const hinge = new THREE.Group(); hinge.position.set(s * 3, Y, -37.2); g.add(hinge);
    const d = new THREE.Mesh(new THREE.BoxGeometry(3, 9, 0.4), doorMat); d.position.set(-s * 1.5, 4.5, 0); hinge.add(d);
    return hinge;
  });

  /* ---------- The sanctum: a ring of stone under a dome with an oculus, the altar ---------- */
  const R = 11;
  const wallMat = new THREE.MeshStandardMaterial({ map: M.stone.map, roughness: 0.9, side: THREE.BackSide });
  add(new THREE.CylinderGeometry(R, R, 12, 48, 1, true, 0.16 * Math.PI, 1.68 * Math.PI), wallMat, SANCTUM.x, Y + 6, SANCTUM.z);
  const floor = add(new THREE.RingGeometry(2.6, R, 48).rotateX(-Math.PI / 2), M.stone, SANCTUM.x, Y, SANCTUM.z);
  floor.material = new THREE.MeshStandardMaterial({ map: M.stone.map, roughness: 0.7 });
  add(new THREE.BoxGeometry(5, 0.1, 4.2), M.stone, 0, Y - 0.04, -38.6); // the threshold between the doors and the ring
  const domeMat = new THREE.MeshStandardMaterial({ map: M.stone.map, roughness: 0.9, side: THREE.BackSide, transparent: true });
  const dome = add(new THREE.SphereGeometry(R, 48, 16, 0, Math.PI * 2, 0.1 * Math.PI, 0.4 * Math.PI), domeMat, SANCTUM.x, Y + 12, SANCTUM.z);
  // the platform the altar stands on: the lift of the descent (depths.js moves it)
  const lift = new THREE.Group(); lift.position.copy(SANCTUM); g.add(lift);
  const liftDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.3, 40), M.marble); liftDisc.position.y = -0.15; lift.add(liftDisc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.56, 0.06, 8, 64).rotateX(Math.PI / 2), M.gilt); lift.add(ring);
  const altar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.2), M.marble); altar.position.y = 0.55; lift.add(altar);
  const beam = add(new THREE.CylinderGeometry(0.9, 1.5, 24, 32, 1, true), glow(C.giltHi, 0), 0, Y + 12.5, SANCTUM.z);
  beam.visible = false;
  const sanctumLight = new THREE.PointLight(C.giltHi, 0, 24, 1.2); sanctumLight.position.set(0, Y + 5, SANCTUM.z); g.add(sanctumLight);

  /* ---------- The tablet ---------- */
  const tc = canvasTex(1024, 640, () => {});
  const face = new THREE.MeshBasicMaterial({ map: tc, toneMapped: false, color: new THREE.Color(0.78, 0.78, 0.78) }); // under the bloom threshold, so the words stay sharp
  const side = new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.8 });
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.08), [side, side, side, side, face, side]);
  tablet.visible = false; scene.add(tablet);
  let clock = 0, carved = 0, cracks = [], mode = 'hide', at = new THREE.Vector3(), atFace = new THREE.Vector3(), blend = 1;
  function draw() {
    const c = tc.userData.canvas.getContext('2d');
    const bg = c.createLinearGradient(0, 0, 1024, 640); bg.addColorStop(0, hex(C.marble)); bg.addColorStop(1, hex(C.deep));
    c.fillStyle = bg; c.fillRect(0, 0, 1024, 640);
    c.strokeStyle = hex(C.gold); c.lineWidth = 12; c.strokeRect(26, 26, 972, 588); c.lineWidth = 2; c.strokeRect(48, 48, 928, 544);
    c.font = '700 64px Cinzel, serif'; c.textBaseline = 'middle';
    const lines = wrap(c, question.text, 860);
    let left = carved;
    lines.forEach((ln, i) => {
      const show = ln.slice(0, Math.max(0, left)); left -= ln.length + 1;
      const y = 320 + (i - (lines.length - 1) / 2) * 96, x = 512 - c.measureText(ln).width / 2;
      c.fillStyle = 'rgba(36,24,17,0.55)'; c.fillText(show, x + 3, y + 3);
      c.fillStyle = hex(C.gold); c.fillText(show, x, y);
    });
    c.strokeStyle = 'rgba(36,24,17,0.9)'; c.lineWidth = 5;
    for (const k of cracks) { c.beginPath(); k.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    tc.needsUpdate = true;
  }
  draw();
  const fwd = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), want = new THREE.Vector3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();

  /* ---------- Token tiles ---------- */
  const tileGeo = new THREE.BoxGeometry(0.6, 0.38, 0.06);
  const edge = new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.8 });
  const tiles = [], kit = wingKit(C);
  function makeTiles() {
    tiles.forEach((t) => scene.remove(t.m)); tiles.length = 0;
    S.tokens().forEach((tk, i) => {
      const tex = canvasTex(256, 160, () => {});
      const f = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: new THREE.Color(1, 1, 1), emissiveMap: tex, emissiveIntensity: 0.15 }); // self-lit, so it reads in the dark
      const m = new THREE.Mesh(tileGeo, [edge, edge, edge, edge, f, edge]); m.visible = false; scene.add(m);
      const t = { ...tk, i, m, tex, face: f, stamped: false }; drawTile(t); addWings(t, kit); tiles.push(t);
    });
  }
  function drawTile(t) {
    const c = t.tex.userData.canvas.getContext('2d');
    c.fillStyle = hex(C.marble); c.fillRect(0, 0, 256, 160); c.strokeStyle = hex(C.gold); c.lineWidth = 7; c.strokeRect(6, 6, 244, 148);
    c.fillStyle = hex(C.ink); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${t.text.length > 7 ? 34 : 46}px Cinzel, serif`; c.fillText(t.text, 128, t.stamped ? 62 : 80);
    if (t.stamped) { c.fillStyle = hex(C.gold.clone().multiplyScalar(0.7)); c.font = '600 30px "Libre Franklin", sans-serif'; c.fillText(String(t.id), 128, 120); }
    t.tex.needsUpdate = true;
  }

  const run = {
    tablet(c, instant) {
      tablet.visible = c.mode !== 'hide';
      if (c.place) { at.set(...c.place); atFace.copy(c.face ? new THREE.Vector3(...c.face) : S.rig.pos); }
      const was = tablet.position.clone(), wasQ = tablet.quaternion.clone();
      mode = c.mode; blend = 0;
      tw.add(instant ? 0 : (c.len || 1.6), (p) => { blend = ease(p); if (p < 1) { tablet.userData.from = was; tablet.userData.fromQ = wasQ; } });
    },
    carve(c, instant) {
      cracks = [];
      const total = question.text.length;
      if (instant || calm()) { carved = total; draw(); return; }
      carved = 0;
      tw.add(Math.min(5, 0.07 * total + 0.6), (p) => {
        const n = Math.round(p * total);
        if (n !== carved) { carved = n; draw(); if (Math.random() < 0.6) { emit('sparks', tablet.position, 6); S.score.cue('chisel'); } }
      });
    },
    torches(c, instant) {
      torches.sort((a, b) => a.order - b.order).forEach((t, i) => {
        if (instant || calm()) { t.on = 1; return; }
        t.on = 0; tw.add(0.45 * i + 0.01, (p) => { if (p >= 1 && t.on < 1) { t.on = 1; t.flare = 1; emit('sparks', t.p, 16); S.score.cue('flare'); } });
      });
    },
    doors(c, instant) {
      // heavy: they barely move at first, then swing wide, hit their stops and rock back
      tw.add(instant ? 0 : 5, (p) => doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * 1.75 * settle(Math.pow(p, 1.8), 8); }));
      if (!instant) for (let k = 0; k < 4; k++) emit('dust', new THREE.Vector3(0, Y + 9 - k, -37), 60, 6);
    },
    beam(c, instant) { beam.visible = true; tw.add(instant ? 0 : 3, (p) => { beam.material.opacity = 0.06 * ease(p); sanctumLight.intensity = 14 * ease(p); }); },
    shatter(c, instant) {
      makeTiles();
      const n = tiles.length;
      tablet.updateMatrixWorld();
      cracks = tiles.slice(1).map((t, i) => { const x = 60 + ((i + 1) / n) * 904; return [[x, 30], [x + 18, 200], [x - 14, 380], [x + 10, 610]]; });
      draw();
      tiles.forEach((t, i) => {
        t.m.visible = true;
        t.m.position.copy(tablet.localToWorld(new THREE.Vector3(-0.42 + (0.84 * (i + 0.5)) / n, 0, 0.06))); t.m.scale.setScalar(0.5);
        t.m.quaternion.copy(tablet.quaternion);
        // blown out of the stone, they catch the air, wheel once over the altar and come to hover in
        // rows in front of you, wings beating, every word turned your way (narrow screens: fewer per row, further off)
        const narrow = camera.aspect < 1, cols = narrow ? 3 : 6, r = narrow ? 4.8 : 4.0, step = narrow ? 0.19 : 0.19;
        const rows = Math.ceil(n / cols), row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), col = i % cols;
        const ang = (col - (inRow - 1) / 2) * step, rr = r + (col % 2) * 0.3;
        const to = new THREE.Vector3(EYE_TILES.x + Math.sin(ang) * rr, EYE_TILES.y + ((rows - 1) / 2 - row) * 0.72, EYE_TILES.z - Math.cos(ang) * rr);
        const out = t.m.position.clone().add(new THREE.Vector3((i / Math.max(1, n - 1) - 0.5) * 3.4, 0.8 + Math.random() * 0.7, 0.3 + Math.random() * 0.4));
        const wheel = new THREE.Vector3(to.x * 1.8, to.y + 1.3 + Math.random() * 0.5, to.z - 1.6 - Math.random());
        const look = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(EYE_TILES, to, new THREE.Vector3(0, 1, 0)));
        flyTile(S, t, to, instant ? 0 : 2.6 + i * 0.12, { via: [out, wheel], quat: look, scale: 1, burst: true, hover: true });
      });
      tablet.visible = false; mode = 'hide';
      if (!instant) emit('grit', tablet.position, 160);
    },
    stamp(c, instant) { tiles.forEach((t, i) => tw.add(instant ? 0 : 0.1 * i + 0.01, (p) => { if (p >= 1 && !t.stamped) { t.stamped = true; drawTile(t); if (!instant) emit('sparks', t.m.position, 8); } })); },
    domeOpen(c, instant) { tw.add(instant ? 0 : 6, (p) => { domeMat.opacity = 1 - ease(p); beam.material.opacity = 0.06 * (1 - p); sanctumLight.intensity = 14 * (1 - 0.5 * p); dome.position.y = Y + 12 + 6 * ease(p); dome.visible = p < 1; }); if (!instant) for (let k = 0; k < 6; k++) emit('grit', new THREE.Vector3((Math.random() - 0.5) * 12, Y + 13, SANCTUM.z + (Math.random() - 0.5) * 12), 50, 3); },
    gather(c, instant) {
      if (c.place) at.set(...c.place);
      // they spiral up around the altar and dive back into the stone
      tiles.forEach((t, i) => {
        const a = (i / tiles.length) * Math.PI * 2;
        const via = [0, 1].map((k) => at.clone().add(new THREE.Vector3(Math.cos(a + k * 2) * (2.4 - k), 1.2 + k * 0.9, Math.sin(a + k * 2) * (2.4 - k))));
        flyTile(S, t, at.clone(), instant ? 0 : 1.7 + i * 0.05, { via, scale: 0.3 });
      });
      tw.add(instant ? 0 : 2.5, (p) => { if (p >= 1) { tiles.forEach((t) => { t.m.visible = false; }); cracks = []; draw(); tablet.visible = true; mode = 'at'; blend = 1; } });
    },
    glow(c) { face.color.setRGB(1, 1, 1).lerp(c.wing ? C.wings[c.wing - 1] : C.giltHi, 0.45).multiplyScalar(0.95); },
  };

  return {
    run, tiles, tablet, lift, beam, altar, group: g, pickables,
    drawTile,
    update(dt, t) {
      const rdt = Math.min(0.1, Math.max(0, t - (lastT ?? t))); lastT = t; // real time, so a touched torch answers while paused
      for (const tr of torches) {
        tr.flare *= Math.exp(-rdt * 3.5); // the whoosh when it catches
        const fl = calm() ? 1 : (0.8 + 0.2 * Math.sin(t * 13 + tr.seed) * Math.sin(t * 7.1 + tr.seed * 2)) * (1 + 1.6 * tr.flare);
        tr.f.scale.setScalar(0.001 + 3 * tr.on * fl); tr.core.scale.setScalar(0.001 + 0.9 * tr.on * fl);
        if (tr.on > 0.9 && Math.random() < dt * 7) emit('embers', tr.p, 1);
      }
      const lit = torches.filter((x) => x.on > 0.9).length / torches.length;
      torchLights.forEach((l, i) => { l.intensity = 16 * lit * (calm() ? 1 : 0.85 + 0.15 * Math.sin(t * 9 + i)); });
      // gold motes hang in the torchlight down the avenue, and in the sanctum's light
      if (lit > 0.2) for (let k = rate(16 * lit, dt); k > 0; k--) emit('motes', new THREE.Vector3((Math.random() - 0.5) * 10, Y + 1 + Math.random() * 6, -10 - Math.random() * 27), 1, 0);
      if (sanctumLight.intensity > 1) for (let k = rate(12, dt); k > 0; k--) { const a = Math.random() * 6.3, r = Math.random() * 7; emit('motes', new THREE.Vector3(Math.cos(a) * r, Y + 0.5 + Math.random() * 6, SANCTUM.z + Math.sin(a) * r), 1, 0); }
      if (beam.visible && !calm() && Math.random() < dt * 8) emit('dust', new THREE.Vector3((Math.random() - 0.5) * 1.6, Y + 2 + Math.random() * 8, SANCTUM.z + (Math.random() - 0.5) * 1.6), 1, 0.2);
      clock += dt; updateWings(tiles, dt, clock, calm());
      if (!tablet.visible) return;
      if (mode === 'carry') {
        camera.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(camera.quaternion); right.set(1, 0, 0).applyQuaternion(camera.quaternion);
        const fit = Math.min(1, camera.aspect / 1.6); // narrow screens: hold it nearer the middle
        want.copy(camera.position).addScaledVector(fwd, 1.4).addScaledVector(right, 0.08 + 0.32 * fit).addScaledVector(up, -0.3 + (calm() ? 0 : 0.012 * Math.sin(clock * 1.9)));
        q.copy(camera.quaternion);
      } else {
        want.copy(at);
        m4.lookAt(atFace, at, new THREE.Vector3(0, 1, 0)); q.setFromRotationMatrix(m4); // +z, the carved face, toward the viewer
      }
      const s = mode === 'carry' ? 0.55 * (0.6 + 0.4 * Math.min(1, camera.aspect / 1.6)) : 1;
      tablet.scale.setScalar(tablet.scale.x + (s - tablet.scale.x) * Math.min(1, dt * 4));
      if (blend < 1 && tablet.userData.from) { tablet.position.lerpVectors(tablet.userData.from, want, blend); tablet.quaternion.slerpQuaternions(tablet.userData.fromQ, q, blend); }
      else if (mode === 'carry' && !calm()) { const k = 1 - Math.exp(-dt * 9); tablet.position.lerp(want, k); tablet.quaternion.slerp(q, k * 0.8); } // held in a hand: it lags the camera a little
      else { tablet.position.copy(want); tablet.quaternion.copy(q); }
    },
  };
}
