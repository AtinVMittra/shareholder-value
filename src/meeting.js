import * as THREE from 'three';
import { C, CARPET } from './palette.js';
import { ZONES } from './world/office.js';
import { buildRoom, AT, HALF } from './world/rooms.js';
import { REVIEWERS } from './enemies/boss.js';
import { makeHumanoid } from './util.js';
import { Q } from './data/quips.js';

const ease = (k) => k * k * (3 - 2 * k);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A performance review, start to finish: a short entrance, the 1:1 itself, and the moment they are convinced.
// `g.meeting` is the review you are in, or null on the office floor. Entrances and exits run while `g.state` is 'cine'.
export class Meeting {
  constructor(g, floor) {
    this.g = g;
    this.zone = ZONES[floor];
    this.id = REVIEWERS[floor];
    this.shot = null;
    this.said = 0;
    this.moveT = 0;
    this.t = 0;
  }

  // --- In ---
  start() {
    const g = this.g, p = g.player;
    g.clearInput();
    g.combat.clear();
    g.economy.clearTickets();
    // Everybody else waits outside, your own intern included.
    this.outside = g.enemies.filter((e) => e.cfg.permanent && !e.dead);
    for (const e of g.enemies) if (!this.outside.includes(e)) e.retire();
    for (const e of this.outside) e.group.visible = false;
    g.enemies = [];
    g.skills.endPause();
    this.room = buildRoom(g.scene, this.id, this.zone.id);
    g.world.colliders.push(...this.room.colliders);
    g.camYaw = 0;
    p.pos.set(AT - 1.3, 0, 4.4);
    p.facing.set(0, 0, -1);
    p.heal(40); // a deep breath, but you bring the rest of the day in with you
    p.settle();
    this.boss = g.spawn(this.id, AT + (this.id === 'legacy' ? 0 : 1.3), this.id === 'legacy' ? -6.4 : -5.4);
    if (g.economy.quarter) this.boss.hp = this.boss.maxHp = Math.max(this.boss.maxHp, 900 * g.perks.enemyHp(true));
    this.boss.cd = 1;
    this.boss.cd2 = 3.5;
    g.air(CARPET[this.zone.id].css, 45, 130);
    g.audio.sfx('boss');
    const up = this.id === 'cvo' ? 4.4 : 0; // the last one comes down the stairs
    this.play({
      dur: 2.6, kicker: 'Your performance review', title: this.boss.cfg.name,
      from: V(1.2, 1.5, 15.6), to: V(0.5, 1.7, 14.2), look: V(0.4, this.boss.cfg.eye + 0.3, -5), fov: 45,
      tick: (k) => {
        if (!up) return;
        const walk = Math.max(0, 1 - k * 1.35);
        this.boss.group.position.set(AT + 1.3 * (1 - walk), up * walk, -5.4 - 17 * walk);
      },
      done: () => (g.state = 'play'),
    });
  }

  // --- During ---
  update(dt) {
    this.t += dt;
    for (const [o, y, x] of this.room.bobbing) o.position.y = y + Math.sin(this.t * 1.2 + x) * 0.25;
    this.slide(dt);
    // They come round a little at a time.
    const f = this.boss.hp / this.boss.maxHp, step = f < 0.3 ? 2 : f < 0.65 ? 1 : 0;
    if (step > this.said) this.boss.say(Q.swayed[step - 1], 1.6);
    this.said = Math.max(this.said, step);
  }

  convinced() {
    return Math.max(0, Math.min(1, 1 - this.boss.hp / this.boss.maxHp));
  }

  // The Reorg: every desk picks a new spot, shudders, and goes there.
  shuffle() {
    const spots = [[-5.4, -5], [5.4, -5], [-5.4, 0], [5.4, 0], [0, 2.5], [-5.4, 5.5], [5.4, 5.5], [0, -2.5]].sort(() => Math.random() - 0.5);
    this.room.movers.forEach((m, i) => ([m.tx, m.tz] = spots[i]));
    this.moveT = 1.7;
    this.g.audio.sfx('boss');
  }

  slide(dt) {
    if (this.moveT <= 0) return;
    this.moveT -= dt;
    const p = this.g.player, shake = this.moveT > 1;
    for (const m of this.room.movers) {
      if (!shake) {
        const k = Math.min(1, dt * 7);
        const vx = (m.tx - m.x) * k, vz = (m.tz - m.z) * k;
        m.x += vx;
        m.z += vz;
        Object.assign(m.collider, { minX: AT + m.x - 2, maxX: AT + m.x + 2, minZ: m.z - 0.95, maxZ: m.z + 0.95 });
        if (Math.hypot(vx, vz) > dt * 5 && Math.abs(p.pos.x - AT - m.x) < 2.7 && Math.abs(p.pos.z - m.z) < 1.65) p.hurt(8, null, this.boss.cfg.name);
      }
      m.mesh.position.set(m.x + (shake ? (Math.random() - 0.5) * 0.16 : 0), 0, m.z);
    }
  }

