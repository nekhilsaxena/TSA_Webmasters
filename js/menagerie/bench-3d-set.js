// The brain bench's set: the creature on a marble plinth on the walnut workbench, a brass magnifier turned toward
// it, and the tweezers, which go to whatever thread or bead the visitor picks and snip when a thread is cut.
import { prop } from './stage/look.js';
import { createCreature } from './stage/creature.js';

const TIP = [0.6, 0.56, -0.7];        // the tweezers' points, from the model's base
const REST = [-0.95, 0, 0.75];

export function benchSet(stage, brain, body) {
  const { THREE, set, calm } = stage;
  set.add(prop('workbench'));
  const plinth = prop('plinth');
  plinth.position.set(0, 0, 0.7);
  const creature = createCreature(body, { brain, size: 0.32 });
  creature.group.position.y = 0.12;
  creature.group.rotation.y = -Math.PI / 4; // three-quarters toward the visitor
  plinth.add(creature.group);
  const mag = prop('magnifier');
  mag.position.set(0.85, 0, 0.75); mag.rotation.y = 0.2; mag.scale.setScalar(0.7);
  const tweezers = prop('tweezers');
  tweezers.position.set(...REST);
  const lamp = new THREE.PointLight('#FFD9A0', 2.5, 4, 1.5);
  lamp.position.set(-0.8, 0.9, 1.4);
  set.add(plinth, mag, tweezers, lamp);

  if (!calm) stage.onFrame((dt, t) => creature.animate(dt, t));

  // Frame the plinth and the case above it; on wide screens leave room for the HUD panels at the sides
  const c = stage.canvas, aspect = c.clientWidth / Math.max(1, c.clientHeight), room = c.clientWidth >= 768 ? 0.5 : 1;
  const d = Math.max(3.6, 1.75 / (Math.tan(Math.PI / 9) * aspect * room));
  stage.light({ from: [2, 6, 5], at: [0, 0.6, 0], size: 6, key: 1.4, fill: 0.5, bg: '#140E0A', env: 0.4 });
  stage.fly({ pos: [0, 1.6, d], look: [0, 1.25, 0], fov: 40 }, 1500).then(() => stage.orbit(true, { yaw: 0.35, pitch: [1.1, 1.75] }));

  let token = null;
  const goTo = (to, ms) => {
    const from = tweezers.position.clone(), mine = (token = {});
    return stage.tween(ms, (e) => { if (token === mine) tweezers.position.lerpVectors(from, to, e); });
  };
  return {
    creature,
    /** Send the tweezers to a world point (their points touch it), or home with null. */
    tweezersTo(p) {
      goTo(p ? p.clone().sub(new THREE.Vector3(...TIP)).add(new THREE.Vector3(0, 0, 0.04)) : new THREE.Vector3(...REST), 600);
    },
    /** A small pinch at the picked thread. */
    snip() {
      const home = tweezers.position.clone(), dip = home.clone().add(new THREE.Vector3(0.03, 0.03, -0.04));
      goTo(dip, 120).then(() => goTo(home, 180));
    },
    dispose() { creature.dispose(); },
  };
}
