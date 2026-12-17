// Body parts: each is an input (a sense) or a brain structure. sense() turns the world into the brain's input numbers.

export const PARTS = {
  nose: { name: 'Nose', unlock: 0, cost: 0.2, inputs: 3,
    teach: 'A nose is a simple input: which way the nearest food (or the next flag) is, and how close.' },
  eyes: { name: 'Eyes', unlock: 0, cost: 0.6, inputs: 20,
    teach: 'Eyes turn the scene into features: numbers for how near, how red, green and blue each thing ahead is.' },
  whiskers: { name: 'Whiskers', unlock: 0, cost: 0.1, inputs: 2,
    teach: 'Whiskers are a touch sensor: one yes-or-no input for each side when it brushes a wall, thorn or water.' },
  memory: { name: 'Memory loop', unlock: 3, cost: 0.4, inputs: 3,
    teach: 'A memory loop feeds the brain its own last thoughts, a recurrent loop that lets it remember what just happened.' },
  antennae: { name: 'Antennae', unlock: 6, cost: 0.8, inputs: 7,
    teach: 'Antennae are attention: the brain scores every nearby thing and focuses on the ones that matter most.' },
  fins: { name: 'Fins', unlock: 4, cost: 0.3, inputs: 0,
    teach: 'Fins are a new way to act, not a new sense: the same brain can now swim through water, slowly.' },
};
export const SENSE_ORDER = ['nose', 'eyes', 'whiskers', 'antennae', 'memory'];
export const OUTPUTS = ['Turn', 'Speed', 'Eat'];
export const NEURONS = { min: 2, max: 16, cost: 0.1 };
export const RAYS = [-1.0472, -0.5236, 0, 0.5236, 1.0472]; // eye directions, left to right, 120 degrees in all
export const MEMORY_CELLS = 3;
const RC = RAYS.map(Math.cos), RS = RAYS.map(Math.sin);

const has = (body, id) => body.senses.includes(id);

// Sensor inputs only. The memory loop's 3 cells live inside the brain (brain.nMem), after the inputs.
export function inputCount(body) {
  let n = 0;
  for (const id of body.senses) if (id !== 'memory' && PARTS[id]) n += PARTS[id].inputs;
  return n;
}
export const memoryCells = (body) => (has(body, 'memory') ? MEMORY_CELLS : 0);

// One label per row of the brain's first layer except the bias: sensor inputs, then memory cells.
export function inputLabels(body) {
  const out = [];
  for (const id of SENSE_ORDER) {
    if (!has(body, id)) continue;
    if (id === 'nose') out.push('Smell: to the side', 'Smell: ahead', 'Smell: strength');
    if (id === 'eyes') for (let i = 1; i <= 5; i++) out.push(`Eye ${i}: near`, `Eye ${i}: red`, `Eye ${i}: green`, `Eye ${i}: blue`);
    if (id === 'whiskers') out.push('Whisker: left', 'Whisker: right');
    if (id === 'antennae') out.push('Antennae: to the side', 'Antennae: ahead', 'Antennae: red', 'Antennae: green', 'Antennae: blue', 'Antennae: spiky', 'Antennae: size');
    if (id === 'memory') for (let i = 1; i <= MEMORY_CELLS; i++) out.push(`Memory ${i}`);
  }
  return out;
}

export function energyCost(body) {
  let e = 1 + body.neurons * NEURONS.cost + (body.move === 'fins' ? PARTS.fins.cost : 0);
  for (const id of body.senses) if (PARTS[id]) e += PARTS[id].cost;
  return Math.round(e * 100) / 100;
}

export const unlocked = (rep) => Object.keys(PARTS).filter((id) => PARTS[id].unlock <= rep);

