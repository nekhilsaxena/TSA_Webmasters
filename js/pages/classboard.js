// Class goal bar and leaderboard, shared by the student trip pass (join.html) and the teacher desk (trip.html).
import { h } from '../shell.js';
import * as S from '../supabase.js';

/** Renders into `box` and returns a refresh function. `me` marks the student's own row. */
export function classBoard(box, tripId, { title = 'Class board', onToggleShow = null, showing = true } = {}) {
  const goalEl = h('div', { class: 'cb-goal' });
  const listEl = h('ol', { class: 'cb-list' });
  const note = h('p', { class: 'small cb-note', role: 'status' });
  const mine = h('p', { class: 'cb-mine' }); // the student against their own last look, not against classmates

  let toggle = null;
  if (onToggleShow) {
    const input = h('input', { type: 'checkbox', checked: showing });
    input.addEventListener('change', async () => {
      input.disabled = true;
      try { await onToggleShow(input.checked); note.textContent = input.checked ? 'You are on the class board.' : 'You are hidden from classmates. Your teacher still sees your progress.'; refresh(); }
      catch (err) { note.textContent = err.message; input.checked = !input.checked; }
      input.disabled = false;
    });
    toggle = h('label', { class: 'cb-toggle' }, input, ' Show my nickname on the class board');
  }

  // replaceChildren() prints null as the text "null", so leave empty slots out.
  box.replaceChildren(...[
    h('h2', { class: 'subhead cb-title' }, title),
    goalEl,
    onToggleShow ? mine : null,
    listEl,
    toggle,
    note,
  ].filter(Boolean));

  async function refresh() {
    try {
      const [goal, rows] = await Promise.all([S.classGoal(tripId), S.board(tripId)]);
      const pct = Math.min(100, Math.round((goal.total / Math.max(1, goal.goal)) * 100));
      const reached = goal.total >= goal.goal;
      goalEl.replaceChildren(...[
        h('p', { class: 'cb-goal__label' },
          h('strong', {}, reached ? 'Class goal reached.' : 'Class goal'),
          ` ${goal.total} of ${goal.goal} rooms finished by ${goal.visitors} ${goal.visitors === 1 ? 'student' : 'students'}`),
        h('div', { class: 'cb-goal__bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': goal.goal, 'aria-valuenow': goal.total, 'aria-label': 'Class goal progress' },
          h('span', { style: { width: `${pct}%` } })),
        reached ? h('p', { class: 'small' }, onToggleShow ? 'Nice work, everyone. Your class gallery is open below.' : 'Nice work, everyone. Students can now open the class gallery.') : null,
      ].filter(Boolean));
      const me = rows?.find((r) => r.is_me);
      if (me && onToggleShow) {
        const key = `glassbox.board.last.${tripId}`;
        let last = null;
        try { last = JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify({ rooms: me.rooms, xp: me.xp })); } catch {}
        const d = last ? me.rooms - last.rooms : 0;
        mine.textContent = `You: ${me.rooms} rooms, ${me.xp} XP.${last ? (d > 0 ? ` Up ${d} ${d === 1 ? 'room' : 'rooms'} since your last look.` : ' Same as your last look.') : ''}`;
      }
      listEl.replaceChildren(...(rows || []).slice(0, 10).map((r, i) => h('li', { class: `cb-row${r.is_me ? ' cb-row--me' : ''}` },
        h('span', { class: 'cb-rank' }, String(i + 1)),
        h('span', { class: 'cb-name' }, r.nickname, r.is_me ? h('span', { class: 'cb-you' }, ' (you)') : null),
        h('span', { class: 'cb-stat' }, `${r.rooms} rooms`),
        h('span', { class: 'cb-stat cb-xp' }, `${r.xp} XP`))));
      if (!rows?.length) listEl.replaceChildren(h('li', { class: 'cb-empty' }, 'Nobody is on the board yet. Finish a room to get on it.'));
    } catch (err) {
      note.textContent = err.message;
    }
  }
  refresh();
  return refresh;
}
