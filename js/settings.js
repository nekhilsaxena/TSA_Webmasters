// Site-wide settings: one localStorage key, applied to <html> as attributes and CSS variables.
// shell.js imports this first and calls apply(), so every page (the 3D museum too) gets them.
//   import * as S from './settings.js';
//   S.get('font')  S.set('size', 130)  S.all()  S.reset()  S.apply()
//   window.addEventListener('glassbox:settings', (e) => e.detail /* { key, value, all } */);
// Low performance mode (`performance`) is one switch over three others: while it is on, get() reports
// quality 'low', motionBlur false and animations false, and the visitor's own choices stay stored
// underneath, so turning it off brings them back. S.stored(key) reads those choices.
const KEY = 'glassbox.settings';
const CALM_KEY = 'glassbox.calm'; // Calm mode keeps its own key so older code keeps working
const root = document.documentElement;

export const DEFAULTS = Object.freeze({
  font: 'default',        // 'default' | 'lexend' | 'atkinson' | 'opendyslexic'
  size: 100,              // 90 | 100 | 115 | 130 | 150 (percent of the root font size)
  spacing: 'normal',      // 'normal' | 'relaxed'
  contrast: false,        // high contrast: stronger text and borders, solid panels
  cbWings: false,         // color-blind friendly wings: patterns, labels, tuned palette
  ruler: false,           // reading ruler band
  underlineLinks: false,
  calm: false,            // mirrors localStorage 'glassbox.calm'
  animations: true,       // punch thud, card flip, small UI animations
  motionBlur: true,       // 3D museum motion blur
  sound: true,            // sound effects (the Black Box clunk)
  voice: '',              // SpeechSynthesisVoice.voiceURI, '' = browser default
  rate: 1,                // read-aloud speed, 0.75 to 1.5
  quality: 'auto',        // 3D museum: 'auto' | 'high' | 'low'
  performance: false,     // [perf] low performance mode: forces quality low, motion blur and animations off
  no3d: false,            // always open the museum without 3D (index.html -> classic.html)
  bossTimer: true,        // Freeplay: 20-second timer in the Boss round
});

export const OPTIONS = Object.freeze({
  font: ['default', 'lexend', 'atkinson', 'opendyslexic'],
  size: [90, 100, 115, 130, 150],
  spacing: ['normal', 'relaxed'],
  quality: ['auto', 'high', 'low'],
});

const FONT_CSS = {
  lexend: 'https://fonts.googleapis.com/css2?family=Lexend:wght@300..900&display=swap',
  atkinson: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&display=swap',
};

let memory = null;   // used when localStorage is blocked
let preview = {};    // ?preview=font:opendyslexic,size:130 overrides, never saved
let memoryCalm = null;

/* ---------- Storage ---------- */
/** Keep a stored value only if it is valid: one of OPTIONS, a real boolean, or in range. */
function clean(key, value) {
  const d = DEFAULTS[key];
  if (d === undefined) return undefined;
  if (OPTIONS[key]) {
    const v = typeof d === 'number' ? Number(value) : String(value);
    return OPTIONS[key].includes(v) ? v : d;
  }
  if (typeof d === 'boolean') return value === true || value === 'true' || value === '1' || value === 'on';
  if (key === 'rate') { const n = Number(value); return Number.isFinite(n) ? Math.min(1.5, Math.max(0.75, n)) : d; }
  return String(value ?? d);
}

/** [perf] What low performance mode forces while it is on. */
export const PERF_FORCES = Object.freeze({ quality: 'low', motionBlur: false, animations: false });

/** What is on disk, with Calm and any ?preview= override on top, before low performance mode has its say. */
function loadStored() {
  let saved = memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {}
  const out = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (saved && k in saved) out[k] = clean(k, saved[k]);
  out.calm = readCalm();
  for (const [k, v] of Object.entries(preview)) out[k] = v;
  return out;
}
/** The settings in force: the stored ones, with low performance mode's overrides on top. */
function load() {
  const out = loadStored();
  if (out.performance) Object.assign(out, PERF_FORCES); // [perf]
  return out;
}

/** Save everything but Calm, which keeps its own key so older code still works. */
function store(s) {
  const { calm, ...rest } = s;
  memory = rest;
  try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch {}
}

/** Calm mode reads and writes '1' or '0' under its own key, the same key the 3D HUD uses. */
function readCalm() {
  try {
    const v = localStorage.getItem(CALM_KEY);
    if (v != null) return v === '1';
  } catch {}
  return memoryCalm ?? false;
}
function writeCalm(on) {
  memoryCalm = on;
  try { localStorage.setItem(CALM_KEY, on ? '1' : '0'); } catch {}
}

/* ---------- Public API ---------- */
export const get = (key) => load()[key];
export const all = () => load();
/** The visitor's own choice for a key, ignoring low performance mode (Settings shows it greyed out). */
export const stored = (key) => loadStored()[key];

