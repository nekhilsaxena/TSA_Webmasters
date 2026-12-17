// start the round where your picks teach the creature
import { mountRun } from './raise-run.js';

export default function mount(el, ctx) {
  if (!ctx.store.load().active) { ctx.go('hall'); return () => {}; }
  el.classList.add('mg-raise');
  return mountRun(el, ctx);
}
