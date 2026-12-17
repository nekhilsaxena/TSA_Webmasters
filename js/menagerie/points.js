// Points: whole-number scoring for every job, what a job needs, and the goal in words.
import { FOODS } from './jobs.js';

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

const FULL = { forage: () => 6, survey: () => 14, courier: (t) => t.total, messenger: (t) => t.rounds };
// Gallery percentage: points over a full mark, clamped.
export function score(request, t) {
  const full = Math.max(1, (FULL[request.job] || FULL.forage)(t) || 1);
  return Math.max(0, Math.min(1, points(request, t) / full));
}

const worth = (request, k) => ((request.good || []).includes(k) ? 1 : (request.bad || []).includes(k) ? -2 : -1);
// What the points came from, one line per cause; only causes that happened.
export function lines(request, t) {
  const out = [], add = (id, label, n, value) => { if (n > 0) out.push({ id, label, n, value }); };
  if (request.job === 'courier') add('flags', 'Flags reached', t.flags, t.flags);
  else if (request.job === 'survey') add('floor', 'Floor covered (%)', Math.round((100 * t.cells) / Math.max(1, t.open)), Math.floor((20 * t.cells) / Math.max(1, t.open)));
  else if (request.job === 'messenger') { add('right', 'Right doors', t.right, t.right); add('wrong', 'Wrong doors', t.wrong, -t.wrong); }
  else for (const k in t.eaten) add(k, FOODS[k].plural, t.eaten[k], worth(request, k) * t.eaten[k]);
  add('thorns', 'Thorns', t.thorns, -t.thorns);
  return out;
}
export const points = (request, t) => lines(request, t).reduce((s, l) => s + l.value, 0);

// Saved requests may only have a target; turn it into points.
export function needOf(request) {
  if (typeof request.need === 'number') return request.need;
  const x = request.target || 0;
  if (request.job === 'courier') return Math.ceil(x * (request.flags || 1));
  if (request.job === 'survey') return Math.round(x * 14);
  if (request.job === 'messenger') return 1;
  return Math.ceil(x * 6);
}
export const isPass = (request, avg) => avg >= needOf(request) - 1e-9;

export function gains(before, after) {
  const was = Object.fromEntries(before.map((l) => [l.id, l.value]));
  const out = after.map((l) => ({ id: l.id, value: l.value - (was[l.id] || 0) }));
  for (const l of before) if (!after.some((a) => a.id === l.id)) out.push({ id: l.id, value: -l.value });
  return out.filter((g) => g.value);
}

export function pointsText(v) {
  const x = Math.round(v * 10) / 10;
  return `${x} ${Math.abs(x) === 1 ? 'point' : 'points'}`;
}

const sign = (v) => (v > 0 ? `+${v}` : `${v}`);
const join = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
// kinds: the foods at home, so a food that is neither good nor bad gets its own rule.
export function goal(request, kinds = []) {
  const rules = [], rule = (id, text, value, note) => rules.push({ id, text: `${text} (${note || sign(value)})`, value });
  const good = request.good || [], bad = request.bad || [];
  if (request.job === 'courier') rule('flags', 'Reach the flags in order', 1, '+1 each');
  else if (request.job === 'survey') rule('floor', 'Look over the whole floor', 1, '+1 for every twentieth of the floor');
  else if (request.job === 'messenger') { rule('right', 'Take the door that matches the lamp', 1); rule('wrong', 'The wrong door', -1); }
  else {
    if (good.length) rule('good', `Eat ${join(good.map((k) => FOODS[k].plural))}`, 1);
    if (bad.length) rule('bad', `Never ${join(bad.map((k) => FOODS[k].plural))}`, -2);
    if (kinds.some((k) => !good.includes(k) && !bad.includes(k))) rule('other', 'Anything else', -1);
  }
  if ((request.site || {}).thorns > 0) rule('thorns', 'Thorns', -1);
  return { rules, need: needOf(request) };
}
export function goalText(request, kinds) {
  const g = goal(request, kinds);
  return `${g.rules.map((r) => `${r.text}.`).join(' ')} Needs ${pointsText(g.need)}.`;
}

const lower = (s) => s[0].toLowerCase() + s.slice(1);
const many = (n, k) => `${n} ${n === 1 ? lower(FOODS[k].name) : FOODS[k].plural}`;

export function report(request, t) {
  const pass = isPass(request, points(request, t)), site = request.site || {};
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
  const goods = request.good || [];
  let good = 0, worst = null;
  for (const k in t.eaten) {
    if (goods.includes(k)) good += t.eaten[k];
    else if (t.eaten[k] && (!worst || t.eaten[k] > t.eaten[worst])) worst = k;
  }
  const g0 = goods[0];
  const a = `It ate ${goods.length === 1 ? many(good, g0) : `${good} good ${good === 1 ? 'bite' : 'bites'}`}${worst ? ` and ${many(t.eaten[worst], worst)}` : ''}.`;
  if (pass) return say(a, worst ? 'Close enough to do the job.' : 'It did exactly what was asked.');
  if (worst && t.eaten[worst] >= 2) {
    if (!g0) return say(a, 'It ate what it should have left alone.');
    if (FOODS[worst].spiky && !FOODS[g0].spiky) return say(a, 'It never learned that spikes were bad.');
    if (site.light < 0.5) return say(a, 'In the dim light its eyes could not tell the food apart.');
    return say(a, `It never learned to tell ${FOODS[worst].plural} from ${FOODS[g0].plural}.`);
  }
  if (good + (worst ? t.eaten[worst] : 0) === 0) return say(a, 'It never took a bite; its brain never learned when to eat.');
  if (site.wet && site.water) return say(a, 'Much of the food floated on water it could not reach.');
  return say(a, tail || 'It was too slow to find enough before time ran out.');
}

