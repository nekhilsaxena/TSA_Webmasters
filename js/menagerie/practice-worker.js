// move the runs and practice off the main page
import { live, practise } from './evolve.js';

const fns = { live, practise };
self.onmessage = async ({ data: { id, name, args } }) => {
  try {
    const onRound = name === 'practise' ? (round, rounds) => self.postMessage({ id, progress: [round, rounds] }) : undefined;
    self.postMessage({ id, result: await fns[name]({ ...args, onRound }) });
  } catch (e) { self.postMessage({ id, error: String((e && e.message) || e) }); }
};
