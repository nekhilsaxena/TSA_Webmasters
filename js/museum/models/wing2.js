// Wing II objects: Learning With It.
import {
  THREE, C, FONT, PI, G, V, at, rot, MX, rbox, box, cyl, sph, torus, lathe, tube, rod, extrude, picFrame, plane, picMat, textTexture, roundRect, wrap,
} from './kit.js';

function pencil(len = 0.42) {
  const g = G();
  g.add(cyl(0.016, 0.016, len, MX.matte('#F2B705', 0.45), 6));
  g.add(at(cyl(0.0035, 0.016, 0.05, MX.matte('#E7D2AE', 0.85), 6), 0, len / 2 + 0.025, 0));
  g.add(at(cyl(0.0001, 0.0035, 0.012, MX.ink(), 6), 0, len / 2 + 0.056, 0));
  g.add(at(cyl(0.0165, 0.0165, 0.03, MX.chrome(), 12), 0, -len / 2 - 0.015, 0));
  g.add(at(cyl(0.015, 0.015, 0.03, MX.matte('#E58FA0', 0.8), 12), 0, -len / 2 - 0.045, 0));
  return g;
}
function cardTex(title, lines, accent) {
  return textTexture(512, 320, (c, w, h) => {
    c.fillStyle = '#FFFDF6'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#9FC3E6'; c.lineWidth = 2;
    for (let y = 92; y < h; y += 36) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = accent; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 62); c.lineTo(w, 62); c.stroke();
    c.fillStyle = C.ink; c.font = `800 34px ${FONT}`; c.fillText(title, 24, 48);
    c.fillStyle = '#2B3A67'; c.font = `500 26px ${FONT}`;
    lines.forEach((l, i) => c.fillText(l, 24, 84 + (i + 1) * 36));
  });
}

