// The pass bar: simulated players raise creatures with the real school and prove them against the letter's need.
// Run: node tools/menagerie-bar.mjs                      every row, in parallel; prints a table, exits 1 on any miss
//      node tools/menagerie-bar.mjs <first|forage|courier|survey|messenger|desk> [twist] [careful|slip|random]   one row
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFile } from 'node:child_process';
import { cpus } from 'node:os';

const here = fileURLToPath(import.meta.url), root = join(dirname(here), '..', 'js', 'menagerie');
const load = (f) => import(pathToFileURL(join(root, f)).href);
const { rng, hashSeed } = await load('rng.js');
const { generateRequest, firstRequest, fitGround, GROUNDS } = await load('jobs.js');
const { points, isPass } = await load('points.js');
const { evaluate } = await load('evolve.js');
const { createSchool } = await load('school.js');

const WHO = ['careful', 'slip', 'random'], TWISTS = ['dark', 'newfood', 'thorns', 'big', 'maze', 'water', 'lookalike'];
// [row, policy, players, picks, bar]: slip passes at least bar; random at most bar, and not at a higher rate than slip
// (jobs with one obvious good thing sit near half even when picked at random).
const ROWS = [['first', 'slip', 20, 6, 16], ['first', 'random', 20, 6, 12],
  ...['messenger', 'forage', 'courier', 'survey'].flatMap((j) => [[j, 'slip', 20, 10, 16], [j, 'random', 20, 10, 12]]), ['desk', 'slip', 20, 10, 16]];

// Search a few letters for one that fits; never endlessly (some jobs do not exist at some reputations).
function find(test, seedOf, rep, cap = 400) {
  for (let i = 0; i < cap; i++) { const q = generateRequest(seedOf(i), rep); if (test(q)) return q; }
  throw new Error(`no letter found at reputation ${rep} in ${cap} tries`);
}
// A reputation 3 letter of this job with its twist taken out: the base ground fitted to the job, as the generator builds it.
function plain(job, p) {
  const q = find((r) => r.job === job, (i) => hashSeed('bar', job, p, i), 3), id = q.suggest.grounds[0], base = GROUNDS[id];
  const good = q.good.filter((k) => base.foods[k]), bad = q.bad.filter((k) => base.foods[k]);
  const senses = q.suggest.body.senses.filter((s) => s !== 'whiskers' || job === 'survey' || job === 'courier');
  return { ...q, good, bad, twists: [], site: fitGround({ ...q, good }, base), suggest: { body: { ...q.suggest.body, senses, move: 'legs' }, grounds: [id] } };
}
function withTwist(job, twist, p) {                     // the first reputation that offers this twist on this job
  for (let rep = 2; rep <= 6; rep++) try { return find((r) => r.job === job && r.twists.includes(twist), (i) => hashSeed('bar', job, twist, p, i), rep, 150); } catch {}
  throw new Error(`${job} never gets ${twist}`);
}
const seen = new Set();
function desk(p) {                                       // the real desk's seeds, reputations 0 to 6; prefer a twist not seen yet
  const rep = p % 7, at = (i) => generateRequest(hashSeed('desk', 1 + p * 50 + i, rep), rep);
  for (let i = 0; i < 50; i++) { const q = at(i); if (q.twists.some((t) => !seen.has(t))) { q.twists.forEach((t) => seen.add(t)); return q; } }
  return at(0);
}

