// Room template: loads data/rooms/<id>.json, then runs Predict, the widget, Before you leave, and the card.
// Escape rooms (type "escape") run three widget puzzles and a three-digit lock instead.
import { h, getJSON, observeReveals, isCalm, toast } from './shell.js';
import * as P from './progress.js';

const ROMAN = { 1: 'I', 2: 'II', 3: 'III' };
const main = document.getElementById('main');
const id = new URLSearchParams(location.search).get('id') || 'I.4';

init().catch((err) => {
  console.error(err);
  main.replaceChildren(h('section', { class: 'wrap section' },
    h('h1', { class: 'headline' }, "This room isn't open yet."),
    h('p', { class: 'lede', style: { marginTop: '1rem' } }, `We couldn't find room ${id}. Head back to the lobby and pick another door.`),
    h('p', { style: { marginTop: '2rem' } }, h('a', { class: 'btn', href: 'index.html' }, 'Back to the lobby'))));
});

async function init() {
  const [museum, room] = await Promise.all([getJSON('data/museum.json'), getJSON(`data/rooms/${id}.json`)]);
  const wing = museum.wings.find((w) => w.n === room.wing);
  document.title = `${room.id} ${room.title} · Glassbox`;
  document.body.dataset.wing = room.wing;
  if (room.wallColor) document.body.style.setProperty('--room-wall', room.wallColor);

  main.replaceChildren(hero(room, wing));
  const body = h('div', { class: 'wrap room-body' });
  main.append(body);

  body.append(h('div', { class: 'room-intro' },
    h('div', { class: 'walltext reveal', 'data-read': '' }, (room.wallText || []).map((p) => h('p', { html: p }))),
    wingTicket(wing, room.id)));

  if (room.type === 'escape') runEscape(body, room, wing);
  else runRoom(body, room, wing);

  if (room.sources?.length) body.append(sources(room.sources));
  body.append(roomNav(wing, room.id));
  observeReveals();
}

/* ---------- Pieces ---------- */

function hero(room, wing) {
  const sec = h('section', { class: 'room-hero' });
  if (room.render) {
    const img = h('img', { class: 'room-hero__render render-in', src: room.render, alt: '', decoding: 'async', fetchpriority: 'high' });
    img.addEventListener('error', () => { img.remove(); sec.classList.add('room-hero--plain'); });
    sec.append(img);
  } else sec.classList.add('room-hero--plain');
  sec.append(h('div', { class: 'wrap room-hero__content' },
    h('a', { class: 'room-hero__crumb', href: `wing.html?w=${wing.n}` }, `Wing ${wing.numeral}: ${wing.name}`),
    h('div', { class: 'sign' }, h('span', { class: 'sign__num' }, room.id.replace('.E', '')), h('span', { class: 'sign__text' }, room.title)),
    h('h1', { class: 'display room-hero__hook', 'data-read': '' }, room.hook)));
  return sec;
}

function wingTicket(wing, currentId) {
  const done = P.punches(wing.n).length;
  return h('aside', { class: 'ticket room-ticket reveal', 'aria-label': `Wing ${wing.numeral} ticket` },
    h('div', { class: 'ticket__main' },
      h('p', { class: 'label' }, `Wing ${wing.numeral} ticket`),
      h('p', { class: 'room-ticket__count' }, `${done} of 6 rooms punched`),
      h('ol', { class: 'punches' }, wing.rooms.map((r) => h('li', {
        class: 'punch', 'data-room': r.id, 'data-done': P.isDone(r.id), 'aria-current': r.id === currentId ? 'step' : false,
        title: `${r.id} ${r.title}${P.isDone(r.id) ? ' (done)' : ''}`,
      }, r.id.split('.')[1])))),
    h('div', { class: 'ticket__stub' },
      h('div', {}, h('p', { class: 'room-ticket__latch' }, P.latches().includes(wing.n) ? 'Latch open' : 'Latch shut'),
        h('p', { class: 'small' }, wing.escape.title))));
}

