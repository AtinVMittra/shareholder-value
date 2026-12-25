import { store } from './store.js';
import { GOALS, JOBS, HATS } from './data/career.js';
import { PERKS } from './data/perks.js';

// Progress that carries over between runs, kept on this device.
export class Career {
  constructor() {
    const d = store.get('sv-career', {});
    const num = (n) => (Number.isFinite(n) ? n : 0);
    this.data = {
      runs: num(d.runs), kills: num(d.kills), best: num(d.best),
      days: Array.isArray(d.days) ? d.days : [],
      goals: Array.isArray(d.goals) ? d.goals : [],
      job: typeof d.job === 'string' ? d.job : 'newhire',
      hat: typeof d.hat === 'string' ? d.hat : 'none',
    };
    this.fresh = []; // goals met during the current run
  }

  save() {
    store.set('sv-career', this.data);
  }

  met(id) {
    return this.data.goals.includes(id);
  }

  // Anything without a goal attached is available from the start.
  unlocked(kind, id) {
    const goal = GOALS.find((x) => x[kind] === id);
    return !goal || this.met(goal.id);
  }

  get job() {
    return (this.unlocked('job', this.data.job) && JOBS.find((j) => j.id === this.data.job)) || JOBS[0];
  }

  get hat() {
    return this.unlocked('hat', this.data.hat) && HATS.some((h) => h.id === this.data.hat) ? this.data.hat : 'none';
  }

  choose(kind, id) {
    if (!this.unlocked(kind, id)) return false;
    this.data[kind] = id;
    this.save();
    return true;
  }

  // What a goal gives you, in words.
  reward(goal) {
    if (goal.job) return { kind: 'job', label: 'New job', name: JOBS.find((j) => j.id === goal.job).name };
    if (goal.perk) return { kind: 'perk', label: 'New perk in the pool', name: PERKS.find((p) => p.id === goal.perk).name };
    return { kind: 'hat', label: 'New hat', name: HATS.find((h) => h.id === goal.hat).name };
  }

  check(g, ended) {
    for (const goal of GOALS) {
      if (this.met(goal.id) || !goal.test(g, ended)) continue;
      this.data.goals.push(goal.id);
      this.fresh.push(goal);
      this.save();
      if (!ended) {
        g.hud.toast(`Goal met: ${goal.name}. ${this.reward(goal).label}: ${this.reward(goal).name}.`);
        g.audio.sfx('stamp');
      }
    }
  }

  // Call once when a run ends. Returns the previous best score.
  finish(g, kind, total) {
    const d = this.data, before = d.best;
    if (g.run.day && !d.days.includes(g.run.day)) d.days.push(g.run.day);
    this.check(g, kind); // before the totals below, which already count this run
    d.runs++;
    d.kills += g.economy.kills;
    if (!g.run.day) d.best = Math.max(d.best, total); // policies change the pay, so a standup is not a fair best
    this.save();
    return before;
  }
}
