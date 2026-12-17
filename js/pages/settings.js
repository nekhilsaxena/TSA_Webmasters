// Settings page: native controls bound to js/settings.js, plus save codes and data tools.
import { h, speak, toast, getJSON } from '../shell.js';
import * as S from '../settings.js';
import * as P from '../progress.js';
import * as A from '../achievements.js';
import { resetMastery } from '../learn/mastery.js';
import { currentTrip, leaveTrip } from '../supabase.js';

const form = document.getElementById('set-form');
const status = document.getElementById('set-status');
const rateOut = document.getElementById('set-rate-out');
const voiceSel = document.getElementById('set-voice');

const FONT_NAMES = { default: 'Default font', lexend: 'Lexend', atkinson: 'Atkinson Hyperlegible', opendyslexic: 'OpenDyslexic' };
const NAMES = {
  contrast: 'High contrast', cbWings: 'Color-blind friendly wings', ruler: 'Reading ruler',
  underlineLinks: 'Underlined links', calm: 'Calm mode', animations: 'Animations',
  motionBlur: 'Motion blur in the museum', sound: 'Sound effects', no3d: 'Museum without 3D',
  bossTimer: 'Boss round timer', performance: 'Low performance mode',
};
const PERF_KEYS = Object.keys(S.PERF_FORCES); // [perf] quality, motionBlur, animations

function announce(msg) {
  status.textContent = '';
  requestAnimationFrame(() => { status.textContent = msg; });
}

function describe(key, v) {
  if (key === 'font') return `Reading font: ${FONT_NAMES[v]}.`;
  if (key === 'size') return `Text size ${v}%.`;
  if (key === 'spacing') return `${v === 'relaxed' ? 'Relaxed' : 'Normal'} spacing.`;
  if (key === 'quality') return `3D quality: ${v[0].toUpperCase()}${v.slice(1)}.`;
  if (key === 'rate') return `Reading speed ${v}×.`;
  if (key === 'voice') return `Voice: ${voiceSel.selectedOptions[0]?.textContent || 'browser default'}.`;
  if (key === 'performance') return v ? 'Low performance mode on. Quality is low, and motion blur and animations are off.' : `Low performance mode off. ${S.museumTier().label}.`;
  if (key in NAMES) return `${NAMES[key]} ${v ? 'on' : 'off'}.`;
  return 'Saved.';
}

/* ---------- Show the stored values ---------- */
function sync() {
  const s = S.all();
  for (const el of form.elements) {
    if (!el.name || !(el.name in s)) continue;
    const v = s[el.name];
    if (el.type === 'radio') el.checked = String(v) === el.value;
    else if (el.type === 'checkbox') el.checked = !!v;
    else if (el !== document.activeElement || el.type !== 'range') el.value = String(v);
  }
  rateOut.textContent = `${+Number(s.rate).toFixed(2)}×`;
  // [perf] While low performance mode is on, the three settings it forces are shown greyed out
  for (const el of form.elements) if (PERF_KEYS.includes(el.name)) el.disabled = s.performance;
  document.querySelectorAll('[data-perf-note]').forEach((el) => { el.hidden = !s.performance; });
  const t = S.museumTier();
  document.querySelectorAll('[data-perf="tier"]').forEach((el) => { el.textContent = t.label; });
  document.querySelectorAll('[data-perf-state]').forEach((el) => { el.dataset.perfState = s.performance ? 'on' : 'off'; });
}

form.addEventListener('change', (e) => {
  const el = e.target;
  if (!el.name || !(el.name in S.DEFAULTS)) return;
  const v = el.type === 'checkbox' ? el.checked : el.value;
  S.set(el.name, v);
  announce(describe(el.name, S.get(el.name)));
});
form.addEventListener('input', (e) => {
  if (e.target.name === 'rate') rateOut.textContent = `${+Number(e.target.value).toFixed(2)}×`;
});
form.addEventListener('submit', (e) => e.preventDefault());
window.addEventListener('glassbox:settings', sync);
sync();

/* ---------- Plaques: visitor name ---------- */
const visitorName = document.getElementById('set-visitor-name');
if (visitorName) {
  visitorName.value = A.name();
  visitorName.addEventListener('input', () => A.setName(visitorName.value));
  visitorName.addEventListener('change', () => announce(A.name() ? `Plaques will read ${A.name()}.` : 'Name removed from your plaques.'));
  const c = A.counts();
  document.getElementById('set-plaque-count').textContent = `${c.earned} of ${c.total} plaques earned`;
}

