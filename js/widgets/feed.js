// Feed (L.5 The feed): a tiny recommender. Item-item collaborative filtering over made-up students' ratings,
// blended with a tag match, plus an explore knob and a "filter bubble" autoplay that shows the feed narrowing.
import { h } from '../shell.js';

// Everything above the widget reads plain data and touches no DOM, so the same code runs in Node.
// The students are made up, so nothing is uploaded and no real taste is stored.
/* ---------- The model ---------- */
// Seeded, so a class sees the same students and the same feed on every visit.
export function rng(seed) { // mulberry32: the same seed always gives the same "other students"
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Made-up students: each has two favorite tags (from taste groups) and one they dislike, and rates `perStudent` videos 1 to 5. */
export function makeStudents(items, { seed = 7, count = 40, perStudent = 14, groups } = {}) {
  const r = rng(seed);
  const tags = [...new Set(items.flatMap((i) => i.tags))];
  const pairs = groups || [['science', 'gaming'], ['sports', 'music'], ['art', 'cooking'], ['science', 'cooking'], ['music', 'art'], ['gaming', 'sports']];
  return Array.from({ length: count }, () => {
    const fav = pairs[Math.floor(r() * pairs.length)];
    const others = tags.filter((t) => !fav.includes(t));
    const dislike = others[Math.floor(r() * others.length)];
    const order = items.map((it) => ({ it, k: r() })).sort((a, b) => a.k - b.k).slice(0, perStudent);
    const ratings = new Map();
    for (const { it } of order) {
      const likes = it.tags.filter((t) => fav.includes(t)).length;
      const hates = it.tags.includes(dislike) ? 1 : 0;
      const raw = 2.6 + 1.5 * likes - 1.6 * hates + (r() - 0.5) * 1.6;
      ratings.set(it.id, Math.max(1, Math.min(5, Math.round(raw))));
    }
    return ratings;
  });
}

/** Adjusted cosine similarity between every pair of items, over students who rated both (at least 3). */
export function similarities(items, students) {
  const means = students.map((s) => [...s.values()].reduce((a, b) => a + b, 0) / s.size);
  const sim = new Map(items.map((i) => [i.id, new Map()]));
  for (let a = 0; a < items.length; a++) {
    for (let b = a + 1; b < items.length; b++) {
      let num = 0; let da = 0; let db = 0; let n = 0;
      students.forEach((s, u) => {
        if (!s.has(items[a].id) || !s.has(items[b].id)) return;
        const x = s.get(items[a].id) - means[u]; const y = s.get(items[b].id) - means[u];
        num += x * y; da += x * x; db += y * y; n++;
      });
      const v = n >= 3 && da && db ? num / Math.sqrt(da * db) : 0;
      sim.get(items[a].id).set(items[b].id, v); sim.get(items[b].id).set(items[a].id, v);
    }
  }
  return sim;
}

// How much two tag lists overlap: 0 for nothing shared, 1 for the same tags.
const jaccard = (a, b) => { const s = new Set([...a, ...b]); return a.filter((t) => b.includes(t)).length / s.size; };

/** Score every unrated item. mine: Map<id, rating 1..5>. Returns items sorted best first, each with its reason. */
export function recommend(items, sim, mine, { content = 0.3, explore = 0 } = {}) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const rated = [...mine].map(([id, r]) => ({ it: byId.get(id), d: (r - 3) / 2 })); // love +1, okay 0, not for me -1
  const seenTags = new Set(rated.filter((x) => x.d > 0).flatMap((x) => x.it.tags)); // topics you loved
  return items.filter((j) => !mine.has(j.id)).map((j) => {
    let num = 0; let den = 0; let cNum = 0; let cDen = 0; let best = null;
    for (const { it, d } of rated) {
      const s = sim.get(it.id).get(j.id) || 0;
      if (s > 0.05) { num += s * d; den += s; if (d > 0 && (!best || s * d > best.s * best.d)) best = { it, s, d }; }
      const jac = jaccard(it.tags, j.tags);
      if (jac > 0) { cNum += jac * d; cDen += jac; }
    }
    const cf = den ? num / den : 0;
    const tag = cDen ? cNum / cDen : 0;
    const fresh = j.tags.filter((t) => !seenTags.has(t)).length / j.tags.length;
    const match = (1 - content) * cf + content * tag;
    return { item: j, cf, tag, fresh, match, score: (1 - explore) * match + explore * fresh, because: best };
  }).sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));
}

