// Name tags (.mg-label) that follow points in the 3D scene, for the workbench and the brain bench. The tags sit in a
// box laid exactly over the canvas (on phones the canvas is above the HUD), clipped to it, moved every frame.
// They repeat what the HUD already says, so they are hidden from screen readers.

export function tags(stage, host) {
  const v = new stage.THREE.Vector3(), list = [];
  const box = document.createElement('div');
  box.className = 'mg-tags';
  box.setAttribute('aria-hidden', 'true');
  host.prepend(box); // under the HUD panels
  let last = '';
  const off = stage.onFrame(() => {
    const r = stage.canvas.getBoundingClientRect(), o = host.getBoundingClientRect();
    const rect = `${r.left - o.left}|${r.top - o.top}|${r.width}|${r.height}`;
    if (rect !== last) {
      last = rect;
      Object.assign(box.style, { left: `${r.left - o.left}px`, top: `${r.top - o.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    }
    for (const t of list) {
      if (t.el.hidden) continue;
      (t.obj ? t.obj.getWorldPosition(v) : v.copy(t.at)).project(stage.camera);
      t.el.style.visibility = v.z > 1 ? 'hidden' : '';
      t.el.style.transform = `translate(${((v.x + 1) / 2 * r.width).toFixed(1)}px, ${((1 - v.y) / 2 * r.height).toFixed(1)}px) translate(${t.ax}, ${t.ay})`;
    }
  });
  return {
    /** Stop following and take the tags away (screens that leave before the stage clears). */
    dispose() { off(); box.remove(); list.length = 0; },
    /** A tag at a Vector3 (world) or following an Object3D. ax/ay: CSS offsets of the anchor (default centred). remove() takes it away. */
    add(text, at, { cls = '', ax = '-50%', ay = '-50%' } = {}) {
      const el = document.createElement('span');
      el.className = `mg-label ${cls}`.trim();
      el.textContent = text;
      box.append(el);
      const t = { el, ax, ay, ...(at.isObject3D ? { obj: at } : { at }), remove() { el.remove(); const i = list.indexOf(t); if (i >= 0) list.splice(i, 1); } };
      list.push(t);
      return t;
    },
  };
}
