import { C } from '../palette.js';

// Jobs, hats and the goals that unlock them.
//
// Job fields: skill or perk to start with; punch, mail, hurt, coffee, value and hp are multipliers;
// ally multiplies how long Delegate lasts; sv is the head start in $M; look is the outfit.
export const JOBS = [
  { id: 'newhire', name: 'New Hire', icon: 'badge', plus: 'No strengths.', minus: 'No weaknesses. No desk.', look: { shirt: C.you } },
  { id: 'remote', name: 'Remote Worker', icon: 'couch', plus: 'Starts with Out of Office. Reply-All hits 40% harder.', minus: 'Hard No hits 30% softer.', skill: 'dash', mail: 1.4, punch: 0.7, look: { shirt: C.you, pants: C.white, wear: [[0.74, 0.5, 0.2, 0xb52a16, 0, 1.92, -0.32]] } },
  { id: 'consultant', name: 'Consultant', icon: 'suitcase', plus: 'Starts with Synergy Blast. Stakeholders pay 25% more.', minus: 'Coffee only half works.', skill: 'blast', value: 1.25, coffee: 0.5, look: { shirt: C.you, collar: true } },
  { id: 'oncall', name: 'On-Call Engineer', icon: 'pager', plus: 'Starts with an AI Copilot.', minus: 'Every hit causes 15% more Burnout.', perk: 'copilot', hurt: 1.15, look: { shirt: C.you, wear: [[0.16, 0.4, 0.34, C.white, -0.36, 2.08, 0], [0.16, 0.4, 0.34, C.white, 0.36, 2.08, 0]] } },
  { id: 'manager', name: 'Middle Manager', icon: 'handoff', plus: 'Starts with Delegate. Allies stay twice as long.', minus: 'Your own attacks are 20% weaker.', skill: 'delegate', ally: 2, punch: 0.8, mail: 0.8, look: { shirt: C.you, wear: [[1.04, 0.24, 0.66, 0xb52a16, 0, 1.64, 0], [1.04, 0.24, 0.66, 0xb52a16, 0, 1.36, 0], [1.04, 0.24, 0.66, 0xb52a16, 0, 1.08, 0]] } },
  { id: 'nephew', name: 'The CEO’s Nephew', icon: 'crown', plus: 'Promoted before you sit down.', minus: 'Everyone is 25% tougher on you. Fairly.', sv: 25, hp: 1.25, look: { shirt: C.you, pants: C.white, wear: [[0.6, 0.16, 0.06, C.suit, 0, 2.1, 0.29]] } },
];

export const HATS = [
  { id: 'none', name: 'No hat' },
  { id: 'beanie', name: 'Propeller beanie' },
  { id: 'party', name: 'Mandatory fun hat' },
  { id: 'cone', name: 'Traffic cone' },
  { id: 'crown', name: 'Paper crown' },
];

// `test(g, ended)` runs about once a second, and once more when a run ends (`ended` is how).
export const GOALS = [
  { id: 'probation', name: 'Complete Probation', text: 'Finish a run. Any run.', job: 'remote', test: (g, ended) => !!ended },
  { id: 'reorg', name: 'Restructure the Restructurer', text: 'Convince the Reorg Consultant.', job: 'consultant', test: (g) => !!g.stats.reorg },
  { id: 'sunset', name: 'Sunset the Platform', text: 'Convince the Legacy System.', job: 'oncall', test: (g) => !!g.stats.legacy },
  { id: 'people', name: 'People Person', text: 'Defeat 250 stakeholders in total.', job: 'manager', count: (c) => [c.kills, 250], test: (g) => g.career.data.kills + g.economy.kills >= 250 },
  { id: 'cashout', name: 'Take the Package', text: 'Convince the Chief Vision Officer and take his job.', job: 'nephew', test: (g, ended) => ended === 'win' },
  { id: 'synergy', name: 'Peak Synergy', text: 'Reach Synergy ×3.', perk: 'teflon', test: (g) => g.economy.combo >= 20 },
  { id: 'sober', name: 'Decaf', text: 'Reach $250M without coffee.', perk: 'pto', test: (g) => g.economy.sv >= 250 && !g.stats.coffee },
  { id: 'paper', name: 'Paper Trail', text: 'Reach $100M using only Reply-All.', perk: 'firsttouch', test: (g) => g.economy.sv >= 100 && !g.stats.punches },
  { id: 'asleep', name: 'Strategic, or Asleep', text: 'Reach $50M without closing a ticket.', perk: 'standing', test: (g) => g.economy.sv >= 50 && !g.economy.closed },
  { id: 'hoarder', name: 'Archaeology', text: 'Let the backlog reach 50.', perk: 'bankruptcy', test: (g) => g.economy.backlog >= 50 },
  { id: 'rival', name: 'Healthy Competition', text: 'Beat a colleague’s challenge.', perk: 'signing', test: (g, ended) => !!ended && !!g.run.rival && g.economy.score(ended).total > g.run.rival.score },
  { id: 'senior', name: 'Longer Title', text: 'Reach Senior Associate.', hat: 'beanie', test: (g) => g.economy.rank >= 2 },
  { id: 'regular', name: 'No Blockers', text: 'Attend 3 Daily Standups.', hat: 'party', count: (c) => [c.days.length, 3], test: (g) => g.career.data.days.length >= 3 },
  { id: 'pinkslip', name: 'Didn’t Read It', text: 'Hold 2 pink slips at once.', hat: 'cone', test: (g) => g.perks.owned.filter((p) => p.rarity === 'cursed').length >= 2 },
  { id: 'greed', name: 'One More Quarter', text: 'Survive a second quarter.', hat: 'crown', test: (g) => g.economy.survived >= 2 },
];
