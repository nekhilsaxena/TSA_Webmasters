// teach the same idea four different ways
import { h } from '../shell.js';
import { renderArticle } from './article.js?v=20261217-3'; // keep the lesson version in step with panel.js
import { renderVideo } from './video.js?v=20261217-3';
import { renderComic } from './comic.js?v=20261217-3';
import { renderDocent } from './docent.js?v=20261217-3';

const TAB_KEY = 'glassbox.learnTab';

const ICONS = {
  read: '<svg viewBox="0 0 24 24"><path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5v13"/></svg>',
  watch: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z" class="lx-fill"/></svg>',
  ask: '<svg viewBox="0 0 24 24"><path d="M4 5h16v10H10l-4 4v-4H4z"/><path d="M10.5 8.5a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.7.6-.7 1.1" /><circle cx="12" cy="12.9" r=".5" class="lx-fill"/></svg>',
  comic: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="18" height="8" rx="1"/></svg>',
};

const FORMATS = [
  { id: 'read', label: 'Read', key: 'article', meta: (x) => (x.minutes ? `${x.minutes} min` : ''), render: renderArticle },
  { id: 'watch', label: 'Watch', key: 'video', meta: (x) => (x.minutes ? `${x.minutes} min` : ''), render: renderVideo },
  { id: 'comic', label: 'Comic', key: 'comic', meta: (x) => (x.panels?.length ? `${x.panels.length} panels` : ''), render: renderComic },
  { id: 'ask', label: 'Ask', key: 'docent', meta: () => 'Tutor', render: renderDocent },
];

function loadCSS() {
  if (document.querySelector('link[data-learn-css]')) return;
  const href = new URL('../../css/learn.css?v=20261217-3', import.meta.url).href;
  document.head.append(h('link', { rel: 'stylesheet', href, 'data-learn-css': '' }));
}

function savedTab() {
  try { return localStorage.getItem(TAB_KEY); } catch { return null; }
}

export function renderLesson(el, lesson, { wing = 1, calm = false } = {}) {
  loadCSS();
  const room = lesson.id;
  const uid = `lx-${String(room).replace(/\W/g, '-')}`;
  const formats = FORMATS.filter((f) => lesson[f.key]);
  if (!formats.length) return null;

  const tabs = formats.map((f) => h('button', {
    class: 'lx-tab', type: 'button', role: 'tab', id: `${uid}-tab-${f.id}`,
    'aria-controls': `${uid}-pane-${f.id}`, 'aria-selected': 'false', tabindex: '-1', 'data-format': f.id,
  },
  h('span', { class: 'lx-tab__icon', 'aria-hidden': 'true', html: ICONS[f.id] }),
  h('span', { class: 'lx-tab__label' }, f.label),
  f.meta(lesson[f.key]) ? h('span', { class: 'lx-tab__meta' }, f.meta(lesson[f.key])) : null));

  const panes = formats.map((f) => h('div', {
    class: `lx-pane lx-pane--${f.id}`, role: 'tabpanel', id: `${uid}-pane-${f.id}`,
    'aria-labelledby': `${uid}-tab-${f.id}`, tabindex: '0', hidden: true,
  }));

  const list = h('div', { class: 'lx-tabs', role: 'tablist', 'aria-label': 'Ways to learn this idea' }, tabs);
  const root = h('div', { class: 'lx', 'data-wing': wing }, list, h('div', { class: 'lx-leaf' }, panes));
  el.append(root);

  // wait until you open a tab to build it
  const built = new Set();
  const views = {}; // save each tab's pause and cleanup functions
  let at = -1;

  // pause the old tab before showing the next one
  function select(i, { focus = false, remember = true } = {}) {
    if (i === at) { if (focus) tabs[i].focus(); return; }
    if (at >= 0) views[formats[at].id]?.pause?.();
    at = i;
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(j === i));
      t.tabIndex = j === i ? 0 : -1;
    });
    panes.forEach((p, j) => { p.hidden = j !== i; });
    const f = formats[i];
    if (!built.has(f.id)) {
      built.add(f.id);
      try {
        views[f.id] = f.render(panes[i], lesson[f.key], { wing, calm, uid: `${uid}-${f.id}`, room }) || null;
      } catch (err) {
        console.error(err);
        panes[i].replaceChildren(h('p', { class: 'lx-empty' }, 'This part of the lesson didn\'t load. Try another tab.'));
      }
    }
    if (focus) tabs[i].focus();
    if (remember) { try { localStorage.setItem(TAB_KEY, f.id); } catch {} }
    window.dispatchEvent(new CustomEvent('glassbox:learn', { detail: { room, format: f.id } }));
  }

  // support arrow keys, Home and End like regular tabs
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (to == null) return;
      e.preventDefault();
      select(to, { focus: true });
    });
  });

  // go back to the last tab if it's available
  const start = Math.max(0, formats.findIndex((f) => f.id === savedTab()));
  select(start, { remember: false });
  // only call methods a view actually has
  const each = (fn) => Object.values(views).forEach((v) => { try { v?.[fn]?.(); } catch {} });
  return {
    select: (id) => select(Math.max(0, formats.findIndex((f) => f.id === id))),
    pause: () => each('pause'),     // pause when you leave the lesson
    destroy: () => each('destroy'), // clean up when the room closes
  };
}
