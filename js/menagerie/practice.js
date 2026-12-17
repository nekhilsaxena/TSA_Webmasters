// live and practise in a module worker; if it will not start (or dies), the same calls run on the page, which yields as it goes.
import * as local from './evolve.js';

export function runner() {
  let worker = null, n = 0, disposed = false;
  const waiting = new Map();
  const onPage = (name, args, onRound) => local[name]({ ...args, onRound });
  const fallBack = () => {
    if (worker) worker.terminate();
    worker = null;
    for (const w of [...waiting.values()]) onPage(w.name, w.args, w.onRound).then(w.resolve, w.reject);
    waiting.clear();
  };
  try {
    worker = new Worker(new URL('./practice-worker.js', import.meta.url), { type: 'module' });
    worker.onerror = (e) => { if (e.preventDefault) e.preventDefault(); fallBack(); };
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id);
      if (!w) return;
      if (data.progress) { if (w.onRound) w.onRound(...data.progress); return; }
      waiting.delete(data.id);
      if (data.error) w.reject(new Error(data.error)); else w.resolve(data.result);
    };
  } catch { worker = null; }

  const call = (name) => ({ onRound, ...args }) => {
    const p = new Promise((resolve, reject) => {
      if (disposed) return reject(new Error('stopped'));
      if (!worker) return onPage(name, args, onRound).then(resolve, reject);
      waiting.set(++n, { name, args, onRound, resolve, reject });
      worker.postMessage({ id: n, name, args });
    });
    p.catch(() => {}); // a call nobody awaits must not log an unhandled rejection
    return p;
  };
  return {
    live: call('live'), practise: call('practise'),
    dispose() {
      disposed = true;
      if (worker) worker.terminate();
      worker = null;
      for (const w of waiting.values()) w.reject(new Error('stopped'));
      waiting.clear();
    },
  };
}
