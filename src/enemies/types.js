import * as THREE from 'three';
import { pick, rand } from '../util.js';
import { zoneAt } from '../world/office.js';
import { Q } from '../data/quips.js';
import { INK } from '../ink.js';

// Photocopied people: skin and hair are tones of grey. What they wear says how they are going to ruin your day.
const SKINS = [0xffffff, 0xe0e0e0, 0xc4c4c4, 0x8c8c8c, 0x5e5e5e];
const HAIRS = [0x111111, 0x111111, 0x3a3a3a, 0x8a8a8a, 0xeeeeee];
export const person = (o = {}) => () => ({ shirt: INK.threat, pants: INK.threat, skin: pick(SKINS), hair: pick(HAIRS), ...o });

function floorRing(r, color) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 4, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
  m.rotation.x = Math.PI / 2;
  m.position.y = 0.12;
  return m;
}

// The regular stakeholders. `value` is $M of Shareholder Value before the rank multiplier.
export const TYPES = {
  quickask: {
    name: 'Quick-Ask Colleague', hp: 30, speed: 6.6, contact: 5, value: 3, quips: Q.quickask, look: person(),
    onContact(e, g) {
      if (Math.random() < 0.35) {
        g.economy.addBacklog(1);
        g.hud.float(e.pos, '+1 ticket', 'bad');
      }
    },
  },
  evangelist: {
    name: 'Tool Evangelist', mailMult: 2, hp: 45, speed: 5, keepDist: 11, value: 6, quips: Q.evangelist,
    look: person({ shirt: INK.hot, pants: INK.hot, prop: { w: 0.5, h: 0.06, d: 0.7, color: 0x222222 } }),
    tick(e, g, dt, dist) {
      if (e.cd <= 0 && dist < 20) {
        e.cd = 2.4;
        g.combat.shoot({ x: e.pos.x, z: e.pos.z, dir: e.dir, speed: 13, dmg: 7, friendly: false, effect: 'slow', src: 'Tool Evangelist', color: INK.hot, size: 0.55 });
        g.audio.sfx('throw');
      }
    },
  },
  process: {
    name: 'Process Owner', hp: 90, speed: 3.6, contact: 8, value: 8, radius: 0.7, quips: Q.process,
    look: person({ shirt: INK.black, pants: INK.threat, scale: 1.2, prop: { w: 0.5, h: 0.7, d: 0.06, color: 0xffffff } }),
    tick(e, g, dt, dist) {
      if (e.cd <= 0 && dist < 20) {
        e.cd = 5;
        g.combat.addPuddle(g.player.pos.x, g.player.pos.z);
        e.say(pick(Q.processDrop), 1.6);
      }
    },
  },
  magnet: {
    name: 'Meeting Magnet', hp: 60, speed: 4.5, contact: 8, value: 8, quips: Q.magnet,
    look: person({ shirt: INK.weird, pants: INK.weird }),
    init(e) {
      e.ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.09, 4, 16), new THREE.MeshBasicMaterial({ color: INK.weird }));
      e.ring.rotation.x = Math.PI / 2;
      e.ring.position.y = 0.2;
      e.group.add(e.ring);
    },
    tick(e, g, dt, dist) {
      e.ring.rotation.z += dt * 3;
      // The calendar invite pulls you in.
      if (dist < 13 && dist > 1.6) g.player.push(-e.dir.x * 4.2 * dt, -e.dir.z * 4.2 * dt);
    },
  },
  aibot: {
    name: 'AI Agent', hp: 20, speed: 8.4, contact: 5, value: 0, radius: 0.45, quips: Q.aibot, height: 2.2,
    look: () => ({ shirt: INK.black, pants: INK.black, skin: INK.threat, hair: INK.black, scale: 0.7 }),
  },
  // An AI Agent that works the open-plan floor and is worth something, unlike the boss's.
  agent: {
    name: 'AI Agent', hp: 20, speed: 8, contact: 4, value: 2.5, radius: 0.45, quips: Q.aibot, height: 2.2,
    look: () => ({ shirt: INK.black, pants: INK.black, skin: INK.threat, hair: INK.black, scale: 0.7 }),
  },
  auditor: {
    name: 'Badge Auditor', hp: 80, speed: 4.2, contact: 7, value: 9, radius: 0.7, quips: Q.auditor, audits: 8,
    look: person({ shirt: INK.black, pants: INK.black, tie: INK.threat, scale: 1.15, prop: { w: 0.3, h: 0.6, d: 0.14, color: INK.threat } }),
    init(e) {
      e.ring = floorRing(8, INK.threat);
      e.group.add(e.ring);
    },
  },
  calibrator: {
    name: 'Calibrator', hp: 55, speed: 4.4, keepDist: 13, contact: 4, value: 11, quips: Q.calibrator,
    look: person({ shirt: 0xffffff, pants: INK.weird, prop: { w: 0.6, h: 0.45, d: 0.05, color: 0xffffff } }),
    tick(e, g) {
      if (e.cd > 0) return;
      e.cd = 2.2;
      let any = false;
      for (const o of g.enemies) {
        if (o === e || o.ally || o.dead || o.cfg.boss || o.hp >= o.maxHp || o.pos.distanceTo(e.pos) > 9) continue;
        o.hp = Math.min(o.maxHp, o.hp + 22);
        g.hud.float(o.pos, 'MEETS EXPECTATIONS', 'bad');
        any = true;
      }
      if (any) g.combat.ring(e.pos, 9, INK.weird, 0.5);
    },
  },
  // Your Own Intern: always an ally, never spawned by the Spawner.
  intern: {
    name: 'Your Intern', permanent: true, hp: 100, speed: 7.4, value: 0, height: 2.5,
    look: () => ({ shirt: INK.good, pants: INK.good, skin: pick(SKINS), hair: pick(HAIRS), scale: 0.85, prop: { w: 0.35, h: 0.45, d: 0.05, color: 0xffffff } }),
  },
};

