// bring in the .glb files we built in Blender
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { perfMode } from '../lighting.js';
import { announceBuilt } from '../decor.js';

// match the Draco decoder to Three.js
const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';
const V = '20261215c'; // bump this when we replace a model
let loader = null;
const files = new Map();
const dressed = []; // keep both versions handy for switching graphics modes
const eagerOnes = []; // give the first models a short head start

/** wait for the first models or the time limit, whichever comes first */
export const firstView = (ms) => Promise.race([Promise.all(eagerOnes), new Promise((r) => setTimeout(r, ms))]);
// save the other rooms for idle time
const ready = new Promise((resolve) => {
  const el = document.documentElement;
  const check = () => { if (el.dataset.museum === 'ready') { watch.disconnect(); resolve(); } };
  const watch = new MutationObserver(check);
  watch.observe(el, { attributes: true, attributeFilter: ['data-museum'] });
  check();
});

window.addEventListener('glassbox:settings', () => {
  const low = perfMode();
  for (const { copy, hide } of dressed) { copy.visible = !low; for (const o of hide) o.visible = low; }
});

function getLoader() {
  if (!loader) {
    const draco = new DRACOLoader().setDecoderPath(DRACO);
    draco.preload(); // get the decoder ready while the rest loads
    loader = new GLTFLoader().setDRACOLoader(draco);
  }
  return loader;
}
if (!perfMode()) getLoader();

/** load each scene once and return null if it fails */
export function loadGLB(name) {
  if (!files.has(name)) {
    files.set(name, getLoader().loadAsync(`models/${name}.glb?v=${V}`).then((g) => g.scene, (err) => {
      console.warn(`Model ${name} didn't load; the built-in one stays.`, err);
      return null;
    }));
  }
  return files.get(name);
}

/** start with simple shapes and swap in the matching Blender pieces when they arrive */
export function dress(name, slots, opts = {}) {
  const done = dressNow(name, slots, opts);
  if (opts.eager) eagerOnes.push(done);
  return done;
}

async function dressNow(name, slots, { action, tune = {}, eager = false } = {}) {
  if (perfMode()) return false;
  if (!eager) await ready;
  const scene = await loadGLB(name);
  if (!scene || perfMode()) return false;
  for (const { node, parent, hide = [] } of slots) {
    const src = scene.getObjectByName(node);
    if (!src || !parent) continue;
    const copy = src.clone();
    let act = action;
    for (const h of hide) h.traverse((o) => { act ??= o.userData.action; });
    copy.traverse((o) => { if (o.isMesh && act) o.userData.action = act; });
    parent.add(copy);
    for (const o of hide) o.visible = false;
    dressed.push({ copy, hide });
    announceBuilt(copy); // match the shadows and reflections to the room
    copy.traverse((o) => { if (o.isMesh && tune[o.material.name]) Object.assign(o.material, tune[o.material.name]); });
  }
  return true;
}
