// use a real dome photo to light the museum
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { perfMode } from './lighting.js';

const FILE = 'models/sepulchral_chapel_rotunda_1k.hdr';
const GAIN = [0.63, 0.57, 0.46]; // warm up the light from the photo
// keep the overhead opening bright
const PEAK = 8, SIDE = 1.2;

export async function useHDRI(renderer, scene) {
  if (perfMode()) return false;
  let tex;
  try {
    tex = await new RGBELoader().setDataType(THREE.FloatType).loadAsync(FILE);
  } catch (err) {
    console.warn("The rotunda light didn't load; the built-in one stays.", err);
    return false;
  }
  const d = tex.image.data;
  const { width: W, height: H } = tex.image;
  for (let p = 0; p < W * H; p++) {
    const cap = p < W * H / 4 ? PEAK : SIDE; // the top quarter starts 45 degrees up
    for (let c = 0; c < 3; c++) d[p * 4 + c] = Math.min(cap, d[p * 4 + c] * GAIN[c]);
  }
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  const old = scene.environment;
  scene.environment = env; // lighting.js picks this up for later rooms
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.envMap === old) m.envMap = env; });
  old?.dispose();
  return true;
}
