// One stylized object per room, built from primitives, set on plinths along each wing hall.
import * as THREE from 'three';
import {
  C, M, mat, box, cyl, sph, at, canvasTexture, signTexture, signMesh, blobShadow,
  hallToWorld, HALL_W, HALL_LEN, FONT,
} from './scene.js';
import { W1 } from './models/wing1.js';
import { placardTexture } from './models/placard.js';

const MODELS = { ...W1 };
const LEGACY_SCALE = 2.2; // older primitive models, scaled up until they are rebuilt

const G = () => new THREE.Group();
const PI = Math.PI;

function rodBetween(a, b, r, m) {
  const d = new THREE.Vector3().subVectors(b, a);
  const rod = cyl(r, r, d.length(), m, 8);
  rod.position.copy(a).addScaledVector(d, 0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return rod;
}
function textTile(ch, bg, fg) {
  return canvasTexture(128, 128, (g, w) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    g.fillStyle = fg; g.font = `800 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ch, w / 2, w / 2 + 6);
  });
}
function plane(w, h, tex, opts = {}) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, ...opts }));
}
function framed(w, h, tex, frameM, depth = 0.025) {
  const g = G();
  const b = 0.025;
  g.add(at(box(w + b * 2, b, depth, frameM), 0, h / 2 + b / 2, 0), at(box(w + b * 2, b, depth, frameM), 0, -h / 2 - b / 2, 0));
  g.add(at(box(b, h, depth, frameM), -w / 2 - b / 2, 0, 0), at(box(b, h, depth, frameM), w / 2 + b / 2, 0, 0));
  if (tex) g.add(at(plane(w, h, tex), 0, 0, 0.001));
  return g;
}
function easel(child, tilt = -0.18) {
  const g = G();
  child.rotation.x = tilt;
  g.add(child, at(box(0.06, 0.03, 0.12, M.ink()), 0, 0.015, -0.03));
  return g;
}

const portraitTex = () => canvasTexture(256, 320, (g, w, h) => {
  g.fillStyle = '#E9D9B8'; g.fillRect(0, 0, w, h);
  g.fillStyle = C.wing[3]; g.beginPath(); g.ellipse(w / 2, h * 1.02, w * 0.42, h * 0.36, 0, 0, PI * 2); g.fill();
  g.fillStyle = '#5B4636'; g.beginPath(); g.ellipse(w / 2, h * 0.4, w * 0.2, h * 0.19, 0, 0, PI * 2); g.fill();
  g.fillStyle = '#C99B74'; g.beginPath(); g.ellipse(w / 2, h * 0.44, w * 0.16, h * 0.16, 0, 0, PI * 2); g.fill();
});

/* ---------- Builders: each returns a group sitting on y = 0, front facing +z ---------- */
const BUILD = {
  'I.1'() {
    const g = G();
    g.add(at(box(0.74, 0.04, 0.28, M.ink()), 0, 0.02, 0));
    const domeGeo = new THREE.SphereGeometry(0.1, 20, 10, 0, PI * 2, 0, PI / 2);
    [-0.24, 0, 0.24].forEach((x, i) => {
      g.add(at(cyl(0.11, 0.11, 0.03, M.white(), 24), x, 0.055, 0));
      const dome = new THREE.Mesh(domeGeo, M.glass()); dome.position.set(x, 0.07, 0); dome.scale.y = 1.7;
      g.add(dome);
      if (i === 0) { // phone
        const p = at(box(0.065, 0.12, 0.012, M.ink()), x, 0.14, 0); p.rotation.x = -0.15;
        const scr = at(box(0.054, 0.1, 0.002, mat('screen', { color: C.wing[2], emissive: C.wing[2], emissiveIntensity: 0.8 })), 0, 0, 0.007);
        p.add(scr); g.add(p);
      } else if (i === 1) { // toaster
        g.add(at(box(0.11, 0.075, 0.065, M.chrome()), x, 0.108, 0));
        g.add(at(box(0.07, 0.004, 0.012, M.ink()), x, 0.147, -0.013), at(box(0.07, 0.004, 0.012, M.ink()), x, 0.147, 0.013));
      } else { // thermostat
        const t = at(cyl(0.05, 0.05, 0.022, M.white(), 24), x, 0.13, 0); t.rotation.x = PI / 2;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 8, 24), M.lampGlow()); ring.position.set(x, 0.13, 0.012);
        g.add(t, ring);
      }
    });
    return g;
  },
  'I.2'() {
    const g = G();
    const pal = [C.wing[1], C.wing[2], C.wing[3], C.lamp, C.stone, C.white, C.ink];
    g.add(at(box(0.48, 0.03, 0.48, M.stone()), 0, 0.015, 0));
    let s = 7;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      s = (s * 9301 + 49297) % 233280;
      g.add(at(box(0.075, 0.02, 0.075, M.color(pal[s % pal.length], 0.5)), -0.18 + i * 0.09, 0.04, -0.18 + j * 0.09));
    }
    const mag = G();
    mag.add(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 10, 32), M.brass()));
    const lens = cyl(0.112, 0.112, 0.008, M.glass(), 28); lens.rotation.x = PI / 2; mag.add(lens);
    const handle = at(cyl(0.02, 0.022, 0.2, M.ink(), 10), 0, -0.22, 0); mag.add(handle);
    mag.position.set(0.04, 0.24, 0.06); mag.rotation.set(-1.0, 0, 0.5);
    g.add(mag);
    return g;
  },
  'I.3'() {
    const g = G();
    const c = new THREE.Vector3(0, 0.34, 0);
    g.add(at(cyl(0.12, 0.14, 0.03, M.ink(), 24), 0, 0.015, 0), rodBetween(new THREE.Vector3(0, 0.03, 0), c, 0.01, M.ink()));
    g.add(at(sph(0.075, M.lampGlow()), c.x, c.y, c.z));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      const o = new THREE.Vector3(Math.cos(a) * 0.3, 0.42 + Math.sin(a * 2) * 0.06, Math.sin(a) * 0.22 - 0.05);
      g.add(rodBetween(o, c, 0.008, M.brass()), at(sph(0.025, M.ink(), 12, 8), o.x, o.y, o.z));
    }
    return g;
  },
  'I.4'() {
    const g = G();
    const rack = at(box(0.56, 0.04, 0.1, M.ink()), 0, 0.02, 0); g.add(rack);
    const back = at(box(0.56, 0.08, 0.02, M.ink()), 0, 0.07, -0.05); back.rotation.x = -0.2; g.add(back);
    ['N', 'E', 'X', 'T', '?'].forEach((ch, i) => {
      const last = ch === '?';
      const tex = textTile(ch, last ? C.lamp : '#FBF8F0', C.ink);
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.022), [M.white(), M.white(), M.white(), M.white(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), M.white()]);
      tile.position.set(-0.22 + i * 0.11, 0.09, -0.02); tile.rotation.x = -0.2;
      g.add(tile);
    });
    const pip = canvasTexture(128, 128, (c, w) => {
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, w); c.fillStyle = C.ink;
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]]) { c.beginPath(); c.arc(x * w, y * w, 12, 0, PI * 2); c.fill(); }
    });
    const dm = new THREE.MeshStandardMaterial({ map: pip, roughness: 0.35 });
    [[-0.12, 0.3], [0.1, -0.5]].forEach(([x, r]) => { const d = at(box(0.075, 0.075, 0.075, dm), x, 0.04, 0.16); d.rotation.set(0, r, 0); g.add(d); });
    return g;
  },
  'I.5'() {
    const w = 0.46, h = 0.34;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(w, 0); shape.lineTo(w, h * 0.5);
    [[0.9, 0.58], [0.93, 0.66], [0.82, 0.72], [0.86, 0.8], [0.74, 0.86], [0.76, 0.94], [0.62, 1]].forEach(([x, y]) => shape.lineTo(w * x, h * y));
    shape.lineTo(0, h); shape.lineTo(0, 0);
    const tex = canvasTexture(256, 192, (c, cw, ch) => {
      c.fillStyle = '#BFD3E6'; c.fillRect(0, 0, cw, ch);
      c.fillStyle = C.lamp; c.beginPath(); c.arc(cw * 0.78, ch * 0.3, 22, 0, PI * 2); c.fill();
      c.fillStyle = C.wing[1]; c.beginPath(); c.moveTo(0, ch); c.lineTo(0, ch * 0.62); c.quadraticCurveTo(cw * 0.35, ch * 0.35, cw * 0.6, ch * 0.62); c.quadraticCurveTo(cw * 0.8, ch * 0.5, cw, ch * 0.66); c.lineTo(cw, ch); c.fill();
    });
    tex.repeat.set(1 / w, 1 / h);
    const paint = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide }));
    paint.position.set(-w / 2, -h / 2, 0);
    const frame = framed(w, h, null, M.brass());
    frame.add(paint);
    const holder = G(); holder.add(frame); frame.position.y = h / 2 + 0.06;
    return easel(holder);
  },
  'I.6'() {
    const g = G();
    g.add(at(cyl(0.13, 0.15, 0.06, M.ink(), 24), 0, 0.03, 0), at(cyl(0.08, 0.11, 0.05, M.brass(), 24), 0, 0.085, 0), at(cyl(0.025, 0.03, 0.14, M.brass(), 12), 0, 0.18, 0));
    const pts = [[0.018, 0], [0.022, 0.08], [0.032, 0.16], [0.055, 0.23], [0.1, 0.28], [0.16, 0.31], [0.2, 0.32]].map(([r, y]) => new THREE.Vector2(r, y));
    const horn = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat('brass2', { color: C.brass, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }));
    horn.position.set(0, 0.24, -0.02); horn.rotation.x = 0.95;
    g.add(horn);
    return g;
  },
  'II.1'() {
    const g = G();
    const top = at(box(0.56, 0.035, 0.32, M.color('#B98B5B', 0.7)), 0, 0.2, 0); g.add(top);
    for (const [x, z] of [[-0.25, -0.13], [0.25, -0.13], [-0.25, 0.13], [0.25, 0.13]]) g.add(at(box(0.03, 0.19, 0.03, M.ink()), x, 0.095, z));
    const card = canvasTexture(256, 160, (c, w, h) => {
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); c.fillStyle = C.wing[2]; c.fillRect(0, 0, w, 22);
      c.fillStyle = '#9A978E'; for (let i = 0; i < 4; i++) c.fillRect(20, 48 + i * 26, w - 40 - (i % 2) * 60, 6);
    });
    const cardM = plane(0.22, 0.14, card); cardM.rotation.x = -PI / 2; cardM.position.set(-0.06, 0.219, 0.02); cardM.rotation.z = 0.12; g.add(cardM);
    const pencil = G();
    pencil.add(cyl(0.011, 0.011, 0.2, M.color('#F2B705', 0.5), 6), at(cyl(0, 0.011, 0.035, M.color('#E7D2AE', 0.8), 6), 0, 0.117, 0), at(cyl(0.011, 0.011, 0.02, M.color('#E58FA0', 0.8), 6), 0, -0.11, 0));
    pencil.rotation.set(PI / 2, 0, -0.9); pencil.position.set(0.14, 0.23, 0.05);
    g.add(pencil);
    return g;
  },
  'II.2'() {
    const g = G();
    const slate = canvasTexture(320, 240, (c, w, h) => {
      c.fillStyle = '#2C302E'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.86)'; c.font = `600 54px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('2 + 2 = ?', w / 2, h / 2);
    });
    const board = framed(0.4, 0.3, slate, M.color('#B98B5B', 0.7), 0.03);
    const holder = G(); board.position.y = 0.2; holder.add(board);
    g.add(easel(holder, -0.22));
    const key = G();
    key.add(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 20), M.brass()));
    const shaft = at(cyl(0.011, 0.011, 0.2, M.brass(), 8), 0.14, 0, 0); shaft.rotation.z = PI / 2; key.add(shaft);
    key.add(at(box(0.02, 0.04, 0.014, M.brass()), 0.21, -0.025, 0), at(box(0.02, 0.03, 0.014, M.brass()), 0.17, -0.02, 0));
    key.rotation.set(-PI / 2 + 0.1, 0, 0.3); key.position.set(-0.12, 0.02, 0.2);
    g.add(key);
    return g;
  },
  'II.3'() {
    const g = G();
    const cols = [C.wing[1], C.ink, C.stone, 'glow', C.wing[2]];
    let y = 0;
    cols.forEach((c, i) => {
      const hgt = 0.05 + (i % 2) * 0.015;
      const m = c === 'glow' ? M.lampGlow() : M.color(c, 0.65);
      const b = at(box(0.32 - i * 0.012, hgt, 0.23 - (i % 3) * 0.01, m), (i % 2 ? 0.01 : -0.012), y + hgt / 2, 0);
      b.rotation.y = [0.05, -0.08, 0.12, -0.04, 0.09][i];
      g.add(b);
      g.add(at(box(0.3 - i * 0.012, hgt * 0.8, 0.005, M.color('#FBF7EC', 0.9)), b.position.x, b.position.y, 0.1 - (i % 3) * 0.005));
      y += hgt;
    });
    return g;
  },
  'II.4'() {
    const g = G();
    g.add(at(box(0.3, 0.04, 0.12, M.ink()), 0, 0.02, 0));
    const tex = canvasTexture(140, 200, (c, w, h) => {
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); c.fillStyle = C.wing[2]; c.fillRect(0, 22, w, 5);
      c.fillStyle = '#B8B4AA'; for (let i = 0; i < 6; i++) c.fillRect(12, 50 + i * 24, w - 24, 3);
    });
    const cm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    for (let i = 0; i < 5; i++) {
      const p = G(); p.position.set(0, 0.04, 0.01 * i - 0.02);
      const card = at(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.21, 0.003), [M.white(), M.white(), M.white(), M.white(), cm, M.white()]), 0, 0.12, 0);
      p.add(card); p.rotation.z = 0.6 - i * 0.3; p.rotation.x = -0.12;
      g.add(p);
    }
    return g;
  },
  'II.5'() {
    const g = G();
    const yel = M.color('#F4C22B', 0.35);
    const body = at(sph(0.14, yel), 0, 0.11, -0.02); body.scale.set(1.15, 0.78, 1.25); g.add(body);
    g.add(at(sph(0.085, yel), 0, 0.27, 0.07));
    const beak = at(sph(0.04, M.color('#E8771E', 0.4), 12, 8), 0, 0.255, 0.155); beak.scale.set(1.1, 0.45, 1.2); g.add(beak);
    for (const s of [-1, 1]) g.add(at(sph(0.013, M.ink(), 8, 6), s * 0.04, 0.3, 0.135));
    const tail = at(cyl(0, 0.05, 0.08, yel, 10), 0, 0.17, -0.18); tail.rotation.x = -0.9; g.add(tail);
    return g;
  },
  'II.6'() {
    const g = G();
    const bm = M.wingMetal(2);
    g.add(at(box(0.44, 0.16, 0.22, bm), 0, 0.08, 0));
    const lid = G(); lid.position.set(0, 0.16, -0.11);
    lid.add(at(box(0.44, 0.03, 0.22, bm), 0, 0.015, 0.11)); lid.rotation.x = -2.0; g.add(lid);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 8, 16, PI), M.ink()); handle.position.set(0, 0.17, 0.0); g.add(handle);
    const wrench = G(); wrench.add(cyl(0.012, 0.012, 0.22, M.chrome(), 8), at(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 14, PI * 1.5), M.chrome()), 0, 0.12, 0));
    wrench.position.set(-0.12, 0.2, 0.02); wrench.rotation.z = 0.35; g.add(wrench);
    const sd = G(); sd.add(at(cyl(0.018, 0.018, 0.09, M.wing(3), 8), 0, 0, 0), at(cyl(0.006, 0.006, 0.12, M.chrome(), 6), 0, 0.1, 0));
    sd.position.set(0.1, 0.2, -0.02); sd.rotation.z = -0.3; g.add(sd);
    return g;
  },
  'III.1'() {
    const g = G();
    const tops = [];
    [[-0.26, 0.04], [0, -0.06], [0.26, 0.04]].forEach(([x, z]) => {
      g.add(at(cyl(0.06, 0.07, 0.02, M.brass(), 20), x, 0.01, z), at(cyl(0.012, 0.012, 0.44, M.brass(), 10), x, 0.24, z), at(sph(0.024, M.brass(), 12, 8), x, 0.47, z));
      tops.push(new THREE.Vector3(x, 0.43, z));
    });
    for (let i = 0; i < 2; i++) {
      const a = tops[i], b = tops[i + 1];
      const mid = a.clone().lerp(b, 0.5); mid.y -= 0.12; mid.z += 0.03;
      const curve = new THREE.CatmullRomCurve3([a, mid, b]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.013, 6), M.color(C.wing[3], 0.8)));
    }
    return g;
  },
  'III.2'() {
    const g = G();
    const gb = at(box(0.2, 0.2, 0.2, M.glass()), 0, 0.1, 0.06);
    g.add(gb, at(box(0.21, 0.01, 0.21, M.ink()), 0, 0.005, 0.06));
    const pal = [C.wing[1], C.wing[2], C.wing[3], C.lamp, C.ink, '#8FB7D6'];
    [[-0.3, 0.52], [-0.1, 0.56], [0.1, 0.56], [0.3, 0.52], [-0.16, 0.36], [0.16, 0.36]].forEach(([x, y], i) => {
      const s = i < 4 ? 1 : 0.8;
      const f = G();
      f.add(box(0.12 * s, 0.09 * s, 0.012, M.white()), at(box(0.095 * s, 0.065 * s, 0.002, M.color(pal[i], 0.6)), 0, 0, 0.007));
      f.position.set(x, y, -0.04); f.rotation.z = -x * 0.8;
      g.add(f, rodBetween(new THREE.Vector3(x * 0.85, y - 0.05, -0.04), new THREE.Vector3(x * 0.2, 0.21, 0.04), 0.003, M.ink()));
    });
    return g;
  },
  'III.3'() {
    const g = G();
    g.add(at(box(0.5, 0.02, 0.5, M.white()), 0, 0.01, -0.06));
    g.add(at(cyl(0.045, 0.06, 0.26, M.ink(), 14), 0, 0.15, 0.1), at(sph(0.05, M.ink(), 14, 10), 0, 0.33, 0.1));
    const pts = [];
    for (let z = 0.06; z > -0.3; z -= 0.026) for (let x = -0.06; x <= 0.06; x += 0.026) pts.push([x * (1 + (0.06 - z)), z]);
    for (let a = 0; a < PI * 2; a += PI / 5) pts.push([Math.cos(a) * 0.05, -0.36 + Math.sin(a) * 0.05]); pts.push([0, -0.36]);
    const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.009, 10), new THREE.MeshBasicMaterial({ color: C.ink }), pts.length);
    const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -PI / 2);
    pts.forEach(([x, z], i) => { m4.compose(new THREE.Vector3(x, 0.021, z + 0.04), q, new THREE.Vector3(1, 1, 1)); dots.setMatrixAt(i, m4); });
    g.add(dots);
    return g;
  },
  'III.4'() {
    const g = G();
    const tex = portraitTex();
    [-0.14, 0.14].forEach((x) => { const f = framed(0.2, 0.26, tex, M.brass()); f.position.set(x, 0.19, 0); f.rotation.x = -0.12; g.add(f); });
    g.add(at(box(0.6, 0.04, 0.12, M.ink()), 0, 0.02, -0.02));
    return g;
  },
  'III.5'() {
    const g = G();
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = PI - (i / 20) * PI; pts.push(new THREE.Vector2(Math.sin(t) * Math.pow(Math.sin(t / 2), 1.6) * 0.1, Math.cos(t) * 0.13 + 0.13)); }
    const dropM = mat('drop', { color: '#6E9FE0', roughness: 0.05, transparent: true, opacity: 0.75, physical: true, clearcoat: 1, side: THREE.DoubleSide });
    const drop = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), dropM); drop.position.set(-0.15, 0.0, 0.02);
    g.add(drop);
    const bulb = G(); bulb.position.set(0.15, 0, 0);
    bulb.add(at(cyl(0.035, 0.035, 0.07, M.brass(), 14), 0, 0.035, 0), at(cyl(0.035, 0.045, 0.04, M.glass(), 14), 0, 0.09, 0), at(sph(0.09, M.glass(), 20, 14), 0, 0.18, 0));
    bulb.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 14), M.lampGlow()), 0, 0.18, 0), at(sph(0.04, mat('bulbcore', { color: '#FFF1C9', emissive: '#FFD27A', emissiveIntensity: 1.2 }), 12, 8), 0, 0.18, 0));
    g.add(bulb);
    return g;
  },
  'III.6'() {
    const tex = canvasTexture(360, 280, (c, w, h) => {
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
      c.fillStyle = C.ink; c.font = `800 40px ${FONT}`; c.fillText('House rules', 28, 62);
      c.fillStyle = C.wing[3]; c.fillRect(28, 80, 60, 6);
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = C.ink; c.lineWidth = 3; c.strokeRect(30, 112 + i * 40, 18, 18);
        c.fillStyle = '#A8A49A'; c.fillRect(62, 118 + i * 40, 220 - (i % 2) * 60, 7);
      }
    });
    const f = framed(0.42, 0.33, tex, M.ink(), 0.035);
    const holder = G(); f.position.y = 0.2; holder.add(f);
    return easel(holder);
  },
};

