// Flashcards: study the cards you've earned. Front is the card's title, back is its `back` text.
// "Not yet" puts a card at the end of the pile; "I knew it" takes it out. No new data, no motion.
import { h } from '../shell.js';
import * as P from '../progress.js';

export function flashcardButton(roomFiles) {
  const deck = () => P.cards().map((id) => ({ id, card: roomFiles.get(id)?.card })).filter((c) => c.card?.title && c.card?.back);
  const n = deck().length;
  return h('div', { class: 'fc-start' },
    h('button', { class: 'btn btn--ghost', type: 'button', disabled: !n, onclick: (e) => open(deck(), e.currentTarget) },
      n ? `Study my ${n} ${n === 1 ? 'card' : 'cards'}` : 'Study my cards'),
    n ? null : h('p', { class: 'small' }, 'Finish a room to earn its card, then study it here.'));
}

function open(cards, opener) {
  let pile = cards.slice().sort(() => Math.random() - 0.5);
  let known = 0;
  let back = false;
  const face = h('button', { class: 'fc-card', type: 'button' });
  const count = h('p', { class: 'fc-count', 'aria-live': 'polite' });
  const actions = h('div', { class: 'btn-row fc-actions' });
  const dlg = h('dialog', { class: 'fc', 'aria-labelledby': 'fc-title' },
    h('div', { class: 'fc-head' },
      h('h2', { class: 'subhead', id: 'fc-title' }, 'Study your cards'),
      h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => dlg.close() }, 'Close')),
    count, face, actions);
  face.addEventListener('click', () => { back = !back; draw(); });
  dlg.addEventListener('close', () => { dlg.remove(); opener?.focus(); });
  document.body.append(dlg);
  dlg.showModal();
  draw();

  function draw() {
    const c = pile[0];
    if (!c) {
      count.textContent = `All ${cards.length} known.`;
      face.replaceChildren(h('span', { class: 'fc-card__front' }, 'Nice work. Come back tomorrow and try them again.'));
      face.disabled = true;
      actions.replaceChildren(h('button', { class: 'btn btn--wing', type: 'button', onclick: () => { pile = cards.slice(); known = 0; face.disabled = false; back = false; draw(); } }, 'Start over'));
      actions.querySelector('button').focus();
      return;
    }
    count.textContent = `${known} of ${cards.length} known. ${pile.length} left.`;
    face.setAttribute('aria-label', back ? `Back of ${c.card.title}: ${c.card.back}. Press to see the front.` : `${c.card.title}. Press to see the back.`);
    face.replaceChildren(back
      ? h('span', { class: 'fc-card__back' }, c.card.back)
      : h('span', { class: 'fc-card__front' }, h('span', { class: 'fc-card__id' }, c.id), c.card.title, h('span', { class: 'fc-card__hint' }, 'Say what it means, then flip it.')));
    actions.replaceChildren(...(back ? [
      h('button', { class: 'btn btn--wing', type: 'button', onclick: () => { pile.shift(); known += 1; back = false; draw(); } }, 'I knew it'),
      h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { pile.push(pile.shift()); back = false; draw(); } }, 'Not yet'),
    ] : [h('button', { class: 'btn', type: 'button', onclick: () => { back = true; draw(); } }, 'Flip the card')]));
    actions.querySelector('button').focus({ preventScroll: true });
  }
}
