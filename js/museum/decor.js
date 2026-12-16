// The rotunda and the vestibules, dressed: a ring of fluted columns under an inscribed entablature,
// a coffered dome with an oculus whose beam lands on the Black Box, arched portals with engraved names,
// jewel banners, walnut wainscot and gilt mouldings. The themed halls are in halls.js.
// No new lights: detail is geometry and canvas texture, merged per material.
import * as THREE from 'three';
import { NUMERAL, FONT, mat, wrapText, drumArcs } from './scene.js';
import { ROT, DOOR, VEST, WINGS, HALL, hallToWorld } from './layout.js';
import {
  PI, JEWEL, GOLD, noop, tex, rng, goldFill, cofferTex, MAT, bx, pl, uvScale, frame, batch, giltFrame, column, ringRect,
  urn, lightMats, introTexture, roundelTexture, engraveTexture, bannerTexture, panel, insideOf, polar, damask,
} from './craft.js';
import { buildHall } from './halls.js';
import { get as getSetting } from '../settings.js';

const AXIS = { 1: -PI / 2, 2: PI, 3: PI / 2, 4: 0 };   // where each portal sits on the drum (theta 0 = +z, south)

/** A clickable that dispatches a glassbox:secret event (main.js calls action.click). */
export function secret(mesh, id, onClick) {
  mesh.userData.action = { type: 'secret', id, click: () => { if (onClick ? onClick() : true) window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id } })); } };
  return mesh;
}

/* ---------- [perf] Low performance mode: fewer things drawn ---------- */
let perf = getSetting('performance') === true;
const perfHide = new Set();   // light cones and beams, hidden while it is on

