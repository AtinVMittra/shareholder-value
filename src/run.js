import { mulberry32 } from './util.js';
import { cleanName } from './leaderboard.js';
import { store } from './store.js';
import { JOBS } from './data/career.js';
import { POLICIES } from './data/policies.js';
import { GAME_URL } from './config.js';

// What kind of run this is: a normal one, today's standup, or a colleague's challenge.
// Every run has a seed, so the same perks, stakeholders and tickets can be dealt to somebody else.

const DAY_ONE = Date.UTC(2026, 11, 25);
const pad = (n) => String(n).padStart(2, '0');

// Today where the player is, as 2026-12-25.
export function today(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const dayNumber = (day) => Math.round((Date.parse(`${day}T00:00:00Z`) - DAY_ONE) / 864e5) + 1;
const wrapIndex = (n, len) => ((n % len) + len) % len;
export const policyFor = (day) => POLICIES[wrapIndex(dayNumber(day), POLICIES.length)];
export const jobFor = (day) => JOBS[wrapIndex(dayNumber(day) * 5 + 1, JOBS.length)];

// Separate random streams, so closing one more ticket does not change which perks come up next.
function streams(seed) {
  const made = {};
  return (name) => {
    if (!made[name]) {
      let h = seed >>> 0;
      for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
      made[name] = mulberry32(h);
    }
    return made[name]();
  };
}

const make = (o) => ({ day: null, policy: null, rival: null, shared: false, ...o, rand: streams(o.seed) });
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);
export const normalRun = (job) => make({ seed: newSeed(), job });
// `shared` runs only use perks everyone has.
export function dailyRun(day = today()) {
  return make({ day, seed: (dayNumber(day) * 7919 + 2026) >>> 0, job: jobFor(day), policy: policyFor(day), shared: true, practice: !!dailyResult(day) });
}
export const challengeRun = (c) => make({ seed: c.seed, job: c.job, policy: c.policy, rival: { name: c.name, score: c.score }, shared: true });

// The first standup of the day is the one that counts.
export const dailyResult = (day = today()) => {
  const r = store.get('sv-daily', null);
  return r && r.day === day ? r : null;
};
export const saveDaily = (r) => store.set('sv-daily', r);

// ---------- Links ----------
const params = new URLSearchParams(location.search);
export const openDaily = params.has('standup');
export const teamFromLink = cleanTeam(params.get('team'));

export function cleanTeam(s) {
  return cleanName(s).toUpperCase();
}

const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

export function challengeLink(run, name, score) {
  return `${GAME_URL}?c=${enc([name || 'A colleague', score, run.seed, run.job.id, run.policy?.id || ''])}`;
}

// Links are typed by strangers, so everything in one is checked before use.
export function readChallenge(code = params.get('c')) {
  if (!code || code.length > 300) return null;
  try {
    const [n, s, seed, job, policy] = dec(code);
    const name = cleanName(n), score = Math.round(Number(s));
    if (!name || !(score >= 0 && score <= 100000) || !Number.isInteger(seed) || seed < 0 || seed > 2 ** 32) return null;
    return { name, score, seed, job: JOBS.find((j) => j.id === job) || JOBS[0], policy: POLICIES.find((p) => p.id === policy) || null };
  } catch {
    return null;
  }
}

export function dailyLink(team) {
  return `${GAME_URL}?standup${team ? `&team=${encodeURIComponent(team)}` : ''}`;
}

// The result people paste into chat. One square per promotion, coloured by how burned out you were when you got it.
export function dailyText(r) {
  const squares = Array.from({ length: 5 }, (_, i) => (r.marks[i] === undefined ? '⬛' : r.marks[i] < 34 ? '🟩' : r.marks[i] < 67 ? '🟨' : '🟥')).join('');
  const end = { win: '🏆', burnout: '🔥', missed: '⏰' }[r.kind];
  return `Daily Standup #${dayNumber(r.day)}: ${policyFor(r.day).name}\n${squares}${end} ${r.score.toLocaleString('en-US')} points`;
}
