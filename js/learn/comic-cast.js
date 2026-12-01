// The comic's cast (Maya, Leo, the teacher, Mom and the chatbot), drawn in code as inked SVG.
// drawPerson(member, x, y, c) returns SVG markup; comic.js places each one in its panel.

const MOODS = ['happy', 'confused', 'thinking', 'surprised', 'worried', 'proud'];

/** One cast member at (x, y), facing into the panel. c is the token palette from comic.js. */
export function drawPerson(m, x, y, c) {
  const dir = m.side === 'right' ? -1 : 1;
  const mood = MOODS.includes(m.mood) ? m.mood : 'happy';
  const extra = moodExtra(mood, m.who === 'bot' ? 40 : 34, dir, c);
  const body = m.who === 'bot' ? bot(mood, c) : human(m.who, mood, c);
  return `<g transform="translate(${x} ${y})"><g transform="scale(${dir} 1)">${body}</g>${extra}</g>`;
}

const S = (c, w = 2) => `stroke="${c.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

const PEOPLE = {
  maya: (c) => ({
    skin: c['skin-1'],
    back: `<g fill="${c['hair-1']}">${[[-20, -16, 14], [-5, -26, 15], [11, -25, 15], [23, -13, 13], [-27, 0, 11], [27, 2, 10], [-25, 15, 9], [25, 16, 8]].map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${S(c, 4)}/>`).join('')}${[[-20, -16, 14], [-5, -26, 15], [11, -25, 15], [23, -13, 13], [-27, 0, 11], [27, 2, 10], [-25, 15, 9], [25, 16, 8]].map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}</g>`,
    front: `<path d="M-25 -4 C-24 -24 -8 -31 4 -30 C17 -29 26 -19 26 -6 C21 -15 14 -17 8 -13 C4 -19 -8 -19 -12 -11 C-16 -15 -22 -12 -25 -4 Z" fill="${c['hair-1']}" ${S(c)}/>
      <circle cx="-24" cy="15" r="3" fill="${c.wing}" ${S(c, 1.4)}/>`,
    outfit: `<path d="M-48 160 L-48 72 C-48 50 -34 40 -14 38 L14 38 C34 40 48 50 48 72 L48 160 Z" fill="${c.maya}" ${S(c)}/>
      <path d="M-15 38 L0 58 L15 38 Z" fill="${c['maya-2']}" ${S(c)}/>
      <path d="M-15 38 L-8 50 L0 58 M15 38 L8 50" fill="none" ${S(c, 1.5)}/>
      <path d="M-32 64 L-34 160 M32 64 L34 160" fill="none" ${S(c, 1.5)}/>`,
  }),
  leo: (c) => ({
    skin: c['skin-2'],
    back: `<path d="M-27 4 C-31 -22 -14 -35 4 -34 C22 -33 31 -20 27 4 Z" fill="${c['hair-2']}" ${S(c)}/>`,
    front: `<path d="M-26 -2 C-27 -24 -8 -34 8 -33 C24 -31 31 -18 27 -2 C24 -12 18 -17 10 -19 C4 -10 -8 -7 -20 -10 C-23 -8 -25 -5 -26 -2 Z" fill="${c['hair-2']}" ${S(c)}/>
      <g fill="${c['hair-2']}" opacity="0.55"><circle cx="-12" cy="11" r="1"/><circle cx="-16" cy="13" r="1"/><circle cx="-11" cy="15" r="1"/><circle cx="17" cy="11" r="1"/><circle cx="21" cy="13" r="1"/><circle cx="16" cy="15" r="1"/></g>`,
    outfit: `<path d="M-48 160 L-48 72 C-48 50 -34 40 -14 38 L14 38 C34 40 48 50 48 72 L48 160 Z" fill="${c.leo}" ${S(c)}/>
      <path d="M-24 40 C-26 28 26 28 24 40 C16 48 -16 48 -24 40 Z" fill="${c['leo-2']}" ${S(c)}/>
      <path d="M-6 46 L-7 66 M6 46 L7 66" fill="none" stroke="${c.shirt}" stroke-width="2" stroke-linecap="round"/>
      <path d="M-32 64 L-34 160 M32 64 L34 160" fill="none" ${S(c, 1.5)}/>`,
  }),
  teacher: (c) => ({
    skin: c['skin-3'],
    back: '',
    front: `<path d="M-26 -2 C-28 -24 -10 -33 2 -33 C18 -33 29 -24 26 -2 C23 -14 14 -19 2 -19 C-12 -19 -22 -14 -26 -2 Z" fill="${c['hair-3']}" ${S(c)}/>
      <path d="M-22 10 C-22 34 22 36 24 10 C18 22 12 20 4 22 C-4 20 -14 24 -22 10 Z" fill="${c['hair-3']}" ${S(c)}/>
      <g fill="${c.paper}" fill-opacity="0.28" ${S(c, 1.7)}><circle cx="-6" cy="2" r="7.5"/><circle cx="13" cy="2" r="7.5"/></g>
      <path d="M1.5 1 L5.5 1 M-13.5 0 L-25 -2" fill="none" ${S(c, 1.7)}/>`,
    outfit: `<path d="M-48 160 L-48 72 C-48 50 -34 40 -14 38 L14 38 C34 40 48 50 48 72 L48 160 Z" fill="${c.teacher}" ${S(c)}/>
      <path d="M-16 38 L0 70 L16 38 Z" fill="${c.shirt}" ${S(c)}/>
      <path d="M-4 42 L4 42 L6 70 L0 80 L-6 70 Z" fill="${c.wing}" ${S(c, 1.6)}/>
      <path d="M-16 38 L-4 84 M16 38 L4 84 M-32 64 L-34 160 M32 64 L34 160" fill="none" ${S(c, 1.5)}/>`,
  }),
  parent: (c) => ({
    skin: c['skin-4'],
    back: `<path d="M-30 -2 C-32 -30 -12 -38 2 -37 C20 -37 32 -27 30 -2 L33 32 C25 37 17 33 14 26 L-14 26 C-17 33 -25 37 -33 32 Z" fill="${c['hair-4']}" ${S(c)}/>`,
    front: `<path d="M-26 2 C-28 -24 -10 -34 4 -33 C20 -32 28 -22 27 -1 C21 -16 9 -21 -1 -22 C-6 -11 -15 -4 -26 2 Z" fill="${c['hair-4']}" ${S(c)}/>`,
    outfit: `<path d="M-48 160 L-48 72 C-48 50 -34 40 -14 38 L14 38 C34 40 48 50 48 72 L48 160 Z" fill="${c.parent}" ${S(c)}/>
      <path d="M-15 39 C-10 48 10 48 15 39" fill="none" ${S(c, 1.6)}/>
      <circle cx="0" cy="52" r="3" fill="${c.wing}" ${S(c, 1.3)}/>
      <path d="M-32 64 L-34 160 M32 64 L34 160" fill="none" ${S(c, 1.5)}/>`,
  }),
};

