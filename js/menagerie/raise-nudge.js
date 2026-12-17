// The raise screen's nudge input: press and hold in a room (or choose a creature with 1, 2 or 3 and hold an arrow key)
// and that creature follows for a moment. One clock serves all three, on the run's own time. The ring at the pointer and
// the bar under the cards show the wait. Every way a nudge can end goes through finish(). raise-run.js does the engine
// side in onStart(i, point) -> started, onMove(point) and onEnd(i). Spec: docs/superpowers/specs/2026-12-17-menagerie-nudge-design.md
import { h } from '../shell.js';
import { createClock } from './nudge.js';

const KEYS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, AHEAD = 4;
const HINT = {
  mouse: 'Press and hold in a room. The creature follows your mouse for a moment and learns from it. Then pick one.',
  touch: 'Press and hold in a room. The creature follows your finger for a moment and learns from it. Then pick one.',
  key: 'Press 1, 2 or 3 to choose a creature, then hold an arrow key. It follows for a moment and learns from it. Then pick one.',
};

export function mountNudge({ view, deck, now, can, agent, onStart, onMove, onEnd, calm = false }) {
  let clock = createClock(), who = null, key = null, ptr = null, over = false, src = null, pid = null, chosen = null, input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  const ring = h('div', { class: 'mg-raise-ring', 'aria-hidden': 'true', hidden: true });
  const text = h('p', { class: 'mg-raise-learned', 'aria-live': 'polite' });   // in the page from the start, so its first line is announced
  const word = h('span', { class: 'mg-raise-wait__word' }, 'Ready'), fill = h('span', { class: 'mg-raise-wait__fill' });
  const bar = h('div', { class: 'mg-raise-wait', hidden: true }, word, h('span', { class: 'mg-raise-wait__bar', 'aria-hidden': 'true' }, fill));
  const el = h('div', { class: 'mg-raise-nudge is-off' }, text, bar);
  const hint = h('p', {}, HINT[input]);
  document.body.append(ring);
  const uses = (k) => { input = k; };   // the hint follows between runs, never in the middle of one
  const narrow = () => getComputedStyle(deck.tabs).display !== 'none';   // the tabs show: one room at a time

  // The keyboard's point: 4 units from the creature that way on the screen, or on the nearest food ahead within 4
  function ahead(i, [dx, dy]) {
    const { world, agent: a } = agent(i);
    let p = { x: a.x + dx * AHEAD, y: a.y + dy * AHEAD }, bd = AHEAD * AHEAD;
    world.objects.forEach((o, k) => {
      const ox = o.x - a.x, oy = o.y - a.y, d = ox * ox + oy * oy;
      if (!a.eaten[k] && d < bd && ox * dx + oy * dy > 0.7 * Math.sqrt(d)) { bd = d; p = { x: o.x, y: o.y }; }
    });
    return { x: Math.min(world.w - 0.5, Math.max(0.5, p.x)), y: Math.min(world.h - 0.5, Math.max(0.5, p.y)) };
  }
  const point = () => (key ? ahead(who, key) : view.roomAt(ptr.x, ptr.y, who));

  function pulse() { for (const e of [ring, bar]) { e.classList.remove('is-pulse'); void e.offsetWidth; e.classList.add('is-pulse'); } }
  function press(i, p) {
    if (!can()) return false;
    if (clock.tick(now()) !== 'idle' || !onStart(i, p)) { pulse(); return false; }   // during the wait a press only pulses
    clock.press(now()); who = i;
    return true;
  }
  // The one way a nudge ends: release, cancel, lost capture, blur, hidden tab, time up, run over, leaving
  function finish() {
    if (who == null) return;
    const i = who;
    who = null; key = null;
    if (can()) clock.release(now());
    if (pid != null && src?.hasPointerCapture(pid)) src.releasePointerCapture(pid);
    pid = null;
    view.led(i, null);
    onEnd(i);
  }

  // Every frame: end on time, else the point follows the pointer (the creature and the camera move); then the ring and the bar
  function frame() {
    const on = can(), t = on ? now() : 0;
    if (who != null) {
      if (!on || clock.tick(t) !== 'following') finish();
      else { const p = point(); if (!p) finish(); else { onMove(p); view.led(who, p); } }   // no point: its room left the screen
    }
    const phase = on ? clock.tick(t) : 'idle', l0 = on ? clock.left(t) : 0, left = calm ? Math.ceil(l0 * 3) / 3 : l0;   // Calm: the wait fills in plain steps, one a second
    const w = phase === 'idle' ? 'Ready' : phase === 'following' ? 'Following' : 'Next nudge', f = `${Math.round(100 * (phase === 'waiting' ? 1 - left : phase === 'idle' ? 1 : 0))}%`;
    if (word.textContent !== w) word.textContent = w;
    if (fill.style.width !== f) fill.style.width = f;
    bar.hidden = !on;
    el.classList.toggle('is-off', bar.hidden && !text.textContent);
    if (!on && hint.textContent !== HINT[input]) hint.textContent = HINT[input];
    const show = on && input === 'mouse' && ptr && (who != null || (over && phase !== 'idle'));
    ring.hidden = !show;
    if (show) {
      ring.style.left = `${ptr.x}px`; ring.style.top = `${ptr.y}px`;
      ring.style.setProperty('--p', String(phase === 'following' ? left : 1 - left));
    }
    view.aiming = on;
  }

  /* ---------- Pointer: the whole room counts; the pointer is captured, so letting go anywhere ends it ---------- */
  const move = (e) => { if (pid != null && e.pointerId !== pid) return; ptr = { x: e.clientX, y: e.clientY }; over = who != null || !!view.roomAt(e.clientX, e.clientY); };
  const down = (e) => {
    if (who != null) return;   // one pointer leads at a time: a second finger changes nothing
    uses(e.pointerType === 'touch' ? 'touch' : 'mouse');
    move(e);
    if (e.button !== 0 || !can()) return;
    const r = view.roomAt(e.clientX, e.clientY);
    if (!r) return;
    e.preventDefault();
    if (press(r.i, { x: r.x, y: r.y })) { src = e.currentTarget; pid = e.pointerId; src.setPointerCapture(pid); }
  };
  const up = (e) => { if (e.pointerId === pid) finish(); };
  const leave = () => { if (who == null) over = false; };
  const touch = (e) => { const t = e.touches[0]; if (can() && t && view.roomAt(t.clientX, t.clientY)) e.preventDefault(); };   // dragging in a room never scrolls
  const hide = () => { if (document.hidden) finish(); };

  /* ---------- Keys: 1, 2, 3 choose; an arrow held leads; arrows on the tab list stay the tabs' ---------- */
  const keydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !can() || e.target.closest?.('input, textarea, select, button, a, [role="tablist"]')) return;
    const n = ['1', '2', '3'].indexOf(e.key), d = KEYS[e.key];
    if (n >= 0) { chosen = n; deck.choose(n); uses('key'); return; }
    if (!d) return;
    uses('key');
    if (who != null) { if (key === d) e.preventDefault(); return; }   // arrows stop the page scrolling only while they lead
    if (e.repeat) return;
    if (narrow()) chosen = deck.tab;   // on a phone the open tab is the one led
    if (chosen == null) chosen = deck.tab;
    deck.choose(chosen);
    key = d;
    if (press(chosen, ahead(chosen, d))) e.preventDefault(); else key = null;
  };
  const keyup = (e) => { if (key && KEYS[e.key] === key) finish(); };

  const surfaces = view.surfaces;
  for (const s of surfaces) {
    s.addEventListener('pointerdown', down); s.addEventListener('pointermove', move); s.addEventListener('pointerleave', leave);
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); s.addEventListener('lostpointercapture', up);
    s.addEventListener('touchstart', touch, { passive: false });
  }
  window.addEventListener('blur', finish);
  document.addEventListener('visibilitychange', hide);
  document.addEventListener('keydown', keydown);
  document.addEventListener('keyup', keyup);

  return {
    el, hint, frame, finish,
    get who() { return who; },
    /** A new run: any nudge ends, and the wait never carries over. */
    reset() { finish(); clock = createClock(); },
    /** The learned line ({ text, against }, or null to clear); it stays until the next one. */
    say(l) { text.textContent = l ? l.text : ''; text.classList.toggle('is-against', !!l?.against); el.classList.toggle('is-off', bar.hidden && !l); },
    dispose() {
      finish();
      for (const s of surfaces) {
        s.removeEventListener('pointerdown', down); s.removeEventListener('pointermove', move); s.removeEventListener('pointerleave', leave);
        s.removeEventListener('pointerup', up); s.removeEventListener('pointercancel', up); s.removeEventListener('lostpointercapture', up);
        s.removeEventListener('touchstart', touch);
      }
      window.removeEventListener('blur', finish);
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('keydown', keydown);
      document.removeEventListener('keyup', keyup);
      view.aiming = false;
      ring.remove();
    },
  };
}
