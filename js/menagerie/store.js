// The Menagerie's saved state, one key in localStorage. Brains are stored as brain.toJSON() objects;
// screens turn them back with brain.fromJSON(). ?demo=1 on the page uses demo() in memory instead, never saving.
import { generateRequest, nameCreature } from './jobs.js';
import { createBrain, toJSON } from './brain.js';
import { inputCount, OUTPUTS } from './parts.js';
import { hashSeed } from './rng.js';

const KEY = 'glassbox.menagerie';
const DESK = 3;
const listeners = new Set();
let memory = null;                      // the demo state, when the page runs with ?demo=1

const fresh = () => ({ v: 1, rep: 0, served: 0, issued: 0, desk: [], active: null, cases: [], bests: {}, notes: [] });

export function load() {
  if (memory) return memory;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  s = s && s.v === 1 ? { ...fresh(), ...s } : fresh();
  if (refillDesk(s)) save(s);
  return s;
}

export function save(state) {
  if (memory) { memory = state; return; }
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

/** Load, change, save and tell listeners. Returns the new state. */
export function update(fn) {
  const s = load();
  fn(s);
  save(s);
  for (const f of listeners) f(s);
  return s;
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Keep three open requests on the desk. Each new request gets a fresh seed from a running counter. */
export function refillDesk(s) {
  let added = false;
  while (s.desk.length < DESK) {
    s.issued = (s.issued || 0) + 1;
    s.desk.push(generateRequest(hashSeed('desk', s.issued, s.rep), s.rep));
    added = true;
  }
  return added;
}

/** Take a request off the desk and make it the creature being raised. */
export function start(s, requestId, body) {
  const request = s.desk.find((r) => r.id === requestId);
  if (!request) return null;
  s.desk = s.desk.filter((r) => r !== request);
  s.active = { request, body, grounds: [], brain: null, gen: 0, history: [], train: 0, test: null, returned: 0, name: nameCreature(request.seed) };
  refillDesk(s);
  return s.active;
}

/** Hand-over passed: the active creature joins the cases. Seal when at or under par on neurons and energy. */
export function retire(s, { score, energy }) {
  const a = s.active;
  if (!a) return null;
  const par = a.request.par || {};
  const seal = a.body.neurons <= (par.neurons ?? Infinity) && energy <= (par.energy ?? Infinity);
  const creature = {
    id: `c${Date.now().toString(36)}`, name: a.name, body: a.body, brain: a.brain,
    request: a.request,                 // the whole request, so its case can rebuild the job site
    train: a.train, test: a.test, job: score, energy, seal, gen: a.gen, returned: a.returned, born: Date.now(),
  };
  s.cases.unshift(creature);
  s.rep += 1 + (seal ? 1 : 0);
  s.served += 1;
  const b = s.bests[a.request.job];
  if (!b || score > b.score || (seal && a.body.neurons < b.neurons)) s.bests[a.request.job] = { neurons: a.body.neurons, energy, score };
  s.active = null;
  refillDesk(s);
  return creature;
}

/** Give up on the active creature and put its request back on the desk. */
export function abandon(s) {
  if (!s.active) return;
  s.desk.unshift(s.active.request);
  s.desk = s.desk.slice(0, DESK);
  s.active = null;
}

/** A sample menagerie for testing screens: reputation 7, two creatures in cases, one being raised. In memory only. */
export function demo() {
  const s = fresh();
  s.rep = 7; s.served = 4;
  refillDesk(s);
  const make = (i, senses, neurons) => {
    const body = { senses, neurons, move: 'legs' };
    const brain = createBrain(inputCount(body), neurons, OUTPUTS.length, { memory: senses.includes('memory') ? 3 : 0, query: senses.includes('antennae'), seed: 100 + i });
    return { body, brain: toJSON(brain) };
  };
  s.cases = [0, 1].map((i) => {
    const { body, brain } = make(i, i ? ['nose', 'eyes', 'whiskers'] : ['nose', 'eyes'], 4 + i * 2);
    const r = s.desk[i];
    return { id: `demo${i}`, name: nameCreature(77 + i), body, brain, request: r,
      train: 0.82, test: 0.71, job: 0.7, energy: 2, seal: i === 0, gen: 30, returned: i, born: Date.now() - i * 864e5 };
  });
  const r = generateRequest(hashSeed('demo-active'), s.rep);
  const { body, brain } = make(3, ['nose', 'eyes', 'whiskers'], 6);
  s.active = { request: r, body, grounds: ['orchard'], brain, gen: 0, history: [], train: 0, test: null, returned: 0, name: nameCreature(r.seed) };
  memory = s;
  return s;
}
