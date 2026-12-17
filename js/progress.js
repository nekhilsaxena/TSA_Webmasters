// save the whole visit in this browser so solo visits work offline
const KEY = 'glassbox.v1';
const CURATOR_KEY = 'glassbox.curator';

export const ROOM_IDS = {
  1: ['I.1', 'I.2', 'I.3', 'I.4', 'I.5', 'I.6'],
  2: ['II.1', 'II.2', 'II.3', 'II.4', 'II.5', 'II.6'],
  3: ['III.1', 'III.2', 'III.3', 'III.4', 'III.5', 'III.6'],
  4: ['L.1', 'L.2', 'L.3', 'L.4', 'L.5'], // the Lab is extra credit
  5: ['W.1', 'W.2', 'W.3', 'W.4', 'W.5', 'W.6'], // the Workshop is optional too
};
export const ESCAPE_IDS = { 1: 'I.E', 2: 'II.E', 3: 'III.E' };
export const ALL_ROOMS = [...ROOM_IDS[1], ...ROOM_IDS[2], ...ROOM_IDS[3]];

const RANKS = [
  { name: 'Visitor', xp: 0 },
  { name: 'Regular', xp: 150 },
  { name: 'Docent', xp: 450 },
  { name: 'Curator', xp: 900 },
  { name: 'Director', xp: 1500 },
];

const XP = { room: 50, predict: 10, check: 20, escape: 100 };
// cap practice XP so new rooms still matter
export const PRACTICE_CAP = 100;
// give the Menagerie a separate limit since you can keep playing forever
export const MENAGERIE_CAP = 100;
const CAPS = { practice: PRACTICE_CAP, menagerie: MENAGERIE_CAP };
// how many rooms unlock the escape
export const ESCAPE_NEEDS = 4;

const empty = () => ({ rooms: {}, cards: [], xp: 0, notes: [], latches: [], practice: { day: '', xp: 0 }, created: Date.now() });
const listeners = new Set();
let memory = null; // keep a copy in memory if saving is blocked

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...empty(), ...JSON.parse(raw) };
  } catch {}
  return memory ?? empty();
}

function save(s) {
  memory = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  listeners.forEach((fn) => { try { fn(s); } catch {} });
}

// ?key=curator starts the judges' view and ?key=off ends it
try {
  const k = new URLSearchParams(location.search).get('key');
  if (k === 'curator') localStorage.setItem(CURATOR_KEY, '1');
  if (k === 'off') localStorage.removeItem(CURATOR_KEY);
} catch {}

export function isCurator() {
  try { return localStorage.getItem(CURATOR_KEY) === '1'; } catch { return false; }
}

export function state() {
  const s = load();
  if (!isCurator()) return s;
  // show a full passport without overwriting any real work
  const rooms = { ...s.rooms };
  for (const id of [...ALL_ROOMS, ...Object.values(ESCAPE_IDS)]) rooms[id] ??= { done: true, predict: true, check: true, at: Date.now() };
  return {
    ...s,
    rooms,
    cards: [...new Set([...s.cards, ...ALL_ROOMS, ...Object.values(ESCAPE_IDS)])],
    latches: [1, 2, 3],
    xp: Math.max(s.xp, RANKS[RANKS.length - 1].xp),
  };
}

export const isDone = (id) => !!state().rooms[id]?.done;

/** pay once and keep the first attempt on replays */
export function completeRoom(id, { predictCorrect = false, checkCorrect = false } = {}) {
  const s = load();
  const prev = s.rooms[id];
  const firstTime = !prev?.done;
  let xp = 0;
  if (firstTime) {
    xp = XP.room + (predictCorrect ? XP.predict : 0) + (checkCorrect ? XP.check : 0);
    s.xp += xp;
  }
  s.rooms[id] = { done: true, predict: prev?.predict ?? predictCorrect, check: prev?.check ?? checkCorrect, at: prev?.at ?? Date.now() };
  save(s);
  return { xp, total: s.xp, firstTime };
}

/** one latch and one XP payout per escape */
export function completeEscape(wing) {
  const s = load();
  const id = ESCAPE_IDS[wing];
  const firstTime = !s.latches.includes(wing);
  if (firstTime) {
    s.latches.push(wing);
    s.latches.sort();
    s.xp += XP.escape;
  }
  s.rooms[id] = { done: true, at: s.rooms[id]?.at ?? Date.now() };
  save(s);
  return { xp: firstTime ? XP.escape : 0, total: s.xp, firstTime };
}

export const latches = () => state().latches;

/** take back the escape XP too so a demo can't pay twice */
export function shutLatches() {
  const s = load();
  for (const w of s.latches) { s.xp = Math.max(0, s.xp - XP.escape); delete s.rooms[ESCAPE_IDS[w]]; }
  s.latches = [];
  save(s);
  try { localStorage.setItem('glassbox.latchSeen', '[]'); localStorage.setItem('glassbox.boxSeen', '0'); } catch {}
}

const today = () => new Date().toLocaleDateString('en-CA'); // use today's local date as YYYY-MM-DD

/** check today's XP and how much you can still earn in Freeplay or the Menagerie */
export function practiceToday(kind = 'practice') {
  const p = load()[kind];
  const used = p?.day === today() ? p.xp : 0;
  return { used, left: Math.max(0, CAPS[kind] - used), cap: CAPS[kind] };
}

