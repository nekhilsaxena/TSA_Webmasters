// Poses and faces for the dig crew. Pure data, no three.js: Euler radians applied to <who>-arm-l, -arm-r and -head.
export const POSE_RIG = {
  idle: { armL: [0, 0, 0.08], armR: [0, 0, -0.08], head: [0, 0, 0], tool: null },
  wave: { armL: [0, 0, 0.08], armR: [0, 0, -2.6], head: [0, 0.15, 0.05], tool: null },
  point: { armL: [0, 0, 0.08], armR: [0, 0.6, -1.5], head: [0, -0.35, 0], tool: null },
  shrug: { armL: [-0.25, 0, 0.6], armR: [-0.25, 0, -0.6], head: [0, 0, 0.18], tool: null },
  hold: { armL: [0, 0, 0.08], armR: [-1.1, 0.4, -0.3], head: [0.12, 0, 0], tool: 'hold' },
  dig: { armL: [-0.9, 0, 0.3], armR: [-1.3, 0, -0.3], head: [0.25, 0, 0], tool: 'dig' },
};

export const TOOLS = {
  pip: { hold: 'pip-lamp-hand', dig: 'pip-pick' },
  mica: { hold: 'mica-tablet', dig: 'mica-probe' },
  flint: { hold: 'flint-loupe', dig: 'flint-hammer' },
};

// Geode is a floating crystal with one gold eye: mood is its eye colour, glow and tilt.
const GEODE = {
  happy: { eye: 0xf2c14e, glow: 0.8, tilt: 0.1 },
  confused: { eye: 0xf2c14e, glow: 0.5, tilt: 0.35 },
  thinking: { eye: 0xe0a93b, glow: 0.4, tilt: -0.2 },
  surprised: { eye: 0xfff2b0, glow: 1, tilt: 0 },
  worried: { eye: 0xc98a2b, glow: 0.3, tilt: -0.3 },
  proud: { eye: 0xffd873, glow: 0.9, tilt: 0.15 },
};

export const lookFor = (who, mood) => (who === 'geode' ? GEODE[mood] || GEODE.happy : { face: `${who}-face-${mood}` });
