import * as THREE from 'three';
import { fmtSV, pick } from './util.js';
import { zoneAt } from './world/office.js';
import { RANKS, Q } from './data/quips.js';

const QUARTER_SECONDS = 5 * 60;
const EXTENSION = 30; // seconds added by each promotion
const NEXT_QUARTER_SECONDS = 4 * 60;
const BASE_PAY = 0.4; // tuned with bots so $1B takes most of a quarter
export const COMBO_MAX = 20; // points of Synergy that count, 10% each
const COMBO_CALLS = { 5: 'ALIGNED', 10: 'LEVERAGED', 15: 'BEST IN CLASS', 20: 'PEAK SYNERGY' };
export const QUARTERS = ['Q4', 'Q1', 'Q2', 'Q3'];
const MAX_TICKET_MESHES = 28;

// Shareholder Value, promotions, the ticket backlog and the quarter timer.
export class Economy {
  constructor(g) {
    this.g = g;
    this.sv = 0; // in $M
    this.rank = 0;
    this.backlog = 0;
    this.closed = 0;
    this.kills = 0;
    this.timeLeft = g.run.policy?.seconds || QUARTER_SECONDS;
    this.quarter = 0; // 0 is the first one
    this.survived = 0; // quarters finished by beating the boss
    this.target = RANKS.at(-1).at; // what this quarter has to reach
    this.start = 0; // Shareholder Value when this quarter began
    this.bonus = 0;
    this.frozen = false; // true during the Earnings Call: nothing pays until it is over
    this.combo = 0;
    this.comboT = 0;
    this.bestCombo = 0;
    this.marks = []; // Burnout at each promotion, for the Daily Standup result
    this.history = [0];
    this.log = [0]; // the whole run at a coarser scale, for the Performance Review chart
    this.logT = 0;
    this.logStep = 1;
    this.histT = 0;
    this.tickets = [];
    this.ticketGeo = new THREE.BoxGeometry(0.7, 0.9, 0.06);
    this.ticketMats = [0xffd60a, 0xff8fab, 0x80ed99, 0x4cc9f0].map(
      (c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35 })
    );
    this.addBacklog(5);
  }

  // Later ranks earn more per stakeholder ("total comp").
  mult() {
    return 1 + this.rank * 0.6;
  }

  // --- Synergy: a run of quick wins pays more and more ---
  comboMult() {
    return 1 + Math.min(COMBO_MAX, this.combo) * 0.1;
  }

  // Seconds until it is lost. The higher it is, the faster you need the next win.
  comboWindow() {
    return 5 - Math.min(COMBO_MAX, this.combo) * 0.13;
  }

  comboUp() {
    this.combo++;
    this.comboT = this.comboWindow();
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (COMBO_CALLS[this.combo]) {
      this.g.hud.callout(COMBO_CALLS[this.combo]);
      this.g.audio.sfx('stamp');
    }
  }

  // Taking a hit costs half of it.
  comboHit() {
    this.combo = this.g.perks.has('teflon') ? Math.max(0, this.combo - 1) : Math.floor(this.combo / 2);
  }

  // The greed mechanic: every open ticket adds 1%, and also brings more stakeholders.
  backlogMult() {
    return 1 + Math.min(1, this.backlog * 0.01);
  }

  payMult() {
    return BASE_PAY * this.comboMult() * this.backlogMult();
  }

  // The leaderboard score. Bonuses only count if you cash out, and pushing your luck and failing halves the rest.
  score(kind) {
    const sv = Math.round(this.sv), won = kind === 'win', gambled = !won && this.quarter > 0;
    const bonus = won ? this.bonus : 0;
    return { sv, bonus, gambled, total: gambled ? Math.floor(sv / 2) : sv + bonus };
  }

  // The boss is beaten: bank the bonus, then ask whether to stop here.
  bossDown() {
    this.survived++;
    this.lastBonus = 500 * 2 ** this.quarter + Math.floor(this.timeLeft / 5);
    this.bonus += this.lastBonus;
    this.g.offerPackage();
  }

  nextQuarter() {
    const g = this.g;
    this.quarter++;
    this.frozen = false;
    this.start = this.sv;
    this.target = Math.round(this.sv) + 1500 * this.quarter;
    this.timeLeft = NEXT_QUARTER_SECONDS;
    g.player.heal(60);
    g.spawn('reorg', 15, -20);
    g.perks.offer({ kicker: `${this.quarterName()} KICKOFF`, title: 'New quarter, bigger number', sub: `Reach ${fmtSV(this.target)}. Everyone is tougher now.` });
  }

  quarterName() {
    return QUARTERS[this.quarter % 4];
  }

  // The next milestone, for the badge and the end screen: { from, at, title }.
  next() {
    const r = RANKS[this.rank + 1];
    if (r) return { from: RANKS[this.rank].at, at: r.at, title: r.title };
    return this.frozen ? null : { from: this.start, at: this.target, title: `the ${this.quarterName()} target` };
  }

  addBacklog(n) {
    this.backlog += n;
  }

  spawnTicket() {
    const p = this.g.player.pos;
    const pt = this.g.world.randomFreePoint(zoneAt(p.x, p.z), 1, () => this.g.run.rand('tickets'));
    const mesh = new THREE.Mesh(this.ticketGeo, pick(this.ticketMats));
    mesh.position.set(pt.x, 1.1, pt.z);
    this.g.scene.add(mesh);
    this.tickets.push({ mesh, x: pt.x, z: pt.z, t: Math.random() * 6 });
  }

  addSV(v, pos) {
    if (this.frozen) return; // otherwise you could farm the leaderboard instead of facing the boss
    this.sv += v;
    if (pos) this.g.hud.float(pos, '+' + fmtSV(v), 'good');
    while (this.rank < RANKS.length - 1 && this.sv >= RANKS[this.rank + 1].at) this.promote();
    if (this.rank === RANKS.length - 1 && !this.frozen && this.sv >= this.target) this.earningsCall();
  }

  promote() {
    const g = this.g;
    this.rank++;
    const r = RANKS[this.rank];
    this.marks.push(Math.round(g.player.burnout));
    g.perks.onPromotion();
    g.audio.sfx('promo');
    g.hud.callout('PROMOTED');
    if (this.rank < RANKS.length - 1) {
      this.timeLeft += EXTENSION;
      g.hud.clockNote(`+${EXTENSION}s`);
    }
    // Pick a perk, then a skill.
    g.perks.offer({ kicker: 'PROMOTED', title: r.title, sub: r.blurb, skill: true });
    for (const name of g.world.unlock(this.rank)) g.hud.toast(`Badge access granted: ${name}`);
    if (this.rank === 1) g.spawn('reorg', 15, -20);
    if (this.rank === 3) g.spawn('legacy', 45, 22);
  }

  // The target is met: the money stops and the boss is waiting.
  earningsCall() {
    this.frozen = true;
    this.g.spawn('cvo', 50, -20);
    this.g.player.heal(40); // a breather before the hardest fight
    this.g.hud.toast('The Earnings Call is live. Report to the Executive Floor. Nothing pays until it is over.');
  }

  closeTicket(i) {
    const g = this.g;
    const t = this.tickets[i];
    g.scene.remove(t.mesh);
    this.tickets.splice(i, 1);
    this.backlog--;
    this.closed++;
    this.addSV(2 * this.mult() * g.perks.ticketMult(), t.mesh.position);
    this.comboUp();
    g.perks.onTicket();
    // The joke: finishing work creates more work.
    const n = (Math.random() < 0.5 ? 1 : 2) + (g.perks.has('scope') ? 2 : 0);
    this.addBacklog(n);
    g.hud.float(g.player.pos, `+${n} follow-up${n > 1 ? 's' : ''}`, 'bad');
    if (this.closed === 1 || Math.random() < 0.2) g.hud.toast(pick(Q.ticketClosed));
    g.audio.sfx('ticket');
  }

  update(dt) {
    const g = this.g, p = g.player.pos;
    if (this.combo && (this.comboT -= dt) <= 0) this.combo = 0;
    if (!this.frozen) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        g.end('missed');
      }
    }
    this.histT += dt;
    if (this.histT > 1) {
      this.histT = 0;
      this.history.push(this.sv);
      if (this.history.length > 90) this.history.shift();
    }
    this.logT += dt;
    if (this.logT >= this.logStep) {
      this.logT = 0;
      this.log.push(this.sv);
      // Long run: keep every other point and sample half as often from here on.
      if (this.log.length > 240) {
        this.log = this.log.filter((_, i) => i % 2 === 0);
        this.logStep *= 2;
      }
    }
    if (this.tickets.length < Math.min(this.backlog, MAX_TICKET_MESHES)) this.spawnTicket();
    for (let i = this.tickets.length - 1; i >= 0; i--) {
      const t = this.tickets[i];
      t.t += dt;
      t.mesh.rotation.y = t.t * 2;
      t.mesh.position.y = 1.1 + Math.sin(t.t * 3) * 0.15;
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d < 8 && d > 0.1 && g.perks.has('automation')) {
        const step = Math.min(d, 15 * dt);
        t.x += ((p.x - t.x) / d) * step;
        t.z += ((p.z - t.z) / d) * step;
        t.mesh.position.x = t.x;
        t.mesh.position.z = t.z;
      }
      if (d < 1.5) this.closeTicket(i);
    }
  }
}