/** only add what still fits under this game's daily limit and return the actual gain */
export function addPracticeXp(n, kind = 'practice') {
  const want = Math.max(0, Math.round(Number(n) || 0));
  const gained = Math.min(want, practiceToday(kind).left);
  if (!gained) return 0;
  const s = load();
  const used = s[kind]?.day === today() ? s[kind].xp : 0;
  s[kind] = { day: today(), xp: used + gained };
  s.xp += gained;
  save(s);
  return gained;
}

/** how close is this wing to opening its escape? */
export function escapeOpen(wing) {
  return isCurator() || punches(wing).length >= ESCAPE_NEEDS;
}

/** each plaque pays out once */
export function addXp(n) {
  const amount = Math.max(0, Math.round(Number(n) || 0));
  if (!amount) return state().xp;
  const s = load();
  s.xp += amount;
  save(s);
  return s.xp;
}

/** true means we just added a new card */
export function earnCard(roomId) {
  const s = load();
  if (!s.cards.includes(roomId)) { s.cards.push(roomId); save(s); return true; }
  return false;
}
export const cards = () => state().cards;

/** trim the note and keep the first 400 characters */
export function addNote(text) {
  const t = String(text || '').trim();
  if (!t) return;
  const s = load();
  s.notes.push({ text: t.slice(0, 400), at: Date.now() });
  save(s);
}
export const notes = () => state().notes;
/** use each room's finish time to plan reviews */
export const finishedAt = () => Object.fromEntries(Object.entries(state().rooms).filter(([, r]) => r.done).map(([id, r]) => [id, r.at || 0]));

/** where you are between this rank and the next */
export function rank() {
  const xp = state().xp;
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1] || null;
  const progress = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { name: cur.name, xp, next, progress };
}
export const RANK_LIST = RANKS;

export const punches = (wing) => ROOM_IDS[wing].filter((id) => isDone(id));

/** wipe everything saved for this visitor (all glassbox.* keys) and reload so no page keeps old state in memory.
 *  Kept: display settings and the field trip, which have their own buttons. */
export function reset() {
  const keep = ['glassbox.settings', 'glassbox.calm', 'glassbox.trip'];
  memory = null;
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('glassbox.') && !keep.includes(k)).forEach((k) => localStorage.removeItem(k));
    Object.keys(sessionStorage).filter((k) => k.startsWith('glassbox.')).forEach((k) => sessionStorage.removeItem(k));
  } catch {}
  location.replace(location.pathname); // drops ?key=curator too
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/* pack a visit into a short save code */
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (str) => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const KNOWN = new Set([...ALL_ROOMS, ...ROOM_IDS[4], ...ROOM_IDS[5], ...Object.values(ESCAPE_IDS), 'II.T']);
// FNV-1a catches typos here, it can't prove who made a save
const fnv = (str) => { let x = 0x811c9dc5; for (let i = 0; i < str.length; i++) x = Math.imul(x ^ str.charCodeAt(i), 0x01000193) >>> 0; return x.toString(36); };
const payload = (d) => JSON.stringify([d.r, d.c, d.x, d.l, d.n]);

/** allow for all rooms, plaques and a year's worth of practice */
function maxXp(d) {
  const rooms = d.r.filter((id) => !/\.E$/.test(id)).length * (XP.room + XP.predict + XP.check);
  return rooms + d.l.length * XP.escape + 29 * 4 * 50 + 365 * (PRACTICE_CAP + MENAGERIE_CAP);
}

export async function exportCode() {
  const s = load();
  const d = { r: Object.keys(s.rooms).filter((k) => s.rooms[k].done), c: s.cards, x: s.xp, l: s.latches, n: s.notes.map((n) => n.text) };
  const compact = JSON.stringify({ ...d, k: fnv(payload(d)) });
  const bytes = new TextEncoder().encode(compact);
  if ('CompressionStream' in window) return 'G1' + b64url(await pipe(bytes, new CompressionStream('deflate-raw')));
  return 'G0' + b64url(bytes);
}

export async function importCode(code) {
  const c = String(code || '').trim();
  const body = c.slice(2);
  let bytes = unb64url(body);
  if (c.startsWith('G1')) bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  else if (!c.startsWith('G0')) throw new Error("That isn't a Glassbox save code.");
  const raw = JSON.parse(new TextDecoder().decode(bytes));
  const d = { r: raw.r || [], c: raw.c || [], x: Number(raw.x) || 0, l: raw.l || [], n: raw.n || [] };
  if (raw.k != null && raw.k !== fnv(payload(d))) throw new Error('This save code was changed or cut short.');
  const s = empty();
  for (const id of d.r) if (KNOWN.has(id)) s.rooms[id] = { done: true, at: Date.now() };
  s.cards = d.c.filter((id) => KNOWN.has(id));
  s.latches = d.l.filter((n) => [1, 2, 3].includes(n) && s.rooms[ESCAPE_IDS[n]]);
  s.xp = Math.max(0, Math.min(d.x, maxXp({ r: Object.keys(s.rooms), l: s.latches })));
  s.notes = d.n.map((text) => ({ text: String(text).slice(0, 400), at: Date.now() }));
  save(s);
  return s;
}
