import * as THREE from 'three';
import { C } from './palette.js';
import { makeHumanoid, makeHat, animateWalk, resolveCircle, pointBlocked } from './util.js';

// Hard No is for people next to you. Anyone further off is a job for Reply-All.
export const LUNGE_RANGE = 5;
const MAIL_RANGE = 26;

export class Player {
  constructor(g) {
    this.g = g;
    this.pos = new THREE.Vector3(-30, 0, 0);
    this.radius = 0.6;
    this.facing = new THREE.Vector3(0, 0, -1);
    this.burnout = 0;
    this.sinceHit = 99;
    this.meleeCd = 0;
    this.shotCd = 0;
    this.slowT = 0;
    this.stunT = 0;
    this.invisT = 0;
    this.shieldT = 0;
    this.dashT = 0;
    this.hitCd = 0;
    this.dashDir = new THREE.Vector3();
    this.animT = 0;
    this.told = {};
    this.blame = {}; // Burnout caused, by stakeholder
    this.lastHitBy = null;
    this.stillT = 0;
    this.mailed = false; // has Reply-All been used yet this run?

    const h = makeHumanoid({ hair: 0x3b2a1a, ...g.run.job.look });
    this.group = h.group;
    this.mats = h.mats;
    this.parts = h.parts;
    this.dress(g.economy?.rank || 0);
    // Company lanyard
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.05), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    lan.position.set(0.15, 1.3, 0.28);
    this.group.add(lan);
    const hat = makeHat(g.career.hat);
    if (hat) this.group.add(hat);
    this.spinner = hat?.userData.spin;
    this.shield = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 2.8, 1.9),
      new THREE.MeshBasicMaterial({ color: C.white, transparent: true, opacity: 0.3, depthWrite: false })
    );
    this.shield.position.y = 1.3;
    this.shield.visible = false;
    this.group.add(this.shield);
    g.scene.add(this.group);
  }

  // Every promotion swaps a piece of your red for the suit: trousers, one sleeve, the other, then a collar and tie.
  dress(rank) {
    const suit = (part) => part.traverse((o) => {
      if (!o.isMesh) return;
      o.material = new THREE.MeshLambertMaterial({ color: C.suit, flatShading: true });
      this.mats.push(o.material);
    });
    const { legL, legR, armL, armR } = this.parts;
    const steps = [[legL, legR], [armL], [armR]];
    for (this.worn ||= 0; this.worn < Math.min(rank, 3); this.worn++) steps[this.worn].forEach(suit);
    if (rank >= 4 && !this.tie) {
      this.tie = true;
      for (const [w, h, d, c, y, z] of [[0.24, 0.42, 0.04, C.white, 1.53, 0.26], [0.08, 0.5, 0.05, C.suit, 1.47, 0.28]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c }));
        m.position.set(0, y, z);
        this.group.add(m);
      }
    }
    // The whole suit, once you take the job.
    if (rank > 5) for (const m of this.mats) if (m.color.getHex() === C.you) m.color.setHex(C.suit);
    this.op = this.tint = null;
  }

  // Stand still where you are, for the camera.
  settle() {
    this.slowT = this.stunT = this.invisT = this.shieldT = this.dashT = 0;
    this.shield.visible = false;
    for (const m of this.mats) {
      m.emissive.setHex(0);
      m.opacity = 1;
      m.transparent = false;
    }
    this.op = this.tint = null;
    this.group.position.copy(this.pos);
    this.group.rotation.y = Math.atan2(this.facing.x, this.facing.z);
    animateWalk(this.parts, 0, false);
  }

  // Take Burnout damage, with an optional status effect.
  // `src` is the name of whoever did it, for the Performance Review.
  hurt(dmg, effect, src = 'Unclear Requirements') {
    if (this.g.state !== 'play') return;
    if (this.shieldT > 0) {
      this.g.combat.ring(this.pos, 1.8, C.white, 0.25);
      return;
    }
    if (this.dashT > 0 || this.hitCd > 0) return;
    this.hitCd = 0.5; // brief grace period so a crowd cannot stack hits
    dmg *= this.g.perks.hurtMult();
    this.burnout += dmg;
    this.blame[src] = (this.blame[src] || 0) + dmg;
    this.lastHitBy = src;
    this.sinceHit = 0;
    this.g.shake = Math.max(this.g.shake, 0.25);
    this.g.audio.sfx('hurt');
    this.tellOnce('hurt', 'Burnout');
    this.g.economy.comboHit();
    this.g.hud.jolt();
    if (effect === 'slow' && !this.g.perks.has('walking')) {
      this.slowT = 3;
      this.tellOnce('slow', 'Slowed');
    } else if (effect === 'stun') {
      this.stunT = 1.3;
      this.tellOnce('stun', 'Stuck in a meeting');
    }
    if (this.burnout >= 100) {
      if (this.g.perks.saveFromBurnout()) return;
      this.burnout = 100;
      this.g.end('burnout');
    }
  }

  heal(n) {
    this.burnout = Math.max(0, this.burnout - n);
  }

  tellOnce(key, msg) {
    if (this.told[key]) return;
    this.told[key] = true;
    this.g.hud.float(this.pos, msg, 'bad');
  }

  // Outside forces (meeting pulls and so on).
  push(dx, dz) {
    if (this.shieldT > 0 || this.dashT > 0) return;
    this.pos.x += dx;
    this.pos.z += dz;
  }

  dash() {
    const m = this.moveDir();
    if (m.lengthSq() > 0) this.dashDir.copy(m);
    else {
      // No direction held: escape away from the nearest stakeholder, otherwise dash where we face.
      let best = 14 * 14, ax = 0, az = 0, found = false;
      for (const e of this.g.enemies) {
        if (e.ally || e.dead) continue;
        const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z;
        const d = dx * dx + dz * dz;
        if (d < best) { best = d; ax = dx; az = dz; found = true; }
      }
      if (found) this.dashDir.set(ax, 0, az).normalize();
      else this.dashDir.copy(this.facing);
    }
    this.dashT = 0.22;
    this.invisT = 1.6;
  }

  moveDir() {
    const k = this.g.input.keys, s = this.g.input.stick;
    const f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0) - s.y; // stick y is positive downwards
    const r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + s.x;
    const yaw = this.g.camYaw;
    const v = new THREE.Vector3(-Math.sin(yaw) * f + Math.cos(yaw) * r, 0, -Math.cos(yaw) * f - Math.sin(yaw) * r);
    if (v.lengthSq() > 0) v.normalize();
    return v;
  }

  // --- Auto-aim ---
  // Nearest living stakeholder within `range` that has a clear line to us (furniture does not block it).
  pickTarget(range) {
    let best = null, bd = range;
    for (const e of this.g.enemies) {
      if (e.ally || e.dead || !e.awake) continue;
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - e.radius;
      if (d < bd && this.clearTo(e.pos)) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  clearTo(p) {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const n = Math.ceil(Math.hypot(dx, dz) / 1.5);
    for (let i = 1; i < n; i++) {
      if (pointBlocked(this.pos.x + (dx * i) / n, this.pos.z + (dz * i) / n, this.g.world.colliders, 0, true)) return false;
    }
    return true;
  }

  faceTo(p) {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const l = Math.hypot(dx, dz);
    if (l > 0.001) this.facing.set(dx / l, 0, dz / l);
  }

  // True when someone is too far to punch but an email would reach them, and nobody is close.
  shouldMail() {
    return !this.pickTarget(LUNGE_RANGE + 1) && !!this.pickTarget(MAIL_RANGE - 6);
  }

  // "Hard No": lunges at the nearest stakeholder, then shoves everything in front of you.
  melee() {
    if (this.meleeCd > 0) return;
    const perks = this.g.perks;
    this.meleeCd = 0.4 * perks.attackSpeed();
    const t = this.pickTarget(LUNGE_RANGE);
    if (t) {
      this.faceTo(t.pos);
      const d = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      const step = Math.max(0, d - t.radius - 2.2);
      this.pos.addScaledVector(this.facing, step);
      resolveCircle(this.pos, this.radius, this.g.world.colliders);
    }
    const big = perks.has('hardstop');
    const hits = this.g.combat.melee(this.pos, this.facing, big ? 5.1 : 3.4, 0.3, perks.attackDmg((big ? 41 : 30) * (this.g.run.job.punch || 1)), 12);
    if (hits && perks.has('boundaries')) this.heal(2 * hits);
    this.g.stats.punches++;
    this.parts.armR.rotation.x = -2.2;
  }

  // "Reply-All": sends an email at the nearest stakeholder it can see.
  shot() {
    if (this.shotCd > 0) return;
    const perks = this.g.perks;
    this.shotCd = 0.55 * perks.attackSpeed();
    this.mailed = true;
    const t = this.pickTarget(MAIL_RANGE);
    if (t) this.faceTo(t.pos);
    const dmg = perks.attackDmg(14 * (this.g.run.job.mail || 1));
    for (const a of perks.has('cc') ? [0, -0.24, 0.24] : [0]) {
      const c = Math.cos(a), s = Math.sin(a), f = this.facing;
      this.g.combat.shoot({
        x: this.pos.x + f.x * 0.8, z: this.pos.z + f.z * 0.8, dir: { x: f.x * c - f.z * s, z: f.x * s + f.z * c },
        speed: 26, dmg, friendly: true, color: C.you, size: 0.55, splash: 3.2, life: 1.6, mail: true, bounce: perks.has('storm') ? 2 : 0,
      });
    }
    this.g.audio.sfx('shoot');
  }

  // Whichever attack was pressed last is the one that fires. They share a rhythm, so holding both is not a free double attack.
  attack() {
    if (this.meleeCd > 0 || this.shotCd > 0) return;
    const id = this.g.input.attacks.at(-1);
    if (id === 'melee') this.melee();
    else if (id === 'shot') this.shot();
  }

  update(dt) {
    const g = this.g;
    this.meleeCd -= dt;
    this.shotCd -= dt;
    this.slowT -= dt;
    this.stunT -= dt;
    this.invisT -= dt;
    this.shieldT -= dt;
    this.dashT -= dt;
    this.hitCd -= dt;
    this.sinceHit += dt;
    if (this.sinceHit > 5 && !g.perks.has('hustle')) this.burnout = Math.max(0, this.burnout - (g.perks.has('pto') ? 12 : 4) * dt);

    const m = this.moveDir();
    this.stillT = m.lengthSq() > 0 || this.dashT > 0 ? 0 : this.stillT + dt;
    if (this.stillT > 0.5 && g.perks.has('quiet')) this.heal(5 * dt);

    // Facing: the mouse on desktop; on a phone, the nearest stakeholder, else the way you are walking.
    if (this.stunT <= 0) {
      if (g.touch) {
        const t = this.pickTarget(16);
        if (t) this.faceTo(t.pos);
        else if (m.lengthSq() > 0) this.facing.copy(m);
      } else {
        const aim = g.input.aim;
        const ax = aim.x - this.pos.x, az = aim.z - this.pos.z;
        const al = Math.hypot(ax, az);
        if (al > 0.3) this.facing.set(ax / al, 0, az / al);
      }
    }

    let moving = false;
    if (this.dashT > 0) {
      this.pos.addScaledVector(this.dashDir, 30 * dt);
      moving = true;
    } else if (this.stunT <= 0 && m.lengthSq() > 0) {
      this.pos.addScaledVector(m, 9 * g.perks.moveSpeed() * (this.slowT > 0 ? 0.5 : 1) * dt);
      moving = true;
    }
    resolveCircle(this.pos, this.radius, g.world.colliders);
    // Nothing may push or lunge you out of the room you are in.
    const r = g.bounds();
    this.pos.x = Math.max(r.minX + 1, Math.min(r.maxX - 1, this.pos.x));
    this.pos.z = Math.max(r.minZ + 1, Math.min(r.maxZ - 1, this.pos.z));

    if (this.stunT <= 0) this.attack();

    this.group.position.copy(this.pos);
    this.group.rotation.y = Math.atan2(this.facing.x, this.facing.z);
    this.animT += dt;
    if (this.meleeCd < 0.2) animateWalk(this.parts, this.animT, moving);
    if (this.spinner) this.spinner.rotation.y += dt * (moving ? 22 : 5);
    this.shield.visible = this.shieldT > 0;
    const op = this.invisT > 0 ? 0.3 : 1;
    if (this.op !== op) {
      this.op = op;
      for (const mt of this.mats) {
        mt.transparent = op < 1;
        mt.opacity = op;
      }
    }
    const tint = this.stunT > 0 ? 0x555555 : this.slowT > 0 ? 0x2a0a30 : 0x000000;
    if (this.tint !== tint) {
      this.tint = tint;
      for (const mt of this.mats) mt.emissive.setHex(tint);
    }
  }
}
