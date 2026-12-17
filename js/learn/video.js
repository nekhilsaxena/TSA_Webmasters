// show a poster until someone chooses to play
import { h } from '../shell.js';

// give the video time to start before switching to text
const LOAD_TIMEOUT = 12000;
// explain what happened if you're offline
const OFFLINE = "You're offline, so here's what the video covers.";
const FAILED = "The video didn't load here, so here's what it covers.";

export function renderVideo(el, v, { uid }) {
  const id = encodeURIComponent(v.youtube || '');
  const start = Number(v.start) || 0;
  const end = Number(v.end) || 0;
  const watchUrl = `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ''}`;
  const minutes = v.minutes ? `${v.minutes} min` : '';
  let iframe = null;

  /* match the poster to the wing */
  const facade = h('button', { class: 'lx-vid__facade', type: 'button', 'aria-label': `Play the video ${v.title}${minutes ? `, ${minutes}` : ''}. It loads from YouTube.` },
    h('span', { class: 'lx-vid__poster', 'aria-hidden': 'true' }),
    h('span', { class: 'lx-vid__play', 'aria-hidden': 'true', html: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30"/><path d="M26 20v24l19-12z"/></svg>' }),
    h('span', { class: 'lx-vid__info', 'aria-hidden': 'true' },
      h('span', { class: 'lx-vid__title' }, v.title),
      h('span', { class: 'lx-vid__by' }, [v.channel, minutes].filter(Boolean).join(', '))));
  const frame = h('div', { class: 'lx-vid__frame' }, facade);

  /* keep the written version handy even if the video works */
  const note = h('p', { class: 'lx-vid__note', role: 'status' });
  const summary = h('div', { class: 'lx-vid__summary', id: `${uid}-summary`, hidden: true, 'data-read': '' },
    h('p', { class: 'lx-vid__sumhead' }, 'What the video covers'),
    h('p', {}, v.summary || ''),
    h('p', { class: 'lx-vid__transcript' }, 'Want every word? ',
      h('a', { href: watchUrl, target: '_blank', rel: 'noopener' }, 'Open the video on YouTube'),
      ' and choose Show transcript under the description.'));
  const toggle = h('button', { class: 'lx-link', type: 'button', 'aria-expanded': 'false', 'aria-controls': summary.id }, 'Read the summary instead');
  // switch between the summary and the player
  const showSummary = (on, why = '') => {
    if (on) pause();
    summary.hidden = !on;
    frame.hidden = on;
    toggle.setAttribute('aria-expanded', String(on));
    toggle.textContent = on ? 'Watch the video instead' : 'Read the summary instead';
    note.textContent = why;
  };
  toggle.addEventListener('click', () => showSummary(summary.hidden));

  // wait for a click before contacting YouTube
  facade.addEventListener('click', () => {
    if (navigator.onLine === false) { showSummary(true, OFFLINE); return; }
    const q = new URLSearchParams({ rel: '0', autoplay: '1', enablejsapi: '1', cc_load_policy: '1', cc_lang_pref: 'en' }); // start with captions on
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

  // give the viewer something to look for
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

  /** enablejsapi lets us pause the player from here */
  function pause() {
    try { iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*'); } catch {}
  }
  return {
    pause,
    destroy() { iframe?.remove(); iframe = null; },
  };
}