function human(who, mood, c) {
  const p = (PEOPLE[who] || PEOPLE.leo)(c);
  const tilt = mood === 'proud' ? -5 : mood === 'thinking' ? 4 : mood === 'worried' ? 3 : 0;
  return `${p.outfit}
    <rect x="-8" y="20" width="16" height="22" fill="${p.skin}" ${S(c)}/>
    <g transform="rotate(${tilt})">
      ${p.back}
      <circle cx="-25" cy="4" r="5.5" fill="${p.skin}" ${S(c)}/>
      <ellipse cx="0" cy="0" rx="26" ry="28" fill="${p.skin}" ${S(c)}/>
      ${p.front}
      ${humanFace(mood, c)}
    </g>`;
}

function humanFace(mood, c) {
  const ex = [-6, 13];
  const dot = (x, y, r = 2.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.ink}"/><circle cx="${x + 0.9}" cy="${y - 1}" r="0.9" fill="${c.paper}"/>`;
  const brow = (d) => `<path d="${d}" fill="none" ${S(c, 2.2)}/>`;
  const blush = `<g fill="${c.blush}" opacity="0.38"><ellipse cx="-14" cy="12" rx="5" ry="3"/><ellipse cx="21" cy="12" rx="4" ry="3"/></g>`;
  const mouth = (d, fill = c.mouth) => `<path d="${d}" fill="${fill}" ${S(c, 1.8)}/>`;
  switch (mood) {
    case 'happy':
      return `${blush}${dot(ex[0], 2)}${dot(ex[1], 2)}${brow(`M${ex[0] - 5} -8 Q${ex[0]} -11 ${ex[0] + 5} -8`)}${brow(`M${ex[1] - 5} -8 Q${ex[1]} -11 ${ex[1] + 5} -8`)}${mouth('M-2 12 Q5 22 12 12 Z')}`;
    case 'proud':
      return `${blush}${brow(`M${ex[0] - 5} 3 Q${ex[0]} -2 ${ex[0] + 5} 3`)}${brow(`M${ex[1] - 5} 3 Q${ex[1]} -2 ${ex[1] + 5} 3`)}${brow(`M${ex[0] - 5} -10 Q${ex[0]} -14 ${ex[0] + 5} -11`)}${brow(`M${ex[1] - 5} -11 Q${ex[1]} -14 ${ex[1] + 5} -10`)}${mouth('M-4 11 Q5 25 14 11 Z')}<path d="M-2 12.5 L12 12.5" stroke="${c.paper}" stroke-width="2.4"/>`;
    case 'surprised':
      return `${[ex[0], ex[1]].map((x) => `<circle cx="${x}" cy="2" r="5.2" fill="${c.paper}" ${S(c, 1.6)}/><circle cx="${x + 0.5}" cy="2.4" r="2.2" fill="${c.ink}"/>`).join('')}${brow(`M${ex[0] - 5} -12 Q${ex[0]} -17 ${ex[0] + 5} -13`)}${brow(`M${ex[1] - 5} -13 Q${ex[1]} -17 ${ex[1] + 5} -12`)}<ellipse cx="5" cy="17" rx="4" ry="5.2" fill="${c.mouth}" ${S(c, 1.8)}/>`;
    case 'confused':
      return `${dot(ex[0], 2)}${dot(ex[1], 2, 2.4)}${brow(`M${ex[0] - 5} -11 Q${ex[0]} -16 ${ex[0] + 5} -12`)}${brow(`M${ex[1] - 5} -7 L${ex[1] + 5} -9`)}<path d="M-2 16 q3 -3 6 0 t6 0" fill="none" ${S(c, 2)}/>`;
    case 'thinking':
      return `${dot(ex[0] + 1.5, 0)}${dot(ex[1] + 1.5, 0)}${brow(`M${ex[0] - 5} -10 Q${ex[0]} -14 ${ex[0] + 5} -10`)}${brow(`M${ex[1] - 5} -9 L${ex[1] + 5} -9`)}<path d="M3 16 L11 14" fill="none" ${S(c, 2.2)}/>`;
    case 'worried':
      return `${dot(ex[0], 3)}${dot(ex[1], 3)}${brow(`M${ex[0] - 5} -7 L${ex[0] + 4} -11`)}${brow(`M${ex[1] - 4} -11 L${ex[1] + 5} -7`)}<path d="M-2 18 Q1.5 13 5 16 Q8.5 19 12 15" fill="none" ${S(c, 2)}/>`;
    default:
      return '';
  }
}

