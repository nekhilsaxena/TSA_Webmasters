// The mirror hall's glass: a ring of tall mirrors that drop out of the dark on their rods and swing to
// a stop round the sanctum, and the beams of attention that ricochet between them before they reach
// their words. Each beam is a chain of segments drawn as the light travels; every mirror it strikes
// swivels to bounce it on and flashes, and the word lights up only when its light arrives.
import * as THREE from 'three';
import { glow, flame, settle, canvasTex } from './kit.js';

const N = 22, BOUNCES = 3, SPEED = 16; // mirrors, bounces per beam, metres of light a second

export function buildMirrorHall(S, g, SANCTUM) {
  const { C, tw, calm, emit } = S;
  const frame = new THREE.MeshStandardMaterial({ color: C.gold, metalness: 0.9, roughness: 0.3 });
  const rodMat = new THREE.MeshStandardMaterial({ color: C.gold, metalness: 0.8, roughness: 0.4 });
  const panelGeo = new THREE.BoxGeometry(1.1, 1.8, 0.05), frameGeo = new THREE.BoxGeometry(1.3, 2.0, 0.04), rodGeo = new THREE.CylinderGeometry(0.02, 0.02, 30).translate(0, 16, 0);
  const tmp = new THREE.Object3D();
  // real reflections: a cube camera in the middle of the hall photographs the room now and then (mirrors hidden)
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  const cubeCam = new THREE.CubeCamera(0.1, 40, cubeRT); cubeCam.position.set(SANCTUM.x, SANCTUM.y + 3.5, SANCTUM.z); g.add(cubeCam);
  let snapIn = 0;
  // and a band of light that sweeps across each glass now and then, as if a lamp passed
  const sheenTex = canvasTex(256, 64, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.53, 'rgba(255,255,255,0.3)'); gr.addColorStop(0.58, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  }, { srgb: false });
  const sheenGeo = new THREE.PlaneGeometry(1.1, 1.8);
  const mirrors = Array.from({ length: N }, (_, i) => {
    // round the far side of the ring, clear of the doors behind the camera, at staggered heights
    const th = Math.PI * (0.32 + (1.36 * i) / (N - 1)), r = 8.2 + (i % 3) * 0.9;
    const home = new THREE.Vector3(Math.sin(th) * r, SANCTUM.y + 1.8 + ((i * 5) % 7) * 0.9, SANCTUM.z + Math.cos(th) * r);
    const glass = new THREE.MeshStandardMaterial({ color: C.marble, metalness: 1, roughness: 0.02, envMap: cubeRT.texture, envMapIntensity: 1.6, emissive: C.giltHi, emissiveIntensity: 0.05 });
    const st = sheenTex.clone(); st.wrapS = THREE.RepeatWrapping; st.rotation = 0.5; st.center.set(0.5, 0.5);
    const sheen = new THREE.Mesh(sheenGeo, new THREE.MeshBasicMaterial({ map: st, color: C.giltHi, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sheen.position.z = 0.03;
    const m = new THREE.Group(); m.position.copy(home); m.position.y += 26; m.visible = false; g.add(m);
    m.add(new THREE.Mesh(panelGeo, glass), sheen, new THREE.Mesh(frameGeo, frame).translateZ(-0.03), new THREE.Mesh(rodGeo, rodMat));
    tmp.position.copy(home); tmp.lookAt(SANCTUM.x, home.y, SANCTUM.z);
    return { m, glass, st, sheen, phase: Math.random() * 6, home, q: tmp.quaternion.clone(), cur: tmp.quaternion.clone(), swing: 0, flash: 0, landed: false };
  });

  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), up = new THREE.Vector3(0, 1, 0);
  const segs = Array.from({ length: 15 * (BOUNCES + 1) }, () => { const b = new THREE.Mesh(beamGeo, glow(C.giltHi, 0)); b.visible = false; g.add(b); return b; });
  const sparks = Array.from({ length: N }, () => { const s = flame(C.giltHi, 0.001); g.add(s); return s; });
  let paths = [], travel = 0;
  const sway = new THREE.Quaternion(), xAxis = new THREE.Vector3(1, 0, 0);

  const lay = (b, a, z, k) => {
    const d = new THREE.Vector3().subVectors(z, a), len = d.length();
    if (len < 1e-3) { b.visible = false; return; }
    b.position.copy(a).addScaledVector(d, 0.5); b.quaternion.setFromUnitVectors(up, d.normalize());
    b.scale.set(0.012 + 0.05 * k, len, 0.012 + 0.05 * k); b.material.opacity = 0.12 + 0.85 * k; b.visible = true;
  };
  /** Turn mirror i so that light from `from` leaves toward `to`: its face bisects the two. */
  const aimMirror = (i, from, to) => {
    const p = mirrors[i].home, n = new THREE.Vector3().subVectors(to, p).normalize().add(new THREE.Vector3().subVectors(from, p).normalize()).normalize();
    tmp.position.copy(p); tmp.lookAt(p.clone().add(n)); mirrors[i].q.copy(tmp.quaternion);
  };

  return {
    env: cubeRT.texture,
    /** The mirrors fall out of the dark one after another, bounce on their rods and sway to a stop. */
    drop(instant) {
      mirrors.forEach((r, i) => {
        r.m.visible = true; r.cur.copy(r.q); r.landed = false;
        const delay = 0.07 * i, D = 1.6 + delay;
        tw.add(instant ? 0 : D, (p) => {
          const q = instant ? 1 : Math.max(0, (p * D - delay) / 1.6);
          r.m.position.y = r.home.y + 26 * (1 - (calm() ? q : settle(Math.min(1, q * 1.25), 8)));
          if (q >= 1 && !instant && !r.landed) { r.landed = true; r.swing = 0.25; emit('glint', r.home, 6, 0.6); }
        });
      });
    },
    lift(instant) {
      paths = []; segs.forEach((b) => { b.visible = false; }); sparks.forEach((s) => s.scale.setScalar(0.001));
      mirrors.forEach((r, i) => tw.add(instant ? 0 : 1.2 + i * 0.03, (p) => { r.m.position.y = r.home.y + 26 * p * p; if (p >= 1) r.m.visible = false; }));
    },
    /** routes: [{ to: Vector3, k: 0..1, arrive() }]; each beam leaves `from` and bounces off BOUNCES mirrors. */
    fire(from, routes, seed) {
      segs.forEach((b) => { b.visible = false; }); sparks.forEach((s) => s.scale.setScalar(0.001));
      paths = routes.map((r, j) => {
        const pts = [from.clone()], used = [];
        for (let b = 0; b < BOUNCES; b++) { let i = (seed * 5 + j * 7 + b * 9 + (b * j) % 4) % N; if (i === used.at(-1)) i = (i + 1) % N; used.push(i); pts.push(mirrors[i].home.clone()); } // never the same mirror twice running
        pts.push(r.to.clone());
        used.forEach((i, b) => aimMirror(i, pts[b], pts[b + 2]));
        const lens = pts.slice(1).map((p, s) => p.distanceTo(pts[s]));
        return { ...r, pts, used, lens, total: lens.reduce((a, b) => a + b, 0), done: false, hit: new Set() };
      });
      travel = calm() ? 1e9 : 0;
    },
    clear() { paths = []; segs.forEach((b) => { b.visible = false; }); sparks.forEach((s) => s.scale.setScalar(0.001)); },
    update(dt, t) {
      for (const r of mirrors) {
        if (!r.m.visible) continue;
        r.flash = Math.max(0, r.flash - dt * 2); r.glass.emissiveIntensity = 0.05 + 1.2 * r.flash;
        r.st.offset.x = calm() ? 0.25 : ((t * 0.35 + r.phase) % 3) / 3 * 2.4 - 1.2; // the sweep crosses, then rests off the glass a while
        r.sheen.material.opacity = 0.55 + 0.45 * r.flash;
        r.swing *= Math.exp(-dt * 1.5);
        r.cur.slerp(r.q, calm() ? 1 : 1 - Math.exp(-dt * 6)); // swivelling to bounce the light
        r.m.quaternion.copy(r.cur).multiply(sway.setFromAxisAngle(xAxis, calm() ? 0 : r.swing * Math.sin(t * 5 + r.home.x))); // and swaying on its rod after the drop
      }
      snapIn -= dt;
      if (snapIn <= 0 && mirrors[0].m.visible && S.renderer) { // refresh the reflections a few times a second
        snapIn = 0.6;
        mirrors.forEach((r) => { r.m.visible = false; });
        let root = g; while (root.parent) root = root.parent;
        cubeCam.update(S.renderer, root);
        mirrors.forEach((r) => { r.m.visible = true; });
      }
      if (!paths.length) return;
      travel += dt * SPEED;
      paths.forEach((p, j) => {
        let left = travel;
        p.lens.forEach((len, s) => {
          const b = segs[j * (BOUNCES + 1) + s];
          if (left <= 0) { b.visible = false; return; }
          const a = p.pts[s], z = p.pts[s + 1];
          lay(b, a, left >= len ? z : a.clone().lerp(z, left / len), p.k);
          if (left >= len && s < BOUNCES && !p.hit.has(s)) { // the light strikes a mirror
            p.hit.add(s); const m = mirrors[p.used[s]]; m.flash = 1; sparks[p.used[s]].position.copy(m.home); sparks[p.used[s]].userData.on = 1;
            emit('sparks', m.home, 8, 0.3);
          }
          left -= len;
        });
        if (!p.done && travel >= p.total) { p.done = true; p.arrive?.(); }
      });
      for (const s of sparks) if (s.userData.on) { s.userData.on = Math.max(0, s.userData.on - dt * 1.5); s.scale.setScalar(0.001 + 1.2 * s.userData.on); }
    },
  };
}