// Keeps the floor supplied with stakeholders. A bigger backlog means faster spawns.
export class Spawner {
  constructor(g) {
    this.g = g;
    this.t = 2;
  }

  update(dt) {
    const g = this.g, eco = g.economy, pol = g.run.policy || {};
    this.t -= dt;
    if (this.t > 0) return;
    const crowded = g.perks.has('openoffice');
    this.t = Math.max(1.2, 4.5 - eco.backlog * 0.1 - eco.rank * 0.3) * (crowded ? 0.6 : 1) * (pol.spawn || 1);
    const zn = zoneAt(g.player.pos.x, g.player.pos.z);
    if (zn.id === 'exec' && eco.frozen) return; // the boss brings his own people
    let alive = 0;
    for (const e of g.enemies) if (!e.cfg.boss && !e.ally) alive++;
    const cap = Math.min(16, 5 + eco.rank * 2 + Math.floor(eco.backlog / 6)) + (crowded ? 5 : 0) + (pol.cap || 0);
    if (alive >= cap) return;
    const pool = ['quickask', 'quickask'];
    if (eco.rank >= 1) pool.push('evangelist', 'magnet');
    if (eco.rank >= 2) pool.push('process', 'evangelist');
    if (eco.rank >= 3) pool.push('process', 'magnet', 'auditor');
    if (eco.rank >= 4) pool.push('calibrator');
    if (pol.pool) pool.push(...pol.pool);
    const type = pool[Math.floor(g.run.rand('people') * pool.length)];
    for (let i = 0; i < 12; i++) {
      const pt = g.world.randomFreePoint(zn);
      const d = Math.hypot(pt.x - g.player.pos.x, pt.z - g.player.pos.z);
      if (d > 14 && d < 36) {
        g.spawn(type, pt.x, pt.z);
        return;
      }
    }
  }
}
