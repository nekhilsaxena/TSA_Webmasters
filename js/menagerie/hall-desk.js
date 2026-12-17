// The request desk in 3D, at the front of the hall: a walnut desk under a brass lamp with an inkwell and a quill,
// and the open requests lying on it as sealed letters (hall-letter.js). Clicking a letter, or its button in the
// HUD, opens it and shows its card. Mounted by desk.js when the page has a 3D stage.
import { h } from '../shell.js';
import { prop, glow } from './stage/look.js';
import { dispose } from './stage/stage.js';
import { JOBS } from './jobs.js';
import { PARTS, unlocked } from './parts.js';
import { needsOf, nextScreen, NEXT, goalOf, picksText, takeLetter, fullGame } from './desk.js';
import { rowOf } from './store.js';
import { makeLetter } from './hall-letter.js';
import { room, walk, view, tell, TOP, DESK_Z } from './hall-room.js';

const SPOTS = [[-1.0, 0.3, 0.07], [0, 0.2, -0.04], [1.0, 0.32, 0.05]]; // x, z (from the desk's middle), turn
const fact = (term, value, wide) => h('div', wide ? { class: 'mg-hall-facts__wide' } : null, h('dt', null, term), h('dd', null, value));
const forWhom = (r) => `${JOBS[r.job]?.name || r.job} for ${r.client.name.replace(/^The /, 'the ')}`;

function furnish(stage) {
  const { THREE } = stage;
  const desk = new THREE.Group();
  desk.position.set(0, TOP, DESK_Z);
  const lamp = prop('lamp');
  lamp.position.set(-1.7, 0, -0.6); lamp.rotation.y = -0.6;
  // A warm bulb under the green shade, lighting the letters
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 10), glow('#FFD58A', 4));
  bulb.position.set(0.8, 0.96, -0.5);
  const light = new THREE.PointLight('#FFC57E', 2.2, 3.5, 1.6);
  light.position.set(0.8, 0.9, -0.5);
  lamp.add(bulb, light);
  const ink = prop('inkwell');
  ink.position.set(1.55, 0, -0.62);
  const quill = prop('quill');
  quill.position.set(1.57, 0.06, -0.62); quill.rotation.y = 2.3;
  desk.add(prop('desk'), lamp, ink, quill);
  stage.set.add(desk);
}

