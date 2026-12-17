// shared controls for the four downstairs labs
import { h } from '../shell.js';

let uid = 0;

/** let the arrow keys switch between Lab and Code */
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

/** show the math and the actual functions that run it */
export function code(math, fns) {
  return h('div', { class: 'undercroft-code' },
    h('dl', { class: 'undercroft-math' }, math.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    h('p', { class: 'small' }, 'This is the code running on this page, read from the functions themselves.'),
    fns.map((fn) => h('pre', { class: 'undercroft-src', tabindex: '0', 'aria-label': `Source of ${fn.name}` }, h('code', {}, fn.toString()))));
}

/** check off a challenge by id and count how many you've done */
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

/** read the colors here because the dark panel swaps the ink and paper */
export const tok = (el, name, fb) => getComputedStyle(el).getPropertyValue(name).trim() || fb;

/** keep two decimals and line up the minus signs */
export const n2 = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
