// The Workshop (wing 5): a maker's instruments in walnut, brass, copper and ivory, one per room.
import {
  THREE, WING, FONT, PI, G, V, at, rot, MX, rbox, box, cyl, sph, torus, lathe, tube, rod, plane, textTexture, roundRect,
} from './kit.js';
import { PM } from './pedestal.js';

const TOPAZ = WING[5];
/** A small card texture: lines of "writing", some picked out in the wing's copper. */
function cardTex(lines, { bg = '#F6EEDC', title = '' } = {}) {
  return textTexture(256, 192, (c, w, h) => {
    c.fillStyle = bg; roundRect(c, 0, 0, w, h, 14); c.fill();
    c.strokeStyle = 'rgba(110,70,30,0.5)'; c.lineWidth = 3; roundRect(c, 8, 8, w - 16, h - 16, 10); c.stroke();
    if (title) { c.fillStyle = TOPAZ; c.font = `800 24px ${FONT}`; c.fillText(title, 22, 42); }
    lines.forEach((len, i) => { c.fillStyle = i % 3 === 1 ? TOPAZ : '#3A2A1A'; c.fillRect(22, (title ? 64 : 34) + i * 22, (w - 44) * len, 8); });
  });
}
const cardM = (t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide });

export const WORKSHOP = {
  /* Prompt like a pro: a walnut writing slope, a prompt card with its key words in copper, a quill in a brass inkwell. */
  'W.1'(n) {
    const g = G(), wal = PM.walnut(), brass = MX.brass();
    const slope = G(); slope.position.set(0, 0.1, 0); slope.rotation.x = -0.32;
    slope.add(rbox(0.62, 0.05, 0.42, 0.012, wal), at(box(0.6, 0.006, 0.02, brass), 0, 0.028, 0.2));
    slope.add(at(rot(plane(0.42, 0.3, cardM(cardTex([0.9, 0.7, 0.85, 0.6, 0.8], { title: 'Goal, context, format' }))), -PI / 2, 0, 0), -0.04, 0.03, 0));
    g.add(slope, at(rbox(0.62, 0.1, 0.46, 0.012, PM.walnutDark()), 0, 0.05, 0.02));
    // Inkwell and quill
    g.add(at(lathe([[0, 0], [0.06, 0], [0.065, 0.04], [0.04, 0.07], [0.025, 0.08], [0, 0.08]], brass, 20), 0.36, 0.0, 0.08));
    g.add(at(cyl(0.024, 0.024, 0.006, MX.ink(), 14), 0.36, 0.08, 0.08));
    const quill = tube([V(0.36, 0.07, 0.08), V(0.33, 0.3, 0.02), V(0.26, 0.5, -0.06)], 0.006, MX.paper(), 12, 5);
    g.add(quill);
    for (let i = 0; i < 8; i++) { const t = 0.35 + i * 0.08; g.add(at(rot(box(0.07 - i * 0.005, 0.004, 0.02, MX.paper()), 0.3, 0.5, -0.5), 0.36 - t * 0.2, 0.07 + t * 0.48, 0.08 - t * 0.27)); }
    // A pair of brass calipers: precision
    g.add(at(rot(box(0.26, 0.012, 0.02, brass), 0, 0.5, 0), -0.36, 0.16, 0.16), at(rot(box(0.012, 0.012, 0.08, brass), 0, 0.5, 0), -0.46, 0.16, 0.2));
    g.add(at(rot(box(0.012, 0.012, 0.08, brass), 0, 0.5, 0), -0.3, 0.16, 0.12));
    g.scale.setScalar(1.15);
    g.userData.motion = 'sway';
    return g;
  },

  /* Research with a copilot: a stack of sources under a brass magnifying glass, a compass on top. */
  'W.2'(n) {
    const g = G(), brass = MX.brass();
    [['#5A2A14', 0.5, 0.34, 0.08, 0.0], ['#1D2D86', 0.46, 0.32, 0.07, 0.12], ['#0E5A3D', 0.42, 0.3, 0.06, -0.08]].reduce((y, [hex, w, d, hgt, ry]) => {
      const b = G(); b.position.set(0, y + hgt / 2, 0); b.rotation.y = ry;
      b.add(rbox(w, hgt, d, 0.01, MX.matte(hex, 0.6)), at(box(w - 0.03, hgt - 0.014, d + 0.004, MX.paper()), 0.016, 0, 0));
      b.add(at(box(0.012, hgt + 0.002, d + 0.006, brass), -w / 2 + 0.05, 0, 0));
      g.add(b);
      return y + hgt;
    }, 0);
    const top = 0.21;
    g.add(at(cyl(0.07, 0.07, 0.02, brass, 24), 0.1, top + 0.01, 0.02), at(cyl(0.06, 0.06, 0.004, MX.paper(), 24), 0.1, top + 0.022, 0.02));
    g.add(at(rot(box(0.006, 0.002, 0.1, MX.wingMatte(3)), 0, 0.7, 0), 0.1, top + 0.026, 0.02));
    // The magnifier leans against the stack, its lens a little glowing
    const mag = G(); mag.position.set(-0.24, 0.24, 0.14); mag.rotation.set(0.2, 0.4, 0.5);
    mag.add(rot(torus(0.12, 0.014, brass, 10, 40), 0, 0, 0), at(cyl(0.016, 0.02, 0.26, PM.walnutDark(), 12), 0, -0.25, 0));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.115, 32), MX.glassFront()); lens.renderOrder = 2; mag.add(lens);
    g.add(mag, at(sph(0.15, MX.halo(TOPAZ), 16, 12), -0.24, 0.24, 0.14));
    g.scale.setScalar(1.25);
    g.userData.motion = 'turn';
    return g;
  },

  /* Build your own chatbot: a brass automaton bust with copper eyes, a speech grille and a rulebook on its stand. */
  'W.3'(n) {
    const g = G(), brass = MX.brass(), dark = MX.darkBrass();
    g.add(at(cyl(0.2, 0.24, 0.06, PM.walnutDark(), 32), 0, 0.03, 0), at(torus(0.2, 0.01, brass, 6, 32), 0, 0.06, 0));
    g.children.at(-1).rotation.x = PI / 2;
    g.add(at(lathe([[0, 0], [0.18, 0], [0.16, 0.08], [0.1, 0.16], [0.06, 0.2], [0, 0.2]], brass, 28), 0, 0.06, 0)); // shoulders
    const head = G(); head.position.set(0, 0.38, 0);
    head.add(rbox(0.26, 0.24, 0.22, 0.05, brass));
    for (const x of [-0.06, 0.06]) head.add(at(rot(cyl(0.035, 0.035, 0.02, dark, 16), PI / 2, 0, 0), x, 0.03, 0.11), at(sph(0.026, MX.glow(5), 14, 10), x, 0.03, 0.12));
    for (let i = 0; i < 4; i++) head.add(at(box(0.12, 0.008, 0.01, dark), 0, -0.05 - i * 0.016, 0.112));    // speech grille
    for (const x of [-1, 1]) head.add(at(rot(cyl(0.03, 0.03, 0.02, dark, 16), 0, 0, PI / 2), x * 0.14, 0.02, 0));
    head.add(rod(V(0, 0.12, 0), V(0, 0.22, 0), 0.008, brass, 8), at(sph(0.022, MX.glow(5), 12, 8), 0, 0.23, 0));
    g.add(head, at(sph(0.12, MX.halo(TOPAZ), 16, 12), 0, 0.41, 0.1));
    // The rulebook it follows, open on the stand
    const book = G(); book.position.set(0.24, 0.08, 0.14); book.rotation.set(-0.5, -0.5, 0);
    for (const s of [-1, 1]) book.add(at(rot(plane(0.1, 0.13, cardM(cardTex([0.8, 0.6, 0.9, 0.5]))), 0, s * 0.18, 0), s * 0.05, 0, 0));
    g.add(book);
    g.scale.setScalar(1.2);
    g.userData.motion = 'sway';
    return g;
  },

  /* Feed it good data: a brass hopper pouring a balanced mix of glass beads into a measuring jar. */
  'W.4'(n) {
    const g = G(), brass = MX.brass();
    g.add(at(rbox(0.5, 0.04, 0.36, 0.01, PM.walnutDark()), 0, 0.02, 0));
    // The measuring jar with gilt marks
    const jar = lathe([[0, 0], [0.11, 0], [0.12, 0.02], [0.12, 0.3], [0.1, 0.33], [0.1, 0.35]], MX.glassFront(), 28);
    jar.position.set(0, 0.04, 0); jar.renderOrder = 2; g.add(jar);
    for (let i = 1; i <= 4; i++) g.add(at(box(0.04, 0.004, 0.004, brass), 0.09, 0.04 + i * 0.06, 0.08));
    const colors = ['#C2412D', '#2F45B5', '#1F7A55', '#E8A317'];
    const r = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(11);
    for (let i = 0; i < 46; i++) {
      const a = r() * PI * 2, rr = Math.sqrt(r()) * 0.09, y = 0.07 + Math.floor(i / 9) * 0.035 + r() * 0.02;
      g.add(at(sph(0.02, MX.plastic(colors[i % 4]), 10, 8), Math.cos(a) * rr, y, Math.sin(a) * rr));
    }
    // The hopper on a brass arm, a stream of beads falling into the jar
    g.add(rod(V(-0.2, 0.04, -0.12), V(-0.2, 0.62, -0.12), 0.012, brass, 10), rod(V(-0.2, 0.6, -0.12), V(0, 0.6, -0.04), 0.01, brass, 8));
    g.add(at(lathe([[0.02, 0], [0.03, 0.02], [0.14, 0.14], [0.15, 0.16]], brass, 28), 0, 0.46, 0));
    for (let i = 0; i < 5; i++) g.add(at(sph(0.018, MX.plastic(colors[(i + 1) % 4]), 10, 8), (i % 2) * 0.01, 0.43 - i * 0.03, 0));
    g.scale.setScalar(1.25);
    g.userData.motion = 'turn';
    return g;
  },

  /* Test before you trust: a big brass gauge whose needle rests in the green, with a rack of labelled test tubes. */
  'W.5'(n) {
    const g = G(), brass = MX.brass();
    g.add(at(rbox(0.6, 0.05, 0.34, 0.012, PM.walnutDark()), 0, 0.025, 0));
    g.add(rod(V(-0.06, 0.05, -0.08), V(-0.06, 0.32, -0.08), 0.014, brass, 10), rod(V(0.06, 0.05, -0.08), V(0.06, 0.32, -0.08), 0.014, brass, 10));
    const face = textTexture(256, 256, (c, w) => {
      c.fillStyle = '#F7F0DC'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, PI * 2); c.fill();
      const arc = (a0, a1, col) => { c.strokeStyle = col; c.lineWidth = 18; c.beginPath(); c.arc(w / 2, w / 2, 96, a0, a1); c.stroke(); };
      arc(PI * 0.8, PI * 1.25, '#C2412D'); arc(PI * 1.25, PI * 1.75, '#E8A317'); arc(PI * 1.75, PI * 2.2, '#1F7A55');
      c.strokeStyle = '#2A1C0A'; c.lineWidth = 3;
      for (let i = 0; i <= 14; i++) { const a = PI * 0.8 + (i / 14) * PI * 1.4; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 82, w / 2 + Math.sin(a) * 82); c.lineTo(w / 2 + Math.cos(a) * 70, w / 2 + Math.sin(a) * 70); c.stroke(); }
      c.fillStyle = '#2A1C0A'; c.font = `800 26px ${FONT}`; c.textAlign = 'center'; c.fillText('accuracy', w / 2, w * 0.78);
    });
    const dial = G(); dial.position.set(0, 0.48, -0.06);
    dial.add(rot(cyl(0.19, 0.2, 0.06, brass, 40), PI / 2, 0, 0), at(rot(torus(0.19, 0.016, MX.darkBrass(), 8, 40), 0, 0, 0), 0, 0, 0.03));
    dial.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.175, 40), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 })), 0, 0, 0.031));
    const needle = at(box(0.008, 0.15, 0.004, MX.ink()), 0, 0, 0.036); needle.geometry = needle.geometry.clone().translate(0, 0.06, 0); needle.rotation.z = -0.75; dial.add(needle);
    dial.add(at(sph(0.018, brass, 12, 8), 0, 0, 0.04), at(new THREE.Mesh(new THREE.CircleGeometry(0.175, 40), MX.glassFront()), 0, 0, 0.045));
    g.add(dial);
    // Test tubes in a rack, each with a tag
    g.add(at(box(0.44, 0.03, 0.08, PM.walnut()), 0, 0.1, 0.1), at(box(0.44, 0.03, 0.08, PM.walnut()), 0, 0.2, 0.1));
    ['#1F7A55', '#1F7A55', '#E8A317', '#1F7A55', '#C2412D'].forEach((hex, i) => {
      const x = -0.18 + i * 0.09;
      g.add(at(cyl(0.022, 0.022, 0.2, MX.glassFront(), 14), x, 0.16, 0.1), at(cyl(0.018, 0.018, 0.08 + (i % 3) * 0.02, MX.plastic(hex), 12), x, 0.1 + (i % 3) * 0.01, 0.1));
      g.children.at(-2).renderOrder = 2;
    });
    g.scale.setScalar(1.2);
    g.userData.motion = 'sway';
    return g;
  },

  /* Ship it responsibly: a ship in a bottle on a walnut cradle, its sails in ivory with copper pennants. */
  'W.6'(n) {
    const g = G(), sail = new THREE.MeshStandardMaterial({ color: '#F6EEDC', roughness: 0.8, side: THREE.DoubleSide });
    for (const x of [-0.2, 0.2]) g.add(at(rbox(0.06, 0.08, 0.2, 0.01, PM.walnutDark()), x, 0.04, 0));
    g.add(at(rbox(0.56, 0.02, 0.12, 0.006, PM.walnut()), 0, 0.01, 0));
    const ship = G(); ship.position.set(0, 0.2, 0);
    const bottle = lathe([[0, -0.32], [0.13, -0.32], [0.15, -0.28], [0.15, 0.2], [0.07, 0.3], [0.05, 0.34], [0.05, 0.4], [0.055, 0.41]], MX.glassFront(), 32);
    bottle.rotation.z = -PI / 2; bottle.renderOrder = 3; ship.add(bottle);
    ship.add(at(rot(cyl(0.05, 0.05, 0.05, PM.walnut(), 16), 0, 0, PI / 2), 0.38, 0, 0));   // the cork
    // Inside: a sea of copper glass, a hull, masts and sails
    ship.add(at(rot(cyl(0.135, 0.135, 0.5, MX.softGlow(2), 24), 0, 0, PI / 2), -0.02, -0.08, 0));
    ship.children.at(-1).scale.set(1, 1, 0.5);
    const hull = new THREE.Shape([V(-0.17, 0), V(0.17, 0), V(0.13, -0.05), V(-0.12, -0.05)].map((p) => new THREE.Vector2(p.x, p.y)));
    const hm = new THREE.Mesh(new THREE.ExtrudeGeometry(hull, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035), PM.copper());
    ship.add(at(hm, -0.03, -0.01, 0));
    for (const [x, h] of [[-0.1, 0.18], [0.03, 0.22]]) {
      ship.add(at(cyl(0.004, 0.004, h, PM.walnutDark(), 6), x, h / 2, 0));
      ship.add(at(plane(0.09, h * 0.65, sail), x + 0.005, h * 0.5, 0.004));
      ship.add(at(plane(0.04, 0.018, new THREE.MeshStandardMaterial({ color: TOPAZ, roughness: 0.6, side: THREE.DoubleSide })), x + 0.02, h + 0.004, 0));
    }
    ship.add(at(sph(0.2, MX.halo(TOPAZ), 16, 12), -0.02, 0, 0));
    ship.children.at(-1).scale.set(1.5, 0.8, 0.8);
    g.add(ship);
    g.scale.setScalar(1.2);
    g.userData.motion = 'turn';
    return g;
  },
};
