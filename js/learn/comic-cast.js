// The comic's cast (Maya, Leo, the teacher, Mom and the chatbot), drawn in code as inked SVG.
// drawPerson(member, x, headY, c, ids) returns one actor, waist up, with arms posed by mood (or member.pose).
// Local space: the head's center is (0, 0) and the figure faces +x; right-side actors are mirrored.
// Heads and faces are drawn small and scaled by HS, so every stroke lands at about 3 units.
import { POSES, MOOD_POSE, drawProp } from './comic-poses.js?v=20261216-1';

const MOODS = ['happy', 'confused', 'thinking', 'surprised', 'worried', 'proud'];
const HS = 1.55;

const S = (c, w = 2) => `stroke="${c.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
// The one torso: shoulders, a soft slope, cut off by the panel's bottom edge.
const TORSO = 'M-58 270 L-60 112 C-62 80 -44 62 -16 60 L16 60 C44 62 62 80 60 112 L58 270 Z';

/** One cast member, waist up, its head centred at (x, headY). Returns SVG markup. */
export function drawPerson(m, x, headY, c, ids) {
  const dir = m.side === 'right' ? -1 : 1;
  const mood = MOODS.includes(m.mood) ? m.mood : 'happy';
  const pose = POSES[m.pose] ? m.pose : MOOD_POSE[mood];
  const isBot = m.who === 'bot';
  const look = isBot ? botLook(c) : (PEOPLE[m.who] || PEOPLE.leo)(c);
  look.c = c;
  const arms = POSES[pose](look);
  const shade = `url(#${ids.shade})`;
  const head = (isBot ? botHead(mood, c) : humanHead(look, mood, c)).replaceAll('#__shade', `#${ids.shade}`);
  const extra = moodExtra(mood, isBot ? 44 : 34, c);
  const prop = drawProp(pose, c);
  const body = `${arms.back}
    <path d="${look.torso || TORSO}" fill="${look.cloth}" ${S(c, 3)}/>
    <path d="${look.torso || TORSO}" fill="${shade}"/>
    ${look.outfit}
    ${isBot ? '' : `<path d="M-12 34 L-12 62 Q0 70 12 62 L12 34 Z" fill="${look.skin}" ${S(c, 3)}/>`}
    <g class="cx-head">${head}</g>
    ${arms.front}${prop}`;
  return `<g transform="translate(${x} ${headY})"><g transform="scale(${dir} 1)">${body}</g><g transform="scale(${HS})">${extra(dir)}</g></g>`;
}

