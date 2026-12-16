// Jobs, foods and grounds; the endless request generator; scoring and plain-words reports.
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

// Raw job score (can go below 0 or above 1); evolution selects on it, score() clamps it.
export function raw(request, t) {
  const prick = 0.04 * t.thorns;
  if (request.job === 'courier') return (t.flags + t.near) / Math.max(1, t.total) - prick;
  if (request.job === 'survey') return t.cells / Math.max(1, t.open) / 0.7 - prick; // 70% of the floor is a full score
  // Messenger: right doors minus wrong ones, over the rounds the room allows (t.rounds); reaching any door, and heading for one, count a little
  // toward selection only (score() leaves them out), so a guesser scores about 0 and only memory gets past it.
  if (request.job === 'messenger') return (t.right - t.wrong + 0.3 * (t.right + t.wrong) + 0.3 * t.near) / Math.max(1, t.rounds || 3) - prick;
  let net = 0;
  for (const k in t.eaten) {
    const n = t.eaten[k];
    if (n) net += request.good.includes(k) ? n : request.bad.includes(k) ? -2 * n : -n;
  }
  return net / Math.min(6, Math.max(2, Math.ceil(t.avail * 0.6))) - prick; // 6 net good bites is a full score
}
export function score(request, t) {
  const v = request.job === 'messenger' ? (t.right - t.wrong) / Math.max(1, t.rounds || 3) - 0.04 * t.thorns : raw(request, t);
  return Math.max(0, Math.min(1, v));
}

const lower = (s) => s[0].toLowerCase() + s.slice(1);
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const many = (n, k) => `${n} ${n === 1 ? lower(FOODS[k].name) : FOODS[k].plural}`;
const list = (ks, joiner) => (ks.length > 2 ? 'anything else' : ks.map((k) => FOODS[k].plural).join(joiner));

