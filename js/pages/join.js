// join with just a code and nickname
import { h, getJSON, toast, exhibits } from '../shell.js';
import * as P from '../progress.js';
import * as S from '../supabase.js';
import { studentExtras } from './trip-student.js';
import { classBoard } from './classboard.js';

const main = document.getElementById('main');
render();

// show the pass if this browser already joined
function render() {
  const trip = S.currentTrip();
  main.replaceChildren(trip ? onTrip(trip) : form());
}

// reuse the same pass outline for each view
function pass(children) {
  return h('section', { class: 'wrap section trip-wrap' }, h('div', { class: 'trip-pass' }, children));
}

// skip email and password for students
function form() {
  const code = h('input', { name: 'code', required: true, maxlength: 6, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', class: 'trip-code-input', placeholder: 'ABC234' });
  const nick = h('input', { name: 'nickname', required: true, maxlength: 24, autocomplete: 'off', placeholder: 'A nickname, not your real name' });
  const msg = h('p', { class: 'trip-msg', role: 'status' });
  const btn = h('button', { class: 'btn btn--wing', type: 'submit' }, 'Join the trip');
  const f = h('form', { class: 'trip-form', novalidate: true },
    h('label', { class: 'field' }, h('span', {}, 'Trip code'), code),
    h('label', { class: 'field' }, h('span', {}, 'Nickname'), nick),
    btn, msg);
  code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (code.value.length !== 6) { msg.textContent = 'Trip codes are 6 letters and numbers.'; code.focus(); return; }
    if (!nick.value.trim()) { msg.textContent = 'Pick a nickname so your teacher can find you.'; nick.focus(); return; }
    btn.disabled = true; msg.textContent = 'Joining…';
    try {
      const trip = await S.joinTrip(code.value, nick.value);
      toast(`You joined ${trip.name}.`);
      render();
    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
    }
  });
  return pass([
    h('h1', { class: 'headline' }, 'Join your class'),
    h('p', { class: 'lede' }, 'No email or password needed.'),
    f,
    h('p', { class: 'small' }, h('a', { href: 'index.html' }, 'Visit without a code')),
  ]);
}

// put the route, rules and scores on the pass
function onTrip(trip) {
  // give the trip controls a row above the route
  const box = pass([
    h('p', { class: 'trip-pass__kind' }, 'Field trip pass'),
    h('h1', { class: 'headline' }, trip.name),
    h('p', { class: 'lede' }, `You're on this trip as ${trip.nickname}. Your teacher sees each room you finish.`),
  ]);
  const inner = box.firstChild;
  inner.classList.add('trip-pass--on');
  const routeList = h('ol', { class: 'trip-route' });
  const side = h('div', { class: 'trip-pass__side' }, h('div', {}, h('h2', { class: 'label' }, 'Your route'), routeList));
  const rules = trip.rules?.length ? h('div', { class: 'trip-rules' }, h('h2', { class: 'label' }, 'House rules'),
    h('ol', {}, trip.rules.map((r) => h('li', {}, r)))) : null;
  // read room names from the index so renames show up here too
  getJSON('data/museum.json').then((m) => {
    const titles = Object.fromEntries(exhibits(m).map((r) => [r.id, r]));
    for (const id of trip.route || []) {
      const r = titles[id];
      if (!r) continue;
      routeList.append(h('li', {}, h('a', { class: 'sign', 'data-wing': r.wing, href: `room.html?id=${id}` },
        h('span', { class: 'sign__num' }, id), h('span', { class: 'sign__text' }, r.title, P.isDone(id) ? h('small', {}, 'Done') : null))));
    }
  }).catch(() => {});
  const leave = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Leave this trip');
  leave.addEventListener('click', () => {
    if (!confirm('Leave this trip? Your progress stays in this browser.')) return;
    S.leaveTrip(); render();
  });
  inner.append(h('div', { class: 'btn-row' }, h('a', { class: 'btn btn--wing', href: trip.route?.[0] ? `room.html?id=${trip.route[0]}` : 'index.html' }, 'Start the route'), leave));
  const boardBox = h('section', { class: 'cb' });
  inner.append(h('div', { class: 'trip-pass__cols' }, side, h('div', { class: 'trip-pass__side' }, boardBox, rules)));
  classBoard(boardBox, trip.id, {
    title: 'Your class',
    showing: trip.showOnBoard === true, // let students choose to appear
    onToggleShow: async (show) => {
      await S.setShowOnBoard(trip.visitorId, show);
      localStorage.setItem('glassbox.trip', JSON.stringify({ ...trip, showOnBoard: show }));
    },
  });
  inner.append(studentExtras(trip));
  return box;
}
