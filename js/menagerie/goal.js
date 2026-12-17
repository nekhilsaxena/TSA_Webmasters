// keep the client's request in view
import { h } from '../shell.js';
import { FOODS } from './jobs.js';
import { goal, pointsText } from './points.js';
import { NEURONS } from './parts.js';
import { foodIcon, markIcon } from './draw.js';
export { stepNames } from './store.js';
import { stepNames } from './store.js';

/** check what foods actually show up at home */
export const kindsOf = (request) => Object.keys(request.site?.foods || {});

/** use the client's suggestions when the save has them */
export function suggestOf(request) {
  if (request.suggest) return request.suggest;
  const n = (request.par?.neurons || 4) + 2;
  return { body: { senses: ['nose', 'eyes'], neurons: Math.max(NEURONS.min, Math.min(NEURONS.max, n)), move: 'legs' }, grounds: [] };
}

const food = (k) => h('span', { class: 'mg-goal__food' }, foodIcon(k, 22), h('span', null, FOODS[k].plural));
// give each non-food rule a picture too
const MARK = { flags: 'flag', floor: 'floor', right: 'door', wrong: 'door', thorns: 'thorn' };
// turn the food rules into short instructions
const foods = (verb, list, joiner) => [`${verb} `, ...list.flatMap((k, i) => [i ? ` ${joiner} ` : '', food(k)])];
const split = (text) => { const m = /^(.*) \(([^()]*)\)$/.exec(text); return m ? [m[1], m[2]] : [text, '']; };

/** pass in the job and how many creatures you've delivered */
export function goalStrip(request, { served = 0, current = '', kinds = kindsOf(request) } = {}) {
  const g = goal(request, kinds);
  const rules = g.rules.map((r) => {
    const [words, pts] = split(r.text);
    const list = r.id === 'good' ? request.good : r.id === 'bad' ? request.bad : null;
    const label = list ? (r.id === 'good' ? foods('Eat', list, 'and') : foods('Never', list, 'or'))
      : [MARK[r.id] ? h('span', { class: 'mg-goal__food' }, markIcon(MARK[r.id], 22)) : '', words];
    return h('li', { class: 'mg-goal__rule' }, h('span', { class: 'mg-goal__words' }, label), h('b', { class: 'mg-goal__pts' }, pts));
  });
  const steps = stepNames(served).map((n) => h('li', n === current ? { 'aria-current': 'step' } : null, n));
  return h('section', { class: 'mg-goal', 'aria-label': 'The goal' },
    h('ul', { class: 'mg-goal__rules' }, rules),
    h('p', { class: 'mg-goal__need' }, 'Needs ', h('b', null, pointsText(g.need))),
    h('ol', { class: 'mg-goal__steps', 'aria-label': 'Steps' }, steps));
}
