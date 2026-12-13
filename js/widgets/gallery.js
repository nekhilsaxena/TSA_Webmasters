// Tool gallery: real AI tools in display cases. Filter by school job, open a case to read its label,
// then match five school jobs to the best-fit tool (or to no AI at all).
import { h, getJSON } from '../shell.js';

const CSS_HREF = new URL('../../css/widgets/gallery.css', import.meta.url).href;
const NONE = 'none';
const NONE_LABEL = "Don't use AI for this";
const SVG_NS = 'http://www.w3.org/2000/svg';

/* Plain line emblems by kind of tool. Never logos: every general chatbot shares the same speech bubble. */
const EMBLEMS = {
  chat: ['M4 5h16v10H10l-5 4v-4H4z', 'M8 9h8', 'M8 12h5'],
  lens: ['M10.5 4.5a6 6 0 1 0 0 12a6 6 0 1 0 0-12z', 'M15 15l5.5 5.5', 'M8 10.5h5'],
  compass: ['M12 3v3', 'M12 9.5a1.6 1.6 0 1 0 0-3.2a1.6 1.6 0 1 0 0 3.2z', 'M11 9.4L6 21', 'M13 9.4L18 21', 'M7.6 17h8.8'],
  quill: ['M20 3c-7 1.5-12 7-14 16', 'M20 3c-1 6-4.5 10-11 11.5', 'M9.5 10.5h5', 'M4 21h7'],
  book: ['M3 6c3-1.2 6-1 9 1c3-2 6-2.2 9-1v13c-3-1.2-6-1-9 1c-3-2-6-2.2-9-1z', 'M12 7v13'],
  brackets: ['M8 6l-5 6l5 6', 'M16 6l5 6l-5 6', 'M14 4l-4 16'],
};

// One line emblem per kind of tool, drawn from paths. Never a logo.
function emblem(kind) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'gallery-emblem');
  for (const d of EMBLEMS[kind] || EMBLEMS.chat) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

// The gallery's stylesheet, added once.
function ensureStyles() {
  if (document.querySelector('link[data-widget-css="gallery"]')) return;
  document.head.append(h('link', { rel: 'stylesheet', href: CSS_HREF, 'data-widget-css': 'gallery' }));
}

// A date in words, from an ISO day such as 2026-11-30.
const longDate = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
};

// Load the tool list, then build. A failed load leaves a skip button, not a dead end.
export default function mount(el, config, ctx) {
  ensureStyles();
  let alive = true;
  let teardown = () => {};
  el.replaceChildren(h('p', { class: 'small gallery-loading', role: 'status' }, 'Opening the gallery...'));
  getJSON(config.source || 'data/tools.json')
    .then((data) => { if (alive) teardown = build(el, data, config, ctx); })
    .catch((err) => {
      if (!alive) return;
      console.warn(err);
      const skip = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => ctx.complete({ success: true }) }, 'Skip the gallery');
      el.replaceChildren(h('div', { class: 'gallery' }, h('p', {}, "The tool labels didn't load. Check your connection and reopen the room."), skip));
    });
  return () => { alive = false; teardown(); };
}