function step(n, title, sub) {
  return h('section', { class: 'room-step reveal' },
    h('header', { class: 'room-step__head' },
      h('span', { class: 'room-step__n', 'aria-hidden': 'true' }, n),
      h('div', {}, h('h2', { class: 'subhead' }, title), sub ? h('p', { class: 'small' }, sub) : null)));
}

/** Multiple choice. onPick(index) fires once. reveal=true marks right/wrong and shows `why`. */
function quiz(q, { reveal, onPick }) {
  const box = h('div', { class: 'quiz' });
  const list = h('ul', { class: 'quiz__options', role: 'list' });
  const buttons = q.options.map((text, i) => h('button', { class: 'quiz__option', type: 'button', 'aria-pressed': 'false' },
    h('span', { class: 'quiz__key', 'aria-hidden': 'true' }, String.fromCharCode(65 + i)), h('span', {}, text)));
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => {
      buttons.forEach((x) => { x.disabled = true; });
      b.setAttribute('aria-pressed', 'true');
      if (reveal) {
        buttons[q.answer].dataset.result = 'right';
        if (i !== q.answer) b.dataset.result = 'wrong';
        box.append(h('p', { class: 'quiz__feedback', role: 'status' },
          h('strong', {}, i === q.answer ? 'Right. ' : 'Not quite. '), q.why || ''));
      }
      onPick(i);
    });
    list.append(h('li', {}, b));
  });
  box.append(h('p', { class: 'quiz__q', 'data-read': '' }, q.q), list);
  return box;
}

async function mountWidget(el, widget, wing, onDone) {
  let finished = false;
  const ctx = {
    calm: isCalm(),
    wing,
    complete: (result = {}) => { if (!finished) { finished = true; onDone({ success: true, ...result }); } },
  };
  try {
    const mod = await import(`./widgets/${widget.type}.js`);
    return mod.default(el, widget.config || {}, ctx);
  } catch (err) {
    console.warn(`Widget "${widget.type}" isn't ready yet`, err);
    el.replaceChildren(h('div', { class: 'notice' },
      h('p', {}, 'This exhibit is still being installed.'),
      h('p', { style: { marginTop: '1rem' } }, h('button', { class: 'btn btn--small', type: 'button', onclick: () => ctx.complete({ success: true }) }, 'Skip it for now'))));
  }
}

function earnedCard(room, wing) {
  const card = h('div', { class: 'gcard' },
    h('div', { class: 'gcard__inner' },
      h('div', { class: 'gcard__face gcard__face--back', 'aria-hidden': 'true' }, h('span', { class: 'gcard__back-num' }, room.id)),
      h('div', { class: 'gcard__face gcard__face--front' },
        h('div', { class: 'gcard__art', style: { backgroundImage: `url(img/cards/${room.id}.webp)` } }),
        h('p', { class: 'gcard__id' }, `${room.id} ${room.title}`),
        h('p', { class: 'gcard__title' }, room.card?.title || room.title),
        h('p', { class: 'gcard__text' }, room.card?.back || ''))));
  return card;
}

function flipLater(card) {
  setTimeout(() => card.setAttribute('data-flipped', ''), isCalm() ? 0 : 450);
}

function punchCurrent(roomId) {
  const p = document.querySelector(`.room-ticket .punch[data-room="${roomId}"]`);
  if (p && !p.hasAttribute('data-done')) { p.setAttribute('data-done', ''); p.setAttribute('data-new', ''); }
  const wingN = Number(document.body.dataset.wing);
  const count = document.querySelector('.room-ticket__count');
  if (count) count.textContent = `${P.punches(wingN).length} of 6 rooms punched`;
}

function notebook() {
  const field = h('textarea', { id: 'note', rows: 3, placeholder: 'One thing you want to remember from this room' });
  const btn = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Save to my notebook');
  btn.addEventListener('click', () => {
    if (!field.value.trim()) { field.focus(); return; }
    P.addNote(field.value);
    field.value = '';
    toast('Saved to your notebook. Find it in your passport.');
  });
  return h('div', { class: 'room-notebook' }, h('label', { class: 'field' }, h('span', {}, 'Your notebook'), field), btn);
}

/* ---------- Regular room ---------- */

