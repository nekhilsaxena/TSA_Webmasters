// The dig comic's world: one comic's sets and the crew, staged panel by panel.
// stage(i) shows panel i's set, puts its cast on their marks with their poses and faces; blend(k) eases
// cast who stayed from the last panel from their old pose (k = 0) to the new one (k = 1).
import * as THREE from 'three';
import { loadModel } from './loader.js?v=20261217-1';
import { CREW, setOf, castOf } from './rules.js?v=20261217-1';
import { POSE_RIG, TOOLS, lookFor } from './pose.js?v=20261217-1';

const HOVER = 1.3; // Geode floats this far above its mark
const LANTERN = 0xffb46a, LAMP = 7; // lantern colour and candela
const ZERO = [0, 0, 0];

function setUp(root) {
  const lights = [], glass = new Set();
  root.traverse((o) => {
    if (/^light-\d+$/.test(o.name)) {
      const l = new THREE.PointLight(LANTERN, LAMP, 7, 1.6);
      l.userData.phase = lights.length * 1.7;
      o.add(l);
      lights.push(l);
    }
    if (o.isMesh) [o.material].flat().forEach((m) => { if (m.name === 'lantern-glass') glass.add(m); });
  });
  glass.forEach((m) => { m.userData.base ??= m.emissiveIntensity; });
  return { root, lights, glass: [...glass], node: (n) => root.getObjectByName(n) };
}

