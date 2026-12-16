// Blender models: models/<name>.glb, built by the scripts in blender/models/.
// A Blender model never replaces the model built in code; it dresses it. The code model stays the rig
// (the groups that animate, the click targets) and the fallback: when a file can't load, and always in
// Low performance mode (switching it on later swaps the code model back in), the code model is what shows.
// Each Blender script puts a node's origin where its slot's origin is, so a node goes in at its own transform.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { perfMode } from '../lighting.js';
import { announceBuilt } from '../decor.js';

// Draco geometry decoder, same three.js version as the importmap (listed on the Visitor Desk)
const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';
const V = '20261215b'; // cache key: bump when the models change
let loader = null;
const files = new Map();
const dressed = []; // [{ copy, hide }], so Low performance mode can swap the code models back in
const eagerOnes = []; // first-view models, which main.js waits for (briefly) before the museum is ready

/** Resolves once the first view's models are dressed, or after `ms`, whichever comes first. */
export const firstView = (ms) => Promise.race([Promise.all(eagerOnes), new Promise((r) => setTimeout(r, ms))]);
// Models out of the first view wait until the museum is ready, so they don't slow its first appearance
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
    draco.preload(); // fetch and compile the decoder in its workers now, alongside the museum's build
    loader = new GLTFLoader().setDRACOLoader(draco);
  }
  return loader;
}
if (!perfMode()) getLoader();

/** The scene of models/<name>.glb, loaded once; null if it can't load. */
export function loadGLB(name) {
  if (!files.has(name)) {
    files.set(name, getLoader().loadAsync(`models/${name}.glb?v=${V}`).then((g) => g.scene, (err) => {
      console.warn(`Model ${name} didn't load; the built-in one stays.`, err);
      return null;
    }));
  }
  return files.get(name);
}

/**
 * Dress code-built parts with the nodes of a Blender model.
 * slots: [{ node, parent, hide: [objects the node replaces] }]; one node can dress several slots.
 * Every new mesh gets `action` (or else the click action of the parts it replaces), so clicks keep working. `tune` (optional) sets
 * three.js-only values by material name, after the lighting pass has set its own (glTF can't carry them).
 * `eager`: load now, for a model in the first view; others wait until the museum is ready.
 * Resolves true once dressed, false if the code model stays.
 */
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
    announceBuilt(copy); // shadows and reflections (lighting.js)
    copy.traverse((o) => { if (o.isMesh && tune[o.material.name]) Object.assign(o.material, tune[o.material.name]); });
  }
  return true;
}
