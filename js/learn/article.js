// Read tab: an illustrated article. Sections with figures, key terms as tappable definitions,
// "Go deeper" as a disclosure, and Read aloud through the shell's speak(). Returns { pause, destroy }.
import { h, speak, isCalm } from '../shell.js';

const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, '');
const pct = (v) => `${Math.round(Math.max(0, Math.min(1, Number(v) || 0)) * 100)}%`;
let openTerm = null; // only one definition open at a time

export function renderArticle(el, art, { calm, uid }) {
  const terms = (art.terms || []).filter((t) => t && t.term && t.def);
  const used = new Set();
  let n = 0;
  const termCtx = { terms, used, next: () => `${uid}-def-${++n}` };

  const read = h('button', { class: 'lx-read', type: 'button', 'aria-pressed': 'false' },
    h('span', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 16 16"><path d="M2 6h2.5L8 3v10L4.5 10H2z" fill="currentColor"/><path d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.3 6.3 0 0 1 0 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>' }),
    h('span', { class: 'lx-read__text' }, 'Read aloud'));
  if (!('speechSynthesis' in window)) read.hidden = true;
  read.addEventListener('click', () => {
    if (read.getAttribute('aria-pressed') === 'true') { speechSynthesis.cancel(); stopped(); return; }
    read.setAttribute('aria-pressed', 'true');
    read.querySelector('.lx-read__text').textContent = 'Stop reading';
    if (!speak(spoken(art), { onend: stopped })) stopped();
  });
  function stopped() {
    read.setAttribute('aria-pressed', 'false');
    read.querySelector('.lx-read__text').textContent = 'Read aloud';
  }

  const head = h('header', { class: 'lx-art__head' },
    h('div', {},
      h('h3', { class: 'lx-art__title' }, art.title),
      art.minutes ? h('p', { class: 'lx-art__meta' }, `${art.minutes} minute read`) : null),
    read);

  const sections = (art.sections || []).map((s) => section(s, termCtx, calm, 'h4'));
  const deeper = art.deeper?.length
    ? h('details', { class: 'lx-deeper' },
      h('summary', {}, h('span', { class: 'lx-deeper__label' }, 'Go deeper'), h('span', { class: 'lx-deeper__hint' }, 'Optional, for the curious')),
      h('div', { class: 'lx-deeper__body' }, art.deeper.map((s) => section(s, termCtx, calm, 'h5'))))
    : null;

  // Every key term, listed once at the end, so terms that only appear inside Go deeper are still easy to find.
  const glossary = terms.length
    ? h('aside', { class: 'lx-gloss', 'aria-labelledby': `${uid}-gloss` },
      h('p', { class: 'lx-gloss__head', id: `${uid}-gloss` }, 'Key terms'),
      h('dl', { class: 'lx-gloss__list' }, terms.map((t) => h('div', { class: 'lx-gloss__item' }, h('dt', {}, t.term), h('dd', {}, t.def)))))
    : null;

  el.append(h('article', { class: 'lx-art' }, head, h('div', { class: 'lx-art__body', 'data-read': '' }, sections), deeper, glossary));
  watchBars(el, calm);
  const pause = () => {
    if (read.getAttribute('aria-pressed') !== 'true') return;
    speechSynthesis.cancel();
    stopped();
  };
  return { pause, destroy: pause };
}

function spoken(art) {
  const parts = [art.title];
  for (const s of art.sections || []) {
    parts.push(s.heading, ...(s.body || []).map(strip));
    if (s.figure?.type === 'callout') parts.push(strip(s.figure.text));
  }
  return parts.filter(Boolean).join('. ').replace(/([.!?])\./g, '$1');
}

function section(s, termCtx, calm, tag) {
  const paras = (s.body || []).map((p) => {
    const el = h('p', { html: p });
    wrapTerms(el, termCtx);
    return el;
  });
  return h('section', { class: 'lx-sec' },
    s.heading ? h(tag, { class: 'lx-sec__head' }, s.heading) : null,
    paras,
    s.figure ? figure(s.figure, calm) : null);
}

/* ---------- Key terms: the first match of each, in the core or in Go deeper (whichever comes first),
   becomes a button with a small definition. Core sections are wrapped before deeper ones. ---------- */

function wrapTerms(p, { terms, used, next }) {
  for (const t of terms) {
    const key = t.term.toLowerCase();
    if (used.has(key)) continue;
    const re = new RegExp(`\\b${t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:e?s)?\\b`, 'i');
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.parentElement.closest('a, button, .lx-term-wrap') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let node;
    while ((node = walker.nextNode())) {
      const m = re.exec(node.data);
      if (!m) continue;
      const after = node.splitText(m.index);
      after.data = after.data.slice(m[0].length);
      const wrap = termButton(m[0], t, next());
      after.parentNode.insertBefore(wrap, after);
      // Keep trailing punctuation with the term, or a comma can wrap onto the next line by itself.
      const punct = /^[,.;:!?)’'"]+/.exec(after.data);
      if (punct) { wrap.append(punct[0]); after.data = after.data.slice(punct[0].length); }
      used.add(key);
      break;
    }
  }
}

function termButton(text, t, id) {
  const pop = h('span', { class: 'lx-pop', id, role: 'note', hidden: true },
    h('span', { class: 'lx-pop__term' }, t.term), ' ', h('span', { class: 'lx-pop__def' }, t.def));
  const btn = h('button', { class: 'lx-term', type: 'button', 'aria-expanded': 'false', 'aria-controls': id }, text,
    h('span', { class: 'lx-sr' }, ', key term'));
  const wrap = h('span', { class: 'lx-term-wrap' }, btn, pop);
  const close = (refocus) => {
    pop.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    if (openTerm === close) openTerm = null;
    if (refocus) btn.focus();
  };
  const outside = (e) => { if (!wrap.contains(e.target)) close(false); };
  btn.addEventListener('click', () => {
    if (!pop.hidden) { close(false); return; }
    openTerm?.(false);
    pop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    place(pop, wrap);
    openTerm = close;
    document.addEventListener('pointerdown', outside, true);
  });
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); e.stopPropagation(); close(true); }
  });
  return wrap;
}

