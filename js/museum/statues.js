// The wing statues: a matched pair flanking each hall portal, at the far end of its vestibule, each an
// allegory of its wing (blender/models/statues.py): an armillary sphere, an open book with a lamp, the scales.
// They exist only as Blender models: in Low performance mode, or if a file can't load, the vestibule simply
// has none. walkmap.js keeps visitors out of their footprint either way.
import * as THREE from 'three';
import { STATUES } from './layout.js';
import { dress } from './models/glb.js';

export function buildStatues(halls) {
  for (const n of [1, 2, 3]) {
    const slots = STATUES.map(({ x, z, ry }) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      g.scale.setScalar(1.25); // heroic scale under the 8.6 m vault
      halls[n].add(g);
      return { node: 'statue', parent: g };
    });
    dress(`statue-${n}`, slots, { eager: n === 2 }); // Wing II's pair is in the first view, straight ahead
  }
}