/* ---------- Vault door for the escape rooms ---------- */
function vaultDoor(wing) {
  const g = G();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.12, 12, 48), M.chrome());
  const door = cyl(1.2, 1.2, 0.26, M.wingMetal(wing), 48); door.rotation.x = PI / 2; door.position.z = 0.06;
  const face = cyl(0.95, 0.95, 0.04, M.wingMetal(wing), 48); face.rotation.x = PI / 2; face.position.z = 0.2;
  g.add(ring, door, face);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    const b = cyl(0.04, 0.04, 0.06, M.chrome(), 10); b.rotation.x = PI / 2; b.position.set(Math.cos(a) * 1.07, Math.sin(a) * 1.07, 0.2);
    g.add(b);
  }
  const wheel = G(); wheel.position.z = 0.34;
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 32), M.brass()));
  for (let i = 0; i < 3; i++) { const s = box(0.84, 0.05, 0.05, M.brass()); s.rotation.z = (i / 3) * PI; wheel.add(s); }
  const hub = cyl(0.09, 0.09, 0.12, M.brass(), 16); hub.rotation.x = PI / 2; wheel.add(hub);
  g.add(wheel);
  g.userData.wheel = wheel;
  return g;
}

function badgeTexture() {
  return canvasTexture(128, 128, (c, w) => {
    c.fillStyle = C.lamp; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 2, 0, PI * 2); c.fill();
    c.strokeStyle = '#121212'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(36, 66); c.lineTo(56, 86); c.lineTo(94, 44); c.stroke();
  });
}

