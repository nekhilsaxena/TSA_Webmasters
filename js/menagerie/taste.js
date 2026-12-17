// learn what matters from the player's choices
import { FOODS, GROUNDS } from './jobs.js';
import { lines } from './points.js';

const SPECIAL = { courier: ['flags'], survey: ['floor'], messenger: ['right', 'wrong'] };
const asGround = (g) => (typeof g === 'string' ? GROUNDS[g] : g) || {};

// decide what to count for each creature
export function idsFor(request, grounds = []) {
  const homes = [...grounds.map(asGround), request.site || {}];
  const ids = request.job === 'forage' || !SPECIAL[request.job]
    ? [...new Set([...homes.flatMap((g) => Object.keys(g.foods || {})), ...(request.good || []), ...(request.bad || [])])].filter((k) => FOODS[k])
    : [...SPECIAL[request.job]];
  if (homes.some((g) => g.thorns > 0)) ids.push('thorns');
  return ids;
}

// balance the units so they're worth about the same
export function counts(request, t) {
  const n = (x) => x || 0, out = {};
  if (request.job === 'courier') out.flags = n(t.flags) + n(t.near);
  else if (request.job === 'survey') out.floor = (8 * n(t.cells)) / Math.max(1, n(t.open));
  else if (request.job === 'messenger') { out.right = 2 * n(t.right) + 0.5 * n(t.near); out.wrong = 2 * n(t.wrong); }
  else for (const k in t.eaten || {}) out[k] = n(t.eaten[k]);
  out.thorns = n(t.thorns);
  return out;
}

export const LEAN = 0.3, SLIP = 0.25, NUDGE = 2;             // start with a small interest in each food
const lean = (id) => (FOODS[id] ? LEAN : 0);                // try out foods and leave the other goals alone
// compare what you steered toward with what you avoided
export function fit(picks, ids, nudges = []) {               // adjust the softmax scores to fit your picks
  const u = Object.fromEntries(ids.map((id) => [id, lean(id)])), one = (id) => (id ? { [id]: NUDGE } : {});
  const all = [...picks, ...nudges.filter((n) => n.yes || n.no).map((n) => ({ xs: [one(n.yes), one(n.no), {}], c: 0 }))];
  for (let it = 0; it < 400; it++) {
    const g = Object.fromEntries(ids.map((id) => [id, -0.05 * (u[id] - lean(id))]));
    for (const { xs, c } of all) {
      const d = xs.map((x) => ids.reduce((s, id) => s + (x[id] || 0) * u[id], 0)), m = Math.max(...d);
      const z = d.map((v) => Math.exp(v - m)), Z = z.reduce((a, b) => a + b), p = z[c] / Z;
      const trust = ((1 - SLIP) * p) / ((1 - SLIP) * p + SLIP / 3);
      for (const id of ids) g[id] += trust * ((xs[c][id] || 0) - xs.reduce((s, x, j) => s + ((x[id] || 0) * z[j]) / Z, 0));
    }
    for (const id of ids) u[id] += 0.05 * g[id];
  }
  return u;
}
export function likes(u) {                                   // count dislikes twice during practice
  const m = Math.max(0.01, ...Object.values(u).map(Math.abs)), out = {};
  for (const id in u) { const k = Math.tanh((3 * u[id]) / m); out[id] = k > 0 ? k : 2 * k; }
  return out;
}
export function says(u) {                                    // decide if it likes something, dislikes it or isn't sure
  const k = likes(u), out = {};
  for (const id in u) out[id] = Math.abs(u[id] - lean(id)) < 0.05 ? 'not sure' : k[id] < -0.2 ? 'no' : u[id] > lean(id) && k[id] > 0.2 ? 'yes' : 'not sure';
  return out;
}

// choose three different things to highlight
export function trio(list, rank) {
  const all = list.map((_, i) => i).sort((a, b) => rank[b] - rank[a] || a - b);
  const sum = (i) => Object.values(list[i]).reduce((s, v) => s + v, 0), max = (i) => Math.max(0, ...Object.values(list[i]));
  const active = all.filter((i) => sum(i) > 0), pool = active.length >= 3 ? active : all;
  const best = (left, f) => left.reduce((b, i) => (f(i) > f(b) ? i : b));      // keep the first one in a tie
  const out = [best(pool, (i) => 2 * max(i) - sum(i))];
  out.push(best(pool.filter((i) => !out.includes(i)), sum));
  out.push(pool.find((i) => !out.includes(i)));
  return out;
}

// give each item a name that works in a sentence
const THING = {
  flags: { name: 'the flags', ask: 'the flags', them: 'them', act: 'reaches them', plural: true },
  floor: { name: 'covering the floor', ask: 'the whole floor covered', them: 'that', act: 'covers more of it', plural: false },
  right: { name: 'the right door', ask: 'the right door', them: 'that', act: 'takes it', plural: false },
  wrong: { name: 'wrong doors', ask: 'never the wrong door', them: 'them', act: 'avoids them', plural: true },
  thorns: { name: 'thorns', ask: 'no thorns', them: 'them', act: 'avoids them', plural: true },
};
const food = (k) => ({ name: FOODS[k].plural, them: 'them', act: 'eats them', plural: true });
export const thing = (id) => (FOODS[id] ? food(id) : THING[id]);

// check what's possible and what loses points
export function kinds(request, ids) {
  const t = { eaten: {}, flags: 1, thorns: 1, cells: 20, open: 100, right: 1, wrong: 1 };
  for (const id of ids) if (FOODS[id]) t.eaten[id] = 1;
  const cost = new Set(lines(request, t).filter((l) => l.value < 0).map((l) => l.id));
  return { cost, all: lines(request, t).map((l) => l.id) };
}

// match the warning to the client's wording
export function forbids(request, id) {
  const w = thing(id), lead = (request.bad || []).includes(id) ? `never ${w.name}` : id === 'thorns' ? 'no thorns' : id === 'wrong' ? 'never wrong doors' : `to leave ${w.name} alone`;
  return `The letter says ${lead}.`;
}
export const asks = (id) => `The letter asks for ${FOODS[id] ? thing(id).name : thing(id).ask}.`;

export function complaint(request, said) {
  const ids = Object.keys(said || {}), { cost, all } = kinds(request, ids);
  for (const id of all) if (cost.has(id) && said[id] === 'yes') {
    const w = thing(id);
    return `${forbids(request, id)} It thinks ${w.name} ${w.plural ? 'are' : 'is'} fine. Pick one that avoids ${w.them}.`;
  }
  for (const id of all) if (!cost.has(id) && said[id] === 'no') {
    const w = thing(id);
    return `${asks(id)} It thinks you don't want ${w.them}. Pick one that ${w.act}.`;
  }
  return null;
}

export function blame(request, tallies, said) {
  const total = {}, cost = new Set(kinds(request, Object.keys(said || {})).cost);
  for (const t of tallies) for (const l of lines(request, t)) if (cost.has(l.id)) total[l.id] = (total[l.id] || 0) + l.n;
  let id = null;
  for (const k in total) if (total[k] >= 2 && (said || {})[k] !== 'no' && (!id || total[k] > total[id])) id = k;
  if (!id) return null;
  const w = thing(id), n = total[id];
  const did = FOODS[id] ? `It ate ${n} ${w.name}.` : id === 'thorns' ? `It walked into thorns ${n} times.` : `It took the wrong door ${n} times.`;
  const noun = id === 'wrong' ? 'wrong doors' : w.name;
  return `${did} ${(said || {})[id] === 'yes' ? `Your picks taught it that ${noun} were fine.` : `Your picks never showed it that ${noun} were bad.`}`;
}
