// The request desk, shown at the top of the hall: the creature in progress (if any) and three open requests,
// pinned like letters to the curator's desk. Picking a letter goes to the body designer.
import { h } from '../shell.js';
import { settleIn, flip, rectOf, sheen } from '../motion.js';
import { JOBS } from './jobs.js';
import { PARTS, unlocked } from './parts.js';
import { mountDesk3D } from './hall-desk.js';
import { rowOf, nextScreen } from './store.js';
import { goalText } from './points.js';
import { kindsOf, suggestOf } from './goal.js';

/** The goal in words, the same text the strip shows. */
export const goalOf = (r) => goalText(r, kindsOf(r));
export const picksText = (a) => (a.picks?.length ? `${a.picks.length} ${a.picks.length === 1 ? 'pick' : 'picks'} so far` : 'No picks yet');

/** Take a letter. The first creature skips the workbench: it gets the suggested body and goes to be raised. */
export function takeLetter(store, go, r) {
  if (rowOf(store.load().served).body) { go('design', { request: r.id }); return; }
  store.update((s) => store.start(s, r.id, JSON.parse(JSON.stringify(suggestOf(r).body))));
  go('raise');
}

/** Parts a request probably needs: the job's own needs, plus what its twists call for. */
export function needsOf(r) {
  const out = [...(JOBS[r.job]?.needs || [])];
  if (r.twists?.includes('water')) out.push('fins');
  if (r.twists?.includes('lookalike')) out.push('antennae');
  return [...new Set(out)];
}

/** In the first-letter demo only: a plain link to the sample menagerie, quieter than the letter. */
export const fullGame = (ctx) => (ctx.demo === 'first' ? h('p', { class: 'mg-full' }, h('a', { href: 'menagerie.html?demo=1' }, 'See the full game')) : null);

export { nextScreen };
export const NEXT = { raise: 'teach it', prove: 'prove it' };

export default function mount(el, ctx) {
  if (ctx.stage) return mountDesk3D(el, ctx); // the desk in 3D; below is the flat desk for browsers without WebGL
  const { store, go } = ctx;
  let confirming = false, key = '', first = true;

  function activeCard(s) {
    const a = s.active, r = a.request, next = nextScreen(a);
    const status = h('p', { class: 'mg-desk-active__next' }, `Next: ${NEXT[next]}.`);
    const cont = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => go(next) }, 'Continue');
    const quit = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { confirming = true; render(true); } }, 'Give up on it');
    const actions = confirming
      ? h('div', { class: 'mg-desk-confirm', role: 'group', 'aria-labelledby': 'mg-desk-confirm-q' },
        h('p', { id: 'mg-desk-confirm-q' }, `Give up on ${a.name}? Its request goes back on the desk and its brain is lost.`),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn--small', type: 'button', onclick: giveUp }, 'Yes, give up'),
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { confirming = false; render(true); } }, 'Keep it')))
      : h('div', { class: 'btn-row' }, cont, quit);
    const fact = (label, value) => h('div', null, h('dt', null, label), h('dd', null, value));
    return h('article', { class: 'mg-desk-active', 'aria-labelledby': 'mg-desk-active-h' },
      h('p', { class: 'mg-desk-active__kicker' }, 'In progress'),
      h('h2', { class: 'mg-desk-active__name', id: 'mg-desk-active-h' }, a.name || 'Your creature'),
      h('p', { class: 'mg-desk-active__for' }, `${JOBS[r.job]?.name || r.job} for ${r.client.name.replace(/^The /, 'the ')}`),
      h('dl', { class: 'mg-desk-active__facts' },
        fact('Taught', picksText(a)),
        a.returned ? fact('Sent back', `${a.returned} ${a.returned === 1 ? 'time' : 'times'}`) : null),
      status, actions);
  }

  function letter(r, i, busy, rep, row) {
    const job = JOBS[r.job] || { name: r.job, verb: '' };
    const open = unlocked(rep), needs = needsOf(r), hid = `mg-desk-l${i}`;
    const locked = needs.filter((id) => !open.includes(id));
    const take = h('button', { class: 'btn btn--wing btn--small', type: 'button', 'aria-describedby': hid, disabled: busy,
      onclick: () => takeLetter(store, go, r) }, 'Take this request');
    return h('li', { class: 'mg-desk-letter', 'data-id': r.id },
      h('article', { class: 'mg-desk-letter__paper' },
        h('header', { class: 'mg-desk-letter__from' },
          h('h3', { id: hid }, r.client.name),
          h('p', null, r.client.role)),
        h('p', { class: 'mg-desk-letter__text' }, r.text),
        h('p', { class: 'mg-desk-letter__job' }, h('strong', null, job.name), `: ${job.verb}`),
        r.hints?.length ? h('ul', { class: 'mg-desk-letter__hints', 'aria-label': 'Hints' }, r.hints.map((t) => h('li', null, t))) : null,
        h('ul', { class: 'mg-desk-letter__terms' },
          h('li', null, goalOf(r)),
          row.par && r.par ? h('li', null, `Par: ${r.par.neurons} neurons, ${r.par.energy} energy`) : null),
        row.body && needs.length ? h('p', { class: 'mg-desk-letter__needs' }, `Probably needs: ${needs.map((id) => PARTS[id].name.toLowerCase()).join(', ')}.`) : null,
        ...(row.body ? locked : []).map((id) => h('p', { class: 'mg-desk-letter__lock' }, `${PARTS[id].name} unlocks at reputation ${PARTS[id].unlock}.`)),
        take));
  }

  function giveUp() {
    const from = rectOf(el.querySelector('.mg-desk-active'));
    confirming = false;
    store.update((s) => store.abandon(s));
    // The request slides back from the in-progress card onto the desk as the first letter
    const back = el.querySelector('.mg-desk-letter');
    if (back) { flip(back, from); back.querySelector('button')?.focus(); }
  }

  function render(force) {
    const s = store.load();
    const k = JSON.stringify([s.rep, s.served, s.desk.map((r) => r.id), s.active && [s.active.request.id, s.active.gen, s.active.test, s.active.returned, !!s.active.body, nextScreen(s.active)]]);
    if (!force && k === key) return;    // other saves (field notes, gallery) don't redraw the desk
    key = k;
    const busy = !!s.active;
    const list = h('ol', { class: 'mg-desk-letters' }, s.desk.map((r, i) => letter(r, i, busy, s.rep, rowOf(s.served))));
    el.replaceChildren(
      ...(busy ? [activeCard(s)] : []),
      h('div', { class: 'mg-desk-head' },
        h('h2', { class: 'mg-h2', id: 'mg-desk-h' }, 'Requests'),
        h('p', { class: 'mg-lede' }, busy
          ? 'Finish or give up on the creature in progress before taking another request.'
          : s.desk[0]?.first ? 'Open the letter to start.' : 'Letters from around the museum. Pick one and design a creature for it.')),
      list, fullGame(ctx));
    if (first) {
      settleIn([...list.children], 120);
      if (busy) sheen(el.querySelector('.mg-desk-active'), 300);
      first = false;
      return;
    }
    if (force && confirming) el.querySelector('.mg-desk-confirm button')?.focus();
    else if (force && busy) el.querySelector('.mg-desk-active .btn--ghost')?.focus();
  }

  render(true);
  const off = store.onChange(() => render(false));
  return () => off();
}
