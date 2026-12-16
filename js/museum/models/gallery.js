// II.T Tool Gallery: a glass-fronted walnut wall cabinet of eight stylized AI "tools" (no real logos).
// Origin at floor center, back at z = 0 (stands against a wall), front +z.
import { THREE, WING, FONT, PI, G, V, at, rot, MX, rbox, box, cyl, sph, torus, tube, rod, plane, textTexture, roundRect, mergeStatic } from './kit.js';
import { PM, JEWEL } from './pedestal.js';

export const CAB = { w: 1.8, h: 2.3, d: 0.5, base: 0.34 };

function tag(text) {
  const tex = textTexture(256, 64, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#E9CC74'); grd.addColorStop(1, '#A57E25');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.fillStyle = '#33240A'; c.font = `800 34px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 2);
  });
  return new THREE.MeshStandardMaterial({ map: tex, metalness: 0.6, roughness: 0.35 });
}

/* Eight small tool emblems, each about 0.2 m, sitting on y = 0. */
const TOOLS = [
  ['Chat', (n) => { // speech bubble with three dots
    const g = G(); const s = new THREE.Shape();
    s.moveTo(-0.08, -0.04); s.lineTo(0.08, -0.04); s.quadraticCurveTo(0.1, -0.04, 0.1, -0.02); s.lineTo(0.1, 0.05); s.quadraticCurveTo(0.1, 0.07, 0.08, 0.07);
    s.lineTo(-0.08, 0.07); s.quadraticCurveTo(-0.1, 0.07, -0.1, 0.05); s.lineTo(-0.1, -0.02); s.quadraticCurveTo(-0.1, -0.04, -0.08, -0.04);
    const bub = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), MX.glow(n));
    bub.position.set(0, 0.1, -0.015); g.add(bub);
    const tail = cyl(0.0001, 0.025, 0.05, MX.glow(n), 3); tail.position.set(-0.05, 0.045, 0); tail.rotation.z = 0.5; g.add(tail);
    for (const x of [-0.045, 0, 0.045]) g.add(at(sph(0.012, MX.white(), 10, 8), x, 0.115, 0.025));
    return g;
  }],
  ['Search', () => { // magnifier over a document
    const g = G();
    g.add(rot(at(rbox(0.12, 0.16, 0.01, 0.004, MX.paper()), -0.02, 0.09, -0.02), -0.15, 0, 0));
    for (let i = 0; i < 5; i++) g.add(rot(at(box(0.08 - (i % 2) * 0.02, 0.006, 0.002, MX.matte('#8A867C', 0.8)), -0.025, 0.14 - i * 0.022, -0.011 + i * 0.003), -0.15, 0, 0));
    const m = G(); m.position.set(0.04, 0.09, 0.04); m.rotation.z = -0.5;
    m.add(torus(0.045, 0.008, MX.brass(), 8, 24), rot(cyl(0.042, 0.042, 0.004, MX.glassFront(), 20), PI / 2, 0, 0), at(rbox(0.016, 0.08, 0.016, 0.006, PM.walnut()), 0, -0.085, 0));
    g.add(m);
    return g;
  }],
  ['Write', (n) => { // fountain pen with a glowing nib and sparkle
    const g = G();
    const pen = G(); pen.position.set(0, 0.1, 0); pen.rotation.z = -0.7;
    pen.add(cyl(0.014, 0.014, 0.16, MX.inkGloss(), 12), at(cyl(0.0001, 0.014, 0.04, MX.glow(n), 12), 0, 0.1, 0), at(torus(0.0145, 0.003, MX.brass(), 4, 14), 0, 0.06, 0));
    pen.children.at(-1).rotation.x = PI / 2;
    g.add(pen, at(rbox(0.16, 0.006, 0.11, 0.003, MX.paper()), 0, 0.003, 0));
    for (const [x, y, s] of [[0.07, 0.17, 1], [0.1, 0.13, 0.6]]) { const st = G(); st.position.set(x, y, 0); st.scale.setScalar(s); st.add(rbox(0.008, 0.04, 0.008, 0.003, MX.lamp()), rot(rbox(0.008, 0.04, 0.008, 0.003, MX.lamp()), 0, 0, PI / 2)); g.add(st); }
    return g;
  }],
  ['Math', (n) => { // calculator with glowing display
    const g = G(); const c = G(); c.position.set(0, 0.09, 0); c.rotation.x = -0.25;
    c.add(rbox(0.12, 0.17, 0.025, 0.012, MX.matte('#2B2B2B', 0.4)), at(rbox(0.09, 0.035, 0.006, 0.004, MX.glow(n)), 0, 0.05, 0.013));
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) c.add(at(rbox(0.022, 0.018, 0.008, 0.004, r === 3 && k === 2 ? MX.plastic('#E8A317') : MX.plastic('#E8E2D6')), -0.03 + k * 0.03, 0.01 - r * 0.024, 0.014));
    g.add(c); return g;
  }],
  ['Voice', (n) => { // studio microphone on a stand
    const g = G();
    g.add(at(cyl(0.05, 0.055, 0.012, MX.inkGloss(), 20), 0, 0.006, 0), at(cyl(0.006, 0.006, 0.08, MX.chrome(), 8), 0, 0.05, 0));
    g.add(at(torus(0.035, 0.005, MX.chrome(), 6, 18, PI), 0, 0.11, 0));
    const cap = lathe2([[0.0001, 0], [0.026, 0.006], [0.03, 0.03], [0.03, 0.07], [0.024, 0.09], [0.0001, 0.1]], MX.steel());
    cap.position.y = 0.09; g.add(cap, at(torus(0.031, 0.004, MX.glow(n), 6, 18), 0, 0.14, 0));
    g.children.at(-1).rotation.x = PI / 2;
    return g;
  }],
  ['Images', (n) => { // framed picture with a brush
    const g = G();
    const tex = textTexture(128, 96, (c, w, h) => {
      c.fillStyle = '#CFE3F2'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8A317'; c.beginPath(); c.arc(w * 0.72, h * 0.3, 12, 0, PI * 2); c.fill();
      c.fillStyle = WING[1]; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.45); c.lineTo(w * 0.6, h * 0.75); c.lineTo(w * 0.8, h * 0.55); c.lineTo(w, h); c.fill();
    });
    g.add(rot(at(rbox(0.16, 0.12, 0.012, 0.004, MX.brass()), 0, 0.09, -0.02), -0.12, 0, 0));
    g.add(rot(at(plane(0.14, 0.1, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })), 0, 0.09, -0.0125), -0.12, 0, 0));
    const br = G(); br.position.set(0.07, 0.06, 0.04); br.rotation.z = 0.6;
    br.add(cyl(0.006, 0.006, 0.11, PM.walnut(), 8), at(cyl(0.008, 0.007, 0.015, MX.chrome(), 8), 0, 0.06, 0), at(cyl(0.0001, 0.009, 0.03, MX.glow(n), 8), 0, 0.082, 0));
    g.add(br); return g;
  }],
  ['Flashcards', (n) => { // a fanned stack of cards
    const g = G();
    for (let i = 0; i < 4; i++) { const c = rbox(0.13, 0.085, 0.004, 0.003, i === 3 ? MX.glow(n) : MX.paper()); c.position.set(-0.01 + i * 0.008, 0.06 + i * 0.012, -0.02 + i * 0.012); c.rotation.set(-0.2, 0, 0.25 - i * 0.12); g.add(c); }
    return g;
  }],
  ['Code', (n) => { // a monitor with glowing brackets
    const g = G();
    g.add(at(rbox(0.07, 0.01, 0.05, 0.004, MX.steel()), 0, 0.005, 0), at(rbox(0.015, 0.05, 0.015, 0.005, MX.steel()), 0, 0.03, 0));
    g.add(at(rbox(0.17, 0.11, 0.015, 0.008, MX.inkGloss()), 0, 0.11, 0));
    const tex = textTexture(128, 80, (c, w, h) => { c.fillStyle = '#121A2E'; c.fillRect(0, 0, w, h); c.fillStyle = '#C9A8F2'; c.font = `900 44px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('</>', w / 2, h / 2 + 2); });
    g.add(at(plane(0.15, 0.09, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })), 0, 0.11, 0.008));
    return g;
  }],
];
function lathe2(pts, m) { return new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 18), m); }

/** The cabinet body and the eight tools. Returns { cabinet, tools } groups, both at the cabinet origin. */
export function buildGalleryCabinet(n = 2) {
  const { w, h, d, base } = CAB;
  const st = G();
  const wal = PM.walnut(), dark = PM.walnutDark(), gold = PM.gold();
  st.add(at(rbox(w + 0.1, base, d + 0.06, 0.02, dark), 0, base / 2, d / 2));
  st.add(at(box(w + 0.04, 0.03, 0.02, gold), 0, base - 0.03, d + 0.035));
  const top = h - 0.18;
  st.add(at(box(w, top - base, 0.04, MX.matte(JEWEL[n] || '#1C3A9E', 0.95)), 0, (top + base) / 2, 0.03));
  for (const x of [-w / 2, w / 2]) st.add(at(rbox(0.08, top - base, d, 0.01, wal), x, (top + base) / 2, d / 2));
  st.add(at(rbox(w + 0.12, 0.1, d + 0.08, 0.02, dark), 0, top + 0.05, d / 2), at(rbox(w + 0.2, 0.06, d + 0.12, 0.015, wal), 0, top + 0.13, d / 2));
  st.add(at(box(w + 0.14, 0.025, 0.02, gold), 0, top + 0.01, d + 0.045));
  // Pediment crest
  const crest = tube([[-0.45, top + 0.16, d], [0, top + 0.36, d], [0.45, top + 0.16, d]], 0.02, gold, 20, 6);
  st.add(crest, at(sph(0.05, gold, 12, 8), 0, top + 0.37, d));
  const shelves = [base, base + 0.62, base + 1.22]; // the bottom row stands on the cabinet floor
  shelves.slice(1).forEach((y) => st.add(at(box(w - 0.08, 0.03, d - 0.08, wal), 0, y - 0.015, d / 2), at(box(w - 0.08, 0.012, 0.012, gold), 0, y - 0.03, d - 0.04)));
  // Glass doors: brass frames and mullions (glass panes added separately)
  for (const x of [-w / 4, w / 4]) {
    for (const y of [base + 0.01, top - 0.01]) st.add(at(box(w / 2 - 0.02, 0.025, 0.025, gold), x, y, d));
    for (const xx of [x - w / 4 + 0.02, x + w / 4 - 0.02]) st.add(at(box(0.025, top - base, 0.025, gold), xx, (top + base) / 2, d));
    for (const y of shelves.slice(1)) st.add(at(box(w / 2 - 0.02, 0.012, 0.02, gold), x, y + 0.03, d));
    st.add(at(sph(0.018, gold, 10, 8), x + (x < 0 ? w / 4 - 0.06 : -w / 4 + 0.06), (top + base) / 2, d + 0.02));
  }
  const cabinet = mergeStatic(st);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, top - base), MX.glassFront());
  glass.position.set(0, (top + base) / 2, d + 0.005); glass.renderOrder = 3; cabinet.add(glass);
  // Tools on small brass risers with name plates, 3 + 3 + 2
  const tools = G();
  // Two, four, two: keeps every tool clear of the doors' center stiles
  const rows = [[0, 1], [2, 3, 4, 5], [6, 7]];
  rows.forEach((row, r) => {
    const y = shelves[2 - r];
    row.forEach((ti, k) => {
      const x = row.length === 2 ? (k ? 0.45 : -0.45) : -0.66 + k * 0.44;
      const slot = G(); slot.position.set(x, y, d / 2 + 0.02);
      const riser = G();
      riser.add(at(cyl(0.11, 0.12, 0.03, PM.walnutDark(), 24), 0, 0.015, 0), at(torus(0.115, 0.005, gold, 6, 28), 0, 0.03, 0));
      riser.children.at(-1).rotation.x = PI / 2;
      slot.add(mergeStatic(riser));
      const [name, make] = TOOLS[ti];
      const t = mergeStatic(make(n)); t.position.y = 0.03; t.scale.setScalar(1.45); slot.add(t);
      const pl = plane(0.12, 0.03, tag(name)); pl.position.set(0, 0.016, 0.121); slot.add(pl);
      tools.add(slot);
    });
  });
  return { cabinet, tools };
}
