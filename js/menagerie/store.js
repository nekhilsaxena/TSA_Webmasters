// The Menagerie's saved state, one key in localStorage. Brains are stored as brain.toJSON() objects;
// screens turn them back with brain.fromJSON(). ?demo=1 on the page uses demo() in memory instead, never saving.
import { generateRequest, firstRequest, fitGround, nameCreature, GROUNDS } from './jobs.js';
import { createBrain, toJSON } from './brain.js';
import { inputCount, OUTPUTS } from './parts.js';
import { hashSeed } from './rng.js';
import DEMO_BRAIN from './demo-brain.js';

const KEY = 'glassbox.menagerie';
const DESK = 3;
const listeners = new Set();
let memory = null;                      // the demo state, when the page runs with ?demo=1

const fresh = () => ({ v: 1, rep: 0, served: 0, issued: 0, desk: [], active: null, cases: [], notes: [] });

export function load() {
  if (memory) return memory;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  s = s && s.v === 1 ? { ...fresh(), ...s } : fresh();
  if (repair(s)) save(s);
  return s;
}

// Fix what an older or half-broken save lacks. True when anything changed, so storage is written only then.
function repair(s) {
  let changed = false;
  for (const k of ['desk', 'cases', 'notes']) if (!Array.isArray(s[k])) { s[k] = []; changed = true; }
  if (s.active && (typeof s.active !== 'object' || !s.active.request)) { s.active = null; changed = true; }
  if (s.active) for (const k of ['picks', 'elite']) if (!Array.isArray(s.active[k])) { s.active[k] = []; changed = true; }
  const keep = s.desk.filter((r) => r && typeof r.need === 'number' && r.suggest && !(r.job === 'messenger' && r.twists?.includes('dark'))); // replaced: letters from before needs, and messengers in the dark, who can hardly pass
  if (keep.length !== s.desk.length) { s.desk = keep; changed = true; }
  return refillDesk(s) || changed;
}

/** What each creature gets by how many were served: a body, then grounds, then par for the seal. */
export const rowOf = (served) => ({ body: served >= 1, grounds: served >= 2, par: served >= 3 });

/** The steps named on the goal strip: Body arrives with the second creature, and grounds join it on the third (one screen, one step). */
export const stepNames = (served) => ['Request', ...(served >= 2 ? ['Body and grounds'] : served >= 1 ? ['Body'] : []), 'Teach', 'Prove'];

// taughtAt: how many times it had been sent back when a practice (or a real change on the bench) last finished.
// After a fail it must be taught again before it can be proved; old saves with returned set have no taughtAt and teach first.
// proveAt: the same count when the visitor last pressed "Prove it"; a fail raises returned, so the press is answered.
/** True when nothing since the last fail stands in the way of proving it. */
export const taught = (a) => !a.returned || a.taughtAt === a.returned;
export const canProve = (a) => !!a?.brain && taught(a);
/** Where Continue goes: to prove when it looks ready, or "Prove it" was pressed and not answered yet; else to teach. */
export const nextScreen = (a) => (canProve(a) && (!!a.ready || a.proveAt === (a.returned || 0)) ? 'prove' : 'raise');
/** For store.update: the visitor chose to prove it now. */
export const markProve = (s) => { if (s.active) s.active.proveAt = s.active.returned || 0; };

/** The grounds a creature practises on: its chosen ones fitted to the job, or a copy of the job site. */
export function homesOf(a) {
  const homes = (a.grounds || []).filter((id) => GROUNDS[id]).map((id) => fitGround(a.request, GROUNDS[id]));
  return homes.length ? homes : [a.request.site];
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
  if (s.served === 0) { // the first letter comes alone, and only when nothing is in progress
    if (s.active || (s.desk.length === 1 && s.desk[0].first)) return false;
    s.desk = [firstRequest(hashSeed('desk', 1, 0))];
    return true;
  }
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
  s.active = { request, body, grounds: [], brain: null, elite: [], picks: [], gen: 0, train: 0, test: null, returned: 0, name: nameCreature(request.seed) };
  refillDesk(s);
  return s.active;
}

