import { SUPABASE } from './config.js';
import { store } from './store.js';

// Leaderboard storage. If Supabase is configured the board is shared by every player;
// otherwise (or if the network call fails) scores are kept on this device.
export const MAX_NAME = 16;
const LOCAL_KEY = 'sv-scores';
const NAME_KEY = 'sv-name';
const TEAM_KEY = 'sv-team';

export const cfg = { url: (SUPABASE.url || '').replace(/\/+$/, ''), key: SUPABASE.anonKey || '' };
export const isGlobal = () => Boolean(cfg.url && cfg.key);

export function cleanName(s) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
}

// Names were saved as plain text before, so read those too.
export function savedName() {
  const v = store.get(NAME_KEY, null);
  if (typeof v === 'string') return cleanName(v);
  try {
    return cleanName(localStorage.getItem(NAME_KEY) || '');
  } catch {
    return '';
  }
}
export const savedTeam = () => cleanName(store.get(TEAM_KEY, ''));

// ---------- This device ----------
function readLocal() {
  const a = store.get(LOCAL_KEY, []);
  return Array.isArray(a) ? a : [];
}

const byScore = (a, b) => b.score - a.score || (a.t || 0) - (b.t || 0);
// A standup has its own board for its day. Its policy changes the pay, so it never mixes with normal runs.
const sameBoard = (r, day) => (r.day || null) === (day || null);

function submitLocal(entry) {
  const all = readLocal();
  const row = { ...entry, id: `l${Date.now()}${Math.random().toString(36).slice(2, 6)}`, t: Date.now() };
  all.push(row);
  all.sort(byScore);
  store.set(LOCAL_KEY, all.slice(0, 300));
  const board = all.filter((r) => sameBoard(r, entry.day));
  const at = board.findIndex((r) => r.id === row.id);
  return { source: 'local', id: row.id, rank: at + 1, total: board.length, top: board.slice(0, 10), above: board[at - 1] };
}

// ---------- Shared board (Supabase REST) ----------
async function api(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method,
    signal,
    headers: {
      apikey: cfg.key,
      // Legacy anon keys are JWTs and go in Authorization too; the newer publishable keys (sb_publishable_...) are not JWTs.
      ...(cfg.key.startsWith('eyJ') ? { Authorization: `Bearer ${cfg.key}` } : {}),
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw Object.assign(new Error(`Leaderboard request failed (${res.status})`), { status: res.status });
  return res;
}

// "0-0/123" or "*/0" -> 123
const countOf = (res) => {
  const m = /\/(\d+)$/.exec(res.headers.get('content-range') || '');
  return m ? Number(m[1]) : 0;
};

async function withTimeout(fn, ms = 7000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    return await fn(ac.signal);
  } finally {
    clearTimeout(timer);
  }
}

// Standups and teams need the columns added by supabase/teams-and-standups.sql. Until that has been run the database
// rejects them, so normal scores go in without the extras and everything else stays on this device.
let extras = true;
const isMissing = (e) => e.status === 400 || e.status === 404;

async function submitGlobal(entry) {
  return withTimeout(async (signal) => {
    const { team, day, ...basic } = entry;
    const insert = (body) => api('scores', { method: 'POST', body, headers: { Prefer: 'return=representation' }, signal });
    let ins;
    if (extras) {
      try {
        ins = await insert({ ...basic, team: team || null, day: day || null });
      } catch (e) {
        if (!isMissing(e)) throw e;
        extras = false;
      }
    }
    if (!ins) {
      if (day) throw new Error('The standup board is not set up yet.');
      ins = await insert(basic);
    }
    const row = (await ins.json())[0];
    const countHeaders = { Prefer: 'count=exact', Range: '0-0' };
    const cols = 'id,name,score,won,title';
    const scope = !extras ? '' : day ? `&day=eq.${day}` : '&day=is.null';
    const [top, ahead, all, above] = await Promise.all([
      api(`scores?select=${cols}${scope}&order=score.desc,created_at.asc&limit=10`, { signal }).then((r) => r.json()),
      api(`scores?select=id${scope}&score=gt.${row.score}`, { headers: countHeaders, signal }).then(countOf),
      api(`scores?select=id${scope}`, { headers: countHeaders, signal }).then(countOf),
      api(`scores?select=${cols}${scope}&score=gt.${row.score}&order=score.asc&limit=1`, { signal }).then((r) => r.json()),
    ]);
    return { source: 'global', id: row.id, rank: ahead + 1, total: Math.max(all, ahead + 1), top, above: above[0] };
  });
}

// The other tabs on the leaderboard. Returns { source, top }, and never throws.
// kind: 'team' (people in one team) or 'teams' (teams against each other, by their five best people)
export async function fetchBoard(kind, team) {
  if (isGlobal() && extras) {
    try {
      const path = kind === 'team'
        ? `scores?select=id,name,score,won,title&day=is.null&team=eq.${encodeURIComponent(team)}&order=score.desc,created_at.asc&limit=10`
        : 'team_scores?select=name:team,score,people&order=score.desc&limit=10';
      return { source: 'global', top: await withTimeout((signal) => api(path, { signal }).then((r) => r.json())) };
    } catch {
      /* fall through to this device */
    }
  }
  const rows = readLocal().filter((r) => !r.day && r.team).sort(byScore);
  if (kind === 'team') return { source: 'local', top: rows.filter((r) => r.team === team).slice(0, 10) };
  const teams = {};
  for (const r of rows) {
    const t = (teams[r.team] ||= {});
    t[r.name] ||= r.score; // rows are sorted, so the first one is this person's best
  }
  const top = Object.entries(teams).map(([name, people]) => {
    const best = Object.values(people);
    return { name, people: best.length, score: best.slice(0, 5).reduce((a, b) => a + b, 0) };
  });
  return { source: 'local', top: top.sort((a, b) => b.score - a.score).slice(0, 10) };
}

// Save a score and work out where it ranks. Never throws for a network problem: it falls back to this device.
// entry: { name, score, won, title, team, day }
export async function submitScore(entry) {
  const clean = { ...entry, name: cleanName(entry.name) };
  if (!clean.name) throw new Error('Enter a name first.');
  store.set(NAME_KEY, clean.name);
  store.set(TEAM_KEY, clean.team || '');
  if (!isGlobal()) return submitLocal(clean);
  try {
    const res = await submitGlobal(clean);
    submitLocal(clean); // so team tabs still have something to show if the shared ones are missing
    return { ...res, extras };
  } catch {
    return { ...submitLocal(clean), fellBack: true, extras };
  }
}