/* ---------- [perf] Which 3D tier runs, for labels (lighting.js has the same rule plus ?quality=) ---------- */
/** Phones, small touch screens and low-memory devices get the low tier when quality is 'auto'. */
export function weakDevice() {
  try {
    const mem = navigator.deviceMemory;
    if (mem && mem <= 4) return true;
    const ua = navigator.userAgent || '';
    const mobileUA = navigator.userAgentData?.mobile || /Android|iPhone|iPod|Mobile|Silk|Kindle/i.test(ua);
    const touch = (navigator.maxTouchPoints || 0) > 1 || matchMedia('(pointer: coarse)').matches;
    const small = Math.min(screen.width || 9999, screen.height || 9999) < 600;
    return (touch && mobileUA) || (touch && small);
  } catch { return false; }
}
/** 'performance' | 'low' | 'auto-low' | 'auto' | 'high', with a short sentence-case label. */
export function museumTier() {
  const s = load();
  if (s.performance) return { key: 'performance', label: 'Low performance mode' };
  if (s.quality === 'high') return { key: 'high', label: 'High quality' };
  if (s.quality === 'low') return { key: 'low', label: 'Low quality' };
  return weakDevice() ? { key: 'auto-low', label: 'Auto, running at low quality on this device' } : { key: 'auto', label: 'Auto quality' };
}

/** Save one setting, apply it to the page, then tell listeners through glassbox:settings. */
export function set(key, value) {
  if (!(key in DEFAULTS)) return;
  const v = clean(key, value);
  delete preview[key];
  if (key === 'calm') writeCalm(v);
  else store({ ...loadStored(), [key]: v });
  apply();
  emit(key, v);
}

/** Back to the defaults, Calm included. */
export function reset() {
  preview = {};
  store({ ...DEFAULTS });
  writeCalm(false);
  apply();
  emit(null, null);
}

function emit(key, value) {
  window.dispatchEvent(new CustomEvent('glassbox:settings', { detail: { key, value, all: load() } }));
}

/* ---------- Applying ---------- */
function attr(name, value) {
  if (value === null || value === false) root.removeAttribute(name);
  else root.setAttribute(name, value === true ? '' : value);
}

function addLink(id, href) {
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}

let lastCalm = root.hasAttribute('data-calm');
export function apply() {
  const s = load();
  addLink('gb-settings-css', new URL('../css/settings.css', import.meta.url).href);
  if (FONT_CSS[s.font]) addLink(`gb-font-${s.font}`, FONT_CSS[s.font]);

  attr('data-font', s.font === 'default' ? null : s.font);
  attr('data-text-size', s.size === 100 ? null : String(s.size));
  root.style.setProperty('--text-scale', String(s.size / 100));
  attr('data-spacing', s.spacing === 'relaxed' ? 'relaxed' : null);
  attr('data-contrast', s.contrast ? 'high' : null);
  attr('data-cb-wings', s.cbWings);
  attr('data-ruler', s.ruler);
  attr('data-underline-links', s.underlineLinks);
  attr('data-animations', s.animations ? null : 'off');
  attr('data-motion-blur', s.motionBlur ? null : 'off');
  attr('data-sound', s.sound ? null : 'off');
  attr('data-quality', s.quality);
  attr('data-performance', s.performance ? 'on' : null); // [perf]

  attr('data-calm', s.calm);
  lastCalm = s.calm;
  document.querySelectorAll('[data-tool="calm"], [data-hud="calm"]').forEach((b) => b.setAttribute('aria-pressed', String(s.calm)));

  ruler(s.ruler);
}

/* ---------- Reading ruler ---------- */
let rulerEl = null;
function moveRuler(y) {
  if (rulerEl) rulerEl.style.transform = `translateY(${Math.round(y - rulerEl.offsetHeight / 2)}px)`;
}
const onPointer = (e) => moveRuler(e.clientY);
const onFocus = (e) => {
  const r = e.target?.getBoundingClientRect?.();
  if (r && r.height) moveRuler(r.top + Math.min(r.height, 80) / 2);
};
function ruler(on) {
  if (on && !rulerEl && document.body) {
    rulerEl = document.createElement('div');
    rulerEl.className = 'gb-ruler';
    rulerEl.setAttribute('aria-hidden', 'true');
    document.body.append(rulerEl);
    moveRuler(window.innerHeight / 3);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('focusin', onFocus);
  } else if (!on && rulerEl) {
    rulerEl.remove();
    rulerEl = null;
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('focusin', onFocus);
  }
}

/* ---------- Debug preview: ?preview=font:opendyslexic,size:130,contrast:1 ---------- */
try {
  const p = new URLSearchParams(location.search).get('preview');
  if (p) {
    for (const pair of p.split(',')) {
      const [k, v] = pair.split(':');
      if (k in DEFAULTS && k !== 'calm') preview[k] = clean(k, v);
    }
  }
} catch {}

/* ---------- Keep Calm mode in step with the shell and museum buttons ---------- */
// Those buttons toggle html[data-calm] and write glassbox.calm themselves; announce it here.
new MutationObserver(() => {
  const on = root.hasAttribute('data-calm');
  if (on === lastCalm) return;
  lastCalm = on;
  memoryCalm = on;
  emit('calm', on);
}).observe(root, { attributes: true, attributeFilter: ['data-calm'] });

// Other tabs: pick up changes made on the Settings page elsewhere.
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === CALM_KEY) { apply(); emit(null, null); }
});

/* ---------- Always open the museum without 3D ---------- */
// Module scripts run after parsing, so the 3D page's canvas is already in the DOM.
export function redirectIfNo3D() {
  if (!get('no3d')) return;
  if (!document.querySelector('[data-hud="canvas"]')) return;
  if (new URLSearchParams(location.search).get('view') === '3d') return;
  location.replace('classic.html' + location.hash);
}