  // --- Out ---
  won() {
    const g = this.g, e = this.boss, { pos } = e, x = pos.x - AT, cvo = this.id === 'cvo', back = { legacy: 15, cvo: 10 }[this.id] || 8.5;
    g.stats[this.id] = true;
    g.clearInput();
    g.combat.clear();
    g.skills.endPause();
    g.audio.sfx('kill');
    for (const m of e.mats) m.emissive.setHex(0);
    e.group.scale.copy(e.baseScale);
    e.group.rotation.set(0, 0, 0);
    if (this.id === 'legacy') for (const s of e.extra.smile) s.visible = true;
    let threw = false;
    this.play({
      dur: cvo ? 4 : 2, kicker: cvo ? 'He was the intern once' : e.cfg.name, title: 'Convinced', late: cvo ? 0.5 : 0.2,
      from: V(x + 2.6, 1.7, pos.z + back + 1.5), to: V(x + 0.8, 2, pos.z + back), look: V(x, e.cfg.eye - 0.6, pos.z), fov: 42,
      tick: (k, dt) => {
        g.combat.update(dt * (k < 0.25 ? 0.25 : 1), 0); // the last hit hangs in the air
        if (!threw && k > 0.12) {
          threw = true;
          g.combat.papers(pos, 30);
          g.audio.sfx('promo');
          if (cvo) this.undress(e);
        }
        const nod = Math.max(0, Math.sin(Math.max(0, k - 0.3) * (cvo ? 7 : 14)));
        if (cvo) {
          const down = ease(Math.min(1, Math.max(0, k - 0.15) * 4));
          e.group.position.y = -0.95 * down;
          for (const l of [e.parts.legL, e.parts.legR]) l.rotation.x = 1.5 * down;
        } else if (this.id === 'people') {
          for (const s of ['armL', 'armR']) e.parts[s].rotation.set(0, 0, s === 'armL' ? -2.6 : 2.6);
          e.group.position.y = Math.abs(Math.sin(k * 16)) * 0.5;
        } else if (e.parts) e.group.rotation.x = nod * 0.18;
      },
      done: () => {
        g.state = 'play';
        g.economy.reviewed();
      },
    });
  }

  // The suit comes off, and it was red all along.
  undress(e) {
    const g = this.g;
    e.group.traverse((o) => {
      if (o.isMesh && o.material.color.getHex() === C.suit) o.material.color.setHex(C.you);
    });
    e.parts.armL.rotation.x = e.parts.armR.rotation.x = 0;
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.7), new THREE.MeshLambertMaterial({ color: C.suit }));
      m.position.set(e.pos.x, 2.4, e.pos.z);
      m.castShadow = true;
      g.combat.toss(m, i / 9);
    }
  }

  // Cash out: you are in the suit now, and somebody new steps out of the lift.
  ending(done) {
    const g = this.g, p = g.player;
    this.clearRoom();
    g.combat.clear(); // his suit is still coming down
    g.enemies = [];
    this.room = buildRoom(g.scene, 'ending', 'pit');
    p.dress(9);
    p.pos.set(AT - 0.5, 0, -3);
    p.facing.set(0, 0, 1);
    p.settle();
    p.group.scale.setScalar(1.35);
    const kid = makeHumanoid({ shirt: C.you, hair: 0x141a19, skin: 0x8d5524 }).group;
    kid.position.set(0, 0, 15.6);
    kid.rotation.y = Math.PI;
    this.room.group.add(kid);
    g.air(CARPET.pit.css, 45, 130);
    this.play({
      dur: 4, kicker: 'Monday, 9:00', title: 'The new hire is here', late: 0.35,
      from: V(1.9, 3.2, -11), to: V(1.3, 3, -9.6), look: V(0, 2.1, 4), fov: 42,
      tick: (k) => {
        const open = ease(Math.min(1, Math.max(0, k - 0.12) * 4));
        this.room.doors.forEach((d, i) => (d.position.x = (i ? 1 : -1) * (1.02 + open * 2)));
        kid.position.z = 15.6 - ease(Math.min(1, Math.max(0, k - 0.35) * 2.2)) * 4;
      },
      done,
    });
  }

  // Back to the office. Whoever waited outside joins you.
  leave() {
    const g = this.g;
    this.clearRoom();
    g.combat.clear();
    g.enemies = this.outside;
    for (const e of this.outside) {
      const pt = g.world.randomFreePointNear(g.player.pos);
      e.pos.set(pt.x, 0, pt.z);
      e.group.visible = true;
    }
  }

  clearRoom() {
    const { world, scene } = this.g, mine = this.room.colliders;
    scene.remove(this.boss.group);
    for (const m of this.boss.mats) m.dispose();
    for (let i = world.colliders.length - 1; i >= 0; i--) if (mine.includes(world.colliders[i])) world.colliders.splice(i, 1);
    scene.remove(this.room.group);
    this.room.group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
  }

  // --- The camera work ---
  // `shot`: from, to and look are places in the room; `late` is when the words appear. A tap or any key skips it.
  play(shot) {
    const g = this.g;
    if (g.instant) return shot.done(); // tests skip the show
    this.shot = { ...shot, t: 0 };
    g.state = 'cine';
    g.hud.cine(shot);
  }

  skip() {
    if (this.shot && this.shot.t > 0.35) this.shot.t = this.shot.dur;
  }

  cine(dt) {
    const s = this.shot, g = this.g;
    if (!s) return;
    s.t += dt;
    const k = Math.min(1, s.t / s.dur);
    s.tick?.(k, dt);
    if (k >= 1) {
      this.shot = null;
      g.hud.cine(null);
      return s.done();
    }
    const at = s.from.clone().lerp(s.to, ease(k));
    g.film(at.x + AT, at.y, at.z, s.look.x + AT, s.look.y, s.look.z, s.fov);
  }
}
export { HALF };
