// Trains the ?demo=1 creature with the real school on its own request, body, grounds and picks (store.js demo()),
// practising until it looks ready and passes its proving, then writes js/menagerie/demo-brain.js (rounded, compact).
// Run: node tools/menagerie-demo.mjs        Rebuild after changing the school, the world, the points or the demo.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'js', 'menagerie');
const load = (f) => import(pathToFileURL(join(root, f)).href);
globalThis.localStorage = { getItem: () => null, setItem() {} };
const St = await load('store.js');
const { createSchool } = await load('school.js');
const { toJSON, fromJSON } = await load('brain.js');
const { evaluate } = await load('evolve.js');
const { points, isPass, needOf } = await load('points.js');
const { hashSeed } = await load('rng.js');

const ROUNDS = 30;
const r2 = (x) => Math.round(x * 100) / 100;
const a = St.demo().active, q = a.request;
const school = createSchool({ body: a.body, request: q, grounds: St.homesOf(a), saved: { picks: a.picks } });
// Its first proving, as prove.js runs it (returned 0)
const proving = (b) => [0, 1, 2].reduce((t, i) => t + points(q, evaluate(b, a.body, q, q.site, hashSeed(q.seed, 'prove', 0, i)).tally), 0) / 3;
for (let k = 1; k <= ROUNDS; k++) {
  const r = await school.practise(), j = toJSON(school.best);
  j.w1 = j.w1.map(r2); j.w2 = j.w2.map(r2); if (j.q) j.q = j.q.map(r2);
  const avg = proving(fromJSON(j));
  console.log(`practice ${k}: now ${r.after.toFixed(2)}${r.ready ? ' (ready)' : ''}, proving ${avg.toFixed(2)} of ${needOf(q)} needed`);
  if (!r.ready || !isPass(q, avg)) continue;
  const { gen, now } = school.save();
  const text = `// The ?demo=1 creature's brain, trained by the school on the demo's picks. Made by node tools/menagerie-demo.mjs: do not edit.\nexport default ${JSON.stringify({ gen, now: r2(now), brain: j })};\n`;
  writeFileSync(join(root, 'demo-brain.js'), text);
  console.log(`wrote demo-brain.js, ${text.length} bytes`);
  process.exit(0);
}
console.error(`no ready brain that passes in ${ROUNDS} practices`);
process.exit(1);