/* ---------- Rotunda ---------- */
function buildRotunda(scene, museum) {
  const g = new THREE.Group();
  const B = batch();
  const R = ROT.r, H = ROT.wallH, RC = ROT.colR, NC = ROT.nCol;
  const segs = drumArcs();

  // Wall dressing on each curved segment: walnut wainscot, gilt rail, dark skirting, a cornice ring
  for (const [t0, tl] of segs) {
    const arc = (r, h, y, m) => B.add(uvScale(new THREE.CylinderGeometry(r, r, h, 24, 1, true, t0, tl), (r * tl) / 1.5, h / 1.5), insideOf(m), 0, y, 0);
    arc(R + 0.06, 1.15, 0.575, MAT.walnut());
    arc(R + 0.03, 0.06, 1.17, MAT.gold());
    arc(R + 0.02, 0.2, 0.1, MAT.dark());
    arc(R + 0.04, 0.06, 6.2, MAT.gold());
  }
  B.add(ringRect(R - 0.35, R + 0.13, H - 0.2, H), MAT.plasterDS(), 0, 0, 0);
  B.add(ringRect(R - 0.2, R + 0.13, H - 0.42, H - 0.2), MAT.plasterDS(), 0, 0, 0);
  B.add(ringRect(R - 0.12, R + 0.13, H - 0.52, H - 0.47), MAT.goldDS(), 0, 0, 0);

  // Portals: architrave, archivolt, keystone, an engraved name band and the wing roundel
  for (const n of [1, 2, 3, 4]) {
    const P = frame(WINGS[n].pos.x, WINGS[n].pos.z, WINGS[n].ry);
    const z = 0.52;
    for (const s of [-1, 1]) {
      B.add(bx(0.32, DOOR.h, 0.12), MAT.plaster(), s * (DOOR.w + 0.16), DOOR.h / 2, z + 0.06, 0, 0, 0, P);
      B.add(bx(0.4, 0.3, 0.16), MAT.dark(), s * (DOOR.w + 0.16), 0.15, z + 0.08, 0, 0, 0, P);
    }
    B.add(new THREE.TorusGeometry(DOOR.w + 0.15, 0.15, 8, 40, PI), MAT.plaster(), 0, DOOR.h, z + 0.04, 0, 0, 0, P);
    B.add(new THREE.TorusGeometry(DOOR.w + 0.02, 0.035, 6, 40, PI), MAT.gold(), 0, DOOR.h, z + 0.14, 0, 0, 0, P);
    B.add(bx(0.46, 0.66, 0.34), MAT.marble(), 0, DOOR.h + DOOR.w + 0.08, z + 0.12, 0, 0, 0, P);
    B.add(bx(5.4, 0.62, 0.14), MAT.plaster(), 0, 7.0, z + 0.07, 0, 0, 0, P);
    B.add(bx(5.6, 0.06, 0.2), MAT.gold(), 0, 6.66, z + 0.1, 0, 0, 0, P);
    B.add(bx(5.6, 0.06, 0.2), MAT.gold(), 0, 7.34, z + 0.1, 0, 0, 0, P);
    const w = museum?.wings?.find((x) => x.n === n);
    const label = n === 4 ? (museum?.lab?.name || 'The Lab') + ', upstairs' : w?.name || '';
    const name = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.5), mat('engrave' + n, { map: engraveTexture(label, 58), transparent: true, roughness: 0.4, metalness: 0.4 }));
    name.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 7.0, z + 0.15).premultiply(P)); name.raycast = noop; g.add(name);
    if (n < 4) {
      const rd = panel(0.5, 0.5, roundelTexture(n), 'roundel' + n, { transparent: true, metal: 0.3 });
      rd.applyMatrix4(new THREE.Matrix4().makeTranslation(0, DOOR.h + DOOR.w + 0.06, z + 0.3).premultiply(P)); g.add(rd);
    }
    // Jewel banners either side of each hall portal
    if (n < 4 && w) {
      for (const s of [-1, 1]) {
        const th = AXIS[n] + s * 0.56;
        const b = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.0), mat('banner' + n, { map: bannerTexture(w), roughness: 0.8, alphaTest: 0.5, side: THREE.DoubleSide }));
        b.position.set(Math.sin(th) * (R - 0.25), 4.3, Math.cos(th) * (R - 0.25)); b.rotation.y = th + PI; b.raycast = noop; g.add(b);
        polar(B, new THREE.CylinderGeometry(0.022, 0.022, 1.9, 8).rotateZ(PI / 2), MAT.gold(), R - 0.22, th, 5.86);
      }
    }
  }
  // Diagonal walls: the Glassbox wordmark (NW), a directory of the wings (NE), urns before painted niches (SW, SE)
  const word = tex(1024, 560, (c, w, h) => {
    c.fillStyle = '#2A1B12'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(201,162,58,0.7)'; c.lineWidth = 4; c.strokeRect(26, 26, w - 52, h - 52);
    const s = 112, x0 = 92, y0 = 128;
    c.fillStyle = '#121212'; c.fillRect(x0, y0, s, s);
    c.strokeStyle = goldFill(c, y0, y0 + s); c.lineWidth = 6; c.strokeRect(x0, y0, s, s);
    c.fillStyle = '#E8A317'; [0, 1, 2].forEach((i) => c.fillRect(x0 + 18 + i * 28, y0 + 24, 20, 20));
    c.fillStyle = goldFill(c, 110, 260); c.font = `900 156px ${FONT}`; c.textBaseline = 'alphabetic';
    c.fillText('Glassbox', x0 + s + 36, y0 + s - 2);
    c.fillStyle = '#EADBB8'; c.font = `500 46px ${FONT}`;
    wrapText(c, (museum?.tagline || 'A museum for opening the black box of AI.').replace(/\.$/, ''), w - 184).forEach((l, i) => c.fillText(l, x0, 350 + i * 60));
  }, { text: true });
  const dir = tex(1024, 560, (c, w, h) => {
    c.fillStyle = '#2A1B12'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(201,162,58,0.7)'; c.lineWidth = 4; c.strokeRect(26, 26, w - 52, h - 52);
    c.fillStyle = goldFill(c, 50, 110); c.font = `800 56px ${FONT}`; c.fillText('Galleries', 80, 110);
    const rows = [[1, 'Left', WINGS[1].title], [2, 'Ahead', WINGS[2].title], [3, 'Right', WINGS[3].title], [4, 'Up the stair behind you', WINGS[4].title], [5, 'Upstairs, through the Lab', WINGS[5].title], [6, 'Down the stair below this sign', museum?.undercroft?.name || WINGS[6].title]];
    rows.forEach(([n, where, title], i) => {
      const y = 172 + i * 63;
      c.fillStyle = JEWEL[n]; c.fillRect(80, y - 44, 70, 56);
      c.fillStyle = '#F3D98B'; c.font = `900 34px ${FONT}`; c.textAlign = 'center'; c.fillText(NUMERAL[n], 115, y - 4); c.textAlign = 'left';
      c.fillStyle = '#F1E3BE'; c.font = `700 40px ${FONT}`; c.fillText(title, 180, y - 4);
      c.fillStyle = 'rgba(234,219,184,0.7)'; c.font = `500 26px ${FONT}`; c.fillText(where, 180, y + 24);
    });
  }, { text: true });
  // The directory hangs over the Undercroft door and the wordmark over the Menagerie door, clear of their arches
  for (const [th, t, key, y] of [[-PI * 0.75, word, 'wordmark', 5.45], [PI * 0.75, dir, 'directory', 5.05]]) {
    const m = panel(3.4, 1.86, t, key);
    m.position.set(Math.sin(th) * (R - 0.32), y, Math.cos(th) * (R - 0.32)); m.rotation.y = th + PI; g.add(m);
    const P = frame(Math.sin(th) * (R - 0.34), Math.cos(th) * (R - 0.34), th + PI);
    giltFrame(B, 3.4, 1.86, 0, y, 0, P, 0.09);
  }
  const niche = tex(256, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#9C8A6C'); gr.addColorStop(0.5, '#D9CBAE'); gr.addColorStop(1, '#9C8A6C');
    c.fillStyle = gr; c.beginPath(); c.moveTo(0, h); c.lineTo(0, w / 2); c.arc(w / 2, w / 2, w / 2, PI, 0); c.lineTo(w, h); c.closePath(); c.fill();
    const sh = c.createRadialGradient(w / 2, w * 0.35, 4, w / 2, w * 0.35, w * 0.6);
    sh.addColorStop(0, 'rgba(60,44,28,0.45)'); sh.addColorStop(1, 'rgba(60,44,28,0)');
    c.fillStyle = sh; c.fillRect(0, 0, w, w);
  });
  for (const th of [PI * 0.25, -PI * 0.25]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.0), mat('niche', { map: niche, transparent: true, roughness: 0.9 }));
    m.position.set(Math.sin(th) * (R - 0.05), 2.9, Math.cos(th) * (R - 0.05)); m.rotation.y = th + PI; m.raycast = noop; g.add(m);
    urn(B, Math.sin(th) * (R - 0.75), Math.cos(th) * (R - 0.75));
  }
  // [auditorium] A marquee over the south-east niche: click it to walk up to the Auditorium, off the Lab (theatre-hall.js)
  const marquee = tex(1024, 400, (c, w, h) => {
    c.fillStyle = '#2A1B12'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(201,162,58,0.7)'; c.lineWidth = 4; c.strokeRect(22, 22, w - 44, h - 44);
    c.fillStyle = '#F3D98B'; for (let x = 52; x < w - 40; x += 46) for (const y of [44, h - 44]) { c.beginPath(); c.arc(x, y, 8, 0, PI * 2); c.fill(); }
    c.textAlign = 'center'; c.fillStyle = goldFill(c, 110, 230); c.font = `900 120px ${FONT}`; c.fillText('Auditorium', w / 2, 225);
    c.fillStyle = '#EADBB8'; c.font = `500 44px ${FONT}`; c.fillText('Now showing: the Expedition. Upstairs, by the Lab', w / 2, 310);
  }, { text: true });
  {
    const th = PI * 0.25, m = panel(2.6, 1.02, marquee, 'marquee');
    m.position.set(Math.sin(th) * (R - 0.3), 5.1, Math.cos(th) * (R - 0.3)); m.rotation.y = th + PI; g.add(m);
    giltFrame(B, 2.6, 1.02, 0, 5.1, 0, frame(Math.sin(th) * (R - 0.32), Math.cos(th) * (R - 0.32), th + PI), 0.08);
    m.userData.action = { type: 'stop', id: 'auditorium', tip: { chip: '', cls: 'box', title: 'The Auditorium', note: 'Upstairs, through the Lab' } };
  }

  // Colonnade: sixteen fluted columns with gaps on the four axes, under an inscribed entablature
  const CH = 7.0;
  for (let i = 0; i < NC; i++) {
    const a = ((i + 0.5) / NC) * PI * 2;
    column(B, Math.sin(a) * RC, Math.cos(a) * RC, CH, 0.36, { ry: a });
  }
  B.add(ringRect(RC - 0.42, RC + 0.42, CH, CH + 0.36, 96), MAT.plasterDS());
  B.add(ringRect(RC - 0.4, RC + 0.4, CH + 0.36, CH + 0.78, 96), MAT.plasterDS());
  B.add(ringRect(RC - 0.56, RC + 0.56, CH + 0.78, CH + 0.94, 96), MAT.plasterDS());
  B.add(ringRect(RC - 0.43, RC + 0.43, CH + 0.33, CH + 0.37, 96), MAT.goldDS());
  const fr = tex(1024, 72, (c, w, h) => {
    c.font = `700 40px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center';
    try { c.letterSpacing = '4px'; } catch { /* older canvas */ }
    c.fillStyle = goldFill(c, 10, 62);
    c.fillText('Glassbox, a museum for opening the black box of AI', w / 2, h / 2 + 2);
  }, { text: true, repeat: true });
  fr.repeat.set(3, 1);
  const frIn = fr.clone(); frIn.repeat.set(-3, 1); frIn.wrapS = THREE.RepeatWrapping;
  for (const [r, t, side] of [[RC + 0.405, fr, THREE.FrontSide], [RC - 0.405, frIn, THREE.BackSide]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.38, 96, 1, true), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.35, metalness: 0.6, side }));
    m.position.y = CH + 0.57; m.raycast = noop; g.add(m);
  }

  // Coffered dome with an oculus
  const OC = ROT.oculus, RD = R + 0.12, t0 = Math.asin(OC / RD);
  const domeT = cofferTex(24, 6, 1024, 512, { top: 0.06, bottom: 0.03, inner: '#6E5A3E', frame: '#B9A27C' });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(RD, 48, 18, 0, PI * 2, t0, PI / 2 - t0), mat('dome', { map: domeT, roughness: 0.8, side: THREE.BackSide }));
  dome.position.y = H; dome.raycast = noop; g.add(dome);
  const topY = H + RD * Math.cos(t0);
  B.add(new THREE.TorusGeometry(OC, 0.08, 8, 48).rotateX(PI / 2), MAT.gold(), 0, topY, 0);
  const sky = new THREE.Mesh(new THREE.CircleGeometry(OC + 0.2, 32).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF3DC').multiplyScalar(4), toneMapped: false, fog: false }));
  sky.position.y = topY + 0.06; sky.raycast = noop; g.add(sky);

  // The beam: an additive cone faded at its edges, landing on the Black Box; clicking it high up is a secret
  const strength = { value: 0.3 };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(OC * 0.95, 1.6, topY, 40, 1, true), new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color('#FFD898') }, strength },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = uv.y; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 color; uniform float strength; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.8); float a = f * strength * (0.3 + 0.7 * vY) * smoothstep(0.0, 0.12, vY); gl_FragColor = vec4(color * a, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  beam.position.y = topY / 2; beam.renderOrder = 3;
  beam.raycast = function (ray, hits) { const tmp = []; THREE.Mesh.prototype.raycast.call(this, ray, tmp); for (const h of tmp) if (h.point.y > 3.4) hits.push(h); };
  // The secret lives on an invisible cylinder in the same place, so it can still be found when
  // low performance mode hides the beam
  beam.raycast = () => {};
  const beamHit = new THREE.Mesh(beam.geometry, new THREE.MeshBasicMaterial({ visible: false }));
  beamHit.position.y = topY / 2;
  beamHit.raycast = function (ray, hits) { const tmp = []; THREE.Mesh.prototype.raycast.call(this, ray, tmp); for (const h of tmp) if (h.point.y > 3.4) hits.push(h); };
  secret(beamHit, 'oculus');
  g.add(beam, beamHit);
  perfHide.add(beam); // [perf] no light cones in low performance mode
  const LM = lightMats();
  const glowM = LM.pool.clone(); glowM.opacity = 0.5;
  const glow = new THREE.Mesh(pl(4.8, 4.8).rotateX(-PI / 2), glowM); glow.position.y = 0.007; glow.raycast = noop; glow.renderOrder = 2; g.add(glow);
  // When all three latches open, the beam brightens
  window.addEventListener('glassbox:blackbox-open', () => {
    const calm = document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = strength.value, to = 0.55, t0s = performance.now();
    const step = (now) => {
      const k = calm ? 1 : Math.min(1, (now - t0s) / 1600), e = k * k * (3 - 2 * k);
      strength.value = from + (to - from) * e; glowM.opacity = 0.5 + 0.4 * e;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  // Floor: a compass rosette around the Black Box, a ring inside the colonnade, a border near the wall
  const rose = tex(1024, 1024, (c, w) => {
    const k = w / 7.4, cx = w / 2;
    const ring = (r0, r1, col) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cx, r1 * k, 0, PI * 2); c.arc(cx, cx, r0 * k, 0, PI * 2, true); c.fill(); };
    ring(3.42, 3.62, '#26221E'); ring(3.36, 3.42, GOLD); ring(3.62, 3.68, GOLD);
    ring(2.9, 3.36, '#E9DCC2');
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2 - PI / 2, major = i % 4 === 0, len = (major ? 3.3 : i % 2 === 0 ? 2.55 : 2.0) * k, wd = (major ? 0.36 : 0.22) * k;
      const wing = { 0: 2, 4: 3, 8: 4, 12: 1 }[i];   // canvas up is north: Wing II ahead, III right, the Lab stair behind, I left
      const hue = wing === 4 ? ['#9B6FC6', '#5B2E86'] : wing ? [['', '#4DB089', '#6F86E6', '#E06A5A'][wing], JEWEL[wing]] : [major ? '#E9DCC2' : '#E9DCC2', major ? '#3B342C' : '#6B5A45'];
      const tip = [cx + Math.cos(a) * len, cx + Math.sin(a) * len];
      const l = [cx + Math.cos(a - PI / 2) * wd, cx + Math.sin(a - PI / 2) * wd], r = [cx + Math.cos(a + PI / 2) * wd, cx + Math.sin(a + PI / 2) * wd];
      c.fillStyle = hue[0]; c.beginPath(); c.moveTo(cx, cx); c.lineTo(...l); c.lineTo(...tip); c.closePath(); c.fill();
      c.fillStyle = hue[1]; c.beginPath(); c.moveTo(cx, cx); c.lineTo(...r); c.lineTo(...tip); c.closePath(); c.fill();
    }
    ring(0, 1.0, '#26221E'); ring(1.0, 1.06, GOLD);
    const rr = rng(9);
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(90,78,64,${0.08 + rr() * 0.12})`; c.lineWidth = 1 + rr() * 2; c.beginPath(); let x = rr() * w, y = rr() * w; c.moveTo(x, y); for (let s = 0; s < 30; s++) { x += (rr() - 0.5) * 40; y += (rr() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); }
    c.globalCompositeOperation = 'source-over';
  });
  const rm = new THREE.Mesh(pl(7.4, 7.4).rotateX(-PI / 2), mat('rosette', { map: rose, transparent: true, roughness: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  rm.position.y = 0.004; rm.raycast = noop; rm.renderOrder = 1; g.add(rm);
  B.add(new THREE.RingGeometry(RC - 0.95, RC - 0.78, 128).rotateX(-PI / 2), MAT.inlay(MAT.dark()), 0, 0.003, 0);
  B.add(new THREE.RingGeometry(RC - 0.74, RC - 0.71, 128).rotateX(-PI / 2), MAT.inlay(MAT.gold()), 0, 0.003, 0);
  B.add(new THREE.RingGeometry(R - 0.62, R - 0.42, 128).rotateX(-PI / 2), MAT.inlay(MAT.dark()), 0, 0.003, 0);

  B.flush(g);
  scene.add(g);
}

/* ---------- Vestibules between the rotunda and each hall ---------- */
function buildVestibule(n, hall, wing) {
  const B = batch();
  const hw = VEST.hw, sp = VEST.spring, len = VEST.z0 + 0.1 - VEST.z1, zc = (VEST.z0 + 0.1 + VEST.z1) / 2;
  // Coffered barrel vault in the wing's jewel
  const vt = cofferTex(10, 2, 1024, 256, { inner: JEWEL[n] });
  vt.repeat.set(1, len / 2.4);
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(hw, hw, len, 32, 1, true, PI / 2, PI).rotateX(PI / 2), mat('vestVault' + n, { map: vt, roughness: 0.75, side: THREE.BackSide }));
  vault.position.set(0, sp, zc); vault.raycast = noop; hall.add(vault);
  for (const s of [-1, 1]) {
    const P = frame(s * hw, 0, s < 0 ? PI / 2 : -PI / 2);
    const along = (z) => (s < 0 ? -z : z);
    B.add(bx(len, 1.1, 0.05), MAT.walnut(), along(zc), 0.55, 0.025, 0, 0, 0, P);
    B.add(bx(len, 0.18, 0.08), MAT.dark(), along(zc), 0.09, 0.04, 0, 0, 0, P);
    B.add(bx(len, 0.05, 0.08), MAT.gold(), along(zc), 1.12, 0.04, 0, 0, 0, P);
    B.add(bx(len, 0.24, 0.34), MAT.plaster(), along(zc), sp - 0.1, 0.17, 0, 0, 0, P);
    B.add(bx(len, 0.05, 0.06), MAT.gold(), along(zc), sp - 0.28, 0.03, 0, 0, 0, P);
    B.add(pl(3.0, 2.6, 0.75), MAT.damask(n), along(-1.75), 2.75, 0.006, 0, 0, 0, P);
    giltFrame(B, 3.0, 2.6, along(-1.75), 2.75, 0.03, P, 0.08);
  }
  // Wall text on the left, the hall's name and roundel on the right
  if (wing) {
    const it = panel(2.6, 2.08, introTexture(wing, WINGS[n].title), 'intro' + n);
    it.position.set(-hw + 0.04, 2.75, -1.75); it.rotation.y = PI / 2; hall.add(it);
  }
  const rd = panel(1.1, 1.1, roundelTexture(n), 'roundel' + n, { transparent: true, metal: 0.3 });
  rd.position.set(hw - 0.04, 3.2, -1.75); rd.rotation.y = -PI / 2; hall.add(rd);
  const tt = panel(2.6, 0.26, engraveTexture(WINGS[n].title, 64), 'hallTitle' + n, { transparent: true, metal: 0.4 });
  tt.position.set(hw - 0.04, 2.1, -1.75); tt.rotation.y = -PI / 2; hall.add(tt);
  // The hall portal: architrave, archivolt, keystone, frieze with the hall's name, and a pediment with the roundel
  const zf = VEST.z1;
  for (const s of [-1, 1]) B.add(bx(0.3, DOOR.h, 0.1), MAT.plaster(), s * (DOOR.w + 0.15), DOOR.h / 2, zf + 0.05);
  B.add(new THREE.TorusGeometry(DOOR.w + 0.15, 0.14, 8, 40, PI), MAT.plaster(), 0, DOOR.h, zf + 0.02);
  B.add(new THREE.TorusGeometry(DOOR.w + 0.02, 0.03, 6, 40, PI), MAT.gold(), 0, DOOR.h, zf + 0.12);
  B.add(bx(0.42, 0.6, 0.3), MAT.marble(), 0, DOOR.h + DOOR.w + 0.05, zf + 0.15);
  B.add(bx(5.8, 0.36, 0.2), MAT.plaster(), 0, 6.5, zf + 0.1);
  B.add(bx(6.0, 0.1, 0.3), MAT.plaster(), 0, 6.73, zf + 0.15);
  const tri = new THREE.Shape([new THREE.Vector2(-2.9, 0), new THREE.Vector2(2.9, 0), new THREE.Vector2(0, 0.95)]);
  B.add(new THREE.ExtrudeGeometry(tri, { depth: 0.24, bevelEnabled: false }), MAT.plaster(), 0, 6.78, zf);
  const tri2 = new THREE.Shape([new THREE.Vector2(-3.05, 0), new THREE.Vector2(3.05, 0), new THREE.Vector2(0, 1.06)]);
  B.add(new THREE.ExtrudeGeometry(tri2, { depth: 0.1, bevelEnabled: false }), MAT.gold(), 0, 6.74, zf + 0.06);
  const pr = panel(0.56, 0.56, roundelTexture(n), 'roundel' + n, { transparent: true, metal: 0.3 });
  pr.position.set(0, 7.1, zf + 0.29); hall.add(pr);
  const fr = panel(5.4, 0.3, engraveTexture(WINGS[n].title, 60), 'hallTitle' + n, { transparent: true, metal: 0.4 });
  fr.position.set(0, 6.5, zf + 0.205); hall.add(fr);
  // Jewel thresholds and a bronze lantern
  B.add(pl(DOOR.w * 2, 0.4).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(n)), 0, 0.006, 0.45);
  B.add(pl(DOOR.w * 2, 0.4).rotateX(-PI / 2), MAT.inlay(MAT.jewelStone(n)), 0, 0.006, zf - 0.15);
  const ly = 6.0;
  B.add(new THREE.CylinderGeometry(0.012, 0.012, 2.4, 6), MAT.bronze(), 0, sp + hw - 1.2, zc);
  B.add(new THREE.CylinderGeometry(0.22, 0.16, 0.5, 8, 1, true), MAT.glow(), 0, ly, zc);
  B.add(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 8), MAT.bronze(), 0, ly + 0.28, zc);
  B.add(new THREE.ConeGeometry(0.24, 0.24, 8), MAT.bronze(), 0, ly + 0.43, zc);
  B.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 8), MAT.bronze(), 0, ly - 0.27, zc);
  B.flush(hall);
}

