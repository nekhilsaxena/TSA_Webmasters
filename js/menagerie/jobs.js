// Jobs, foods and grounds; the endless request generator.
import { rng, hashSeed, pick } from './rng.js';
import { unlocked, energyCost } from './parts.js';

// feat = [red, green, blue, spiky, size]; the eyes see red, green, blue, the antennae feel all five.
const food = (name, plural, color, spiky, size) => ({ name, plural, color, spiky, size, feat: [...color, spiky, size] });
export const FOODS = {
  redberry: food('Red berry', 'red berries', [0.85, 0.2, 0.2], 0, 0.5),
  blueberry: food('Blue berry', 'blue berries', [0.25, 0.35, 0.85], 0, 0.5),
  greenberry: food('Green berry', 'green berries', [0.3, 0.8, 0.3], 0, 0.5),
  goldseed: food('Gold seed', 'gold seeds', [0.95, 0.8, 0.25], 0, 0.3),
  redspike: food('Red spike', 'red spikes', [0.75, 0.15, 0.4], 1, 0.7),
  bluecap: food('Blue cap', 'blue caps', [0.35, 0.25, 0.7], 0, 0.9),
  thistle: food('Thistle', 'thistles', [0.6, 0.4, 0.7], 1, 0.7),
};
const LOOKALIKE = { redberry: 'redspike', greenberry: 'thistle', blueberry: 'bluecap', bluecap: 'blueberry', goldseed: 'redberry' };

export const JOBS = {
  forage: { name: 'Forager', verb: 'eat the right food', needs: [] },
  courier: { name: 'Courier', verb: 'reach the flags in order', needs: [] },
  survey: { name: 'Surveyor', verb: 'cover the whole room', needs: [] },
  messenger: { name: 'Messenger', verb: 'remember the lamp and take the matching door', needs: ['memory'] },
  guard: { name: 'Guard', verb: 'keep pests off the plinth', needs: [], later: true }, // not generated yet
};

const g = (name, blurb, o) => ({ name, blurb, size: [24, 16], light: 1, foods: {}, walls: 0, water: 0, wet: 0, thorns: 0, layout: 'open', floor: 'marble', ...o });
export const GROUNDS = {
  orchard: g('The orchard courtyard', 'Sunny gravel paths under fruit trees, with red and blue berries.', { foods: { redberry: 12, blueberry: 7 }, walls: 2, thorns: 2, floor: 'gravel' }),
  glasshouse: g('The glasshouse', 'Warm and bright, full of green berries and prickly thistles.', { size: [22, 15], foods: { greenberry: 9, thistle: 5, goldseed: 3 }, walls: 2, thorns: 1, floor: 'tile' }),
  cellar: g('The cellar', 'Dim and cool among crates and barrels. Eyes see little down here.', { size: [20, 14], light: 0.35, foods: { redberry: 8, blueberry: 5, bluecap: 3 }, walls: 5, floor: 'stone' }),
  maze: g('The hedge maze', 'Narrow green walls and dead ends, with berries tucked into corners.', { light: 0.9, foods: { redberry: 8, greenberry: 6 }, layout: 'maze', floor: 'gravel' }),
  pond: g('The pond garden', 'Lily ponds where half the fruit floats on the water.', { foods: { redberry: 8, blueberry: 4, greenberry: 4 }, water: 3, wet: 0.5, thorns: 1, floor: 'grass' }),
  market: g('The market', 'Stalls of every kind of food, good and bad, all mixed together.', { foods: { redberry: 5, blueberry: 3, greenberry: 4, goldseed: 3, redspike: 3, bluecap: 2, thistle: 2 }, walls: 3, floor: 'parquet' }),
  sculpture: g('The sculpture garden', 'Statues on plinths, thorny roses between them, and red fruit of two kinds.', { foods: { redberry: 8, redspike: 5, greenberry: 3 }, walls: 5, thorns: 6, floor: 'grass' }),
  hall: g('The empty hall', 'A long marble floor with almost nothing on it. Good for running practice.', { size: [28, 14], foods: { goldseed: 4 } }),
};
for (const id in GROUNDS) GROUNDS[id].id = id;

