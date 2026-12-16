// The Auditorium's furniture, so the stage reads as a working theatre and the house as a lived-in one.
// On stage (kept to the sides, since the film walks down the middle): broken columns, a trunk of books,
// a globe, an armillary sphere, candelabra, a potted palm, a ghost light, a ladder, masking legs and
// sandbags on fly lines. In the house: an orchestra pit with a grand piano, a harp, chairs and music
// stands, busts on plinths, wall sconces and aisle lamps. A few of them move: flames, the turning globe
// and armillary, the sandbags swaying on their lines, banners rippling, moths round the ghost light,
// and embers lifting off the candles.
import * as THREE from 'three';
import { canvasTex, hex, flame, rate } from './kit.js';

export function buildProps(g, { C, M, velvet, calm, emit }, STAGE_Y) {
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const group = (x, y, z, ry = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const lacquer = new THREE.MeshStandardMaterial({ color: C.walnut, roughness: 0.15, metalness: 0.1 }); // polished walnut, so the case shows its shape
  const ivory = new THREE.MeshStandardMaterial({ color: C.marble, roughness: 0.4 });
  const leaf = new THREE.MeshStandardMaterial({ color: C.wings[0], roughness: 0.6, side: THREE.DoubleSide });
  const flames = [], swings = [];
  const lit = (x, y, z, s = 0.45, parent = g) => { const f = flame(C.lamp, s); f.position.set(x, y, z); parent.add(f); flames.push({ f, s, seed: Math.random() * 9 }); return f; };
  const Y = STAGE_Y;

  /* ---------- On stage ---------- */
  // two classical columns, one whole and one broken, on square bases
  for (const [x, z, h] of [[-6.6, -6.2, 5.2], [6.4, -5.6, 3.1]]) {
    add(new THREE.BoxGeometry(1.2, 0.35, 1.2), M.stone, x, Y + 0.17, z);
    const col = add(new THREE.CylinderGeometry(0.42, 0.48, h, 20), M.marble, x, Y + 0.35 + h / 2, z);
    if (h > 4) add(new THREE.BoxGeometry(1.1, 0.3, 1.1), M.stone, x, Y + 0.5 + h, z);
    else { col.rotation.z = 0.04; add(new THREE.CylinderGeometry(0.4, 0.42, 0.9, 20), M.marble, x + 0.9, Y + 0.4, z + 0.5).rotation.z = Math.PI / 2; } // the fallen drum
  }
  // a travelling trunk with brass corners, books stacked on it
  const trunk = group(-5.2, Y, -2.8, 0.25);
  add(new THREE.BoxGeometry(1.5, 0.8, 0.8), M.walnut, 0, 0.4, 0, trunk);
  for (const y of [0.05, 0.78]) add(new THREE.BoxGeometry(1.54, 0.06, 0.84), M.gold, 0, y, 0, trunk);
  [C.wings[0], C.wings[1], C.wings[2], C.wings[3]].forEach((c, i) => add(new THREE.BoxGeometry(0.7 - i * 0.06, 0.12, 0.5), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), (i % 2) * 0.08 - 0.25, 0.87 + i * 0.12, 0, trunk).rotation.y = i * 0.2);
  // a globe on a walnut stand
  const globe = group(5.0, Y, -3.2);
  add(new THREE.CylinderGeometry(0.06, 0.25, 1.0, 12), M.walnut, 0, 0.5, 0, globe);
  const sea = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = hex(C.paper); c.fillRect(0, 0, w, h); c.fillStyle = hex(C.gold.clone().multiplyScalar(0.7));
    for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(Math.random() * w, 20 + Math.random() * 88, 10 + Math.random() * 26, 8 + Math.random() * 18, Math.random() * 3, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = 'rgba(36,24,17,0.3)'; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  });
  const ball = add(new THREE.SphereGeometry(0.42, 32, 16), new THREE.MeshStandardMaterial({ map: sea, roughness: 0.5 }), 0, 1.45, 0, globe);
  ball.rotation.z = 0.41;
  add(new THREE.TorusGeometry(0.48, 0.025, 6, 40), M.gold, 0, 1.45, 0, globe).rotation.z = 0.41;
  // an armillary sphere: three gilt rings turning in each other
  const arm = group(4.2, Y, -6.6);
  add(new THREE.CylinderGeometry(0.08, 0.35, 1.3, 12), M.walnut, 0, 0.65, 0, arm);
  const rings = [0.62, 0.52, 0.42].map((r, i) => { const m = add(new THREE.TorusGeometry(r, 0.03, 6, 48), M.gilt, 0, 1.95, 0, arm); m.rotation.set(i * 0.9, i * 0.6, 0.4); return m; });
  add(new THREE.SphereGeometry(0.1, 16, 12), M.gold, 0, 1.95, 0, arm);
  // candelabra either side of the pedestal, three candles each
  for (const s of [-1, 1]) {
    const cb = group(s * 3.6, Y, -1.6);
    add(new THREE.CylinderGeometry(0.05, 0.3, 1.7, 12), M.gold, 0, 0.85, 0, cb);
    add(new THREE.BoxGeometry(0.9, 0.05, 0.05), M.gold, 0, 1.7, 0, cb);
    for (const x of [-0.45, 0, 0.45]) { add(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), ivory, x, 1.88 + (x ? 0 : 0.12), 0, cb); lit(x, 2.1 + (x ? 0 : 0.12), 0, 0.35, cb); }
  }
  // a potted palm by the proscenium
  const palm = group(6.7, Y, -1.4);
  add(new THREE.CylinderGeometry(0.4, 0.3, 0.7, 16), M.gilt, 0, 0.35, 0, palm);
  for (let i = 0; i < 9; i++) {
    const fr = new THREE.Group(); fr.position.y = 0.9 + (i % 3) * 0.25; fr.rotation.set(0, (i / 9) * Math.PI * 2, 0); palm.add(fr);
    const blade = add(new THREE.SphereGeometry(0.5, 10, 6), leaf, 0, 0, 0.5, fr); blade.scale.set(0.22, 0.04, 1.2); blade.rotation.x = -0.5 - (i % 3) * 0.25;
  }
  // the ghost light: a bare bulb in a cage, left burning on an empty stage
  const ghost = group(5.5, Y, -0.6);
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 8), M.walnut, 0, 0.9, 0, ghost);
  add(new THREE.CylinderGeometry(0.25, 0.3, 0.08, 16), M.walnut, 0, 0.04, 0, ghost);
  add(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: C.giltHi.clone().multiplyScalar(2.5), toneMapped: false }), 0, 1.95, 0, ghost);
  add(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: C.gold, wireframe: true }), 0, 1.95, 0, ghost);
  lit(0, 1.95, 0, 0.5, ghost);
  const bulb = new THREE.Vector3(5.5, Y + 1.95, -0.6);
  const moths = Array.from({ length: 5 }, () => { const m = flame(C.paper, 0.07); g.add(m); return { m, a: Math.random() * 6, r: 0.25 + Math.random() * 0.35, sp: 2 + Math.random() * 3, seed: Math.random() * 9 }; });
  // a ladder leaning on the back wall, masking legs, sandbags on their fly lines
  const ladder = group(-7.0, Y, -8.2, 0.3); ladder.rotation.x = -0.16;
  for (const x of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.07, 5, 0.07), M.walnut, x, 2.5, 0, ladder);
  for (let y = 0.35; y < 5; y += 0.42) add(new THREE.BoxGeometry(0.6, 0.05, 0.05), M.walnut, 0, y, 0, ladder);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(1.4, 8.6, 0.15), velvet, s * 7.4, Y + 4.3, -4.4);
    for (const z of [-2.2, -7.4]) {
      const line = group(s * 7.0, Y + 9.6, z);
      add(new THREE.CylinderGeometry(0.012, 0.012, 7.2, 4), M.walnut, 0, -3.6, 0, line);
      const bag = add(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: C.paper.clone().multiplyScalar(0.7), roughness: 1 }), 0, -7.3, 0, line);
      bag.scale.set(1, 1.4, 1);
      swings.push({ o: line, seed: Math.random() * 9 });
    }
  }

  // a low warm wash from the wings, so the props read even when the house is dark
  for (const sx of [-1, 1]) { const l = new THREE.PointLight(C.lamp, 9, 9, 1.5); l.position.set(sx * 5.4, Y + 3.2, -2.4); g.add(l); }

  /* ---------- The orchestra pit ---------- */
  // pit lamps over the piano and the harp, a little toward the audience so their fronts catch the light
  for (const [x, z] of [[-5.2, 3.0], [5.6, 2.9]]) { const l = new THREE.PointLight(C.lamp, 26, 6, 1.4); l.position.set(x, 3.0, z); g.add(l); }
  // a grand piano: the curved case, its lid propped open, legs and keys
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(1.5, 0); shape.lineTo(1.5, 0.4); shape.bezierCurveTo(1.4, 1.2, 0.7, 1.0, 0.5, 1.9); shape.lineTo(0, 2.1); shape.lineTo(0, 0);
  add(new THREE.BoxGeometry(3.2, 0.6, 2.6), M.walnut, -5.6, 0.4, 1.6); add(new THREE.BoxGeometry(1.6, 0.4, 1.4), M.walnut, 5.8, 0.3, 1.7); // pit risers, so both show over the front rows
  const piano = group(-5.6, 0.7, 1.5, Math.PI - 0.5); // keyboard toward the audience
  const caseGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false }).rotateX(Math.PI / 2);
  add(caseGeo, lacquer, -0.75, 0.95, -1.05, piano);
  const lid = add(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }).rotateX(Math.PI / 2), lacquer, -0.75, 0.97, -1.05, piano);
  lid.rotation.z = 0.5; lid.position.x = -0.75;
  for (const [x, z] of [[-0.6, -0.9], [0.6, -0.9], [-0.5, 0.9]]) add(new THREE.CylinderGeometry(0.05, 0.04, 0.63, 8), lacquer, x, 0.32, z, piano);
  add(new THREE.BoxGeometry(1.5, 0.05, 0.22), ivory, 0, 0.7, -1.15, piano);
  add(new THREE.BoxGeometry(0.8, 0.45, 0.35), velvet, 0, 0.22, -1.7, piano); // the bench
  // a harp
  const harp = group(5.8, 0.5, 1.7, -0.5);
  add(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 10), M.gilt, -0.4, 0.9, 0, harp);
  add(new THREE.BoxGeometry(0.22, 1.6, 0.18), M.walnut, 0.15, 0.85, 0, harp).rotation.z = 0.35;
  add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.4, 1.8, 0), new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0.45, 1.65, 0)), 12, 0.045, 6), M.gilt, 0, 0, 0, harp);
  const sp = [];
  for (let i = 0; i < 12; i++) { const k = i / 11, x = -0.32 + k * 0.72; sp.push(x, 1.75 - k * 0.1, 0, x, 0.25 + k * 0.6, 0); }
  harp.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), new THREE.LineBasicMaterial({ color: C.giltHi })));
  // chairs and music stands, each with a little lamp on its score
  for (let i = 0; i < 6; i++) {
    const x = -3.1 + i * 1.25, z = 1.9 + (i % 2) * 0.5, st = group(x, 0.1, z);
    add(new THREE.BoxGeometry(0.45, 0.06, 0.45), M.walnut, 0, 0.48, 0.45, st);
    add(new THREE.BoxGeometry(0.45, 0.5, 0.05), M.walnut, 0, 0.73, 0.68, st);
    add(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6), M.gold, 0, 0.5, 0, st);
    const desk = add(new THREE.BoxGeometry(0.5, 0.36, 0.02), ivory, 0, 1.05, 0.02, st); desk.rotation.x = 0.35;
    lit(0, 1.27, -0.02, 0.22, st);
  }

  /* ---------- The house ---------- */
  // banners high on the side walls, rippling in the draught
  const banners = [];
  const bannerTex = canvasTex(128, 320, (c, w, h) => {
    c.fillStyle = hex(C.wings[2].clone().multiplyScalar(0.8)); c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w / 2, h - 40); c.lineTo(0, h); c.fill();
    c.strokeStyle = hex(C.gold); c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 70);
    c.fillStyle = hex(C.gold); c.beginPath(); c.arc(w / 2, 120, 30, 0, Math.PI * 2); c.fill(); c.fillStyle = hex(C.wings[2].clone().multiplyScalar(0.8)); c.beginPath(); c.arc(w / 2, 120, 18, 0, Math.PI * 2); c.fill();
  });
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  for (const s of [-1, 1]) for (const z of [7.75, 13.5]) {
    const geo = new THREE.PlaneGeometry(1.1, 2.8, 4, 12), m = add(geo, bannerMat, s * 10.7, 11.2, z);
    m.rotation.y = -s * Math.PI / 2; add(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 6), M.gold, s * 10.7, 12.62, z).rotation.x = Math.PI / 2;
    banners.push({ geo, base: Float32Array.from(geo.attributes.position.array), seed: Math.random() * 9 });
  }

  // busts on plinths at the corners of the stage
  for (const s of [-1, 1]) {
    const b = group(s * 9.7, 0.1, 1.4);
    add(new THREE.BoxGeometry(0.8, 1.6, 0.8), M.marble, 0, 0.8, 0, b);
    add(new THREE.BoxGeometry(0.9, 0.08, 0.9), M.gilt, 0, 1.62, 0, b);
    add(new THREE.SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.marble, 0, 1.66, 0, b).scale.set(1.2, 0.6, 0.7);
    add(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 12), M.marble, 0, 2.0, 0, b);
    add(new THREE.SphereGeometry(0.21, 20, 14), M.marble, 0, 2.27, 0.02, b).scale.set(0.9, 1.1, 1);
  }
  // sconces between the pilasters, and lamps at the aisle end of every row
  for (const s of [-1, 1]) for (const z of [3, 6, 9, 12, 15]) {
    add(new THREE.BoxGeometry(0.2, 0.5, 0.2), M.gilt, s * 10.92, 4.4, z);
    lit(s * 10.75, 4.85, z, 0.55);
  }
  for (let r = 0; r < 12; r++) for (const s of [-1, 1]) lit(s * 1.05, 0.3 * (r + 1) + 0.12, 3.75 + r * 1.1, 0.18);

  return {
    update(dt, t) {
      if (calm()) return;
      for (const b of banners) { // ripples grow toward the free hem
        const p = b.geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const y = b.base[i * 3 + 1], x = b.base[i * 3], k = (1.4 - y) / 2.8; p.setZ(i, k * 0.12 * Math.sin(t * 1.6 + y * 2.2 + b.seed + x)); }
        p.needsUpdate = true; b.geo.computeVertexNormals();
      }
      for (const m of moths) { // fluttering, erratic orbits round the bulb
        m.a += dt * m.sp * (0.6 + 0.4 * Math.sin(t * 3 + m.seed));
        m.m.position.set(bulb.x + Math.cos(m.a) * m.r, bulb.y + 0.15 * Math.sin(t * 4.7 + m.seed), bulb.z + Math.sin(m.a) * m.r * 0.8);
        m.m.scale.setScalar(0.06 + 0.03 * Math.abs(Math.sin(t * 30 + m.seed)));
      }
      if (flames.length) for (let k = rate(5, dt); k > 0; k--) emit('embers', flames[(Math.random() * flames.length) | 0].f.getWorldPosition(new THREE.Vector3()), 1, 0.05);
      for (const f of flames) f.f.scale.setScalar(f.s * (0.85 + 0.15 * Math.sin(t * 12 + f.seed) * Math.sin(t * 7.7 + f.seed * 2)));
      ball.rotation.y += dt * 0.25;
      rings.forEach((m, i) => { m.rotation.y += dt * (0.2 + i * 0.12); m.rotation.x += dt * 0.05 * (i - 1); });
      for (const w of swings) w.o.rotation.z = 0.02 * Math.sin(t * 0.8 + w.seed);
    },
  };
}
