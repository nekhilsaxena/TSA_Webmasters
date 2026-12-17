// The only file that talks to the backend. Used by field trip pages only.
// If Supabase can't be reached, callers get an Error with .offline = true and show a notice;
// the rest of the museum never depends on this file.
import * as P from './progress.js';

const SUPABASE_URL = 'https://yjojqvlwtckqntidtwni.supabase.co';
const SUPABASE_KEY = 'sb_publishable_jjtBp4634Uf46M2ZWCcCpg_zzYaLQOT'; // publishable key: safe in the browser, access is limited by row-level security
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm';
const TRIP_KEY = 'glassbox.trip';

// Ten seconds: enough for a school network, short enough to show a notice.
const TIMEOUT_MS = 10000;
/** Reject if the backend doesn't answer in time, so pages show a notice instead of hanging. */
function withTimeout(promise) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

let clientPromise;
export function client() {
  clientPromise ??= withTimeout(import(LIB))
    .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, detectSessionInUrl: true } }))
    .catch((err) => { clientPromise = null; throw offline(err); });
  return clientPromise;
}

// One error shape for a backend that cannot be reached, marked with .offline.
function offline(err) {
  const e = new Error("The field trip service can't be reached right now. The museum still works; try the trip again in a minute.");
  e.offline = true;
  e.cause = err;
  return e;
}

/** Run a Supabase call and turn its { data, error } into a value or a readable Error. */
async function run(fn) {
  const sb = await client();
  let res;
  try { res = await withTimeout(fn(sb)); } catch (err) { throw offline(err); }
  if (res?.error) {
    if (res.error.code === 'PGRST205') throw new Error("Field trips aren't set up on the server yet. The museum itself works; try again later.");
    const msg = res.error.message || 'Something went wrong.';
    throw new Error(/fetch|network/i.test(msg) ? offline(res.error).message : msg);
  }
  return res?.data;
}

/* ---------- Students ---------- */

// The trip this browser joined, kept in local storage.
export function currentTrip() {
  try { return JSON.parse(localStorage.getItem(TRIP_KEY) || 'null'); } catch { return null; }
}

export async function joinTrip(code, nickname) {
  const sb = await client();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    const { error } = await sb.auth.signInAnonymously();
    if (error) throw new Error(error.message);
  }
  const rows = await run((c) => c.rpc('join_trip', { p_code: code, p_nickname: nickname }));
  const t = rows?.[0];
  if (!t) throw new Error('No trip has that code. Check it with your teacher.');
  const trip = { id: t.trip_id, name: t.trip_name, route: t.route, rules: t.house_rules, visitorId: t.visitor_id, nickname: t.nickname };
  localStorage.setItem(TRIP_KEY, JSON.stringify(trip));
  await syncProgress();
  return trip;
}

// Forget the trip but keep the visitor's progress.
export function leaveTrip() {
  localStorage.removeItem(TRIP_KEY);
}

/** Push this browser's progress to the student's own row. Quiet on failure; it retries next save. */
export async function syncProgress() {
  const trip = currentTrip();
  if (!trip) return;
  const s = P.state();
  const progress = { rooms: Object.keys(s.rooms).filter((id) => s.rooms[id].done), xp: s.xp, latches: s.latches, stuck: stuckRooms(s) };
  try {
    await run((c) => c.from('visitors').update({ progress, updated_at: new Date().toISOString() }).eq('id', trip.visitorId));
  } catch (err) {
    console.warn('Trip sync will retry later:', err.message);
  }
}

// A room counts as "stuck" when the visitor got its check question wrong.
function stuckRooms(s) {
  return Object.entries(s.rooms).filter(([, r]) => r.done && r.check === false).map(([id]) => id);
}

/** Called by shell.js on pages where a trip is active: keep the teacher's grid up to date. */
export function startAutoSync() {
  let timer;
  P.onChange(() => { clearTimeout(timer); timer = setTimeout(syncProgress, 800); });
}