function runRoom(body, room, wing) {
  let predictIdx = null;
  let predictCorrect = false;

  const s1 = step('1', 'Predict first', 'Make a guess before you touch the exhibit. No penalty for being wrong.');
  const s2 = step('2', 'Try the exhibit');
  const s3 = step('3', 'Before you leave');
  s2.dataset.locked = ''; s3.dataset.locked = '';

  s1.append(quiz(room.predict, {
    reveal: false,
    onPick: (i) => {
      predictIdx = i;
      predictCorrect = i === room.predict.answer;
      s1.append(h('p', { class: 'small room-step__after', role: 'status' }, 'Guess locked in. Now test it.'));
      s2.removeAttribute('data-locked');
      s2.scrollIntoView({ behavior: isCalm() ? 'auto' : 'smooth', block: 'start' });
    },
  }));

  const stage = h('div', { class: 'room-widget' });
  const plinth = h('div', { class: 'plinth' },
    h('div', { class: 'plinth__label' }, h('span', { class: 'label' }, `Exhibit ${room.id}`), h('span', { class: 'small' }, room.title)),
    stage);
  s2.append(plinth);
  mountWidget(stage, room.widget, wing.n, (result) => {
    const scoreText = result.total ? ` You scored ${result.score} of ${result.total}.` : '';
    const guess = room.predict.options[predictIdx] ?? '';
    const answer = room.predict.options[room.predict.answer];
    s2.append(h('div', { class: 'quiz__feedback room-step__after', role: 'status' },
      h('strong', {}, predictCorrect ? 'Your prediction held up. ' : 'Your prediction was off. '),
      predictIdx == null ? `The answer: ${answer}.` : (predictCorrect ? `You guessed "${guess}".` : `You guessed "${guess}". The answer: ${answer}.`),
      scoreText));
    s3.removeAttribute('data-locked');
  });

  const reward = h('div', { class: 'room-reward', hidden: true });
  s3.append(quiz(room.check, {
    reveal: true,
    onPick: (i) => {
      const res = P.completeRoom(room.id, { predictCorrect, checkCorrect: i === room.check.answer });
      P.earnCard(room.id);
      punchCurrent(room.id);
      const card = earnedCard(room, wing);
      reward.replaceChildren(
        card,
        h('div', { class: 'room-reward__text' },
          h('p', { class: 'subhead' }, res.firstTime ? `Room ${room.id} punched.` : `You've finished ${room.id} before.`),
          h('p', { class: 'lede' }, res.firstTime ? `You earned ${res.xp} XP and the ${room.card?.title || room.title} card.` : 'Your card is already in your passport.'),
          notebook(),
          h('div', { class: 'btn-row' }, nextLink(wing, room.id), h('a', { class: 'btn btn--ghost', href: 'passport.html' }, 'Open my passport'))));
      reward.hidden = false;
      flipLater(card);
    },
  }));
  s3.append(reward);
  body.append(s1, s2, s3);
}

/* ---------- Escape room ---------- */

