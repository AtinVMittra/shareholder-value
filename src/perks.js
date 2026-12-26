import { C } from './palette.js';
import * as THREE from 'three';
import { PERKS, RARITY, STYLES } from './data/perks.js';
import { SKILLS } from './skills.js';
import { rand } from './util.js';

const HAND = 3;
const OPEN_DELAY = 0.55; // a beat after the promotion, so the last hit lands before the menu opens
const CLICK_GUARD = 350; // ms the cards ignore input, so a frantic click cannot pick one by accident

// One quick choice at every promotion: 1 of 3 skills or 1 of 3 perks, never both. Other systems ask this class for their modifiers.
export class Perks {
  constructor(g) {
    this.g = g;
    this.owned = []; // perk objects, in the order they were picked
    this.ids = new Set();
    this.queue = []; // drafts waiting to be shown
    this.mode = 'perk'; // which draft screen is up: perk | skill
    this.hand = [];
    this.delay = 0;
    this.openedAt = 0;
    this.attacks = 0;
    this.parachuteUsed = false;
    this.copilot = null;
    this.copilotCd = 0;
    this.picking = false; // the APPROVED stamp is landing
    this.closed = 0;
  }

  has(id) {
    return this.ids.has(id);
  }

  // --- Drafting ---
  // draft: { kicker, title, skill }. With `skill`, the choice is a skill instead of a perk.
  offer(draft) {
    if (!this.queue.length) this.delay = OPEN_DELAY;
    this.queue.push(draft);
  }

  deal() {
    const skills = this.g.skills.unlocked.size > 0;
    const { run, career } = this.g;
    // Shared runs only deal perks everyone has, so nobody starts a standup or a challenge ahead.
    const have = (p) => !p.goal || (!run.shared && career.met(p.goal));
    const pool = PERKS.filter((p) => have(p) && !this.ids.has(p.id) && !(p.not || []).some((id) => this.ids.has(id)) && (!p.needsSkill || skills));
    const hand = [];
    while (hand.length < HAND) {
      const ok = (p) => !hand.includes(p) && !(p.rarity === 'cursed' && hand.some((h) => h.rarity === 'cursed'));
      const from = pool.filter(ok);
      if (!from.length) break;
      let r = run.rand('perks') * from.reduce((s, p) => s + RARITY[p.rarity].weight, 0);
      hand.push(from.find((p) => (r -= RARITY[p.rarity].weight) <= 0) || from[from.length - 1]);
    }
    this.hand = hand;
  }

  open() {
    const g = this.g, d = this.queue[0];
    this.left = SKILLS.filter((s) => !g.skills.unlocked.has(s.id)).map((s) => [g.run.rand('skills'), s]).sort((a, b) => a[0] - b[0]).slice(0, HAND).map((x) => x[1]);
    this.mode = d.skill && this.left.length ? 'skill' : 'perk';
    this.deal();
    g.clearInput();
    g.state = 'draft';
    this.openedAt = performance.now();
    g.hud.showDraft(d, this.mode === 'skill' ? this.left : this.hand);
  }

  ready() {
    return this.g.state === 'draft' && performance.now() - this.openedAt > CLICK_GUARD;
  }

  choose(i) {
    if (this.mode === 'skill') return this.chooseSkill(i);
    if (this.mode !== 'perk') return;
    const p = this.hand[i];
    if (!p || this.picking || !this.ready()) return;
    this.g.audio.sfx('stamp');
    this.grant(p);
    this.stampThen(i, () => this.finish());
  }

  chooseSkill(i) {
    if (this.mode !== 'skill' || this.picking || !this.left[i] || !this.ready()) return;
    const s = this.left[i];
    this.g.audio.sfx('stamp');
    this.g.skills.unlock(s.id);
    this.g.hud.fresh = { id: s.id, t: 12 }; // glow on the skill bar
    this.stampThen(i, () => this.finish());
  }

  // Let the APPROVED stamp land before the game goes on.
  stampThen(i, next) {
    if (this.g.instant) return next(); // tests skip the show
    this.picking = true;
    this.g.hud.stampPick(i);
    setTimeout(() => {
      this.picking = false;
      if (this.g.perks === this && this.g.state === 'draft') next();
    }, 280);
  }

  finish() {
    const g = this.g;
    this.queue.shift();
    this.hand = [];
    this.mode = 'perk';
    if (this.queue.length) return this.open();
    if (g.moving()) return g.toFloor();
    g.state = 'play';
    g.hud.hideScreen();
    g.player.hitCd = Math.max(g.player.hitCd, 1); // a second to find your feet again
  }

  grant(p) {
    const g = this.g;
    if (this.ids.has(p.id)) return;
    this.ids.add(p.id);
    this.owned.push(p);
    if (p.id === 'copilot') this.buildCopilot();
    else if (p.id === 'intern') this.hireIntern();
    else if (p.id === 'handcuffs') for (const c of g.world.coffee) c.light.material.emissive.setHex(0);
  }

  // --- Modifiers ---
  attackSpeed() {
    return (this.has('inboxzero') ? 0.65 : 1) * (this.has('alwayson') ? 0.65 : 1);
  }

  // Every promotion quietly makes you stronger too: 10% more damage, 7% less Burnout per hit.
  // Call once per attack: it also counts toward Per My Last Email.
  attackDmg(base) {
    let d = base * (1 + this.g.economy.rank * 0.1) * (this.has('pto') ? 0.8 : 1);
    if (this.has('hustle')) d *= 1 + this.g.player.burnout / 100;
    if (this.has('perlast') && ++this.attacks % 4 === 0) {
      d *= 3;
      this.g.hud.float(this.g.player.pos, 'Per my last email', 'good');
    }
    return d;
  }

