// Arms and poses for the comic cast. Each pose places two arms (shoulder, elbow, hand) in the actor's
// local space (head centre at 0,0, facing +x). `back` is drawn behind the torso, `front` over it.
// A panel can name a pose per cast member (`"pose": "point"`); otherwise the mood picks one.

const F = [42, 84];   // near shoulder
const B = [-42, 84];  // far shoulder

export const MOOD_POSE = { happy: 'open', thinking: 'chin', proud: 'hips', surprised: 'handsup', worried: 'clasp', confused: 'scratch' };

const REST_B = [B, [-66, 150], [-64, 214]];
const REST_F = [F, [62, 150], [60, 216]];

// Each pose: [far arm, near arm, which arms sit in front of the body, hand shapes]
const DEFS = {
  rest:    { back: REST_B, front: REST_F },
  open:    { back: REST_B, front: [F, [80, 152], [114, 124]], hand: 'palm' },
  wave:    { back: REST_B, front: [F, [94, 78], [98, 12]], hand: 'palm' },
  chin:    { back: [B, [-28, 164], [42, 152]], front: [F, [78, 142], [26, 54]], backInFront: true },
  hips:    { back: [B, [-94, 150], [-58, 216]], front: [F, [96, 150], [58, 218]] },
  handsup: { back: [B, [-88, 66], [-96, 2]], front: [F, [90, 66], [100, 2]], hand: 'palm' },
  clasp:   { back: [B, [-50, 164], [4, 142]], front: [F, [60, 164], [16, 140]], backInFront: true },
  scratch: { back: [B, [-86, 42], [-42, -40]], front: REST_F, backInFront: true },
  point:   { back: REST_B, front: [F, [98, 106], [150, 98]], hand: 'point' },
  shrug:   { back: [B, [-86, 142], [-108, 104]], front: [F, [86, 142], [108, 104]], hand: 'palm' },
  phone:   { back: REST_B, front: [F, [68, 172], [34, 130]] },
};

const S = (c, w) => `stroke="${c.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

/** One arm: an inked sleeve along shoulder, elbow, hand, then the hand. */
export function drawArm(pts, look, c, hand = 'fist') {
  const d = `M${pts.map((p) => p.join(' ')).join(' L')}`;
  const [hx, hy] = pts[2];
  const [ex, ey] = pts[1];
  const ang = Math.atan2(hy - ey, hx - ex) * 180 / Math.PI;
  let h = `<circle cx="${hx}" cy="${hy}" r="12" fill="${look.skin}" ${S(c, 3)}/>`;
  if (hand === 'palm') h = `<g transform="translate(${hx} ${hy}) rotate(${ang})"><path d="M-6 -12 C6 -15 16 -8 16 0 C16 8 6 14 -6 12 C-12 8 -12 -8 -6 -12 Z" fill="${look.skin}" ${S(c, 3)}/><path d="M2 -12 C6 -20 12 -18 10 -10" fill="${look.skin}" ${S(c, 2.6)}/></g>`;
  if (hand === 'point') h = `<g transform="translate(${hx} ${hy}) rotate(${ang})"><path d="M6 -4 L24 -4" ${S(c, 10)}/><path d="M6 -4 L24 -4" stroke="${look.skin}" stroke-width="5" stroke-linecap="round"/><circle r="12" fill="${look.skin}" ${S(c, 3)}/></g>`;
  return `<path d="${d}" fill="none" ${S(c, 26)}/><path d="${d}" fill="none" stroke="${look.cloth}" stroke-width="20" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${c.ink}" stroke-opacity="0.16" stroke-width="7" stroke-linecap="round" transform="translate(-4 3)"/>${h}`;
}

/** POSES[name](look) returns { back, front } SVG strings. */
export const POSES = Object.fromEntries(Object.entries(DEFS).map(([name, p]) => [name, (look) => {
  const c = look.c;
  const far = drawArm(p.back, look, c, p.hand === 'point' ? 'fist' : p.hand);
  const near = drawArm(p.front, look, c, p.hand);
  return p.backInFront ? { back: '', front: far + near } : { back: far, front: near };
}]));

/** Things held in a pose (a phone in the hand). */
export function drawProp(pose, c) {
  if (pose !== 'phone') return '';
  return `<g transform="translate(34 118) rotate(-12)"><rect x="-13" y="-24" width="26" height="44" rx="5" fill="${c.phone}" ${S(c, 2.6)}/>
    <rect x="-9" y="-19" width="18" height="32" rx="2" fill="${c.glow}" opacity="0.85"/></g>`;
}