function runEscape(body, room, wing) {
  const digits = [];
  const lockStep = step(String(room.puzzles.length + 1), 'The lock', room.lock?.prompt || 'Enter the three digits you found.');
  lockStep.dataset.locked = '';

  room.puzzles.forEach((pz, i) => {
    const s = step(String(i + 1), pz.title, pz.clue);
    if (i > 0) s.dataset.locked = '';
    s.dataset.puzzle = i;
    const stage = h('div', { class: 'room-widget' });
    s.append(h('div', { class: 'plinth' },
      h('div', { class: 'plinth__label' }, h('span', { class: 'label' }, `Puzzle ${i + 1} of ${room.puzzles.length}`), h('span', { class: 'small' }, room.title)),
      stage));
    body.append(s);
    mountWidget(stage, pz.widget, wing.n, (result) => {
      digits[i] = pz.digit;
      s.append(h('p', { class: 'escape-digit room-step__after', role: 'status' },
        'You found a digit: ', h('strong', {}, String(pz.digit))));
      const next = body.querySelector(`[data-puzzle="${i + 1}"]`) || lockStep;
      next.removeAttribute('data-locked');
    });
  });

  const inputs = room.puzzles.map((_, i) => h('input', { class: 'escape-lock__digit', inputmode: 'numeric', maxlength: 1, 'aria-label': `Digit ${i + 1}`, autocomplete: 'off' }));
  inputs.forEach((inp, i) => inp.addEventListener('input', () => {
    inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
    if (inp.value && inputs[i + 1]) inputs[i + 1].focus();
  }));
  const msg = h('p', { class: 'small', role: 'status' });
  const reward = h('div', { class: 'room-reward', hidden: true });
  const open = h('button', { class: 'btn btn--wing', type: 'button' }, 'Open the lock');
  open.addEventListener('click', () => {
    const code = inputs.map((x) => x.value).join('');
    const want = room.puzzles.map((p) => p.digit).join('');
    if (code !== want) { msg.textContent = "The lock doesn't move. Check the digits from each puzzle, in order."; return; }
    const res = P.completeEscape(wing.n);
    P.earnCard(room.id);
    lockStep.classList.add('escape-lock--open');
    msg.textContent = '';
    const card = earnedCard(room, wing);
    const left = 3 - P.latches().length;
    reward.replaceChildren(card, h('div', { class: 'room-reward__text' },
      h('p', { class: 'subhead' }, `Latch ${wing.numeral} is open.`),
      h('p', { class: 'lede' }, left ? `The Black Box has ${left} ${left === 1 ? 'latch' : 'latches'} left. You earned ${res.xp} XP.` : 'All three latches are open. The Black Box is waiting in the lobby.'),
      h('div', { class: 'btn-row' }, h('a', { class: 'btn', href: 'index.html#blackbox' }, 'See the Black Box'), h('a', { class: 'btn btn--ghost', href: 'passport.html' }, 'Open my passport'))));
    reward.hidden = false;
    flipLater(card);
  });
  lockStep.append(h('div', { class: 'escape-lock' }, h('div', { class: 'escape-lock__digits' }, inputs), open), msg, reward);
  body.append(lockStep);
}

/* ---------- Footer pieces ---------- */

function nextLink(wing, currentId) {
  const ids = wing.rooms.map((r) => r.id);
  const i = ids.indexOf(currentId);
  if (i >= 0 && i < ids.length - 1) {
    const n = wing.rooms[i + 1];
    return h('a', { class: 'btn btn--wing', href: `room.html?id=${n.id}` }, `Next: ${n.id} ${n.title}`);
  }
  return h('a', { class: 'btn btn--wing', href: `room.html?id=${wing.escape.id}` }, `Enter ${wing.escape.title}`);
}

function sources(list) {
  return h('details', { class: 'room-sources reveal' },
    h('summary', {}, `Sources for this room (${list.length})`),
    h('ul', {}, list.map((s) => h('li', {},
      s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title) : s.title,
      s.publisher ? `, ${s.publisher}` : '', s.year ? ` (${s.year})` : ''))));
}

function roomNav(wing, currentId) {
  const all = [...wing.rooms, { id: wing.escape.id, title: wing.escape.title }];
  const i = all.findIndex((r) => r.id === currentId);
  const prev = all[i - 1];
  const next = all[i + 1];
  return h('nav', { class: 'room-nav', 'aria-label': 'Rooms in this wing' },
    prev ? h('a', { href: `room.html?id=${prev.id}` }, h('span', { class: 'small' }, 'Previous room'), h('span', {}, `${prev.id} ${prev.title}`)) : h('a', { href: `wing.html?w=${wing.n}` }, h('span', { class: 'small' }, 'Back to'), h('span', {}, `Wing ${wing.numeral}`)),
    next ? h('a', { href: `room.html?id=${next.id}`, class: 'room-nav__next' }, h('span', { class: 'small' }, 'Next room'), h('span', {}, `${next.id.replace('.E', ' escape')} ${next.title}`)) : h('a', { href: 'index.html', class: 'room-nav__next' }, h('span', { class: 'small' }, 'Back to'), h('span', {}, 'The lobby')));
}
