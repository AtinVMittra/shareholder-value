import { C } from './palette.js';

export const SKILLS = [
  { id: 'dash', name: 'Out of Office', short: 'Dash and vanish', icon: 'suitcase', key: 'J', code: 'KeyJ', alt: 'Space', cd: 4 },
  { id: 'shield', name: 'Calendar Block', short: 'Block all damage', icon: 'calendar', key: 'K', code: 'KeyK', cd: 14 },
  { id: 'delegate', name: 'Delegate', short: 'Turn one into an ally', icon: 'handoff', key: 'L', code: 'KeyL', cd: 16 },
  { id: 'blast', name: 'Synergy Blast', short: 'Blast everyone back', icon: 'megaphone', key: 'U', code: 'KeyU', cd: 12 },
  { id: 'pause', name: 'Strategic Pause', short: 'Slow everyone else', icon: 'clock', key: 'I', code: 'KeyI', cd: 25 },
];

// Everything on the attack bar: the two attacks you always have, then the skills.
export const ATTACKS = [
  { id: 'melee', name: 'Hard No', icon: 'no', key: 'Left click', basic: true },
  { id: 'shot', name: 'Reply-All', icon: 'mail', key: 'Right click', basic: true },
  ...SKILLS.map((s) => ({ id: s.id, name: s.name, icon: s.icon, key: s.key })),
];

// Floating text shown over the player when a skill goes off.
const CALLOUT = {
  dash: 'Out of office',
  shield: 'Calendar blocked',
  delegate: 'Delegated',
  blast: 'Synergy',
  pause: 'Let us take this offline',
};

export class Skills {
  constructor(g) {
    this.g = g;
    this.unlocked = new Set();
    this.cds = {};
    this.noteT = {};
    for (const s of SKILLS) this.cds[s.id] = 0;
    this.pauseT = 0;
    this.used = false; // has any skill been used yet this run?
  }

  unlock(id) {
    if (this.unlocked.has(id)) return false;
    this.unlocked.add(id);
    this.g.audio.sfx('unlock');
    return true;
  }

  update(dt) {
    const g = this.g;
    const audited = g.enemies.some((e) => e.cfg.audits && !e.ally && !e.dead && e.pos.distanceTo(g.player.pos) < e.cfg.audits);
    if (audited) g.player.tellOnce('audit', 'Audit: skills paused');
    for (const s of SKILLS) {
      if (this.cds[s.id] > 0 && !audited) this.cds[s.id] -= dt;
      if (this.noteT[s.id] > 0) this.noteT[s.id] -= dt;
    }
    if (this.pauseT > 0) {
      this.pauseT -= dt;
      this.g.timeScale = this.pauseT > 0 ? 0.2 : 1;
    }
  }

  endPause() {
    this.pauseT = 0;
    this.g.timeScale = 1;
  }

  // Tell the player why nothing happened, without spamming while the button is mashed.
  note(s, text) {
    if (this.noteT[s.id] > 0) return;
    this.noteT[s.id] = 1.2;
    this.g.hud.float(this.g.player.pos, text, 'bad');
  }

  // Hotkey path (J K L U I, Space).
  use(code) {
    const s = SKILLS.find((k) => k.code === code || k.alt === code);
    if (s) this.cast(s);
  }

  // Clicking or tapping a skill's icon, or pressing its number.
  castId(id) {
    const s = SKILLS.find((k) => k.id === id);
    return s ? this.cast(s) : false;
  }

  // Returns true if the skill actually fired.
  cast(s) {
    const g = this.g, p = g.player;
    if (!this.unlocked.has(s.id)) return false;
    if (this.cds[s.id] > 0) {
      this.note(s, `${s.name}: ${Math.ceil(this.cds[s.id])}s`);
      return false;
    }
    if (p.stunT > 0) return false;

    if (s.id === 'delegate') {
      let best = 14 * 14, target = null;
      for (const e of g.enemies) {
        if (e.cfg.boss || e.ally || e.dead) continue;
        const d = e.pos.distanceToSquared(p.pos);
        if (d < best) { best = d; target = e; }
      }
      if (!target) {
        // Nothing to delegate to: no cooldown is spent.
        if (g.meeting && !(this.noteT[s.id] > 0)) g.hud.float(p.pos, 'Nobody to delegate to', 'bad');
        this.noteT[s.id] = 1.2;
        return false;
      }
      target.setAlly(10 * (g.run.job.ally || 1));
    } else if (s.id === 'dash') {
      p.dash();
    } else if (s.id === 'shield') {
      p.shieldT = 4;
    } else if (s.id === 'blast') {
      g.combat.blast(p.pos, 9, 45, C.you);
    } else if (s.id === 'pause') {
      this.pauseT = 5;
    }

    this.used = true;
    this.cds[s.id] = g.perks.cooldown(s.cd);
    g.audio.sfx('skill');
    g.hud.float(p.pos, CALLOUT[s.id], 'good');
    return true;
  }
}
