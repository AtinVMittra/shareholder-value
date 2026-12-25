import { Q } from './data/quips.js';

export const SKILLS = [
  { id: 'dash', name: 'Out of Office', short: 'Dash away and vanish for a moment', icon: 'suitcase', key: 'J', code: 'KeyJ', alt: 'Space', cd: 4, desc: 'Dash away and turn invisible for a moment. Your auto-reply handles the rest.' },
  { id: 'shield', name: 'Calendar Block', short: 'Block all damage for 4 seconds', icon: 'calendar', key: 'K', code: 'KeyK', cd: 14, desc: '"Focus time" blocks all damage, slows and pulls for 4 seconds.' },
  { id: 'delegate', name: 'Delegate', short: 'Turn the nearest person into an ally', icon: 'handoff', key: 'L', code: 'KeyL', cd: 16, desc: 'Turn the nearest stakeholder into an ally for 10 seconds. It is their problem now.' },
  { id: 'blast', name: 'Synergy Blast', short: 'Knock back everyone nearby', icon: 'megaphone', key: 'U', code: 'KeyU', cd: 12, desc: 'A shockwave of pure alignment damages and knocks back everyone nearby.' },
  { id: 'pause', name: 'Strategic Pause', short: 'Slow everyone else for 5 seconds', icon: 'clock', key: 'I', code: 'KeyI', cd: 25, desc: 'Slow every stakeholder to a crawl for 5 seconds while you "take this offline".' },
];

// Everything on the attack bar: the two attacks you always have, then the skills.
export const ATTACKS = [
  { id: 'melee', name: 'Hard No', icon: 'no', key: 'Left click', basic: true },
  { id: 'shot', name: 'Reply-All', icon: 'mail', key: 'Right click', basic: true },
  ...SKILLS.map((s) => ({ id: s.id, name: s.name, icon: s.icon, key: s.key })),
];

// Floating text shown over the player when a skill goes off.
const CALLOUT = {
  dash: 'OUT OF OFFICE',
  shield: 'CALENDAR BLOCKED',
  delegate: 'DELEGATED',
  blast: 'SYNERGY!',
  pause: 'LET US TAKE THIS OFFLINE',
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
    if (audited) g.player.tellOnce('audit', 'Badge audit in progress. Skills will not recharge until the auditor is dealt with.');
    for (const s of SKILLS) {
      if (this.cds[s.id] > 0 && !audited) this.cds[s.id] -= dt;
      if (this.noteT[s.id] > 0) this.noteT[s.id] -= dt;
    }
    if (this.pauseT > 0) {
      this.pauseT -= dt;
      this.g.timeScale = this.pauseT > 0 ? 0.2 : 1;
    }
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
        if (!(this.noteT[s.id] > 0)) g.hud.toast(Q.noDelegate);
        this.noteT[s.id] = 1.2;
        return false;
      }
      target.setAlly(10 * (g.run.job.ally || 1));
    } else if (s.id === 'dash') {
      p.dash();
    } else if (s.id === 'shield') {
      p.shieldT = 4;
    } else if (s.id === 'blast') {
      g.combat.blast(p.pos, 9, 45, 0x4cc9f0);
    } else if (s.id === 'pause') {
      this.pauseT = 5;
      g.hud.toast(Q.pause);
    }

    this.used = true;
    this.cds[s.id] = g.perks.cooldown(s.cd);
    g.audio.sfx('skill');
    g.hud.float(p.pos, CALLOUT[s.id], 'good');
    return true;
  }
}
