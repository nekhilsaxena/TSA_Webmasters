// Case file: evidence on a desk. Open each item to inspect it, flag the suspicious ones, then close the case.
import { h } from '../shell.js';

// Each kind of evidence, in the words shown on the card.
const KIND_NAMES = { quote: 'Quote', citation: 'Citation', post: 'Social post', image: 'Photo', chat: 'Chat', text: 'Document' };

// A desk of evidence: open each item, flag the doubtful ones, close the case.
export default function mount(el, config, ctx) {
  const flagLabel = config.flagLabel || 'Flag';
  const items = (config.items || []).map((it) => ({ ...it, kind: KIND_NAMES[it.kind] ? it.kind : 'text', flagged: false, opened: false }));
  let closed = false;
  let current = null;

  const tally = h('p', { class: 'small casefile-tally', role: 'status' });
  const closeBtn = h('button', { class: 'btn btn--wing', type: 'button' }, 'Close the case');
  const results = h('div', { class: 'casefile-results', hidden: true });

  /* Desk */
  const desk = h('ul', { class: 'casefile-desk' });
  items.forEach((it, i) => {
    it.flagBtn = h('button', { class: 'casefile-flag', type: 'button', 'aria-pressed': 'false' });
    it.flagBtn.addEventListener('click', () => toggle(it));
    it.openBtn = h('button', { class: 'casefile-open', type: 'button', 'aria-label': `Open ${KIND_NAMES[it.kind].toLowerCase()}: ${it.title || ''}` }, render(it, false));
    it.openBtn.addEventListener('click', () => open(it));
    it.verdict = h('p', { class: 'casefile-verdict', hidden: true });
    it.card = h('li', { class: `casefile-item casefile-item--${it.kind}`, style: { '--tilt': `${[-1.2, 0.8, -0.4, 1.1, -0.9, 0.5][i % 6]}deg` } },
      h('span', { class: 'casefile-stamp', 'aria-hidden': 'true' }, flagLabel), it.openBtn, h('div', { class: 'casefile-item__foot' }, it.flagBtn), it.verdict);
    desk.append(it.card);
  });

  /* Inspect dialog */
  const dlgBody = h('div', { class: 'casefile-dialog__body' });
  const dlgFlag = h('button', { class: 'casefile-flag casefile-flag--big', type: 'button', 'aria-pressed': 'false' });
  const dlgClose = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Back to the desk');
  const dlgTitle = h('h3', { class: 'casefile-dialog__kind', id: `casefile-dlg-${Math.random().toString(36).slice(2, 8)}` });
  const dlgWhy = h('p', { class: 'casefile-dialog__why', hidden: true });
  const dialog = h('dialog', { class: 'casefile-dialog', 'aria-labelledby': dlgTitle.id },
    h('div', { class: 'casefile-dialog__head' }, dlgTitle, dlgClose), dlgBody, dlgWhy, h('div', { class: 'casefile-dialog__foot' }, dlgFlag));
  dlgClose.addEventListener('click', () => dialog.close());
  dlgFlag.addEventListener('click', () => current && toggle(current));
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { current?.openBtn.focus(); current = null; });

  // Inspect one item in a dialog. After the case closes, the same dialog shows the truth.
  function open(it) {
    current = it;
    it.opened = true;
    it.card.dataset.opened = '';
    dlgTitle.textContent = KIND_NAMES[it.kind];
    dlgBody.replaceChildren(h('div', { class: `casefile-item casefile-item--${it.kind} casefile-item--full` }, render(it, true)));
    dlgWhy.hidden = !closed;
    dlgWhy.textContent = closed ? truth(it) : '';
    dlgFlag.hidden = closed;
    paint();
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    dlgClose.focus();
  }

  function toggle(it) {
    if (closed) return;
    it.flagged = !it.flagged;
    paint();
  }

  // Keep the flag buttons, the stamps and the tally in step with the items.
  function paint() {
    items.forEach((it) => {
      it.flagBtn.setAttribute('aria-pressed', String(it.flagged));
      it.flagBtn.textContent = it.flagged ? `Flagged: ${flagLabel.toLowerCase()}` : `Flag as ${flagLabel.toLowerCase()}`;
      it.card.toggleAttribute('data-flagged', it.flagged);
    });
    if (current) {
      dlgFlag.setAttribute('aria-pressed', String(current.flagged));
      dlgFlag.textContent = current.flagged ? `Flagged: ${flagLabel.toLowerCase()}. Tap to unflag` : `Flag as ${flagLabel.toLowerCase()}`;
    }
    const f = items.filter((x) => x.flagged).length;
    const o = items.filter((x) => x.opened).length;
    tally.textContent = closed ? '' : `${f} flagged. ${o} of ${items.length} opened.`;
  }

  // What this item really is, and whether the call was right.
  function truth(it) {
    const label = it.flag ? flagLabel.toLowerCase() : (config.okLabel || `not ${flagLabel.toLowerCase()}`);
    return `${it.flagged === !!it.flag ? 'Right call.' : 'Missed.'} This one is ${label}. ${it.why || ''}`;
  }

  closeBtn.addEventListener('click', () => {
    if (closed) return;
    closed = true;
    let score = 0;
    const rows = items.map((it) => {
      const right = it.flagged === !!it.flag;
      if (right) score++;
      it.card.dataset.result = right ? 'right' : 'wrong';
      it.flagBtn.disabled = true;
      it.verdict.hidden = false;
      it.verdict.textContent = right ? 'Right call' : 'Missed';
      return h('li', { class: 'casefile-result', 'data-result': right ? 'right' : 'wrong' },
        h('p', { class: 'casefile-result__head' }, h('span', { class: 'casefile-result__mark' }, right ? 'Right call' : 'Missed'), h('span', {}, it.title || KIND_NAMES[it.kind])),
        h('p', { class: 'casefile-result__why' }, truth(it).replace(/^(Right call|Missed)\. /, '')));
    });
    const again = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Reopen the case');
    again.addEventListener('click', reopen);
    results.replaceChildren(h('p', { class: 'casefile-score', tabindex: '-1' }, `Case closed: ${score} of ${items.length} right.`),
      h('ul', { class: 'casefile-results__list' }, rows), again);
    results.hidden = false;
    closeBtn.hidden = true;
    root.dataset.closed = '';
    paint();
    results.firstChild.focus({ preventScroll: true });
    ctx.complete({ success: true, score, total: items.length });
  });

  function reopen() {
    closed = false;
    delete root.dataset.closed;
    results.hidden = true;
    closeBtn.hidden = false;
    items.forEach((it) => { it.flagged = false; it.flagBtn.disabled = false; it.verdict.hidden = true; delete it.card.dataset.result; });
    paint();
    items[0]?.openBtn.focus();
  }

  const root = h('div', { class: 'casefile' },
    config.task ? h('p', { class: 'casefile-task' }, config.task) : null,
    h('p', { class: 'small casefile-how' }, 'Open an item to look closer.'),
    desk,
    h('div', { class: 'casefile-actions' }, closeBtn, tally),
    results, dialog);
  paint();
  el.replaceChildren(root);
  return () => { if (dialog.open) dialog.close(); };
}

