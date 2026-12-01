// Wing I objects: How It Works.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  THREE, C, FONT, PI, G, V, at, rot, MX, rbox, box, cyl, sph, torus, lathe, tube, rod, extrude, picFrame, plane, picMat, textTexture, roundRect,
} from './kit.js';

/* A bell jar on a wooden base. */
function bellJar(r, h) {
  const g = G();
  g.add(at(cyl(r + 0.02, r + 0.03, 0.045, MX.darkWood(), 28), 0, 0.0225, 0));
  g.add(rot(at(torus(r + 0.022, 0.006, MX.brass(), 6, 32), 0, 0.045, 0), PI / 2, 0, 0));
  const pts = [[r, 0]];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * (PI / 2); pts.push([Math.max(r * Math.cos(a), 0.0001), h - r + Math.sin(a) * r]); }
  const dome = lathe(pts, MX.glass(), 28);
  dome.position.y = 0.045; dome.renderOrder = 2; g.add(dome);
  g.add(at(sph(0.022, MX.brass(), 14, 10), 0, 0.045 + h + 0.012, 0));
  return g;
}

function screenTex(n) {
  return textTexture(128, 256, (g, w, h) => {
    g.fillStyle = '#0E1512'; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, C.wing[n]); grd.addColorStop(1, '#0C2A1F');
    g.fillStyle = grd; g.fillRect(4, 4, w - 8, h - 8);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = `800 30px ${FONT}`; g.textAlign = 'center'; g.fillText('9:41', w / 2, 52);
    const cols = ['#F4C22B', '#FFFFFF', '#E8771E', '#8FD3B6', '#FFFFFF', '#B9C7FF'];
    for (let i = 0; i < 6; i++) { g.fillStyle = cols[i]; roundRect(g, 18 + (i % 3) * 34, 110 + Math.floor(i / 3) * 40, 24, 24, 6); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.85)'; roundRect(g, 18, 200, 92, 22, 11); g.fill();
  });
}

