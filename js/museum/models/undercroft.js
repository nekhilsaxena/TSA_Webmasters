// The Undercroft (wing 6): survey instruments for taking models apart, in iron, brass and glowing turquoise.
import { G, V, at, rot, MX, box, cyl, sph, torus, rod } from './kit.js';
import { PM } from './pedestal.js';

const base = (g, w = 0.62, d = 0.42) => g.add(at(box(w, 0.05, d, PM.walnutDark()), 0, 0.025, 0), at(box(w - 0.06, 0.012, d - 0.06, MX.brass()), 0, 0.056, 0));

export const UNDER = {
  /* Train a network: a brass lattice of nodes, 2 inputs, two hidden layers, one output, the wires glowing turquoise. */
  'U.1'(n) {
    const g = G(); base(g);
    const layers = [2, 4, 4, 1], xs = [-0.24, -0.08, 0.08, 0.24];
    const pts = layers.map((k, i) => Array.from({ length: k }, (_, j) => V(xs[i], 0.42 + (j - (k - 1) / 2) * 0.11, 0)));
    for (let i = 0; i < pts.length - 1; i++) for (const a of pts[i]) for (const b of pts[i + 1]) g.add(rod(a, b, 0.0035, MX.softGlow(n), 6));
    pts.flat().forEach((p, i) => g.add(at(sph(0.026, i % 3 ? MX.brass() : MX.glow(n), 14, 10), p.x, p.y, p.z)));
    for (const x of [-0.27, 0.27]) g.add(at(cyl(0.008, 0.008, 0.5, MX.darkBrass(), 8), x, 0.31, -0.05));
    g.userData.motion = 'sway';
    return g;
  },
  /* Inside a CNN: a drawn shape on a slate, then three glass plates of shrinking feature maps. */
  'U.2'(n) {
    const g = G(); base(g, 0.7);
    g.add(at(box(0.2, 0.2, 0.012, MX.matte('#2B2A28', 0.9)), -0.24, 0.3, 0));
    g.add(at(rot(torus(0.055, 0.006, MX.paper(), 6, 24), 0, 0, 0), -0.24, 0.3, 0.008));
    [[0.18, -0.04], [0.13, 0.12], [0.08, 0.25]].forEach(([s, x], i) => {
      const k = 4 - i;
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) {
        g.add(at(box(s / k - 0.004, s / k - 0.004, 0.006, (a + b + i) % 3 ? MX.softGlow(n) : MX.glow(n)), x, 0.3 + (a - (k - 1) / 2) * (s / k), (b - (k - 1) / 2) * (s / k) * 0.15));
      }
      g.add(at(cyl(0.006, 0.006, 0.2, MX.darkBrass(), 8), x, 0.15, 0));
    });
    g.add(rod(V(-0.13, 0.3, 0), V(0.3, 0.3, 0), 0.003, MX.brass(), 6));
    g.userData.motion = 'sway';
    return g;
  },
  /* Attention, by hand: six small mirrors on posts, one beam splitting between them by weight. */
  'U.3'(n) {
    const g = G(); base(g, 0.7, 0.46);
    const w = [0.08, 0.5, 0.05, 0.12, 0.2, 0.05];
    w.forEach((k, i) => {
      const x = -0.27 + i * 0.108, mirror = G();
      mirror.add(at(cyl(0.006, 0.006, 0.18, MX.darkBrass(), 8), 0, 0.15, 0));
      mirror.add(at(rot(cyl(0.035, 0.035, 0.008, MX.chrome(), 20), Math.PI / 2, 0, 0), 0, 0.27, 0));
      mirror.add(at(rot(torus(0.036, 0.004, MX.brass(), 6, 24), 0, 0, 0), 0, 0.27, 0));
      mirror.rotation.y = 0.5 - i * 0.18; mirror.position.set(x, 0, -0.08);
      g.add(mirror);
      g.add(rod(V(0, 0.42, 0.16), V(x, 0.27, -0.08), 0.0015 + k * 0.009, MX.glow(n), 6)); // thicker beam, more weight
    });
    g.add(at(sph(0.028, MX.lamp(), 14, 10), 0, 0.42, 0.16));
    g.add(rod(V(0, 0.06, 0.16), V(0, 0.4, 0.16), 0.007, MX.darkBrass(), 8));
    g.userData.motion = 'sway';
    return g;
  },
  /* The agent loop: a brass belt round four stations (plan, tools, write, check); the checker glows. */
  'U.4'(n) {
    const g = G(); base(g, 0.66, 0.66);
    g.add(at(rot(torus(0.22, 0.016, PM.iron(), 8, 48), Math.PI / 2, 0, 0), 0, 0.12, 0));
    g.add(at(rot(torus(0.22, 0.006, MX.brass(), 6, 48), Math.PI / 2, 0, 0), 0, 0.14, 0));
    [0, 1, 2, 3].forEach((i) => {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.sin(a) * 0.22, z = Math.cos(a) * 0.22;
      const st = at(box(0.1, 0.12, 0.1, i === 3 ? MX.glow(n) : PM.walnutDark()), x, 0.22, z);
      st.rotation.y = a; g.add(st);
      g.add(at(box(0.11, 0.012, 0.11, MX.brass()), x, 0.286, z));
    });
    for (let i = 0; i < 3; i++) { const a = i * 2.1; g.add(at(box(0.04, 0.03, 0.03, MX.paper()), Math.sin(a) * 0.22, 0.16, Math.cos(a) * 0.22)); }
    g.add(at(cyl(0.03, 0.04, 0.2, MX.darkBrass(), 14), 0, 0.16, 0));
    g.add(at(sph(0.04, MX.lamp(), 14, 10), 0, 0.3, 0));
    g.userData.motion = 'turn';
    return g;
  },
};
// shortcut: code models only; add rooms-6.glb (blender/models/rooms.py) for a Blender remaster later.