// One player: watch, pick (slip: the most points but 1 in 4 at random), practise, prove when ready. Returns the pick it passed at, or 0.
async function player(q, p, who, picks) {
  const homes = q.suggest.grounds.length ? q.suggest.grounds.map((id) => fitGround(q, GROUNDS[id])) : [q.site]; // store.homesOf
  const body = q.suggest.body, s = createSchool({ body, request: q, grounds: homes }), R = rng(hashSeed('player', who, p));
  for (let k = 1, attempt = 0; k <= picks; k++) {
    const pts = (await s.watch()).tallies.map((t) => points(q, t));
    const slip = who === 'random' || (who === 'slip' && R() < 0.25);
    s.pick(slip ? Math.floor(R() * 3) : pts.indexOf(Math.max(...pts)));
    if (!(await s.practise()).ready) continue;
    let t = 0;
    for (let room = 0; room < 3; room++) t += points(q, evaluate(s.best, body, q, q.site, hashSeed(q.seed, 'prove', attempt, room)).tally);
    attempt++;
    if (isPass(q, t / 3)) return k;
  }
  return 0;
}

async function row(name, twist, who) {
  const [, , n, picks, bar] = ROWS.find((r) => r[0] === name && r[1] === who) || ROWS.find((r) => r[0] === name) || [name, who, 20, 10, 16];
  const t0 = Date.now(), out = [], tw = [];
  let pass = 0;
  for (let p = 0; p < n; p++) {
    const q = name === 'first' ? firstRequest(hashSeed('bar', 'first', p)) : name === 'desk' ? desk(p) : twist ? withTwist(name, twist, p) : plain(name, p);
    const k = await player(q, p, who, picks);
    pass += k ? 1 : 0; out.push((k || '-') + (name === 'desk' && q.twists.length ? `:${q.twists.join('+')}` : '')); tw.push(...q.twists);
    // Stop once settled: slip must reach bar, random must stay at or under it.
    if (who === 'random' ? pass > bar || pass + n - p - 1 <= bar : pass >= bar || pass + n - p - 1 < bar) break;
  }
  const ok = who === 'random' ? pass <= bar : pass >= bar, played = out.length;
  const missed = name === 'desk' ? ` | twists never drawn: ${TWISTS.filter((t) => !tw.includes(t)).join(', ') || 'none'}` : '';
  return { ok, line: `${ok ? 'pass' : 'MISS'}  ${[name, twist, who].filter(Boolean).join(' ').padEnd(22)} ${pass} of ${played} played (${who === 'random' ? 'at most' : 'at least'} ${bar} of ${n}) | ${Math.round((Date.now() - t0) / 1000)} s | ${out.join(' ')}${missed}` };
}

const args = process.argv.slice(2);
if (args.length) {
  const who = args.find((a) => WHO.includes(a)) || 'slip', twist = args.slice(1).find((a) => !WHO.includes(a));
  const r = await row(args[0], twist, who);
  console.log(r.line);
  process.exit(r.ok ? 0 : 1);
}
// Every row, one child process each, at most one per core less one (and no more than 6).
const queue = ROWS.slice(), lines = [], rate = (l) => { const m = l.text.match(/ (\d+) of (\d+) played/); return m ? m[1] / m[2] : 1; }, width = Math.max(1, Math.min(6, cpus().length - 1));
const next = () => {
  const r = queue.shift();
  if (!r) return Promise.resolve();
  return new Promise((done) => execFile(process.execPath, [here, r[0], r[1]], { maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
    lines.push({ key: ROWS.indexOf(r), ok: !err, text: (stdout || stderr || String(err)).trim() }); done();
  })).then(next);
};
const t0 = Date.now();
await Promise.all(Array.from({ length: width }, next));
for (const l of lines) {                                 // random may not pass at a higher rate than slip on the same job
  const r = ROWS[l.key], slip = lines.find((x) => ROWS[x.key][0] === r[0] && ROWS[x.key][1] === 'slip');
  if (r[1] === 'random' && slip && rate(l) > rate(slip)) { l.ok = false; l.text = l.text.replace(/^pass/, 'MISS') + ' | above slip'; }
}
lines.sort((a, b) => a.key - b.key).forEach((l) => console.log(l.text));
console.log(`${lines.filter((l) => l.ok).length} of ${lines.length} rows pass in ${Math.round((Date.now() - t0) / 60000)} min`);
process.exit(lines.every((l) => l.ok) ? 0 : 1);