/* ---------- Voices ---------- */
const hasSpeech = 'speechSynthesis' in window;
document.querySelectorAll('[data-needs-speech]').forEach((el) => { el.hidden = !hasSpeech; });
document.querySelectorAll('[data-no-speech]').forEach((el) => { el.hidden = hasSpeech; });

function fillVoices() {
  if (!hasSpeech) return;
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return;
  const lang = (document.documentElement.lang || 'en').slice(0, 2);
  const sorted = [...voices].sort((a, b) => {
    const am = a.lang.startsWith(lang) ? 0 : 1, bm = b.lang.startsWith(lang) ? 0 : 1;
    return am - bm || a.name.localeCompare(b.name);
  });
  voiceSel.replaceChildren(h('option', { value: '' }, 'Browser default'),
    ...sorted.map((v) => h('option', { value: v.voiceURI }, `${v.name} (${v.lang})`)));
  voiceSel.value = S.get('voice');
  if (voiceSel.value !== S.get('voice')) voiceSel.value = '';
}
if (hasSpeech) {
  fillVoices();
  speechSynthesis.addEventListener?.('voiceschanged', fillVoices);
}

/* ---------- Buttons ---------- */
const code = document.getElementById('set-code');
const leaveBtn = document.querySelector('[data-action="leave-trip"]');

const trip = currentTrip();
if (trip) {
  leaveBtn.hidden = false;
  leaveBtn.textContent = `Leave field trip${trip.name ? `: ${trip.name}` : ''}`;
}

const actions = {
  'reset-settings'() {
    S.reset();
    announce('Settings reset to the defaults.');
    toast('Settings reset.');
  },
  'try-voice'() {
    speak('Welcome to Glassbox. This is how wall text will sound.');
  },
  async 'make-code'() {
    try {
      code.value = await P.exportCode();
      code.focus();
      code.select();
      try { await navigator.clipboard.writeText(code.value); announce('Save code made and copied.'); }
      catch { announce('Save code made. Copy it from the box.'); }
    } catch {
      announce("The save code couldn't be made in this browser.");
    }
  },
  async 'load-code'() {
    if (!code.value.trim()) { announce('Paste a save code in the box first.'); code.focus(); return; }
    try {
      await P.importCode(code.value);
      announce('Save code loaded. Your progress is back.');
      toast('Progress loaded.');
    } catch {
      announce("That isn't a Glassbox save code. Check that you copied all of it.");
    }
  },
  'clear-progress'() {
    if (!confirm('Clear your progress? Rooms, cards, latches, notes and Freeplay mastery in this browser will be erased. Make a save code first if you want to keep them.')) return;
    P.reset();
    resetMastery();
    announce('Your progress is cleared.');
    toast('Progress cleared.');
  },
  'shut-latches'() {
    P.shutLatches();
    announce('All three latches are shut.');
    toast('Latches shut. Their scenes will play again.');
  },
  'leave-trip'() {
    if (!confirm('Leave this field trip? Your progress stays in this browser, but your teacher will stop seeing updates.')) return;
    try { leaveTrip(); } catch {}
    leaveBtn.hidden = true;
    announce('You left the field trip.');
  },
};

/* ---------- Showing a judge: open a latch the way its escape room does ---------- */
const latchList = document.getElementById('set-latches');
let wings = [];
function paintLatches() {
  const open = P.latches();
  latchList.replaceChildren(...wings.map((w) => {
    const isOpen = open.includes(w.n);
    // The museum opens the escape room already solved, over the rotunda; without 3D, its room page does
    const href = S.get('no3d') ? `room.html?id=${w.escape.id}&solved=1` : `index.html?latch=${w.n}`;
    return h('li', { class: 'set-latch', 'data-wing': w.n, 'data-open': isOpen ? '' : null },
      h('span', { class: 'set-latch__name' }, `Wing ${w.numeral} latch`),
      h('span', { class: 'set-latch__room' }, w.escape.title),
      h('span', { class: 'set-latch__state' }, isOpen ? 'Open' : 'Shut'),
      isOpen ? null : h('a', { class: 'btn btn--wing btn--small', href, onclick: () => finishWing(w.n) }, `Open latch ${w.numeral}`));
  }));
}
// Opening a latch finishes every room in its wing first (the Tool Gallery counts as Wing II's)
function finishWing(n) {
  for (const id of [...P.ROOM_IDS[n], ...(n === 2 ? ['II.T'] : [])]) if (!P.isDone(id)) P.completeRoom(id);
}
getJSON('data/museum.json').then((m) => { wings = m.wings; paintLatches(); }).catch((err) => console.error(err));
P.onChange(paintLatches);

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (btn && actions[btn.dataset.action]) actions[btn.dataset.action]();
});
