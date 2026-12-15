// Onboarding: three taps on a first visit (what you use AI for, your goal, your time), saved in this browser.
// The answers build "your path": a starting room picked by what you use AI for, then your goal's wing,
// cut to fit your time. The passport's next-exhibit tile and focus area, and the lobby, follow it.
import { h, getJSON } from './shell.js';
import * as P from './progress.js';

const KEY = 'glassbox.profile';
const QUESTIONS = [
  { id: 'use', ask: 'What do you use AI for most?', options: [
    ['homework', 'Homework help', 'II.2'], ['writing', 'Writing', 'III.1'], ['coding', 'Coding', 'II.5'],
    ['images', 'Pictures and videos', 'III.4'], ['none', "I don't use it yet", 'I.1']] },
  { id: 'goal', ask: 'What do you want from this visit?', options: [
    ['understand', 'Understand how it works', 1], ['better', 'Use it better', 2], ['fair', 'Use it fairly', 3]] },
  { id: 'time', ask: 'How much time do you have?', options: [
    ['5', 'About 5 minutes', 1], ['20', 'About 20 minutes', 3], ['all', 'As long as it takes', 6]] },
];
const value = (qid, answer) => QUESTIONS.find((q) => q.id === qid).options.find((o) => o[0] === answer)?.[2];

export function profile() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} window.dispatchEvent(new CustomEvent('glassbox:profile', { detail: p })); }

/** The visitor's goal wing (1-3), or null before onboarding. */
export const focusWing = () => value('goal', profile()?.goal) ?? null;

/** Room ids in path order, or [] before onboarding. */
export function path(museum) {
  const p = profile();
  if (!p) return [];
  const start = value('use', p.use);
  const wing = museum.wings.find((w) => w.n === value('goal', p.goal));
  const ids = [start, ...(wing?.rooms || []).map((r) => r.id)].filter(Boolean);
  return [...new Set(ids)].slice(0, value('time', p.time) || 3);
}

/** The first room on the path not finished yet, or null. */
export const nextOnPath = (museum) => path(museum).find((id) => !P.isDone(id)) || null;

/** Open the three questions. `onDone(path)` runs after the last tap (not after Skip). */
export function ask(museum, { onDone } = {}) {
  const answers = {};
  const body = h('div', { class: 'ob-body' });
  const dlg = h('dialog', { class: 'ob', 'aria-labelledby': 'ob-title' },
    h('p', { class: 'ob-kicker' }, 'Welcome to Glassbox'),
    h('h2', { id: 'ob-title' }, 'Three quick questions'),
    body,
    h('div', { class: 'btn-row' }, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { if (!profile()) save({ skipped: true }); dlg.close(); } }, 'Skip')));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  step(0);

  function step(i) {
    const q = QUESTIONS[i];
    if (!q) return finish();
    body.replaceChildren(
      h('p', { class: 'ob-step' }, `${i + 1} of ${QUESTIONS.length}`),
      h('fieldset', { class: 'ob-q' }, h('legend', {}, q.ask),
        h('div', { class: 'ob-options' }, q.options.map(([id, label]) =>
          h('button', { class: 'ob-option', type: 'button', onclick: () => { answers[q.id] = id; step(i + 1); } }, label)))));
    body.querySelector('button').focus();
  }
  function finish() {
    save({ ...answers, at: Date.now() });
    const ids = path(museum);
    const titles = new Map(museum.wings.flatMap((w) => w.rooms.map((r) => [r.id, r.title])));
    body.replaceChildren(
      h('p', { class: 'ob-q' }, 'Your path'),
      h('ol', { class: 'ob-path' }, ids.map((id) => h('li', {}, h('span', { class: 'ob-path__id' }, id), titles.get(id)))),
      h('p', { class: 'small' }, 'You can go anywhere, any time. Your passport keeps this path. Change it from the passport.'),
      h('button', { class: 'btn btn--wing', type: 'button', onclick: () => { dlg.close(); onDone?.(ids); } }, `Start with ${ids[0]}`));
    body.querySelector('.btn').focus();
  }
}

/** First visit on the museum or the classic lobby: ask once, unless the visitor arrived on a deep link or a judge tour. */
export async function maybeAsk({ onDone } = {}) {
  if (profile()) return;
  if (/[?&](judge|view|open|glide|autostart)=?/.test(location.search)) return;
  try { if (sessionStorage.getItem('glassbox.judge') != null) return; } catch {}
  const museum = await getJSON('data/museum.json');
  ask(museum, { onDone });
}
