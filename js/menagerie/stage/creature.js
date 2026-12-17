// A creature in 3D: a soft glass body with its real network inside, lit by what the brain is doing right now.
// Its parts show its senses (eyes, nose, whiskers, antennae, memory loop, fins). Front is local +x; world
// (x, y, heading) maps to three.js (x, 0, y) turned by -heading. Ghosts (the rest of a generation) are a faint
// body and feet only, so a whole population stays cheap.
import * as THREE from 'three';
import { skin, glow, MAT } from './look.js';

const G = {}; // shared geometries
const geo = (k, make) => { if (!G[k]) { G[k] = make(); G[k].userData.shared = true; } return G[k]; };
const sphere = () => geo('sphere', () => new THREE.SphereGeometry(1, 32, 20));
const small = () => geo('small', () => new THREE.SphereGeometry(1, 12, 8));
const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.userData.shared = true; return o; };
const tube = (pts, r, m) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 16, r, 6), m); o.castShadow = true; return o; };
/** Free geometry and materials this creature made (never the shared ones). */
function free(root) {
  root.traverse((o) => {
    if (!o.userData.shared) o.geometry?.dispose();
    if (o.material && !o.material.userData.shared) o.material.dispose();
  });
}
const TMP = new THREE.Color(), POS = new THREE.Color('#FFE29A'), NEG = new THREE.Color('#9FB8FF'), DIM = new THREE.Color('#5A4A2A');

/**
 * body: { senses: [], neurons, move }. opts: tint, ghost, size (body radius in world units), brain.
 * Returns { group, place(agent), light(act), setBrain(brain), animate(dt, t), speed, dispose() }.
 */
export function createCreature(body, { tint = '#A8C85A', ghost = false, size = 0.62, brain = null } = {}) {
  const group = new THREE.Group(), rig = new THREE.Group(); // group: placement; rig: the body, which bobs
  group.add(rig);
  group.scale.setScalar(size);
  const has = (id) => body.senses?.includes(id);
  const skinMat = skin(tint, ghost);
  const shell = mesh(sphere(), skinMat, !ghost);
  shell.scale.set(1.08, 0.86, 1.0); shell.position.y = 0.78;
  rig.add(shell);
  const footMat = ghost ? skinMat : new THREE.MeshStandardMaterial({ color: new THREE.Color(tint).multiplyScalar(0.35), roughness: 0.35 });
  const feet = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = mesh(small(), footMat, !ghost);
    f.scale.set(0.25, 0.12, 0.2); f.position.set(sx * 0.42, 0.12, sz * 0.48);
    group.add(f); feet.push(f);
  }
  const parts = { group, rig, shell, feet, speed: 0, eyes: [], pupils: [], antennae: [], beads: null, lines: null, brain: null };
  if (!ghost) dress(parts, has, body);
  if (brain && !ghost) setBrain(brain);

  /* ---------- The network inside ---------- */
  function setBrain(b) {
    if (parts.net) { rig.remove(parts.net); free(parts.net); }
    parts.brain = b;
    const net = new THREE.Group(), layers = [Math.min(b.nIn + b.nMem, 24), b.nHid, b.nOut], beads = [];
    const xs = [0.34, 0, -0.34];
    layers.forEach((n, li) => {
      const cols = li === 0 ? Math.ceil(n / 6) : 1, rows = Math.ceil(n / cols);
      for (let k = 0; k < n; k++) {
        const c = Math.floor(k / rows), r = k % rows;
        const y = 0.8 + (rows > 1 ? (r / (rows - 1) - 0.5) * 0.5 : 0), z = (cols > 1 ? (c / (cols - 1) - 0.5) * 0.4 : 0) + (li === 0 ? 0 : (k % 2 ? 0.08 : -0.08));
        const m = glow(DIM, 1);
        const o = mesh(small(), m, false);
        o.scale.setScalar(li === 0 ? 0.035 : 0.05);
        o.position.set(xs[li] + (li === 0 ? c * 0.02 : 0), y, li === 0 ? z : (k / Math.max(1, n - 1) - 0.5) * 0.45);
        net.add(o); beads.push({ o, m, layer: li, k });
      }
    });
    // Threads for the strongest connections, input to hidden and hidden to output (a few dozen, not hundreds)
    const of = (li, k) => beads.find((x) => x.layer === li && x.k === k);
    const pairs = [];
    const nRows = b.nIn + b.nMem;
    for (let i = 0; i < Math.min(nRows, 24); i++) for (let j = 0; j < b.nHid; j++) if (!b.cut1[i * b.nHid + j]) pairs.push({ a: of(0, i), z: of(1, j), w: b.w1[i * b.nHid + j] });
    for (let j = 0; j < b.nHid; j++) for (let o = 0; o < b.nOut; o++) if (!b.cut2[j * b.nOut + o]) pairs.push({ a: of(1, j), z: of(2, o), w: b.w2[j * b.nOut + o] });
    pairs.sort((p, q) => Math.abs(q.w) - Math.abs(p.w));
    const keep = pairs.slice(0, 60), pos = new Float32Array(keep.length * 6), col = new Float32Array(keep.length * 6);
    keep.forEach((p, i) => { pos.set([...p.a.o.position.toArray(), ...p.z.o.position.toArray()], i * 6); });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    lg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }));
    net.add(lines);
    rig.add(net);
    Object.assign(parts, { net, beads, lines, keep });
    light(null);
  }

  /** act = brain state's act { in, hid, out } (null: resting). Beads glow with |activation|, warm or cool by sign. */
  function light(act) {
    if (!parts.beads) return;
    const val = (layer, k) => { if (!act) return 0.15; const a = layer === 0 ? act.in : layer === 1 ? act.hid : act.out; return a && k < a.length ? a[k] : 0; };
    for (const bd of parts.beads) {
      const v = val(bd.layer, bd.k), s = Math.min(1, Math.abs(v));
      bd.m.emissive.copy(v >= 0 ? POS : NEG).lerp(DIM, 1 - s);
      bd.m.emissiveIntensity = 0.6 + s * 5;
    }
    const col = parts.lines.geometry.attributes.color;
    parts.keep.forEach((p, i) => {
      const flow = Math.min(1, Math.abs(val(p.a.layer, p.a.k) * p.w));
      TMP.copy(p.w >= 0 ? POS : NEG).lerp(DIM, 1 - (0.25 + flow * 0.75));
      col.setXYZ(i * 2, TMP.r, TMP.g, TMP.b); col.setXYZ(i * 2 + 1, TMP.r, TMP.g, TMP.b);
    });
    col.needsUpdate = true;
  }

  /* ---------- Life ---------- */
  let blinkAt = 1 + Math.random() * 3, walk = Math.random() * 6;
  function animate(dt, t) {
    const v = parts.speed;
    walk += dt * (2 + v * 6);
    rig.position.y = Math.abs(Math.sin(walk)) * 0.06 * Math.min(1, 0.3 + v);
    shell.scale.y = 0.86 - Math.abs(Math.sin(walk)) * 0.03;
    feet.forEach((f, i) => { f.position.y = 0.12 + Math.max(0, Math.sin(walk + (i % 2 ? Math.PI : 0))) * 0.08 * Math.min(1, v * 2); });
    if (parts.eyes.length) {
      blinkAt -= dt;
      const shut = blinkAt < 0 && blinkAt > -0.12;
      if (blinkAt < -0.12) blinkAt = 2 + Math.random() * 4;
      for (const e of parts.eyes) e.scale.y = shut ? 0.03 : 0.22;
      parts.pupils.forEach((p) => { p.visible = !shut; });
    }
    parts.antennae.forEach((a, i) => { a.rotation.x = Math.sin(t * 2.2 + i) * 0.12; a.rotation.z = Math.sin(t * 1.7 + i * 2) * 0.08; });
  }

  function place(agent) {
    group.position.set(agent.x, 0, agent.y);
    group.rotation.y = -agent.heading;
    parts.speed = agent.speed / 3;
    if (agent.state && parts.beads) light(agent.state.act);
  }

  return {
    group, place, light, setBrain, animate,
    get speed() { return parts.speed; }, set speed(v) { parts.speed = v; },
    /** A ghost's opacity (fades between generations); 1 = its usual faintness. */
    set opacity(v) { if (ghost) { skinMat.opacity = 0.16 * v; group.visible = v > 0.01; } },
    dispose() { free(group); skinMat.dispose(); footMat.dispose(); },
  };
}