const zoneFns = new Set(), builtFns = new Set();
/** Called with the new area whenever showZone runs (lighting.js re-aims its key light and shadows). */
export function onZone(fn) { zoneFns.add(fn); }
/** Called with each hall group built after first paint (lighting.js sets its shadow flags). */
export function onBuilt(fn) { builtFns.add(fn); }
/** Tell onBuilt listeners about a group that arrived late (a Blender model swapped in: js/museum/models/glb.js). */
export function announceBuilt(g) { for (const fn of builtFns) fn(g); }

/* ---------- Only draw what can be seen ----------
   Halls sit on a cross, so from inside a wing the two side wings' interiors (beyond their vestibules)
   can't be seen: Wing II and the Lab upstairs from Wings I and III, Wings I and III from Wing II and the
   stair hall. The Undercroft's dig is underground: it shows only from the rotunda and from inside it, and
   from inside it no hall can be seen. Their vestibules, the stair hall, the Undercroft stair and the rotunda
   always stay, so nothing visible pops. */
const deep = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set(), 6: new Set(), 7: new Set() };
// The Workshop (5) opens only off the Lab, so it shows from the stair hall and Lab and hides everywhere else.
// The Menagerie (7) opens only off the rotunda, through a narrow door: it shows from the lobby and from inside.
const HIDE = { lobby: [5], 1: [2, 4, 5, 6, 7], 3: [2, 4, 5, 6, 7], 2: [1, 3, 5, 6, 7], 4: [1, 3, 6, 7], 5: [1, 2, 3, 6, 7], 6: [1, 2, 3, 4, 5, 7], 7: [1, 2, 3, 4, 5, 6] };
// [perf] Low performance mode draws only the area you stand in: every other hall interior hides
// (the rotunda, the vestibules and the stair hall stay, so the way back is always there).
const PERF_HIDE = { lobby: [1, 2, 3, 4, 5, 6, 7], 1: [2, 3, 4, 5, 6, 7], 2: [1, 3, 4, 5, 6, 7], 3: [1, 2, 4, 5, 6, 7], 4: [1, 2, 3, 5, 6, 7], 5: [1, 2, 3, 4, 6, 7], 6: [1, 2, 3, 4, 5, 7], 7: [1, 2, 3, 4, 5, 6] };
const NEAR = { 4: [5], 5: [4] };   // areas that see into each other's exhibits (through the Workshop arch)
let zoneNow = 'lobby', exhibitParts = null, exhibitList = null;
function hallVisibility() {
  const hide = (perf ? PERF_HIDE : HIDE)[zoneNow] || [];
  for (const n of [1, 2, 3, 4, 5, 6, 7]) for (const o of deep[n]) if (!exhibitParts?.has(o)) o.visible = !hide.includes(n);
}
function collectDeep(root) {
  root.traverse((o) => { if (o.userData.deepHall) deep[o.userData.deepHall].add(o); });
}