/** Keep the definition inside the reading leaf. */
function place(pop, wrap) {
  pop.style.left = '0px';
  const leaf = wrap.closest('.lx-leaf') || document.body;
  const box = leaf.getBoundingClientRect();
  const r = pop.getBoundingClientRect();
  let shift = 0;
  if (r.right > box.right - 8) shift = box.right - 8 - r.right;
  if (r.left + shift < box.left + 8) shift = box.left + 8 - r.left;
  pop.style.left = `${shift}px`;
}

/* ---------- Figures ---------- */

function figure(f, calm) {
  const cap = (text) => (text ? h('figcaption', { class: 'lx-fig__cap' }, text) : null);
  switch (f.type) {
    case 'steps':
      return h('figure', { class: 'lx-fig lx-steps' }, cap(f.label),
        h('ol', { class: 'lx-steps__list' }, (f.items || []).map((it, i) => h('li', { class: 'lx-steps__item' },
          h('span', { class: 'lx-steps__n', 'aria-hidden': 'true' }, String(i + 1)), h('span', { class: 'lx-steps__text', html: it })))));
    case 'bars': {
      const bars = f.bars || [];
      const top = Math.max(...bars.map((b) => Number(b.value) || 0));
      return h('figure', { class: 'lx-fig lx-bars', 'data-shown': calm || isCalm() ? '' : null }, cap(f.label),
        h('ul', { class: 'lx-bars__list', role: 'list' }, bars.map((b, i) => h('li', {
          class: 'lx-bar', 'data-top': (Number(b.value) || 0) === top ? '' : null,
          style: `--v: ${Math.max(0, Math.min(1, Number(b.value) || 0))}; --i: ${i}`,
        },
        h('span', { class: 'lx-bar__label' }, b.label),
        h('span', { class: 'lx-bar__track', 'aria-hidden': 'true' }, h('span', { class: 'lx-bar__fill' })),
        h('span', { class: 'lx-bar__val' }, pct(b.value))))));
    }
    case 'compare': {
      const col = (c, side) => h('div', { class: `lx-compare__col lx-compare__col--${side}` },
        h('p', { class: 'lx-compare__title' }, c?.title || ''),
        h('ul', { class: 'lx-compare__points' }, (c?.points || []).map((p) => h('li', { html: p }))));
      return h('figure', { class: 'lx-fig lx-compare' }, cap(f.label), h('div', { class: 'lx-compare__grid' }, col(f.left, 'left'), col(f.right, 'right')));
    }
    case 'flow': {
      const nodes = f.nodes || [];
      return h('figure', { class: 'lx-fig lx-flow' }, cap(f.label),
        h('ol', { class: 'lx-flow__list', 'data-n': nodes.length }, nodes.map((node, i) => h('li', { class: 'lx-flow__node' },
          h('span', { class: 'lx-flow__box', html: node }),
          i < nodes.length - 1 ? h('span', { class: 'lx-flow__arrow', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M3 12h16M13 6l6 6-6 6"/></svg>' }) : null))));
    }
    case 'callout':
      return h('figure', { class: 'lx-fig lx-callout' }, h('blockquote', {}, h('p', { html: f.text || '' })), cap(f.label));
    case 'example':
      return h('figure', { class: 'lx-fig lx-chat' }, cap(f.label),
        h('div', { class: 'lx-chat__row lx-chat__row--you' },
          h('p', { class: 'lx-chat__who' }, 'You'),
          h('p', { class: 'lx-chat__bubble lx-chat__bubble--you', html: f.prompt || '' })),
        h('div', { class: 'lx-chat__row lx-chat__row--bot' },
          h('span', { class: 'lx-chat__avatar', 'aria-hidden': 'true', html: '<svg viewBox="0 0 32 32"><path d="M16 7V3.5" class="lx-chat__wire"/><circle cx="16" cy="3" r="2" class="lx-chat__dot"/><rect x="4" y="7" width="24" height="20" rx="6" class="lx-chat__head"/><rect x="7.5" y="10.5" width="17" height="13" rx="3.5" class="lx-chat__screen"/><path d="M11 16q1.6-2.2 3.2 0M17.8 16q1.6-2.2 3.2 0M13 19.3q3 2.2 6 0" class="lx-chat__glow"/></svg>' }),
          h('div', { class: 'lx-chat__stack' },
            h('p', { class: 'lx-chat__who' }, 'Chatbot'),
            h('p', { class: 'lx-chat__bubble lx-chat__bubble--bot', html: f.response || '' }))),
        f.note ? h('p', { class: 'lx-chat__note', html: f.note }) : null);
    default:
      return null;
  }
}

/** Bars grow once, the first time they scroll into view (skipped in calm mode). */
function watchBars(el, calm) {
  const figs = el.querySelectorAll('.lx-bars:not([data-shown])');
  if (!figs.length) return;
  if (calm || isCalm() || !('IntersectionObserver' in window)) { figs.forEach((f) => f.setAttribute('data-shown', '')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.setAttribute('data-shown', ''); io.unobserve(e.target); }
  }, { threshold: 0.35 });
  figs.forEach((f) => io.observe(f));
}