  moveSpeed() {
    return (this.has('walking') ? 1.2 : 1) * (this.has('alwayson') ? 1.25 : 1);
  }

  // Feedback hurts more than a stakeholder does.
  hurtMult() {
    const { run, economy } = this.g;
    return (this.g.meeting ? 1.5 : 1) * 0.93 ** economy.rank * (1 + this.owned.length * 0.06) * (1 + economy.quarter * 0.2) * (run.job.hurt || 1) * (this.has('headphones') ? 0.7 : 1) * (this.has('alwayson') ? 1.35 : 1);
  }

  cooldown(cd) {
    return this.has('flex') ? cd * 0.6 : cd;
  }

  svMult() {
    let m = this.has('options') ? 1.35 : 1;
    if (this.has('backlog')) m *= 1 + Math.min(1, this.g.economy.backlog * 0.02);
    return m * this.g.economy.payMult();
  }

  killMult() {
    const { run } = this.g;
    return this.svMult() * (run.job.value || 1) * (run.policy?.value || 1) * (this.has('openoffice') ? 1.6 : 1) * (this.has('handcuffs') ? 2 : 1);
  }

  ticketMult() {
    return this.svMult() * (this.g.run.policy?.ticket || 1) * (this.has('scope') ? 3 : 1);
  }

  // Stakeholders and bosses toughen up as your build grows, so perks do not make the quarter a walkover.
  // Tuned with bot playthroughs to win about as often as the game did before perks.
  enemyHp(boss) {
    const { run, economy } = this.g;
    return (1 + this.owned.length * 0.13) * (1 + economy.quarter * 0.45) * (run.job.hp || 1) * (boss ? 1 : run.policy?.hp || 1);
  }

  // --- Events ---
  onKill(e) {
    const g = this.g;
    if (this.has('webinar')) g.player.heal(3);
    if (this.has('exit')) {
      g.combat.ring(e.pos, 4.5, C.you, 0.35);
      for (const o of g.enemies) {
        if (o === e || o.ally || o.dead || !o.awake) continue;
        const dx = o.pos.x - e.pos.x, dz = o.pos.z - e.pos.z;
        if (Math.hypot(dx, dz) < 4.5 + o.radius) o.damage(24, { x: dx, z: dz, norm: true }, 8);
      }
    }
  }

  onTicket() {
    const g = this.g;
    if (this.has('dopamine')) g.player.heal(5);
    if (this.has('bankruptcy') && ++this.closed % 12 === 0) {
      g.combat.blast(g.player.pos, 11, 60, C.you);
      g.hud.float(g.player.pos, 'Inbox bankruptcy', 'good');
    }
  }

  onPromotion() {
    this.g.player.heal(this.has('signing') ? 100 : 25);
  }

  // Returns true if the parachute opened and the run goes on.
  saveFromBurnout() {
    if (!this.has('parachute') || this.parachuteUsed) return false;
    this.parachuteUsed = true;
    const g = this.g;
    g.player.burnout = 30;
    g.player.hitCd = 2;
    g.combat.blast(g.player.pos, 10, 40, C.you);
    g.hud.callout('Failed upward');
    g.audio.sfx('promo');
    return true;
  }

  // What kind of employee were you? Used on the Performance Review.
  style() {
    const n = {};
    for (const p of this.owned) n[p.tag] = (n[p.tag] || 0) + 1;
    const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; // ties go to whichever you picked first
    return STYLES[top || 'none'];
  }

  // --- Helpers ---
  buildCopilot() {
    const m = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e, flatShading: true });
    const d = new THREE.Group();
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), m(C.you));
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.12), m(C.white, 0x888888));
    eye.position.z = 0.3;
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.12), m(C.white));
    rotor.position.y = 0.5;
    d.add(body, eye, rotor);
    d.position.set(this.g.player.pos.x, 2.9, this.g.player.pos.z);
    this.g.scene.add(d);
    this.copilot = { group: d, rotor, t: 0 };
  }

  hireIntern() {
    const g = this.g, p = g.player.pos;
    const pos = { x: p.x + rand(-1.5, 1.5), z: p.z + rand(-1.5, 1.5) };
    const e = g.spawn('intern', pos.x, pos.z);
    e.setAlly(Infinity);
    e.say('Hi! Is there an onboarding doc?', 3);
  }

  update(dt) {
    const g = this.g, p = g.player;
    if (this.copilot) {
      const c = this.copilot, pos = c.group.position;
      c.t += dt;
      c.rotor.rotation.y += dt * 25;
      const k = Math.min(1, dt * 6);
      pos.x += (p.pos.x + Math.cos(c.t * 1.3) * 1.7 - pos.x) * k;
      pos.z += (p.pos.z + Math.sin(c.t * 1.3) * 1.7 - pos.z) * k;
      pos.y = 2.9 + Math.sin(c.t * 3) * 0.15;
      this.copilotCd -= dt;
      if (this.copilotCd <= 0) {
        const t = p.pickTarget(18);
        this.copilotCd = t ? 0.9 : 0.25;
        if (t) {
          // Fires from the player's spot, not its own, so it can never shoot from inside a wall.
          const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1;
          c.group.rotation.y = Math.atan2(dx, dz);
          g.combat.shoot({ x: p.pos.x, z: p.pos.z, dir: { x: dx / l, z: dz / l }, speed: 24, dmg: 11, friendly: true, color: C.you, size: 0.32, life: 1.2 });
        }
      }
    }
    if (this.queue.length && g.state === 'play') {
      this.delay -= dt;
      if (this.delay <= 0) this.open();
    }
  }
}