/** The world for one comic, or null if a model it needs is missing. */
export async function createWorld(comic) {
  const panels = comic.panels;
  const names = [...new Set(panels.map((_, i) => setOf(comic, i)))];
  const models = await Promise.all(['crew', ...names].map(loadModel));
  if (models.some((m) => !m)) return null;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffe3bd, 0x2e2018, 0.5));
  const key = new THREE.DirectionalLight(0xfff0da, 0.85);
  key.position.set(2.5, 6, 6);
  scene.add(key, key.target);

  const sets = new Map(names.map((n, k) => {
    const s = setUp(models[k + 1].clone());
    s.root.visible = false;
    scene.add(s.root);
    return [n, s];
  }));

  const crew = models[0].clone();
  let eyeMat = null; // recoloured per mood, so this world's own copy
  crew.getObjectByName('geode-eye').traverse((o) => {
    if (o.isMesh && o.material.name === 'geode-eye') o.material = eyeMat ||= o.material.clone();
  });
  const cast = new Map(Object.keys(CREW).map((who, k) => {
    const node = crew.getObjectByName(who), holder = new THREE.Group();
    node.position.set(0, who === 'geode' ? HOVER : 0, 0);
    holder.add(node);
    holder.visible = false;
    scene.add(holder);
    const part = (p) => node.getObjectByName(`${who}-${p}`);
    return [who, { who, k, node, holder, head: part('head'), armL: part('arm-l'), armR: part('arm-r'), top: part(who === 'geode' ? 'top' : 'head-top'), from: null, to: null }];
  }));

  let now = -1; // the panel staged
  let onSet = null;
  const visible = () => [...cast.values()].filter((c) => c.holder.visible);

  // The pose a member wears now, as the numbers blend() lerps.
  const wearing = (c) => ({
    pos: c.holder.position.clone(), quat: c.holder.quaternion.clone(), tilt: c.node.rotation.z,
    armL: c.armL ? c.armL.rotation.toArray().slice(0, 3) : ZERO, armR: c.armR ? c.armR.rotation.toArray().slice(0, 3) : ZERO,
    head: c.head ? c.head.rotation.toArray().slice(0, 3) : ZERO,
  });
  const lerp3 = (a, b, k) => a.map((v, j) => v + (b[j] - v) * k);

  function blend(k) {
    for (const c of visible()) {
      const { from: a, to: b } = c;
      c.holder.position.lerpVectors(a.pos, b.pos, k);
      c.holder.quaternion.slerpQuaternions(a.quat, b.quat, k);
      c.node.rotation.z = a.tilt + (b.tilt - a.tilt) * k;
      if (c.armL) {
        c.armL.rotation.fromArray(lerp3(a.armL, b.armL, k));
        c.armR.rotation.fromArray(lerp3(a.armR, b.armR, k));
        c.head.rotation.fromArray(lerp3(a.head, b.head, k));
      }
    }
    scene.updateMatrixWorld();
  }

  function stage(i, ease = true) {
    const set = sets.get(setOf(comic, i));
    sets.forEach((s) => { s.root.visible = s === set; });
    const stayed = new Set(ease && onSet === set ? visible().map((c) => c.who) : []);
    cast.forEach((c) => { c.holder.visible = false; });
    scene.updateMatrixWorld();
    for (const { who, mood, pose, mark } of castOf(panels[i])) {
      const c = cast.get(who), m = set.node(`mark-${mark}`) || set.node('mark-center');
      const rig = POSE_RIG[pose] || POSE_RIG.idle, look = lookFor(who, mood);
      const from = stayed.has(who) ? wearing(c) : null;
      c.to = {
        pos: m.getWorldPosition(new THREE.Vector3()), quat: m.getWorldQuaternion(new THREE.Quaternion()),
        tilt: who === 'geode' ? look.tilt : 0, armL: rig.armL, armR: rig.armR, head: rig.head,
      };
      c.from = from || c.to;
      if (who === 'geode') {
        eyeMat.color.setHex(look.eye);
        eyeMat.emissive.setHex(look.eye);
        eyeMat.emissiveIntensity = look.glow;
        eyeMat.userData.glow = look.glow;
      } else {
        c.head.children.forEach((f) => { if (f.name.startsWith(`${who}-face-`)) f.visible = f.name === look.face; });
        Object.values(TOOLS[who]).forEach((t) => { c.node.getObjectByName(t).visible = TOOLS[who][rig.tool] === t; });
      }
      c.holder.visible = true;
    }
    now = i;
    onSet = set;
    blend(0);
  }

  return {
    scene,
    stage,
    blend,
    shot: (i) => panels[i].shot || 'wide',
    speaker: (i) => panels[i].say?.[0]?.who,
    cam: (i, shot) => sets.get(setOf(comic, i)).node(`cam-${shot}`),
    centre: (i) => sets.get(setOf(comic, i)).node('mark-center').getWorldPosition(new THREE.Vector3()),
    /** The cast staged now, in panel order: head-top (at), feet and facing, in world space. */
    heads() {
      scene.updateMatrixWorld();
      return castOf(panels[now] || {}).map(({ who }) => {
        const c = cast.get(who), at = c.top.getWorldPosition(new THREE.Vector3());
        const feet = who === 'geode' ? at.clone().setY(at.y - 0.75) : c.holder.getWorldPosition(new THREE.Vector3());
        return { who, at, feet, front: new THREE.Vector3(0, 0, 1).applyQuaternion(c.holder.quaternion) };
      });
    },
    /** Breathing, Geode's hover and eye, lantern flicker; t in seconds. */
    idle(t) {
      for (const c of visible()) {
        if (c.who === 'geode') {
          c.node.position.y = HOVER + 0.05 * Math.sin(t * 1.6);
          c.node.rotation.y = 0.18 * Math.sin(t * 0.6);
          eyeMat.emissiveIntensity = eyeMat.userData.glow * (1 + 0.2 * Math.sin(t * 2.8));
        } else c.node.position.y = 0.004 * Math.sin(t * 2.1 + c.k * 1.3);
      }
      const f = (p) => 1 + 0.07 * Math.sin(t * 9 + p) + 0.05 * Math.sin(t * 23.3 + p * 2);
      onSet?.lights.forEach((l) => { l.intensity = LAMP * f(l.userData.phase); });
      onSet?.glass.forEach((m) => { m.emissiveIntensity = m.userData.base * f(0); });
      scene.updateMatrixWorld();
    },
    dispose() {
      eyeMat.dispose();
      sets.forEach((s) => s.lights.forEach((l) => l.dispose()));
      scene.clear();
    },
  };
}