const lower = (s) => s[0].toLowerCase() + s.slice(1);
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const list = (ks, joiner) => (ks.length > 2 ? 'anything else' : ks.map((k) => FOODS[k].plural).join(joiner));

const CLIENTS = [
  { name: 'The archivist', role: 'Keeps the old letters',
    forage: 'Berries keep rolling into the stacks. I need a creature for {place} that eats {good} and leaves {bad} alone.',
    courier: 'Notes must reach {n} reading desks in {place}, first to last. The flags mark each one.',
    survey: 'Check every corner of {place} tonight. The whole floor, please, not the same aisle twice.',
    messenger: 'At closing a lamp by my desk shows red or blue. Carry word to the door of that color in {place}, every time.' },
  { name: 'The gardener', role: 'Tends the courtyard beds',
    forage: 'The beds are a mess of fruit. Raise me something for {place} that eats {good} and never touches {bad}.',
    courier: 'Seed packets go to {n} flags in {place}, in order. My knees cannot do the rounds any more.',
    survey: 'I need every bed in {place} looked at. Cover the whole ground, not just the paths.',
    messenger: 'My lamp flashes red or blue for the gate I need opened. Remember it and run to the matching gate in {place}.' },
  { name: 'The night guard', role: 'Walks the halls after closing',
    forage: 'Someone leaves snacks in {place} after hours. Send a creature that eats {good} and leaves {bad} where they are.',
    courier: 'Carry my keys to {n} flags in {place}, first to last. Same order every night.',
    survey: 'Walk all of {place} for me after closing. Every corner, not one loop over and over.',
    messenger: 'I flash my lamp red or blue at the start of each round. Go to the door of that color in {place}.' },
  { name: 'The teacher', role: 'Brings a school group every Friday',
    forage: 'My class wants to watch a creature pick {good} and skip {bad}. Could you raise one for {place}?',
    courier: 'The class set out a trail of {n} flags in {place}. Visit them in order, please.',
    survey: 'The students hid clues all over {place}. We need a creature that looks everywhere.',
    messenger: 'The class will flash a lamp red or blue. The creature should remember it and walk to the matching door.' },
  { name: 'The restorer', role: 'Mends paintings in the workshop',
    forage: 'I need {good} cleared from {place}. Leave the {bad} alone; they stain anything they touch.',
    courier: 'Brushes and varnish go to {n} flags in {place}, in order. Nothing may arrive out of turn.',
    survey: 'Damp is creeping into {place}. Send something to look over the whole floor so we find it.',
    messenger: 'A lamp shows red or blue for the studio that needs me. Take the message to the right door in {place}.' },
  { name: 'The cook', role: 'Runs the museum cafe',
    forage: 'I need {good} from {place} for tomorrow. {Bad} are no use to me, so please leave them be.',
    courier: 'Lunch orders go to {n} tables in {place}, in order. A flag marks each table.',
    survey: 'A silver spoon went missing somewhere in {place}. Search the whole floor, please.',
    messenger: 'My kitchen lamp blinks red or blue for the hall that wants tea. Remember the color and go to that door.' },
  { name: 'The curator', role: 'Plans the next exhibit',
    forage: 'For the new exhibit I want a creature that eats {good} and ignores {bad}. It will live in {place}.',
    courier: 'Visitors should follow {n} flags through {place} in order. Show them the way.',
    survey: 'Before we hang anything, someone must walk every bit of {place}. Cover it all.',
    messenger: 'A lamp will flash red or blue once. Remember it, cross {place} and knock at the door of that color.' },
];

