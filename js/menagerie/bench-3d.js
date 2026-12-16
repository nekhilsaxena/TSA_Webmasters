// The brain bench's network in 3D, drawn big in a gilt-framed glass case above the creature on its plinth: every
// input (grouped by sense), neuron and action is a bead, every connection a thread, gilt when it pushes up, silver
// when it holds back, thicker when stronger, dark when cut. Beads and threads glow with what flows through them
// while the creature works. Same interface as bench-net.js's createNet, so bench.js drives either one.
import { inputLabels, OUTPUTS } from './parts.js';
import { GROUPS } from './bench-net.js';
import { MAT } from './stage/look.js';
import { benchSet } from './bench-3d-set.js';
import { tags } from './workbench-tags.js';

const X = { in: -0.95, hid: 0, out: 0.95 }, HIGH = 1.45, R = { in: 0.02, hid: 0.04, out: 0.06 };
const SAY = [(v) => (v > 0.15 ? 'right' : v < -0.15 ? 'left' : 'straight'), (v) => `${Math.round((v + 1) * 50)}%`, (v) => (v > 0 ? 'biting' : 'not biting')];

export function createNet3D(stage, el, brain, body, on) {
  const { THREE } = stage, setup = benchSet(stage, brain, body), labels = inputLabels(body);
  const nIn = brain.nIn + brain.nMem, nH = brain.nHid, nO = brain.nOut;
  const COL = { pos: new THREE.Color('#F2C94C'), neg: new THREE.Color('#A9C1FF'), cut: new THREE.Color('#4A4036'), pick: new THREE.Color('#FFF6DA'), dim: new THREE.Color('#3A2C1C') };
  const root = new THREE.Group();
  root.position.set(0, 0.95, -0.25);
  stage.set.add(root);

  // The case: dark glass in a gilt frame. It is also what the pointer hits; picks are found on screen from there.
  const W = 2.9, H = HIGH + 0.36, CX = 0.15; // wider on the right, for the actions' names
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: '#0D0907', roughness: 0.7, transparent: true, opacity: 0.78 }));
  pane.position.set(CX, HIGH / 2 + 0.04, -0.04);
  root.add(pane);
  for (const [x, y, w, h] of [[CX, H, W + 0.06, 0.03], [CX, 0, W + 0.06, 0.03], [CX - W / 2, H / 2, 0.03, H], [CX + W / 2, H / 2, 0.03, H]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), MAT.gilt);
    bar.position.set(x, y + 0.04 - H / 2 + HIGH / 2, -0.04);
    root.add(bar);
  }

  /* ---------- Beads, laid out like the flat bench: inputs grouped by sense, the always-on row last ---------- */
  const units = [], groups = [];
  let u = 0, group = null;
  for (let i = 0; i <= nIn; i++) {
    const g = i < nIn ? GROUPS[labels[i].split(/[ :]/)[0]] || '' : 'Always on';
    if (g !== group) { if (i) u += 1.2; groups.push({ name: g, from: u }); group = g; }
    else if (g === 'Eyes' && /: near$/.test(labels[i])) u += 0.35; // a breath between eye rays
    units.push(u); groups[groups.length - 1].to = u; u += 1;
  }
  const step = Math.min(0.075, HIGH / u), top = (HIGH + (u - 1) * step) / 2;
  const spread = (n, gap) => Array.from({ length: n }, (_, k) => HIGH / 2 + ((n - 1) / 2 - k) * gap);
  const ys = { in: units.map((x) => top - x * step), hid: spread(nH + 1, Math.min(0.16, HIGH / (nH + 1))), out: spread(nO, 0.4) };
  const ball = new THREE.SphereGeometry(1, 20, 14), nodes = [], cols = { in: [], hid: [], out: [] };
  for (const kind of ['in', 'hid', 'out']) ys[kind].forEach((y, i) => {
    const bias = (kind === 'in' && i === nIn) || (kind === 'hid' && i === nH);
    const mat = new THREE.MeshStandardMaterial({ color: '#1E150E', roughness: 0.3, emissive: COL.dim, emissiveIntensity: 0.5 });
    const mesh = new THREE.Mesh(ball, mat);
    mesh.scale.setScalar(R[kind] * (bias ? 0.75 : 1));
    mesh.position.set(X[kind], y, 0);
    root.add(mesh);
    const n = { kind, i, mesh, mat, bias, v: bias ? 1 : 0, at: nodes.length };
    nodes.push(n); cols[kind].push(n);
  });
  root.updateMatrixWorld(true);
  for (const n of nodes) n.world = n.mesh.getWorldPosition(new THREE.Vector3());
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 40), MAT.gilt);
  ring.visible = false; root.add(ring);

  /* ---------- Threads: one instanced cylinder each ---------- */
  const wires = [];
  for (let i = 0; i <= nIn; i++) for (let j = 0; j < nH; j++) wires.push({ layer: 1, k: i * nH + j, a: cols.in[i], b: cols.hid[j] });
  for (let j = 0; j <= nH; j++) for (let o = 0; o < nO; o++) wires.push({ layer: 2, k: j * nO + o, a: cols.hid[j], b: cols.out[o] });
  const Y = new THREE.Vector3(0, 1, 0);
  for (const w of wires) {
    const d = w.b.mesh.position.clone().sub(w.a.mesh.position);
    w.len = d.length(); w.mid = w.a.mesh.position.clone().addScaledVector(d, 0.5);
    w.quat = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()); w.flow = 0.35;
  }
  const index = (layer, k) => (layer === 1 ? k : (nIn + 1) * nH + k);
  const threads = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }), wires.length);
  root.add(threads);

  /* ---------- Name tags ---------- */
  const tag = tags(stage, el), world = (x, y) => root.localToWorld(new THREE.Vector3(x, y, 0));
  for (const g of groups) tag.add(g.name, world(X.in - 0.07, top - ((g.from + g.to) / 2) * step), { ax: '-100%', cls: 'mg-bench-tag3d' });
  [['Senses', X.in], ['Neurons', X.hid], ['Actions', X.out]].forEach(([t, x]) => tag.add(t, world(x, HIGH + 0.1), { cls: 'mg-bench-tag3d is-head' }));
  const outTags = cols.out.map((n, o) => tag.add(OUTPUTS[o], world(X.out + 0.1, ys.out[o]), { ax: '0', cls: 'mg-bench-tag3d is-out' }));
  const hoverTag = tag.add('', new THREE.Vector3(), { ay: '-160%', cls: 'mg-bench-tag3d is-hover' });
  hoverTag.el.hidden = true;

  /* ---------- Painting ---------- */
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color();
  let picked = null, hotW = new Set(), hotN = new Set(), focus = false;
  const isPicked = (w) => picked?.kind === 'wire' && picked.layer === w.layer && picked.k === w.k;
  function refresh() {
    for (const w of wires) {
      const v = brain[`w${w.layer}`][w.k], cut = brain[`cut${w.layer}`][w.k];
      const r = (cut ? 0.0016 : 0.002 + Math.min(0.009, Math.abs(v) * 0.003)) * (isPicked(w) ? 1.8 : 1);
      threads.setMatrixAt(index(w.layer, w.k), M.compose(w.mid, w.quat, S.set(r, w.len, r)));
    }
    threads.instanceMatrix.needsUpdate = true;
    setup.creature.setBrain(brain);
    paint();
  }
  function paint() {
    for (const w of wires) {
      const v = brain[`w${w.layer}`][w.k], cut = brain[`cut${w.layer}`][w.k], idx = index(w.layer, w.k);
      let b = cut ? 0.55 : 0.18 + 0.82 * w.flow;
      if (focus) b = hotW.has(idx) ? Math.max(b, 0.75) : b * 0.1;
      C.copy(isPicked(w) ? COL.pick : cut ? COL.cut : v < 0 ? COL.neg : COL.pos).multiplyScalar(b);
      threads.setColorAt(idx, C);
    }
    threads.instanceColor.needsUpdate = true;
    for (const n of nodes) {
      const off = n.kind === 'hid' && !n.bias && brain.off[n.i], s = Math.min(1, Math.abs(n.v));
      n.mat.emissive.copy(n.v < 0 ? COL.neg : COL.pos).lerp(COL.dim, off ? 1 : 1 - s);
      n.mat.emissiveIntensity = off ? 0.1 : (0.35 + s * 2.4) * (focus && !hotN.has(n.at) ? 0.25 : 1);
    }
  }

  /** Light with one step's activations: beads glow, threads carry what flows through them; the creature too. */
  function light(act, mem, agent) {
    if (!act) return;
    const val = (i) => (i < brain.nIn ? act.in[i] || 0 : i < nIn ? mem?.[i - brain.nIn] || 0 : 1);
    cols.in.forEach((n) => { n.v = val(n.i); });
    cols.hid.forEach((n) => { n.v = n.bias ? 1 : act.hid[n.i]; });
    cols.out.forEach((n, o) => { n.v = act.out[o]; outTags[o].el.textContent = `${OUTPUTS[o]}: ${SAY[o](act.out[o])}`; });
    for (const w of wires) w.flow = Math.min(1, Math.abs(w.a.v * brain[`w${w.layer}`][w.k]) / 1.5);
    setup.creature.light(act);
    if (agent) setup.creature.speed = agent.speed / 3;
    paint();
  }
  function highlight(set) {
    focus = !!set;
    hotW = new Set((set?.wires || []).map(([layer, k]) => index(layer, k)));
    hotN = new Set((set?.nodes || []).map(([kind, i]) => cols[kind][i]?.at));
    paint();
  }
  function mark(sel) {
    picked = sel;
    const n = sel && sel.kind !== 'wire' ? cols[sel.kind][sel.i] : null, w = sel?.kind === 'wire' ? wires[index(sel.layer, sel.k)] : null;
    ring.visible = !!n;
    if (n) { ring.position.copy(n.mesh.position); ring.scale.setScalar(n.mesh.scale.x * 1.7); }
    setup.tweezersTo(n ? n.world : w ? root.localToWorld(w.mid.clone()) : null);
    refresh();
  }

  /* ---------- Picking on screen: the nearest bead, else the nearest thread ---------- */
  const v = new THREE.Vector3();
  function nearest(e) {
    const r = stage.canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const scr = nodes.map((n) => { v.copy(n.world).project(stage.camera); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height]; });
    let best = null, bd = Infinity;
    nodes.forEach((n, k) => { const d = Math.hypot(scr[k][0] - px, scr[k][1] - py); if (d < { in: 7, hid: 11, out: 15 }[n.kind] && d < bd) { bd = d; best = n; } });
    if (best) return { kind: best.kind, i: best.i };
    for (const w of wires) {
      const [ax, ay] = scr[w.a.at], [bx, by] = scr[w.b.at], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(ax + t * dx - px, ay + t * dy - py);
      if (d < 5 && d < bd) { bd = d; best = w; }
    }
    return best ? { kind: 'wire', layer: best.layer, k: best.k } : null;
  }
  const nameOf = (s) => (s.kind === 'wire' ? `${(s.layer === 1 ? labels[Math.floor(s.k / nH)] || 'Always on' : `Neuron ${Math.floor(s.k / nO) + 1}`)} to ${s.layer === 1 ? `neuron ${s.k % nH + 1}` : OUTPUTS[s.k % nO]}`
    : s.kind === 'in' ? labels[s.i] || 'Always on' : s.kind === 'hid' ? (s.i < nH ? `Neuron ${s.i + 1}` : 'Always on') : OUTPUTS[s.i]);
  let tracing = -1;
  const move = (e) => {
    const s = nearest(e);
    hoverTag.el.hidden = !s;
    if (s) {
      hoverTag.el.textContent = nameOf(s);
      hoverTag.at = s.kind === 'wire' ? root.localToWorld(wires[index(s.layer, s.k)].mid.clone()) : cols[s.kind][s.i].world;
    }
    const o = s?.kind === 'out' ? s.i : -1;
    if (o !== tracing) { tracing = o; on.trace(o < 0 ? null : o); }
  };
  const leave = () => { hoverTag.el.hidden = true; if (tracing >= 0) { tracing = -1; on.trace(null); } };
  stage.canvas.addEventListener('pointermove', move);
  stage.canvas.addEventListener('pointerleave', leave);
  stage.pickable(pane, (e) => on.select(nearest(e)));

  refresh();
  return {
    refresh, light, highlight, mark, snip: () => setup.snip(),
    dispose() {
      stage.canvas.removeEventListener('pointermove', move);
      stage.canvas.removeEventListener('pointerleave', leave);
      threads.dispose(); ball.dispose(); setup.dispose();
    },
  };
}
