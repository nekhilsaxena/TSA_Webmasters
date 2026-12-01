// One detailed object per room (models in ./models/), set on palace pedestals along each wing hall.
import * as THREE from 'three';
import {
  C, at, canvasTexture, signTexture, signMesh, blobShadow,
  hallToWorld, HALL_W, HALL_LEN,
} from './scene.js';
import { W1 } from './models/wing1.js';
import { W2 } from './models/wing2.js';
import { W3 } from './models/wing3.js';
import { LAB } from './models/lab.js';
import { buildGalleryCabinet, CAB } from './models/gallery.js';
import { pedestal, vitrine, plaque, PM } from './models/pedestal.js';
import { buildEscapeObject } from './models/escapes.js';
import { mergeStatic } from './models/kit.js';

const MODELS = { ...W1, ...W2, ...W3, ...LAB };

const G = () => new THREE.Group();
const PI = Math.PI;

function badgeTexture() {
  return canvasTexture(128, 128, (c, w) => {
    c.fillStyle = C.lamp; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 2, 0, PI * 2); c.fill();
    c.strokeStyle = '#121212'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(36, 66); c.lineTo(56, 86); c.lineTo(94, 44); c.stroke();
  });
}

/* ---------- Position-agnostic builders (the hall layout places them) ----------
   Every builder returns a THREE.Group with its origin at the floor (or pedestal top) center and its
   front facing +z. Nothing here sets click actions or world positions. */
export const PLINTH_W = 0.92, PLINTH_H = 1.0;
const VITRINE = new Set(['I.4', 'I.6', 'II.3', 'II.4', 'III.5']);
let shared = null;
function parts() {
  if (shared) return shared;
  shared = {
    badgeM: new THREE.MeshBasicMaterial({ map: badgeTexture(), toneMapped: false }),
    discGeo: new THREE.CylinderGeometry(0.44, 0.44, 0.022, 48),
    rimGeo: new THREE.TorusGeometry(0.44, 0.008, 6, 48),
  };
  return shared;
}

/** The object alone (no pedestal), sitting on y = 0. userData.motion is 'turn' or 'sway'. */
export function buildModel(id, n) {
  return mergeStatic((MODELS[id] || MODELS['I.1'])(n));
}
/** The hall-styled pedestal alone, y = 0 to PLINTH_H. Wing I iron and brass, II walnut desk, III marble and garnet,
 *  4 (The Lab) dark wood and brass with amethyst panels and glowing glass corner tubes. */
export function buildPedestal(n) {
  return pedestal(n, PLINTH_H);
}

/**
 * A full exhibit station: pedestal, turntable, object, glass case where it suits, brass plaque and done badge.
 * Returns { root, obj, badge, motion, focus }. Put `root` where the layout says; `obj` is what animateExhibits moves;
 * `focus` is the local point (on the object) a camera stop should look at.
 */
export function buildStation(room, n) {
  if (room.id === 'II.T') return buildGallery(room, n);
  const { badgeM, discGeo, rimGeo } = parts();
  const root = G();
  root.add(buildPedestal(n), blobShadow(2.1, 2.1));
  const obj = G(); obj.position.y = PLINTH_H;
  const disc = at(new THREE.Mesh(discGeo, PM.disc()), 0, 0.011, 0);
  const rim = at(new THREE.Mesh(rimGeo, PM.gold()), 0, 0.016, 0); rim.rotation.x = PI / 2;
  const inner = buildModel(room.id, n); inner.position.y = 0.022;
  obj.add(disc, rim, inner);
  root.add(obj);
  const hgt = new THREE.Box3().setFromObject(inner).max.y;
  if (VITRINE.has(room.id)) root.add(at(vitrine(0.96, Math.min(1.05, Math.max(0.5, hgt + 0.14))), 0, PLINTH_H, 0));
  const pl = plaque(room, n); pl.position.set(0, 0.62, PLINTH_W / 2 + 0.03); pl.rotation.x = -0.16;
  root.add(pl);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), badgeM);
  badge.position.set(0.3, 0.36, PLINTH_W / 2 + 0.003); badge.visible = false;
  root.add(badge);
  return { root, obj, badge, motion: inner.userData.motion || 'sway', baseY: PLINTH_H, focus: new THREE.Vector3(0, PLINTH_H + Math.min(hgt, 0.9) * 0.45, 0) };
}

/**
 * II.T Tool Gallery: a glass-fronted walnut wall cabinet (1.8 m wide, about 2.7 m to the crest, 0.5 m deep)
 * holding eight tool emblems, with the brass plaque on its base. Origin at floor center, back at z = 0.
 * Same return shape as buildStation; `obj` is the tools group, which lifts a little on hover.
 */
export function buildGallery(room = { id: 'II.T', title: 'The tool gallery', hook: '' }, n = 2) {
  const { badgeM } = parts();
  const { cabinet, tools } = buildGalleryCabinet(n);
  const root = G();
  root.add(cabinet, tools, at(blobShadow(2.4, 1.2), 0, 0, CAB.d / 2));
  const pl = plaque(room, n); pl.position.set(0, CAB.base / 2, CAB.d + 0.045); pl.scale.setScalar(0.85);
  root.add(pl);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), badgeM);
  badge.position.set(CAB.w / 2 - 0.2, CAB.base / 2, CAB.d + 0.035); badge.visible = false;
  root.add(badge);
  return { root, obj: tools, badge, motion: 'still', baseY: 0, focus: new THREE.Vector3(0, 1.25, CAB.d) };
}

