// Wing III objects: Living With It.
import {
  THREE, C, WING, FONT, PI, G, V, at, rot, MX, rbox, box, cyl, sph, torus, lathe, tube, rod, extrude, picFrame, plane, picMat, textTexture, roundRect,
} from './kit.js';

function portraitTex(tell) {
  return textTexture(256, 320, (g, w, h) => {
    const bg = g.createRadialGradient(w / 2, h * 0.4, 20, w / 2, h / 2, h * 0.7); bg.addColorStop(0, '#5E5340'); bg.addColorStop(1, '#2A241B');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3B2A22'; g.beginPath(); g.ellipse(w / 2, h * 1.05, w * 0.46, h * 0.4, 0, 0, PI * 2); g.fill(); // coat
    g.fillStyle = '#F1E7D2'; g.beginPath(); g.moveTo(w * 0.42, h * 0.68); g.lineTo(w / 2, h * 0.8); g.lineTo(w * 0.58, h * 0.68); g.fill(); // collar
    g.fillStyle = '#4A3326'; g.beginPath(); g.ellipse(w / 2, h * 0.38, w * 0.22, h * 0.21, 0, 0, PI * 2); g.fill(); // hair
    g.fillStyle = '#D8A982'; g.beginPath(); g.ellipse(w / 2, h * 0.43, w * 0.16, h * 0.17, 0, 0, PI * 2); g.fill(); // face
    g.fillStyle = '#2A1C14'; g.beginPath(); g.arc(w * 0.44, h * 0.41, 4, 0, PI * 2); g.arc(w * 0.56, h * 0.41, 4, 0, PI * 2); g.fill();
    g.strokeStyle = '#8A4E3A'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h * 0.47, 12, 0.2, PI - 0.2); g.stroke();
    if (tell) { g.fillStyle = '#E8C44A'; g.beginPath(); g.arc(w * 0.345, h * 0.46, 5, 0, PI * 2); g.fill(); } // a single earring: the tell
  });
}