// Eyes, nose, whiskers, antennae, memory loop and fins: the senses, so a glance tells you what it can perceive
function dress(parts, has, body) {
  const { rig } = parts;
  if (has('eyes')) for (const sz of [-1, 1]) {
    const e = mesh(sphere(), MAT.ivory); e.scale.set(0.18, 0.22, 0.22); e.position.set(0.86, 1.02, sz * 0.34); rig.add(e); parts.eyes.push(e);
    const p = mesh(small(), MAT.ink, false); p.scale.set(0.06, 0.12, 0.12); p.position.set(1.02, 1.02, sz * 0.34); rig.add(p); parts.pupils.push(p);
  }
  if (has('nose')) { const n = mesh(small(), new THREE.MeshStandardMaterial({ color: '#C23B2E', roughness: 0.2 })); n.scale.setScalar(0.09); n.position.set(1.06, 0.74, 0); rig.add(n); }
  if (has('whiskers')) for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) {
    const y = 0.7 + 0.07 * (k - 1);
    rig.add(tube([[0.98, y, sz * 0.12], [1.15, y, sz * 0.4], [1.2, y + 0.05 * (k - 1), sz * (0.75 + 0.06 * k)]], 0.008, MAT.dark));
  }
  if (has('antennae')) for (const sz of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(0.45, 1.42, sz * 0.25);
    a.add(tube([[0, 0, 0], [0.15, 0.45, sz * 0.12], [0.38, 0.72, sz * 0.34], [0.62, 0.74, sz * 0.5]], 0.02, MAT.dark));
    const tip = mesh(small(), glow('#FFD36E', 3), false); tip.scale.setScalar(0.075); tip.position.set(0.62, 0.74, sz * 0.5); a.add(tip);
    rig.add(a); parts.antennae.push(a);
  }
  if (has('memory')) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 12, 48), MAT.gilt); loop.position.set(-0.55, 1.45, 0); loop.castShadow = true; rig.add(loop);
    const bead = mesh(small(), glow('#B8F06A', 4), false); bead.scale.setScalar(0.07); bead.position.set(-0.55, 1.77, 0); rig.add(bead); parts.memoryBead = bead;
  }
  if (has('fins') || body.move === 'fins') for (const sz of [-1, 1]) {
    const f = mesh(sphere(), skin('#7FD1C4')); f.scale.set(0.38, 0.23, 0.05); f.position.set(-0.1, 0.62, sz * 1.02); f.rotation.x = sz * 0.35; rig.add(f);
  }
}