// Collision helpers shared with world.js.
export function inRect(x, y, r, b) {
  const cx = x < b.x ? b.x : x > b.x + b.w ? b.x + b.w : x;
  const cy = y < b.y ? b.y : y > b.y + b.h ? b.y + b.h : y;
  return (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r;
}
export function blocked(world, x, y, r, fins, thorns = true) {
  if (x < r || y < r || x > world.w - r || y > world.h - r) return true;
  for (const b of world.walls) if (inRect(x, y, r, b)) return true;
  if (thorns) for (const t of world.thorns) if ((x - t.x) ** 2 + (y - t.y) ** 2 < (t.r + r) ** 2) return true;
  if (!fins) for (const p of world.water) if ((x - p.x) ** 2 + (y - p.y) ** 2 < (p.r + r) ** 2) return true;
  return false;
}

function rayRect(ox, oy, dx, dy, b, best) {
  let t0 = 0, t1 = best;
  if (Math.abs(dx) < 1e-9) { if (ox < b.x || ox > b.x + b.w) return best; } else {
    let a = (b.x - ox) / dx, c = (b.x + b.w - ox) / dx;
    if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return best;
  }
  if (Math.abs(dy) < 1e-9) { if (oy < b.y || oy > b.y + b.h) return best; } else {
    let a = (b.y - oy) / dy, c = (b.y + b.h - oy) / dy;
    if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return best;
  }
  return t0 < best ? t0 : best;
}

const WALL = 0.5, THORN = [0.3, 0.35, 0.18], FLAG = [0.95, 0.95, 0.9];
// Scratch lists, reused every step: the circles (food, thorns, the next flag) and walls an eye ray could hit.
const CX = new Float64Array(1024), CY = new Float64Array(1024), CR = new Float64Array(1024), CC = new Float64Array(3072), WI = new Int32Array(1024);
function add(nc, fx, fy, r, col, R, ch, sh) { // keep a circle if it is in front and in range of the eyes
  const rr = R + r;
  if (fx * ch + fy * sh <= -r || fx * fx + fy * fy >= rr * rr) return nc;
  CX[nc] = fx; CY[nc] = fy; CR[nc] = r; CC[3 * nc] = col[0]; CC[3 * nc + 1] = col[1]; CC[3 * nc + 2] = col[2];
  return nc + 1;
}

function look(agent, world, inp, k, ch, sh) {
  const L = world.light, R = 3 + 7 * L, ax = agent.x, ay = agent.y, objs = world.objects, eaten = agent.eaten;
  let nc = 0, nw = 0;
  for (let i = 0; i < objs.length; i++) if (!eaten[i]) nc = add(nc, objs[i].x - ax, objs[i].y - ay, objs[i].r, objs[i].feat, R, ch, sh);
  for (let i = 0; i < world.thorns.length; i++) { const t = world.thorns[i]; nc = add(nc, t.x - ax, t.y - ay, t.r, THORN, R, ch, sh); }
  const g = world.goals[agent.next];
  if (g) nc = add(nc, g.x - ax, g.y - ay, g.r, FLAG, R, ch, sh);
  if (world.lamp) { // messenger: the doors always; the lamp only while it is lit
    for (let i = 0; i < world.doors.length; i++) { const d = world.doors[i]; nc = add(nc, d.x - ax, d.y - ay, d.r, d.feat, R, ch, sh); }
    if (agent.hold > 0) nc = add(nc, world.lamp.x - ax, world.lamp.y - ay, world.lamp.r, world.lampColors[world.cues[agent.round % world.cues.length]], R, ch, sh);
  }
  for (let i = 0; i < world.walls.length; i++) {
    const w = world.walls[i], cx = ax < w.x ? w.x : ax > w.x + w.w ? w.x + w.w : ax, cy = ay < w.y ? w.y : ay > w.y + w.h ? w.y + w.h : ay;
    if ((cx - ax) ** 2 + (cy - ay) ** 2 < R * R) WI[nw++] = i;
  }
  for (let r = 0; r < 5; r++) {
    const dx = ch * RC[r] - sh * RS[r], dy = sh * RC[r] + ch * RS[r];
    const tx = dx > 1e-9 ? (world.w - ax) / dx : dx < -1e-9 ? -ax / dx : Infinity;
    const ty = dy > 1e-9 ? (world.h - ay) / dy : dy < -1e-9 ? -ay / dy : Infinity;
    let best = Math.min(R, tx, ty), col = -1;
    for (let i = 0; i < nw; i++) { const b = rayRect(ax, ay, dx, dy, world.walls[WI[i]], best); if (b < best) { best = b; col = -1; } }
    for (let c = 0; c < nc; c++) {
      const t = CX[c] * dx + CY[c] * dy, rad = CR[c];
      if (t < -rad || t - rad > best) continue;
      const p2 = CX[c] * CX[c] + CY[c] * CY[c] - t * t;
      if (p2 > rad * rad) continue;
      const hit = t - Math.sqrt(rad * rad - p2);
      if (hit < best) { best = hit < 0 ? 0 : hit; col = 3 * c; }
    }
    agent.rays[r] = best;
    const o = k + 4 * r;
    if (best < R) { inp[o] = 1 - best / R; inp[o + 1] = (col < 0 ? WALL : CC[col]) * L; inp[o + 2] = (col < 0 ? WALL : CC[col + 1]) * L; inp[o + 3] = (col < 0 ? WALL : CC[col + 2]) * L; }
    else inp[o] = inp[o + 1] = inp[o + 2] = inp[o + 3] = 0;
  }
}

// Fills agent.inputs in SENSE_ORDER (memory excluded) and returns it. Antennae also fill agent.attn.
export function sense(agent, world, brain = agent.brain) {
  const inp = agent.inputs, s = agent.body.senses, H = agent.heading, ch = Math.cos(H), sh = Math.sin(H);
  const objs = world.objects, eaten = agent.eaten, ax = agent.x, ay = agent.y;
  let k = 0;
  if (s.includes('nose')) {
    let tx = 0, ty = 0, found = false;
    if (world.goals.length) {
      const g = world.goals[agent.next];
      if (g) { tx = g.x; ty = g.y; found = true; }
    } else {
      let bd = Infinity; // the nearest food not behind it: what it has walked past no longer pulls it back
      for (let i = 0; i < objs.length; i++) {
        if (eaten[i]) continue;
        const dx = objs[i].x - ax, dy = objs[i].y - ay, d = dx * dx + dy * dy;
        if (d < bd && dx * ch + dy * sh > -0.5 * Math.sqrt(d)) { bd = d; tx = objs[i].x; ty = objs[i].y; found = true; }
      }
    }
    if (found) {
      const dx = tx - ax, dy = ty - ay, d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
      inp[k] = (dy * ch - dx * sh) / d; inp[k + 1] = (dx * ch + dy * sh) / d; inp[k + 2] = Math.exp(-d / 8);
    } else inp[k] = inp[k + 1] = inp[k + 2] = 0;
    k += 3;
  }
  if (s.includes('eyes')) { look(agent, world, inp, k, ch, sh); k += 20; }
  if (s.includes('whiskers')) {
    const fins = agent.body.move === 'fins';
    inp[k] = blocked(world, ax + Math.cos(H - 0.6) * 0.95, ay + Math.sin(H - 0.6) * 0.95, 0.1, fins) ? 1 : 0;
    inp[k + 1] = blocked(world, ax + Math.cos(H + 0.6) * 0.95, ay + Math.sin(H + 0.6) * 0.95, 0.1, fins) ? 1 : 0;
    k += 2;
  }
  if (s.includes('antennae')) { attend(agent, objs, brain.q, ch, sh, inp, k); k += 7; }
  return inp;
}

const SCORES = new Float32Array(1024);
// Real softmax attention: score each object within 5 units by q . features - 0.3 distance.
function attend(agent, objs, q, ch, sh, inp, k) {
  const eaten = agent.eaten, attn = agent.attn, pool = agent._pool || (agent._pool = []);
  let max = -Infinity, sum = 0, m = 0;
  for (let i = 0; i < objs.length; i++) {
    SCORES[i] = NaN;
    if (eaten[i]) continue;
    const o = objs[i], ex = o.x - agent.x, ey = o.y - agent.y, d2 = ex * ex + ey * ey;
    if (d2 > 25) continue;
    const d = Math.sqrt(d2);
    if (d > 5) continue;
    let s = -0.3 * d;
    if (q) for (let f = 0; f < 5; f++) s += q[f] * o.feat[f];
    SCORES[i] = s; if (s > max) max = s;
  }
  for (let j = 0; j < 7; j++) inp[k + j] = 0;
  for (let i = 0; i < objs.length; i++) if (SCORES[i] === SCORES[i]) sum += (SCORES[i] = Math.exp(SCORES[i] - max));
  for (let i = 0; i < objs.length; i++) {
    if (SCORES[i] !== SCORES[i]) continue;
    const o = objs[i], w = SCORES[i] / sum, dx = (o.x - agent.x) / 5, dy = (o.y - agent.y) / 5;
    inp[k] += w * (dy * ch - dx * sh); inp[k + 1] += w * (dx * ch + dy * sh);
    for (let f = 0; f < 5; f++) inp[k + 2 + f] += w * o.feat[f];
    const slot = pool[m] || (pool[m] = { obj: null, w: 0 });
    slot.obj = o; slot.w = w; attn[m++] = slot;
  }
  attn.length = m;
}