function bot(mood, c) {
  const g = `fill="none" stroke="${c.glow}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
  const faces = {
    happy: `<path d="M-15 -3 Q-10 -10 -5 -3 M5 -3 Q10 -10 15 -3" ${g}/><path d="M-9 6 Q0 14 9 6" ${g}/>`,
    proud: `<path d="M-15 -3 Q-10 -10 -5 -3 M5 -3 Q10 -10 15 -3" ${g}/><path d="M-11 5 Q0 17 11 5 Z" ${g} fill="${c.glow}"/>`,
    surprised: `<circle cx="-10" cy="-4" r="4.5" ${g}/><circle cx="10" cy="-4" r="4.5" ${g}/><circle cx="0" cy="9" r="3.4" ${g}/>`,
    confused: `<circle cx="-10" cy="-4" r="3.6" ${g}/><path d="M5 -4 L15 -6" ${g}/><path d="M-9 9 L-4.5 6 L0 9 L4.5 6 L9 9" ${g}/>`,
    thinking: `<circle cx="-8" cy="-8" r="2.6" fill="${c.glow}"/><circle cx="12" cy="-8" r="2.6" fill="${c.glow}"/><g fill="${c.glow}"><circle cx="-6" cy="8" r="2"/><circle cx="1" cy="8" r="2"/><circle cx="8" cy="8" r="2" opacity="0.45"/></g>`,
    worried: `<path d="M-16 -11 L-6 -8 M6 -8 L16 -11" ${g}/><circle cx="-10" cy="-2" r="2.8" fill="${c.glow}"/><circle cx="10" cy="-2" r="2.8" fill="${c.glow}"/><path d="M-9 10 Q-4.5 6 0 10 Q4.5 14 9 10" ${g}/>`,
  };
  return `<rect x="-42" y="36" width="84" height="130" rx="22" fill="${c.bot}" ${S(c)}/>
    <rect x="-17" y="56" width="34" height="22" rx="5" fill="${c.screen}" ${S(c, 1.6)}/>
    <path d="M-11 67 L-4 67 M1 67 L11 67" stroke="${c.glow}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-30 60 L-32 166 M30 60 L32 166" fill="none" ${S(c, 1.5)}/>
    <rect x="-9" y="24" width="18" height="16" fill="${c.wing}" ${S(c)}/>
    <path d="M0 -30 L0 -43" ${S(c, 2.4)}/><circle cx="0" cy="-46" r="5" fill="${c.wing}" ${S(c)}/>
    <circle cx="-36" cy="-2" r="5" fill="${c.bot}" ${S(c)}/><circle cx="36" cy="-2" r="5" fill="${c.bot}" ${S(c)}/>
    <rect x="-35" y="-30" width="70" height="58" rx="15" fill="${c.bot}" ${S(c)}/>
    <rect x="-27" y="-22" width="54" height="42" rx="9" fill="${c.screen}" ${S(c, 1.6)}/>
    ${faces[mood] || faces.happy}`;
}

/** Marks drawn outside the mirrored body so they read the right way round. */
function moodExtra(mood, top, dir, c) {
  const star = (x, y, s) => `<path d="M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z"/>`;
  if (mood === 'confused') return `<text x="${33 * dir}" y="${-top + 4}" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="26" fill="${c.wing}" stroke="${c.ink}" stroke-width="1" paint-order="stroke">?</text>`;
  if (mood === 'thinking') return `<g fill="${c.paper}" ${S(c, 1.5)}><circle cx="${31 * dir}" cy="${-top + 6}" r="3"/><circle cx="${39 * dir}" cy="${-top - 4}" r="4.6"/></g>`;
  if (mood === 'worried') return `<path d="M${-31 * dir} -16 C${-28 * dir} -11 ${-27 * dir} -8 ${-31 * dir} -5 C${-35 * dir} -8 ${-34 * dir} -11 ${-31 * dir} -16 Z" fill="${c.sweat}" ${S(c, 1.3)}/>`;
  if (mood === 'proud') return `<g fill="${c.caption}" ${S(c, 1.2)}>${star(36 * dir, -top + 4, 7)}${star(-38 * dir, -top + 18, 5)}</g>`;
  return '';
}
