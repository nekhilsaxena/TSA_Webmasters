// An arena in 3D: any world from world.js (orchard, glasshouse, cellar, maze, pond, market, sculptures, hall)
// built as a terrarium on the stage. World (x, y) is three.js (x, 0, y) inside arena.group, which is centred on
// the origin. Food eaten by the followed creature disappears; the messenger's lamp shows this round's colour.
import * as THREE from 'three';
import { prop, food, floorTexture, glow, MAT } from './look.js';
import { RAYS } from '../parts.js';

const WALL_H = 0.45;
const hex = (rgb) => new THREE.Color(...rgb);
const shadowed = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

/** Build world's arena. Returns { group, size, ready, follow(agent), rays(agent, on), update(agent), copy(), pose(), lighting(), dispose() }. */
export function createArena(world) {
  const { w, h } = world, ground = world.ground || {};
  const group = new THREE.Group();
  group.position.set(-w / 2, 0, -h / 2);
  const kind = ground.floor || 'marble';

  // Floor and the low walnut wall with its gilt rail
  const tex = floorTexture(kind).clone();
  tex.needsUpdate = true;
  tex.repeat.set(w / 4, h / 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: kind === 'tile' || kind === 'marble' ? 0.3 : 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(w / 2, 0, h / 2); floor.receiveShadow = true;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 3, 0.3, h + 3), MAT.walnut);
  base.position.set(w / 2, -0.16, h / 2); base.receiveShadow = true;
  group.add(floor, base);
  for (const [x, z, sx, sz] of [[w / 2, -0.15, w + 0.6, 0.3], [w / 2, h + 0.15, w + 0.6, 0.3], [-0.15, h / 2, 0.3, h], [w + 0.15, h / 2, 0.3, h]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(sx, WALL_H, sz), MAT.walnut); wall.position.set(x, WALL_H / 2, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.06, 0.05, sz + 0.06), MAT.gilt); rail.position.set(x, WALL_H + 0.02, z);
    group.add(shadowed(wall), shadowed(rail));
  }

  // Inner walls take the ground's look: hedges, plinths, crates or walnut blocks
  for (const r of world.walls) {
    const tall = kind === 'gravel' && ground.layout === 'maze' ? 1.1 : 0.9;
    let o;
    if (ground.layout === 'maze') { o = prop('hedge'); o.scale.set(r.w, tall, r.h); }
    else if (ground.id === 'sculpture') {
      o = new THREE.Group();
      const p = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.8, r.h), MAT.marble); p.position.y = 0.4;
      const s = new THREE.Mesh(new THREE.SphereGeometry(Math.min(r.w, r.h) * 0.35, 24, 16), MAT.marble); s.position.y = 0.8 + Math.min(r.w, r.h) * 0.35;
      o.add(p, s);
    } else { o = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.7, r.h), MAT.walnut); o.position.y = 0.35; }
    o.position.x = r.x + r.w / 2; o.position.z = r.y + r.h / 2;
    group.add(shadowed(o));
  }
  // Ponds with lily pads; thorn bushes
  const waterMat = new THREE.MeshPhysicalMaterial({ color: '#3E7F86', roughness: 0.08, metalness: 0, transmission: 0.3, clearcoat: 1, transparent: true, opacity: 0.85 });
  for (const p of world.water) {
    const pond = new THREE.Mesh(new THREE.CircleGeometry(p.r, 48), waterMat);
    pond.rotation.x = -Math.PI / 2; pond.position.set(p.x, 0.015, p.y); pond.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(p.r, 0.08, 8, 64), MAT.marble); rim.rotation.x = Math.PI / 2; rim.position.set(p.x, 0.03, p.y);
    group.add(pond, rim);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + p.x, d = p.r * 0.55;
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20, 0.4, 5.6), MAT.moss); pad.rotation.x = -Math.PI / 2; pad.position.set(p.x + Math.cos(a) * d, 0.025, p.y + Math.sin(a) * d);
      group.add(pad);
    }
  }
  for (const t of world.thorns) { const b = prop('bush'); b.scale.setScalar(t.r); b.position.set(t.x, 0, t.y); group.add(b); }

  // Food, one model per object, so each can vanish when it is eaten
  const foods = world.objects.map((o) => { const m = food(o.kind, o.r); m.position.set(o.x, 0, o.y); group.add(m); return m; });

  // Courier flags: gilt poles with a numbered pennant
  const flags = world.goals.map((g) => {
    const f = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), MAT.gilt); pole.position.y = 0.7;
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.35), new THREE.MeshStandardMaterial({ map: numberTexture(g.order + 1), side: THREE.DoubleSide, roughness: 0.7 }));
    pen.position.set(0.3, 1.2, 0);
    const ring = new THREE.Mesh(new THREE.RingGeometry(g.r * 0.8, g.r, 32), glow('#E8C468', 0.6)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01;
    f.add(shadowed(pole), shadowed(pen), ring); f.position.set(g.x, 0, g.y);
    group.add(f);
    return f;
  });

  // Messenger: two doors on the far wall and a lamp by the start
  let globe = null;
  for (const d of world.doors) {
    const door = prop('door', { tint: { door_paint: hex(d.feat).getStyle() } });
    door.position.set(d.x + 0.6, 0, d.y); door.rotation.y = -Math.PI / 2; door.scale.setScalar(1.2);
    group.add(door);
  }
  if (world.lamp) {
    const post = prop('lamppost');
    post.position.set(world.lamp.x, 0, world.lamp.y); post.scale.setScalar(1.3);
    globe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), glow('#000', 0));
    globe.position.set(world.lamp.x, 1.41, world.lamp.y);
    group.add(post, globe);
  }
  if (world.start) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 40), MAT.gilt); ring.rotation.x = -Math.PI / 2; ring.position.set(world.start.x, 0.012, world.start.y);
    group.add(ring);
  }
  decorate(group, world, kind);

  // Eye rays for the creature being watched: five gilt threads, each as long as what it sees
  const rayMat = new THREE.LineBasicMaterial({ color: '#FFE7A0', transparent: true, opacity: 0.85 });
  const rayGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(30), 3));
  const rayLines = new THREE.LineSegments(rayGeo, rayMat);
  rayLines.visible = false; rayLines.frustumCulled = false;
  group.add(rayLines);

  // What changes per creature: the food it ate, the flags it passed, the lamp's colour and its eye rays
  function live(g, fs, fl, gl, rl) {
    let followed = null;
    return {
      /** Food eaten by this agent hides; everything else shows. */
      follow(agent) { followed = agent; this.update(agent); },
      rays(agent, on) {
        rl.visible = on && !!agent?.body.senses.includes('eyes');
        if (!rl.visible) return;
        const a = rl.geometry.attributes.position, y = 0.45;
        for (let r = 0; r < 5; r++) {
          const ang = agent.heading + RAYS[r], len = agent.rays[r] || 0;
          a.setXYZ(r * 2, agent.x, y, agent.y);
          a.setXYZ(r * 2 + 1, agent.x + Math.cos(ang) * len, 0.1, agent.y + Math.sin(ang) * len);
        }
        a.needsUpdate = true;
      },
      update(agent = followed) {
        if (agent) for (let i = 0; i < fs.length; i++) fs[i].visible = !agent.eaten[i];
        if (agent && fl.length) fl.forEach((f, i) => { f.visible = i >= agent.next; });
        if (gl) {
          const lit = agent ? agent.hold > 0 : true, cue = world.cues[(agent ? agent.round : 0) % world.cues.length];
          gl.material.emissive.copy(hex(world.lampColors[cue])); gl.material.emissiveIntensity = lit ? 4 : 0;
        }
      },
    };
  }

  // Props swap their stand-ins for the Blender models when those arrive: copy only after that, or copies keep the stand-ins
  const props = [];
  group.traverse((o) => { if (o.userData.ready) props.push(o.userData.ready); });
  return {
    group, size: Math.max(w, h), ready: Promise.all(props), ...live(group, foods, flags, globe, rayLines),
    /** Another arena of the same world that shares this one's geometry and materials; only what changes per creature is its own. */
    copy() {
      const g = group.clone(), at = (o) => g.children[group.children.indexOf(o)];
      const rl = at(rayLines), gl = globe && at(globe);
      rl.geometry = rayGeo.clone();
      if (gl) gl.material = globe.material.clone();
      return { group: g, ...live(g, foods.map(at), flags.map(at), gl, rl), dispose() { rl.geometry.dispose(); gl?.material.dispose(); } };
    },
    /** A camera pose that shows the whole arena from the near side. */
    pose(scale = 1) {
      const s = Math.max(w * 0.55, h) * scale;
      return { pos: [0, s * 0.85, s * 0.9], look: [0, 0, 0.8] };
    },
    /** Lighting suited to this ground (the cellar is dim). */
    lighting() {
      const L = world.light ?? 1;
      return { from: [w * 0.3, 14, h * 0.5], at: [0, 0, 0], size: Math.max(w, h) + 4, key: 0.4 + 1.4 * L, fill: 0.2 + 0.4 * L, env: 0.1 + 0.25 * L,
        bg: L < 0.5 ? '#0E0A07' : '#B9AC92', fog: L < 0.5 ? [w * 0.9, w * 2] : null };
    },
    dispose() {
      tex.dispose(); waterMat.dispose(); rayGeo.dispose(); rayMat.dispose();
      group.traverse((o) => { if (!o.userData.shared) o.geometry?.dispose(); if (o.material && !o.material.userData.shared) { if (!o.material.map?.userData.shared) o.material.map?.dispose(); o.material.dispose(); } });
    },
  };
}

