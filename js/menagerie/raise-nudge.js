// click a spot to send a creature there; it learns from the walk
import { h } from '../shell.js';
import { createClock } from './nudge.js';

const KEYS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, AHEAD = 4, PX = 16;   // a hitbox is at least PX pixels past a thing's edge
const HINT = {
  mouse: 'Click a spot in a room. The creature walks there and learns from it. Then pick one.',
  touch: 'Tap a spot in a room. The creature walks there and learns from it. Then pick one.',
  key: 'Press 1, 2 or 3 to choose a creature, then an arrow key. It walks that way and learns from it. Then pick one.',
};

export function mountNudge({ view, deck, now, can, agent, onStart, arrived, onEnd, calm = false }) {
  let clock = createClock(), who = null, target = null, ptr = null, over = false, chosen = null, input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  const ring = h('div', { class: 'mg-raise-ring', 'aria-hidden': 'true', hidden: true });
  const text = h('p', { class: 'mg-raise-learned', 'aria-live': 'polite' });   // add this early so a screen reader catches the first update
  const word = h('span', { class: 'mg-raise-wait__word' }, 'Ready'), fill = h('span', { class: 'mg-raise-wait__fill' });
  const bar = h('div', { class: 'mg-raise-wait', hidden: true }, word, h('span', { class: 'mg-raise-wait__bar', 'aria-hidden': 'true' }, fill));
  const el = h('div', { class: 'mg-raise-nudge is-off' }, text, bar);
  const hint = h('p', {}, HINT[input]);
  document.body.append(ring);
  const uses = (k) => { input = k; };   // change the hint between runs
  const narrow = () => getComputedStyle(deck.tabs).display !== 'none';   // switch to tabs when only one room fits

  // aim four units ahead with the keyboard
  function ahead(i, [dx, dy]) {
    const { world, agent: a } = agent(i);
    let p = { x: a.x + dx * AHEAD, y: a.y + dy * AHEAD }, bd = AHEAD * AHEAD;
    world.objects.forEach((o, k) => {
      const ox = o.x - a.x, oy = o.y - a.y, d = ox * ox + oy * oy;
      if (!a.eaten[k] && d < bd && ox * dx + oy * dy > 0.7 * Math.sqrt(d)) { bd = d; p = { x: o.x, y: o.y }; }
    });
    return { x: Math.min(world.w - 0.5, Math.max(0.5, p.x)), y: Math.min(world.h - 0.5, Math.max(0.5, p.y)) };
  }

  function pulse() { for (const e of [ring, bar]) { e.classList.remove('is-pulse'); void e.offsetWidth; e.classList.add('is-pulse'); } }
  function press(i, p, reach = 0) {
    if (!can()) return false;
    const at = clock.tick(now()) === 'idle' ? onStart(i, p, reach) : null;   // onStart snaps the click to a thing in reach
    if (!at) { pulse(); return false; }   // pulse to show you're still waiting
    clock.press(now()); who = i; target = at;
    return true;
  }
  // end the nudge the same way however you let go
  function finish() {
    if (who == null) return;
    const i = who;
    who = null; target = null;
    if (can()) clock.release(now());   // the wait starts now
    view.led(i, null);
    onEnd(i);
  }

  // walk to the clicked spot until it gets there (or the longest lead runs out)
  function frame() {
    const on = can(), t = on ? now() : 0;
    if (who != null) {
      if (!on || clock.tick(t) !== 'following' || arrived()) finish();
      else view.led(who, target);
    }
    const phase = on ? clock.tick(t) : 'idle', l0 = on ? clock.left(t) : 0, left = calm ? Math.ceil(l0 * 3) / 3 : l0;   // count the wait in whole seconds in calm mode
    const w = phase === 'idle' ? 'Ready' : phase === 'following' ? 'On its way' : 'Next nudge', f = `${Math.round(100 * (phase === 'waiting' ? 1 - left : phase === 'idle' ? 1 : 0))}%`;
    if (word.textContent !== w) word.textContent = w;
    if (fill.style.width !== f) fill.style.width = f;
    bar.hidden = !on;
    el.classList.toggle('is-off', bar.hidden && !text.textContent);
    if (!on && hint.textContent !== HINT[input]) hint.textContent = HINT[input];
    const show = on && input === 'mouse' && ptr && over && phase === 'waiting';
    ring.hidden = !show;
    if (show) {
      ring.style.left = `${ptr.x}px`; ring.style.top = `${ptr.y}px`;
      ring.style.setProperty('--p', String(1 - left));
    }
    view.aiming = on;
  }

  /* a click inside a room sends that creature to the spot; it can't be changed until it gets there */
  const move = (e) => { ptr = { x: e.clientX, y: e.clientY }; over = !!view.roomAt(e.clientX, e.clientY); };
  const down = (e) => {
    uses(e.pointerType === 'touch' ? 'touch' : 'mouse');
    move(e);
    if (e.button !== 0 || !can()) return;
    const r = view.roomAt(e.clientX, e.clientY);
    if (!r) return;
    e.preventDefault();
    if (who != null) { pulse(); return; }   // already on its way: the spot stays
    // room units under PX pixels around the click, the widest way (the 3D floor is foreshortened)
    const reach = Math.max(...[[PX, 0], [-PX, 0], [0, PX], [0, -PX]].map(([dx, dy]) => { const q = view.roomAt(e.clientX + dx, e.clientY + dy, r.i); return q ? Math.hypot(q.x - r.x, q.y - r.y) : 0; }));
    press(r.i, { x: r.x, y: r.y }, reach);
  };
  const leave = () => { over = false; };
  const hide = () => { if (document.hidden) finish(); };

  /* pick with 1, 2 or 3, then an arrow sends it four units that way */
  const keydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !can() || e.target.closest?.('input, textarea, select, button, a, [role="tablist"]')) return;
    const n = ['1', '2', '3'].indexOf(e.key), d = KEYS[e.key];
    if (n >= 0) { chosen = n; deck.choose(n); uses('key'); return; }
    if (!d) return;
    uses('key');
    e.preventDefault();   // arrows guide here, they don't scroll
    if (who != null) { if (!e.repeat) pulse(); return; }   // already on its way: the spot stays
    if (e.repeat) return;
    if (narrow()) chosen = deck.tab;   // guide the open room on phones
    if (chosen == null) chosen = deck.tab;
    deck.choose(chosen);
    press(chosen, ahead(chosen, d));
  };

  const surfaces = view.surfaces;
  for (const s of surfaces) {
    s.addEventListener('pointerdown', down); s.addEventListener('pointermove', move); s.addEventListener('pointerleave', leave);
  }
  window.addEventListener('blur', finish);
  document.addEventListener('visibilitychange', hide);
  document.addEventListener('keydown', keydown);

  return {
    el, hint, frame, finish,
    get who() { return who; },
    /** clear the last nudge and wait before a new run */
    reset() { finish(); clock = createClock(); },
    /** show what it learned or clear the line */
    say(l) { text.textContent = l ? l.text : ''; text.classList.toggle('is-against', !!l?.against); el.classList.toggle('is-off', bar.hidden && !l); },
    dispose() {
      finish();
      for (const s of surfaces) {
        s.removeEventListener('pointerdown', down); s.removeEventListener('pointermove', move); s.removeEventListener('pointerleave', leave);
      }
      window.removeEventListener('blur', finish);
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('keydown', keydown);
      view.aiming = false;
      ring.remove();
    },
  };
}
