// Checks the dig comics' rules. Run: node tools/comic-check.mjs [--self | room ids...]
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (f) => import(pathToFileURL(join(root, 'js', 'learn', 'dig', f)).href);
const R = await load('rules.js');
const P = await load('pose.js');
const S = await load('shots.js');

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

const good = { title: 'T', set: 'trench', panels: Array.from({ length: 4 }, () => ({ cast: [{ who: 'pip', mood: 'confused' }, { who: 'geode' }], say: [{ who: 'pip', text: 'Why does the rock change colour?' }] })) };
ok(R.checkComic(good).length === 0, 'a good comic passes');
ok(R.castOf(good.panels[0])[0].mark === 'left' && R.castOf(good.panels[0])[1].mark === 'right', 'two cast default to left and right');
ok(R.castOf(good.panels[0])[0].pose === 'shrug', 'pose comes from mood');
ok(R.setOf({ set: 'trench', panels: [{}, { set: 'cave' }] }, 1) === 'cave', 'a panel may override the set');
const bad = (f) => { const c = structuredClone(good); f(c); return R.checkComic(c); };
ok(bad((c) => c.panels[0].say[0].who = 'flint').some((e) => /panel 1/.test(e)), 'a speaker must be in the cast');
ok(bad((c) => c.panels[1].say[0].text = 'word '.repeat(21).trim()).length === 1, 'bubbles are 20 words or fewer');
ok(bad((c) => c.panels.length = 3).length === 1, 'at least 4 panels');
ok(bad((c) => c.panels.push({}, {}, {})).length >= 1, 'at most 6 panels');
ok(bad((c) => c.set = 'kitchen').length >= 1, 'unknown set');
ok(bad((c) => { c.panels[0].set = 'cave'; c.panels[1].set = 'camp'; }).length >= 1, 'at most two sets');
ok(bad((c) => c.panels[0].cast.push({ who: 'mica' }, { who: 'flint' })).length >= 1, 'at most three cast');
ok(bad((c) => c.panels[0].cast[0].mark = 'pool').length >= 1, 'a named mark must belong to the set');
ok(bad((c) => c.panels[0].shot = 'drone').length >= 1, 'unknown shot');
ok(bad((c) => delete c.title).length >= 1, 'a title is required');
ok(bad((c) => c.panels[0].say[0].kind = 'shout').length >= 1, 'unknown bubble kind');
ok(bad((c) => c.panels[0].say[0].text = '').length >= 1, 'empty bubble');
ok(bad((c) => c.panels[0].cast[0].mood = 'angry').length >= 1, 'unknown mood');
ok(bad((c) => c.panels[0].cast[0].pose = 'fly').length >= 1, 'unknown pose');
ok(bad((c) => delete c.panels[0].cast[0].who).length >= 1, 'cast needs who');
ok(R.checkComic({ title: 'Old', panels: [{ scene: 'classroom', cast: [{ who: 'maya', side: 'left' }] }] }).length > 0, 'an old-shape comic fails');
ok(Object.keys(P.POSE_RIG).sort().join() === [...R.POSES].sort().join(), 'a rig for every pose');
ok(P.lookFor('pip', 'proud').face === 'pip-face-proud' && typeof P.lookFor('geode', 'worried').eye === 'number', 'faces and the eye');
const g = Array.from({ length: 101 }, (_, k) => S.glideAt(k / 100));
ok(g[0] === 0 && Math.abs(g[100] - 1) < 1e-6, 'the glide runs 0 to 1');
ok(g.every((v, k) => !k || v >= g[k - 1]), 'the glide never turns back');
ok(Math.abs(S.glideAt(0.5) - 0.9) < 0.05, 'the glide is EASE.glide: most of the travel is done by halfway');

const args = process.argv.slice(2);
if (!args.includes('--self')) {
  const dir = join(root, 'data', 'learn');
  let errors = 0;
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    const id = f.slice(0, -5);
    if (args.length && !args.includes(id)) continue;
    const { comic } = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (!comic) continue;
    for (const e of R.checkComic(comic)) { console.log(`${id} ${e}`); errors++; }
  }
  if (errors) { console.log(`${errors} comic errors`); process.exit(1); }
}
console.log(`comic rules: ${checks} checks passed`);
