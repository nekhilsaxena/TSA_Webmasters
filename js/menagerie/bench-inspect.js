// The brain bench's inspector: what one connection, neuron, input or output does, in words, with the tools to change it.
// Also ranks connections for the highlights (a neuron's strongest links, the paths that drive an output most).
import { h } from '../shell.js';

const sign = (w) => `${w < 0 ? '−' : '+'}${Math.abs(w).toFixed(2)}`;
const DRIVE = [['Turn right', 'Turn left'], ['Speed up', 'Slow down'], ['Eat', 'Hold off eating']];
const VERB = [['turn right', 'turn left'], ['go faster', 'slow down'], ['bite', 'hold off biting']];
const drive = (o, w) => DRIVE[o]?.[w < 0 ? 1 : 0] || '';

/** Rankings and words over one brain. n = names(brain, body) from bench-net.js. */
export function reader(brain, n) {
  const nI = brain.nIn + brain.nMem, nH = brain.nHid, nO = brain.nOut;
  const W1 = (i, j) => ({ layer: 1, k: i * nH + j, i, j, w: brain.w1[i * nH + j], cut: !!brain.cut1[i * nH + j] });
  const W2 = (j, o) => ({ layer: 2, k: j * nO + o, j, o, w: brain.w2[j * nO + o], cut: !!brain.cut2[j * nO + o] });
  const top = (list, m) => list.filter((c) => !c.cut).sort((a, b) => Math.abs(b.w) - Math.abs(a.w)).slice(0, m);
  const range = (m) => Array.from({ length: m }, (_, i) => i);
  const r = {
    wire(layer, k) { return layer === 1 ? W1(Math.floor(k / nH), k % nH) : W2(Math.floor(k / nO), k % nO); },
    into(j, m) { return top(range(nI).map((i) => W1(i, j)), m); },           // what a neuron listens to (not the bias)
    from(j, m) { return top(range(nO).map((o) => W2(j, o)), m); },           // what a neuron drives
    outOf(i, m) { return top(range(nH).map((j) => W1(i, j)), m); },          // where an input goes
    feeds(o, m) { return top(range(nH + 1).map((j) => W2(j, o)), m); },      // what drives an output directly
    // The paths that drive an output most: input to neuron to output, ranked by |w1 x w2|, silenced neurons left out
    paths(o, m) {
      const out = [];
      for (let j = 0; j < nH; j++) {
        if (brain.off[j]) continue;
        const b = W2(j, o);
        if (b.cut) continue;
        for (let i = 0; i < nI; i++) { const a = W1(i, j); if (!a.cut) out.push({ a, b, s: a.w * b.w }); } // sensed paths only, not the bias
      }
      return out.sort((x, y) => Math.abs(y.s) - Math.abs(x.s)).slice(0, m);
    },
    name(c) { return c.layer === 1 ? `${n.in(c.i)} to ${n.hid(c.j).toLowerCase()}` : `${n.hid(c.j)} to ${n.out(c.o)}`; },
    // Plain meaning of a connection
    means(c) {
      if (c.cut) return 'Cut. Nothing flows along it.';
      if (c.layer === 2) return c.j === nH ? `A steady nudge: on its own the creature tends to ${VERB[c.o][c.w < 0 ? 1 : 0]}.`
        : `When ${n.hid(c.j).toLowerCase()} fires, the creature tends to ${VERB[c.o][c.w < 0 ? 1 : 0]}.`;
      if (c.i === nI) return `A steady ${c.w < 0 ? 'pull down on' : 'push up on'} ${n.hid(c.j).toLowerCase()}.`;
      return `When ${n.in(c.i)} is high, it ${c.w < 0 ? 'holds' : 'pushes'} ${n.hid(c.j).toLowerCase()} ${c.w < 0 ? 'down' : 'up'}.`;
    },
  };
  // What to bring forward in the network for a selection or a trace
  r.focus = (sel) => {
    if (!sel) return null;
    const set = (cs, nodes) => ({ wires: cs.map((c) => [c.layer, c.k]), nodes });
    if (sel.kind === 'wire') { const c = r.wire(sel.layer, sel.k); return set([c], c.layer === 1 ? [['in', c.i], ['hid', c.j]] : [['hid', c.j], ['out', c.o]]); }
    if (sel.kind === 'in') return set(r.outOf(sel.i, 4), [['in', sel.i]]);
    if (sel.kind === 'hid') { const cs = sel.i < nH ? [...r.into(sel.i, 4), ...r.from(sel.i, 3)] : r.from(nH, 3); return set(cs, [['hid', sel.i], ...cs.map((c) => (c.layer === 1 ? ['in', c.i] : ['out', c.o]))]); }
    return r.trace(sel.i);
  };
  r.trace = (o) => {
    const ps = r.paths(o, 6);
    return { wires: ps.flatMap((p) => [[1, p.a.k], [2, p.b.k]]), nodes: [['out', o], ...ps.flatMap((p) => [['in', p.a.i], ['hid', p.a.j]])] };
  };
  return r;
}

