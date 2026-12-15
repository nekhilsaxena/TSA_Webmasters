// Wing capstone: one make-and-reflect task per wing, from museum.json wings[].capstone:
// { title, task, link?: { href, label }, levels?: [], fields: [{ id, label, type: 'text' | 'textarea' | 'step', placeholder }] }
// A 'step' field is a short text plus a level picked from `levels` (the AI-use light).
// The finished capstone is saved as a notebook note with a fixed prefix, so it travels in save codes
// and the certificate can find it without new storage.
import { h, toast } from '../shell.js';
import * as P from '../progress.js';

const MAX = 110; // per field, so the whole note fits the notebook's 400-character limit
const prefix = (wing) => `Capstone, Wing ${wing.numeral}: `;

export function capstoneText(wing) {
  const note = [...P.notes()].reverse().find((n) => n.text.startsWith(prefix(wing)));
  return note ? note.text.slice(prefix(wing).length) : '';
}

export function capstoneSection(wing) {
  const c = wing.capstone;
  if (!c) return null;
  const inputs = c.fields.map((f) => {
    const id = `cap-${wing.n}-${f.id}`;
    const text = f.type === 'textarea'
      ? h('textarea', { id, class: 'input', rows: 3, maxlength: MAX, placeholder: f.placeholder || '' })
      : h('input', { id, class: 'input', type: 'text', maxlength: MAX, placeholder: f.placeholder || '', autocomplete: 'off' });
    const level = f.type === 'step'
      ? h('select', { class: 'input', 'aria-label': `${f.label}: how much AI` }, (c.levels || []).map((l) => h('option', { value: l }, l)))
      : null;
    return { f, text, level, el: h('div', { class: 'cap-field' }, h('label', { for: id }, f.label), h('div', { class: 'cap-field__row' }, text, level)) };
  });
  const msg = h('p', { class: 'small', role: 'status' });
  const savedText = h('blockquote', { class: 'cap-saved__text' });
  const saved = h('div', { class: 'cap-saved' }, h('p', { class: 'small' }, 'Your latest saved version'), savedText);
  const show = () => { const t = capstoneText(wing); saved.hidden = !t; savedText.textContent = t; };
  const form = h('form', { class: 'cap-form', novalidate: true }, inputs.map((i) => i.el),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn btn--wing', type: 'submit' }, 'Save my capstone'), msg));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const empty = inputs.find((i) => i.text.value.trim().split(/\s+/).filter(Boolean).length < 2);
    if (empty) { msg.textContent = `Add a few words for "${empty.f.label}".`; empty.text.focus(); return; }
    const body = inputs.map((i) => `${i.f.label}: ${i.text.value.trim().replace(/\.$/, '')}${i.level ? ` (${i.level.value})` : ''}.`).join(' ');
    P.addNote(prefix(wing) + body);
    msg.textContent = '';
    show();
    toast('Saved to your notebook and your certificate.');
    window.dispatchEvent(new CustomEvent('glassbox:capstone', { detail: { wing: wing.n } }));
  });
  show();
  return h('section', { class: 'wrap section cap', 'aria-labelledby': `cap-${wing.n}` },
    h('h2', { class: 'subhead', id: `cap-${wing.n}` }, c.title),
    h('p', { class: 'lede' }, c.task),
    c.link ? h('p', {}, h('a', { href: c.link.href }, c.link.label)) : null,
    form, saved);
}