/** Build all exhibits. Returns a list of records the navigation and HUD share. */
const PLINTH_W = 0.96, PLINTH_H = 1.0;
export function buildExhibits(scene, museum, halls) {
  const list = [];
  const badgeM = new THREE.MeshBasicMaterial({ map: badgeTexture(), toneMapped: false });
  const discGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.022, 48);
  const rimGeo = new THREE.TorusGeometry(0.44, 0.008, 6, 48);
  const placardBody = new THREE.BoxGeometry(0.66, 0.2, 0.025);
  for (const wing of museum.wings) {
    const n = wing.n;
    const hall = halls[n];
    wing.rooms.forEach((room, i) => {
      const side = i % 2 === 0 ? -1 : 1;          // left first, then right
      const z = -6 - 6 * Math.floor(i / 2);
      const px = side * (HALL_W - 1.45);
      const face = side < 0 ? PI / 2 : -PI / 2;    // turn +z front toward the hall center
      const root = G(); root.position.set(px, 0, z); root.rotation.y = face;
      const plinth = at(box(PLINTH_W, PLINTH_H, PLINTH_W, M.white()), 0, PLINTH_H / 2, 0);
      const base = at(box(PLINTH_W + 0.03, 0.05, PLINTH_W + 0.03, M.ink()), 0, 0.025, 0);
      const cap = at(box(PLINTH_W + 0.02, 0.018, PLINTH_W + 0.02, M.ink()), 0, PLINTH_H - 0.009, 0);
      root.add(plinth, base, cap, blobShadow(2, 2));
      // Turntable: a slow ink disc with a brass rim; the model rides on it
      const obj = G(); obj.position.y = PLINTH_H;
      const disc = at(new THREE.Mesh(discGeo, M.ink()), 0, 0.011, 0);
      const rim = at(new THREE.Mesh(rimGeo, M.brass()), 0, 0.016, 0); rim.rotation.x = PI / 2;
      obj.add(disc, rim);
      const model = MODELS[room.id];
      let inner;
      if (model) inner = model(n);
      else { inner = (BUILD[room.id] || BUILD['I.1'])(); inner.scale.setScalar(LEGACY_SCALE); }
      inner.position.y = 0.022;
      obj.add(inner);
      root.add(obj);
      // Angled placard on the front of the plinth: room id, title and hook
      const placard = G(); placard.position.set(0, PLINTH_H - 0.2, PLINTH_W / 2 + 0.05); placard.rotation.x = -0.62;
      placard.add(new THREE.Mesh(placardBody, M.ink()));
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.18), new THREE.MeshBasicMaterial({ map: placardTexture(room, n), toneMapped: false }));
      label.position.z = 0.0131; placard.add(label);
      const bracket = at(box(0.3, 0.08, 0.06, M.ink()), 0, -0.04, -0.035); placard.add(bracket);
      root.add(placard);
      const badge = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), badgeM);
      badge.position.set(PLINTH_W / 2 - 0.13, PLINTH_H - 0.42, PLINTH_W / 2 + 0.002); badge.visible = false;
      root.add(badge);
      hall.add(root);
      // Wall sign behind the plinth, raised to clear the larger objects
      const sign = signMesh(signTexture(room.id, room.title, n), 1.5, 0.586);
      sign.position.set(side * (HALL_W - 0.015), 2.6, z); sign.rotation.y = face;
      hall.add(sign);
      const action = { type: 'exhibit', id: room.id };
      root.traverse((o) => { if (o.isMesh) o.userData.action = action; });
      sign.userData.action = action;
      list.push({
        id: room.id, title: room.title, wing: n, kind: 'room', root, obj, badge, hover: 0, phase: i * 1.3,
        motion: inner.userData.motion || 'sway',
        anchor: hallToWorld(n, px, 1.75, z),
        view: { pos: hallToWorld(n, px - side * 2.4, 1.62, z + 0.35), target: hallToWorld(n, px, 1.36, z) },
        back: { pos: hallToWorld(n, -side * 0.7, 1.68, z + 3.6), target: hallToWorld(n, px, 1.35, z) },
        meshes: [root, sign],
      });
    });
    // Escape vault at the far end
    const e = wing.escape;
    const v = vaultDoor(n); v.position.set(0, 1.75, -HALL_LEN + 0.02);
    hall.add(v);
    const esign = signMesh(signTexture(e.id, e.title, n), 2.1, 0.82);
    esign.position.set(0, 3.68, -HALL_LEN + 0.02);
    hall.add(esign);
    const action = { type: 'exhibit', id: e.id };
    v.traverse((o) => { if (o.isMesh) o.userData.action = action; });
    esign.userData.action = action;
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), badgeM);
    badge.position.set(1.62, 1.75, -HALL_LEN + 0.04); badge.visible = false;
    hall.add(badge);
    list.push({
      id: e.id, title: e.title, wing: n, kind: 'escape', root: v, obj: v.userData.wheel, badge, hover: 0, phase: 0,
      anchor: hallToWorld(n, 0, 3.1, -HALL_LEN),
      view: { pos: hallToWorld(n, 0, 1.65, -HALL_LEN + 4.6), target: hallToWorld(n, 0, 1.75, -HALL_LEN) },
      back: { pos: hallToWorld(n, 0, 1.65, -HALL_LEN + 8), target: hallToWorld(n, 0, 1.6, -HALL_LEN) },
      meshes: [v, esign],
    });
  }
  return list;
}

/** Slow turntable (round objects) or gentle sway (front-facing ones), plus the hover lift. */
export function animateExhibits(list, t, dt, calm) {
  if (DBG++ < 400) console.log('DBGFRAME', DBG, t.toFixed(2), performance.now().toFixed(0));
  for (const ex of list) {
    const k = Math.min(1, dt * 8);
    ex.hover += ((ex.hovered ? 1 : 0) - ex.hover) * (calm ? 1 : k);
    if (ex.kind === 'escape') {
      if (!calm) ex.obj.rotation.z += dt * (0.05 + ex.hover * 1.2);
      continue;
    }
    ex.obj.position.y = PLINTH_H + (calm ? 0 : ex.hover * 0.06);
    if (calm) { ex.obj.rotation.y = 0; continue; }
    ex.obj.rotation.y = ex.motion === 'turn' ? t * 0.3 + ex.phase : Math.sin(t * 0.3 + ex.phase) * 0.42;
  }
}
