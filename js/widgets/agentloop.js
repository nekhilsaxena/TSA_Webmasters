// Agentloop (U.4 The agent loop): a job runs down a belt of stations: plan, tools, write, check.
// The writer sometimes invents a claim (seeded). The checker compares every claim with the tool results; switch it off and watch what ships.
import { h } from '../shell.js';
import { rng } from './mlp.js';
import { tabs, code, challenges } from './undercroft-kit.js';

const STATIONS = [['plan', 'Plan'], ['tools', 'Tools'], ['write', 'Write'], ['check', 'Check']];

/** The writer: states each fact it found and, on an unlucky draw, slips in one that no tool returned. */
export function writeAnswer(job, r) {
  const claims = job.claims.map((c) => ({ ...c }));
  if (r() < 0.7) {
    const made = job.invented[Math.floor(r() * job.invented.length)];
    claims.splice(1 + Math.floor(r() * claims.length), 0, { ...made, invented: true });
  }
  return claims;
}

/** The checker: a claim is supported only if every key detail in it appears in what the tools returned. */
export function checkClaims(claims, toolResults) {
  const source = toolResults.join(' ').toLowerCase();
  return claims.map((c) => ({ ...c, supported: c.keys.every((k) => source.includes(k.toLowerCase())) }));
}

/** One run of the loop. The checker, when on, sends unsupported claims back and only the rest ship. */
export function runJob(job, { checker, seed }) {
  const r = rng(seed);
  const results = job.tools.map((t) => t.result);
  const draft = writeAnswer(job, r);
  if (!checker) return { draft, shipped: draft, checked: null };
  const checked = checkClaims(draft, results);
  return { draft, checked, shipped: checked.filter((c) => c.supported) };
}

