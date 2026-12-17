// make the props respond when you touch them
import * as THREE from 'three';

/** give the prop a kick and let it settle */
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
        for (let n = 0, h = dt / 4; n < 4; n++) { s.v += (-s.k * s.x - s.c * s.v) * h; s.x += s.v * h; } // take small steps so the springs don't jump
        if (Math.abs(s.x) < 1e-4 && Math.abs(s.v) < 1e-3) s.x = s.v = 0;
        if (s.o) s.o[s.key][s.axis] = s.base + s.x;
      }
    },
  };
}

export function createTouch({ canvas, camera, overlay, getSets, C }) {
  const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.04; ray.params.Points.threshold = 0.1; ray.camera = camera;
  const tip = document.createElement('p'); tip.className = 'au-tip'; tip.hidden = true; overlay.append(tip);
  const lit = new Map(); // swap in gold while you're pointing at it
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
      if (h.object.isSprite || h.object.isLine || h.object.isPoints || h.object.material?.transparent) continue; // let taps pass through glass and lights
      return null; // stop at the first solid object
    }
    return null;
  }
  function hover(p) {
    if (p === hot) { if (p) tip.textContent = p.name; return; } // update the action name once the torch is lit
    swapped.forEach(([o, m]) => { o.material = m; }); swapped = [];
    hot = p; canvas.style.cursor = p ? 'pointer' : '';
    tip.hidden = !p;
    if (!p) return;
    tip.textContent = p.name;
    p.obj.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material && !Array.isArray(o.material)) { swapped.push([o, o.material]); o.material = warm(o.material); } });
  }
  const place = (x, y) => { // put the label on whichever side fits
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
    e.stopImmediatePropagation(); // let the prop take over the drag
  });
  canvas.addEventListener('pointermove', (e) => { if (!grab) return; grab.p.drag(e.clientX - grab.x, e.clientY - grab.y); grab.x = e.clientX; grab.y = e.clientY; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const [x, y, t] = down, held = grab; down = grab = null;
    if (Math.hypot(e.clientX - x, e.clientY - y) > 6 || (!held && performance.now() - t > 600)) return; // skip the tap after dragging or looking around
    const p = pick(e.clientX, e.clientY);
    if (!p) return;
    if (e.pointerType !== 'mouse') { hover(p); place(e.clientX, e.clientY); setTimeout(() => { if (hot === p) hover(null); }, 1400); }
    p.poke(); tip.textContent = p.name;
  });

  return {
    /** recheck even when the mouse stays still since the camera moves */
    update(dt) { since += dt; if (since > 0.25 && at && !down) { since = 0; hover(pick(...at)); } },
  };
}
