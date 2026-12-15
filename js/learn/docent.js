// Ask tab: the docent, a scripted Socratic tutor. It never gives the answer. It asks one question at a time,
// offers a smaller question when the student is stuck, then asks the student to explain the idea in their own words.
// It ends by handing over the tutor prompt, so the student can get the same kind of help from any chatbot.
// Runs fully offline from the lesson's `docent` field:
// { intro, steps: [{ ask, hint, replies: [{ text, ok?, say }] }],
//   explain: { ask, ideas: [{ any: [], nudge }], good }, prompt }
import { h, toast } from '../shell.js';
import { testRule } from '../widgets/builder.js';
import * as P from '../progress.js';

export function renderDocent(el, d, { room } = {}) {
  const log = h('ol', { class: 'lx-dc__log', 'aria-live': 'polite', 'aria-label': 'Conversation with the docent' });
  const tray = h('div', { class: 'lx-dc__tray' });
  el.replaceChildren(h('div', { class: 'lx-dc' },
    h('p', { class: 'lx-dc__note' }, 'A practice tutor written by the museum team. It asks questions instead of giving answers, the way a good AI tutor should.'),
    log, tray));

  const say = (who, text) => {
    log.append(h('li', { class: `lx-dc__row lx-dc__row--${who}` },
      h('span', { class: 'visually-hidden' }, who === 'bot' ? 'Docent: ' : 'You: '),
      h('p', { class: `lx-chat__bubble lx-chat__bubble--${who === 'bot' ? 'bot' : 'you'}` }, text)));
    log.lastChild.scrollIntoView?.({ block: 'nearest' });
  };

  let step = 0;
  say('bot', d.intro || 'Let\'s work it out together. I\'ll ask, you answer.');
  ask();

  function ask() {
    const s = d.steps?.[step];
    if (!s) return explain();
    say('bot', s.ask);
    offer(s, [...s.replies], false);
  }

  // Reply chips for one question. A wrong pick stays on the same question with that chip gone.
  function offer(s, left, hinted) {
    const chips = left.map((r) => h('button', { class: 'lx-dc__chip', type: 'button', onclick: () => pick(s, left, r, hinted) }, r.text));
    const hint = !hinted && s.hint
      ? h('button', { class: 'lx-dc__chip lx-dc__chip--quiet', type: 'button', onclick: () => { say('you', "I'm not sure."); say('bot', s.hint); offer(s, left, true); } }, "I'm not sure")
      : null;
    tray.replaceChildren(h('div', { class: 'lx-dc__chips', role: 'group', 'aria-label': 'Your reply' }, chips, hint));
    tray.querySelector('button')?.focus({ preventScroll: true });
  }

  function pick(s, left, r, hinted) {
    say('you', r.text);
    say('bot', r.say);
    if (r.ok) { step += 1; ask(); return; }
    offer(s, left.filter((x) => x !== r), hinted);
  }

  // The student explains the idea; each missing idea gets a question back, never the wording to copy.
  function explain() {
    const e = d.explain;
    if (!e) return finish();
    say('bot', e.ask);
    const box = h('textarea', { class: 'lx-dc__input', rows: 3, 'aria-label': 'Your explanation', placeholder: 'In your own words…' });
    const go = h('button', { class: 'btn btn--wing btn--small', type: 'submit' }, 'Send');
    const form = h('form', { class: 'lx-dc__form' }, box, go);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const text = box.value.trim();
      if (!text) { box.focus(); return; }
      say('you', text);
      const missing = (e.ideas || []).find((i) => !testRule({ test: 'includesAny', value: i.any }, text));
      if (text.split(/\s+/).length < 6) say('bot', 'Say a bit more. Pretend you are explaining it to a friend who missed class.');
      else if (missing) say('bot', missing.nudge);
      else { say('bot', e.good || 'That\'s it, in your own words.'); finish(text); return; }
      box.value = '';
      box.focus();
    });
    tray.replaceChildren(form);
    box.focus({ preventScroll: true });
  }

  function finish(text) {
    const save = text ? h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: (ev) => {
      P.addNote(text);
      ev.currentTarget.disabled = true;
      toast('Saved to your notebook.');
    } }, 'Save my explanation') : null;
    const prompt = h('p', { class: 'lx-dc__prompt' }, d.prompt || '');
    const copy = h('button', { class: 'btn btn--small', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(d.prompt); toast('Tutor prompt copied.'); }
      catch { getSelection()?.selectAllChildren(prompt); toast('Select the prompt and copy it.'); }
    } }, 'Copy the prompt');
    tray.replaceChildren(h('div', { class: 'lx-dc__done' },
      save ? h('div', { class: 'btn-row' }, save) : null,
      d.prompt ? h('div', { class: 'lx-dc__card' },
        h('p', { class: 'lx-dc__card-head' }, 'Get this kind of help from any chatbot'),
        h('p', { class: 'small' }, 'Paste this before your question. It tells the chatbot to tutor you instead of doing the work.'),
        prompt, copy) : null));
    window.dispatchEvent(new CustomEvent('glassbox:docent', { detail: { room } }));
  }

  return { pause() {}, destroy() {} };
}
