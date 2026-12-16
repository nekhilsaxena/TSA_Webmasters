// Touching the props (the theatre's furniture, the temple's torches, the golden idols): point at one and it warms with gilt light and names what it will do;
// click or tap and it answers (the globe spins, the piano plays, the sandbags swing). Props register
// with { obj, name, poke }; the nearest one in front of anything solid wins. springs() gives the props
// their physical answer: a kick that rings out and settles.
import * as THREE from 'three';

/** Damped springs on an object's rotation or position: kick(v) adds speed, update(dt) rings it out. */
export function springs() {
  const all = [];
  return {
    add(o, axis = 'z', { key = 'rotation', k = 40, c = 3 } = {}) {
      const s = { o, axis, key, k, c, base: o ? o[key][axis] : 0, x: 0, v: 0, kick(v) { s.v += v; } };
      all.push(s); return s;
    },
    update(dt) {
      for (const s of all) {
        if (!s.v && !s.x) continue;
        for (let n = 0, h = dt / 4; n < 4; n++) { s.v += (-s.k * s.x - s.c * s.v) * h; s.x += s.v * h; } // small steps keep stiff springs stable
        if (Math.abs(s.x) < 1e-4 && Math.abs(s.v) < 1e-3) s.x = s.v = 0;
        if (s.o) s.o[s.key][s.axis] = s.base + s.x;
      }
    },
  };
}

export function createTouch({ canvas, camera, overlay, getSets, C }) {
  const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.04; ray.params.Points.threshold = 0.1; ray.camera = camera;
  const tip = document.createElement('p'); tip.className = 'au-tip'; tip.hidden = true; overlay.append(tip);
  const lit = new Map(); // material -> its gilded twin, for the one under the pointer
  const warm = (m) => {
    if (!lit.has(m)) {
      const w = m.clone();
      if (w.emissive) { w.emissive = C.giltHi.clone(); w.emissiveIntensity = 0.35 + (m.emissiveIntensity || 0); } else if (w.color) w.color.multiplyScalar(1.5);
      lit.set(m, w);
    }
    return lit.get(m);
  };
  let hot = null, swapped = [], at = null, down = null, since = 0, grab = null;

  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function pick(x, y) {
    const sets = getSets();
    if (!sets.length) return null;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const owner = new Map(); sets.forEach((s) => s.pickables.forEach((p) => p.obj.traverse((o) => owner.set(o, p))));
    for (const h of ray.intersectObjects(sets.map((s) => s.group), true)) {
      if (!shown(h.object)) continue;
      const p = owner.get(h.object);
      if (p) return p;
      if (h.object.isSprite || h.object.isLine || h.object.isPoints || h.object.material?.transparent) continue; // light and glass don't hide what's behind
      return null; // something solid is in the way
    }
    return null;
  }
  function hover(p) {
    if (p === hot) { if (p) tip.textContent = p.name; return; } // a name can change once touched (light the torch, then stoke it)
    swapped.forEach(([o, m]) => { o.material = m; }); swapped = [];
    hot = p; canvas.style.cursor = p ? 'pointer' : '';
    tip.hidden = !p;
    if (!p) return;
    tip.textContent = p.name;
    p.obj.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material && !Array.isArray(o.material)) { swapped.push([o, o.material]); o.material = warm(o.material); } });
  }
  const place = (x, y) => { // beside the pointer, on whichever side has room
    const r = overlay.getBoundingClientRect(), left = x - r.left > r.width * 0.65;
    tip.style.left = `${x - r.left}px`; tip.style.top = `${y - r.top}px`; tip.style.translate = left ? 'calc(-100% - 0.9rem) 0.9rem' : '';
  };

  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; at = [e.clientX, e.clientY]; place(...at); if (!down) hover(pick(...at)); });
  canvas.addEventListener('pointerleave', () => { at = null; hover(null); });
  canvas.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY, performance.now()];
    const p = pick(e.clientX, e.clientY);
    if (!p?.drag) return;
    grab = { p, x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); hover(p);
    e.stopImmediatePropagation(); // a draggable prop takes the drag; the look-around doesn't
  });
  canvas.addEventListener('pointermove', (e) => { if (!grab) return; grab.p.drag(e.clientX - grab.x, e.clientY - grab.y); grab.x = e.clientX; grab.y = e.clientY; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const [x, y, t] = down, held = grab; down = grab = null;
    if (Math.hypot(e.clientX - x, e.clientY - y) > 6 || (!held && performance.now() - t > 600)) return; // that was a look around (or a drag), not a touch
    const p = pick(e.clientX, e.clientY);
    if (!p) return;
    if (e.pointerType !== 'mouse') { hover(p); place(e.clientX, e.clientY); setTimeout(() => { if (hot === p) hover(null); }, 1400); }
    p.poke(); tip.textContent = p.name;
  });

  return {
    /** The camera moves under a still pointer, so look again now and then. */
    update(dt) { since += dt; if (since > 0.25 && at && !down) { since = 0; hover(pick(...at)); } },
  };
}
