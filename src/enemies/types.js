import * as THREE from 'three';
import { pick, rand } from '../util.js';
import { zoneAt } from '../world/office.js';
import { Q } from '../data/quips.js';
import { C } from '../palette.js';

const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
export const person = (o = {}) => () => ({ skin: pick(SKINS), collar: true, ...o });
const HOOD = 0x33403d;
// A desktop terminal that has learned to walk.
const bot = () => ({ shirt: C.white, skin: C.white, hair: C.white, scale: 0.72, wear: [[0.9, 0.75, 0.75, C.white, 0, 2.15, 0], [0.68, 0.48, 0.06, C.screen, 0, 2.18, 0.38, false, true]] });

function floorRing(r, color) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 4, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
  m.rotation.x = Math.PI / 2;
  m.position.y = 0.12;
  return m;
}

// The regular stakeholders. `value` is $M of Shareholder Value before the rank multiplier, and
// `win` is what the company just saved.
export const TYPES = {
  quickask: {
    name: 'Quick-Ask Colleague', win: 'Favour declined', hp: 30, speed: 6.6, contact: 5, value: 3, quips: Q.quickask,
    // A hoodie, and a coffee that is going to go cold.
    look: person({ collar: false, wear: [[0.74, 0.5, 0.2, HOOD, 0, 1.92, -0.32], [0.6, 0.26, 0.05, HOOD, 0, 1.12, 0.26], [0.18, 0.28, 0.18, C.white, 0, -0.85, 0.16, true]] }),
    onContact(e, g) {
      if (Math.random() < 0.35) {
        g.economy.addBacklog(1);
        g.hud.float(e.pos, '+1 ticket', 'bad');
      }
    },
  },
  evangelist: {
    name: 'Tool Evangelist', win: 'Tool rejected', mailMult: 2, hp: 45, speed: 5, keepDist: 11, value: 6, quips: Q.evangelist,
    // The vest, and a laptop that is always open.
    look: person({ collar: false, wear: [[1.04, 0.24, 0.66, HOOD, 0, 1.64, 0], [1.04, 0.24, 0.66, HOOD, 0, 1.36, 0], [1.04, 0.24, 0.66, HOOD, 0, 1.08, 0], [0.8, 0.56, 0.06, C.white, 0, 1.5, 0.74], [0.68, 0.44, 0.02, C.screen, 0, 1.5, 0.7, false, true]] }),
    tick(e, g, dt, dist) {
      if (e.cd <= 0 && dist < 20) {
        e.cd = 2.4;
        g.combat.shoot({ x: e.pos.x, z: e.pos.z, dir: e.dir, speed: 13, dmg: 7, friendly: false, effect: 'slow', src: 'Tool Evangelist', color: C.white, size: 0.55 });
        g.audio.sfx('throw');
      }
    },
  },
  process: {
    name: 'Process Owner', win: 'Form avoided', hp: 90, speed: 3.6, contact: 8, value: 8, radius: 0.7, quips: Q.process,
    // Broad, with a clipboard the size of the process.
    look: person({ scale: 1.2, wide: 1.3, wear: [[0.8, 1.05, 0.06, C.white, 0, 1.25, 0.5]] }),
    tick(e, g, dt, dist) {
      if (e.cd <= 0 && dist < 20) {
        e.cd = 5;
        g.combat.addPuddle(g.player.pos.x, g.player.pos.z);
        e.say(pick(Q.processDrop), 1.6);
      }
    },
  },
  magnet: {
    name: 'Meeting Magnet', win: 'Meeting cancelled', hp: 60, speed: 4.5, contact: 8, value: 8, quips: Q.magnet,
    // Stands in the middle of the meeting.
    look: person({ wear: [[0.16, 0.4, 0.34, C.white, -0.36, 2.08, 0], [0.16, 0.4, 0.34, C.white, 0.36, 2.08, 0]] }),
    init(e) {
      e.ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.09, 4, 16), new THREE.MeshBasicMaterial({ color: C.white }));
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
    look: bot,
  },
  // An AI Agent that works the open-plan floor and is worth something, unlike the boss's.
  agent: {
    name: 'AI Agent', win: 'Agent unplugged', hp: 20, speed: 8, contact: 4, value: 2.5, radius: 0.45, quips: Q.aibot, height: 2.2,
    look: bot,
  },
  auditor: {
    name: 'Badge Auditor', win: 'Audit dodged', hp: 80, speed: 4.2, contact: 7, value: 9, radius: 0.7, quips: Q.auditor, audits: 8,
    // A peaked cap and an enormous badge.
    look: person({ scale: 1.12, wear: [[0.74, 0.2, 0.74, C.white, 0, 2.5, 0], [0.7, 0.07, 0.3, C.suit, 0, 2.42, 0.46], [0.4, 0.52, 0.05, C.white, 0, 0.98, 0.29]] }),
    init(e) {
      e.ring = floorRing(8, C.white);
      e.group.add(e.ring);
    },
  },
  calibrator: {
    name: 'Calibrator', win: 'Curve ignored', hp: 55, speed: 4.4, keepDist: 13, contact: 4, value: 11, quips: Q.calibrator,
    // Carries a ruler taller than they are.
    look: person({ wear: [[0.16, 3.3, 0.06, C.white, 0.1, -0.45, 0.2, true]] }),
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
      if (any) g.combat.ring(e.pos, 9, C.white, 0.5);
    },
  },
  // Your Own Intern: always an ally, never spawned by the Spawner.
  intern: {
    name: 'Your Intern', permanent: true, hp: 100, speed: 7.4, value: 0, height: 2.5,
    look: person({ scale: 0.85, wear: [[0.6, 0.7, 0.3, C.white, 0, 1.35, -0.4]] }),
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
      if (d > 11 && d < 36) {
        g.spawn(type, pt.x, pt.z);
        return;
      }
    }
  }
}
