// The design screen's set: a walnut workbench under a desk lamp, the creature on a gilt turntable and a walnut tray
// of six wells holding the parts it can have. Each part is its own little model (the creature's own eyes, nose,
// whiskers, antennae, memory loop or fins), so fitting one flies that very piece from its well onto the body.
import { prop } from './stage/look.js';
import { createCreature } from './stage/creature.js';
import { brainFor } from './brain.js';
import { PARTS, OUTPUTS, inputCount, memoryCells } from './parts.js';
import { tags } from './workbench-tags.js';

export const TRAY = ['eyes', 'nose', 'whiskers', 'antennae', 'memory', 'fins'];
const SIZE = 0.3; // the creature's body radius on the turntable
const TABLE = [-0.5, 0.1], TRAY_AT = [0.75, -0.05];
const on = (body, id) => (id === 'fins' ? body.move === 'fins' : body.senses.includes(id));

// One part alone: a creature made with only that part, its glass body and feet taken away
function partModel(id) {
  const c = createCreature(id === 'fins' ? { senses: [], move: 'fins' } : { senses: [id], move: 'legs' }, { size: 1 });
  // shortcut: relies on createCreature's group being [rig, four feet] with the shell first in the rig; an exported part builder would be sturdier
  const [rig, ...feet] = c.group.children;
  for (const f of feet) c.group.remove(f);
  rig.remove(rig.children[0]);
  return c;
}

/** Build the set. hooks: { toggle(id), open: unlocked ids, name }. Returns { sync(body, id), dispose() }. */
export function workbench(stage, el, body, { toggle, open, name }) {
  const { THREE, set, calm } = stage;
  set.add(prop('workbench'));
  const lamp = prop('lamp');
  lamp.position.set(-1.3, 0, -0.95); lamp.rotation.y = 0.45;
  const bulb = new THREE.PointLight('#FFD9A0', 3.5, 4, 1.5);
  bulb.position.set(-0.9, 1.05, -0.2);
  set.add(lamp, bulb);

  const table = prop('turntable');
  table.position.set(TABLE[0], 0, TABLE[1]);
  const spin = new THREE.Group();
  spin.position.y = 0.07; spin.rotation.y = -Math.PI / 4; // a three-quarter view, face toward the visitor
  table.add(spin);
  const tray = prop('tray');
  tray.position.set(TRAY_AT[0], 0, TRAY_AT[1]);
  set.add(table, tray);

  const core = createCreature({ senses: [], move: 'legs' }, { size: SIZE, brain: brainFor(body, 1) });
  spin.add(core.group);

  // The parts in their wells, two by two from the front: eyes and nose, whiskers and antennae, memory loop and fins
  const label = tags(stage, el), dim = new THREE.MeshStandardMaterial({ color: '#3A2C20', roughness: 0.6, transparent: true, opacity: 0.55 });
  const parts = new Map();
  TRAY.forEach((id, n) => {
    const m = partModel(id), col = n % 2, row = Math.floor(n / 2);
    const well = new THREE.Group();
    well.position.set(TRAY_AT[0] + (col ? 0.25 : -0.25), 0.095, TRAY_AT[1] + 0.6 - row * 0.6);
    const box = new THREE.Box3().setFromObject(m.group), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.rotation.y = -Math.PI / 2; // face the visitor
    pivot.scale.setScalar(Math.min(0.7, 0.5 / Math.max(sz.x, sz.z)));
    well.add(pivot); set.add(well);
    const home = new THREE.Vector3(-c.x, -box.min.y + 0.05, -c.z);
    const locked = !open.includes(id);
    if (locked) m.group.traverse((o) => { if (o.isMesh) { if (!o.material.userData.shared) o.material.dispose(); o.material = dim; } });
    const tag = label.add('', new THREE.Vector3(well.position.x, 0.1, well.position.z + 0.24), { cls: locked ? 'mg-workbench-tag is-locked' : 'mg-workbench-tag', ay: '-20%' });
    const p = { id, m, pivot, home, tag, locked, token: null };
    parts.set(id, p);
    stage.pickable(m.group, () => toggle(id));
    place(p, on(body, id), false);
  });

  // Move a part to the body or back to its well; with motion it flies along an arc
  function place(p, fitted, fly = true) {
    const parent = fitted ? core.group : p.pivot, goal = fitted ? new THREE.Vector3() : p.home;
    parent.attach(p.m.group);
    const g = p.m.group, p0 = g.position.clone(), q0 = g.quaternion.clone(), s0 = g.scale.clone(), q1 = new THREE.Quaternion();
    const lift = 0.45 / parent.getWorldScale(new THREE.Vector3()).y, token = (p.token = {});
    stage.tween(fly ? 750 : 0, (e) => {
      if (p.token !== token) return;
      g.position.lerpVectors(p0, goal, e).y += Math.sin(Math.PI * e) * lift;
      g.quaternion.slerpQuaternions(q0, q1, e);
      g.scale.lerpVectors(s0, new THREE.Vector3(1, 1, 1), e);
    });
    p.tag.el.textContent = p.locked ? `${PARTS[p.id].name}: reputation ${PARTS[p.id].unlock}` : `${PARTS[p.id].name}${fitted ? ', fitted' : ''}`;
  }

  if (!calm) stage.onFrame((dt) => { spin.rotation.y += dt * 0.3; });
  const w = stage.canvas.clientWidth / Math.max(1, stage.canvas.clientHeight), k = Math.max(1, 1.1 / w);
  stage.light({ from: [2.5, 6, 4], at: [0, 0, 0], size: 6, key: 1.6, fill: 0.55, bg: '#1A120C', env: 0.45 });
  stage.fly({ pos: [0.2, 2.5 * k, 3.5 * k], look: [0.2, -0.3, -0.15], fov: 40 }, 1500).then(() => stage.orbit(true, { yaw: 0.45 }));

  function describe() {
    const senses = TRAY.filter((id) => on(body, id)).map((id) => PARTS[id].name.toLowerCase());
    const nIn = inputCount(body) + memoryCells(body);
    stage.describe(`A walnut workbench under a lamp. On the gilt turntable stands ${name} with ${senses.join(', ')}; inside it glows its brain of `
      + `${nIn} inputs, ${body.neurons} neurons and ${OUTPUTS.length} outputs. Beside it, a tray of parts: `
      + `${TRAY.map((id) => `${PARTS[id].name.toLowerCase()} ${parts.get(id).locked ? 'locked' : on(body, id) ? 'fitted' : 'in its well'}`).join(', ')}.`);
  }
  describe();

  return {
    /** The body changed (id: the part that moved, if any): fly it, and grow the brain to match. */
    sync(next, id) {
      body = next;
      if (id && parts.has(id)) place(parts.get(id), on(body, id));
      core.setBrain(brainFor(body, 1));
      describe();
    },
    dispose() { core.dispose(); for (const p of parts.values()) p.m.dispose(); dim.dispose(); },
  };
}
