// Loads the dig comic models (models/dig-<name>.glb) once each. Its own small GLTF + Draco loader:
// importing js/museum/models/glb.js would pull most of the museum onto room.html.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Draco geometry decoder, same three.js version as the importmap (listed on the Visitor Desk)
const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';
export const DIG_V = '20261217b'; // cache key: bump when a dig model changes
let loader = null;
const files = new Map();

/** The scene of models/dig-<name>.glb, cached; null (and one warning) if it can't load. Clone before changing it. */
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
