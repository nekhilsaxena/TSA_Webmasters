// The Lab (wing 4): Victorian science-lab instruments in brass, glass and dark wood with amethyst glow.
import {
  THREE, C, WING, FONT, PI, G, V, at, rot, MX, rbox, box, cyl, sph, torus, lathe, tube, rod, plane, textTexture, roundRect,
} from './kit.js';
import { PM } from './pedestal.js';

const AM = WING[4];
function label(text, w, h, bg = '#F3E6C4', fg = '#2A1C0A') {
  const tex = textTexture(128, Math.round((128 * h) / w), (c, cw, ch) => {
    c.fillStyle = bg; c.fillRect(0, 0, cw, ch);
    c.fillStyle = fg; c.font = `800 ${Math.round(ch * 0.62)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cw / 2, ch / 2 + 2);
  });
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
}

export const LAB = {
  /* Teach a camera: brass-and-walnut box camera on a tripod, glowing lens. */
  'L.1'(n) {
    const g = G();
    const wal = PM.walnut(), brass = MX.brass();
    // Tripod
    const head = V(0, 0.42, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2 + PI / 6, foot = V(Math.cos(a) * 0.26, 0.0, Math.sin(a) * 0.26);
      g.add(rod(head, foot, 0.014, wal, 8), at(cyl(0.016, 0.01, 0.04, brass, 8), foot.x, 0.02, foot.z));
      g.add(at(sph(0.016, brass, 8, 6), head.x + (foot.x - head.x) * 0.45, head.y + (foot.y - head.y) * 0.45, head.z + (foot.z - head.z) * 0.45));
    }
    g.add(at(cyl(0.07, 0.06, 0.04, brass, 20), 0, 0.44, 0), at(cyl(0.012, 0.012, 0.1, brass, 8), 0, 0.33, 0));
    // Camera body with brass corners
    const cam = G(); cam.position.set(0, 0.6, -0.04);
    cam.add(rbox(0.3, 0.26, 0.26, 0.02, wal));
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cam.add(at(rbox(0.04, 0.04, 0.04, 0.01, brass), x * 0.14, y * 0.12, z * 0.12));
    cam.add(at(rbox(0.31, 0.02, 0.27, 0.006, brass), 0, -0.12, 0));
    // Bellows: stepped leather folds out to the lens board
    const leather = MX.matte('#2A1A12', 0.75);
    for (let i = 0; i < 6; i++) { const s = 0.24 - i * 0.018; cam.add(at(rbox(s, s, 0.03, 0.008, i % 2 ? leather : MX.matte('#3A2519', 0.75)), 0, 0, 0.145 + i * 0.026)); }
    cam.add(at(rbox(0.16, 0.16, 0.025, 0.006, wal), 0, 0, 0.31));
    const lens = G(); lens.position.set(0, 0, 0.33); lens.rotation.x = PI / 2;
    lens.add(cyl(0.06, 0.065, 0.06, brass, 24), at(cyl(0.052, 0.058, 0.03, MX.darkBrass(), 24), 0, 0.045, 0), at(torus(0.06, 0.006, brass, 6, 24), 0, 0.03, 0));
    lens.children.at(-1).rotation.x = PI / 2;
    lens.add(at(sph(0.048, MX.glow(4), 20, 12), 0, 0.045, 0));
    lens.children.at(-1).scale.y = 0.35;
    cam.add(lens);
    cam.add(at(sph(0.09, MX.halo(AM), 16, 12), 0, 0, 0.38));
    // Viewfinder, crank and a leather strap handle
    cam.add(at(rbox(0.08, 0.05, 0.1, 0.008, brass), 0.06, 0.16, -0.02), at(rot(cyl(0.012, 0.012, 0.04, brass, 10), 0, 0, PI / 2), 0.17, 0.02, -0.04));
    cam.add(at(rbox(0.012, 0.06, 0.012, 0.004, brass), 0.19, -0.01, -0.04), at(sph(0.014, wal, 8, 6), 0.19, -0.05, -0.04));
    cam.add(tube([[-0.1, 0.13, -0.06], [0, 0.18, -0.06], [0.1, 0.13, -0.06]], 0.008, leather, 12, 5));
    g.add(cam);
    g.scale.setScalar(1.3);
    g.userData.motion = 'sway';
    return g;
  },

  /* Break it on purpose: a balance piled lopsided with labeled weights, one pan crashing down. */
  'L.2'(n) {
    const g = G();
    const brass = MX.brass(), dark = PM.walnutDark();
    g.add(at(rbox(0.7, 0.05, 0.36, 0.012, dark), 0, 0.025, 0));
    g.add(lathe([[0, 0], [0.12, 0], [0.12, 0.02], [0.06, 0.05], [0.03, 0.08], [0.025, 0.5], [0.04, 0.52], [0, 0.53]], brass, 20));
    g.children.at(-1).position.y = 0.05;
    const tilt = 0.42;
    const beam = G(); beam.position.set(0, 0.56, 0); beam.rotation.z = tilt;
    beam.add(rot(cyl(0.014, 0.014, 0.66, brass, 10), 0, 0, PI / 2), at(sph(0.03, brass, 12, 8), 0, 0, 0));
    beam.add(at(rot(cyl(0.004, 0.008, 0.16, MX.ink(), 6), 0, 0, 0), 0, 0.09, 0));
    g.add(beam);
    // Pans hang from the beam ends (world positions after the tilt)
    const cat = label('cat', 0.05, 0.022), dog = label('dog', 0.05, 0.022, '#E9D9F2', '#2A1040');
    const ends = [-0.33, 0.33].map((x) => V(Math.cos(tilt) * x, 0.56 + Math.sin(tilt) * x, 0));
    const weight = (m, x, y, z, s = 1, r = 0) => {
      s *= 1.3;
      const w = G(); w.position.set(x, y, z); w.rotation.z = r; w.scale.setScalar(s);
      w.add(at(cyl(0.035, 0.038, 0.05, brass, 16), 0, 0.025, 0), at(cyl(0.012, 0.012, 0.02, brass, 10), 0, 0.06, 0), at(sph(0.016, brass, 10, 6), 0, 0.075, 0));
      w.add(at(plane(0.05, 0.022, m), 0, 0.026, 0.0375));
      return w;
    };
    ends.forEach((e, k) => {
      const panY = k === 0 ? 0.075 : e.y - 0.2;
      for (const [dx, dz] of [[0.07, 0], [-0.035, 0.06], [-0.035, -0.06]]) g.add(rod(e, V(e.x + dx, panY + 0.01, dz), 0.003, brass, 5));
      g.add(at(cyl(0.11, 0.07, 0.025, brass, 24), e.x, panY, 0));
      if (k === 0) { // the heavy side: a pile of cat weights
        [[-0.05, 0, 0.02], [0.03, 0, -0.03], [-0.01, 0, 0.06], [0.04, 0, 0.05], [-0.02, 0.05, 0.0], [0.02, 0.05, 0.03]].forEach(([x, y, z]) => g.add(weight(cat, e.x + x, panY + 0.012 + y, z, 0.9)));
      } else g.add(weight(dog, e.x, panY + 0.012, 0, 0.8));
    });
    // Two cat weights that tumbled off
    g.add(weight(cat, -0.13, 0.08, 0.15, 0.9, 1.3), weight(cat, -0.3, 0.05, 0.13, 0.9, PI / 2));
    g.scale.setScalar(1.2);
    g.userData.motion = 'sway';
    return g;
  },

  /* Ghostwriter: an antique typewriter whose paper has glowing words. */
  'L.3'(n) {
    const g = G();
    const black = MX.inkGloss(), brass = MX.brass(), chrome = MX.chrome();
    g.add(at(rbox(0.56, 0.1, 0.38, 0.03, black), 0, 0.06, 0));
    const bed = G(); bed.position.set(0, 0.11, 0.08); bed.rotation.x = 0.28;
    bed.add(rbox(0.52, 0.04, 0.24, 0.015, black));
    const capM = MX.matte('#F3EBDD', 0.5);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 10 - (r === 3 ? 3 : 0); c++) {
      const x = -0.2 + c * 0.044 + (r % 2) * 0.02, z = 0.09 - r * 0.05;
      bed.add(at(cyl(0.004, 0.004, 0.04, chrome, 6), x, 0.03, z), at(cyl(0.017, 0.017, 0.008, chrome, 14), x, 0.05, z), at(cyl(0.014, 0.014, 0.01, capM, 14), x, 0.053, z));
    }
    bed.add(at(rbox(0.2, 0.016, 0.03, 0.006, capM), 0.02, 0.05, 0.13));
    g.add(bed);
    // Typebar basket fanning under the platen
    for (let i = 0; i < 19; i++) { const a = PI * 0.15 + (i / 18) * PI * 0.7; g.add(rod(V(Math.cos(a) * 0.16, 0.13, -0.02 + Math.sin(a) * 0.04), V(Math.cos(a) * 0.04, 0.2, -0.06), 0.003, chrome, 4)); }
    // Carriage: platen roller, knobs, return lever, gold pinstripe
    g.add(at(rbox(0.58, 0.06, 0.12, 0.02, black), 0, 0.2, -0.12));
    g.add(at(rot(cyl(0.045, 0.045, 0.5, MX.ink(), 24), 0, 0, PI / 2), 0, 0.26, -0.11));
    for (const x of [-0.28, 0.28]) g.add(at(rot(cyl(0.035, 0.035, 0.04, brass, 18), 0, 0, PI / 2), x, 0.26, -0.11));
    g.add(tube([[-0.27, 0.27, -0.06], [-0.33, 0.3, -0.02], [-0.36, 0.3, 0.04]], 0.006, chrome, 10, 5), at(sph(0.014, chrome, 8, 6), -0.36, 0.3, 0.04));
    g.add(at(box(0.5, 0.006, 0.003, brass), 0, 0.08, 0.1905));
    // Paper with glowing words: a paper map and a matching emissive map
    const words = (glow) => (c, w, h) => {
      c.fillStyle = glow ? '#000000' : '#FBF7EC'; c.fillRect(0, 0, w, h);
      c.font = `500 22px ${FONT}`; c.textBaseline = 'alphabetic';
      const lines = [['The', 'museum', 'was', 'quiet'], ['until', 'the', 'machine', 'learned'], ['to', 'write', 'like', 'me.'], ['It', 'guessed', 'each', 'next'], ['word', 'from', 'mine.']];
      lines.forEach((ln, i) => {
        let x = 24;
        ln.forEach((wd, j) => {
          const lit = (i + j) % 3 === 1;
          if (glow) { if (lit) { c.fillStyle = '#E9D6FF'; c.fillText(wd, x, 60 + i * 36); } }
          else { c.fillStyle = lit ? AM : '#2A2A2A'; c.fillText(wd, x, 60 + i * 36); }
          x += c.measureText(wd + ' ').width;
        });
      });
    };
    const paperM = new THREE.MeshStandardMaterial({ map: textTexture(256, 256, words(false)), emissive: '#FFFFFF', emissiveMap: textTexture(256, 256, words(true)), emissiveIntensity: 1.6, roughness: 0.9, side: THREE.DoubleSide });
    const paper = plane(0.34, 0.34, paperM); paper.position.set(0, 0.44, -0.14); paper.rotation.x = -0.18; g.add(paper);
    g.add(at(box(0.32, 0.012, 0.02, chrome), 0, 0.3, -0.06));
    g.scale.setScalar(1.2);
    g.userData.motion = 'sway';
    return g;
  },

  /* One neuron, learning: a brass neuron fed by adjustable dials, lighting an output bulb. */
  'L.4'(n) {
    const g = G();
    const brass = MX.brass(), dark = PM.walnutDark();
    g.add(at(rbox(0.82, 0.05, 0.4, 0.015, dark), 0, 0.025, 0), at(box(0.8, 0.008, 0.01, brass), 0, 0.03, 0.2));
    const face = textTexture(128, 128, (c, w) => {
      c.fillStyle = '#F7F0DC'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, PI * 2); c.fill();
      c.strokeStyle = '#2A1C0A'; c.lineWidth = 2;
      for (let i = 0; i <= 10; i++) { const a = PI * 0.8 + (i / 10) * PI * 1.4; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 54, w / 2 + Math.sin(a) * 54); c.lineTo(w / 2 + Math.cos(a) * (i % 5 ? 46 : 40), w / 2 + Math.sin(a) * (i % 5 ? 46 : 40)); c.stroke(); }
      c.fillStyle = '#2A1C0A'; c.font = `800 16px ${FONT}`; c.textAlign = 'center'; c.fillText('weight', w / 2, w * 0.78);
    });
    const faceM = new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 });
    const body = V(0.08, 0.36, 0);
    [[-0.3, 0.2, 0.08, -0.6], [-0.3, 0.38, 0.0, 0.4], [-0.3, 0.56, -0.08, 1.2]].forEach(([x, y, z, ang], i) => {
      const d = G(); d.position.set(x, y, z);
      d.add(rot(cyl(0.065, 0.07, 0.035, brass, 24), PI / 2, 0, 0), at(new THREE.Mesh(new THREE.CircleGeometry(0.056, 24), faceM), 0, 0, 0.018));
      const needle = at(box(0.004, 0.045, 0.002, MX.wingMatte(3)), 0, 0, 0.02); needle.geometry = needle.geometry.clone().translate(0, 0.02, 0); needle.rotation.z = ang; d.add(needle);
      d.add(at(rot(cyl(0.018, 0.018, 0.03, MX.ink(), 12), 0, 0, PI / 2), -0.08, 0, 0));
      d.add(at(rot(cyl(0.01, 0.01, 0.03, brass, 8), PI / 2, 0, 0), 0, 0, 0.022));
      d.rotation.y = 0.35;
      g.add(d, rod(V(x, 0.05, z), V(x, y - 0.07, z), 0.008, brass, 8));
      g.add(tube([V(x + 0.07, y, z), V((x + body.x) / 2, (y + body.y) / 2 + 0.03, z / 2), body], 0.006 + i * 0.004, brass, 16, 6));
    });
    g.add(at(sph(0.085, brass, 24, 16), body.x, body.y, body.z), at(torus(0.09, 0.008, MX.darkBrass(), 6, 28), body.x, body.y, body.z));
    g.add(at(sph(0.035, MX.glow(4), 14, 10), body.x, body.y + 0.08, 0.04), rod(V(body.x, 0.05, 0), V(body.x, body.y - 0.08, 0), 0.012, brass, 10));
    // Bias knob on top
    g.add(at(cyl(0.03, 0.035, 0.03, MX.ink(), 16), body.x, body.y + 0.1, 0), at(cyl(0.005, 0.005, 0.05, brass, 6), body.x, body.y + 0.13, 0));
    // Output to a glowing bulb
    const out = V(0.33, 0.42, 0);
    g.add(tube([V(body.x + 0.08, body.y, 0), V(0.22, 0.4, 0), V(out.x, out.y - 0.08, 0)], 0.012, MX.softGlow(4), 16, 6));
    g.add(at(cyl(0.035, 0.035, 0.06, brass, 16), out.x, out.y - 0.08, 0), rod(V(out.x, 0.05, 0), V(out.x, out.y - 0.11, 0), 0.01, brass, 8));
    const bulb = lathe([[0.03, 0], [0.04, 0.02], [0.07, 0.07], [0.075, 0.11], [0.06, 0.15], [0.0001, 0.17]], MX.glassFront(), 24);
    bulb.position.set(out.x, out.y - 0.05, 0); bulb.renderOrder = 2; g.add(bulb);
    g.add(at(sph(0.045, MX.glow(4), 16, 12), out.x, out.y + 0.04, 0), at(sph(0.1, MX.halo(AM), 16, 12), out.x, out.y + 0.04, 0));
    g.userData.motion = 'sway';
    return g;
  },

  /* The feed: a vintage film projector casting a column of glowing cards. */
  'L.5'(n) {
    const g = G();
    const black = MX.inkGloss(), brass = MX.brass(), chrome = MX.chrome();
    g.add(at(rbox(0.46, 0.04, 0.4, 0.01, PM.walnutDark()), -0.18, 0.02, -0.06));
    const proj = G(); proj.position.set(-0.18, 0.04, -0.06); proj.scale.setScalar(1.35);
    proj.add(at(rbox(0.2, 0.2, 0.26, 0.03, MX.matte('#1F2A26', 0.35)), 0, 0.14, 0));
    proj.add(at(box(0.205, 0.01, 0.265, brass), 0, 0.2, 0), at(rbox(0.12, 0.05, 0.12, 0.01, black), 0, 0.27, 0));
    for (const [z, r] of [[-0.12, 0.11], [0.08, 0.1]]) { // reels on arms
      proj.add(rod(V(0, 0.24, z * 0.6), V(0, 0.36 + r, z), 0.008, chrome, 6));
      const reel = G(); reel.position.set(0.0, 0.36 + r, z); reel.rotation.y = PI / 2;
      reel.add(rot(cyl(r, r, 0.012, chrome, 28), PI / 2, 0, 0), rot(cyl(r * 0.55, r * 0.55, 0.02, MX.ink(), 20), PI / 2, 0, 0));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; reel.add(at(rot(cyl(0.018, 0.018, 0.016, MX.ink(), 10), PI / 2, 0, 0), Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, 0)); }
      proj.add(reel);
    }
    const lens = G(); lens.position.set(0, 0.15, 0.16); lens.rotation.x = PI / 2;
    lens.add(cyl(0.045, 0.05, 0.09, brass, 20), at(sph(0.04, MX.lamp(), 16, 10), 0, 0.05, 0));
    lens.children.at(-1).scale.y = 0.3;
    proj.add(lens);
    proj.add(at(rot(cyl(0.02, 0.02, 0.05, brass, 10), 0, 0, PI / 2), 0.12, 0.12, -0.05), at(sph(0.02, MX.wingMatte(3), 8, 6), 0.15, 0.12, -0.05));
    for (const [x, z] of [[-0.08, -0.1], [0.08, -0.1], [-0.08, 0.1], [0.08, 0.1]]) proj.add(at(cyl(0.015, 0.02, 0.04, MX.ink(), 10), x, 0.02, z));
    g.add(proj);
    // Beam of light rising forward and up, then a column of glowing cards
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.03, 0.5, 20, 1, true), MX.halo('#E9D6FF'));
    beam.position.set(0.0, 0.38, 0.24); beam.rotation.x = 0.55; beam.rotation.z = -0.3; beam.renderOrder = 2; g.add(beam);
    const kinds = [['play', '#2F45B5'], ['heart', '#C2412D'], ['star', '#E8A317'], ['play', AM], ['heart', '#1F7A55']];
    const tex = kinds.slice(0, 3).map(([k]) => textTexture(192, 128, (c, w, h) => {
      c.fillStyle = '#FFFFFF'; roundRect(c, 0, 0, w, h, 16); c.fill();
      c.fillStyle = '#EDE6F6'; roundRect(c, 10, 10, w - 20, h - 46, 10); c.fill();
      c.fillStyle = '#5B2E86';
      if (k === 'play') { c.beginPath(); c.moveTo(w / 2 - 14, 26); c.lineTo(w / 2 + 18, 46); c.lineTo(w / 2 - 14, 66); c.fill(); }
      if (k === 'heart') { c.beginPath(); c.moveTo(w / 2, 72); c.bezierCurveTo(w / 2 - 44, 40, w / 2 - 18, 10, w / 2, 32); c.bezierCurveTo(w / 2 + 18, 10, w / 2 + 44, 40, w / 2, 72); c.fill(); }
      if (k === 'star') { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i * PI) / 5, r = i % 2 ? 12 : 28; c.lineTo(w / 2 + Math.cos(a) * r, 46 + Math.sin(a) * r); } c.fill(); }
      c.fillStyle = '#9A90A8'; c.fillRect(14, h - 26, w - 70, 8);
    }));
    const cardMs = tex.map((t) => new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }));
    kinds.forEach((_, i) => {
      const card = G(); card.position.set(0.14 + Math.sin(i * 1.3) * 0.03, 0.42 + i * 0.1, 0.16); card.rotation.set(-0.1, -0.35 + i * 0.12, Math.sin(i) * 0.08);
      card.add(at(rbox(0.19, 0.13, 0.008, 0.012, MX.halo(AM)), 0, 0, -0.006), plane(0.18, 0.12, cardMs[i % 3]));
      g.add(card);
    });
    g.userData.motion = 'sway';
    return g;
  },
};