export const W1 = {
  'I.1'(n) {
    const g = G();
    const xs = [-0.3, 0, 0.3];
    xs.forEach((x, i) => {
      const jar = bellJar(0.13, 0.32); jar.position.set(x, 0, i === 1 ? -0.06 : 0.04); g.add(jar);
      const inside = G(); inside.position.set(x, 0.045, jar.position.z); g.add(inside);
      if (i === 0) { // phone on a little stand, screen lit: uses AI
        inside.add(at(rbox(0.07, 0.02, 0.06, 0.006, MX.ink()), 0, 0.01, 0));
        const p = G(); p.position.set(0, 0.11, 0); p.rotation.x = -0.18;
        p.add(rbox(0.085, 0.17, 0.014, 0.012, MX.inkGloss()));
        p.add(at(plane(0.074, 0.152, new THREE.MeshBasicMaterial({ map: screenTex(n), toneMapped: false })), 0, 0, 0.0075));
        inside.add(p);
      } else if (i === 1) { // toaster: no AI, plain chrome
        inside.add(at(rbox(0.17, 0.12, 0.1, 0.03, MX.chrome()), 0, 0.065, 0));
        for (const z of [-0.022, 0.022]) {
          inside.add(at(box(0.12, 0.004, 0.018, MX.ink()), 0, 0.126, z));
          inside.add(at(rbox(0.1, 0.07, 0.012, 0.01, MX.matte('#C98A4B', 0.9)), 0, 0.15, z));
        }
        inside.add(at(rbox(0.012, 0.02, 0.03, 0.005, MX.ink()), 0.091, 0.08, 0));
        inside.add(at(cyl(0.008, 0.008, 0.01, MX.ink(), 10), -0.04, 0.03, 0.052)).children.at(-1).rotation.x = PI / 2;
      } else { // thermostat, glowing ring: uses AI
        const t = G(); t.position.set(0, 0.13, 0); t.rotation.x = -0.25;
        t.add(rot(cyl(0.075, 0.075, 0.03, MX.white(), 32), PI / 2, 0, 0));
        t.add(at(torus(0.062, 0.007, MX.glow(n), 8, 36), 0, 0, 0.016));
        const face = textTexture(128, 128, (c, w) => {
          c.fillStyle = '#101614'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, PI * 2); c.fill();
          c.fillStyle = '#FFFFFF'; c.font = `800 52px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('72', w / 2, w / 2 + 4);
        });
        t.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.05, 28), new THREE.MeshBasicMaterial({ map: face, toneMapped: false })), 0, 0, 0.0155));
        inside.add(t, at(cyl(0.012, 0.016, 0.06, MX.steel(), 10), 0, 0.03, -0.01));
      }
    });
    g.userData.motion = 'sway';
    return g;
  },

  'I.2'(n) {
    const g = G();
    g.add(at(rbox(0.7, 0.05, 0.52, 0.02, MX.darkWood()), 0, 0.025, 0));
    const pal = [C.wing[1], C.wing[2], C.wing[3], C.lamp];
    const tileGeo = new RoundedBoxProxy(0.085, 0.03, 0.085);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) {
      const k = (i + j) % 4 === 0 ? 0 : (i * 3 + j) % 2 ? 1 : 3; // a repeating pattern to find
      const odd = i === 4 && j === 2;
      const m = odd ? MX.glow(n) : MX.plastic(pal[k]);
      g.add(at(tileGeo.make(m), -0.285 + i * 0.095, 0.065, -0.19 + j * 0.095));
    }
    const mag = G();
    mag.add(torus(0.17, 0.018, MX.brass(), 10, 40));
    mag.add(rot(cyl(0.165, 0.165, 0.01, MX.glassFront(), 32), PI / 2, 0, 0));
    mag.add(at(cyl(0.02, 0.024, 0.05, MX.brass(), 12), 0, -0.205, 0));
    const handle = lathe([[0, 0], [0.024, 0.005], [0.03, 0.05], [0.026, 0.13], [0.03, 0.2], [0.02, 0.215], [0, 0.22]], MX.darkWood(), 14);
    handle.rotation.z = PI; handle.position.y = -0.225; mag.add(handle);
    mag.position.set(0.05, 0.36, 0.04); mag.rotation.set(-1.05, 0, 0.55);
    g.add(mag);
    g.userData.motion = 'sway';
    return g;
  },

  'I.3'(n) {
    const g = G();
    g.add(at(cyl(0.2, 0.24, 0.05, MX.ink(), 32), 0, 0.025, 0), at(torus(0.205, 0.008, MX.brass(), 6, 40), 0, 0.05, 0));
    g.children.at(-1).rotation.x = PI / 2;
    const c = V(0.04, 0.5, 0);
    g.add(rod(V(0.04, 0.05, 0), c, 0.016, MX.brass()));
    g.add(at(sph(0.1, MX.glow(n), 24, 16), c.x, c.y, c.z), at(sph(0.13, MX.glassFront(), 24, 16), c.x, c.y, c.z));
    const ins = [[-0.38, 0.78, 0.0, 0.006], [-0.42, 0.6, 0.08, 0.016], [-0.4, 0.42, -0.04, 0.009], [-0.34, 0.25, 0.06, 0.022], [-0.2, 0.82, -0.08, 0.012]];
    ins.forEach(([x, y, z, r]) => {
      const p = V(x, y, z);
      const mid = p.clone().lerp(c, 0.5); mid.y += 0.04;
      g.add(tube([p, mid, c], r, MX.brass(), 16, 8));
      g.add(at(sph(0.034, MX.inkGloss(), 14, 10), x, y, z));
    });
    const out = V(0.4, 0.56, 0.02);
    g.add(tube([c, V(0.25, 0.53, 0.01), out], 0.02, MX.softGlow(n), 16, 8));
    const tip = at(cyl(0, 0.045, 0.08, MX.glow(n), 16), out.x + 0.03, out.y, out.z); tip.rotation.z = -PI / 2; g.add(tip);
    g.userData.motion = 'sway';
    return g;
  },

  'I.4'(n) {
    const g = G();
    // Rack: an extruded wedge profile, like a letter-tile rack
    const s = new THREE.Shape(); s.moveTo(-0.07, 0); s.lineTo(0.07, 0); s.lineTo(0.07, 0.03); s.lineTo(-0.02, 0.09); s.lineTo(-0.07, 0.09); s.lineTo(-0.07, 0);
    const rack = extrude(s, 0.8, MX.wood(), 0.006); rack.rotation.y = PI / 2; rack.position.set(0, 0.006, 0.02); g.add(rack);
    const letters = ['N', 'E', 'X', 'T', '?'];
    const pts = [1, 1, 8, 1, 0];
    letters.forEach((ch, i) => {
      const last = ch === '?';
      const tex = textTexture(128, 128, (c, w) => {
        c.fillStyle = last ? C.lamp : '#F6EBD2'; c.fillRect(0, 0, w, w);
        c.fillStyle = C.ink; c.font = `900 84px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(ch, w / 2, w / 2 + 6);
        if (!last) { c.font = `700 22px ${FONT}`; c.fillText(String(pts[i]), w - 20, w - 18); }
      });
      const face = last ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: '#FFFFFF', emissiveMap: tex, emissiveIntensity: 0.25 }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
      const tile = G();
      tile.add(rbox(0.13, 0.13, 0.035, 0.012, last ? MX.plastic(C.lamp) : MX.matte('#F1E4C6', 0.6)));
      tile.add(at(plane(0.112, 0.112, face), 0, 0, 0.0181));
      tile.position.set(-0.3 + i * 0.15, 0.15, 0.02); tile.rotation.x = -0.32;
      if (last) { tile.position.y += 0.03; tile.rotation.z = 0.12; }
      g.add(tile);
    });
    // Dice
    const faces = [1, 6, 2, 5, 3, 4].map((v) => {
      const tex = textTexture(128, 128, (c, w) => {
        c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, w); c.fillStyle = v === 1 ? C.wing[3] : C.ink;
        const P = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] }[v];
        for (const [x, y] of P) { c.beginPath(); c.arc((x * w) / 4, (y * w) / 4, v === 1 ? 17 : 12, 0, PI * 2); c.fill(); }
      });
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 });
    });
    [[-0.2, 0.17, 0.4, 0.3], [0.14, 0.2, -0.5, 1.2]].forEach(([x, z, ry, rx]) => {
      const d = new THREE.Mesh(new RoundedBoxProxy(0.11, 0.11, 0.11).geo(0.018), faces);
      d.position.set(x, 0.055, z); d.rotation.set(0, ry, 0); if (rx > 1) d.rotation.z = PI / 2;
      g.add(d);
    });
    g.userData.motion = 'sway';
    return g;
  },

  'I.5'(n) {
    const g = G();
    // Easel
    const legM = MX.wood();
    g.add(rot(at(rbox(0.035, 0.86, 0.03, 0.008, legM), -0.24, 0.42, 0.02), -0.12, 0, -0.08));
    g.add(rot(at(rbox(0.035, 0.86, 0.03, 0.008, legM), 0.24, 0.42, 0.02), -0.12, 0, 0.08));
    g.add(rot(at(rbox(0.035, 0.8, 0.03, 0.008, legM), 0, 0.39, -0.16), 0.3, 0, 0));
    g.add(at(rbox(0.62, 0.035, 0.07, 0.008, legM), 0, 0.2, 0.05));
    // Painting with a torn top-right corner
    const w = 0.56, h = 0.42;
    const tex = textTexture(512, 384, (c, cw, ch) => {
      const sky = c.createLinearGradient(0, 0, 0, ch); sky.addColorStop(0, '#9CC3E4'); sky.addColorStop(1, '#E8EEF0');
      c.fillStyle = sky; c.fillRect(0, 0, cw, ch);
      c.fillStyle = C.lamp; c.beginPath(); c.arc(cw * 0.22, ch * 0.28, 34, 0, PI * 2); c.fill();
      c.fillStyle = '#7E9A86'; c.beginPath(); c.moveTo(0, ch * 0.7); c.lineTo(cw * 0.3, ch * 0.38); c.lineTo(cw * 0.52, ch * 0.62); c.lineTo(cw * 0.72, ch * 0.3); c.lineTo(cw, ch * 0.66); c.lineTo(cw, ch); c.lineTo(0, ch); c.fill();
      c.fillStyle = C.wing[1]; c.beginPath(); c.moveTo(0, ch); c.lineTo(0, ch * 0.78); c.quadraticCurveTo(cw * 0.4, ch * 0.6, cw * 0.65, ch * 0.8); c.quadraticCurveTo(cw * 0.85, ch * 0.72, cw, ch * 0.82); c.lineTo(cw, ch); c.fill();
    });
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(w, 0); shape.lineTo(w, h * 0.46);
    [[0.93, 0.52], [0.95, 0.6], [0.86, 0.66], [0.89, 0.74], [0.78, 0.8], [0.8, 0.9], [0.68, 0.94], [0.62, 1]].forEach(([x, y]) => shape.lineTo(w * x, h * y));
    shape.lineTo(0, h); shape.lineTo(0, 0);
    tex.repeat.set(1 / w, 1 / h);
    const art = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    art.position.set(-w / 2, -h / 2, 0.004);
    const frame = picFrame(w, h, 0.05, MX.brass(), null, 0.04);
    frame.add(at(plane(w, h, MX.matte('#2B2B2B', 0.9)), 0, 0, -0.008), art);
    // The missing corner being filled in: a glowing grid in the wing color
    const fill = new THREE.Mesh(new THREE.ShapeGeometry((() => {
      const f = new THREE.Shape(); f.moveTo(w, h * 0.46);
      [[0.93, 0.52], [0.95, 0.6], [0.86, 0.66], [0.89, 0.74], [0.78, 0.8], [0.8, 0.9], [0.68, 0.94], [0.62, 1]].forEach(([x, y]) => f.lineTo(w * x, h * y));
      f.lineTo(w, h); f.lineTo(w, h * 0.46); return f;
    })()), new THREE.MeshBasicMaterial({ color: C.wing[n], transparent: true, opacity: 0.45, toneMapped: false }));
    fill.position.set(-w / 2, -h / 2, 0.002); frame.add(fill);
    const wire = new THREE.Mesh(fill.geometry, new THREE.MeshBasicMaterial({ color: '#BFF5DC', wireframe: true, toneMapped: false }));
    wire.position.copy(fill.position); wire.position.z += 0.001; frame.add(wire);
    const holder = G(); holder.add(frame); holder.position.set(0, 0.45, 0.07); holder.rotation.x = -0.12;
    g.add(holder);
    // The torn-off scrap lying at the foot of the easel
    const scrap = new THREE.Mesh(new THREE.ShapeGeometry((() => {
      const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(0.1, -0.02); f.lineTo(0.12, 0.06); f.lineTo(0.03, 0.09); f.lineTo(0, 0); return f;
    })()), new THREE.MeshStandardMaterial({ color: '#AFC9DE', roughness: 0.9, side: THREE.DoubleSide }));
    scrap.rotation.set(-PI / 2, 0, 0.5); scrap.position.set(0.18, 0.004, 0.24); g.add(scrap);
    g.userData.motion = 'sway';
    return g;
  },

  'I.6'(n) {
    const g = G();
    // Trophy: stepped base, cup, handles
    g.add(at(rbox(0.36, 0.08, 0.3, 0.015, MX.ink()), 0, 0.04, 0), at(rbox(0.28, 0.06, 0.22, 0.012, MX.ink()), 0, 0.11, 0));
    const plaque = textTexture(256, 64, (c, w, h) => {
      c.fillStyle = '#D9B54A'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8E6B24'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#2A2108'; c.font = `800 26px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Most confident', w / 2, h / 2 + 2);
    });
    g.add(at(plane(0.24, 0.06, new THREE.MeshStandardMaterial({ map: plaque, metalness: 0.6, roughness: 0.35 })), 0, 0.045, 0.1505));
    const cup = lathe([[0, 0], [0.07, 0], [0.07, 0.015], [0.025, 0.04], [0.02, 0.12], [0.04, 0.14], [0.1, 0.2], [0.13, 0.3], [0.125, 0.31], [0, 0.31]], MX.brass(), 32);
    cup.position.y = 0.14; g.add(cup);
    for (const s of [-1, 1]) { const hnd = torus(0.055, 0.011, MX.brass(), 8, 20, PI); hnd.position.set(s * 0.13, 0.38, 0); hnd.rotation.z = s > 0 ? -PI / 2 : PI / 2; g.add(hnd); }
    // Gramophone horn rising out of the cup, mouth to the front
    const hornPts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; hornPts.push([0.02 + Math.pow(t, 3.2) * 0.22, t * 0.42]); }
    const hornOut = lathe(hornPts, MX.brass(), 32);
    const hornIn = lathe(hornPts.map(([r, y]) => [r - 0.004, y]).reverse(), MX.wingMatte(n), 32);
    const horn = G(); horn.add(hornOut, hornIn);
    horn.add(at(torus(0.24, 0.008, MX.darkBrass(), 6, 40), 0, 0.42, 0)); horn.children.at(-1).rotation.x = PI / 2;
    horn.position.set(0, 0.42, -0.02); horn.rotation.x = 0.85;
    g.add(horn);
    g.userData.motion = 'sway';
    return g;
  },
};

/* Tiny helper so tiles and dice reuse one rounded geometry. */
function RoundedBoxProxy(w, h, d) {
  let geo = null;
  return {
    geo(r = 0.012) { return geo || (geo = new RoundedBoxGeometry(w, h, d, 3, r)); },
    make(m) { return new THREE.Mesh(this.geo(), m); },
  };
}
