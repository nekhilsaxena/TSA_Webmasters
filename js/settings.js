// save preferences together and apply them to the whole page before it draws
const KEY = 'glassbox.settings';
const CALM_KEY = 'glassbox.calm'; // older pages still look for Calm here
const root = document.documentElement;

export const DEFAULTS = Object.freeze({
  font: 'default',        // pick default, lexend, atkinson or opendyslexic
  size: 100,              // text size in percent (90, 100, 115, 130 or 150)
  spacing: 'normal',      // normal spacing or a little extra room
  contrast: false,        // make borders and text stand out on solid panels
  cbWings: false,         // add labels and patterns so color isn't the only clue
  ruler: false,           // highlight the line you're reading
  underlineLinks: false,
  calm: false,            // keep this in sync with glassbox.calm
  animations: true,       // little touches like the card flip and stamp
  motionBlur: true,       // blur the scene as you move
  sound: true,            // play the clunk when the box opens
  voice: '',              // leave the voice ID blank for the browser's pick
  rate: 1,                // how fast to read (0.75 to 1.5)
  quality: 'auto',        // let the museum pick a quality level or set high or low
  performance: false,     // dial down detail and skip blur and animations
  no3d: false,            // go straight to classic.html
  bossTimer: true,        // give each Boss question 20 seconds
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

let memory = null;   // remember it for this page if storage is blocked
let preview = {};    // try ?preview=font:opendyslexic,size:130 without saving it
let memoryCalm = null;

/* remembering your choices */
/** ignore saved values we can't use */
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

/** what gets turned down to speed things up */
export const PERF_FORCES = Object.freeze({ quality: 'low', motionBlur: false, animations: false });

/** start with saved choices, then layer on Calm and the preview */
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
/** what actually runs with performance mode applied */
function load() {
  const out = loadStored();
  if (out.performance) Object.assign(out, PERF_FORCES); // apply the lighter graphics settings last so they take priority
  return out;
}

/** leave Calm in its old spot so earlier pages still find it */
function store(s) {
  const { calm, ...rest } = s;
  memory = rest;
  try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch {}
}

/** the museum buttons expect Calm as 1 or 0 */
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

/* settings the rest of the site can use */
export const get = (key) => load()[key];
export const all = () => load();
/** show the original choice even if it's greyed out */
export const stored = (key) => loadStored()[key];

/* match the quality label to lighting.js */
/** auto goes easy on phones and low-memory devices */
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
/** give the current quality level a readable name */
export function museumTier() {
  const s = load();
  if (s.performance) return { key: 'performance', label: 'Low performance mode' };
  if (s.quality === 'high') return { key: 'high', label: 'High quality' };
  if (s.quality === 'low') return { key: 'low', label: 'Low quality' };
  return weakDevice() ? { key: 'auto-low', label: 'Auto, running at low quality on this device' } : { key: 'auto', label: 'Auto quality' };
}

/** save it, show it and tell the other controls */
export function set(key, value) {
  if (!(key in DEFAULTS)) return;
  const v = clean(key, value);
  delete preview[key];
  if (key === 'calm') writeCalm(v);
  else store({ ...loadStored(), [key]: v });
  apply();
  emit(key, v);
}

/** start fresh, including Calm */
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

/* put the choices on the page */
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
  attr('data-performance', s.performance ? 'on' : null); // let the renderer know we're saving power

  attr('data-calm', s.calm);
  lastCalm = s.calm;
  document.querySelectorAll('[data-tool="calm"], [data-hud="calm"]').forEach((b) => b.setAttribute('aria-pressed', String(s.calm)));

  ruler(s.ruler);
}

/* follow the line you're reading */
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

/* try ?preview=font:opendyslexic,size:130,contrast:1 without changing your defaults */
try {
  const p = new URLSearchParams(location.search).get('preview');
  if (p) {
    for (const pair of p.split(',')) {
      const [k, v] = pair.split(':');
      if (k in DEFAULTS && k !== 'calm') preview[k] = clean(k, v);
    }
  }
} catch {}

/* keep both Calm buttons in sync */
// the buttons already saved it, we just need to tell the page
new MutationObserver(() => {
  const on = root.hasAttribute('data-calm');
  if (on === lastCalm) return;
  lastCalm = on;
  memoryCalm = on;
  emit('calm', on);
}).observe(root, { attributes: true, attributeFilter: ['data-calm'] });

// catch changes from another tab
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === CALM_KEY) { apply(); emit(null, null); }
});

/* skip 3D if that's what they picked */
// the canvas is already there by the time this runs
export function redirectIfNo3D() {
  if (!get('no3d')) return;
  if (!document.querySelector('[data-hud="canvas"]')) return;
  if (new URLSearchParams(location.search).get('view') === '3d') return;
  location.replace('classic.html' + location.hash);
}