const BASES = {
  forage: [['orchard', 'glasshouse'], ['orchard', 'glasshouse', 'cellar', 'maze', 'pond', 'market', 'sculpture']],
  courier: [['hall', 'orchard'], ['hall', 'orchard', 'glasshouse']],
  survey: [['hall', 'orchard'], ['hall', 'orchard', 'cellar', 'sculpture', 'glasshouse']],
  messenger: [['hall', 'orchard'], ['hall', 'orchard', 'cellar', 'glasshouse']],
};
const where = (k) => { // 'The market has them.' / 'The market and the glasshouse have them.'
  const names = Object.values(GROUNDS).filter((x) => x.foods[k]).map((x) => lower(x.name)).slice(0, 2);
  return names.length ? `${cap(names.join(' and '))} ${names.length > 1 ? 'have' : 'has'} them.` : '';
};
const TWISTS = {
  // Not for messengers: past the dim lamp they can't see the doors, and 1 player in 10 passed.
  dark: { rep: 2, jobs: 'forage courier survey', apply: (s) => { s.light = 0.35; s.name += ' after dark'; },
    hint: () => 'It will work in the dark, where eyes see little. The cellar is just as dim; a nose works anywhere.' },
  newfood: { rep: 2, jobs: 'forage' },
  // Not for messengers: their room clears 4 bushes from the doorway, so 3 more would never show.
  thorns: { rep: 2, jobs: 'forage courier', apply: (s) => { s.thorns += EASE.twists.thorns; },
    hint: () => 'The site has thorn bushes. Whiskers feel them, and the sculpture garden has plenty.' },
  big: { rep: 3, jobs: 'forage courier survey', apply: (s) => { s.size = s.size.map((v) => Math.round(v * 1.35)); for (const k in s.foods) s.foods[k] = Math.round(s.foods[k] * 1.5); },
    hint: () => 'The site is a far bigger room than any it has grown up in.' },
  maze: { rep: 3, jobs: 'forage survey', apply: (s) => { s.layout = 'maze'; s.walls = 0; },
    hint: () => 'The site is walled in like a maze. The hedge maze is the place to practise.' },
  water: { rep: 4, jobs: 'forage courier', apply: (s) => { s.water = EASE.twists.ponds; s.wet = 0.6; },
    hint: () => 'Much of it sits on ponds. Legs cannot swim but fins can, and the pond garden has water.' },
  lookalike: { rep: 6, jobs: 'forage' },
};
const tierOf = (rep) => (rep < 2 ? 0 : rep < 3 ? 1 : rep < 4 ? 2 : rep < 6 ? 3 : 4); // stops growing at reputation 6

// The tuning, in one place: what each job needs and how its rooms are fitted, set with tools/menagerie-bar.mjs so 4 players in 5 pass.
// Foragers get the first job's recipe: a small room, 10 of the good food, 6 of the first forbidden food and 4 of any other.
// off: how many points less a letter with a twist asks for. Couriers pass theirs without it.
export const EASE = {
  forage: { need: 3, size: [16, 11], good: 10, bad: [6, 4], walls: 1, ponds: 1, off: 1 },
  courier: { need: 2, scale: 0.8, thorns: 5 },              // couriers and surveyors weigh thorns against the obvious good thing
  survey: { need: 7, thorns: 5, off: 1 },
  messenger: { need: 2 },
  twists: { thorns: 3, ponds: 2 },
};
const needFor = (job, twists = []) => EASE[job].need - (twists.length ? EASE[job].off || 0 : 0);