// The gallery itself: a filter row, the cases, and each case's label.
function build(el, data, config, ctx) {
  const tools = data.tools || [];
  const byId = new Map(tools.map((t) => [t.id, t]));
  const jobs = data.jobs || [];
  const jobName = (id) => jobs.find((j) => j.id === id)?.label || id;
  const asOf = data.asOf ? longDate(data.asOf) : '';
  let filter = 'all';
  let current = null;

  /* ---------- Filter by job ---------- */
  const status = h('p', { class: 'small gallery-status', role: 'status' });
  const chips = [{ id: 'all', label: 'Every job' }, ...jobs].map((j) => {
    const b = h('button', { class: 'gallery-chip', type: 'button', 'aria-pressed': String(j.id === filter) }, j.label);
    b.addEventListener('click', () => { filter = j.id; paintFilter(); });
    return b;
  });
  const filters = h('div', { class: 'gallery-filters', role: 'group', 'aria-label': 'Show tools for a school job' }, chips);

  /* ---------- The hall of cases ---------- */
  const hall = h('ul', { class: 'gallery-hall' });
  tools.forEach((t) => {
    t.open = h('button', { class: 'gallery-case__open', type: 'button', 'aria-label': `Read the label: ${t.name}, ${t.kind}` },
      h('span', { class: 'gallery-vitrine', 'data-emblem': t.emblem }, emblem(t.emblem)),
      h('span', { class: 'gallery-plate' },
        h('span', { class: 'gallery-plate__name' }, t.name),
        h('span', { class: 'gallery-plate__kind' }, t.kind)));
    t.open.addEventListener('click', () => openLabel(t));
    t.el = h('li', { class: 'gallery-case' }, t.open);
    hall.append(t.el);
  });

  function paintFilter() {
    chips.forEach((c, i) => c.setAttribute('aria-pressed', String((i === 0 ? 'all' : jobs[i - 1].id) === filter)));
    let shown = 0;
    tools.forEach((t) => {
      const on = filter === 'all' || (t.jobs || []).includes(filter);
      t.el.hidden = !on;
      if (on) shown++;
    });
    status.textContent = filter === 'all' ? `${tools.length} tools` : `${shown} of ${tools.length} tools fit ${jobName(filter).toLowerCase()}`;
  }

  /* ---------- The label (detail dialog) ---------- */
  const dlgTitle = h('h3', { class: 'gallery-label__name', id: `gallery-dlg-${Math.random().toString(36).slice(2, 8)}` });
  const dlgBody = h('div', { class: 'gallery-label__body' });
  const dlgClose = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Close');
  const dialog = h('dialog', { class: 'gallery-label', 'aria-labelledby': dlgTitle.id },
    h('div', { class: 'gallery-label__head' }, h('span', { class: 'gallery-vitrine gallery-vitrine--small', 'aria-hidden': 'true' }), dlgTitle, dlgClose),
    dlgBody);
  dlgClose.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { current?.open.focus(); current = null; });

  const row = (term, ...desc) => [h('dt', {}, term), h('dd', {}, ...desc)];
  const list = (items) => h('ul', { class: 'gallery-list' }, (items || []).map((x) => h('li', {}, x)));

  function openLabel(t) {
    current = t;
    dialog.querySelector('.gallery-vitrine--small').replaceChildren(emblem(t.emblem));
    dlgTitle.textContent = t.name;
    // Up front: what it is, what it's good for, cost and age. Everything else waits behind one disclosure.
    const more = h('details', { class: 'gallery-more' },
      h('summary', {}, 'Risks, privacy and sources'),
      h('dl', { class: 'gallery-facts' },
        row('Where it goes wrong', list(t.goesWrong)),
        row('Your data', t.privacy),
        row('Cites sources?', t.cites),
        row('Plans and age rules', h('p', {}, t.cost), h('p', {}, t.age)),
        row('Made by', t.maker)),
      h('p', { class: 'gallery-label__checked' }, asOf ? `Official pages, checked ${asOf}:` : 'Official pages:'),
      h('ul', { class: 'gallery-list gallery-label__sources' }, (t.sources || []).map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title)))));
    dlgBody.replaceChildren(
      h('p', { class: 'gallery-label__lede' }, t.what),
      h('dl', { class: 'gallery-key' },
        h('div', { class: 'gallery-key__good' }, h('dt', {}, 'Good for'), h('dd', {}, list(t.goodFor))),
        h('div', {}, h('dt', {}, 'Cost'), h('dd', {}, t.brief?.cost || t.cost)),
        h('div', {}, h('dt', {}, 'Age'), h('dd', {}, t.brief?.age || t.age))),
      more);
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    dlgBody.scrollTop = 0;
    dlgClose.focus();
  }

  /* ---------- Which tool for this job? ---------- */
  const scenarios = (config.challenge?.scenarios || []).filter((s) => Array.isArray(s.options) && s.options.includes(s.answer));
  const quizTitle = config.challenge?.title || 'Which tool for this job?';
  const quiz = h('section', { class: 'gallery-quiz', 'aria-label': quizTitle });
  let at = 0;
  let score = 0;
  let finished = false;
  const optionLabel = (id) => (id === NONE ? NONE_LABEL : byId.get(id)?.name || id);

  function showScenario() {
    const s = scenarios[at];
    const why = h('p', { class: 'gallery-quiz__why', role: 'status' });
    const next = h('button', { class: 'btn btn--wing', type: 'button', hidden: true }, at + 1 < scenarios.length ? 'Next job' : 'See my score');
    const opts = s.options.map((id) => {
      const b = h('button', { class: 'gallery-option', type: 'button', 'data-none': id === NONE ? '' : null }, optionLabel(id));
      b.addEventListener('click', () => {
        const right = id === s.answer;
        if (right) score++;
        opts.forEach((o, i) => {
          o.disabled = true;
          if (s.options[i] === s.answer) o.dataset.result = 'right';
          else if (o === b) o.dataset.result = 'wrong';
        });
        const best = s.answer === NONE ? 'The best choice here is not to use AI.' : `The best fit is ${optionLabel(s.answer)}.`;
        why.textContent = `${right ? 'Good match.' : `Not the best fit. ${best}`} ${s.why || ''}`;
        why.dataset.result = right ? 'right' : 'wrong';
        next.hidden = false;
        next.focus({ preventScroll: true });
      });
      return b;
    });
    next.addEventListener('click', () => { at++; if (at < scenarios.length) showScenario(); else showScore(); });
    quiz.replaceChildren(
      h('div', { class: 'gallery-quiz__head' },
        h('h3', { class: 'gallery-quiz__title' }, quizTitle),
        h('p', { class: 'small gallery-quiz__count' }, `Job ${at + 1} of ${scenarios.length}. Score so far: ${score}.`)),
      h('p', { class: 'gallery-quiz__scenario', tabindex: '-1' }, s.text),
      h('div', { class: 'gallery-quiz__options', role: 'group', 'aria-label': 'Pick the best fit' }, opts),
      why, next);
    if (at > 0) quiz.querySelector('.gallery-quiz__scenario').focus({ preventScroll: false });
  }

  function showScore() {
    const again = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Try the jobs again');
    again.addEventListener('click', () => { at = 0; score = 0; showScenario(); quiz.querySelector('.gallery-option')?.focus(); });
    const msg = h('p', { class: 'gallery-quiz__score', tabindex: '-1' }, `You matched ${score} of ${scenarios.length} jobs.`);
    quiz.replaceChildren(
      h('h3', { class: 'gallery-quiz__title' }, quizTitle),
      msg,
      h('p', { class: 'gallery-quiz__after' }, config.challenge?.after || 'The right tool depends on the job, your age, your teacher\'s rules and what happens to your data.'),
      again);
    msg.focus({ preventScroll: false });
    if (!finished) { finished = true; ctx.complete({ success: true, score, total: scenarios.length }); }
  }

  const start = h('button', { class: 'btn btn--wing', type: 'button' }, 'Start the matching challenge');
  start.addEventListener('click', () => { showScenario(); quiz.querySelector('.gallery-option')?.focus(); });
  quiz.append(
    h('h3', { class: 'gallery-quiz__title' }, quizTitle),
    h('p', { class: 'gallery-quiz__intro' }, `${scenarios.length} school jobs. For each one, pick the best-fit tool, or decide that AI shouldn't do it.`),
    start);
  if (!scenarios.length) { start.hidden = true; ctx.complete({ success: true }); }

  const root = h('div', { class: 'gallery' },
    config.task ? h('p', { class: 'gallery-task' }, config.task) : null,
    filters, status, hall,
    data.note ? h('p', { class: 'small gallery-note' }, data.note) : null,
    quiz, dialog);
  paintFilter();
  el.replaceChildren(root);
  return () => { if (dialog.open) dialog.close(); };
}
