// The Auditorium itself: raked rows of velvet seats, gilt boxes, a crystal chandelier, footlights,
// a gilded proscenium with a velvet curtain that gathers to the sides, and a painted backdrop that
// flies up to show the world behind the stage. The stage front is at z = 0, its floor at y = 1.2.
import * as THREE from 'three';
import { canvasTex, hex, glow, flame, ease, settle, rate } from './kit.js';
import { buildProps } from './theatre-props.js';
import { springs } from './touch.js';

export const STAGE_Y = 1.2;
export const SEAT = { pos: new THREE.Vector3(0, 3.7, 12.5), target: new THREE.Vector3(0, 4.4, -2) };

export function buildTheatre(scene, { C, M, tw, calm, emit, score }) {
  const g = new THREE.Group(); g.name = 'theatre'; scene.add(g);
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  const velvet = new THREE.MeshPhysicalMaterial({ color: C.wings[2], roughness: 0.85, sheen: 1, sheenColor: C.wings[2].clone().lerp(C.bright, 0.3), sheenRoughness: 0.4 });
  const damask = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = hex(C.wings[2].clone().multiplyScalar(0.55)); c.fillRect(0, 0, w, h);
    c.strokeStyle = hex(C.gold.clone().multiplyScalar(0.55)); c.lineWidth = 3;
    for (const [x, y] of [[0, 0], [128, 128], [256, 0], [0, 256], [256, 256]]) { c.beginPath(); c.ellipse(x, y, 46, 74, 0, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.ellipse(x, y, 18, 34, 0, 0, Math.PI * 2); c.stroke(); }
  }, { repeat: [6, 3] });
  const wall = new THREE.MeshStandardMaterial({ map: damask, roughness: 0.8 });

  /* ---------- House: raked floor, seats, walls, boxes, ceiling ---------- */
  const ROWS = 12;
  for (let r = 0; r < ROWS; r++) add(new THREE.BoxGeometry(22, 0.3 * (r + 1), 1.1), M.walnut, 0, 0.15 * (r + 1), 3.6 + r * 1.1);
  add(new THREE.BoxGeometry(22, 0.1, 3.4), M.walnut, 0, 0.05, 1.5);
  const spots = [];
  for (let r = 0; r < ROWS; r++) for (let x = -9.6; x <= 9.6; x += 0.64) if (Math.abs(x) > 1) spots.push([x, 0.3 * (r + 1), 3.75 + r * 1.1]);
  const back = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.85, 0.12), velvet, spots.length);
  const cush = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.16, 0.5), velvet, spots.length);
  const o = new THREE.Object3D();
  spots.forEach(([x, y, z], i) => {
    o.position.set(x, y + 0.75, z + 0.3); o.rotation.x = -0.12; o.updateMatrix(); back.setMatrixAt(i, o.matrix);
    o.position.set(x, y + 0.42, z + 0.05); o.rotation.x = 0; o.updateMatrix(); cush.setMatrixAt(i, o.matrix);
  });
  g.add(back, cush);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.4, 14, 18), wall, s * 11.2, 7, 8.5);
    for (let z = 1.5; z < 17; z += 3) add(new THREE.BoxGeometry(0.3, 13, 0.5), M.gilt, s * 10.95, 6.5, z);
    for (const z of [5, 10.5]) {
      add(new THREE.BoxGeometry(1.4, 1.1, 3.6), velvet, s * 10.3, 6.4, z);
      add(new THREE.BoxGeometry(1.5, 0.12, 3.7), M.gilt, s * 10.3, 7.0, z);
      const lamp = flame(C.lamp, 0.9); lamp.position.set(s * 10.2, 8.2, z); g.add(lamp);
    }
  }
  add(new THREE.BoxGeometry(23, 14, 0.4), wall, 0, 7, 17.6);
  const ceil = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = hex(C.walnutDeep); c.fillRect(0, 0, w, h);
    c.strokeStyle = hex(C.gold); for (let k = 1; k < 9; k++) { c.lineWidth = k % 3 ? 2 : 6; c.beginPath(); c.arc(w / 2, h / 2, k * 56, 0, Math.PI * 2); c.stroke(); }
    for (let a = 0; a < 24; a++) { c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + Math.cos(a * Math.PI / 12) * 500, h / 2 + Math.sin(a * Math.PI / 12) * 500); c.lineWidth = 1; c.stroke(); }
  });
  add(new THREE.PlaneGeometry(23, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: ceil, roughness: 0.7 }), 0, 14, 8.5);

  /* ---------- Chandelier ---------- */
  // hung from a pivot in the ceiling, so it can sway; crystals twinkle one by one
  const chandG = new THREE.Group(); chandG.position.set(0, 14, 8); g.add(chandG);
  const crystals = [];
  for (const [r, y, n] of [[2.2, -2.6, 28], [1.5, -3.2, 20], [0.8, -3.8, 12]]) for (let i = 0; i < n; i++) crystals.push([Math.cos(i / n * Math.PI * 2) * r, y, Math.sin(i / n * Math.PI * 2) * r]);
  const cmat = new THREE.MeshBasicMaterial({ color: C.giltHi.clone().multiplyScalar(2), toneMapped: false });
  const chand = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 0), cmat, crystals.length);
  crystals.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.updateMatrix(); chand.setMatrixAt(i, o.matrix); });
  chandG.add(chand);
  const twinkle = new Float32Array(crystals.length), tc = new THREE.Color();
  crystals.forEach((_, i) => chand.setColorAt(i, tc.setScalar(1)));
  chandG.add(add(new THREE.TorusGeometry(2.2, 0.06, 8, 48).rotateX(Math.PI / 2), M.gold, 0, -2.6, 0));
  chandG.add(add(new THREE.CylinderGeometry(0.03, 0.03, 2.6), M.gold, 0, -1.3, 0));
  const houseLight = new THREE.PointLight(C.lamp, 60, 40, 1.6); houseLight.position.set(0, 10.5, 8); g.add(houseLight);
  const hemi = new THREE.HemisphereLight(C.giltHi, C.walnutDeep, 0.6); g.add(hemi);

  /* ---------- Proscenium, stage, footlights ---------- */
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(3.5, 14, 0.8), wall, s * 9.5, 7, -0.2);
    add(new THREE.BoxGeometry(1.1, 9.6, 1.1), M.gilt, s * 8.05, 5.9, 0.1);
    add(new THREE.CylinderGeometry(0.7, 0.8, 0.6, 24), M.gilt, s * 8.05, 1.4, 0.1);
  }
  add(new THREE.BoxGeometry(23, 3.6, 0.8), wall, 0, 12.2, -0.2);
  add(new THREE.BoxGeometry(17.2, 1.1, 1.1), M.gilt, 0, 10.6, 0.1);
  const crest = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = hex(C.walnutDeep); c.fillRect(0, 0, w, h);
    c.fillStyle = hex(C.bright); c.font = '700 64px Cinzel, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('The Glassbox Auditorium', w / 2, h / 2 + 4);
  });
  add(new THREE.PlaneGeometry(8, 1), new THREE.MeshBasicMaterial({ map: crest, toneMapped: false, color: new THREE.Color(0.8, 0.8, 0.8) }), 0, 10.6, 0.66);
  add(new THREE.BoxGeometry(16, STAGE_Y, 9.5), M.walnut, 0, STAGE_Y / 2, -4.6);
  add(new THREE.BoxGeometry(16.2, 0.12, 0.2), M.gilt, 0, STAGE_Y, 0.1);
  const foot = [];
  for (let x = -7; x <= 7; x += 1) { const f = flame(C.giltHi, 0.5); f.position.set(x, STAGE_Y + 0.1, 0.05); g.add(f); foot.push(f); }
  const stageLight = new THREE.SpotLight(C.giltHi, 0, 30, 0.32, 0.5, 1.2); stageLight.position.set(0, 13.5, 7); stageLight.target.position.set(0, 2.4, -2.5); g.add(stageLight, stageLight.target);
  const shaft = add(new THREE.CylinderGeometry(0.15, 1.4, 13.5, 32, 1, true), glow(C.giltHi, 0), 0, 0, 0);
  shaft.position.set(0, 8, 2.2); shaft.lookAt(0, 2.4, -2.5); shaft.rotateX(Math.PI / 2); shaft.visible = false;
  const pedestal = add(new THREE.CylinderGeometry(0.55, 0.7, 1.1, 24), M.marble, 0, STAGE_Y + 0.55, -2.5);

  const props = buildProps(g, { C, M, velvet, calm, emit, cue: score.cue }, STAGE_Y);
  let lastT = null;
  const swing = springs(), chandSwing = swing.add(null, 'z', { k: 1.6, c: 0.3 }); // a long chain: a slow swing
  props.pickables.push({ obj: chandG, name: 'Ring the chandelier', poke: () => { chandSwing.kick(0.12); twinkle.fill(1); score.cue('chime'); emit('glint', new THREE.Vector3(0, 11, 8), 30, 2); } });

  /* ---------- Curtain: two velvet halves that gather to the sides ---------- */
  const W = 8.3, H = 9.4, SEG = 80;
  const drapeMat = velvet.clone(); drapeMat.side = THREE.DoubleSide; // the right half is mirrored
  const halves = [-1, 1].map((s) => {
    const geo = new THREE.PlaneGeometry(W, H, SEG, 1);
    const m = new THREE.Mesh(geo, drapeMat); m.position.set(0, STAGE_Y + H / 2, -0.6); g.add(m);
    return { s, geo, m };
  });
  add(new THREE.BoxGeometry(17, 1.3, 0.4), velvet, 0, 9.9, -0.4);
  add(new THREE.BoxGeometry(17, 0.12, 0.45), M.gilt, 0, 9.25, -0.4);
  let open = 0;
  function drape(t) {
    for (const { s, geo } of halves) {
      const p = geo.attributes.position;
      const gather = W * (1 - 0.84 * open), amp = 0.09 + 0.22 * open;
      for (let i = 0; i < p.count; i++) {
        const k = (i % (SEG + 1)) / SEG;                       // 0 at the outer edge, 1 at the middle
        p.setX(i, s < 0 ? -8.1 + k * gather : 8.1 - k * gather);
        p.setZ(i, Math.sin(k * gather * 7.5 + (calm() ? 0 : Math.sin(t * 0.7 + k * 3) * 0.15)) * amp);
      }
      p.needsUpdate = true; geo.computeVertexNormals();
    }
  }
  drape(0);

  /* ---------- Painted backdrop: dusk over a temple, flown up to open the world ---------- */
  const cloth = canvasTex(1024, 640, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, hex(C.walnutDeep)); sky.addColorStop(0.7, hex(C.wings[2].clone().multiplyScalar(0.6))); sky.addColorStop(1, hex(C.lamp));
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    c.fillStyle = hex(C.walnutDeep);
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, 470); c.lineTo(180, 380); c.lineTo(330, 450); c.lineTo(520, 330); c.lineTo(700, 440); c.lineTo(860, 360); c.lineTo(w, 450); c.lineTo(w, h); c.fill();
    c.fillRect(420, 360, 200, 200); c.beginPath(); c.moveTo(400, 365); c.lineTo(520, 280); c.lineTo(640, 365); c.fill();
    c.fillStyle = hex(C.bright); for (let i = 0; i < 90; i++) c.fillRect(Math.random() * w, Math.random() * 300, 2, 2);
  });
  const backdrop = add(new THREE.PlaneGeometry(15.5, 9.6), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.9 }), 0, STAGE_Y + 4.8, -8.6);

  /* ---------- Cues ---------- */
  let house = 1, houseTo = 1, houseFrom = 1, hT = 1, hLen = 1;
  const run = {
    house(c, instant) { houseFrom = house; houseTo = c.level; hT = instant ? 1 : 0; hLen = c.over || 2; if (instant) house = houseTo; },
    spot(c, instant) {
      shaft.visible = true;
      tw.add(instant ? 0 : 1.2, (p) => { const k = c.on ? p : 1 - p; stageLight.intensity = 70 * k; shaft.material.opacity = 0.035 * k; if (!c.on && p >= 1) shaft.visible = false; });
    },
    curtain(c, instant) {
      const from = open, to = c.open ? 1 : 0;
      tw.add(instant ? 0 : (c.len || 4), (p) => { open = from + (to - from) * (0.75 * ease(p) + 0.25 * settle(p, 10)); }); // heavy velvet swings past and falls back
      if (!instant && c.open) emit('dust', new THREE.Vector3(0, 9.5, -0.6), 120, 14);
    },
    backdrop(c, instant) { const from = backdrop.position.y, to = STAGE_Y + 4.8 + (c.down ? 0 : 14); tw.add(instant ? 0 : (c.len ?? 5), (p) => { backdrop.position.y = from + (to - from) * ease(p); backdrop.rotation.x = calm() ? 0 : 0.06 * Math.sin(p * Math.PI * 3) * (1 - p); }); }, // it swings a little on its fly lines
    pedestal(c) { pedestal.visible = !!c.show; },
  };

  return {
    run, pedestal, group: g, pickables: props.pickables,
    tabletSpot: new THREE.Vector3(0, STAGE_Y + 1.42, -2.5),
    update(dt, t) {
      const rdt = Math.min(0.1, Math.max(0, t - (lastT ?? t))); lastT = t; // real time: a touched prop answers even while the film is paused
      if (hT < 1) { hT = Math.min(1, hT + dt / hLen); house = houseFrom + (houseTo - houseFrom) * ease(hT); }
      houseLight.intensity = 60 * house; hemi.intensity = 0.05 + 0.55 * house;
      cmat.color.copy(C.giltHi).multiplyScalar(0.3 + 1.7 * house);
      const flick = calm() ? 1 : 0.85 + 0.15 * Math.sin(t * 11);
      for (const f of foot) f.scale.setScalar((0.25 + 0.35 * Math.max(house, open)) * flick);
      drape(t); props.update(dt, t, rdt);
      if (calm()) return;
      swing.update(rdt);
      chandG.rotation.set(0.012 * Math.sin(t * 0.37), 0, 0.015 * Math.sin(t * 0.29 + 1) + chandSwing.x); // a slow sway on its chain
      for (let i = 0; i < twinkle.length; i++) { twinkle[i] = Math.max(0, twinkle[i] - dt * 3); if (Math.random() < dt * 0.25) twinkle[i] = 1; chand.setColorAt(i, tc.setScalar(1 + 1.8 * twinkle[i])); }
      chand.instanceColor.needsUpdate = true;
      // dust turning in the spotlight's cone, and in the house light
      if (shaft.visible && shaft.material.opacity > 0.005) for (let k = rate(22, dt); k > 0; k--) {
        const u = 0.25 + Math.random() * 0.75, a = Math.random() * 6.3, r = Math.random() * 1.25 * u;
        emit('motes', new THREE.Vector3(Math.cos(a) * r, 13.5 + (2.4 - 13.5) * u + Math.sin(a) * r * 0.3, 7 + (-2.5 - 7) * u), 1, 0);
      }
      for (let k = rate(10 * house, dt); k > 0; k--) emit('motes', new THREE.Vector3((Math.random() - 0.5) * 18, 2 + Math.random() * 9, 2 + Math.random() * 14), 1, 0);
    },
    get open() { return open; },
  };
}
