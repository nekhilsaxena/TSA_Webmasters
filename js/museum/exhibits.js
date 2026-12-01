// One detailed object per room (models in ./models/), set on palace pedestals along each wing hall.
import * as THREE from 'three';
import {
  C, at, canvasTexture, signTexture, signMesh, blobShadow,
  hallToWorld, HALL_W, HALL_LEN,
} from './scene.js';
import { W1 } from './models/wing1.js';
import { W2 } from './models/wing2.js';
import { W3 } from './models/wing3.js';
import { pedestal, vitrine, plaque, PM } from './models/pedestal.js';
import { vaultDoor } from './models/vault.js';
import { mergeStatic } from './models/kit.js';

const MODELS = { ...W1, ...W2, ...W3 };

const G = () => new THREE.Group();
const PI = Math.PI;

function badgeTexture() {
  return canvasTexture(128, 128, (c, w) => {
    c.fillStyle = C.lamp; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 2, 0, PI * 2); c.fill();
    c.strokeStyle = '#121212'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(36, 66); c.lineTo(56, 86); c.lineTo(94, 44); c.stroke();
  });
}

/** Build all exhibits. Returns a list of records the navigation and HUD share. */
const PLINTH_W = 0.92, PLINTH_H = 1.0;
const VITRINE = new Set(['I.4', 'I.6', 'II.3', 'II.4', 'III.5']);
export function buildExhibits(scene, museum, halls) {
  const list = [];
  const badgeM = new THREE.MeshBasicMaterial({ map: badgeTexture(), toneMapped: false });
  const discGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.022, 48);
  const rimGeo = new THREE.TorusGeometry(0.44, 0.008, 6, 48);
  for (const wing of museum.wings) {
    const n = wing.n;
    const hall = halls[n];
    wing.rooms.forEach((room, i) => {
      const side = i % 2 === 0 ? -1 : 1;          // left first, then right
      const z = -6 - 6 * Math.floor(i / 2);
      const px = side * (HALL_W - 1.45);
      const face = side < 0 ? PI / 2 : -PI / 2;    // turn +z front toward the hall center
      const root = G(); root.position.set(px, 0, z); root.rotation.y = face;
      const cased = VITRINE.has(room.id);
      root.add(pedestal(cased ? 'walnut' : 'marble', PLINTH_H, n), blobShadow(2.1, 2.1));
      // Turntable: a walnut disc with a brass rim; the model rides on it
      const obj = G(); obj.position.y = PLINTH_H;
      const disc = at(new THREE.Mesh(discGeo, PM.disc()), 0, 0.011, 0);
      const rim = at(new THREE.Mesh(rimGeo, PM.gold()), 0, 0.016, 0); rim.rotation.x = PI / 2;
      obj.add(disc, rim);
      const inner = mergeStatic((MODELS[room.id] || MODELS['I.1'])(n));
      inner.position.y = 0.022;
      obj.add(inner);
      root.add(obj);
      if (cased) {
        const hgt = new THREE.Box3().setFromObject(inner).max.y;
        root.add(at(vitrine(0.96, Math.min(1.05, Math.max(0.5, hgt + 0.14))), 0, PLINTH_H, 0));
      }
      // Engraved brass plaque on the pedestal front
      const pl = plaque(room, n); pl.position.set(0, 0.62, PLINTH_W / 2 + 0.03); pl.rotation.x = -0.16;
      root.add(pl);
      const badge = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), badgeM);
      badge.position.set(0.3, 0.36, PLINTH_W / 2 + 0.003); badge.visible = false;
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
    badge.position.set(1.76, 1.75, -HALL_LEN + 0.06); badge.visible = false;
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
