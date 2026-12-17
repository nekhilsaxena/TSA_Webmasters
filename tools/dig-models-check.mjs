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

const setNodes = (set) => [`set-${set}`, 'mark-left', 'mark-center', 'mark-right', ...NAMED_MARKS[set].map((m) => `mark-${m}`), 'cam-wide', 'cam-low', 'cam-top', 'light-1'];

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
  if (failed === before) console.log(`ok   ${file}: ${kb.toFixed(0)} KB, ${have.size} nodes`);
}
if (failed) { console.log(`${failed} problem(s)`); process.exit(1); }
console.log('All dig models pass.');
