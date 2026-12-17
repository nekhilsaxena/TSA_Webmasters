// run node tools/menagerie-bar.mjs to compare how often different players pass. add a job like
// forage to test one row
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { cpus } from 'node:os';

const here = fileURLToPath(import.meta.url), root = join(dirname(here), '..', 'js', 'menagerie');
const load = (f) => import(pathToFileURL(join(root, f)).href);
const { rng, hashSeed } = await load('rng.js');
const { generateRequest, firstRequest, EASE, fitGround, GROUNDS } = await load('jobs.js');
const { points, isPass } = await load('points.js');
const { evaluate } = await load('evolve.js');
const { createSchool } = await load('school.js');
const { createWorld, createAgent, step, STEPS, RADIUS } = await load('world.js');
const { createClock, startNudge, endNudge, teach, heading } = await load('nudge.js');

export const PLAY = 7000; // how long the player sees a run in milliseconds
const WHO = ['slip', 'watcher', 'wrong', 'random'], TWISTS = ['dark', 'newfood', 'thorns', 'big', 'maze', 'water', 'lookalike'];
// set the passing cutoffs for each way of playing
const ROWS = [['first', 'slip', 20, 6, 16], ['first', 'random', 20, 6, 12], ['first', 'wrong', 20, 6, 2], ['first', 'watcher', 20, 6, null],
  ...['messenger', 'forage', 'courier', 'survey'].flatMap((j) => [[j, 'slip', 20, 10, 16], [j, 'random', 20, 10, 12], [j, 'watcher', 20, 10, null],
    ...(j === 'forage' ? [[j, 'wrong', 20, 10, 2]] : [])]), ['desk', 'slip', 20, 10, 16]];
const atMost = (who) => who === 'random' || who === 'wrong';

// recreate the same three runs you'd see on the page
export function playRound(shown, body, request, hand, play = PLAY) {
  const clock = createClock(), ms = play / STEPS, lessons = [[], [], []];
  const worlds = shown.brains.map(() => createWorld(shown.ground, request, shown.seed));
  const agents = shown.brains.map((b, k) => createAgent(body, b, worlds[k]));
  let nudge = null, k = -1, free = 0, was = 'idle';
  const done = () => {
    const l = endNudge(nudge);
    nudge = null;
    if (!l) return;
    lessons[k].push(l);
    agents[k].brain = teach(agents[k].brain, body, request, shown.ground, hashSeed(shown.seed, 'copy', k, lessons[k].length), l);
  };
  for (let s = 0; s < STEPS; s++) {
    const now = s * ms;
    let phase = clock.tick(now);
    if (nudge && (phase !== 'following' || !hand.hold(now, worlds, agents))) { clock.release(now); done(); phase = clock.tick(now); }
    if (phase === 'idle' && was !== 'idle') free = now;
    was = phase;
    if (!nudge && phase === 'idle') {
      const p = hand.press(now, free, worlds, agents);
      if (p && (nudge = startNudge(worlds[p.k], agents[p.k], request, p.point))) { k = p.k; clock.press(now); was = clock.tick(now); } // no wait if the lamp kept it still
    }
    for (let i = 0; i < 3; i++) step(worlds[i], [agents[i]]);
  }
  if (nudge) done(); // keep what it learned even if the run cuts the nudge short
  return { brains: agents.map((a) => a.brain), tallies: agents.map((a) => a.tally), lessons };
}

// what the player can see
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const segD = (p, a, b) => { // how close p gets to the line from a to b
  const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy, t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L)) : 0;
  return Math.hypot(p.x - a.x - t * vx, p.y - a.y - t * vy);
};
const nearest = (a, list) => list.reduce((b, o) => (!b || d2(a, o) < d2(a, b) ? o : b), null);
const clearOfThorns = (w, p, gap) => w.thorns.every((t) => Math.hypot(p.x - t.x, p.y - t.y) > t.r + gap);
const inRoom = (w, p) => ({ x: Math.max(0.6, Math.min(w.w - 0.6, p.x)), y: Math.max(0.6, Math.min(w.h - 0.6, p.y)) });

