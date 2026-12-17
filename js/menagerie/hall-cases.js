// The hall's glass cases in 3D: vitrines down the aisle behind the desk, one per creature handed over (the newest
// six) and empty ones waiting. Each creature lives on a moss bed in its case, running its own brain on a miniature
// of its job site (gallery-sim.js) with its network glowing as it thinks. Clicking a case, or its HUD button, flies
// the camera to it and opens the case. Mounted by gallery.js when the page has a 3D stage.
import { h } from '../shell.js';
import { prop, MAT } from './stage/look.js';
import { createCreature } from './stage/creature.js';
import { DT } from './world.js';
import { habitat } from './gallery-sim.js';
import { jobName, servedLine } from './gallery-case.js';
import { room, walk, fly, view, tell, fit, casePose, tintOf, SLOTS } from './hall-room.js';

export function mountCases3D(el, ctx) {
  const { stage, store, go } = ctx, { THREE } = stage;
  room(stage);
  const cases = [...store.load().cases].sort((a, b) => (b.born || 0) - (a.born || 0));
  const shown = cases.slice(0, SLOTS.length);
  const n = Math.min(SLOTS.length, Math.max(2, Math.ceil((shown.length + 1) / 2) * 2)); // in facing pairs, one spare
  const host = stage.canvas.parentElement, live = [], picks = [];
  // Plain clear glass with gilt corner posts. The Blender glass refracts, and refracting glass hides the creatures'
  // own glass bodies behind it, so the cases use this instead.
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#F2F6F0', transparent: true, opacity: 0.12, roughness: 0.04, clearcoat: 1, depthWrite: false });
  const glassGeo = new THREE.BoxGeometry(1.9, 1.3, 1.1), postGeo = new THREE.BoxGeometry(0.03, 1.3, 0.03);
  function glass() {
    const g = new THREE.Group(), pane = new THREE.Mesh(glassGeo, glassMat);
    pane.position.y = 1.49; pane.renderOrder = 1; pane.userData.shared = true;
    g.add(pane);
    for (const [x, z] of [[-0.95, -0.55], [0.95, -0.55], [-0.95, 0.55], [0.95, 0.55]]) {
      const p = new THREE.Mesh(postGeo, MAT.gilt); p.position.set(x, 1.49, z); p.userData.shared = true; p.castShadow = true; g.add(p);
    }
    return g;
  }
  let leaving = false;

  async function visit(c, slot) {
    if (leaving) return;
    leaving = true;
    view.at = 'gallery'; // coming back from the case lands in the gallery
    view.n++;
    stage.orbit(false);
    if (slot) await fly(stage, fit(stage, casePose(slot), 1.2), 1300);
    go('case', { case: c.id });
  }

  for (let i = 0; i < n; i++) {
    const slot = SLOTS[i], c = shown[i];
    const g = new THREE.Group();
    g.position.set(slot.x, 0, slot.z); g.rotation.y = slot.ry;
    const bed = prop('mound');
    bed.position.y = 0.84; bed.scale.set(0.86, 0.14, 0.6);
    g.add(prop('vitrine'), bed, glass());
    stage.set.add(g);
    if (!c) continue;
    let hab;
    try { hab = habitat(c); } catch (err) { console.warn(`Case ${c.id} could not be set up`, err); continue; }
    // The job site shrunk to fit the case floor; the creature walks it at a size that reads through the glass
    const { w, h: d } = hab.world, k = Math.min(1.6 / w, 0.86 / d);
    const mini = new THREE.Group();
    mini.scale.setScalar(k); mini.position.set((-w * k) / 2, 0.87, (-d * k) / 2);
    const rig = createCreature(c.body, { brain: hab.agent.brain, tint: tintOf(c), size: 0.26 / k });
    mini.add(rig.group);
    const lamp = new THREE.PointLight('#FFE6B8', 1.1, 2.6, 1.5);
    lamp.position.set(0, 2.0, 0.15);
    g.add(mini, lamp);
    // Calm mode: each creature stands where a whole day left it, its brain lit by its last thought
    if (stage.calm) hab.day();
    rig.place(hab.agent);
    const tag = h('span', { class: 'mg-label mg-hall-tag', hidden: true }, c.name, c.seal ? h('span', { class: 'mg-gallery__seal', 'aria-hidden': 'true' }) : null);
    host.append(tag);
    live.push({ c, hab, rig, g, tag, acc: 0 });
    picks.push(stage.pickable(g, () => visit(c, slot), (on) => { lamp.intensity = on ? 3 : 1.1; }));
  }

  const v = new THREE.Vector3();
  stage.onFrame((dt, t) => {
    const W = host.clientWidth, H = host.clientHeight, tags = view.at === 'gallery';
    for (const L of live) {
      if (!stage.calm) {
        L.acc += dt;
        for (let s = 0; L.acc >= DT && s < 3; s++) { L.acc -= DT; L.hab.advance(1); }
        L.rig.place(L.hab.agent);
        L.rig.animate(dt, t);
      }
      // Name tags sit on the cases' brass labels while the visitor walks the gallery
      v.set(0, 0.62, 0.66); L.g.localToWorld(v).project(stage.camera); // the brass label on the base's front
      const on = tags && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95;
      if (L.tag.hidden === on) L.tag.hidden = !on;
      if (on) L.tag.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px) translate(-50%, -50%)`;
    }
  });

  /* ---------- HUD: every case by name, and the walk between the desk and the gallery ---------- */
  const walkBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => walk(stage, view.at === 'desk' ? 'gallery' : 'desk') });
  const label = (at) => { walkBtn.textContent = at === 'desk' ? 'Walk to the gallery' : 'Back to the desk'; };
  view.on.add(label);
  label(view.at);
  // No panel until a creature has been handed over
  if (cases.length) el.append(h('section', { class: 'mg-hud mg-hud--tr mg-hall-panel', 'aria-labelledby': 'mg-cases-h' },
    h('p', { class: 'mg-hud__kicker' }, 'The gallery'),
    h('h2', { class: 'mg-hud__title', id: 'mg-cases-h' }, 'Your cases'),
    cases.length
      ? h('ul', { class: 'mg-hall-list' }, cases.map((c, i) => h('li', null,
        h('button', { class: 'mg-hall-item', type: 'button', onclick: () => visit(c, i < n ? SLOTS[i] : null), 'aria-label': `${c.name}, ${jobName(c).toLowerCase()}. ${servedLine(c)}. Open its case.` },
          h('span', { class: 'mg-hall-item__name' }, c.name, c.seal ? h('span', { class: 'mg-gallery__seal', 'aria-hidden': 'true' }) : null),
          h('span', { class: 'mg-hall-item__sub' }, jobName(c))))))
      : h('p', { class: 'mg-hud__text' }, 'Every creature you hand over ends up here.'),
    h('div', { class: 'btn-row' }, walkBtn)));

  tell(stage, 'cases', shown.length
    ? `Behind it, an aisle of ${n} glass cases. ${shown.map((c) => `${c.name} the ${jobName(c).toLowerCase()}`).join(', ')} ${shown.length === 1 ? 'lives in one, doing its job' : 'live in them, each doing its job'} on a moss bed, ${n > shown.length ? 'with empty cases waiting' : 'every case full'}.`
    : `Behind it, an aisle of ${n} empty glass cases waiting for creatures.`);

  return () => {
    view.n++;
    view.on.delete(label);
    picks.forEach((off) => off());
    for (const L of live) { L.rig.dispose(); L.tag.remove(); }
    glassMat.dispose(); glassGeo.dispose(); postGeo.dispose();
  };
}
