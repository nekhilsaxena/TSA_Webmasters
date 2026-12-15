// AI-use widget (III.6): three short parts on using AI honestly in class.
//   1. Set the light: sort assignments red / yellow / green (the sorter widget, from config.sort)
//   2. Write the house rules (the builder widget, from config.rules)
//   3. Say how you used it: an AI-use note plus MLA and APA citations, built from the student's answers
// Completes once all three parts are done. config: { sort, rules, tools: [{ name, publisher, url }] }
import { h, toast } from '../shell.js';
import mountSorter from './sorter.js';
import mountBuilder from './builder.js';

const USES = ['brainstorm ideas', 'explain something I didn’t understand', 'give feedback on my draft', 'make practice questions', 'check my grammar'];
const mlaDate = (d) => `${d.getDate()} ${['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'][d.getMonth()]} ${d.getFullYear()}`;

export default function mount(el, config, ctx) {
  const done = [false, false, false];
  const parts = [
    { title: 'Set the light', mount: (box) => mountSorter(box, config.sort, sub(0)) },
    { title: 'Write the house rules', mount: (box) => mountBuilder(box, config.rules, sub(1)) },
    { title: 'Say how you used it', mount: (box) => note(box, config.tools || [], () => finish(2)) },
  ];
  const cleanups = [];
  function sub(i) { return { ...ctx, complete: () => finish(i) }; }

  const nav = h('ol', { class: 'aiuse-steps', role: 'list' });
  const stage = h('div', { class: 'aiuse-stage' });
  const next = h('button', { class: 'btn btn--wing', type: 'button', hidden: true }, 'Next part');
  el.replaceChildren(h('div', { class: 'aiuse' }, nav, stage, h('div', { class: 'btn-row' }, next)));

  let at = 0;
  const boxes = parts.map(() => h('div', { class: 'aiuse-part', hidden: true }));
  stage.append(...boxes);

  function show(i) {
    at = i;
    boxes.forEach((b, j) => { b.hidden = j !== i; });
    if (!boxes[i].dataset.built) {
      boxes[i].dataset.built = '1';
      const c = parts[i].mount(boxes[i]);
      if (typeof c === 'function') cleanups.push(c);
    }
    paint();
  }
  function paint() {
    nav.replaceChildren(...parts.map((p, i) => h('li', {},
      h('button', { class: 'aiuse-step', type: 'button', 'aria-current': i === at ? 'step' : null, 'data-done': done[i],
        disabled: i > 0 && !done[i - 1] && i !== at, onclick: () => show(i) },
      h('span', { class: 'aiuse-step__n', 'aria-hidden': 'true' }, String(i + 1)),
      p.title, done[i] ? h('span', { class: 'visually-hidden' }, ', done') : null))));
    next.hidden = !(done[at] && at < parts.length - 1);
  }
  function finish(i) {
    done[i] = true;
    paint();
    if (done.every(Boolean)) ctx.complete({ success: true });
  }
  next.addEventListener('click', () => { show(at + 1); nav.querySelector('[aria-current]')?.focus(); });
  show(0);
  return () => cleanups.forEach((fn) => { try { fn(); } catch {} });
}

/* ---------- Part 3: the AI-use note and its citations ---------- */

function note(box, tools, onDone) {
  const id = (s) => `aiuse-${s}-${Math.random().toString(36).slice(2, 7)}`;
  const field = (label, input) => h('div', { class: 'builder-field' }, h('label', { class: 'builder-field__label', for: input.id }, label), input);
  const tool = h('select', { id: id('tool') }, tools.map((t, i) => h('option', { value: i }, t.name)));
  const version = h('input', { id: id('ver'), type: 'text', placeholder: 'If the tool shows one, like GPT-4o', autocomplete: 'off' });
  const prompt = h('input', { id: id('prompt'), type: 'text', placeholder: 'Explain photosynthesis in three steps', autocomplete: 'off' });
  const use = h('select', { id: id('use') }, USES.map((u) => h('option', { value: u }, u)));
  const mine = h('textarea', { id: id('mine'), rows: 3, placeholder: 'I chose which ideas to use and wrote every sentence myself.' });
  const msg = h('p', { class: 'small', role: 'status' });
  const out = h('div', { class: 'aiuse-out', hidden: true });
  const form = h('form', { class: 'builder-form', novalidate: true },
    h('p', { class: 'builder-task' }, 'You used AI on an essay. Write the note your teacher asked for, then cite the chat.'),
    field('Which tool?', tool), field('Version (optional)', version), field('What you asked it', prompt),
    field('You used it to…', use), field('What you did yourself', mine),
    h('div', { class: 'builder-actions' }, h('button', { class: 'btn btn--wing', type: 'submit' }, 'Write my note'), msg));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = tools[Number(tool.value)] || tools[0];
    const ask = prompt.value.trim().replace(/[.?!]+$/, '');
    const self = mine.value.trim();
    if (!ask) { msg.textContent = 'Add what you asked the tool. A citation names the prompt.'; prompt.focus(); return; }
    if (self.split(/\s+/).length < 6) { msg.textContent = 'Say a bit more about what you did yourself. That is the part your teacher grades.'; mine.focus(); return; }
    msg.textContent = '';
    const now = new Date();
    const ver = version.value.trim();
    const statement = `I used ${t.name} to ${use.value}. I asked it: "${ask}." ${self.replace(/\.?$/, '.')} I checked anything it told me against my class materials.`;
    const mla = `"${ask}" prompt. ${t.name}, ${ver ? `${ver} version, ` : ''}${t.publisher}, ${mlaDate(now)}, ${t.url.replace(/^https?:\/\//, '')}.`;
    const apa = `${t.publisher}. (${now.getFullYear()}). ${t.name}${ver ? ` (${ver} version)` : ''} [Large language model]. ${t.url}`;
    out.hidden = false;
    out.replaceChildren(...[['Your AI-use note', statement], ['MLA citation', mla], ['APA citation', apa]].map(([label, text]) => {
      const p = h('p', { class: 'aiuse-out__text' }, text);
      return h('div', { class: 'aiuse-out__item' },
        h('p', { class: 'builder-example__head' }, label), p,
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: async () => {
          try { await navigator.clipboard.writeText(text); toast(`${label} copied.`); }
          catch { getSelection()?.selectAllChildren(p); toast('Select the text and copy it.'); }
        } }, 'Copy'));
    }), h('p', { class: 'small' }, 'Formats follow the MLA Style Center and the APA Style blog guidance for citing generative AI. Check your teacher’s rules too.'));
    onDone();
  });
  box.replaceChildren(form, out);
}
