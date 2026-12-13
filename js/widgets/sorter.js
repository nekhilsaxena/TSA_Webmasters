// Sorter: drag cards into bins (or tap a card, then tap a bin), then check the sort.
// Keyboard: focus a card, Enter to pick it up, arrow keys between bins, Enter to drop, Escape to put it back.
import { h } from '../shell.js';

export default function mount(el, config, ctx) {
  const bins = config.bins || [];
  const cards = (config.cards || []).map((c) => ({ ...c, at: null, el: null }));
  let held = null;
  let checked = false;
  let drag = null;

  const say = h('p', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });
  const pile = h('div', { class: 'sorter-pile__cards' });
  const pileTarget = h('button', { class: 'sorter-target sorter-target--pile', type: 'button' }, 'Back to the pile');
  const pileZone = h('div', { class: 'sorter-pile', 'data-zone': '' },
    h('div', { class: 'sorter-pile__head' }, h('p', { class: 'sorter-pile__title' }, 'Cards to sort'), pileTarget), pile);

  const zones = bins.map((b) => {
    const count = h('span', { class: 'sorter-bin__count' });
    const target = h('button', { class: 'sorter-target', type: 'button' }, h('span', { class: 'sorter-bin__label' }, b.label), count);
    const list = h('div', { class: 'sorter-bin__cards' });
    const zone = h('section', { class: 'sorter-bin', 'data-zone': '', 'aria-label': b.label }, target, list);
    return { id: b.id, label: b.label, zone, target, list, count };
  });
  const targets = [...zones.map((z) => z.target), pileTarget];

  const checkBtn = h('button', { class: 'btn btn--wing', type: 'button', disabled: true }, 'Check my sort');
  const left = h('p', { class: 'small sorter-left' });
  const results = h('div', { class: 'sorter-results', hidden: true });

  cards.forEach((c) => {
    c.el = h('button', { class: 'sorter-card', type: 'button', 'aria-pressed': 'false', 'data-id': c.id },
      c.image ? h('img', { class: 'sorter-card__img', src: c.image, alt: '', draggable: 'false', onerror: (e) => e.target.remove() }) : null,
      h('span', { class: 'sorter-card__text' }, c.text));
    c.el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (checked) return;
      if (drag?.moved) return;
      if (held === c) { drop(); return; }
      pick(c);
      if (e.detail === 0) (zones[0]?.target || pileTarget).focus();
    });
    c.el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && held) { e.preventDefault(); drop(); } });
    c.el.addEventListener('pointerdown', (e) => startDrag(e, c));
  });

  zones.forEach((z) => {
    z.target.addEventListener('click', (e) => { e.stopPropagation(); placeHeld(z.id); });
    z.zone.addEventListener('click', () => placeHeld(z.id));
  });
  pileTarget.addEventListener('click', (e) => { e.stopPropagation(); placeHeld(null); });
  targets.forEach((t) => t.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const vis = targets.filter((x) => x.offsetParent);
    const i = vis.indexOf(t);
    if (step) { e.preventDefault(); vis[(i + step + vis.length) % vis.length].focus(); }
    if (e.key === 'Escape' && held) { e.preventDefault(); const c = held; drop(); c.el.focus(); }
  }));

  // Pick a card up. The live region says which card is held.
  function pick(c) {
    held = c;
    cards.forEach((x) => x.el.setAttribute('aria-pressed', String(x === c)));
    root.dataset.holding = '';
    say.textContent = `Picked up "${c.text}". Choose a bin.`;
  }
  function drop() {
    held = null;
    cards.forEach((x) => x.el.setAttribute('aria-pressed', 'false'));
    delete root.dataset.holding;
  }
  // Put the held card in a bin, or back in the pile when binId is null.
  function placeHeld(binId) {
    if (!held || checked) return;
    const c = held;
    const viaKeys = document.activeElement && targets.includes(document.activeElement);
    move(c, binId);
    drop();
    if (viaKeys) (cards.find((x) => x.at === null)?.el || checkBtn).focus();
  }
  // Move one card, and let it land with a short animation.
  function move(c, binId) {
    c.at = binId;
    const z = zones.find((x) => x.id === binId);
    (z ? z.list : pile).append(c.el);
    c.el.classList.remove('is-landed'); void c.el.offsetWidth; c.el.classList.add('is-landed');
    say.textContent = z ? `"${c.text}" is in ${z.label}.` : `"${c.text}" is back in the pile.`;
    refresh();
  }
  // Counts, labels and the Check button all follow where the cards are.
  function refresh() {
    const n = cards.filter((c) => c.at === null).length;
    zones.forEach((z) => {
      const k = cards.filter((c) => c.at === z.id).length;
      z.count.textContent = k ? String(k) : '';
      z.target.setAttribute('aria-label', `${z.label}, ${k} ${k === 1 ? 'card' : 'cards'}`);
    });
    pileZone.toggleAttribute('data-empty', n === 0);
    checkBtn.disabled = n > 0 || checked;
    left.textContent = checked ? '' : n ? `${n} ${n === 1 ? 'card' : 'cards'} left to sort.` : 'All cards placed.';
  }

  /* Pointer drag: the card follows the finger; drop it on any bin. */
  // Which zone sits under a point: a bin, or the pile.
  function zoneAt(x, y) {
    return [...zones.map((z) => ({ id: z.id, el: z.zone })), { id: null, el: pileZone }]
      .find((z) => { const r = z.el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  }
  function startDrag(e, c) {
    if (checked || e.button > 0) return;
    drag = { c, x: e.clientX, y: e.clientY, moved: false, over: null, id: e.pointerId };
    c.el.setPointerCapture(e.pointerId);
    c.el.addEventListener('pointermove', onMove);
    c.el.addEventListener('pointerup', onUp);
    c.el.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) { drag.moved = true; drag.c.el.classList.add('is-dragging'); pick(drag.c); }
    drag.c.el.style.transform = `translate(${dx}px, ${dy}px) rotate(-2deg)`;
    const z = zoneAt(e.clientX, e.clientY);
    if (drag.over !== z?.el) { drag.over?.removeAttribute('data-over'); z?.el.setAttribute('data-over', ''); drag.over = z?.el || null; }
  }
  function onUp(e) {
    if (!drag) return;
    const d = drag;
    d.c.el.removeEventListener('pointermove', onMove);
    d.c.el.removeEventListener('pointerup', onUp);
    d.c.el.removeEventListener('pointercancel', onUp);
    d.c.el.classList.remove('is-dragging');
    d.c.el.style.transform = '';
    d.over?.removeAttribute('data-over');
    if (d.moved && e.type === 'pointerup') {
      const z = zoneAt(e.clientX, e.clientY);
      if (z) move(d.c, z.id);
      drop();
    }
    setTimeout(() => { if (drag === d) drag = null; }, 0);
  }

  checkBtn.addEventListener('click', () => {
    if (cards.some((c) => c.at === null)) return;
    checked = true;
    drop();
    let score = 0;
    const rows = cards.map((c) => {
      const right = c.at === c.bin;
      if (right) score++;
      c.el.dataset.result = right ? 'right' : 'wrong';
      c.el.setAttribute('aria-disabled', 'true');
      const home = bins.find((b) => b.id === c.bin)?.label || c.bin;
      return h('li', { class: 'sorter-result', 'data-result': right ? 'right' : 'wrong' },
        h('p', { class: 'sorter-result__head' },
          h('span', { class: 'sorter-result__mark' }, right ? 'Right' : 'Not quite'),
          h('span', { class: 'sorter-result__text' }, c.text)),
        h('p', { class: 'sorter-result__why' }, right ? '' : `It belongs in ${home}. `, c.why || ''));
    });
    const again = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Sort again');
    again.addEventListener('click', reset);
    results.replaceChildren(
      h('p', { class: 'sorter-score', tabindex: '-1' }, `You sorted ${score} of ${cards.length} correctly.`),
      h('ul', { class: 'sorter-results__list' }, rows),
      again);
    results.hidden = false;
    root.dataset.checked = '';
    refresh();
    results.firstChild.focus({ preventScroll: true });
    ctx.complete({ success: true, score, total: cards.length });
  });

  function reset() {
    checked = false;
    delete root.dataset.checked;
    results.hidden = true;
    cards.forEach((c) => { delete c.el.dataset.result; c.el.removeAttribute('aria-disabled'); c.at = null; pile.append(c.el); });
    refresh();
    cards[0]?.el.focus();
  }

  const root = h('div', { class: 'sorter' },
    config.task ? h('p', { class: 'sorter-task' }, config.task) : null,
    h('p', { class: 'small sorter-how' }, 'Drag a card to a bin, or tap the card, then the bin.'),
    pileZone,
    h('div', { class: 'sorter-bins' }, zones.map((z) => z.zone)),
    h('div', { class: 'sorter-actions' }, checkBtn, left),
    results, say);
  cards.forEach((c) => pile.append(c.el));
  refresh();
  el.replaceChildren(root);
  return () => { drag = null; };
}