// find a useful target for this job or return null
function goodAim(w, a, q) {
  if (w.lamp) { const d = w.doors.find((o) => o.cue === w.cues[a.round % w.cues.length]); return a.hold > 0 || !d ? null : { point: d }; }
  if (q.job === 'courier') {
    const g = w.goals[a.next];
    if (!g) return null;
    const t = nearest(a, w.thorns.filter((t) => segD(t, a, g) < t.r + RADIUS + 0.2));
    if (!t) return { point: g };
    const vx = g.x - a.x, vy = g.y - a.y, n = Math.hypot(vx, vy) || 1, cross = vx * (t.y - a.y) - vy * (t.x - a.x), off = t.r + RADIUS + 1;
    for (const side of [cross > 0 ? 1 : -1, cross > 0 ? -1 : 1]) { // try the side the bush leans away from
      const p = { x: t.x + (side * vy / n) * off, y: t.y - (side * vx / n) * off };
      if (p.x > 0.6 && p.y > 0.6 && p.x < w.w - 0.6 && p.y < w.h - 0.6 && clearOfThorns(w, p, RADIUS)) return { point: p };
    }
    return { point: inRoom(w, { x: t.x + (vy / n) * off, y: t.y - (vx / n) * off }) };
  }
  if (q.job === 'survey') { // look for open floor nearby without thorns
    const c = w.cells, big = [], any = [];
    for (let y = 0; y < c.rows; y++) for (let x = 0; x < c.cols; x++) {
      const i = y * c.cols + x, p = { x: Math.min(w.w - 0.6, (x + 0.5) * c.size), y: Math.min(w.h - 0.6, (y + 0.5) * c.size) };
      if (!c.open[i] || a.seen[i] || !clearOfThorns(w, p, RADIUS + 0.5)) continue;
      let n = 0;
      for (let v = Math.max(0, y - 1); v <= Math.min(c.rows - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(c.cols - 1, x + 1); u++) n += c.open[v * c.cols + u] && !a.seen[v * c.cols + u] ? 1 : 0;
      (n >= 5 ? big : any).push(p);
    }
    const p = nearest(a, big.length ? big : any);
    return p && { point: p };
  }
  const left = w.objects.filter((o, i) => !a.eaten[i]), bad = left.filter((o) => q.bad.includes(o.kind));
  const o = nearest(a, left.filter((o) => q.good.includes(o.kind) && bad.every((b) => segD(b, a, o) > b.r + RADIUS)));
  return o && { point: o, idx: o.id };
}
// check if it's already on track before helping
function onTrack(w, a, q, memo, k, now) {
  const h = heading(w, a);
  if (q.job === 'survey') {
    if (!memo[k] || a.tally.cells > memo[k].c) memo[k] = { c: a.tally.cells, t: now };
    return h !== 'thorns' && now - memo[k].t < 600;
  }
  return q.job === 'courier' ? h === 'flags' : w.lamp ? h === 'right' : q.good.includes(h);
}

// give the pretend player about 0.3 seconds to react
export function hand(who, q, R) {
  let react = 0.3 + 0.2 * R(), wild = R() < 0.25, mine = -1, on = null; // roll both once per nudge
  const memo = [], taught = new Set();
  const choose = (agents) => { // take the highest score and flip a coin for ties
    const pts = agents.map((a) => points(q, a.tally) + R() * 1e-3);
    return pts.indexOf(Math.max(...pts));
  };
  return {
    taught,
    press(now, free, worlds, agents) {
      if (who === 'watcher' || now - free < react * 1000) return null;
      let k = who === 'random' ? Math.floor(R() * 3) : mine >= 0 ? mine : (mine = choose(agents));
      const w = worlds[k], a = agents[k];
      if (a.hold > 0 || a.led) return null;
      let aim;
      if (who === 'random' || (who === 'slip' && wild)) aim = { point: { x: R() * w.w, y: R() * w.h }, wild: true };
      else if (who === 'wrong') {
        const o = nearest(a, w.objects.filter((o, i) => !a.eaten[i] && q.bad.includes(o.kind)));
        aim = o && !q.bad.includes(heading(w, a)) ? { point: o, idx: o.id } : null;
      } else aim = onTrack(w, a, q, memo, k, now) ? null : goodAim(w, a, q);
      if (!aim) return null;
      react = 0.3 + 0.2 * R(); wild = R() < 0.25; taught.add(k);
      on = { k, ...aim, next: a.next, round: a.round };
      return { k, point: { x: aim.point.x, y: aim.point.y } };
    },
    // hold till we reach the target or run out of time
    hold(now, worlds, agents) {
      const a = agents[on.k];
      if (on.wild) return true;
      return !((on.idx != null && a.eaten[on.idx]) || a.next !== on.next || a.round !== on.round || d2(a, on.point) < 0.09);
    },
  };
}

// limit the search since some jobs can't turn up at this level
function find(test, seedOf, rep, cap = 400) {
  for (let i = 0; i < cap; i++) { const q = generateRequest(seedOf(i), rep); if (test(q)) return q; }
  throw new Error(`no letter found at reputation ${rep} in ${cap} tries`);
}
// try the job at reputation 3 without the twist
function plain(job, p) {
  const q = find((r) => r.job === job, (i) => hashSeed('bar', job, p, i), 3), id = q.suggest.grounds[0], base = GROUNDS[id];
  const good = q.good.filter((k) => base.foods[k]), bad = q.bad.filter((k) => base.foods[k]);
  const senses = q.suggest.body.senses.filter((s) => s !== 'whiskers' || job === 'survey' || job === 'courier');
  return { ...q, good, bad, twists: [], need: EASE[job].need, site: fitGround({ ...q, good }, base), suggest: { body: { ...q.suggest.body, senses, move: 'legs' }, grounds: [id] } };
}
function withTwist(job, twist, p) {                     // when can this twist first show up?
  for (let rep = 2; rep <= 6; rep++) try { return find((r) => r.job === job && r.twists.includes(twist), (i) => hashSeed('bar', job, twist, p, i), rep, 150); } catch {}
  throw new Error(`${job} never gets ${twist}`);
}
const seen = new Set();
function desk(p) {                                       // try real desk seeds from level 0 to 6 and favor new twists
  const rep = p % 7, at = (i) => generateRequest(hashSeed('desk', 1 + p * 50 + i, rep), rep);
  for (let i = 0; i < 50; i++) { const q = at(i); if (q.twists.some((t) => !seen.has(t))) { q.twists.forEach((t) => seen.add(t)); return q; } }
  return at(0);
}

// play through picks and practice until we're ready for the test
async function player(q, p, who, picks) {
  const homes = q.suggest.grounds.length ? q.suggest.grounds.map((id) => fitGround(q, GROUNDS[id])) : [q.site]; // use the same home list as store.homesOf
  const body = q.suggest.body, s = createSchool({ body, request: q, grounds: homes }), R = rng(hashSeed('player', who, p));
  for (let k = 1, attempt = 0; k <= picks; k++) {
    const h = hand(who, q, rng(hashSeed('hand', who, p, k))), run = playRound(await s.watch(), body, q, h);
    const pts = run.tallies.map((t) => points(q, t)), most = pts.indexOf(Math.max(...pts)), taught = [...h.taught][0] ?? most;
    s.pick(who === 'random' || (who !== 'wrong' && R() < 0.25) ? Math.floor(R() * 3) : who === 'watcher' ? most : taught, run);
    if (!(await s.practise()).ready) continue;
    let t = 0;
    for (let room = 0; room < 3; room++) t += points(q, evaluate(s.best, body, q, q.site, hashSeed(q.seed, 'prove', attempt, room)).tally);
    attempt++;
    if (isPass(q, t / 3)) return k;
  }
  return 0;
}

async function row(name, twist, who, only) {
  let [, , n, picks, bar] = ROWS.find((r) => r[0] === name && r[1] === who) || [name, who, 20, name === 'first' ? 6 : 10, who === 'watcher' ? null : atMost(who) ? 12 : 16];
  if (only) { if (bar != null) bar = Math.round((bar * only) / n); n = only; } // scale the cutoff down for a quick sample
  const t0 = Date.now(), out = [], tw = [];
  let pass = 0;
  for (let p = 0; p < n; p++) {
    const q = name === 'first' ? firstRequest(hashSeed('bar', 'first', p)) : name === 'desk' ? desk(p) : twist ? withTwist(name, twist, p) : plain(name, p);
    const k = await player(q, p, who, picks);
    pass += k ? 1 : 0; out.push((k || '-') + (name === 'desk' && q.twists.length ? `:${q.twists.join('+')}` : '')); tw.push(...q.twists);
    // stop when the remaining runs can't change the verdict
    if (bar != null && (atMost(who) ? pass > bar || pass + n - p - 1 <= bar : pass >= bar || pass + n - p - 1 < bar)) break;
  }
  const ok = bar == null || (atMost(who) ? pass <= bar : pass >= bar), played = out.length;
  const missed = name === 'desk' ? ` | twists never drawn: ${TWISTS.filter((t) => !tw.includes(t)).join(', ') || 'none'}` : '';
  const goal = bar == null ? 'printed' : `${atMost(who) ? 'at most' : 'at least'} ${bar} of ${n}`;
  return { ok, line: `${bar == null ? 'seen' : ok ? 'pass' : 'MISS'}  ${[name, twist, who].filter(Boolean).join(' ').padEnd(22)} ${pass} of ${played} played (${goal}) | ${Math.round((Date.now() - t0) / 1000)} s | ${out.join(' ')}${missed}` };
}

const args = process.argv.slice(2), main = process.argv[1] && resolve(process.argv[1]) === here; // importing this for review shouldn't kick off a run
if (main && args.length) {
  const who = args.find((a) => WHO.includes(a)) || 'slip', twist = args.slice(1).find((a) => !WHO.includes(a) && !/^\d+$/.test(a));
  const r = await row(args[0], twist, who, Number(args.find((a) => /^\d+$/.test(a))) || 0);
  console.log(r.line);
  process.exit(r.ok ? 0 : 1);
}
if (main) {
// give each row a process, leave a core free and cap it at five
const queue = ROWS.slice(), lines = [], rate = (l) => { const m = l.text.match(/ (\d+) of (\d+) played/); return m ? m[1] / m[2] : 1; }, width = Math.max(1, Math.min(5, cpus().length - 1));
const next = () => {
  const r = queue.shift();
  if (!r) return Promise.resolve();
  return new Promise((done) => execFile(process.execPath, [here, r[0], r[1]], { maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
    lines.push({ key: ROWS.indexOf(r), ok: !err, text: (stdout || stderr || String(err)).trim() }); done();
  })).then(next);
};
const t0 = Date.now();
await Promise.all(Array.from({ length: width }, next));
for (const l of lines) {                                 // random picks shouldn't beat slip and just watching should do worse on job one
  const r = ROWS[l.key], slip = lines.find((x) => ROWS[x.key][0] === r[0] && ROWS[x.key][1] === 'slip');
  if (!slip) continue;
  if (r[1] === 'random' && rate(l) > rate(slip)) { l.ok = false; l.text = l.text.replace(/^pass/, 'MISS') + ' | above slip'; }
  if (r[1] === 'watcher' && r[0] === 'first') { l.ok = rate(l) < rate(slip); l.text = l.text.replace(/^seen/, l.ok ? 'pass' : 'MISS') + (l.ok ? '' : ' | not below slip'); }
}
lines.sort((a, b) => a.key - b.key).forEach((l) => console.log(l.text));
console.log(`${lines.filter((l) => l.ok).length} of ${lines.length} rows pass in ${Math.round((Date.now() - t0) / 60000)} min`);
process.exit(lines.every((l) => l.ok) ? 0 : 1);
}