// Around the walls: palms for the glasshouse and orchard, mossy mounds for the gardens
function decorate(group, world, kind) {
  const { w, h } = world, id = world.ground?.id;
  const out = (fn, n) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, o = fn(); const side = i % 4;
    const [x, z] = side === 0 ? [t * w, -1.4] : side === 1 ? [t * w, h + 1.4] : side === 2 ? [-1.4, t * h] : [w + 1.4, t * h];
    o.position.set(x, 0, z); o.rotation.y = i * 1.3; group.add(o); } };
  if (id === 'glasshouse' || id === 'orchard') out(() => { const p = prop('palm'); p.scale.setScalar(1.6); return p; }, 8);
  if (id === 'pond' || id === 'sculpture') out(() => { const p = prop('mound'); p.scale.setScalar(0.9); return p; }, 8);
  if (kind === 'stone') out(() => { const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), MAT.walnut); c.position.y = 0.6; return shadowed(c); }, 6);
}

const numbers = new Map();
function numberTexture(n) {
  if (numbers.has(n)) return numbers.get(n);
  const c = document.createElement('canvas'); c.width = 128; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = '#4F5F17'; g.fillRect(0, 0, 128, 80);
  g.fillStyle = '#F1E9D8'; g.font = '700 54px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), 64, 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true;
  numbers.set(n, t);
  return t;
}