/** Hand-over passed: the active creature joins the cases. Seal when at or under par on neurons and energy.
 *  pts: its average points in the proving; need: what the job needed (the plaque shows both). */
export function retire(s, { score, energy, pts, need }) {
  const a = s.active;
  if (!a) return null;
  const par = a.request.par || {};
  const seal = rowOf(s.served).par && a.body.neurons <= (par.neurons ?? Infinity) && energy <= (par.energy ?? Infinity);
  const creature = {
    id: `c${Date.now().toString(36)}`, name: a.name, body: a.body, brain: a.brain,
    request: a.request,                 // the whole request, so its case can rebuild the job site
    train: a.train, test: a.test, job: score, energy, seal, gen: a.gen, returned: a.returned, born: Date.now(),
    pts, need, picks: (a.picks || []).length,
  };
  s.cases.unshift(creature);
  s.rep += 1 + (seal ? 1 : 0);
  s.served += 1;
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
  refillDesk(s); // the first creature's letter comes back
}

/** An empty menagerie in memory, as a new player sees it. */
export function demoFirst() {
  memory = fresh();
  refillDesk(memory);
  return memory;
}

// Five picks on the demo's forage letter (red and green berries good, spikes and thistles bad), so the game's guess shows real yes and no
export const DEMO_BODY = { senses: ['nose', 'eyes', 'whiskers'], neurons: 6, move: 'legs' }, DEMO_GROUNDS = ['market', 'sculpture'];
export const DEMO_PICKS = [
  { xs: [{ redberry: 5, redspike: 4 }, { redberry: 5 }, { redberry: 4, thistle: 4 }], c: 1 },
  { xs: [{ greenberry: 6, thistle: 5 }, { greenberry: 3, redspike: 6 }, { greenberry: 6 }], c: 2 },
  { xs: [{ redberry: 3, redspike: 5 }, { greenberry: 4, thistle: 4 }, { redberry: 2, greenberry: 3 }], c: 2 },
  { xs: [{ greenberry: 5 }, { redberry: 5, thistle: 5 }, { greenberry: 3, redspike: 5 }], c: 0 },
  { xs: [{ redspike: 6 }, { thistle: 5, redberry: 1 }, { redberry: 4, greenberry: 2 }], c: 2 },
];

/** A sample menagerie for testing screens: reputation 7, three creatures in cases, one being raised. In memory only.
 *  The one being raised has a brain the school really trained on its picks (demo-brain.js, rebuilt by
 *  node tools/menagerie-demo.mjs), so it looks ready and passes its proving. */
export function demo() {
  const s = fresh();
  s.rep = 7; s.served = 4;
  refillDesk(s);
  const make = (i, senses, neurons) => {
    const body = { senses, neurons, move: 'legs' };
    const brain = createBrain(inputCount(body), neurons, OUTPUTS.length, { memory: senses.includes('memory') ? 3 : 0, query: senses.includes('antennae'), seed: 100 + i });
    return { body, brain: toJSON(brain) };
  };
  s.cases = [0, 1, 2].map((i) => {
    const { body, brain } = make(i, i ? ['nose', 'eyes', 'whiskers'] : ['nose', 'eyes'], 4 + i * 2);
    const r = generateRequest(hashSeed('demo-case', i), 3 + i * 2); // three different jobs, not copies of the letters on the desk
    return { id: `demo${i}`, name: nameCreature(77 + i), body, brain, request: r,
      train: 0.82, test: 0.71, job: 0.7, energy: 2, seal: i === 0, gen: 30, returned: i % 2, born: Date.now() - i * 864e5,
      pts: 4 + i, need: 3, picks: 4 + i };
  });
  const r = generateRequest(hashSeed('demo-active'), s.rep);
  const { brain, gen, now } = DEMO_BRAIN;
  s.active = { request: r, body: { ...DEMO_BODY, senses: [...DEMO_BODY.senses] }, grounds: [...DEMO_GROUNDS], brain, elite: [], picks: DEMO_PICKS, gen, now,
    practised: DEMO_PICKS.length, ready: true, train: 0, test: null, returned: 0, name: nameCreature(r.seed) };
  memory = s;
  return s;
}
