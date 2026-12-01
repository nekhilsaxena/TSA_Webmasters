// Progress inside the 3D museum: a level bar with the rank name, "+50 XP" pop-ups,
// a brief rank ceremony when the rank changes, and a plaque counter linking to the Plaque Hall.
import * as P from '../progress.js';
import * as A from '../achievements.js';

const calm = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createProgressHud() {
  A.ensureCss();
  const el = document.createElement('section');
  el.className = 'mu-xp';
  el.setAttribute('aria-label', 'Your rank and plaques');
  el.innerHTML = `
    <span class="mu-xp__rank"></span><span class="mu-xp__num"></span>
    <span class="mu-xp__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span></span></span>
    <span class="mu-xp__next"></span><a class="mu-xp__plaques" href="plaques.html"></a>`;
  document.body.append(el);
  const live = document.createElement('p');
  live.className = 'sr-only'; live.setAttribute('aria-live', 'polite');
  document.body.append(live);

  const $ = (s) => el.querySelector(s);
  let lastXp = P.rank().xp;
  let lastRank = P.rank().name;

  function render() {
    const r = P.rank();
    const pct = Math.round(r.progress * 100);
    $('.mu-xp__rank').textContent = r.name;
    $('.mu-xp__num').textContent = `${r.xp} XP`;
    $('.mu-xp__bar').setAttribute('aria-valuenow', String(pct));
    $('.mu-xp__bar').setAttribute('aria-label', r.next ? `Progress to ${r.next.name}` : 'Top rank reached');
    $('.mu-xp__bar > span').style.setProperty('--p', String(r.progress));
    $('.mu-xp__next').textContent = r.next ? `${r.next.xp - r.xp} XP to ${r.next.name}` : 'Top rank';
    const c = A.counts();
    const link = $('.mu-xp__plaques');
    link.replaceChildren(A.miniPlaque({ def: A.DEFS.find((d) => d.id === 'rising'), earned: c.earned > 0, tier: c.earned ? 3 : 0, shown: c.earned ? 3 : 0 }), document.createTextNode(`${c.earned} plaques`));
    link.setAttribute('aria-label', `${c.earned} of ${c.total} plaques earned. Open the Plaque Hall.`);

    if (r.xp > lastXp) pop(r.xp - lastXp);
    if (r.name !== lastRank && r.xp > lastXp) ceremony(r.name);
    lastXp = r.xp; lastRank = r.name;
  }

  function pop(n) {
    const p = document.createElement('span');
    p.className = 'mu-xp__pop';
    p.setAttribute('aria-hidden', 'true');
    p.textContent = `+${n} XP`;
    el.append(p);
    live.textContent = `Plus ${n} XP.`;
    setTimeout(() => p.remove(), 2200);
  }

  function ceremony(name) {
    const wrap = document.createElement('div');
    wrap.className = 'mu-levelup';
    wrap.setAttribute('role', 'status');
    wrap.innerHTML = '<div class="mu-levelup__plate"><span class="mu-levelup__kicker">You are now a</span><strong class="mu-levelup__name"></strong></div>';
    wrap.querySelector('.mu-levelup__name').textContent = name;
    document.body.append(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('is-in')));
    setTimeout(() => { wrap.classList.remove('is-in'); setTimeout(() => wrap.remove(), 500); }, calm() ? 2200 : 3000);
  }

  render();
  P.onChange(render);
  A.onChange(render);
  window.addEventListener('glassbox:achievement', render);
  return { render, el };
}