/* ---------- People: hair behind the head, hair in front, and an outfit over the torso ---------- */
const PEOPLE = {
  maya: (c) => {
    const curls = [[-20, -16, 14], [-5, -26, 15], [11, -25, 15], [23, -13, 13], [-27, 0, 11], [27, 2, 10], [-25, 15, 9], [25, 16, 8]];
    return {
      skin: c['skin-1'], cloth: c.maya,
      back: `<g fill="${c['hair-1']}">${curls.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${S(c, 4)}/>`).join('')}${curls.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`,
      front: `<path d="M-25 -4 C-24 -24 -8 -31 4 -30 C17 -29 26 -19 26 -6 C21 -15 14 -17 8 -13 C4 -19 -8 -19 -12 -11 C-16 -15 -22 -12 -25 -4 Z" fill="${c['hair-1']}" ${S(c)}/>
        <path d="M-24 -10 C-14 -24 14 -26 25 -12" fill="none" stroke="${c.wing}" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="-24" cy="16" r="3.4" fill="none" stroke="${c.gilt}" stroke-width="1.6"/>`,
      outfit: `<path d="M-24 60 L0 92 L24 60 Z" fill="${c['maya-2']}" ${S(c, 3)}/>
        <path d="M-24 60 L-12 78 L0 92 M24 60 L12 78" fill="none" ${S(c, 2.4)}/>
        <path d="M-40 150 Q0 160 40 150 M-42 168 Q0 178 42 168" fill="none" stroke="${c['maya-2']}" stroke-width="5" stroke-linecap="round" opacity="0.85"/>`,
    };
  },
  leo: (c) => ({
    skin: c['skin-2'], cloth: c.leo,
    back: `<path d="M-27 4 C-31 -22 -14 -35 4 -34 C22 -33 31 -20 27 4 Z" fill="${c['hair-2']}" ${S(c)}/>`,
    front: `<path d="M-26 -2 C-27 -24 -8 -34 8 -33 C24 -31 31 -18 27 -2 C24 -12 18 -17 10 -19 C4 -10 -8 -7 -20 -10 C-23 -8 -25 -5 -26 -2 Z" fill="${c['hair-2']}" ${S(c)}/>
      <g fill="${c['hair-2']}" opacity="0.5"><circle cx="-12" cy="11" r="1"/><circle cx="-16" cy="13" r="1"/><circle cx="-11" cy="15" r="1"/><circle cx="17" cy="11" r="1"/><circle cx="21" cy="13" r="1"/><circle cx="16" cy="15" r="1"/></g>`,
    outfit: `<path d="M-40 66 C-44 44 44 44 40 66 C28 80 -28 80 -40 66 Z" fill="${c['leo-2']}" ${S(c, 3)}/>
      <path d="M-8 76 L-10 112 M8 76 L10 112" fill="none" stroke="${c.shirt}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="-10" cy="114" r="3" fill="${c.shirt}"/><circle cx="10" cy="114" r="3" fill="${c.shirt}"/>
      <path d="M-34 196 L34 196 L40 250 L-40 250 Z" fill="${c['leo-2']}" ${S(c, 3)}/>`,
  }),
  teacher: (c) => ({
    skin: c['skin-3'], cloth: c.teacher,
    back: `<circle cx="-14" cy="-28" r="12" fill="${c['hair-3']}" ${S(c)}/>`,
    front: `<path d="M-26 -2 C-28 -24 -10 -33 2 -33 C18 -33 29 -24 26 -2 C23 -14 14 -19 2 -19 C-12 -19 -22 -14 -26 -2 Z" fill="${c['hair-3']}" ${S(c)}/>
      <g fill="${c.paper}" fill-opacity="0.3" ${S(c, 1.8)}><circle cx="-6" cy="2" r="7.5"/><circle cx="13" cy="2" r="7.5"/></g>
      <path d="M1.5 1 L5.5 1 M-13.5 0 L-25 -2" fill="none" ${S(c, 1.8)}/>`,
    outfit: `<path d="M-24 60 L0 120 L24 60 Z" fill="${c.shirt}" ${S(c, 3)}/>
      <path d="M-6 66 L6 66 L9 112 L0 124 L-9 112 Z" fill="${c.wing}" ${S(c, 2.4)}/>
      <path d="M-24 60 L-4 140 L-4 270 M24 60 L4 140 L4 270" fill="none" ${S(c, 2.6)}/>
      <g fill="${c.gilt}" ${S(c, 1.6)}><circle cx="-12" cy="170" r="3.6"/><circle cx="-12" cy="210" r="3.6"/></g>`,
  }),
  parent: (c) => ({
    skin: c['skin-4'], cloth: c.parent,
    back: `<path d="M-30 -2 C-32 -30 -12 -38 2 -37 C20 -37 32 -27 30 -2 L33 32 C25 37 17 33 14 26 L-14 26 C-17 33 -25 37 -33 32 Z" fill="${c['hair-4']}" ${S(c)}/>`,
    front: `<path d="M-26 2 C-28 -24 -10 -34 4 -33 C20 -32 28 -22 27 -1 C21 -16 9 -21 -1 -22 C-6 -11 -15 -4 -26 2 Z" fill="${c['hair-4']}" ${S(c)}/>`,
    outfit: `<path d="M-24 61 C-16 76 16 76 24 61" fill="none" ${S(c, 2.6)}/>
      <path d="M-18 66 C-10 92 10 92 18 66" fill="none" stroke="${c.gilt}" stroke-width="2.2"/>
      <circle cx="0" cy="90" r="5" fill="${c.wing}" ${S(c, 2)}/>`,
  }),
};

function humanHead(p, mood, c) {
  const tilt = mood === 'proud' ? -5 : mood === 'thinking' ? 5 : mood === 'worried' ? 3 : mood === 'confused' ? -4 : 0;
  return `<g transform="rotate(${tilt}) scale(${HS})">
    ${p.back}
    <circle cx="-25" cy="4" r="5.5" fill="${p.skin}" ${S(c)}/>
    <ellipse cx="0" cy="0" rx="26" ry="28" fill="${p.skin}" ${S(c)}/>
    <ellipse cx="0" cy="0" rx="26" ry="28" fill="url(#__shade)" class="cx-shade"/>
    ${p.front}
    ${humanFace(mood, c)}
  </g>`;
}

function humanFace(mood, c) {
  const ex = [-6, 13];
  const dot = (x, y, r = 2.9) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="${c.ink}"/><circle cx="${x + 0.9}" cy="${y - 1.1}" r="0.95" fill="${c.paper}"/>`;
  const brow = (d) => `<path d="${d}" fill="none" ${S(c, 2.3)}/>`;
  const blush = `<g fill="${c.blush}" opacity="0.4"><ellipse cx="-14" cy="12" rx="5" ry="3"/><ellipse cx="21" cy="12" rx="4" ry="3"/></g>`;
  const nose = `<path d="M22 6 Q25.5 9.5 21.5 11" fill="none" ${S(c, 1.6)}/>`;
  const mouth = (d, fill = c.mouth) => `<path d="${d}" fill="${fill}" ${S(c, 1.8)}/>`;
  const faces = {
    happy: () => `${blush}${dot(ex[0], 2)}${dot(ex[1], 2)}${brow(`M${ex[0] - 5} -8 Q${ex[0]} -11 ${ex[0] + 5} -8`)}${brow(`M${ex[1] - 5} -8 Q${ex[1]} -11 ${ex[1] + 5} -8`)}${mouth('M-2 13 Q5 23 12 13 Z')}`,
    proud: () => `${blush}${brow(`M${ex[0] - 5} 3 Q${ex[0]} -2 ${ex[0] + 5} 3`)}${brow(`M${ex[1] - 5} 3 Q${ex[1]} -2 ${ex[1] + 5} 3`)}${brow(`M${ex[0] - 5} -10 Q${ex[0]} -14 ${ex[0] + 5} -11`)}${brow(`M${ex[1] - 5} -11 Q${ex[1]} -14 ${ex[1] + 5} -10`)}${mouth('M-4 12 Q5 26 14 12 Z')}<path d="M-2 13.5 L12 13.5" stroke="${c.paper}" stroke-width="2.4"/>`,
    surprised: () => `${ex.map((x) => `<circle cx="${x}" cy="2" r="5.4" fill="${c.paper}" ${S(c, 1.6)}/><circle cx="${x + 0.6}" cy="2.4" r="2.3" fill="${c.ink}"/>`).join('')}${brow(`M${ex[0] - 5} -12 Q${ex[0]} -17 ${ex[0] + 5} -13`)}${brow(`M${ex[1] - 5} -13 Q${ex[1]} -17 ${ex[1] + 5} -12`)}<ellipse cx="5" cy="18" rx="4" ry="5.4" fill="${c.mouth}" ${S(c, 1.8)}/>`,
    confused: () => `${dot(ex[0], 2)}${dot(ex[1], 2, 2.4)}${brow(`M${ex[0] - 5} -11 Q${ex[0]} -16 ${ex[0] + 5} -12`)}${brow(`M${ex[1] - 5} -7 L${ex[1] + 5} -9`)}<path d="M-2 17 q3 -3 6 0 t6 0" fill="none" ${S(c, 2)}/>`,
    thinking: () => `${dot(ex[0] + 1.5, 0)}${dot(ex[1] + 1.5, 0)}${brow(`M${ex[0] - 5} -10 Q${ex[0]} -14 ${ex[0] + 5} -10`)}${brow(`M${ex[1] - 5} -9 L${ex[1] + 5} -9`)}<path d="M3 17 L11 15" fill="none" ${S(c, 2.2)}/>`,
    worried: () => `${dot(ex[0], 3)}${dot(ex[1], 3)}${brow(`M${ex[0] - 5} -7 L${ex[0] + 4} -11`)}${brow(`M${ex[1] - 4} -11 L${ex[1] + 5} -7`)}<path d="M-2 19 Q1.5 14 5 17 Q8.5 20 12 16" fill="none" ${S(c, 2)}/>`,
  };
  return `${nose}${(faces[mood] || faces.happy)()}`;
}

/* ---------- The chatbot: an ivory robot with a screen for a face ---------- */
function botLook(c) {
  return {
    skin: c.bot, cloth: c.bot,
    torso: 'M-56 270 L-56 92 C-56 70 -40 58 -20 58 L20 58 C40 58 56 70 56 92 L56 270 Z',
    outfit: `<rect x="-26" y="96" width="52" height="34" rx="8" fill="${c.screen}" ${S(c, 2.4)}/>
      <path d="M-16 113 L-6 113 M2 113 L16 113" stroke="${c.glow}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M-44 160 L44 160" fill="none" ${S(c, 2.4)}/><circle cx="0" cy="190" r="7" fill="${c.wing}" ${S(c, 2.4)}/>
      <rect x="-14" y="36" width="28" height="24" fill="${c.wing}" ${S(c, 3)}/>`,
  };
}

function botHead(mood, c) {
  const g = `fill="none" stroke="${c.glow}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
  const faces = {
    happy: `<path d="M-15 -3 Q-10 -10 -5 -3 M5 -3 Q10 -10 15 -3" ${g}/><path d="M-9 6 Q0 14 9 6" ${g}/>`,
    proud: `<path d="M-15 -3 Q-10 -10 -5 -3 M5 -3 Q10 -10 15 -3" ${g}/><path d="M-11 5 Q0 17 11 5 Z" ${g} fill="${c.glow}"/>`,
    surprised: `<circle cx="-10" cy="-4" r="4.5" ${g}/><circle cx="10" cy="-4" r="4.5" ${g}/><circle cx="0" cy="9" r="3.4" ${g}/>`,
    confused: `<circle cx="-10" cy="-4" r="3.6" ${g}/><path d="M5 -4 L15 -6" ${g}/><path d="M-9 9 L-4.5 6 L0 9 L4.5 6 L9 9" ${g}/>`,
    thinking: `<circle cx="-8" cy="-8" r="2.6" fill="${c.glow}"/><circle cx="12" cy="-8" r="2.6" fill="${c.glow}"/><g fill="${c.glow}"><circle cx="-6" cy="8" r="2"/><circle cx="1" cy="8" r="2"/><circle cx="8" cy="8" r="2" opacity="0.45"/></g>`,
    worried: `<path d="M-16 -11 L-6 -8 M6 -8 L16 -11" ${g}/><circle cx="-10" cy="-2" r="2.8" fill="${c.glow}"/><circle cx="10" cy="-2" r="2.8" fill="${c.glow}"/><path d="M-9 10 Q-4.5 6 0 10 Q4.5 14 9 10" ${g}/>`,
  };
  return `<path d="M0 -44 L0 -62" ${S(c, 3)}/><circle cx="0" cy="-66" r="7" fill="${c.wing}" ${S(c, 3)}/>
    <circle cx="-52" cy="-2" r="8" fill="${c.bot}" ${S(c, 3)}/><circle cx="52" cy="-2" r="8" fill="${c.bot}" ${S(c, 3)}/>
    <rect x="-50" y="-46" width="100" height="84" rx="22" fill="${c.bot}" ${S(c, 3)}/>
    <rect x="-50" y="-46" width="100" height="84" rx="22" fill="url(#__shade)" class="cx-shade"/>
    <rect x="-39" y="-34" width="78" height="60" rx="13" fill="${c.screen}" ${S(c, 2.4)}/>
    <path d="M-32 -26 L-18 -26" stroke="${c.paper}" stroke-width="3" stroke-linecap="round" opacity="0.35"/>
    <g transform="translate(0 -4) scale(1.45)">${faces[mood] || faces.happy}</g>`;
}

/** Marks drawn outside the mirrored body so they read the right way round (in head scale). */
function moodExtra(mood, top, c) {
  const star = (x, y, s) => `<path d="M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z"/>`;
  return (dir) => {
    if (mood === 'confused') return `<text class="cx-mark" x="${32 * dir}" y="${-top + 2}" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="24" fill="${c.wing}" stroke="${c.ink}" stroke-width="1.2" paint-order="stroke">?</text>`;
    if (mood === 'surprised') return `<g class="cx-mark" ${S(c, 2)}><path d="M${30 * dir} ${-top + 4} l${6 * dir} -8 M${36 * dir} ${-top + 12} l${9 * dir} -3 M${22 * dir} ${-top - 2} l${2 * dir} -9"/></g>`;
    if (mood === 'thinking') return `<g class="cx-mark" fill="${c.paper}" ${S(c, 1.5)}><circle cx="${31 * dir}" cy="${-top + 4}" r="2.6"/><circle cx="${38 * dir}" cy="${-top - 5}" r="4.2"/></g>`;
    if (mood === 'worried') return `<path class="cx-mark" d="M${-31 * dir} -16 C${-28 * dir} -11 ${-27 * dir} -8 ${-31 * dir} -5 C${-35 * dir} -8 ${-34 * dir} -11 ${-31 * dir} -16 Z" fill="${c.sweat}" ${S(c, 1.3)}/>`;
    if (mood === 'proud') return `<g class="cx-mark" fill="${c.caption}" ${S(c, 1.2)}>${star(34 * dir, -top + 2, 7)}${star(-36 * dir, -top + 14, 5)}</g>`;
    return '';
  };
}
