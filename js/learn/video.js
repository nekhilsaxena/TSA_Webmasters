// Watch tab: a click-to-load facade (a drawn poster, so nothing loads from YouTube until the visitor
// presses play), "watch for" prompts, and a written summary that is always one tap away and takes over offline.
// Returns { pause, destroy } so the lesson can stop playback when the tab, step or room changes.
import { h } from '../shell.js';

// How long to wait for the player before the written summary takes over.
const LOAD_TIMEOUT = 12000;
// Said instead of the video when the visitor has no connection.
const OFFLINE = "You're offline, so here's what the video covers.";
const FAILED = "The video didn't load here, so here's what it covers.";

export function renderVideo(el, v, { uid }) {
  const id = encodeURIComponent(v.youtube || '');
  const start = Number(v.start) || 0;
  const end = Number(v.end) || 0;
  const watchUrl = `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ''}`;
  const minutes = v.minutes ? `${v.minutes} min` : '';
  let iframe = null;

  /* The facade: a poster in the wing color with the title, channel and length */
  const facade = h('button', { class: 'lx-vid__facade', type: 'button', 'aria-label': `Play the video ${v.title}${minutes ? `, ${minutes}` : ''}. It loads from YouTube.` },
    h('span', { class: 'lx-vid__poster', 'aria-hidden': 'true' }),
    h('span', { class: 'lx-vid__play', 'aria-hidden': 'true', html: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30"/><path d="M26 20v24l19-12z"/></svg>' }),
    h('span', { class: 'lx-vid__info', 'aria-hidden': 'true' },
      h('span', { class: 'lx-vid__title' }, v.title),
      h('span', { class: 'lx-vid__by' }, [v.channel, minutes].filter(Boolean).join(', '))));
  const frame = h('div', { class: 'lx-vid__frame' }, facade);

  /* The summary: always available, and the fallback */
  const note = h('p', { class: 'lx-vid__note', role: 'status' });
  const summary = h('div', { class: 'lx-vid__summary', id: `${uid}-summary`, hidden: true, 'data-read': '' },
    h('p', { class: 'lx-vid__sumhead' }, 'What the video covers'),
    h('p', {}, v.summary || ''),
    h('p', { class: 'lx-vid__transcript' }, 'Want every word? ',
      h('a', { href: watchUrl, target: '_blank', rel: 'noopener' }, 'Open the video on YouTube'),
      ' and choose Show transcript under the description.'));
  const toggle = h('button', { class: 'lx-link', type: 'button', 'aria-expanded': 'false', 'aria-controls': summary.id }, 'Read the summary instead');
  // One tap from the video to its summary, and one tap back.
  const showSummary = (on, why = '') => {
    if (on) pause();
    summary.hidden = !on;
    frame.hidden = on;
    toggle.setAttribute('aria-expanded', String(on));
    toggle.textContent = on ? 'Watch the video instead' : 'Read the summary instead';
    note.textContent = why;
  };
  toggle.addEventListener('click', () => showSummary(summary.hidden));

  // Nothing loads from YouTube until this click.
  facade.addEventListener('click', () => {
    if (navigator.onLine === false) { showSummary(true, OFFLINE); return; }
    const q = new URLSearchParams({ rel: '0', autoplay: '1', enablejsapi: '1', cc_load_policy: '1', cc_lang_pref: 'en' }); // captions on
    if (start) q.set('start', String(start));
    if (end) q.set('end', String(end));
    iframe = h('iframe', {
      class: 'lx-vid__iframe',
      src: `https://www.youtube-nocookie.com/embed/${id}?${q}`,
      title: `${v.title}, ${v.channel} (YouTube)`,
      allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
      referrerpolicy: 'strict-origin-when-cross-origin',
      allowfullscreen: true,
    });
    let loaded = false;
    const timer = setTimeout(() => { if (!loaded) showSummary(true, FAILED); }, LOAD_TIMEOUT);
    iframe.addEventListener('load', () => { loaded = true; clearTimeout(timer); });
    frame.replaceChildren(iframe);
    iframe.focus();
  });

  // What to notice, shown beside the video when the lesson names it.
  const watch = v.watchFor?.length
    ? h('aside', { class: 'lx-vid__watch', 'aria-label': 'Watch for' },
      h('p', { class: 'lx-vid__watchhead' }, 'Watch for'),
      h('ul', {}, v.watchFor.map((w) => h('li', { html: w }))))
    : null;

  el.append(h('div', { class: 'lx-vid' },
    h('div', { class: 'lx-vid__main' }, frame, summary, note,
      h('div', { class: 'lx-vid__bar' }, toggle,
        h('p', { class: 'lx-vid__credit' }, 'Video: ', h('a', { href: watchUrl, target: '_blank', rel: 'noopener' }, v.title), `, ${v.channel} (YouTube)`))),
    watch));

  if (navigator.onLine === false) showSummary(true, OFFLINE);

  /** Ask the player to pause (works because of enablejsapi=1); harmless if it isn't ready. */
  function pause() {
    try { iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*'); } catch {}
  }
  return {
    pause,
    destroy() { iframe?.remove(); iframe = null; },
  };
}
