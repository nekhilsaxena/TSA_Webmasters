// give A, B and C a card each
import { h } from '../shell.js';
import { FOODS } from './jobs.js';
import { pointsText } from './points.js';
import { foodIcon, markIcon } from './draw.js';
import { sign } from './raise-stage.js';

const ABC = ['A', 'B', 'C'];
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
// say how many of each thing it got
const did = (l) => (FOODS[l.id] ? many(l.n, FOODS[l.id].name.toLowerCase(), FOODS[l.id].plural)
  : l.id === 'floor' ? `${many(l.value, 'twentieth', 'twentieths')} of the floor`
    : many(l.n, ...({ flags: ['flag', 'flags'], right: ['right door', 'right doors'], wrong: ['wrong door', 'wrong doors'], thorns: ['thorn prick', 'thorn pricks'] }[l.id] || [l.label, l.label])));
const THINGS = { flags: 'Flags', floor: 'Covering the floor', right: 'The right door', wrong: 'Wrong doors', thorns: 'Thorns' };
const MARK = { flags: 'flag', floor: 'floor', right: 'door', wrong: 'door', thorns: 'thorn' };
const icon = (id) => (FOODS[id] ? foodIcon(id, 20) : markIcon(MARK[id] || 'thorn', 20));

/** pair each count with its points */
export const tallyList = (ls) => ls.map((l) => h('li', {}, icon(l.id), h('span', { class: 'mg-raise-card__did' }, did(l)), h('b', { class: 'mg-raise-card__pts' }, sign(l.value))));

export function cards() {
  const totals = [], lists = [], looks = [], tabs = [], picks = [], taughts = [];
  const api = { tab: 0, onTab: null, onCloser: null, onPick: null, select, tally, closer, pickable, taught, choose };
  // put Look closer after the three cards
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
  // switch rooms with tabs on narrow screens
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
    if (el.querySelector('.is-chosen')) el.querySelectorAll('.mg-raise-card').forEach((c, k) => c.classList.toggle('is-chosen', k === i));   // let the keys guide the visible creature
    api.onTab?.(i);
  }
  /** break down this creature's points */
  function tally(i, ls, total) {
    lists[i].replaceChildren(...tallyList(ls));
    totals[i].textContent = pointsText(total);
    tabs[i].lastChild.textContent = pointsText(total);
  }
  /** show when it's following and how long till the next nudge */
  function taught(i, n, now = false) {
    taughts[i].hidden = !now && !n;
    taughts[i].classList.toggle('is-now', now);
    taughts[i].textContent = now ? 'Following you' : `Taught ${many(n, 'time', 'times')}`;
  }
  /** mark the creature the keyboard controls */
  function choose(i) {
    el.querySelectorAll('.mg-raise-card').forEach((c, k) => c.classList.toggle('is-chosen', k === i));
    if (getComputedStyle(bar).display !== 'none') select(i);
  }
  /** only enable Pick when it's time to choose */
  function pickable(on) { picks.forEach((b) => { b.disabled = !on; }); }
  /** remember which card we're looking at up close */
  function closer(i) {
    looks.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); b.textContent = k === i ? 'Back to all three' : 'Look closer'; b.setAttribute('aria-label', k === i ? 'Back to all three rooms' : `Look closer at creature ${ABC[k]}`); });
  }
  return Object.assign(api, { el, tabs: bar });
}

/** show what the creature thinks matters */
export function thinks(said, short = false) {
  const name = (id) => (FOODS[id] ? FOODS[id].plural[0].toUpperCase() + FOODS[id].plural.slice(1) : THINGS[id] || id);
  const list = h('ul', { class: `mg-raise-thinks${short ? ' mg-raise-thinks--short' : ''}`, 'aria-label': short ? 'It thinks you want' : null }, Object.keys(said).map((id) => h('li', short ? { title: name(id) } : {}, icon(id),
    h('span', { class: short ? 'visually-hidden' : 'mg-raise-thinks__name' }, name(id)),
    h('b', { class: `mg-raise-thinks__say is-${said[id].replace(' ', '-')}` }, said[id]))));
  return short ? h('div', { class: 'mg-raise-thinks-line' }, h('span', { class: 'mg-raise-thinks-line__k', 'aria-hidden': 'true' }, 'It thinks you want'), list) : list;
}
