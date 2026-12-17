// Screen: raise. The loop of picks teaches the creature on its grounds (raise-run.js). The grounds and the body are
// chosen on the workbench (design.js). Works on the store's `active` creature.
// Contract: docs/superpowers/specs/2026-12-16-menagerie-taste-design.md
import { mountRun } from './raise-run.js';

export default function mount(el, ctx) {
  if (!ctx.store.load().active) { ctx.go('hall'); return () => {}; }
  el.classList.add('mg-raise');
  return mountRun(el, ctx);
}
