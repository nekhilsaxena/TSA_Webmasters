// Check the dig comic models: node tools/dig-models-check.mjs [crew trench cave ...]
// Each models/dig-<name>.glb must exist, weigh at most 400 KB and carry every node name the stage looks up;
// the crew's heads, arms, faces and tools must also sit where pose code expects them.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { CREW, MOODS, SETS, NAMED_MARKS } from '../js/learn/dig/rules.js';
import { TOOLS } from '../js/learn/dig/pose.js';

const MAX = 400 * 1024;

function crewNodes() {
  const names = ['pip-lamp', 'geode', 'geode-shell', 'geode-crystals', 'geode-eye', 'geode-top'];
  for (const who of Object.keys(CREW).filter((w) => w !== 'geode')) {
    names.push(who, `${who}-head`, `${who}-arm-l`, `${who}-arm-r`, `${who}-head-top`);
    for (const mood of MOODS) names.push(`${who}-face-${mood}`);
    names.push(...Object.values(TOOLS[who]));
  }
  return names;
}

// Pose code turns heads at the neck and arms at the shoulders and shows faces and tools by name,
// so origins and parents are part of the contract too. Returns a list of problems.
function crewShape(json) {
  const errs = [];
  const nodes = json.nodes || [];
  const by = (name) => nodes.find((n) => n.name === name);
  const near = (a, b, tol = 0.03) => Math.abs(a - b) <= tol;
  const t = (n) => n?.translation || [0, 0, 0];
  const kids = (n) => new Set((n?.children || []).map((i) => nodes[i].name));
  const bounds = (n) => { // POSITION min/max of every primitive of the node's mesh
    const ps = n?.mesh === undefined ? [] : json.meshes[n.mesh].primitives.map((p) => json.accessors[p.attributes.POSITION]);
    return { min: Math.min(...ps.map((a) => a.min[1])), max: Math.max(...ps.map((a) => a.max[1])) };
  };
  for (const who of Object.keys(CREW).filter((w) => w !== 'geode')) {
    const root = by(who), head = by(`${who}-head`);
    if (!kids(root).has(`${who}-head`)) errs.push(`${who}-head is not a child of ${who}`);
    if (!near(t(head)[1], 0.95)) errs.push(`${who}-head neck at y ${t(head)[1].toFixed(2)}, expected about 0.95`);
    for (const [side, x] of [['l', 0.3], ['r', -0.3]]) {
      const arm = by(`${who}-arm-${side}`);
      if (!kids(root).has(`${who}-arm-${side}`)) errs.push(`${who}-arm-${side} is not a child of ${who}`);
      if (!near(t(arm)[0], x)) errs.push(`${who}-arm-${side} shoulder at x ${t(arm)[0].toFixed(2)}, expected about ${x}`);
      const b = bounds(arm);
      if (!(b.max < 0.12 && b.min < -0.35)) errs.push(`${who}-arm-${side} does not hang along -y from its shoulder`);
    }
    const inHead = kids(head);
    for (const n of [...MOODS.map((m) => `${who}-face-${m}`), `${who}-head-top`]) if (!inHead.has(n)) errs.push(`${n} is not a child of ${who}-head`);
    const inArm = kids(by(`${who}-arm-r`));
    for (const n of Object.values(TOOLS[who])) if (!inArm.has(n)) errs.push(`${n} is not a child of ${who}-arm-r`);
    const tall = t(head)[1] + bounds(head).max - bounds(root).min;
    if (tall < 1.35 || tall > 1.7) errs.push(`${who} is ${tall.toFixed(2)} m tall, expected about 1.5`);
  }
  if (!kids(by('pip-head')).has('pip-lamp')) errs.push('pip-lamp is not a child of pip-head');
  const g = kids(by('geode'));
  for (const n of ['geode-shell', 'geode-crystals', 'geode-eye', 'geode-top']) if (!g.has(n)) errs.push(`${n} is not a child of geode`);
  const eye = by('geode-eye');
  const eyeMats = eye?.mesh === undefined ? [] : json.meshes[eye.mesh].primitives.map((p) => json.materials[p.material]?.name);
  if (!eyeMats.includes('geode-eye')) errs.push('geode-eye does not use the geode-eye material');
  return errs;
}

const setNodes = (set) => [`set-${set}`, 'mark-left', 'mark-center', 'mark-right', ...NAMED_MARKS[set].map((m) => `mark-${m}`), 'cam-wide', 'cam-low', 'cam-top', 'light-1', 'light-2', 'plinth', 'case'];

// A quaternion [x, y, z, w] turning vector v.
function turn([x, y, z, w], [vx, vy, vz]) {
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx];
}

