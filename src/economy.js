import { C } from './palette.js';
import * as THREE from 'three';
import { fmtSV } from './util.js';
import { zoneAt } from './world/office.js';
import { RANKS } from './data/quips.js';

const QUARTER_SECONDS = 4 * 60;
const EXTENSION = 20; // seconds added by each promotion
const NEXT_QUARTER_SECONDS = 4 * 60;
const BASE_PAY = 0.17; // tuned with bots so each floor takes well under a minute
export const COMBO_MAX = 20; // points of Synergy that count, 10% each
const COMBO_CALLS = { 10: 'Leveraged', 20: 'Peak synergy' };
export const QUARTERS = ['Q4', 'Q1', 'Q2', 'Q3'];
const MAX_TICKET_MESHES = 28;
const FLOORS = 5;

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
    this.paid = {}; // how often each kind of win has been explained
    this.combo = 0;
    this.comboT = 0;
    this.bestCombo = 0;
    this.marks = []; // Burnout at each promotion, for the Daily Standup result
    this.history = [0];
    this.histT = 0;
    this.tickets = [];
    this.ticketGeo = new THREE.BoxGeometry(0.7, 0.9, 0.06);
    this.ticketMat = new THREE.MeshLambertMaterial({ color: C.white, emissive: 0x77756e });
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

  // Which floor you work on: one per promotion, and round again in the quarters after that.
  floor() {
    return this.quarter ? (this.quarter - 1) % FLOORS : Math.min(this.rank, FLOORS - 1);
  }

  // The last boss is convinced: bank the bonus, then ask whether to stop here.
  bossDown() {
    this.survived++;
    this.lastBonus = 500 * 2 ** this.quarter + Math.floor(this.timeLeft / 5);
    this.bonus += this.lastBonus;
    this.g.offerPackage();
  }

  nextQuarter() {
    const g = this.g;
    this.quarter++;
    this.start = this.sv;
    this.target = Math.round(this.sv) + 1500 * this.quarter;
    this.timeLeft = NEXT_QUARTER_SECONDS;
    g.perks.offer({ kicker: `${this.quarterName()} starts now`, title: `Reach ${fmtSV(this.target)}` });
    g.perks.open();
  }

  quarterName() {
    return QUARTERS[this.quarter % 4];
  }

  // The next review: { from, at, title }.
  next() {
    const r = RANKS[this.rank + 1];
    return r ? { from: RANKS[this.rank].at, at: r.at, title: r.title } : { from: this.start, at: this.target, title: `the ${this.quarterName()} target` };
  }

  addBacklog(n) {
    this.backlog += n;
  }

  spawnTicket() {
    const p = this.g.player.pos;
    const pt = this.g.world.randomFreePoint(zoneAt(p.x, p.z), 1, () => this.g.run.rand('tickets'));
    const mesh = new THREE.Mesh(this.ticketGeo, this.ticketMat);
    mesh.position.set(pt.x, 1.1, pt.z);
    this.g.scene.add(mesh);
    this.tickets.push({ mesh, x: pt.x, z: pt.z, t: Math.random() * 6 });
  }

  // `why` is what the money was for. It is spelled out the first few times.
  addSV(v, pos, why) {
    if (this.g.meeting) return;
    this.sv += v;
    if (pos) {
      const told = why && (this.paid[why] = (this.paid[why] || 0) + 1) <= 3;
      this.g.hud.float(pos, `${told ? `${why} ` : ''}+${fmtSV(v)}`, 'good');
    }
    if (this.sv >= this.next().at) this.g.due = 'review'; // enough to show for yourself: your boss would like a word
  }

  // The review went well.
  reviewed() {
    if (this.quarter) return this.bossDown();
    this.promote();
    if (this.rank === RANKS.length - 1) return this.bossDown();
    this.g.perks.open();
  }

  promote() {
    const g = this.g, r = RANKS[++this.rank];
    this.marks.push(Math.round(g.player.burnout));
    g.perks.onPromotion();
    g.player.dress(this.rank);
    g.audio.sfx('promo');
    if (this.rank === RANKS.length - 1) return;
    this.timeLeft += EXTENSION;
    // The first and third promotions teach a skill, the others give a perk.
    g.perks.offer({ kicker: 'Promoted to', title: r.title, skill: this.rank === 1 || this.rank === 3 });
  }

  // Tickets are left on the desk during a review, and turn up again on the next floor.
  clearTickets() {
    for (const t of this.tickets) this.g.scene.remove(t.mesh);
    this.tickets = [];
  }

  closeTicket(i) {
    const g = this.g;
    const t = this.tickets[i];
    g.scene.remove(t.mesh);
    this.tickets.splice(i, 1);
    this.backlog--;
    this.closed++;
    this.addSV(2 * this.mult() * g.perks.ticketMult(), t.mesh.position, 'Ticket closed');
    this.comboUp();
    g.perks.onTicket();
    // The joke: finishing work creates more work.
    const n = (Math.random() < 0.5 ? 1 : 2) + (g.perks.has('scope') ? 2 : 0);
    this.addBacklog(n);
    if (this.closed <= 3) g.hud.float(g.player.pos, `+${n} follow-up${n > 1 ? 's' : ''}`, 'bad');
    g.audio.sfx('ticket');
  }

  update(dt) {
    const g = this.g, p = g.player.pos;
    if (g.meeting) return; // the clock stops for a review
    if (this.combo && (this.comboT -= dt) <= 0) this.combo = 0;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      return g.end('missed');
    }
    this.histT += dt;
    if (this.histT > 1) {
      this.histT = 0;
      this.history.push(this.sv);
      if (this.history.length > 90) this.history.shift();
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
