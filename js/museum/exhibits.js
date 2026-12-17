// One detailed object per room (models in ./models/), set on palace pedestals along each wing hall.
import * as THREE from 'three';
import {
  C, at, canvasTexture, signTexture, signMesh, blobShadow,
} from './scene.js';
import { SLOTS, ESCAPES, hallToWorld } from './layout.js'; // every position comes from the plan
import { W1 } from './models/wing1.js';
import { W2 } from './models/wing2.js';
import { W3 } from './models/wing3.js';
import { LAB } from './models/lab.js';
import { WORKSHOP } from './models/workshop.js';
import { UNDER } from './models/undercroft.js';
import { buildGalleryCabinet, CAB } from './models/gallery.js';
import { pedestal, turntable, vitrine, plaque } from './models/pedestal.js';
import { buildEscapeObject } from './models/escapes.js';
import { mergeStatic, isSolid, solidParts } from './models/kit.js';
import { dress } from './models/glb.js';

const MODELS = { ...W1, ...W2, ...W3, ...LAB, ...WORKSHOP, ...UNDER };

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
const ROOM_GLB = new Set([1, 2, 3, 4]); // wings whose objects have a Blender remaster, models/rooms-<n>.glb (blender/models/rooms.py)
let shared = null;
function parts() {
  if (shared) return shared;
  shared = {
    badgeM: new THREE.MeshBasicMaterial({ map: badgeTexture(), toneMapped: false }),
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
  const g = pedestal(n, PLINTH_H);
  if (ROOM_GLB.has(n)) dress(`pedestal-${n}`, [{ node: 'pedestal', parent: g, hide: [...g.children] }]); // models/pedestal-<n>.glb (none yet for the Workshop or the Undercroft)
  return g;
}

/**
 * A full exhibit station: pedestal, turntable, object, glass case where it suits, brass plaque and done badge.
 * Returns { root, obj, badge, motion, focus }. Put `root` where the layout says; `obj` is what animateExhibits moves;
 * `focus` is the local point (on the object) a camera stop should look at.
 */
export function buildStation(room, n) {
  if (room.id === 'II.T') return buildGallery(room, n);
  const { badgeM } = parts();
  const root = G();
  root.add(buildPedestal(n), blobShadow(2.1, 2.1));
  const obj = G(); obj.position.y = PLINTH_H;
  const inner = buildModel(room.id, n); inner.position.y = 0.022;
  if (ROOM_GLB.has(n)) dress(`rooms-${n}`, [{ node: room.id.replace('.', '_'), parent: inner, hide: inner.children.filter((m) => m.isMesh && isSolid(m.material)) }]);
  obj.add(turntable(n), inner);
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
  dress('piece-II_T', [{ node: 'II_T', parent: cabinet, hide: solidParts(cabinet) }]); // models/piece-II_T.glb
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
  const node = `${['', 'I', 'II', 'III'][n]}_E`;
  const hide = solidParts(root, u.moving);
  dress(`piece-${node}`, [{ node, parent: root, hide }]); // the moving part stays in code
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), badgeM);
  badge.position.set(...u.badgeAt); badge.visible = false;
  root.add(badge);
  // Opening moves code parts the Blender copy has baked in, so the code model comes back for it
  const undress = () => { for (const o of hide) o.visible = true; const copy = root.getObjectByName(node); if (copy) copy.visible = false; };
  return { root, obj: u.moving, badge, motion: u.motion, focus: new THREE.Vector3(0, u.focusY, 0.5), open: u.open, undress };
}

/** Settings' latch buttons: open an escape record's piece (vault door, padlock, gavel). Resolves once it stands open. */
export function openEscape(ex) {
  ex.undress();
  return new Promise((done) => { ex.opening = { t: 0, done }; });
}
const OPEN_S = 3.2;

/** Place every station, the Tool Gallery, the Lab, the Workshop and the escape pieces at their layout.js slots.
 *  Returns the records navigation and the HUD share. */
