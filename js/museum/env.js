// The environment light: a real domed rotunda photographed as an HDRI (Sepulchral Chapel Rotunda by
// Andreas Mischok, Poly Haven, CC0) replaces the built-in warm room once the museum is ready, so marble,
// lacquer and gilt reflect a real oculus and coffers. Skipped in Low performance mode; the warm room stays.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { perfMode } from './lighting.js';

const FILE = 'models/sepulchral_chapel_rotunda_1k.hdr';
const GAIN = [0.63, 0.57, 0.46]; // the photo's light, warmed and scaled to the balance the key, spots and lamps were tuned for
// Keep the oculus overhead as the bright light; cap the rest. The photo's sunlit doorway sits on the horizon,
// and polished floors would mirror it down every hall as a white streak.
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
    const cap = p < W * H / 4 ? PEAK : SIDE; // top quarter of the rows: higher than 45 degrees
    for (let c = 0; c < 3; c++) d[p * 4 + c] = Math.min(cap, d[p * 4 + c] * GAIN[c]);
  }
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  const old = scene.environment;
  scene.environment = env; // halls built later pick it up through lighting.js
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.envMap === old) m.envMap = env; });
  old?.dispose();
  return true;
}
