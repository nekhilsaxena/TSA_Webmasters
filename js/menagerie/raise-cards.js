// The raise screen's cards: one per creature (A, B, C) with what its points came from and its total, the tabs that
// pick one room at a time on narrow screens, and the "It thinks you want" list. DOM only; raise-run.js drives them.
import { h } from '../shell.js';
import { FOODS } from './jobs.js';
import { pointsText } from './points.js';
import { foodIcon, markIcon } from './draw.js';
import { sign } from './raise-stage.js';

const ABC = ['A', 'B', 'C'];
const WORDS = { flags: 'flags', floor: 'floor covered', right: 'right doors', wrong: 'wrong doors', thorns: 'thorns' };
const THINGS = { flags: 'Flags', floor: 'Covering the floor', right: 'The right door', wrong: 'Wrong doors', thorns: 'Thorns' };
const MARK = { flags: 'flag', floor: 'floor', right: 'door', wrong: 'door', thorns: 'thorn' };
const icon = (id) => (FOODS[id] ? foodIcon(id, 20) : markIcon(MARK[id] || 'thorn', 20));

export function cards() {
  const totals = [], lists = [], looks = [], tabs = [];
  const api = { tab: 0, onTab: null, onCloser: null, select, tally, closer };
  const el = h('div', { class: 'mg-raise-cards' }, ABC.map((n, i) => {
    lists[i] = h('ul', { class: 'mg-raise-card__lines' });
    totals[i] = h('strong', { class: 'mg-raise-card__total' }, pointsText(0));
    looks[i] = h('button', { class: 'mg-raise-link mg-raise-card__look', type: 'button', 'aria-pressed': 'false', onclick: () => api.onCloser?.(i) }, 'Look closer');
    return h('section', { class: 'mg-raise-card', id: `mg-raise-card-${n}`, 'aria-labelledby': `mg-raise-card-${n}-h` },
      h('h3', { class: 'mg-raise-card__name', id: `mg-raise-card-${n}-h` }, `Creature ${n}`), lists[i], totals[i], looks[i]);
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
    api.onTab?.(i);
  }
  /** Card i: what its points came from ("+3 green berries", "-8 thistles") and its total. */
  function tally(i, ls, total) {
    lists[i].replaceChildren(...ls.map((l) => h('li', {}, icon(l.id), h('span', {}, `${sign(l.value)} ${FOODS[l.id] ? FOODS[l.id].plural : WORDS[l.id] || l.label}`))));
    totals[i].textContent = pointsText(total);
    tabs[i].lastChild.textContent = pointsText(total);
  }
  /** Which card's Look closer is pressed (null: none). */
  function closer(i) {
    looks.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); b.textContent = k === i ? 'Back to all three' : 'Look closer'; });
  }
  return Object.assign(api, { el, tabs: bar });
}

/** "It thinks you want": each thing's picture, name and yes, no or not sure. */
export function thinks(said) {
  return h('ul', { class: 'mg-raise-thinks' }, Object.keys(said).map((id) => h('li', {}, icon(id),
    h('span', { class: 'mg-raise-thinks__name' }, FOODS[id] ? FOODS[id].plural[0].toUpperCase() + FOODS[id].plural.slice(1) : THINGS[id] || id),
    h('b', { class: `mg-raise-thinks__say is-${said[id].replace(' ', '-')}` }, said[id]))));
}