export function report(request, t) {
  const pass = score(request, t) >= request.target, site = request.site || {};
  const say = (a, b) => (b ? `${a} ${b}` : a);
  let tail = '';
  if (t.thorns >= 3) tail = `It walked into thorns ${t.thorns} times.`;
  else if (t.bumps >= 8) tail = `It bumped into walls ${t.bumps} times.`;
  if (request.job === 'courier') {
    const a = `It reached ${t.flags} of ${t.total} flags.`;
    if (pass) return say(a, 'Every one in order.');
    return say(a, t.flags === 0 ? 'It never found its way to the first flag.' : tail || 'It ran out of time between flags.');
  }
  if (request.job === 'survey') {
    const a = `It looked over ${Math.round((100 * t.cells) / Math.max(1, t.open))}% of the room.`;
    if (pass) return say(a, 'Hardly a corner missed.');
    return say(a, t.bumps >= 8 ? 'It spent much of its time pressed against walls.' : 'It kept going over the same ground.');
  }
  if (request.job === 'messenger') {
    const n = (k) => (k === 1 ? 'once' : k === 2 ? 'twice' : `${k} times`);
    if (!t.right && !t.wrong) return say('It never reached a door.', tail || 'It wandered until time ran out.');
    const a = !t.wrong ? `It took the right door ${n(t.right)} and never the wrong one.` : !t.right ? `It took the wrong door ${n(t.wrong)}.`
      : `It took the right door ${n(t.right)} and the wrong one ${n(t.wrong)}.`;
    if (pass) return say(a, t.wrong ? 'It remembered the lamp most of the time.' : 'It remembered the lamp every time.');
    return say(a, t.wrong ? "It forgot the lamp's color halfway and guessed." : 'It was too slow to carry enough messages.');
  }
  let good = 0, worst = null;
  for (const k in t.eaten) {
    if (request.good.includes(k)) good += t.eaten[k];
    else if (t.eaten[k] && (!worst || t.eaten[k] > t.eaten[worst])) worst = k;
  }
  const g0 = request.good[0];
  const a = `It ate ${request.good.length === 1 ? many(good, g0) : `${good} good ${good === 1 ? 'bite' : 'bites'}`}${worst ? ` and ${many(t.eaten[worst], worst)}` : ''}.`;
  if (pass) return say(a, worst ? 'Close enough to do the job.' : 'It did exactly what was asked.');
  if (worst && t.eaten[worst] >= 2) {
    if (FOODS[worst].spiky && !FOODS[g0].spiky) return say(a, 'It never learned that spikes were bad.');
    if (site.light < 0.5) return say(a, 'In the dim light its eyes could not tell the food apart.');
    return say(a, `It never learned to tell ${FOODS[worst].plural} from ${FOODS[g0].plural}.`);
  }
  if (good + (worst ? t.eaten[worst] : 0) === 0) return say(a, 'It never took a bite; its brain never learned when to eat.');
  if (site.wet && site.water) return say(a, 'Much of the food floated on water it could not reach.');
  return say(a, tail || 'It was too slow to find enough before time ran out.');
}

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
  courier: [['hall', 'orchard'], ['hall', 'orchard', 'glasshouse', 'sculpture', 'maze', 'cellar']],
  survey: [['hall', 'orchard'], ['hall', 'orchard', 'cellar', 'sculpture', 'glasshouse']],
  messenger: [['hall', 'orchard'], ['hall', 'orchard', 'cellar', 'glasshouse']],
};
const where = (k) => { // 'The market has them.' / 'The market and the glasshouse have them.'
  const names = Object.values(GROUNDS).filter((x) => x.foods[k]).map((x) => lower(x.name)).slice(0, 2);
  return names.length ? `${cap(names.join(' and '))} ${names.length > 1 ? 'have' : 'has'} them.` : '';
};
const TWISTS = {
  dark: { rep: 2, jobs: 'forage courier survey messenger', apply: (s) => { s.light = 0.35; s.name += ' after dark'; },
    hint: (job) => (job === 'messenger' ? 'It will work in the dark, where the lamp looks dim. The cellar is just as dim, a good place to practise.'
      : 'It will work in the dark, where eyes see little. The cellar is just as dim; a nose works anywhere.') },
  newfood: { rep: 2, jobs: 'forage' },
  thorns: { rep: 2, jobs: 'forage courier messenger', apply: (s) => { s.thorns += 6; },
    hint: () => 'The site is thick with thorn bushes. Whiskers feel them, and the sculpture garden has plenty.' },
  big: { rep: 3, jobs: 'forage courier survey messenger', apply: (s) => { s.size = s.size.map((v) => Math.round(v * 1.35)); for (const k in s.foods) s.foods[k] = Math.round(s.foods[k] * 1.5); },
    hint: () => 'The site is a far bigger room than any it has grown up in.' },
  maze: { rep: 3, jobs: 'forage courier survey', apply: (s) => { s.layout = 'maze'; s.walls = 0; },
    hint: () => 'The site is walled in like a maze. The hedge maze is the place to practise.' },
  water: { rep: 4, jobs: 'forage courier', apply: (s) => { s.water = 3; s.wet = 0.6; },
    hint: () => 'Much of it sits on ponds. Legs cannot swim but fins can, and the pond garden has water.' },
  lookalike: { rep: 6, jobs: 'forage' },
};
const tierOf = (rep) => (rep < 2 ? 0 : rep < 3 ? 1 : rep < 4 ? 2 : rep < 6 ? 3 : rep < 9 ? 4 : Math.min(8, 5 + Math.floor((rep - 9) / 4)));

