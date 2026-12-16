// Shared parts of the Undercroft stations (U.1 to U.4): the Lab / Code tabs, the code view that prints
// the real running functions with fn.toString(), the "Try these" challenge list, and the train event.
import { h } from '../shell.js';

let uid = 0;

/** Tabs: [{ label, body }]. Arrow keys move between tabs, as the ARIA tabs pattern asks. */
export function tabs(name, list) {
  const id = `undercroft-${name}-${++uid}`;
  const btns = list.map((t, i) => h('button', { class: 'undercroft-tab', type: 'button', role: 'tab', id: `${id}-t${i}`, 'aria-controls': `${id}-p${i}`, 'aria-selected': String(!i), tabindex: i ? '-1' : '0' }, t.label));
  const panes = list.map((t, i) => h('div', { class: 'undercroft-pane', role: 'tabpanel', id: `${id}-p${i}`, 'aria-labelledby': `${id}-t${i}`, hidden: i ? true : null }, t.body));
  const select = (i, focus) => {
    btns.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    panes.forEach((p, j) => { p.hidden = i !== j; });
    if (focus) btns[i].focus();
    list[i].onShow?.();
  };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => select(i));
    b.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); select((i + d + btns.length) % btns.length, true); }
    });
  });
  return h('div', { class: 'undercroft-tabs' }, h('div', { class: 'undercroft-tablist', role: 'tablist', 'aria-label': 'Station views' }, btns), panes);
}

/** The Code tab: the math once, then the source of each function that does the work. */
export function code(math, fns) {
  return h('div', { class: 'undercroft-code' },
    h('dl', { class: 'undercroft-math' }, math.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    h('p', { class: 'small' }, 'This is the code running on this page, read from the functions themselves.'),
    fns.map((fn) => h('pre', { class: 'undercroft-src', tabindex: '0', 'aria-label': `Source of ${fn.name}` }, h('code', {}, fn.toString()))));
}

/** "Try these": a list of challenges. done(id) ticks one and returns how many are ticked. */
export function challenges(list, onTick) {
  const ticked = new Set();
  const items = new Map(list.map((c) => [c.id, h('li', { class: 'undercroft-try__item', 'data-done': 'false' },
    h('span', { class: 'undercroft-try__mark', 'aria-hidden': 'true' }), h('span', {}, h('strong', {}, c.title), ' ', c.text))]));
  const el = h('div', { class: 'undercroft-try' }, h('h4', { class: 'undercroft-h' }, 'Try these'), h('ul', { class: 'undercroft-try__list', role: 'list' }, [...items.values()]));
  return {
    el,
    has: (id) => ticked.has(id),
    done(id) {
      if (ticked.has(id) || !items.has(id)) return ticked.size;
      ticked.add(id);
      const li = items.get(id);
      li.dataset.done = 'true';
      li.append(h('span', { class: 'visually-hidden' }, ' Done.'));
      onTick?.(id, ticked.size);
      return ticked.size;
    },
  };
}

export const fireTrain = (station, examples) => window.dispatchEvent(new CustomEvent('glassbox:train', { detail: { station, examples } }));

/** A color token, read where the widget sits (inside the walnut panel the ink and paper tokens are re-scoped). */
export const tok = (el, name, fb) => getComputedStyle(el).getPropertyValue(name).trim() || fb;

/** Numbers short enough to read: two decimals, a minus sign that lines up. */
export const n2 = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
