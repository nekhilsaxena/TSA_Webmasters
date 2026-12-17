// load each dig model once
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// match Draco to our Three.js version
const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';
export const DIG_V = '20261217b'; // bump this when a model changes
let loader = null;
const files = new Map();

/** reuse the loaded scene or return null if it fails */
export function loadModel(name) {
  if (!files.has(name)) {
    loader ||= new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO));
    files.set(name, loader.loadAsync(`models/dig-${name}.glb?v=${DIG_V}`).then((g) => g.scene, (err) => {
      console.warn(`Dig model ${name} didn't load; the comic falls back to text.`, err);
      return null;
    }));
  }
  return files.get(name);
}
