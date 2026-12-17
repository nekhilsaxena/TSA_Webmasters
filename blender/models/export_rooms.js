// save the solid parts of the props we made in code
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildModel } from '/js/museum/exhibits.js';
import { isSolid, solidParts } from '/js/museum/models/kit.js';
import { buildEscapeObject } from '/js/museum/models/escapes.js';
import { buildGalleryCabinet } from '/js/museum/models/gallery.js';
import { W1 } from '/js/museum/models/wing1.js';
import { W2 } from '/js/museum/models/wing2.js';
import { W3 } from '/js/museum/models/wing3.js';
import { LAB } from '/js/museum/models/lab.js';

const SETS = { 1: W1, 2: W2, 3: W3, 4: LAB };
export const nodeName = (id) => id.replace('.', '_');

/** group the rooms by name in one file per wing */
export async function exportWing(n) {
  const scene = new THREE.Scene();
  for (const id of Object.keys(SETS[n])) {
    const inner = buildModel(id, n);
    const node = new THREE.Group();
    node.name = nodeName(id);
    for (const m of inner.children) {
      if (!m.isMesh || !isSolid(m.material)) continue;
      const c = m.clone();
      c.material = m.material.clone(); // keep the name so we can put the grain back
      c.material.map = null;
      node.add(c);
    }
    scene.add(node);
  }
  const buf = await new GLTFExporter().parseAsync(scene, { binary: true });
  return new Blob([buf], { type: 'model/gltf-binary' });
}

/** pack the escape props together in pieces.glb */
export async function exportPieces() {
  const scene = new THREE.Scene();
  const add = (name, root, skip) => {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    const node = new THREE.Group();
    node.name = name;
    for (const m of solidParts(root, skip)) {
      const c = m.clone(false);
      new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld).decompose(c.position, c.quaternion, c.scale);
      c.material = m.material.clone();
      c.material.map = null;
      node.add(c);
    }
    scene.add(node);
  };
  for (const n of [1, 2, 3]) {
    const root = buildEscapeObject(n);
    add(`${['', 'I', 'II', 'III'][n]}_E`, root, root.userData.moving);
  }
  add('II_T', buildGalleryCabinet(2).cabinet);
  const buf = await new GLTFExporter().parseAsync(scene, { binary: true });
  return new Blob([buf], { type: 'model/gltf-binary' });
}

/** save these downloads in blender/source/ */
export async function download(n) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(n === 'pieces' ? await exportPieces() : await exportWing(n));
  a.download = n === 'pieces' ? 'pieces.glb' : `rooms-${n}.glb`;
  a.click();
}