export const W2 = {
  'II.1'(n) {
    const g = G();
    const top = MX.wood(), leg = MX.darkWood();
    g.add(at(rbox(0.86, 0.05, 0.5, 0.012, top), 0, 0.36, 0));
    for (const [x, z] of [[-0.38, -0.2], [0.38, -0.2], [-0.38, 0.2], [0.38, 0.2]]) g.add(at(rbox(0.05, 0.34, 0.05, 0.01, leg), x, 0.17, z));
    g.add(at(rbox(0.78, 0.025, 0.4, 0.008, leg), 0, 0.08, 0));
    g.add(at(box(0.76, 0.05, 0.02, leg), 0, 0.31, 0.21), at(box(0.76, 0.05, 0.02, leg), 0, 0.31, -0.21));
    // Bench vise on the right end
    const vise = G(); vise.position.set(0.36, 0.385, 0.2);
    vise.add(rbox(0.12, 0.07, 0.06, 0.008, MX.wingMetal(n)), at(rbox(0.12, 0.07, 0.03, 0.008, MX.wingMetal(n)), 0, 0, 0.07));
    vise.add(at(rot(cyl(0.008, 0.008, 0.14, MX.chrome(), 8), PI / 2, 0, 0), 0, -0.01, 0.12), at(rot(cyl(0.006, 0.006, 0.1, MX.chrome(), 8), 0, 0, PI / 2), 0, -0.01, 0.19));
    g.add(vise);
    // Tools on a back pegboard
    const board = at(rbox(0.8, 0.34, 0.02, 0.006, MX.matte('#D9C7A6', 0.85)), 0, 0.57, -0.24); g.add(board);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) g.add(at(rot(cyl(0.006, 0.006, 0.004, MX.ink(), 8), PI / 2, 0, 0), -0.33 + i * 0.11, 0.47 + j * 0.1, -0.229));
    const ruler = at(rbox(0.36, 0.035, 0.006, 0.003, MX.matte('#E8D9A8', 0.6)), -0.12, 0.66, -0.225); g.add(ruler);
    for (let i = 0; i < 12; i++) g.add(at(box(0.002, i % 2 ? 0.01 : 0.018, 0.002, MX.ink()), -0.29 + i * 0.03, 0.672, -0.221));
    const hang = pencil(0.22); hang.rotation.z = PI / 2 - 0.1; hang.position.set(0.18, 0.56, -0.215); g.add(hang);
    // The prompt card and a big pencil on the bench
    const card = plane(0.36, 0.225, picMat(cardTex('My prompt', ['Role: a patient tutor', 'Task: quiz me on cells', 'Format: 5 questions'], C.wing[n]))); card.rotation.set(-0.75, 0, 0.04); card.position.set(-0.1, 0.46, 0.04); g.add(card);
    g.add(rot(at(rbox(0.3, 0.02, 0.1, 0.006, MX.darkWood()), -0.1, 0.395, -0.01), 0, 0.04, 0), at(rbox(0.3, 0.014, 0.02, 0.004, MX.brass()), -0.1, 0.392, 0.11));
    const p = pencil(0.36); p.rotation.set(PI / 2, 0, -1.0); p.position.set(0.16, 0.405, 0.05); g.add(p);
    // Shavings
    for (let i = 0; i < 5; i++) { const s = torus(0.012, 0.004, MX.matte('#E7D2AE', 0.9), 4, 10, PI * 1.3); s.rotation.set(-PI / 2, 0, i); s.position.set(0.25 + (i % 3) * 0.025, 0.39, 0.12 + i * 0.012); g.add(s); }
    g.userData.motion = 'sway';
    return g;
  },

  'II.2'(n) {
    const g = G();
    // Slate on a little stand
    const slate = textTexture(512, 384, (c, w, h) => {
      c.fillStyle = '#26302C'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.04})`; c.fillRect(Math.random() * w, Math.random() * h, 60 + Math.random() * 120, 6 + Math.random() * 10); }
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.font = `600 64px ${FONT}`; c.textAlign = 'center';
      c.fillText('2x + 3 = 11', w / 2, 140);
      c.font = `500 40px ${FONT}`; c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText('2x = ?', w / 2, 220);
      c.fillStyle = 'rgba(255,236,150,0.9)'; c.font = `600 34px ${FONT}`; c.fillText('Show your steps', w / 2, 310);
    });
    const board = picFrame(0.52, 0.39, 0.035, MX.wood(), slate, 0.03);
    board.position.set(-0.06, 0.4, -0.06); board.rotation.x = -0.14; g.add(board);
    g.add(at(rbox(0.6, 0.05, 0.2, 0.01, MX.darkWood()), -0.06, 0.025, -0.06));
    g.add(rot(at(rbox(0.04, 0.42, 0.03, 0.008, MX.darkWood()), -0.06, 0.2, -0.16), -0.3, 0, 0));
    g.add(at(rbox(0.56, 0.03, 0.05, 0.006, MX.darkWood()), -0.06, 0.2, 0.0));
    g.add(at(rbox(0.06, 0.016, 0.016, 0.006, MX.white()), -0.2, 0.222, 0.0), at(rbox(0.09, 0.028, 0.04, 0.006, MX.matte('#7A5A3A', 0.9)), 0.1, 0.228, 0.0));
    // Big brass key with an "Answers" tag, extruded bow
    const key = G();
    const bow = new THREE.Shape(); bow.absarc(0, 0, 0.07, 0, PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, 0.035, 0, PI * 2, true); bow.holes.push(hole);
    key.add(extrude(bow, 0.016, MX.brass(), 0.004, 24));
    const bit = new THREE.Shape();
    bit.moveTo(0.06, -0.012); bit.lineTo(0.3, -0.012); bit.lineTo(0.3, -0.07); bit.lineTo(0.27, -0.07); bit.lineTo(0.27, -0.045); bit.lineTo(0.245, -0.045); bit.lineTo(0.245, -0.075); bit.lineTo(0.21, -0.075); bit.lineTo(0.21, -0.012);
    bit.lineTo(0.21, 0.012); bit.lineTo(0.06, 0.012); bit.lineTo(0.06, -0.012);
    key.add(extrude(bit, 0.014, MX.brass(), 0.003));
    key.add(at(rot(torus(0.018, 0.006, MX.brass(), 6, 16), 0, PI / 2, 0), 0.08, 0, 0));
    const tag = textTexture(256, 128, (c, w, h) => {
      c.fillStyle = '#F3E6C4'; c.fillRect(0, 0, w, h); c.fillStyle = C.ink; c.font = `800 44px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Answers', w / 2 + 10, h / 2 + 3);
      c.fillStyle = '#C8B48A'; c.beginPath(); c.arc(24, h / 2, 10, 0, PI * 2); c.fill();
    });
    const tg = plane(0.16, 0.08, new THREE.MeshStandardMaterial({ map: tag, roughness: 0.9, side: THREE.DoubleSide }));
    tg.position.set(-0.13, -0.08, 0.005); tg.rotation.z = 0.5; key.add(tg, tube([[-0.06, -0.03, 0], [-0.08, -0.06, 0.004], [-0.07, -0.045, 0.004]], 0.002, MX.ink(), 8, 4));
    key.scale.setScalar(1.5); key.rotation.set(-PI / 2 + 0.35, 0, -0.3); key.position.set(0.04, 0.06, 0.2);
    g.add(at(rbox(0.42, 0.05, 0.2, 0.025, MX.felt(n)), 0.1, 0.025, 0.2));
    g.add(key);
    g.userData.motion = 'sway';
    return g;
  },

  'II.3'(n) {
    const g = G();
    const titles = [['Field guide', C.wing[1]], ['Atlas', '#6B2E2E'], ['Encyclopedia', C.ink], ['Totally real facts', 'glow'], ['History of science', C.wing[2]]];
    let y = 0;
    titles.forEach(([title, col], i) => {
      const glow = col === 'glow';
      const w = 0.5 - i * 0.03, d = 0.34 - (i % 2) * 0.02, hgt = 0.075 + (i % 3) * 0.015;
      const book = G();
      const coverM = glow ? MX.glow(n) : MX.matte(col, 0.55);
      book.add(rbox(w, hgt, d, 0.008, coverM));
      book.add(at(box(w - 0.02, hgt - 0.014, d - 0.01, MX.paper()), 0.012, 0, 0));
      const spine = textTexture(512, 80, (c, cw, ch) => {
        c.fillStyle = glow ? '#FFFFFF' : col; c.fillRect(0, 0, cw, ch);
        c.fillStyle = glow ? C.wing[n] : '#E9D9A6'; c.fillRect(0, 8, cw, 4); c.fillRect(0, ch - 12, cw, 4);
        c.font = `800 36px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, cw / 2, ch / 2 + 2);
      });
      const sm = glow ? new THREE.MeshBasicMaterial({ map: spine, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: spine, roughness: 0.6 });
      book.add(at(plane(w - 0.01, hgt - 0.006, sm), 0, 0, d / 2 + 0.0015));
      book.position.set(i % 2 ? 0.02 : -0.015, y + hgt / 2, 0); book.rotation.y = [0.04, -0.07, 0.1, -0.16, 0.06][i];
      if (glow) { book.position.x += 0.06; book.position.z += 0.05; }
      g.add(book);
      y += hgt;
    });
    // A ribbon bookmark hanging from the top book
    g.add(at(rbox(0.012, 0.12, 0.004, 0.002, MX.wingMatte(3)), -0.1, y - 0.02, 0.17));
    g.userData.motion = 'sway';
    return g;
  },

  'II.4'(n) {
    const g = G();
    g.add(at(rbox(0.42, 0.06, 0.16, 0.02, MX.darkWood()), 0, 0.03, 0));
    g.add(at(box(0.38, 0.012, 0.02, MX.brass()), 0, 0.062, 0.07));
    const notes = cardTex('Cell notes', ['Mitochondria: energy', 'Nucleus: DNA', 'Ribosome: protein'], C.wing[3]);
    const quiz = cardTex('Quiz me', ['Q: What makes energy?', 'A) Nucleus', 'B) Mitochondria'], C.wing[n]);
    const back = MX.paper();
    const notesM = picMat(notes), quizM = picMat(quiz);
    for (let i = 0; i < 5; i++) {
      const front = i === 4 ? quiz : notes;
      const p = G(); p.position.set(0, 0.05, -0.03 + i * 0.012);
      const fm = i === 4 ? quizM : notesM;
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.225, 0.003), [back, back, back, back, fm, back]);
      card.position.y = 0.13;
      p.add(card); p.rotation.z = 0.62 - i * 0.31; p.rotation.x = -0.1;
      g.add(p);
    }
    g.scale.setScalar(1.35);
    const clip = G(); clip.add(rbox(0.06, 0.02, 0.04, 0.006, MX.wingMetal(n)), at(torus(0.02, 0.004, MX.chrome(), 6, 14), 0, 0.02, 0)); clip.position.set(0, 0.075, 0.05); g.add(clip);
    g.userData.motion = 'sway';
    return g;
  },

  'II.5'(n) {
    const g = G();
    const yel = MX.plastic('#F6C21C'), org = MX.plastic('#EE7A1A');
    // Water ripple puddle
    g.add(at(cyl(0.3, 0.3, 0.012, mat2('#8CC8E8'), 40), 0, 0.006, 0));
    for (const r of [0.2, 0.26]) g.add(rot(at(torus(r, 0.004, MX.plastic('#D7EEF8'), 4, 40), 0, 0.013, 0), PI / 2, 0, 0));
    const body = lathe([[0, 0], [0.12, 0.01], [0.19, 0.06], [0.2, 0.12], [0.17, 0.18], [0.09, 0.22], [0, 0.23]], yel, 28);
    body.scale.set(1, 1, 1.3); body.position.y = 0.012; g.add(body);
    const tail = lathe([[0, 0], [0.07, 0.02], [0.05, 0.08], [0, 0.12]], yel, 16); tail.position.set(0, 0.14, -0.24); tail.rotation.x = -0.9; g.add(tail);
    for (const s of [-1, 1]) { const w = sph(0.09, yel, 16, 10); w.scale.set(0.35, 0.6, 1); w.position.set(s * 0.185, 0.14, -0.02); w.rotation.x = -0.3; g.add(w); }
    const head = sph(0.125, yel, 24, 18); head.position.set(0, 0.33, 0.1); g.add(head);
    const beakTop = sph(0.07, org, 16, 10); beakTop.scale.set(1.15, 0.38, 1.1); beakTop.position.set(0, 0.315, 0.22); g.add(beakTop);
    const beakBot = sph(0.06, org, 16, 10); beakBot.scale.set(1.0, 0.3, 0.9); beakBot.position.set(0, 0.29, 0.205); g.add(beakBot);
    for (const s of [-1, 1]) {
      g.add(at(sph(0.03, MX.white(), 12, 10), s * 0.055, 0.37, 0.2));
      g.add(at(sph(0.017, MX.inkGloss(), 10, 8), s * 0.06, 0.372, 0.226));
      g.add(at(sph(0.005, MX.white(), 6, 4), s * 0.065, 0.38, 0.24));
    }
    // A tiny laptop beside it, screen in the wing color: the code it's listening to
    const lap = G(); lap.position.set(0.25, 0.012, 0.2); lap.rotation.y = -0.7;
    lap.add(at(rbox(0.16, 0.012, 0.11, 0.004, MX.steel()), 0, 0.006, 0));
    const scr = G(); scr.position.set(0, 0.012, -0.055); scr.rotation.x = -0.25;
    scr.add(at(rbox(0.16, 0.1, 0.008, 0.004, MX.steel()), 0, 0.05, 0));
    const code = textTexture(256, 160, (c, w, h) => {
      c.fillStyle = '#121A2E'; c.fillRect(0, 0, w, h);
      const cols = [C.wing[n], '#F4C22B', '#8FD3B6', '#E58FA0', '#FFFFFF'];
      for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 5]; c.fillRect(14 + (i % 3) * 16, 14 + i * 17, 60 + ((i * 37) % 120), 8); }
    });
    scr.add(at(plane(0.145, 0.085, new THREE.MeshBasicMaterial({ map: code, toneMapped: false })), 0, 0.05, 0.0045));
    lap.add(scr); g.add(lap);
    g.userData.motion = 'turn';
    return g;
  },

  'II.6'(n) {
    const g = G();
    const bm = MX.wingMetal(n), steel = MX.steel();
    g.add(at(rbox(0.62, 0.22, 0.32, 0.02, bm), 0, 0.11, 0));
    g.add(at(box(0.6, 0.012, 0.302, steel), 0, 0.22, 0));
    for (const x of [-0.24, 0.24]) g.add(at(rbox(0.06, 0.04, 0.02, 0.005, MX.chrome()), x, 0.2, 0.165));
    // Lid tipped open behind
    const lid = G(); lid.position.set(0, 0.22, -0.16);
    lid.add(at(rbox(0.62, 0.04, 0.32, 0.015, bm), 0, 0.02, 0.16)); lid.rotation.x = -1.9; g.add(lid);
    // Cantilever tray lifted out
    const tray = G(); tray.position.set(0, 0.3, 0.02);
    tray.add(at(rbox(0.56, 0.07, 0.14, 0.01, bm), 0, 0, 0));
    tray.add(at(box(0.54, 0.004, 0.12, MX.ink()), 0, 0.034, 0));
    for (const x of [-0.25, 0.25]) { g.add(rod(V(x, 0.2, -0.05), V(x, 0.3, 0.02), 0.008, steel), rod(V(x, 0.2, 0.08), V(x, 0.3, 0.02), 0.008, steel)); }
    g.add(tray);
    // Extruded carry handle
    const hs = new THREE.Shape(); hs.moveTo(-0.14, 0); hs.lineTo(-0.14, 0.07); hs.quadraticCurveTo(-0.14, 0.1, -0.1, 0.1); hs.lineTo(0.1, 0.1); hs.quadraticCurveTo(0.14, 0.1, 0.14, 0.07); hs.lineTo(0.14, 0);
    hs.lineTo(0.115, 0); hs.lineTo(0.115, 0.065); hs.quadraticCurveTo(0.115, 0.077, 0.1, 0.077); hs.lineTo(-0.1, 0.077); hs.quadraticCurveTo(-0.115, 0.077, -0.115, 0.065); hs.lineTo(-0.115, 0); hs.lineTo(-0.14, 0);
    const handle = extrude(hs, 0.03, MX.ink(), 0.004); handle.position.set(0, 0.335, 0.02); g.add(handle);
    // Tools: hammer, wrench, screwdriver, and one glowing AI chip that doesn't belong
    const hammer = G();
    hammer.add(at(rbox(0.032, 0.34, 0.032, 0.01, MX.wood()), 0, 0.17, 0), at(rbox(0.16, 0.05, 0.05, 0.012, steel), 0.02, 0.35, 0), at(cyl(0.022, 0.022, 0.04, MX.ink(), 12), 0, 0.03, 0));
    hammer.position.set(-0.2, 0.18, -0.06); hammer.rotation.z = 0.35; g.add(hammer);
    const wrench = G();
    wrench.add(at(rbox(0.03, 0.3, 0.012, 0.005, MX.chrome()), 0, 0.15, 0));
    wrench.add(at(torus(0.035, 0.012, MX.chrome(), 8, 18, PI * 1.55), 0, 0.32, 0));
    wrench.add(at(torus(0.025, 0.01, MX.chrome(), 8, 18), 0, -0.01, 0));
    wrench.position.set(0.05, 0.2, -0.08); wrench.rotation.z = -0.2; g.add(wrench);
    const sd = G();
    sd.add(lathe([[0, 0], [0.026, 0.005], [0.03, 0.04], [0.024, 0.1], [0.028, 0.12], [0.012, 0.13], [0, 0.13]], MX.plastic(C.wing[3]), 12));
    sd.add(at(cyl(0.006, 0.006, 0.16, MX.chrome(), 8), 0, 0.2, 0), at(box(0.016, 0.02, 0.003, MX.chrome()), 0, 0.285, 0));
    sd.position.set(0.18, 0.2, -0.04); sd.rotation.z = -0.45; g.add(sd);
    const chip = G();
    chip.add(rbox(0.11, 0.022, 0.11, 0.006, MX.inkGloss()), at(rbox(0.06, 0.006, 0.06, 0.004, MX.glow(n)), 0, 0.013, 0));
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      chip.add(at(box(0.008, 0.006, 0.02, MX.brass()), -0.04 + i * 0.02, -0.004, s * 0.062));
      chip.add(at(box(0.02, 0.006, 0.008, MX.brass()), s * 0.062, -0.004, -0.04 + i * 0.02));
    }
    chip.position.set(0.13, 0.36, 0.04); chip.rotation.set(0.5, 0.3, -0.25); g.add(chip);
    g.userData.motion = 'sway';
    return g;
  },
};

function mat2(hex) { return MX.matte(hex, 0.15); }