/** The inspector panel. tools: { edit(fn, noteId), select(sel) }. Returns { show(sel, act) }. */
export function inspector(el, brain, n, r, tools) {
  const nI = brain.nIn + brain.nMem, nH = brain.nHid;
  let sel = null;
  const btn = (label, act, fn, cls = 'btn--ghost') => h('button', { class: `btn ${cls} btn--small`, type: 'button', 'data-act': act, onclick: fn }, label);
  const linkList = (title, cs) => (cs.length ? h('div', { class: 'mg-bench-links' }, h('p', { class: 'mg-bench-k' }, title),
    h('ul', {}, cs.map((c) => h('li', {}, h('button', { class: 'mg-bench-link', type: 'button', 'data-act': `w${c.layer}-${c.k}`, onclick: () => tools.select({ kind: 'wire', layer: c.layer, k: c.k }) },
      h('span', {}, r.name(c)), h('b', { class: c.w < 0 ? 'is-neg' : '' }, sign(c.w))))))) : null);
  const list = (cs, f) => cs.map(f).filter(Boolean).join(', ');

  function body() {
    if (!sel) return [h('p', { class: 'mg-bench-k' }, 'Nothing picked yet'),
      h('p', { class: 'mg-bench-say' }, 'Tap a line or a bead in the brain to look at it. Point at an output to trace what drives it.')];
    if (sel.kind === 'wire') {
      const c = r.wire(sel.layer, sel.k);
      return [h('p', { class: 'mg-bench-k' }, 'Connection'), h('h3', { class: 'mg-bench-title', tabindex: -1 }, r.name(c)),
        h('p', { class: 'mg-bench-strength' }, 'Strength ', h('b', { class: c.w < 0 ? 'is-neg' : '' }, sign(c.w)), c.cut ? h('span', { class: 'mg-bench-tag' }, 'cut') : null),
        h('p', { class: 'mg-bench-say' }, r.means(c)),
        h('div', { class: 'mg-bench-tools', role: 'group', 'aria-label': 'Change this connection' },
          btn('Strengthen', 'more', () => tools.edit((b) => { const a = b[`w${c.layer}`]; a[c.k] = Math.max(-5, Math.min(5, a[c.k] + (a[c.k] < 0 ? -0.5 : 0.5))); }), 'btn--wing'),
          btn('Weaken', 'less', () => tools.edit((b) => { const a = b[`w${c.layer}`]; a[c.k] = Math.sign(a[c.k]) * Math.max(0, Math.abs(a[c.k]) - 0.5); })),
          btn('Flip sign', 'flip', () => tools.edit((b) => { b[`w${c.layer}`][c.k] *= -1; })),
          btn(c.cut ? 'Reconnect' : 'Cut', 'cut', () => tools.edit((b) => { b[`cut${c.layer}`][c.k] = c.cut ? 0 : 1; }, c.cut ? null : 'cut')))];
    }
    if (sel.kind === 'hid' && sel.i < nH) {
      const j = sel.i, off = !!brain.off[j], ins = r.into(j, 4), outs = r.from(j, 3);
      return [h('p', { class: 'mg-bench-k' }, 'Neuron'), h('h3', { class: 'mg-bench-title', tabindex: -1 }, n.hid(j), off ? h('span', { class: 'mg-bench-tag' }, 'silenced') : null),
        h('p', { class: 'mg-bench-say' }, ins.length ? `Mostly listens to: ${list(ins.slice(0, 3), (c) => n.in(c.i))}.` : 'Every connection into it is cut.',
          ' ', outs.length ? `Mostly drives: ${list(outs.slice(0, 2), (c) => drive(c.o, c.w))}.` : 'It drives nothing now.'),
        h('div', { class: 'mg-bench-tools' }, btn(off ? 'Wake it' : 'Silence it', 'off', () => tools.edit((b) => { b.off[j] = off ? 0 : 1; }, off ? null : 'silence'), 'btn--wing')),
        linkList('Strongest in', ins), linkList('Strongest out', outs)];
    }
    if (sel.kind === 'hid') return [h('p', { class: 'mg-bench-k' }, 'Always on'), h('h3', { class: 'mg-bench-title', tabindex: -1 }, 'A steady push into the outputs'),
      h('p', { class: 'mg-bench-say' }, 'It is always 1, so it sets what the creature does when its neurons are quiet.'), linkList('Its connections', r.from(nH, 3))];
    if (sel.kind === 'in') {
      const i = sel.i, outs = r.outOf(i, 4);
      return [h('p', { class: 'mg-bench-k' }, i < nI ? 'Input' : 'Always on'), h('h3', { class: 'mg-bench-title', tabindex: -1 }, i < nI ? n.in(i) : 'A steady push into every neuron'),
        h('p', { class: 'mg-bench-say' }, outs.length ? `It matters most to ${list(outs.slice(0, 2), (c) => n.hid(c.j).toLowerCase())}.` : 'Every connection out of it is cut, so the brain ignores it.'),
        linkList('Strongest out', outs)];
    }
    const o = sel.i, ps = r.paths(o, 3);
    return [h('p', { class: 'mg-bench-k' }, 'Output'), h('h3', { class: 'mg-bench-title', tabindex: -1 }, n.out(o)),
      h('p', { class: 'mg-bench-say' }, ps.length ? `Driven most by ${list(ps, (p) => `${n.in(p.a.i)} through ${n.hid(p.a.j).toLowerCase()}`)}.` : 'Nothing reaches it now.'),
      linkList('Its connections', r.feeds(o, 4))];
  }

  return {
    show(next) {
      const keep = el.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      sel = next;
      el.replaceChildren(...body().filter(Boolean));
      const again = keep && el.querySelector(`[data-act="${keep}"]`);
      if (again) again.focus();
      else if (keep) el.querySelector('.mg-bench-title')?.focus();
    },
  };
}