export default function mount(el, config, ctx) {
  const jobs = config.jobs || [];
  let job = 0; let checker = true; let runs = 0; let busy = false; let timers = []; let done = false;
  const wait = (ms) => new Promise((res) => timers.push(setTimeout(res, ctx.calm ? 0 : ms)));

  const status = h('p', { class: 'agentloop-status', role: 'status' }, 'Pick a job and press Run.');
  const say = (t) => { status.textContent = t; };
  const tries = challenges([
    { id: 'on', title: 'Run with the checker on.', text: 'Watch it compare each claim with the sources.' },
    { id: 'off', title: 'Switch the checker off and run.', text: 'What ships now?' },
    { id: 'caught', title: 'Catch a made-up claim.', text: 'Run until the checker sends one back to the writer.' },
  ], () => { if (!done && tries.has('on') && tries.has('off')) { done = true; ctx.complete({ success: true }); } });

  const jobChips = jobs.map((j, i) => h('button', { class: 'agentloop-chip', type: 'button', 'aria-pressed': String(!i), onclick: (e) => { if (busy) return; job = i; jobChips.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); reset(); } }, j.goal));
  const toggle = h('input', { type: 'checkbox', class: 'agentloop-switch', id: `agentloop-check-${Math.random().toString(36).slice(2, 7)}`, checked: true, role: 'switch' });
  toggle.addEventListener('change', () => { checker = toggle.checked; stationEls.check.dataset.off = String(!checker); });
  const runBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: () => run() }, 'Run the job');

  const outs = {}; const stationEls = {};
  const belt = h('ol', { class: 'agentloop-belt', role: 'list' }, STATIONS.map(([k, label], i) => {
    outs[k] = h('div', { class: 'agentloop-out' });
    stationEls[k] = h('li', { class: 'agentloop-station', 'data-state': 'idle' },
      h('p', { class: 'agentloop-name' }, h('span', { class: 'agentloop-num', 'aria-hidden': 'true' }, String(i + 1)), label), outs[k]);
    return stationEls[k];
  }));
  const shipped = h('div', { class: 'agentloop-ship', hidden: true });

  el.replaceChildren(h('div', { class: 'agentloop' },
    config.task ? h('p', { class: 'agentloop-task' }, config.task) : null,
    tabs('agentloop', [{ label: 'Lab', body: h('div', { class: 'agentloop-lab' },
      h('div', { class: 'agentloop-chips', role: 'group', 'aria-label': 'Job' }, jobChips),
      h('div', { class: 'btn-row' }, runBtn, h('label', { class: 'agentloop-toggle', for: toggle.id }, toggle, 'Checker on')),
      belt, shipped) }, { label: 'Code', body: code([
      ['The loop', 'plan → call tools → write → check → ship (or send back)'],
      ['A claim is supported', 'when every key detail in it appears in a tool result'],
      ['Without a checker', 'whatever the writer wrote ships, true or not'],
    ], [runJob, writeAnswer, checkClaims]) }]),
    status, tries.el));

  function reset() {
    STATIONS.forEach(([k]) => { stationEls[k].dataset.state = 'idle'; outs[k].replaceChildren(); });
    shipped.hidden = true; shipped.replaceChildren();
  }
  const light = (k, state = 'on') => { STATIONS.forEach(([s]) => { if (stationEls[s].dataset.state === 'on') stationEls[s].dataset.state = 'done'; }); stationEls[k].dataset.state = state; };
  const claimList = (claims, mark) => h('ul', { class: 'agentloop-claims', role: 'list' }, claims.map((c) => h('li', { 'data-ok': mark ? String(c.supported) : null }, c.text,
    mark ? h('span', { class: 'agentloop-tag' }, c.supported ? 'In the sources' : 'Not in any source') : null)));

  async function run() {
    if (busy || !jobs.length) return;
    busy = true; runBtn.disabled = true; reset();
    const j = jobs[job]; const on = checker; runs++;
    const out = runJob(j, { checker: on, seed: runs * 7 + job });
    light('plan'); say('Planning the steps.');
    outs.plan.append(h('ol', { class: 'agentloop-steps' }, j.plan.map((p) => h('li', {}, p))));
    await wait(900);
    light('tools'); say('Calling the tools.');
    for (const t of j.tools) { outs.tools.append(h('p', { class: 'agentloop-call' }, h('code', {}, t.call)), h('p', { class: 'agentloop-result' }, t.result)); await wait(500); }
    light('write'); say('Writing the answer from what the tools found.');
    outs.write.append(claimList(out.draft, false));
    await wait(1000);
    if (on) {
      light('check'); say('Checking every claim against the tool results.');
      outs.check.append(claimList(out.checked, true));
      await wait(1100);
      const bad = out.checked.filter((c) => !c.supported);
      if (bad.length) {
        tries.done('caught');
        light('write', 'back');
        outs.write.append(h('p', { class: 'agentloop-note' }, `Sent back: "${bad[0].text}" isn't in any source. Rewritten without it.`));
        await wait(1000);
      }
    } else {
      stationEls.check.dataset.state = 'skipped'; outs.check.append(h('p', { class: 'agentloop-note' }, 'Switched off. Nothing is checked.'));
    }
    STATIONS.forEach(([k]) => { if (stationEls[k].dataset.state === 'on' || stationEls[k].dataset.state === 'back') stationEls[k].dataset.state = 'done'; });
    const invented = out.shipped.filter((c) => c.invented);
    shipped.hidden = false;
    shipped.replaceChildren(h('p', { class: 'agentloop-label' }, 'Shipped answer'),
      h('p', { class: 'agentloop-final' }, out.shipped.map((c) => (c.invented ? h('mark', { class: 'agentloop-made' }, c.text, ' ') : `${c.text} `))),
      invented.length ? h('p', { class: 'agentloop-note' }, 'The highlighted claim is made up. No tool returned it, and with the checker off nothing stopped it.') : null);
    say(on ? (out.checked.some((c) => !c.supported) ? 'The checker caught a made-up claim, so only supported claims shipped.' : 'Every claim matched a source, so it shipped as written.')
      : (invented.length ? 'With the checker off, the made-up claim shipped as if it were true.' : 'This time the writer stuck to the facts. With no checker, that was luck. Run it again.'));
    tries.done(on ? 'on' : 'off');
    busy = false; runBtn.disabled = false;
  }

  return () => timers.forEach(clearTimeout);
}