/** Autoplay: always watch the top pick and count it as liked. Returns the watched items in order. */
export function autoplay(items, sim, mine, opts, steps = 12) {
  const m = new Map(mine);
  const watched = [];
  for (let i = 0; i < steps; i++) {
    const top = recommend(items, sim, m, opts)[0];
    if (!top) break;
    watched.push(top.item);
    m.set(top.item.id, 5);
  }
  return watched;
}

/* ---------- The widget ---------- */
// The widget's own stylesheet, added once however many times the widget mounts.
function loadCss(name) {
  if (document.querySelector(`link[data-widget-css="${name}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: new URL(`../../css/widgets/${name}.css`, import.meta.url).href, 'data-widget-css': name }));
}
const RATINGS = [[5, 'Love it'], [3, "It's okay"], [1, 'Not for me']];
const sgn = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`;

export default function mount(el, config, ctx) {
  loadCss('feed');
  const items = config.items || [];
  const students = makeStudents(items, { seed: config.seed ?? 7, count: config.students ?? 40 });
  const sim = similarities(items, students);
  const toRate = (config.rateFirst || items.slice(0, 10).map((i) => i.id)).map((id) => items.find((i) => i.id === id)).filter(Boolean);
  const need = config.minRatings ?? 8;
  const mine = new Map();
  let explore = 0;
  let bubble = false;
  let finished = false;
  const totalRatings = students.reduce((a, s) => a + s.size, 0);

  const tagChip = (t) => h('span', { class: `feed-tag feed-tag--${t}` }, t);
  const status = h('p', { class: 'feed-status', role: 'status' });
  const recList = h('ol', { class: 'feed-recs' });
  const timeline = h('ol', { class: 'feed-timeline' });
  const bubbleNote = h('p', { class: 'feed-bubble-note' });

  const rows = toRate.map((it) => {
    const btns = RATINGS.map(([v, label]) => h('button', { class: 'feed-rate', type: 'button', 'aria-pressed': 'false', 'data-v': v, 'aria-label': `${label}: ${it.title}` }, label));
    btns.forEach((b) => b.addEventListener('click', () => {
      const v = Number(b.dataset.v);
      if (mine.get(it.id) === v) mine.delete(it.id); else mine.set(it.id, v);
      btns.forEach((x) => x.setAttribute('aria-pressed', String(mine.get(it.id) === Number(x.dataset.v))));
      update(true);
    }));
    return h('li', { class: 'feed-item' },
      h('div', { class: 'feed-item__text' }, h('p', { class: 'feed-item__title' }, it.title), h('p', { class: 'feed-item__tags' }, it.tags.map(tagChip))),
      h('div', { class: 'feed-item__rate', role: 'group', 'aria-label': `Rate ${it.title}` }, btns));
  });

  const exploreIn = h('input', { class: 'feed-range', type: 'range', id: 'feed-explore', min: 0, max: 100, step: 10, value: 0 });
  const exploreOut = h('output', { class: 'feed-explore', for: 'feed-explore' }, '0%');
  exploreIn.addEventListener('input', () => {
    explore = Number(exploreIn.value) / 100;
    exploreOut.textContent = `${exploreIn.value}%`;
    exploreIn.setAttribute('aria-valuetext', `${exploreIn.value}% variety`);
    exploreIn.style.setProperty('--fill', `${exploreIn.value}%`);
    update(false);
  });
  exploreIn.style.setProperty('--fill', '0%');
  const bubbleBtn = h('button', { class: 'btn btn--ghost', type: 'button', 'aria-pressed': 'false' }, 'Autoplay the top pick 8 times');
  bubbleBtn.addEventListener('click', () => { bubble = !bubble; bubbleBtn.setAttribute('aria-pressed', String(bubble)); update(false); });

  const out = h('div', { class: 'feed-out', hidden: true },
    h('section', { class: 'feed-panel' },
      h('h4', { class: 'feed-h' }, 'Up next for you'),
      h('p', { class: 'small' }, `Similarity comes from ${students.length} made-up students and their ${totalRatings} ratings. 1.00 means rated exactly alike.`),
      recList),
    h('section', { class: 'feed-panel' },
      h('h4', { class: 'feed-h' }, 'The filter bubble'),
      h('div', { class: 'feed-knob' }, h('label', { class: 'feed-label', for: 'feed-explore' }, 'Explore: add variety'), exploreOut),
      exploreIn,
      h('div', { class: 'feed-ends', 'aria-hidden': 'true' }, h('span', {}, 'Only top matches'), h('span', {}, 'Lots of new things')),
      bubbleBtn, timeline, bubbleNote));

  const root = h('div', { class: 'feed' },
    config.task ? h('p', { class: 'feed-task' }, config.task) : null,
    h('p', { class: 'small feed-madeup' }, config.madeUp || 'Every video here is made up.'),
    h('ol', { class: 'feed-items' }, rows),
    status, out);

  function update(fromRating) {
    const n = mine.size;
    out.hidden = n < 3;
    if (n < 3) { status.textContent = `Rate at least 3 videos to see recommendations. ${n} rated so far.`; return; }
    const recs = recommend(items, sim, mine, { content: config.contentWeight ?? 0.3, explore });
    recList.replaceChildren(...recs.slice(0, 5).map((r) => h('li', { class: 'feed-rec' },
      h('div', { class: 'feed-rec__head' }, h('p', { class: 'feed-item__title' }, r.item.title), h('span', { class: 'feed-rec__score', title: 'Match score' }, sgn(r.score))),
      h('p', { class: 'feed-item__tags' }, r.item.tags.map(tagChip)),
      h('p', { class: 'feed-rec__why' }, reason(r)))));
    if (fromRating) window.dispatchEvent(new CustomEvent('glassbox:train', { detail: { station: config.station, examples: n } }));
    timeline.hidden = !bubble; bubbleNote.hidden = !bubble;
    if (bubble) {
      const watched = autoplay(items, sim, mine, { content: config.contentWeight ?? 0.3, explore }, config.autoplay ?? 8);
      const loved = new Set([...mine].filter(([, v]) => v === 5).flatMap(([id]) => items.find((i) => i.id === id).tags));
      const inside = watched.filter((w) => w.tags.some((t) => loved.has(t))).length;
      const tags = new Set(watched.flatMap((w) => w.tags));
      const allTags = new Set(items.flatMap((i) => i.tags));
      timeline.replaceChildren(...watched.map((w, i) => h('li', { class: `feed-tl feed-tag--${w.tags[0]}`, 'data-inside': w.tags.some((t) => loved.has(t)) }, h('span', { class: 'feed-tl__n' }, String(i + 1)), h('span', { class: 'feed-tl__t' }, w.title), h('span', { class: 'feed-tl__tag' }, w.tags.join(', ')))));
      bubbleNote.textContent = (loved.size ? `${inside} of ${watched.length} autoplayed videos stayed inside topics you loved (${[...loved].join(', ')}). ` : 'Love at least one video to see the bubble form. ')
        + `They covered ${tags.size} of ${allTags.size} topics. `
        + (explore ? `With ${Math.round(explore * 100)}% explore, topics you haven't tried get a boost.` : 'Each pick counts as a like, so the next pick leans the same way. Turn up Explore and compare.');
    }
    const left = need - n;
    status.textContent = left > 0 ? `${n} rated. Rate ${left} more to finish, and watch the list change each time.`
      : bubble ? 'Compare the reel with Explore at 0% and at 70%.' : `${n} rated. Now try autoplay.`;
    if (!finished && n >= need && bubble) { finished = true; ctx.complete({ success: true }); }
  }

  function reason(r) {
    if (explore && r.fresh > 0 && explore * r.fresh > (1 - explore) * r.match) return `Something new: you haven't loved anything tagged ${r.item.tags.filter((t) => ![...mine].some(([id, v]) => v === 5 && items.find((i) => i.id === id).tags.includes(t))).join(' or ')} yet.`;
    if (r.because) return `Because you liked "${r.because.it.title}". Students rated them alike: similarity ${r.because.s.toFixed(2)}.`;
    if (r.tag > 0) return 'Shares a topic with videos you liked.';
    return 'Little in common with your ratings. It fills the list.';
  }

  update(false);
  el.replaceChildren(root);
  return () => {};
}
