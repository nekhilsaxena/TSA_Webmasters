// The student side of a field trip, under the trip pass on join.html:
// readings the teacher uploaded, "build your own exhibit", and the class gallery,
// which opens when the class reaches its goal together (the team quest).
import { h, toast } from '../shell.js';
import * as S from '../supabase.js';

export function studentExtras(trip) {
  const readings = h('ul', { class: 'trip-files' });
  const gallery = h('div', { class: 'ts-gallery' });
  const wrap = h('div', { class: 'ts' },
    h('section', { 'aria-labelledby': 'ts-read' },
      h('h2', { class: 'subhead trip-h2', id: 'ts-read' }, 'Readings from your teacher'), readings),
    h('section', { 'aria-labelledby': 'ts-build' },
      h('h2', { class: 'subhead trip-h2', id: 'ts-build' }, 'Build your own exhibit'),
      h('p', { class: 'small' }, 'Teach one idea you learned. Your teacher approves it before classmates see it.'),
      buildForm()),
    h('section', { 'aria-labelledby': 'ts-gallery' },
      h('h2', { class: 'subhead trip-h2', id: 'ts-gallery' }, 'Class gallery'), gallery));

  S.listUploads(trip.id).then((files) => {
    readings.replaceChildren(...(files?.length ? files.map((f) => h('li', {}, h('button', { class: 'btn btn--ghost btn--small', type: 'button',
      onclick: async () => window.open(await S.uploadUrl(trip.id, f.name), '_blank', 'noopener') }, f.name.replace(/^\d+-/, ''))))
      : [h('li', { class: 'small' }, 'Nothing here yet.')]));
  }).catch((err) => readings.replaceChildren(h('li', { class: 'small' }, err.message)));

  // shortcut: the gallery is locked in the page only; approved exhibits are readable by trip members either way.
  Promise.all([S.classGoal(trip.id), S.exhibits(trip.id)]).then(([goal, items]) => {
    const open = goal && goal.total >= goal.goal;
    const shown = (items || []).filter((x) => x.approved);
    if (!open) {
      gallery.replaceChildren(h('p', { class: 'ts-lock' },
        `Locked. When your class finishes ${goal?.goal ?? 'its goal of'} rooms together, the gallery opens with the exhibits your classmates built. ${goal?.total ?? 0} so far.`));
      return;
    }
    window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'team-quest' } }));
    gallery.replaceChildren(shown.length ? h('ul', { class: 'ts-cards' }, shown.map(exhibitCard)) : h('p', { class: 'small' }, 'The gallery is open. No exhibits are approved yet.'));
  }).catch((err) => gallery.replaceChildren(h('p', { class: 'small' }, err.message)));
  return wrap;
}

function buildForm() {
  const field = (label, el) => h('label', { class: 'field' }, h('span', {}, label), el);
  const input = (max, ph) => h('input', { class: 'input', type: 'text', maxlength: max, placeholder: ph, required: true });
  const title = input(80, 'Why chatbots make things up');
  const hook = input(140, 'Why does a chatbot sound sure even when it is wrong?');
  const text = h('textarea', { class: 'input', rows: 4, maxlength: 600, required: true, placeholder: 'Explain it in your own words, in three or four sentences.' });
  const q = input(140, 'What should you do with a fact a chatbot gives you?');
  const right = input(90, 'Check it against a trusted source');
  const wrong1 = input(90, 'Trust it if it sounds confident');
  const wrong2 = input(90, 'Ask the same chatbot if it is sure');
  const msg = h('p', { class: 'small', role: 'status' });
  const form = h('form', { class: 'ts-form' },
    field('Title', title), field('The question your exhibit answers', hook), field('What you learned', text),
    h('fieldset', { class: 'ts-quiz' }, h('legend', {}, 'One quiz question'),
      field('Question', q), field('Right answer', right), field('Wrong answer', wrong1), field('Another wrong answer', wrong2)),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn btn--wing', type: 'submit' }, 'Send to my teacher'), msg));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const v = (el) => el.value.trim();
    const data = { hook: v(hook), text: v(text), check: { q: v(q), options: [v(right), v(wrong1), v(wrong2)], answer: 0 } };
    msg.textContent = 'Sending…';
    try { await S.createExhibit(v(title), data); form.reset(); msg.textContent = 'Sent. Your teacher will review it.'; toast('Exhibit sent to your teacher.'); }
    catch (err) { msg.textContent = err.message; }
  });
  return form;
}

/** One approved exhibit, with its quiz in a shuffled order. */
export function exhibitCard(x) {
  const d = x.data || {};
  const c = d.check;
  const opts = (c?.options || []).map((t, i) => ({ t, ok: i === c.answer })).sort(() => Math.random() - 0.5);
  const say = h('p', { class: 'small', role: 'status' });
  return h('li', { class: 'ts-card' },
    h('h3', {}, x.title), h('p', { class: 'small' }, `By ${x.visitors?.nickname || 'a classmate'}`),
    d.hook ? h('p', { class: 'ts-card__hook' }, d.hook) : null,
    d.text ? h('p', {}, d.text) : null,
    c ? h('div', { class: 'ts-card__quiz' }, h('p', {}, h('strong', {}, c.q)),
      h('div', { class: 'btn-row' }, opts.map((o) => h('button', { class: 'btn btn--ghost btn--small', type: 'button',
        onclick: () => { say.textContent = o.ok ? 'Right.' : `Not quite. The answer: ${c.options[c.answer]}.`; } }, o.t))), say) : null);
}
