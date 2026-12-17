// share one hall between the desk and gallery
import { MAT, floorTexture } from './stage/look.js';
import { hashSeed } from './rng.js';

export const TOP = 0.85;                 // account for the 0.85 legs
export const DESK_Z = 2.2;               // place the desk near the front
// leave a walkway between the cases
export const SLOTS = [-1.6, -4.4, -7.2].flatMap((z) => [{ x: -2.5, z, ry: Math.PI / 2 }, { x: 2.5, z, ry: -Math.PI / 2 }]);
export const PLINTH = [0, -4.4];         // set the selected case in the middle
const POSES = {
  desk: { pos: [0, 2.35, 4.75], look: [0, 0.85, 1.5], fov: 42, fit: 1.2 },
  gallery: { pos: [0, 2.9, 2.2], look: [0, 0.9, -4.6], fov: 50, fit: 1.4 },
};

/** remember where the camera stopped */
export const view = { at: 'desk', on: new Set(), n: 0 };

/** back up a bit on tall screens */
export function fit(stage, { pos, look, fov }, aspect = 1.6) {
  const k = Math.min(2.2, Math.max(1, aspect / stage.camera.aspect));
  return { pos: pos.map((v, i) => look[i] + (v - look[i]) * k), look, fov };
}

/** fly to the chosen view */
export const fly = (stage, pose, ms = 1400) => stage.fly(pose, stage.calm ? 0 : ms);

/** switch between the desk and gallery */
export function walk(stage, where, ms = 1600) {
  const n = ++view.n; // stop circling if we leave or start another move
  view.at = where;
  view.on.forEach((f) => f(where));
  stage.orbit(false);
  return fly(stage, fit(stage, POSES[where], POSES[where].fit), ms).then(() => { if (n === view.n && where === 'gallery') stage.orbit(true, { yaw: 0.5, pitch: [1.0, 1.5] }); });
}

/** look straight at one case */
export function casePose(slot) {
  const n = -Math.sign(slot.x);
  return { pos: [slot.x + n * 2.1, 1.75, slot.z], look: [slot.x, 1.15, slot.z], fov: 45 };
}

/** keep a creature's color tied to its id */
const TINTS = ['#A8C85A', '#7FC4B8', '#E0A65A', '#C98BB9', '#8FB3E0', '#E58C7A'];
export const tintOf = (c) => TINTS[hashSeed(c.id) % TINTS.length];

/** put the room and lights together */
export function room(stage) {
  const { THREE } = stage;
  if (stage.set.getObjectByName('mg-hall-room')) return;
  const g = new THREE.Group();
  g.name = 'mg-hall-room';
  const tex = floorTexture('parquet').clone();
  tex.needsUpdate = true;
  tex.repeat.set(5, 12);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -3; floor.receiveShadow = true;
  g.add(floor);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.receiveShadow = true; g.add(o); };
  // line three walls with wood and gold
  for (const s of [-1, 1]) {
    box(0.2, 4.2, 15, MAT.walnut, s * 4.6, 2.1, -3);
    box(0.06, 0.06, 15, MAT.gilt, s * 4.48, 1.05, -3);
    box(0.08, 0.18, 15, MAT.marble, s * 4.48, 0.09, -3);
  }
  box(9.4, 4.2, 0.2, MAT.walnut, 0, 2.1, -10.4);
  box(9.2, 0.06, 0.06, MAT.gilt, 0, 1.05, -10.28);
  stage.set.add(g);
  stage.light({ from: [2.5, 9, 6], at: [0, 0, -2], size: 20, key: 1.15, fill: 0.5, env: 0.35, bg: '#1C130D', fog: [10, 22] });
}

/** describe the desk and gallery for screen readers */
const said = {};
export function tell(stage, part, text) {
  said[part] = text;
  stage.describe(['desk', 'cases'].map((p) => said[p]).filter(Boolean).join(' '));
}