/**
 * The escape-room piece for wing n: server vault door (1), rare-books cage (2), judge's bench (3).
 * Origin at floor center, back at z = 0 (stands against a wall), front +z.
 * Returns { root, obj, badge, motion, focus }: `obj` spins ('spin') or rocks ('rock') in animateExhibits.
 */
export function buildEscape(n) {
  const { badgeM } = parts();
  const root = buildEscapeObject(n);
  const u = root.userData;
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), badgeM);
  badge.position.set(...u.badgeAt); badge.visible = false;
  root.add(badge);
  return { root, obj: u.moving, badge, motion: u.motion, focus: new THREE.Vector3(0, u.focusY, 0.5) };
}

/** Build all exhibits along the current wing halls. Returns the records navigation and the HUD share. */
export function buildExhibits(scene, museum, halls) {
  const list = [];
  for (const wing of museum.wings) {
    const n = wing.n;
    const hall = halls[n];
    wing.rooms.forEach((room, i) => {
      const side = i % 2 === 0 ? -1 : 1;          // left first, then right
      const z = -6 - 6 * Math.floor(i / 2);
      const px = side * (HALL_W - 1.45);
      const face = side < 0 ? PI / 2 : -PI / 2;    // turn +z front toward the hall center
      const st = buildStation(room, n);
      const root = st.root; root.position.set(px, 0, z); root.rotation.y = face;
      hall.add(root);
      // Wall sign behind the plinth, raised to clear the larger objects
      const sign = signMesh(signTexture(room.id, room.title, n), 1.5, 0.586);
      sign.position.set(side * (HALL_W - 0.015), 2.6, z); sign.rotation.y = face;
      hall.add(sign);
      const action = { type: 'exhibit', id: room.id };
      root.traverse((o) => { if (o.isMesh) o.userData.action = action; });
      sign.userData.action = action;
      list.push({
        id: room.id, title: room.title, wing: n, kind: 'room', root, obj: st.obj, badge: st.badge, hover: 0, phase: i * 1.3,
        motion: st.motion, baseY: st.baseY,
        anchor: hallToWorld(n, px, 1.75, z),
        view: { pos: hallToWorld(n, px - side * 2.4, 1.62, z + 0.35), target: hallToWorld(n, px, 1.36, z) },
        back: { pos: hallToWorld(n, -side * 0.7, 1.68, z + 3.6), target: hallToWorld(n, px, 1.35, z) },
        meshes: [root, sign],
      });
    });
    // Escape piece against the far wall
    const e = wing.escape;
    const es = buildEscape(n);
    const v = es.root; v.position.set(0, 0, -HALL_LEN + 0.02);
    hall.add(v);
    const esign = signMesh(signTexture(e.id, e.title, n), 2.1, 0.82);
    esign.position.set(0, 3.68, -HALL_LEN + 0.02);
    hall.add(esign);
    const action = { type: 'exhibit', id: e.id };
    v.traverse((o) => { if (o.isMesh) o.userData.action = action; });
    esign.userData.action = action;
    list.push({
      id: e.id, title: e.title, wing: n, kind: 'escape', root: v, obj: es.obj, badge: es.badge, hover: 0, phase: 0, motion: es.motion,
      anchor: hallToWorld(n, 0, 3.1, -HALL_LEN),
      view: { pos: hallToWorld(n, 0, 1.65, -HALL_LEN + 4.6), target: hallToWorld(n, 0, es.focus.y, -HALL_LEN) },
      back: { pos: hallToWorld(n, 0, 1.65, -HALL_LEN + 8), target: hallToWorld(n, 0, 1.6, -HALL_LEN) },
      meshes: [v, esign],
    });
  }
  return list;
}

/**
 * Per frame. Records need { kind: 'room'|'escape', obj, motion, phase, hover, hovered } and, for rooms, baseY
 * (from buildStation; defaults to PLINTH_H). Rooms: slow turntable ('turn') or gentle sway ('sway') plus the hover
 * lift; the Tool Gallery ('still') only lifts its tools slightly.
 * Escapes: the wheel or dial spins ('spin'), the scales rock ('rock'); hovering speeds them up.
 */
export function animateExhibits(list, t, dt, calm) {
  for (const ex of list) {
    const k = Math.min(1, dt * 8);
    ex.hover += ((ex.hovered ? 1 : 0) - ex.hover) * (calm ? 1 : k);
    if (ex.kind === 'escape') {
      if (calm) { if (ex.motion === 'rock') ex.obj.rotation.z = 0; continue; }
      if (ex.motion === 'rock') ex.obj.rotation.z = Math.sin(t * (0.8 + ex.hover * 1.5)) * (0.06 + ex.hover * 0.1);
      else ex.obj.rotation.z += dt * (0.05 + ex.hover * 1.2);
      continue;
    }
    const baseY = ex.baseY ?? PLINTH_H;
    if (ex.motion === 'still') { ex.obj.position.y = baseY + (calm ? 0 : ex.hover * 0.015); continue; }
    ex.obj.position.y = baseY + (calm ? 0 : ex.hover * 0.06);
    if (calm) { ex.obj.rotation.y = 0; continue; }
    ex.obj.rotation.y = ex.motion === 'turn' ? t * 0.3 + ex.phase : Math.sin(t * 0.3 + ex.phase) * 0.42;
  }
}