/** A copy of a ground fitted to a job. A twist's own practice ground keeps what the twist is about (thorns, water). */
export function fitGround(request, ground) {
  const e = EASE[request.job] || {}, out = { ...ground, size: [...ground.size], foods: { ...ground.foods } }, has = (t) => (request.twists || []).includes(t);
  if (request.job === 'forage') {
    const good = request.good || [], others = Object.keys(ground.foods).filter((k) => !good.includes(k));
    let bad = (request.bad || []).filter((k) => ground.foods[k]);
    if (!bad.length) bad = others.sort((a, b) => ground.foods[b] - ground.foods[a]).slice(0, 1); // nothing forbidden here: its most common other food
    out.size = [...e.size]; out.foods = {};
    good.forEach((k, i) => { out.foods[k] = Math.floor(e.good / good.length) + (i < e.good % good.length ? 1 : 0); }); // every good food, 10 in all
    bad.forEach((k, i) => { out.foods[k] = e.bad[i ? 1 : 0]; });
    out.walls = Math.min(e.walls, ground.walls || 0);
    out.thorns = has('thorns') ? ground.thorns : 0;
    out.water = Math.min(has('water') ? EASE.twists.ponds : e.ponds, ground.water || 0);
    if (!has('water')) out.wet = 0;                          // nothing floats out of reach of legs
    return out;
  }
  if (e.scale) out.size = out.size.map((v) => Math.round(v * e.scale));
  if (e.thorns) out.thorns = Math.max(e.thorns, out.thorns || 0);
  return out;
}

const FIRST_BODY = { senses: ['eyes', 'nose'], neurons: 6, move: 'legs' };
/** The very first letter: a small glasshouse with ten green berries and six thistles. */
export function firstRequest(seed) {
  const site = { ...GROUNDS.glasshouse, size: [16, 11], foods: { greenberry: 10, thistle: 6 }, walls: 0, thorns: 0, water: 0, wet: 0 };
  return {
    id: `req-first-${seed}`, first: true, seed, tier: 0, rep: 0, client: { name: 'The gardener', role: 'Tends the courtyard beds' }, job: 'forage',
    good: ['greenberry'], bad: ['thistle'], text: 'The glasshouse is full of fruit. Raise me something that eats green berries and never touches thistles.',
    hints: [], site, twists: [], flags: 0, need: needFor('forage'), par: { neurons: 6, energy: energyCost(FIRST_BODY) },
    suggest: { body: { ...FIRST_BODY, senses: [...FIRST_BODY.senses] }, grounds: [] },
  };
}

const TWIST_GROUND = { dark: 'cellar', thorns: 'sculpture', maze: 'maze', water: 'pond', lookalike: 'sculpture' };

