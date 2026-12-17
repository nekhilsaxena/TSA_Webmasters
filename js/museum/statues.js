// stand a matching pair of statues at each entrance
import * as THREE from 'three';
import { STATUES } from './layout.js';
import { dress } from './models/glb.js';

export function buildStatues(halls) {
  for (const n of [1, 2, 3]) {
    const slots = STATUES.map(({ x, z, ry }) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      g.scale.setScalar(1.25); // size them for the 8.6 meter ceiling
      halls[n].add(g);
      return { node: 'statue', parent: g };
    });
    dress(`statue-${n}`, slots, { eager: n === 2 }); // load the pair straight ahead first
  }
}
