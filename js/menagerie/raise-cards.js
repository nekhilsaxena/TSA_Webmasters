// The raise screen's cards: one per creature (A, B, C) under its room, with what it did, the points each thing
// earned, its total and its Pick button; the Look closer links; the tabs that show one room at a time on narrow
// screens; and the "It thinks you want" list. DOM only; raise-run.js drives them.
import { h } from '../shell.js';
import { FOODS } from './jobs.js';
import { pointsText } from './points.js';
import { foodIcon, markIcon } from './draw.js';
import { sign } from './raise-stage.js';

const ABC = ['A', 'B', 'C'];
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
// What it did, as a count: "4 thistles", "1 green berry", "3 thorn pricks"; the floor in twentieths, as the goal counts it
const did = (l) => (FOODS[l.id] ? many(l.n, FOODS[l.id].name.toLowerCase(), FOODS[l.id].plural)
  : l.id === 'floor' ? `${many(l.value, 'twentieth', 'twentieths')} of the floor`
    : many(l.n, ...({ flags: ['flag', 'flags'], right: ['right door', 'right doors'], wrong: ['wrong door', 'wrong doors'], thorns: ['thorn prick', 'thorn pricks'] }[l.id] || [l.label, l.label])));
const THINGS = { flags: 'Flags', floor: 'Covering the floor', right: 'The right door', wrong: 'Wrong doors', thorns: 'Thorns' };
const MARK = { flags: 'flag', floor: 'floor', right: 'door', wrong: 'door', thorns: 'thorn' };
const icon = (id) => (FOODS[id] ? foodIcon(id, 20) : markIcon(MARK[id] || 'thorn', 20));

/** The rows of a card: what it did as a count, and the points that earned, apart. */
export const tallyList = (ls) => ls.map((l) => h('li', {}, icon(l.id), h('span', { class: 'mg-raise-card__did' }, did(l)), h('b', { class: 'mg-raise-card__pts' }, sign(l.value))));

export function cards() {
  const totals = [], lists = [], looks = [], tabs = [], picks = [], taughts = [];
  const api = { tab: 0, onTab: null, onCloser: null, onPick: null, select, tally, closer, pickable, taught, choose };
  // The three cards first, then the Look closer links in a second row: the keyboard meets Pick A, B and C in a row
  const el = h('div', { class: 'mg-raise-cards' }, ABC.map((n, i) => {
    lists[i] = h('ul', { class: 'mg-raise-card__lines' });
    totals[i] = h('strong', { class: 'mg-raise-card__total' }, pointsText(0));
    taughts[i] = h('span', { class: 'mg-raise-card__taught', hidden: true });
    picks[i] = h('button', { class: 'btn btn--wing btn--small mg-raise-card__pick', type: 'button', disabled: true, onclick: () => api.onPick?.(i) }, `Pick ${n}`);
    return h('section', { class: 'mg-raise-card', id: `mg-raise-card-${n}`, 'aria-labelledby': `mg-raise-card-${n}-h` },
      h('div', { class: 'mg-raise-card__head' }, h('h3', { class: 'mg-raise-card__name', id: `mg-raise-card-${n}-h` }, `Creature ${n}`), taughts[i]), lists[i], totals[i], picks[i]);
  }), ABC.map((n, i) => {
    looks[i] = h('button', { class: 'mg-raise-link mg-raise-card__look', type: 'button', 'aria-pressed': 'false', 'aria-label': `Look closer at creature ${n}`, onclick: () => api.onCloser?.(i) }, 'Look closer');
    return looks[i];
  }));
  // Narrow screens: one room at a time; the tabs keep all three totals in sight
  const bar = h('div', { class: 'mg-raise-tabs', role: 'tablist', 'aria-label': 'Creatures' }, ABC.map((n, i) => {
    tabs[i] = h('button', { class: 'mg-raise-tab', type: 'button', role: 'tab', id: `mg-raise-tab-${n}`, 'aria-controls': `mg-raise-card-${n}`, 'aria-selected': String(!i), tabindex: i ? '-1' : '0', onclick: () => select(i) },
      h('span', { class: 'mg-raise-tab__name' }, n), h('span', { class: 'mg-raise-tab__total' }, pointsText(0)));
    return tabs[i];
  }));
  bar.addEventListener('keydown', (e) => {
    const k = { ArrowRight: 1, ArrowLeft: -1, Home: -9, End: 9 }[e.key];
    if (k == null) return;
    e.preventDefault();
    const i = Math.abs(k) === 9 ? (k < 0 ? 0 : 2) : (api.tab + k + 3) % 3;
    select(i); tabs[i].focus();
  });
  el.querySelectorAll('.mg-raise-card').forEach((c, i) => c.classList.toggle('is-tab', !i));
  function select(i) {
    api.tab = i;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    el.querySelectorAll('.mg-raise-card').forEach((c, k) => c.classList.toggle('is-tab', k === i));
    if (el.querySelector('.is-chosen')) el.querySelectorAll('.mg-raise-card').forEach((c, k) => c.classList.toggle('is-chosen', k === i));   // the keyboard leads the open one
    api.onTab?.(i);
  }
  /** Card i: what its points came from ("+3 green berries", "-8 thistles") and its total. */
  function tally(i, ls, total) {
    lists[i].replaceChildren(...tallyList(ls));
    totals[i].textContent = pointsText(total);
    tabs[i].lastChild.textContent = pointsText(total);
  }
  /** Card i while it follows you (now), then how many times it was taught this round; 0 clears it. */
  function taught(i, n, now = false) {
    taughts[i].hidden = !now && !n;
    taughts[i].classList.toggle('is-now', now);
    taughts[i].textContent = now ? 'Following you' : `Taught ${many(n, 'time', 'times')}`;
  }
  /** The creature the keyboard leads: its card is marked, and on narrow screens (where the tabs show) its tab opens. */
  function choose(i) {
    el.querySelectorAll('.mg-raise-card').forEach((c, k) => c.classList.toggle('is-chosen', k === i));
    if (getComputedStyle(bar).display !== 'none') select(i);
  }
  /** The Pick buttons work only while the visitor is choosing. */
  function pickable(on) { picks.forEach((b) => { b.disabled = !on; }); }
  /** Which card's Look closer is pressed (null: none). */
  function closer(i) {
    looks.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); b.textContent = k === i ? 'Back to all three' : 'Look closer'; b.setAttribute('aria-label', k === i ? 'Back to all three rooms' : `Look closer at creature ${ABC[k]}`); });
  }
  return Object.assign(api, { el, tabs: bar });
}

/** "It thinks you want": each thing's picture, name and yes, no or not sure. Short: one line, the names left to the
 *  pictures (and to screen readers), under a small label. */
export function thinks(said, short = false) {
  const name = (id) => (FOODS[id] ? FOODS[id].plural[0].toUpperCase() + FOODS[id].plural.slice(1) : THINGS[id] || id);
  const list = h('ul', { class: `mg-raise-thinks${short ? ' mg-raise-thinks--short' : ''}`, 'aria-label': short ? 'It thinks you want' : null }, Object.keys(said).map((id) => h('li', short ? { title: name(id) } : {}, icon(id),
    h('span', { class: short ? 'visually-hidden' : 'mg-raise-thinks__name' }, name(id)),
    h('b', { class: `mg-raise-thinks__say is-${said[id].replace(' ', '-')}` }, said[id]))));
  return short ? h('div', { class: 'mg-raise-thinks-line' }, h('span', { class: 'mg-raise-thinks-line__k', 'aria-hidden': 'true' }, 'It thinks you want'), list) : list;
}
