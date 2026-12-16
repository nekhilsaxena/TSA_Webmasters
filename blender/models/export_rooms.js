// Exports the solid parts of the code-built room objects, one wing per file, for blender/models/rooms.py.
// The Blender model then stands in for exactly these parts; screens, lettering, glass and glows stay in code.
// Run in the browser console on the museum page (index.html), then save the file as blender/source/rooms-<n>.glb:
//   (await import('/blender/models/export_rooms.js')).download(1)
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildModel } from '/js/museum/exhibits.js';
import { isSolid } from '/js/museum/models/kit.js';
import { W1 } from '/js/museum/models/wing1.js';
import { W2 } from '/js/museum/models/wing2.js';
import { W3 } from '/js/museum/models/wing3.js';
import { LAB } from '/js/museum/models/lab.js';

const SETS = { 1: W1, 2: W2, 3: W3, 4: LAB };
export const nodeName = (id) => id.replace('.', '_');

/** A .glb of wing n: one group per room (named I_1, L_3, ...) holding its solid meshes, in the object's own frame. */
export async function exportWing(n) {
  const scene = new THREE.Scene();
  for (const id of Object.keys(SETS[n])) {
    const inner = buildModel(id, n);
    const node = new THREE.Group();
    node.name = nodeName(id);
    for (const m of inner.children) {
      if (!m.isMesh || !isSolid(m.material)) continue;
      const c = m.clone();
      c.material = m.material.clone(); // same name; the canvas wood grain stays behind, Blender draws its own
      c.material.map = null;
      node.add(c);
    }
    scene.add(node);
  }
  const buf = await new GLTFExporter().parseAsync(scene, { binary: true });
  return new Blob([buf], { type: 'model/gltf-binary' });
}

export async function download(n) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await exportWing(n));
  a.download = `rooms-${n}.glb`;
  a.click();
}
