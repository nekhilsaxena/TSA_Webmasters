// Story widget: branching scenes read like an audio-guide transcript.
// config: { start, scenes: { id: { speaker?, text, choices?: [{ text, to }], ending?: "good"|"mixed"|"bad", title? } }, anyEnding? }
// Only a good ending completes, unless config.anyEnding is true (then any ending completes once).
import { h } from '../shell.js';

// The three ways a story can end, in the words the visitor sees.
const ENDING_LABEL = { good: 'Good ending', mixed: 'Mixed ending', bad: 'Bad ending' };

// Small drawn markers, one per ending type (no emoji, no icon font)
const MARKS = {
  good: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 10.4l2.7 2.7L14.2 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mixed: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 1.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  bad: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};

/** Scene text can be a string (may hold <em>/<strong>) or an array of paragraphs. */
function paragraphs(text) {
  const list = Array.isArray(text) ? text : String(text ?? '').split(/\n\s*\n/);
  return list.filter((p) => String(p).trim()).map((p) => h('p', { html: p }));
}

// One scene at a time, with a record of the choices already made.
export default function mount(el, config, ctx) {
  const scenes = config.scenes || {};
  const startId = config.start || Object.keys(scenes)[0];
  let trail = [];        // [{ speaker, choice }]
  let completed = false;

  const trailList = h('ol', { class: 'story-trail', 'aria-label': 'Your choices so far' });
  const trailBox = h('div', { class: 'story-trailbox', hidden: true },
    h('p', { class: 'story-trailbox__head' }, 'The record so far'), trailList);
  const stage = h('div', { class: 'story-stage', 'aria-live': 'polite' });
  const root = h('div', { class: 'story' }, trailBox, stage);
  if (config.task) root.prepend(h('p', { class: 'story-task' }, config.task));
  el.replaceChildren(root);

  function drawTrail() {
    trailBox.hidden = trail.length === 0;
    trailList.replaceChildren(...trail.map((t) => h('li', { class: 'story-trail__item' },
      t.speaker ? h('span', { class: 'story-trail__speaker' }, t.speaker) : null,
      h('span', { class: 'story-trail__choice' }, h('span', { class: 'story-trail__you' }, 'You: '), t.choice))));
  }

  // An ending completes the widget when it is the good one, or any ending if config.anyEnding.
  function finish(scene) {
    const kind = ENDING_LABEL[scene.ending] ? scene.ending : 'mixed';
    const good = kind === 'good';
    if (!completed && (good || config.anyEnding)) {
      completed = true;
      ctx.complete({ success: good });
    }
    const actions = h('div', { class: 'btn-row story-ending__actions' });
    if (!good) {
      actions.append(h('button', { class: 'btn btn--wing', type: 'button', onclick: restart }, 'Try again'));
      if (!completed) actions.append(h('p', { class: 'small' }, 'Find the good ending to move on.'));
    } else {
      actions.append(h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: restart }, 'Replay from the start'));
    }
    return h('article', { class: 'story-ending', 'data-ending': kind, tabindex: '-1' },
      h('p', { class: 'story-ending__mark', html: MARKS[kind] + `<span>${ENDING_LABEL[kind]}</span>` }),
      scene.speaker ? h('p', { class: 'story-speaker' }, scene.speaker) : null,
      scene.title ? h('h3', { class: 'story-ending__title' }, scene.title) : null,
      h('div', { class: 'story-text' }, paragraphs(scene.text)),
      actions);
  }

  // Draw one scene. A missing id leaves a notice and a way to start over.
  function show(id, focus) {
    const scene = scenes[id];
    if (!scene) {
      stage.replaceChildren(h('div', { class: 'notice' }, h('p', {}, `This part of the story is missing (scene "${id}").`),
        h('p', { style: { marginTop: '1rem' } }, h('button', { class: 'btn btn--small', type: 'button', onclick: restart }, 'Start over'))));
      return;
    }
    let node;
    if (scene.ending || !scene.choices?.length) node = finish(scene);
    else {
      node = h('article', { class: 'story-scene', tabindex: '-1' },
        scene.speaker ? h('p', { class: 'story-speaker' }, scene.speaker) : null,
        h('div', { class: 'story-text', 'data-read': '' }, paragraphs(scene.text)),
        h('ul', { class: 'story-choices', role: 'list', 'aria-label': 'What do you do?' },
          scene.choices.map((c, i) => h('li', {},
            h('button', {
              class: 'story-choice', type: 'button',
              onclick: () => {
                trail.push({ speaker: scene.speaker || '', choice: c.text });
                drawTrail();
                show(c.to, true);
              },
            }, h('span', { class: 'story-choice__key', 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, c.text))))));
    }
    stage.replaceChildren(node);
    if (focus) {
      node.focus({ preventScroll: true });
      node.scrollIntoView({ behavior: ctx.calm ? 'auto' : 'smooth', block: 'nearest' });
    }
  }

  // Back to the first scene with an empty record.
  function restart() {
    trail = [];
    drawTrail();
    show(startId, true);
  }

  show(startId, false);
  return () => {};
}
