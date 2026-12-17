// Check the dig comic models: node tools/dig-models-check.mjs [crew trench cave ...]
// Each models/dig-<name>.glb must exist, weigh at most 400 KB and carry every node name the stage looks up.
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
  const missing = (name === 'crew' ? crewNodes() : setNodes(name)).filter((n) => !have.has(n));
  if (missing.length) fail(`missing nodes ${missing.join(', ')}`);
  if (name === 'crew' && !(json.materials || []).some((m) => m.name === 'geode-eye')) fail('no material named geode-eye');
  if (failed === before) console.log(`ok   ${file}: ${kb.toFixed(0)} KB, ${have.size} nodes`);
}
if (failed) { console.log(`${failed} problem(s)`); process.exit(1); }
console.log('All dig models pass.');