/**
 * The keyboard and screen reader way into the 3D brain: one list of every input, neuron and output, and one list of
 * every connection of the part picked. select(sel) picks; show(sel) follows a pick made in the scene.
 */
export function picker(el, brain, n, r, select) {
  const nI = brain.nIn + brain.nMem, nH = brain.nHid, nO = brain.nOut;
  const range = (m) => Array.from({ length: m }, (_, i) => i);
  const opt = (value, text) => h('option', { value }, text);
  const part = h('select', { id: 'mg-bench-part', class: 'mg-bench-select' }, opt('', 'Nothing picked'),
    h('optgroup', { label: 'Senses' }, range(nI + 1).map((i) => opt(`in-${i}`, n.in(i)))),
    h('optgroup', { label: 'Neurons' }, range(nH + 1).map((j) => opt(`hid-${j}`, n.hid(j)))),
    h('optgroup', { label: 'Actions' }, range(nO).map((o) => opt(`out-${o}`, n.out(o)))));
  const wire = h('select', { id: 'mg-bench-wire', class: 'mg-bench-select' });
  part.addEventListener('change', () => { const [kind, i] = part.value.split('-'); select(kind ? { kind, i: +i } : null); });
  wire.addEventListener('change', () => { const [layer, k] = wire.value.split('-'); if (k) select({ kind: 'wire', layer: +layer, k: +k }); });
  el.append(h('div', { class: 'mg-bench-pick' },
    h('label', { for: 'mg-bench-part' }, 'Look at'), part,
    h('label', { for: 'mg-bench-wire' }, 'Its connections'), wire));
  // Every connection touching a part: a wire's own list is that of the neuron it runs to or from
  const of = (sel) => {
    if (!sel) return [];
    const c = sel.kind === 'wire' ? r.wire(sel.layer, sel.k) : null;
    const kind = c ? 'hid' : sel.kind, i = c ? c.j : sel.i;
    if (kind === 'in') return range(nH).map((j) => r.wire(1, i * nH + j));
    if (kind === 'out') return range(nH + 1).map((j) => r.wire(2, j * nO + i));
    return [...(i < nH ? range(nI + 1).map((x) => r.wire(1, x * nH + i)) : []), ...range(nO).map((o) => r.wire(2, i * nO + o))];
  };
  return {
    show(sel) {
      const cs = of(sel);
      if (sel && sel.kind !== 'wire') part.value = `${sel.kind}-${sel.i}`;
      else if (sel) part.value = `hid-${r.wire(sel.layer, sel.k).j}`;
      else part.value = '';
      wire.replaceChildren(opt('', cs.length ? 'Pick one' : 'Pick a part first'),
        ...cs.map((c) => opt(`${c.layer}-${c.k}`, `${r.name(c)}: ${sign(c.w)}${c.cut ? ', cut' : ''}`)));
      wire.value = sel?.kind === 'wire' ? `${sel.layer}-${sel.k}` : '';
      wire.disabled = !cs.length;
    },
  };
}
