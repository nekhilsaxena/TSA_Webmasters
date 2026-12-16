// The Expedition's interactive beats: the question, tapping tiles, reading the star map, aiming the
// beam, the temperature lever and the timed "spot the made-up claim". Each returns { done, stop }.
// A wrong pick in the trap is a near miss, never a fail.
import { h } from '../shell.js';
import { gild, crack, play, EASE } from '../motion.js';

const pct = (p) => `${Math.round(p * 100)}%`;
/** Chances for the candidate first words at a temperature (softmax over hand-set scores). */
export function chances(words, logits, temp) {
  const t = Math.max(0.05, temp), e = logits.map((l) => Math.exp(l / t)), s = e.reduce((a, b) => a + b, 0);
  return words.map((word, i) => ({ word, p: e[i] / s }));
}

export function runBeat(name, ctx) {
  const { el, status } = ctx;
  el.replaceChildren();
  el.hidden = false;
  const say = (text) => { status.textContent = text; };
  const finish = () => { el.hidden = true; el.replaceChildren(); say(''); ctx.props.bindLever?.(null); };
  let resolve;
  const done = new Promise((r) => { resolve = r; });
  const chips = (items, label, on) => h('div', { class: 'film-beat__chips', role: 'group', 'aria-label': label },
    items.map((t, i) => h('button', { class: 'film-chip', type: 'button', onclick: (e) => on(i, e.currentTarget), onfocus: ctx.hover ? () => ctx.hover(i) : null, onmouseenter: ctx.hover ? () => ctx.hover(i) : null }, t)));

  const BEATS = {
    question() {
      const input = h('input', { class: 'film-beat__input', type: 'text', maxlength: '90', placeholder: ctx.fallback, 'aria-label': 'Your question', autocomplete: 'off', enterkeyhint: 'go' });
      const form = h('form', { class: 'film-beat__form', onsubmit: (e) => { e.preventDefault(); ctx.setQuestion(input.value.trim() || ctx.fallback); finish(); resolve(); } },
        h('label', { class: 'film-beat__label', for: 'film-q' }, 'Your question'), input,
        h('button', { class: 'btn btn--small', type: 'submit' }, 'Carve it'));
      input.id = 'film-q';
      el.append(form);
      setTimeout(() => input.focus({ preventScroll: true }), 50);
    },
    tiles() {
      const tiles = ctx.props.tiles;
      el.append(h('p', { class: 'film-beat__label' }, 'Tap a tile to read its number'),
        chips(tiles.map((t) => t.text), 'Tokens', (i) => {
          tiles.forEach((t, j) => { t.face.emissiveIntensity = j === i ? 0.9 : 0.15; });
          ctx.score.cue('stamp');
          say(`"${tiles[i].text}" is token ${tiles[i].id}.`);
        }));
    },
    stars() {
      const tiles = ctx.props.tiles;
      const show = (i) => {
        const t = tiles[i];
        ctx.props.showStar(t);
        say(t.star.known ? `Near "${t.text}": ${ctx.props.neighbours(t).join(', ')}.` : `"${t.text}" is not on this sketch, so it sits by its letters. Near it: ${ctx.props.neighbours(t).join(', ')}.`);
      };
      ctx.hover = show;
      el.append(h('p', { class: 'film-beat__label' }, 'Point at a word to see its neighbours'), chips(tiles.map((t) => t.text), 'Tokens on the map', show));
    },
    asker() {
      const tiles = ctx.props.tiles;
      const aim = (i) => {
        const w = ctx.props.aim(i);
        const top = w.map((p, j) => ({ p, j })).filter((x) => x.j !== i).sort((a, b) => b.p - a.p)[0];
        ctx.score.cue('flare');
        say(top ? `"${tiles[i].text}" looks hardest at "${tiles[top.j].text}" (${pct(top.p)} of its light).` : '');
      };
      el.append(h('p', { class: 'film-beat__label' }, 'Aim the beam: pick the word that asks'), chips(tiles.map((t) => t.text), 'Which word asks', aim));
      if (ctx.props.asker >= 0) aim(ctx.props.asker);
    },
    lever() {
      const c = ctx.candidates;
      let temp = 1;
      const out = h('output', { class: 'film-beat__out' }, '1.0');
      const update = () => { out.textContent = temp.toFixed(1); ctx.props.setIdols(chances(c.words, c.logits, temp)); ctx.props.setLever?.(temp); };
      const setTemp = (v) => { const was = temp; temp = Math.min(2, Math.max(0.2, Math.round(v * 10) / 10)); range.value = String(temp); update(); if (temp !== was) ctx.score.cue('chisel'); };
      const range = h('input', { class: 'film-beat__range', type: 'range', min: '0.2', max: '2', step: '0.1', value: '1', id: 'film-temp',
        oninput: () => setTemp(Number(range.value)) });
      const take = h('button', { class: 'btn btn--small', type: 'button', onclick: () => {
        const probs = chances(c.words, c.logits, temp);
        let r = Math.random(), k = 0;
        for (; k < probs.length - 1; k++) if ((r -= probs[k].p) < 0) break;
        take.disabled = range.disabled = true;
        ctx.props.takeIdol(k);
        ctx.score.cue('chime');
        say(`"${probs[k].word}" is taken. It had a ${pct(probs[k].p)} chance at temperature ${temp.toFixed(1)}.`);
        setTimeout(() => { finish(); resolve(); }, 2600);
      } }, 'Take an idol');
      // the lever in the chamber works too: drag it to set the temperature, click it to take an idol
      ctx.props.bindLever?.({ get temp() { return temp; }, set: (v) => { if (!range.disabled) setTemp(v); }, take: () => { if (!take.disabled) take.click(); } });
      el.append(h('div', { class: 'film-beat__lever' },
        h('label', { class: 'film-beat__label', for: 'film-temp' }, 'Temperature'), range, out, take),
        h('p', { class: 'film-beat__note' }, `Typical first words for a${c.kind === 'other' ? 'ny' : ` "${c.kind === 'yesno' ? 'yes or no' : c.kind}"`} question.`));
      update();
    },
    claims() {
      const set = ctx.claims[Math.floor(Math.random() * ctx.claims.length)];
      let settled = false;
      const bar = h('span', { class: 'film-beat__sand' });
      const settle = (pick, btn) => {
        if (settled) return;
        settled = true;
        el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        const madeBtn = el.querySelectorAll('.film-claim')[set.made];
        madeBtn.classList.add('is-made');
        if (pick === set.made) { gild(btn); ctx.score.cue('chime'); say(`You spotted it. ${set.why}`); }
        else {
          if (btn) crack(btn);
          ctx.score.cue('crack');
          say(`${pick == null ? 'Out of time.' : 'That one is true.'} Near miss. The made-up one was: "${set.items[set.made]}" ${set.why}`);
        }
        ctx.onResult?.(pick === set.made);
      };
      el.append(h('p', { class: 'film-beat__label' }, 'Which claim is made up?'),
        h('div', { class: 'film-beat__claims' }, set.items.map((text, i) => h('button', { class: 'film-claim', type: 'button', onclick: (e) => settle(i, e.currentTarget) }, text))),
        h('div', { class: 'film-beat__timer', 'aria-hidden': 'true' }, bar));
      el.querySelector('.film-claim')?.focus({ preventScroll: true });
      play(el, [{ transform: 'translateY(1rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE.settle });
      // The sand runs on the film's clock, so pausing the film pauses it too
      ctx.every((left) => { bar.style.transform = `scaleX(${Math.max(0, left)})`; if (left <= 0) settle(null, null); });
      resolve();
    },
  };
  BEATS[name]?.();
  return { done, stop: finish };
}