/** Each kind of evidence gets its own look. full=false is the desk preview. */
function render(it, full) {
  const body = h('p', { class: 'casefile-body' }, it.body || '');
  const meta = it.meta ? h('p', { class: 'casefile-meta' }, it.meta) : null;
  const img = it.image ? h('img', { class: 'casefile-img', src: it.image, alt: it.alt || it.title || '', onerror: (e) => e.target.replaceWith(h('span', { class: 'casefile-img casefile-img--missing' })) }) : null;
  const wrap = (...kids) => h('span', { class: `casefile-face${full ? ' is-full' : ''}` }, ...kids);
  switch (it.kind) {
    case 'quote':
      return wrap(h('span', { class: 'casefile-quote-mark', 'aria-hidden': 'true' }, '“'), body, h('p', { class: 'casefile-title' }, it.title || ''), meta);
    case 'citation':
      return wrap(h('p', { class: 'casefile-title' }, it.title || ''), body, meta);
    case 'post':
      return wrap(h('span', { class: 'casefile-post-head' },
        h('span', { class: 'casefile-avatar', 'aria-hidden': 'true' }, (it.title || '?').replace(/^@/, '').charAt(0).toUpperCase()),
        h('span', {}, h('span', { class: 'casefile-title' }, it.title || ''), meta)), body, img);
    case 'chat':
      return wrap(h('p', { class: 'casefile-title' }, it.title || ''), h('span', { class: 'casefile-bubble' }, body), meta);
    case 'image':
      return wrap(h('span', { class: 'casefile-photo' }, img || h('span', { class: 'casefile-img casefile-img--missing' })), h('p', { class: 'casefile-title' }, it.title || ''), body, meta);
    default:
      return wrap(h('p', { class: 'casefile-title' }, it.title || ''), body, meta);
  }
}