/** Only draw the exhibits the camera could see: all of them from the rotunda, just this wing's from inside a wing,
 *  and hide the hall interiors that can't be seen from here. */
export function showZone(exhibits, zone) {
  exhibitParts ??= new Set(exhibits.flatMap((e) => e.meshes || [e.root]));
  exhibitList = exhibits;
  for (const e of exhibits) {
    const on = perf ? zone === e.wing : (zone == null || zone === 'lobby' ? e.wing !== 5 : zone === e.wing || !!NEAR[zone]?.includes(e.wing)); // [perf] only this area's exhibits
    for (const m of e.meshes || [e.root]) m.visible = on;
  }
  zoneNow = zone ?? 'lobby';
  if (typeof zoneNow === 'number') ensureHall(zoneNow);   // arrived before idle time built it
  hallVisibility();
  for (const b of perfHide) b.visible = !perf;
  for (const fn of zoneFns) fn(zone);
}
// [perf] Switching live: redraw the visibility for the area you are in
window.addEventListener('glassbox:settings', (e) => {
  const k = e.detail?.key;
  if (k !== 'performance' && k != null) return;
  const on = getSetting('performance') === true;
  if (on === perf) return;
  perf = on;
  if (exhibitList) showZone(exhibitList, zoneNow);
  else { hallVisibility(); for (const b of perfHide) b.visible = !perf; }
});

