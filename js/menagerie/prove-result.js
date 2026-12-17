// The proving result, as the words and buttons of one panel: the outcome first, then why, then one main button.
// DOM only; prove.js decides, saves, and puts it on screen.
import { h } from '../shell.js';
import { PARTS } from './parts.js';
import { needOf, pointsText } from './points.js';

const btn = (text, cls, onclick) => h('button', { type: 'button', class: `btn ${cls}`, onclick }, text);
const link = (text, onclick) => h('button', { class: 'mg-raise-link', type: 'button', onclick }, text);

/** What the next creature gets that this one did not, one line per thing that just arrived. */
export function arrived(rowNow, rowNext) {
  const out = [];
  if (!rowNow.body && rowNext.body) out.push('Next time you choose its body at the workbench, and three letters wait on the desk.');
  if (!rowNow.grounds && rowNext.grounds) out.push('Next time you also choose the places it grows up in.');
  if (!rowNow.par && rowNext.par) out.push('From now on par counts: a small brain that uses little energy earns a gold seal.');
  return out;
}

/**
 * The panel's parts: [heading, plaque, ...lines, buttons]. The plaque and its number come back too, for the gilding.
 * o: { a, req, pass, avg, home, why, row, go, won: { creature, rep, gained, fresh, news, energy } }
 */
export function resultParts(o) {
  const { a, req, pass, avg, home, why, row, go, won, demo } = o, client = req.client.name;
  const head = h('h2', {}, pass ? `Passed. ${client} takes ${a.name}.` : `Not this time. ${client} sent ${a.name} back.`);
  const num = h('span', { class: 'mg-prove-plaque__num' }, pointsText(avg));
  const plaque = h('div', { class: `mg-prove-plaque ${pass ? 'is-pass' : 'is-fail'}` }, num,
    h('p', { class: 'mg-prove-plaque__need' }, `on average over three rooms it had never seen. The client needed ${pointsText(needOf(req))}.`));
  const parts = [head, plaque];
  if (home != null && row.grounds) parts.push(h('p', { class: 'mg-prove-home' }, `At home ${pointsText(home)}. Somewhere new ${pointsText(avg)}.`));
  if (pass) {
    const { creature, rep, gained, fresh, news, energy } = won, par = req.par || {};
    parts.push(h('p', { class: 'mg-prove-rep' }, `Reputation ${gained > 0 ? '+' : ''}${gained}, now ${rep}.`));
    if (row.par) parts.push(h('p', { class: 'mg-prove-par' }, creature.seal
      ? `Gold seal: ${a.body.neurons} neurons and ${energy} energy a second, at or under par.`
      : `No seal this time. Par is ${par.neurons} neurons and ${par.energy} energy a second; it used ${a.body.neurons} and ${energy}.`));
    if (fresh.length) parts.push(h('p', { class: 'mg-prove-unlock' }, `New part${fresh.length > 1 ? 's' : ''} for the next creature: ${fresh.map((id) => PARTS[id].name).join(', ')}.`));
    for (const t of news) parts.push(h('p', { class: 'mg-prove-unlock' }, t));
    parts.push(h('p', { class: 'mg-prove-case' }, `${a.name} goes into a glass case in the hall.`),
      h('div', { class: 'btn-row' }, btn('Back to the hall', 'btn--wing btn--small', () => go('hall'))),
      demo === 'first' ? h('p', { class: 'mg-full' }, h('a', { href: 'menagerie.html?demo=1' }, 'See the full game')) : null);
  } else {
    if (why) parts.push(h('p', { class: 'mg-raise-complaint' }, why));
    parts.push(h('div', { class: 'btn-row' }, btn('Teach it more', 'btn--wing btn--small', () => go('raise')),
      row.body ? link('Change the body', () => go('design')) : null, row.body ? link('Open its brain', () => go('bench')) : null));
  }
  return { parts, plaque, num };
}
