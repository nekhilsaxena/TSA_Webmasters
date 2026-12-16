// The Menagerie's hall in 3D, shared by the desk, the cases and one case inspected: the floor and walls, the
// light, the vitrine slots along the aisle behind the desk, and the camera poses the screens fly between.
import { MAT, floorTexture } from './stage/look.js';
import { hashSeed } from './rng.js';

export const TOP = 0.85;                 // the desk top's height (its legs are 0.85 long)
export const DESK_Z = 2.2;               // the desk's middle, at the front of the hall
// Vitrines face each other across an aisle that runs away from the desk: nearest pair first
export const SLOTS = [-1.6, -4.4, -7.2].flatMap((z) => [{ x: -2.5, z, ry: Math.PI / 2 }, { x: 2.5, z, ry: -Math.PI / 2 }]);
export const PLINTH = [0, -4.4];         // where one case inspected is set out, in the middle of the aisle
const POSES = {
  desk: { pos: [0, 2.35, 4.75], look: [0, 0.85, 1.5], fov: 42, fit: 1.2 },
  gallery: { pos: [0, 2.9, 2.2], look: [0, 0.9, -4.6], fov: 50, fit: 1.4 },
};

/** Which pose the hall is at, so the case screen can send the visitor back to the gallery. */
export const view = { at: 'desk', on: new Set(), n: 0 };

/** Step a pose back along its line of sight on tall screens, so the same width still shows. */
export function fit(stage, { pos, look, fov }, aspect = 1.6) {
  const k = Math.min(2.2, Math.max(1, aspect / stage.camera.aspect));
  return { pos: pos.map((v, i) => look[i] + (v - look[i]) * k), look, fov };
}

/** Fly the camera to a pose (stage.fly turns the camera toward the look point on the way). */
export const fly = (stage, pose, ms = 1400) => stage.fly(pose, stage.calm ? 0 : ms);

/** Fly to the desk or the gallery. Listeners (the HUD's walk button) hear where. */
export function walk(stage, where, ms = 1600) {
  const n = ++view.n; // a later flight (or leaving the hall) cancels this one's orbit
  view.at = where;
  view.on.forEach((f) => f(where));
  stage.orbit(false);
  return fly(stage, fit(stage, POSES[where], POSES[where].fit), ms).then(() => { if (n === view.n && where === 'gallery') stage.orbit(true, { yaw: 0.5, pitch: [1.0, 1.5] }); });
}

/** The camera pose close in front of a vitrine slot. */
export function casePose(slot) {
  const n = -Math.sign(slot.x);
  return { pos: [slot.x + n * 2.1, 1.75, slot.z], look: [slot.x, 1.15, slot.z], fov: 45 };
}

/** A creature's glass tint, steady for its id. */
const TINTS = ['#A8C85A', '#7FC4B8', '#E0A65A', '#C98BB9', '#8FB3E0', '#E58C7A'];
export const tintOf = (c) => TINTS[hashSeed(c.id) % TINTS.length];

/** Build the hall's floor, walls and light into the stage's set (once per screen). */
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
  // Walnut panelling on three sides with a gilt dado rail and a marble skirting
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

/** The hall's aria description is the desk's part and the cases' part together. */
const said = {};
export function tell(stage, part, text) {
  said[part] = text;
  stage.describe(['desk', 'cases'].map((p) => said[p]).filter(Boolean).join(' '));
}