/* ---------- Teachers ---------- */

// A teacher's sign-in, or null for a student or anonymous session.
export async function teacherSession() {
  const sb = await client();
  const { data: { session } } = await sb.auth.getSession();
  if (!session || session.user.is_anonymous) return null;
  return session;
}

export async function sendTeacherLink(email) {
  const redirect = new URL('trip.html', location.href).href;
  return run((c) => c.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect, shouldCreateUser: true } }));
}

export async function signOut() {
  const sb = await client();
  await sb.auth.signOut();
}

export const myTrips = () => run((c) => c.from('trips').select('*').eq('is_demo', false).order('created_at', { ascending: false }));
export const demoTrip = () => run((c) => c.from('trips').select('*').eq('is_demo', true).limit(1).maybeSingle());
export const createTrip = (name, route, rules) => run((c) => c.from('trips').insert({ name, route, house_rules: rules }).select().single());
export const updateTrip = (id, patch) => run((c) => c.from('trips').update(patch).eq('id', id).select().single());
export const deleteTrip = (id) => run((c) => c.from('trips').delete().eq('id', id));
export const roster = (tripId) => run((c) => c.from('visitors').select('id, nickname, progress, updated_at').eq('trip_id', tripId).order('nickname'));
export const removeVisitor = (id) => run((c) => c.from('visitors').delete().eq('id', id));

/* ---------- Class leaderboard and class goal ---------- */
/** Nicknames, XP and rooms for one trip, highest first. Students on the trip, its teacher, or anyone for the demo. */
export const board = (tripId) => run((c) => c.rpc('trip_board', { p_trip: tripId }));
/** { total, goal, visitors }: rooms finished by the whole class, against the trip's target. */
export async function classGoal(tripId) {
  const rows = await run((c) => c.rpc('trip_goal', { p_trip: tripId }));
  return rows?.[0] || { total: 0, goal: 50, visitors: 0 };
}
/** A student can hide their own row from the class board. */
export const setShowOnBoard = (visitorId, show) => run((c) => c.from('visitors').update({ show_on_board: !!show }).eq('id', visitorId));
export const exhibits = (tripId) => run((c) => c.from('exhibits').select('id, title, data, approved, created_at, visitors(nickname)').eq('trip_id', tripId).order('created_at', { ascending: false }));
/** A student's own exhibit for their trip; the teacher approves it before classmates see it. */
export function createExhibit(title, data) {
  const trip = currentTrip();
  if (!trip) throw new Error('Join a trip first.');
  return run((c) => c.from('exhibits').insert({ trip_id: trip.id, visitor_id: trip.visitorId, title, data }).select().single());
}
export const reviewExhibit = (id, approved) => run((c) => c.from('exhibits').update({ approved }).eq('id', id));

/** Live roster updates: calls onChange whenever a student's row changes. Returns an unsubscribe function. */
export async function watchRoster(tripId, onChange) {
  const sb = await client();
  const ch = sb.channel(`trip-${tripId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'visitors', filter: `trip_id=eq.${tripId}` }, onChange)
    .subscribe();
  return () => sb.removeChannel(ch);
}

/* ---------- Uploads: <trip id>/<file name>, 5 MB max ---------- */

export async function upload(tripId, file) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Files can be up to 5 MB.');
  const safe = file.name.replace(/[^\w.-]+/g, '-').slice(-80);
  return run((c) => c.storage.from('uploads').upload(`${tripId}/${Date.now()}-${safe}`, file, { upsert: false }));
}
export const listUploads = (tripId) => run((c) => c.storage.from('uploads').list(tripId, { sortBy: { column: 'created_at', order: 'desc' } }));
export async function uploadUrl(tripId, name) {
  const d = await run((c) => c.storage.from('uploads').createSignedUrl(`${tripId}/${name}`, 3600));
  return d.signedUrl;
}