/* ---------- Build the start hall now, the rest in idle time after first paint ---------- */
let pending = [], buildHallNow = null;
function ensureHall(n) { if (pending.includes(n)) { pending = pending.filter((k) => k !== n); buildHallNow(n); } }
/** The wing the first view looks into: ?view= or ?open= names it; the entrance and rotunda look north into Wing II. */
function startWing() {
  const p = new URLSearchParams(location.search), v = p.get('open') || p.get('view') || '';
  const w = /^wing-(\d)$/.exec(v); if (w) return Number(w[1]);
  if (/^(L\.|lab|stairs|auditorium)/i.test(v)) return 4;
  if (/^(W\.|workshop|wing-5)/i.test(v)) return 5;
  if (/^(U\.|undercroft|descent)/i.test(v)) return 6;
  if (/^menagerie/i.test(v)) return 7;
  const r = /^(I{1,3})\./.exec(v); if (r) return r[1].length;
  return 2;
}
const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 600 }) : setTimeout(fn, 60));

/** Dress the building: the rotunda, the vestibules, the four themed halls and the Undercroft. */
export function buildDecor(scene, museum, halls) {
  buildRotunda(scene, museum);
  for (const n of [1, 2, 3]) buildVestibule(n, halls[n], museum?.wings?.find((w) => w.n === n));
  collectDeep(scene);                                   // hall floors from scene.js
  buildHallNow = (n) => {
    const g = buildHall(n, museum, halls, { secret });
    if (n !== 4) { g.userData.deepHall = n; deep[n].add(g); } else collectDeep(g);   // the stair hall stays; the Lab room can hide
    hallVisibility();
    for (const fn of builtFns) fn(g);
  };
  const first = startWing();
  pending = [1, 2, 3, 4, 5, 6, 7].filter((n) => n !== first);
  buildHallNow(first);
  const next = () => { if (!pending.length) return; ensureHall(pending[0]); idle(next); };
  requestAnimationFrame(() => idle(next));              // after first paint
}