export function generateRequest(seed, rep = 0) {
  const R = rng(hashSeed('request', seed, rep)), tier = tierOf(rep), parts = unlocked(rep);
  const jobs = ['forage', 'forage', 'courier', ...(parts.includes('memory') ? ['messenger', 'messenger', 'survey', 'forage'] : [])];
  const job = pick(R, jobs), client = pick(R, CLIENTS), baseId = pick(R, BASES[job][tier ? 1 : 0]), base = GROUNDS[baseId];
  const site = JSON.parse(JSON.stringify(base));
  let good = [], bad = [];
  if (job === 'forage') {
    const kinds = Object.keys(base.foods), plain = kinds.filter((k) => !FOODS[k].spiky);
    good = [pick(R, plain)]; bad = kinds.filter((k) => k !== good[0]);
  }
  const count = tier === 0 ? 0 : tier < 3 ? 1 : tier < 5 ? 2 : 3;
  let pool = Object.keys(TWISTS).filter((id) => TWISTS[id].rep <= rep && TWISTS[id].jobs.includes(job) && !(id === 'dark' && base.light < 0.5) && !(id === 'maze' && base.layout === 'maze'));
  const twists = [], hints = [];
  while (twists.length < count && pool.length) {
    const id = pick(R, pool);
    pool = pool.filter((x) => x !== id && !(id === 'lookalike' && x === 'newfood') && !(id === 'newfood' && x === 'lookalike'));
    if (id === 'newfood') {
      let k = LOOKALIKE[good[0]];
      if (!k || site.foods[k]) k = Object.keys(FOODS).find((x) => !site.foods[x] && x !== good[0]);
      if (!k) continue;
      site.foods[k] = 4; bad.push(k);
      hints.push(`The site also has ${FOODS[k].plural}, which ${lower(base.name)} never shows. ${where(k)}`.trim());
    } else if (id === 'lookalike') {
      site.foods = { redberry: 6, greenberry: 5, redspike: 5, thistle: 4 }; site.light = Math.min(site.light, 0.5);
      good = ['redberry', 'greenberry']; bad = ['redspike', 'thistle'];
      hints.push('In its dim light the spiky food looks almost like the good food. Antennae can feel spikes.');
    } else { TWISTS[id].apply(site); hints.push(TWISTS[id].hint(job)); }
    twists.push(id);
  }
  if (!twists.length) hints.push(`The job site is just like ${lower(base.name)}.`);
  if (job === 'survey') hints.push('Whiskers or eyes help it turn at walls instead of pressing against them.');
  if (job === 'messenger') hints.push('It will only see the lamp for a moment at the start, while it waits. Without a memory loop it can only guess.');
  if (job === 'courier') hints.push('A nose smells the next flag; eyes see it as a pale pennant.');
  const flags = job === 'courier' ? 4 + Math.min(2, Math.floor(tier / 2)) : 0;
  const text = client[job].replace('{place}', lower(site.name)).replace('{n}', flags).replace('{good}', list(good, ' and '))
    .replace('{bad}', list(bad, ' or ')).replace('{Bad}', cap(list(bad, ' or ')));
  const senses = job === 'courier' ? ['nose'] : job === 'survey' ? ['whiskers'] : job === 'messenger' ? ['eyes', 'memory'] : twists.includes('lookalike') ? ['nose', 'antennae'] : ['nose', 'eyes'];
  if (twists.includes('maze') || twists.includes('thorns')) senses.push('whiskers');
  const neurons = 3 + (job === 'forage' || job === 'messenger' ? 1 : 0) + Math.floor(count / 2);
  const parBody = { senses, neurons, move: twists.includes('water') ? 'fins' : 'legs' };
  return {
    id: `req-${hashSeed(seed, rep).toString(36)}`, seed, tier, rep, client: { name: client.name, role: client.role }, job, good, bad,
    text, hints, site, twists, flags, target: Math.round(Math.min(0.7, 0.5 + 0.03 * tier) * 100) / 100,
    par: { neurons, energy: energyCost(parBody) },
  };
}

const HEAD = ['Pem', 'Bram', 'Quill', 'Tansy', 'Mor', 'Fen', 'Wick', 'Hazel', 'Juni', 'Pip', 'Bix', 'Clem', 'Odo', 'Lark', 'Nim', 'Rue', 'Sorrel', 'Tib'];
const TAIL = ['berly', 'ble', 'ton', 'wick', 'sy', 'ford', 'kin', 'let', 'ett', 'o', 'by', 'well', 'moss', 'dle'];
export function nameCreature(seed) {
  const R = rng(hashSeed('name', seed));
  return pick(R, HEAD) + pick(R, TAIL);
}
