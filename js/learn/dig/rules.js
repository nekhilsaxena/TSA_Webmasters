// Dig comic rules: the vocabulary and the checker. Pure, no DOM or three.js, so node can test it.
export const CREW = { pip: 'Pip', mica: 'Mica', flint: 'Professor Flint', geode: 'Geode' };
export const SETS = { trench: 'The trench', cave: 'The crystal cave', fossils: 'The fossil gallery', camp: 'The survey camp', drill: 'The core drill', assay: 'The assay bench' };
export const NAMED_MARKS = { trench: ['ladder'], cave: ['pool'], fossils: ['case'], camp: ['desk'], drill: ['rig'], assay: ['bench'] };
export const SHOTS = ['wide', 'medium', 'close', 'over', 'low', 'top'];
export const MOODS = ['happy', 'confused', 'thinking', 'surprised', 'worried', 'proud'];
export const POSES = ['idle', 'wave', 'point', 'shrug', 'hold', 'dig'];
export const MOOD_POSE = { happy: 'wave', confused: 'shrug', thinking: 'hold', surprised: 'idle', worried: 'shrug', proud: 'point' };

const SLOTS = [['center'], ['left', 'right'], ['left', 'center', 'right']];

export const setOf = (comic, i) => comic.panels?.[i]?.set || comic.set;

export function castOf(panel) {
  const cast = panel.cast || [];
  const slots = SLOTS[cast.length - 1] || [];
  return cast.map((c, i) => {
    const mood = c.mood || 'happy';
    return { who: c.who, mood, pose: c.pose || MOOD_POSE[mood], mark: c.mark || slots[i] };
  });
}

const count = (t) => (t || '').trim().split(/\s+/).filter(Boolean).length;
export const wordsIn = (panel) => (panel.say || []).reduce((n, s) => n + count(s.text), 0) + count(panel.caption);

export function checkComic(comic) {
  const errs = [];
  const n = comic.panels?.length || 0;
  if (!comic.title) errs.push('comic: missing title');
  if (n < 4 || n > 6) errs.push(`comic: ${n} panels, need 4 to 6`);
  const used = new Set();
  (comic.panels || []).forEach((p, i) => {
    const e = (m) => errs.push(`panel ${i + 1}: ${m}`);
    const set = setOf(comic, i);
    if (!SETS[set]) e(`unknown set ${set}`); else used.add(set);
    if (p.shot && !SHOTS.includes(p.shot)) e(`unknown shot ${p.shot}`);
    const cast = p.cast || [];
    if (cast.length > 3) e('more than three cast');
    cast.forEach((c) => {
      if (!c.who) return e('cast member without who');
      if (!CREW[c.who]) e(`unknown who ${c.who}`);
      if (c.mood && !MOODS.includes(c.mood)) e(`unknown mood ${c.mood}`);
      if (c.pose && !POSES.includes(c.pose)) e(`unknown pose ${c.pose}`);
      if (c.mark && !['left', 'center', 'right'].includes(c.mark) && !(NAMED_MARKS[set] || []).includes(c.mark)) e(`mark ${c.mark} is not in ${set}`);
    });
    (p.say || []).forEach((s) => {
      if (!cast.some((c) => c.who === s.who)) e(`speaker ${s.who} is not in the cast`);
      if (!s.text || !s.text.trim()) e('empty bubble');
      else if (count(s.text) > 20) e(`bubble has ${count(s.text)} words, 20 at most`);
      if (s.kind && s.kind !== 'thought') e(`unknown bubble kind ${s.kind}`);
    });
  });
  if (used.size > 2) errs.push(`comic: ${used.size} sets, 2 at most`);
  return errs;
}
