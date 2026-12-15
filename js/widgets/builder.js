// Builder widget: a short form checked against a list of rules.
// config: { task, fields: [{ id, label, type: "textarea"|"text"|"select", options, placeholder }],
//           rules: [{ field, test, value, pass, hint }], passAt?, example?,
//           compare?: { weak: { prompt, reply }, strong: { prompt, reply }, note } }  shown side by side after passing
// Tests: minWords, maxWords, includesAny, excludesAll, regex, filled. Phrase matching ignores case
// and matches from the start of a word, so "quiz" also matches "quizzes" and "quizzing", but "wait" doesn't match "await".
import { h } from '../shell.js';

// Drawn marks, so a met rule and an unmet one differ by shape as well as color.
const MARK_MET = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const MARK_NOT = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.6 2.2"/></svg>';

// Count words the way a reader would: anything between spaces.
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
// Escape a string so it can sit inside a RegExp as plain text.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A rule value is one term or a list of terms; both come back as a clean array.
const list = (v) => (Array.isArray(v) ? v : [v]).map((x) => String(x ?? '').trim()).filter(Boolean);

/** Case-insensitive phrase match that starts at a word boundary; any word ending may follow. */
function hasTerm(text, term) {
  const body = escape(term.toLowerCase()).replace(/\s+/g, '\\s+');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${body}`, 'iu').test(text);
}

export function testRule(rule, text) {
  const v = rule.value;
  switch (rule.test) {
    case 'minWords': return words(text).length >= Number(v);
    case 'maxWords': return words(text).length <= Number(v);
    case 'includesAny': return list(v).some((t) => hasTerm(text, t));
    case 'excludesAll': return !list(v).some((t) => hasTerm(text, t));
    case 'regex': try { return new RegExp(String(v), 'i').test(text); } catch { return false; }
    case 'filled': return String(text || '').trim().length > 0;
    default: return false;
  }
}

// A short form, checked on submit. Nothing leaves the browser.
export default function mount(el, config, ctx) {
  const fields = config.fields || [];
  const rules = config.rules || [];
  const passAt = Math.min(Number(config.passAt) || rules.length, rules.length);
  let passed = false;

  const inputs = {};
  const form = h('form', { class: 'builder-form', novalidate: true });
  fields.forEach((f, i) => {
    const id = `builder-${f.id || i}-${Math.random().toString(36).slice(2, 7)}`;
    let input;
    if (f.type === 'select') {
      input = h('select', { id },
        h('option', { value: '' }, f.placeholder || 'Choose one'),
        (f.options || []).map((o) => (typeof o === 'object'
          ? h('option', { value: o.value ?? o.label }, o.label ?? o.value)
          : h('option', { value: o }, o))));
    } else if (f.type === 'text') {
      input = h('input', { id, type: 'text', placeholder: f.placeholder || '', autocomplete: 'off', spellcheck: 'true' });
    } else {
      input = h('textarea', { id, rows: 5, placeholder: f.placeholder || '', spellcheck: 'true' });
    }
    inputs[f.id] = input;
    const count = f.type === 'select' ? null : h('span', { class: 'builder-count', 'aria-hidden': 'true' }, '0 words');
    if (count) input.addEventListener('input', () => { const n = words(input.value).length; count.textContent = `${n} ${n === 1 ? 'word' : 'words'}`; });
    form.append(h('div', { class: 'builder-field' },
      h('label', { class: 'builder-field__label', for: id }, f.label || 'Your answer'),
      input, count));
  });

  const tally = h('p', { class: 'builder-tally', role: 'status' });
  const check = h('button', { class: 'btn btn--wing', type: 'submit' }, 'Check');
  form.append(h('div', { class: 'builder-actions' }, check, tally));

  const results = h('ol', { class: 'builder-rules', 'aria-label': 'Rule checks', hidden: true });
  const example = h('div', { class: 'builder-example', hidden: true });
  const compare = h('div', { class: 'builder-compare', hidden: true });

  const root = h('div', { class: 'builder' },
    config.task ? h('p', { class: 'builder-task', 'data-read': '' }, config.task) : null,
    form, results, example, compare);
  el.replaceChildren(root);

  // The text a rule reads: its field, or every field together if none is named
  const valueFor = (rule) => (rule.field && inputs[rule.field]
    ? inputs[rule.field].value
    : Object.values(inputs).map((x) => x.value).join('\n'));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const outcome = rules.map((r) => testRule(r, valueFor(r)));
    const met = outcome.filter(Boolean).length;

    results.hidden = false;
    results.replaceChildren(...rules.map((r, i) => {
      const ok = outcome[i];
      const field = fields.find((f) => f.id === r.field);
      return h('li', { class: 'builder-rule', 'data-met': ok ? 'yes' : 'no' },
        h('span', { class: 'builder-rule__mark', html: ok ? MARK_MET : MARK_NOT }),
        h('div', {},
          h('p', { class: 'builder-rule__state' }, ok ? 'Met' : 'Not yet', fields.length > 1 && field ? h('span', { class: 'builder-rule__field' }, ` in ${field.label}`) : null),
          h('p', { class: 'builder-rule__text' }, (ok ? r.pass : r.hint) || '')));
    }));

    const enough = met >= passAt;
    tally.textContent = enough
      ? `${met} of ${rules.length} rules met. That passes.`
      : `${met} of ${rules.length} rules met. ${passAt === rules.length ? 'Meet them all' : `Meet at least ${passAt}`} to pass.`;
    tally.dataset.pass = enough ? 'yes' : 'no';

    if (enough && config.example) {
      example.hidden = false;
      example.replaceChildren(
        h('p', { class: 'builder-example__head' }, 'One way to write it'),
        h('blockquote', { class: 'builder-example__text' }, String(config.example)));
    }
    if (enough && config.compare) {
      const c = config.compare;
      const side = (label, x, kind) => h('figure', { class: `builder-compare__side builder-compare__side--${kind}` },
        h('figcaption', { class: 'builder-compare__label' }, label),
        h('p', { class: 'builder-compare__prompt' }, x.prompt),
        h('p', { class: 'builder-compare__reply' }, x.reply));
      compare.hidden = false;
      compare.replaceChildren(
        h('p', { class: 'builder-example__head' }, 'Same chatbot, two prompts'),
        h('div', { class: 'builder-compare__grid' }, side('A weak prompt', c.weak, 'weak'), side('A strong prompt', c.strong, 'strong')),
        h('p', { class: 'builder-compare__note' }, c.note || 'Sample replies written by the museum team to show the difference.'));
    }
    if (enough && !passed) {
      passed = true;
      ctx.complete({ success: true, score: met, total: rules.length });
    }
  });

  return () => {};
}