export function generateRequest(seed, rep = 0) {
  const R = rng(hashSeed('request', seed, rep)), tier = tierOf(rep), parts = unlocked(rep), reach = Math.min(rep, 6); // twists stop growing at 6; parts do not
  const jobs = ['forage', 'forage', 'courier', ...(parts.includes('memory') ? ['messenger', 'messenger', 'survey', 'forage'] : [])];
  const job = pick(R, jobs), client = pick(R, CLIENTS), baseId = pick(R, BASES[job][tier ? 1 : 0]), base = GROUNDS[baseId];
  let good = [], bad = [];
  if (job === 'forage') {
    const kinds = Object.keys(base.foods), plain = kinds.filter((k) => !FOODS[k].spiky);
    good = [pick(R, plain)]; bad = kinds.filter((k) => k !== good[0]).sort((a, b) => base.foods[b] - base.foods[a]).slice(0, 1); // one forbidden food, as in the first job
  }
  const site = fitGround({ job, good }, JSON.parse(JSON.stringify(base))); // base ground, then the job's fit, then twists
  const count = tier === 0 ? 0 : tier < 3 ? 1 : tier < 5 ? 2 : 3;
  let pool = Object.keys(TWISTS).filter((id) => TWISTS[id].rep <= reach && TWISTS[id].jobs.includes(job) && !(id === 'dark' && base.light < 0.5) && !(id === 'maze' && base.layout === 'maze'));
  const twists = [], hints = [];
  while (twists.length < count && pool.length) {
    const id = pick(R, pool);
    pool = pool.filter((x) => x !== id && !(id === 'lookalike' && x === 'newfood') && !(id === 'newfood' && x === 'lookalike'));
    if (id === 'newfood') {
      let k = LOOKALIKE[good[0]];
      if (!k || base.foods[k]) k = Object.keys(FOODS).find((x) => !base.foods[x] && x !== good[0]); // new to the base ground, not just to the fitted room
      if (!k) continue;
      site.foods[k] = 4; bad.push(k);
      hints.push(`The site also has ${FOODS[k].plural}, which ${lower(base.name)} never shows. ${where(k)}`.trim());
    } else if (id === 'lookalike') {
      site.foods = { redberry: 6, greenberry: 5, redspike: 5, thistle: 4 }; site.light = Math.min(site.light, 0.5);
      good = ['redberry', 'greenberry']; bad = ['redspike', 'thistle'];
      hints.push('In its dim light the spiky food looks almost like the good food. Antennae can feel spikes.');
    } else { TWISTS[id].apply(site); hints.push(TWISTS[id].hint()); }
    twists.push(id);
  }
  const like = job === 'forage' ? `a small corner of ${lower(base.name)}` : job === 'courier' ? `a smaller part of ${lower(base.name)}` : `like ${lower(base.name)}`;
  if (!twists.length) hints.push(`The job site is ${like}${site.thorns > base.thorns ? ', with thorn bushes to steer around' : ''}.`);
  if (job === 'survey') hints.push('Whiskers or eyes help it turn at walls instead of pressing against them.');
  if (job === 'messenger') hints.push('It will only see the lamp for a moment at the start, while it waits. Without a memory loop it can only guess.');
  if (job === 'courier') hints.push('A nose smells the next flag; whiskers feel the thorns on the way.');
  const flags = job === 'courier' ? 4 + Math.min(2, Math.floor(tier / 2)) : 0;
  const text = client[job].replace('{place}', lower(site.name)).replace('{n}', flags).replace('{good}', list(good, ' and '))
    .replace('{bad}', list(bad, ' or ')).replace('{Bad}', cap(list(bad, ' or ')));
  const senses = job === 'courier' ? ['nose', 'whiskers'] : job === 'survey' ? ['whiskers'] : job === 'messenger' ? ['eyes', 'memory'] : twists.includes('lookalike') ? ['nose', 'antennae'] : ['nose', 'eyes'];
  if ((twists.includes('maze') || twists.includes('thorns')) && !senses.includes('whiskers')) senses.push('whiskers');
  const neurons = 3 + (job === 'forage' || job === 'messenger' ? 1 : 0) + Math.floor(count / 2);
  const parBody = { senses, neurons, move: twists.includes('water') ? 'fins' : 'legs' };
  const suggest = {
    body: { senses: senses.filter((id) => parts.includes(id)), neurons: Math.max(6, neurons + 2), move: parBody.move === 'fins' && parts.includes('fins') ? 'fins' : 'legs' },
    grounds: [baseId],
  };
  for (const id of twists) {
    const to = id === 'newfood' ? Object.keys(GROUNDS).find((x) => x !== baseId && GROUNDS[x].foods[bad[bad.length - 1]]) : TWIST_GROUND[id];
    if (to && !suggest.grounds.includes(to) && suggest.grounds.length < 3) suggest.grounds.push(to);
  }
  return {
    id: `req-${hashSeed(seed, rep).toString(36)}`, seed, tier, rep, client: { name: client.name, role: client.role }, job, good, bad,
    text, hints, site, twists, flags, need: needFor(job, twists), suggest,
    par: { neurons, energy: energyCost(parBody) },
  };
}

const HEAD = ['Pem', 'Bram', 'Quill', 'Tansy', 'Mor', 'Fen', 'Wick', 'Hazel', 'Juni', 'Pip', 'Bix', 'Clem', 'Odo', 'Lark', 'Nim', 'Rue', 'Sorrel', 'Tib'];
const TAIL = ['berly', 'ble', 'ton', 'wick', 'sy', 'ford', 'kin', 'let', 'ett', 'o', 'by', 'well', 'moss', 'dle'];
export function nameCreature(seed) {
  const R = rng(hashSeed('name', seed));
  return pick(R, HEAD) + pick(R, TAIL);
}