export function buildExhibits(scene, museum, halls) {
  const list = [];
  const world = (n, slot, local) => {
    const c = Math.cos(slot.ry), s = Math.sin(slot.ry);
    return hallToWorld(n, slot.x + local.x * c + local.z * s, (slot.y || 0) + local.y, slot.z - local.x * s + local.z * c);
  };
  const place = (room, n, slot, phase) => {
    const st = buildStation(room, n);
    const root = st.root; root.position.set(slot.x, slot.y || 0, slot.z); root.rotation.y = slot.ry;
    halls[n].add(root);
    const sign = signMesh(signTexture(room.id, room.title, n), 1.5, 0.586);
    sign.position.set(slot.sign.x, slot.sign.y, slot.sign.z); sign.rotation.y = slot.sign.ry;
    halls[n].add(sign);
    const action = { type: 'exhibit', id: room.id };
    root.traverse((o) => { if (o.isMesh) o.userData.action = action; });
    sign.userData.action = action;
    const focus = world(n, slot, st.focus);
    list.push({
      id: room.id, title: room.title, wing: n, kind: 'room', root, obj: st.obj, badge: st.badge, hover: 0, phase,
      motion: st.motion, baseY: st.baseY,
      anchor: slot.anchor,
      view: { pos: slot.view.pos, target: focus },
      back: { pos: slot.back.pos, target: focus.clone().setY(focus.y - 0.05) },
      meshes: [root, sign],
    });
  };
  for (const wing of museum.wings) {
    const n = wing.n;
    wing.rooms.forEach((room, i) => place(room, n, SLOTS[n][i], i * 1.3));
    if (n === 2 && museum.toolGallery) place(museum.toolGallery, 2, SLOTS[2][6], 0);
    // Escape piece against its wall
    const e = wing.escape, slot = ESCAPES[n];
    const es = buildEscape(n);
    const v = es.root; v.position.set(slot.root.x, slot.root.y, slot.root.z); v.rotation.y = slot.root.ry;
    halls[n].add(v);
    const esign = signMesh(signTexture(e.id, e.title, n), slot.sign.w, slot.sign.h);
    esign.position.set(slot.sign.x, slot.sign.y, slot.sign.z); esign.rotation.y = slot.sign.ry;
    halls[n].add(esign);
    const action = { type: 'exhibit', id: e.id };
    v.traverse((o) => { if (o.isMesh) o.userData.action = action; });
    esign.userData.action = action;
    if (n === 3) {
      // The judge's gavel: an invisible hit box over it opens III.E and also counts as a secret find
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.42), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(0.82, 1.54, 1.12); hit.userData.action = { ...action, secret: 'gavel' };
      v.add(hit);
    }
    const focus = world(n, { ...slot.root, y: slot.root.y }, es.focus);
    list.push({
      id: e.id, title: e.title, wing: n, kind: 'escape', root: v, obj: es.obj, badge: es.badge, hover: 0, phase: 0, motion: es.motion, open: es.open, undress: es.undress,
      anchor: slot.anchor,
      view: { pos: slot.view.pos, target: focus },
      back: { pos: slot.back.pos, target: slot.back.target },
      meshes: [v, esign],
    });
  }
  // The Lab upstairs
  (museum.lab?.stations || []).forEach((room, i) => { if (SLOTS[4][i]) place(room, 4, SLOTS[4][i], i * 1.1); });
  // The Workshop, through the arch in the Lab's side wall
  (museum.workshop?.rooms || []).forEach((room, i) => { if (SLOTS[5][i]) place(room, 5, SLOTS[5][i], i * 1.2); });
  // The Undercroft below
  (museum.undercroft?.stations || []).forEach((room, i) => { if (SLOTS[6][i]) place(room, 6, SLOTS[6][i], i * 0.9); });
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
      if (ex.opening) { // stays open once opened
        const o = ex.opening; o.t += dt;
        const p = calm ? 1 : Math.min(1, o.t / OPEN_S);
        ex.open(p);
        if (p >= 1 && o.done) { o.done(); o.done = null; }
        continue;
      }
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