export function mountDesk3D(el, ctx) {
  const { stage, store, go } = ctx;
  room(stage);
  furnish(stage);
  let letters = [], picks = [], openL = null, busy = false, confirming = false, key = '', deskKey = '';

  const list = h('ul', { class: 'mg-hall-list' });
  const top = h('div');
  const panel = h('section', { class: 'mg-hud mg-hud--tl mg-hall-panel', 'aria-labelledby': 'mg-desk-h' }, top,
    h('p', { class: 'mg-hud__kicker' }, 'The request desk'),
    h('h2', { class: 'mg-hud__title', id: 'mg-desk-h' }, 'Requests'), list, fullGame(ctx));
  const card = h('section', { class: 'mg-hud mg-hud--br mg-hall-card', 'aria-labelledby': 'mg-letter-h', hidden: true });
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  el.append(panel, card, h('p', { class: 'mg-hint' }, store.load().cases.length ? 'Click a letter to open it, or a case to visit its creature.' : 'Open the letter to start.'));

  /* ---------- The letters on the desk ---------- */
  function build(s, drop) {
    const had = new Set(letters.map((L) => L.r.id));
    for (const L of letters) { stage.set.remove(L.group); dispose(L.group); }
    picks.forEach((off) => off());
    letters = s.desk.map((r, i) => {
      const L = makeLetter(stage, r), [x, z, turn] = SPOTS[s.desk.length === 1 ? 1 : i % SPOTS.length]; // a lone letter sits in the middle
      L.r = r; L.restY = TOP + 0.012;
      L.group.position.set(x, L.restY, DESK_Z + z); L.group.rotation.y = turn;
      stage.set.add(L.group);
      // A request that comes back to the desk drops onto it from above
      if (drop && !had.has(r.id)) { L.state = 'moving'; stage.tween(600, (e) => { L.group.position.y = L.restY + (1 - e) * 0.6; }).then(() => { L.state = 'rest'; }); }
      return L;
    });
    picks = letters.map((L, i) => stage.pickable(L.group, () => open(i), (on) => L.hover(on)));
  }
  stage.onFrame((dt) => letters.forEach((L) => L.frame(dt)));

  /* ---------- One letter open: its card ---------- */
  function fill(r, s) {
    const job = JOBS[r.job] || { name: r.job, verb: '' };
    const row = rowOf(s.served), needs = needsOf(r), ok = unlocked(s.rep), locked = needs.filter((id) => !ok.includes(id));
    card.replaceChildren(...[
      h('p', { class: 'mg-hud__kicker' }, r.client.role),
      h('h2', { class: 'mg-hud__title', id: 'mg-letter-h' }, r.client.name),
      h('p', { class: 'mg-hud__text mg-hall-card__text' }, r.text),
      h('dl', { class: 'mg-hall-facts' },
        fact('Job', `${job.name}: ${job.verb}`),
        r.site?.name ? fact('Job site', r.site.name) : null,
        fact('The goal', goalOf(r), true),
        row.par && r.par ? fact('Par', `${r.par.neurons} neurons, ${r.par.energy} energy`) : null),
      r.hints?.length ? h('ul', { class: 'mg-hall-card__hints', 'aria-label': 'Hints' }, r.hints.map((t) => h('li', null, t))) : null,
      row.body && needs.length ? h('p', { class: 'mg-hall-card__small' }, `Probably needs: ${needs.map((id) => PARTS[id].name.toLowerCase()).join(', ')}.`) : null,
      ...(row.body ? locked : []).map((id) => h('p', { class: 'mg-hall-card__small' }, `${PARTS[id].name} unlocks at reputation ${PARTS[id].unlock}.`)),
      busy ? h('p', { class: 'mg-hall-card__small' }, 'Finish or give up on the creature in progress first.') : null,
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn--wing btn--small', type: 'button', disabled: busy, onclick: () => takeLetter(store, go, r) }, 'Take the job'),
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => close() }, 'Put it back')),
    ].filter(Boolean));
  }

  let moving = false;
  async function open(i) {
    const L = letters[i];
    if (!L || moving || L === openL || L.state !== 'rest') return;
    moving = true;
    if (openL) await close(false);
    if (view.at !== 'desk') await walk(stage, 'desk', 1200);
    openL = L;
    fill(L.r, store.load());
    await L.open();
    el.parentElement?.classList.add('mg-hall--reading');
    card.hidden = false;
    card.querySelector('button:not([disabled])')?.focus();
    moving = false;
  }
  async function close(refocus = true) {
    const L = openL;
    if (!L) return;
    openL = null; card.hidden = true;
    el.parentElement?.classList.remove('mg-hall--reading');
    if (refocus) list.querySelectorAll('button')[letters.indexOf(L)]?.focus();
    await L.close();
  }

  /* ---------- The HUD panel: the creature in progress, then the letters ---------- */
  function activeBlock(s) {
    const a = s.active;
    if (confirming) {
      return h('div', { class: 'mg-hall-active', role: 'group', 'aria-labelledby': 'mg-hall-confirm' },
        h('p', { class: 'mg-hud__text', id: 'mg-hall-confirm' }, `Give up on ${a.name}? Its request goes back on the desk and its brain is lost.`),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn--small', type: 'button', onclick: () => { confirming = false; store.update((st) => store.abandon(st)); list.querySelector('button')?.focus(); } }, 'Yes, give up'),
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { confirming = false; render(true); top.querySelector('.btn--ghost')?.focus(); } }, 'Keep it')));
    }
    const next = nextScreen(a);
    return h('div', { class: 'mg-hall-active' },
      h('p', { class: 'mg-hud__kicker' }, 'In progress'),
      h('h2', { class: 'mg-hall-active__name' }, a.name || 'Your creature'),
      h('p', { class: 'mg-hud__text' }, `${forWhom(a.request)}. ${picksText(a)}. Next: ${NEXT[next]}.`),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => go(next) }, 'Continue'),
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { confirming = true; render(true); top.querySelector('button')?.focus(); } }, 'Give up on it')));
  }

  function render(force) {
    const s = store.load();
    const k = JSON.stringify([s.rep, s.served, s.desk.map((r) => r.id), s.active && [s.active.request.id, s.active.gen, s.active.test, s.active.returned, !!s.active.body, nextScreen(s.active)]]);
    if (!force && k === key) return;    // other saves (field notes, the gallery) leave the desk alone
    key = k;
    busy = !!s.active;
    const dk = s.desk.map((r) => r.id).join();
    if (dk !== deskKey) { if (openL) { openL = null; card.hidden = true; } build(s, !!deskKey); deskKey = dk; }
    top.replaceChildren(...(busy ? [activeBlock(s)] : []));
    list.replaceChildren(...s.desk.map((r, i) => h('li', null,
      h('button', { class: 'mg-hall-item', type: 'button', onclick: () => open(i) },
        h('span', { class: 'mg-hall-item__name' }, r.client.name), h('span', { class: 'mg-hall-item__sub' }, JOBS[r.job]?.name || r.job)))));
    tell(stage, 'desk', `The request desk under a brass lamp, with ${s.desk.length} sealed letters on it: ${s.desk.map((r) => `${r.client.name} wants a ${(JOBS[r.job]?.name || r.job).toLowerCase()}`).join('; ')}.`);
  }

  render(true);
  walk(stage, view.at);
  const off = store.onChange(() => render(false));
  return () => { off(); picks.forEach((p) => p()); };
}