// The plinth's top is the floor: marks stand on it (a named mark may stand on a step), facing the front.
// Lanterns (light-1..n, n >= 2, glass material 'lantern-glass'), marks and cameras sit inside the case's
// edges; cameras look down their -z at mark-center. Sets are built unturned (only cameras and marks turn),
// so world positions are the sum of translations.
function setShape(set, json) {
  const errs = [];
  const nodes = json.nodes || [];
  const parent = new Map();
  nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const at = (i) => { const p = [0, 0, 0]; for (let k = i; k !== undefined; k = parent.get(k)) (nodes[k].translation || [0, 0, 0]).forEach((v, j) => { p[j] += v; }); return p; };
  const idx = (name) => nodes.findIndex((n) => n.name === name);
  const box = (name) => { // world bounds of a named mesh node
    const i = idx(name), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    if (i < 0 || nodes[i].mesh === undefined) return null;
    const p = at(i);
    for (const pr of json.meshes[nodes[i].mesh].primitives) {
      const a = json.accessors[pr.attributes.POSITION];
      for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], p[j] + a.min[j]); hi[j] = Math.max(hi[j], p[j] + a.max[j]); }
    }
    return { lo, hi };
  };
  const plinth = box('plinth'), glass = box('case');
  if (!plinth || !glass) return [`${plinth ? '' : 'plinth '}${glass ? '' : 'case '}mesh node missing`];
  const floor = plinth.hi[1];
  const inside = (p) => p.every((v, j) => (j === 1 ? v > floor - 0.1 : v > glass.lo[j]) && v < glass.hi[j]);
  const marks = ['left', 'center', 'right', ...NAMED_MARKS[set]].map((m) => [`mark-${m}`, idx(`mark-${m}`)]);
  marks.forEach(([name, i], k) => {
    const p = at(i), lift = p[1] - floor;
    if (!inside(p)) errs.push(`${name} is outside the case`);
    if (k < 3 ? Math.abs(lift) > 0.1 : lift < -0.1 || lift > 0.7) errs.push(`${name} is ${lift.toFixed(2)} m above the plinth's top, not on the floor`);
    if (turn(nodes[i].rotation || [0, 0, 0, 1], [0, 0, 1])[2] < 0.5) errs.push(`${name} does not face the front (+z)`);
  });
  const lights = nodes.map((n) => /^light-(\d+)$/.exec(n.name || '')?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
  if (lights.length < 2 || lights.some((n, k) => n !== k + 1)) errs.push(`lights ${lights.join(', ')}: expected light-1..n with n >= 2`);
  for (const n of lights) if (!inside(at(idx(`light-${n}`)))) errs.push(`light-${n} is outside the case`);
  if (!(json.materials || []).some((m) => m.name === 'lantern-glass')) errs.push('no lantern-glass material');
  const centre = at(marks[1][1]);
  for (const shot of ['wide', 'low', 'top']) {
    const i = idx(`cam-${shot}`), p = at(i), q = nodes[i].rotation || [0, 0, 0, 1];
    if (!inside(p)) errs.push(`cam-${shot} is outside the case`);
    const f = turn(q, [0, 0, -1]), d = centre.map((v, j) => v - p[j]), len = Math.hypot(...d);
    if (f.reduce((s, v, j) => s + v * d[j] / len, 0) < 0.75) errs.push(`cam-${shot} does not look down its -z toward mark-center`);
    if (turn(q, [0, 1, 0])[1] <= 0) errs.push(`cam-${shot} is upside down`);
  }
  return errs;
}

// The GLB's JSON chunk: 12-byte header, then chunk length (uint32) and type 'JSON'.
function gltfJSON(buf) {
  if (buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('not a GLB');
  const len = buf.readUInt32LE(12);
  if (buf.toString('latin1', 16, 20) !== 'JSON') throw new Error('first chunk is not JSON');
  return JSON.parse(buf.toString('utf8', 20, 20 + len));
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : ['crew', ...Object.keys(SETS)];
let failed = 0;
for (const name of names) {
  const file = `models/dig-${name}.glb`;
  const before = failed;
  const fail = (m) => { failed++; console.log(`FAIL ${file}: ${m}`); };
  if (name !== 'crew' && !SETS[name]) { fail('unknown model name'); continue; }
  if (!existsSync(file)) { fail('missing'); continue; }
  const kb = statSync(file).size / 1024;
  if (kb * 1024 > MAX) fail(`${kb.toFixed(0)} KB, 400 KB at most`);
  const json = gltfJSON(readFileSync(file));
  const have = new Set((json.nodes || []).map((n) => n.name));
  const dupes = (json.nodes || []).map((n) => n.name).filter((n) => /\.\d{3}$/.test(n || ''));
  if (dupes.length) fail(`duplicate names from Blender: ${dupes.join(', ')}`);
  const missing = (name === 'crew' ? crewNodes() : setNodes(name)).filter((n) => !have.has(n));
  if (missing.length) fail(`missing nodes ${missing.join(', ')}`);
  if (name === 'crew' && !missing.length) crewShape(json).forEach(fail);
  if (name !== 'crew' && !missing.length) setShape(name, json).forEach(fail);
  if (failed === before) console.log(`ok   ${file}: ${kb.toFixed(0)} KB, ${have.size} nodes`);
}
if (failed) { console.log(`${failed} problem(s)`); process.exit(1); }
console.log('All dig models pass.');