export const W3 = {
  'III.1'(n) {
    const g = G();
    const posts = [[-0.34, 0.06], [0, -0.1], [0.34, 0.06]];
    const tops = [];
    posts.forEach(([x, z]) => {
      const p = lathe([[0, 0], [0.11, 0], [0.11, 0.014], [0.09, 0.03], [0.04, 0.05], [0.022, 0.08], [0.018, 0.48], [0.028, 0.5], [0.03, 0.52], [0.0, 0.53]], MX.brass(), 24);
      p.position.set(x, 0, z); g.add(p);
      g.add(at(sph(0.04, MX.brass(), 18, 12), x, 0.57, z));
      g.add(at(torus(0.026, 0.006, MX.brass(), 6, 16), x, 0.5, z)).children.at(-1).rotation.x = PI / 2;
      tops.push(V(x, 0.49, z));
    });
    const velvet = MX.felt(n);
    for (let i = 0; i < 2; i++) {
      const a = tops[i].clone(), b = tops[i + 1].clone();
      const dir = b.clone().sub(a).normalize();
      a.addScaledVector(dir, 0.035); b.addScaledVector(dir, -0.035);
      const pts = [];
      for (let k = 0; k <= 8; k++) { const t = k / 8; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * PI) * 0.15; pts.push(p); }
      g.add(tube(pts, 0.016, velvet, 24, 8));
      for (const e of [a, b]) g.add(at(rot(cyl(0.02, 0.02, 0.04, MX.brass(), 12), 0, 0, PI / 2), e.x, e.y, e.z));
    }
    // A line painted on the floor between them
    g.add(at(box(0.8, 0.003, 0.03, MX.matte('#F4C22B', 0.5)), 0, 0.003, 0.22));
    g.userData.motion = 'sway';
    return g;
  },

  'III.2'(n) {
    const g = G();
    // Glass box with a glowing core: the model
    g.add(at(rbox(0.32, 0.03, 0.32, 0.008, MX.ink()), 0, 0.015, 0.05));
    const glass = rbox(0.28, 0.28, 0.28, 0.02, MX.glassFront()); glass.position.set(0, 0.17, 0.05); glass.renderOrder = 2; g.add(glass);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.012, 0.28, 0.012, MX.brass()), x * 0.14, 0.17, 0.05 + z * 0.14));
    g.add(at(rbox(0.3, 0.02, 0.3, 0.006, MX.brass()), 0, 0.32, 0.05));
    g.add(at(sph(0.07, MX.glow(n), 20, 14), 0, 0.17, 0.05));
    // Small framed works funneling in from above
    const kinds = ['photo', 'text', 'music', 'drawing', 'code', 'photo2'];
    kinds.forEach((k, i) => {
      const tex = textTexture(128, 96, (c, w, h) => {
        c.fillStyle = '#FBF7EC'; c.fillRect(0, 0, w, h);
        if (k.startsWith('photo')) { c.fillStyle = k === 'photo' ? '#8FB7D6' : '#E8B98A'; c.fillRect(0, 0, w, h); c.fillStyle = WING[1]; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.4, h * 0.45); c.lineTo(w, h); c.fill(); c.fillStyle = C.lamp; c.beginPath(); c.arc(w * 0.75, h * 0.28, 10, 0, PI * 2); c.fill(); }
        if (k === 'text') { c.fillStyle = '#8A867C'; for (let j = 0; j < 6; j++) c.fillRect(12, 14 + j * 12, w - 24 - (j % 2) * 20, 5); }
        if (k === 'music') { c.fillStyle = C.ink; c.font = `800 60px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('♪', w / 2, h / 2); }
        if (k === 'drawing') { c.strokeStyle = WING[3]; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h / 2, 28, 0, PI * 1.7); c.stroke(); }
        if (k === 'code') { c.fillStyle = '#121A2E'; c.fillRect(0, 0, w, h); c.fillStyle = '#8FD3B6'; for (let j = 0; j < 5; j++) c.fillRect(10 + (j % 2) * 12, 14 + j * 15, 50 + j * 8, 5); }
      });
      const a = (i / kinds.length) * PI - PI; // spread across a half circle above
      const r = 0.36;
      const x = Math.cos(a + PI / 2 * 0) * r * 1.0, y = 0.6 + Math.sin(i * 1.7) * 0.06, z = -0.12 + (i % 2) * 0.08;
      const fx = -0.34 + i * 0.136;
      const f = picFrame(0.15, 0.112, 0.016, MX.brass(), tex, 0.016);
      f.position.set(fx, y + (i % 2) * 0.1, z); f.rotation.set(0.1, -fx * 0.6, -fx * 0.3);
      g.add(f);
      const dots = [];
      for (let k = 0; k <= 6; k++) { const t = k / 6; dots.push(V(fx * (1 - t), y - 0.06 - t * (y - 0.4), z + t * (0.05 - z))); }
      g.add(tube(dots, 0.004, MX.softGlow(n), 14, 5));
      void x;
    });
    g.userData.motion = 'sway';
    return g;
  },

  'III.3'(n) {
    const g = G();
    const bronze = MX.darkBrass();
    g.add(at(rbox(0.8, 0.02, 0.5, 0.006, MX.white()), 0, 0.01, 0));
    // Backdrop panel that catches the shadow
    g.add(at(rbox(0.8, 0.62, 0.03, 0.01, MX.white()), 0, 0.33, -0.24), at(box(0.8, 0.02, 0.035, MX.brass()), 0, 0.645, -0.24));
    // A bronze figure walking, looking down at a glowing phone
    const fig = G(); fig.position.set(0.12, 0.02, 0.06); fig.rotation.y = -0.4;
    for (const s2 of [-1, 1]) {
      const leg = rbox(0.05, 0.22, 0.055, 0.02, bronze); leg.position.set(s2 * 0.035, 0.11, s2 * 0.02); leg.rotation.x = s2 * 0.18; fig.add(leg);
      fig.add(at(rbox(0.055, 0.025, 0.09, 0.01, MX.ink()), s2 * 0.035, 0.012, s2 * 0.04 + 0.015));
    }
    fig.add(at(rbox(0.15, 0.22, 0.09, 0.035, bronze), 0, 0.33, 0));
    fig.add(at(cyl(0.022, 0.025, 0.04, bronze, 10), 0, 0.455, 0.005), at(sph(0.058, bronze, 18, 12), 0, 0.515, 0.02));
    fig.add(rot(at(rbox(0.04, 0.2, 0.04, 0.016, bronze), -0.095, 0.33, 0), 0.15, 0, 0.08));
    fig.add(rot(at(rbox(0.04, 0.16, 0.04, 0.016, bronze), 0.08, 0.36, 0.07), -1.1, 0, -0.25));
    const phone = rot(at(rbox(0.05, 0.085, 0.01, 0.005, MX.ink()), 0.06, 0.4, 0.15), -0.7, 0, 0);
    phone.add(at(plane(0.042, 0.072, MX.glow(n)), 0, 0, 0.0055)); fig.add(phone);
    g.add(fig);
    // The data shadow: the same silhouette, larger, drawn in dots on the backdrop and trailing along the floor
    const pts = [];
    const inFig = (x, y) => (Math.hypot(x, y - 0.5) < 0.075) || (Math.abs(x) < 0.1 && y > 0.22 && y < 0.44) || (Math.abs(x) < 0.07 && y >= 0 && y <= 0.22 && Math.abs(x) > 0.008);
    for (let y = 0; y < 0.6; y += 0.022) for (let x = -0.12; x <= 0.12; x += 0.022) if (inFig(x, y)) pts.push([x, y]);
    const geo = new THREE.CircleGeometry(0.007, 8);
    const dotsM = MX.ink();
    const wall = new THREE.InstancedMesh(geo, dotsM, pts.length);
    const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), one = V(1, 1, 1);
    pts.forEach(([x, y], i) => { m4.compose(V(-0.1 + x * 1.1, 0.035 + y * 0.98, -0.2235), q0, one); wall.setMatrixAt(i, m4); });
    g.add(wall);
    const floorPts = [];
    for (let i = 0; i < 9; i++) for (let j = -2; j <= 2; j++) floorPts.push([-0.02 + j * 0.022 - i * 0.012, 0.0 - i * 0.022]);
    const floor = new THREE.InstancedMesh(geo, dotsM, floorPts.length);
    const qf = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2);
    floorPts.forEach(([x, z], i) => { m4.compose(V(x + 0.06, 0.0215, z), qf, one); floor.setMatrixAt(i, m4); });
    g.add(floor);
    // A few glowing data tiles drifting off the shadow
    for (let i = 0; i < 6; i++) {
      const tile = rbox(0.03, 0.03, 0.006, 0.003, i % 2 ? MX.softGlow(n) : MX.matte('#9A978E', 0.6));
      tile.position.set(-0.26 + (i % 3) * 0.05, 0.42 + Math.floor(i / 3) * 0.07 + (i % 2) * 0.02, -0.215); tile.rotation.z = i * 0.3; g.add(tile);
    }
    g.userData.motion = 'sway';
    return g;
  },

  'III.4'(n) {
    const g = G();
    const ornate = MX.brass();
    [[-0.2, false], [0.2, true]].forEach(([x, tell]) => {
      const f = picFrame(0.27, 0.34, 0.045, ornate, portraitTex(tell), 0.04);
      f.add(at(picFrame(0.27, 0.34, 0.012, MX.darkBrass(), null, 0.05), 0, 0, 0.005));
      const tag = textTexture(128, 48, (c, w, h) => { c.fillStyle = '#E5CE86'; c.fillRect(0, 0, w, h); c.fillStyle = '#33240A'; c.font = `800 30px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tell ? 'B' : 'A', w / 2, h / 2 + 2); });
      f.add(at(plane(0.07, 0.026, new THREE.MeshStandardMaterial({ map: tag, metalness: 0.6, roughness: 0.35 })), 0, -0.21, 0.024));
      f.position.set(x, 0.32, 0); f.rotation.set(-0.1, -x * 0.5, 0);
      g.add(f);
      // Small easel legs, leaning in behind the frame (not through the portrait)
      g.add(rot(at(rbox(0.024, 0.5, 0.02, 0.006, MX.darkWood()), x, 0.22, -0.12), 0.28, 0, 0));
    });
    g.add(at(rbox(0.86, 0.03, 0.12, 0.01, MX.darkWood()), 0, 0.12, 0.06));
    // A loupe between them
    const loupe = G(); loupe.add(rot(cyl(0.035, 0.03, 0.05, MX.ink(), 18), PI / 2, 0, 0), at(rot(cyl(0.03, 0.03, 0.004, MX.glassFront(), 18), PI / 2, 0, 0), 0, 0, 0.026));
    loupe.position.set(0, 0.165, 0.08); loupe.rotation.x = -0.6; g.add(loupe);
    g.userData.motion = 'sway';
    return g;
  },

  'III.5'(n) {
    const g = G();
    g.add(at(rbox(0.7, 0.04, 0.34, 0.012, MX.darkWood()), 0, 0.02, 0));
    // Water drop (lathe, fake glass with a blue body)
    const pts = [];
    for (let i = 0; i <= 24; i++) { const t = PI - (i / 24) * PI; pts.push([Math.max(0.0001, Math.sin(t) * Math.pow(Math.sin(t / 2), 1.4) * 0.15), Math.cos(t) * 0.2 + 0.2]); }
    pts.reverse();
    const drop = lathe(pts, mat3(), 28); drop.position.set(-0.17, 0.04, 0); drop.renderOrder = 2; g.add(drop);
    const inner = lathe(pts.map(([r, y]) => [r * 0.55, y * 0.55 + 0.02]), MX.softGlow(2), 20); inner.position.set(-0.17, 0.04, 0); g.add(inner);
    g.add(at(rot(cyl(0.12, 0.12, 0.004, MX.plastic('#8CC8E8'), 28), 0, 0, 0), -0.17, 0.042, 0));
    // Light bulb: lathe glass envelope, threaded brass base, glowing filament
    const bulb = G(); bulb.position.set(0.17, 0.04, 0);
    bulb.add(lathe([[0, 0], [0.04, 0], [0.045, 0.01], [0.045, 0.08], [0.04, 0.09]], MX.brass(), 20));
    for (let i = 0; i < 5; i++) bulb.add(at(rot(torus(0.046, 0.004, MX.brass(), 6, 20), PI / 2, 0, 0), 0, 0.015 + i * 0.015, 0));
    bulb.add(at(cyl(0.012, 0.02, 0.012, MX.ink(), 12), 0, -0.004, 0));
    const env = lathe([[0.04, 0.09], [0.05, 0.13], [0.11, 0.22], [0.13, 0.3], [0.12, 0.37], [0.08, 0.42], [0.0001, 0.44]], MX.glass(), 28);
    env.renderOrder = 2; bulb.add(env);
    bulb.add(rod(V(-0.02, 0.1, 0), V(-0.03, 0.27, 0), 0.003, MX.steel()), rod(V(0.02, 0.1, 0), V(0.03, 0.27, 0), 0.003, MX.steel()));
    const fil = []; for (let i = 0; i <= 16; i++) { const t = i / 16; fil.push(V(-0.03 + t * 0.06, 0.27 + Math.sin(t * PI * 6) * 0.012, 0)); }
    bulb.add(tube(fil, 0.004, MX.lamp(), 32, 5));
    bulb.add(at(sph(0.06, mat('#FFE9B0'), 16, 12), 0, 0.28, 0));
    g.add(bulb);
    // Meter dial between them
    const dial = textTexture(128, 128, (c, w) => {
      c.fillStyle = '#FBF7EC'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, PI * 2); c.fill();
      c.strokeStyle = C.ink; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { const a = PI + (i / 8) * PI; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 50, w / 2 + Math.sin(a) * 50); c.lineTo(w / 2 + Math.cos(a) * 40, w / 2 + Math.sin(a) * 40); c.stroke(); }
      c.strokeStyle = WING[3]; c.lineWidth = 4; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + 36, w / 2 - 30); c.stroke();
    });
    const meter = G(); meter.position.set(0, 0.1, 0.12);
    meter.add(rot(cyl(0.06, 0.06, 0.03, MX.brass(), 24), PI / 2, 0, 0), at(new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.5 })), 0, 0, 0.016));
    meter.rotation.x = -0.3; g.add(meter);
    g.userData.motion = 'turn';
    return g;
  },

  'III.6'(n) {
    const g = G();
    const tex = textTexture(512, 400, (c, w, h) => {
      c.fillStyle = '#FBF5E6'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#C9A23A'; c.lineWidth = 4; c.strokeRect(16, 16, w - 32, h - 32);
      c.fillStyle = C.ink; c.font = `900 48px ${FONT}`; c.textAlign = 'center'; c.fillText('House rules', w / 2, 82);
      c.fillStyle = WING[n]; c.fillRect(w / 2 - 40, 100, 80, 6);
      const rules = ['Say when you used AI', 'Check every fact it gives', 'Your ideas, your words', 'Ask before you paste'];
      c.textAlign = 'left'; c.font = `600 28px ${FONT}`;
      rules.forEach((r, i) => {
        c.fillStyle = WING[n]; c.beginPath(); c.arc(62, 156 + i * 58, 16, 0, PI * 2); c.fill();
        c.fillStyle = '#FFFFFF'; c.font = `800 20px ${FONT}`; c.textAlign = 'center'; c.fillText(String(i + 1), 62, 163 + i * 58);
        c.fillStyle = C.ink; c.font = `600 28px ${FONT}`; c.textAlign = 'left'; c.fillText(r, 92, 166 + i * 58);
      });
    });
    const plaqueBoard = G();
    plaqueBoard.add(at(rbox(0.6, 0.48, 0.04, 0.02, MX.darkWood()), 0, 0, -0.01));
    plaqueBoard.add(at(picFrame(0.5, 0.39, 0.02, MX.brass(), tex, 0.02), 0, 0, 0.022));
    for (const [x, y] of [[-0.27, 0.21], [0.27, 0.21], [-0.27, -0.21], [0.27, -0.21]]) plaqueBoard.add(at(sph(0.012, MX.brass(), 10, 8), x, y, 0.012));
    plaqueBoard.position.set(0, 0.36, 0); plaqueBoard.rotation.x = -0.1;
    g.add(plaqueBoard);
    // Brass easel stand and a small gavel
    g.add(rot(at(cyl(0.01, 0.01, 0.4, MX.brass(), 8), 0, 0.18, -0.1), 0.35, 0, 0));
    g.add(at(rbox(0.5, 0.03, 0.08, 0.01, MX.darkWood()), 0, 0.12, 0.03));
    const gavel = G();
    gavel.add(rot(at(cyl(0.035, 0.035, 0.12, MX.darkWood(), 16), 0, 0, 0), 0, 0, PI / 2), at(rot(cyl(0.038, 0.038, 0.012, MX.brass(), 16), 0, 0, PI / 2), 0.05, 0, 0), at(rot(cyl(0.038, 0.038, 0.012, MX.brass(), 16), 0, 0, PI / 2), -0.05, 0, 0));
    gavel.add(at(rot(cyl(0.012, 0.014, 0.2, MX.darkWood(), 10), PI / 2, 0, 0), 0, 0, 0.1));
    gavel.position.set(0.2, 0.04, 0.24); gavel.rotation.y = 0.6; g.add(gavel);
    g.add(at(cyl(0.07, 0.08, 0.025, MX.darkWood(), 20), 0.2, 0.0125, 0.24));
    g.userData.motion = 'sway';
    return g;
  },
};

function mat3() { return MX.glassDrop(); }
function mat(hex) { return MX.halo(hex); }
