import * as THREE from 'three';
import { pick } from '../util.js';
import { Q } from '../data/quips.js';
import { C } from '../palette.js';
import { AT } from '../world/rooms.js';

// The five people who review you, one per floor. A review is just the two of you: they throw feedback, you answer it.
// `hp` is how much convincing they need. The fights use three kinds of attack from combat.js:
//   note  a piece of written feedback. Dodge it, email it away, or punch it back
//   shoot a small white block
//   drop  a dark circle on the floor that lands a moment later

// Feedback aimed at you, `n` pieces side by side.
function tell(e, g, n = 1, speed = 8, spread = 0.42) {
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * spread, c = Math.cos(a), s = Math.sin(a);
    g.combat.note({ x: e.pos.x, z: e.pos.z, vx: (e.dir.x * c - e.dir.z * s) * speed, vz: (e.dir.x * s + e.dir.z * c) * speed, text: pick(Q.feedback[e.cfg.id]), dmg: e.cfg.dmg, src: e.cfg.name });
  }
  g.audio.sfx('throw');
}

function burst(e, g, n, speed) {
  e.spin = (e.spin || 0) + 0.35;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + e.spin;
    g.combat.shoot({ x: e.pos.x, z: e.pos.z, dir: { x: Math.cos(a), z: Math.sin(a) }, speed, dmg: e.cfg.dmg * 0.7, friendly: false, src: e.cfg.name, color: C.white, size: 0.5, life: 4 });
  }
  g.audio.sfx('throw');
}

const drop = (e, g, x, z, r = 2.2) => g.combat.drop({ x, z, r, delay: 1, dmg: e.cfg.dmg, src: e.cfg.name });
const near = (v, by) => v + (Math.random() - 0.5) * by;

export const BOSSES = {
  // Moves the furniture, and you, whenever the plan changes.
  reorg: {
    id: 'reorg', name: 'The Reorg Consultant', boss: true, hp: 400, speed: 3.4, keepDist: 8, contact: 9, dmg: 9, radius: 0.95, height: 4.6, eye: 3.4,
    look: () => ({ skin: 0xe0ac69, hair: 0xd8d8d2, collar: true, scale: 1.7, wear: [[0.8, 0.6, 0.24, C.white, 0, -0.95, 0, true]] }),
    tick(e, g) {
      if (e.cd <= 0) {
        e.cd = 1.7;
        tell(e, g, e.hp < e.maxHp / 2 ? 2 : 1);
      }
      if (e.cd2 <= 0) {
        e.cd2 = 6.5;
        g.meeting.shuffle();
        e.say('Reorg.', 1.4);
      }
    },
  },

  // Never leaves the head of the table. The agenda comes to you.
  meeting: {
    id: 'meeting', name: 'The Meeting Host', boss: true, fixed: true, hp: 560, speed: 0, contact: 9, dmg: 9, radius: 0.95, height: 4.6, eye: 3.4,
    look: () => ({ skin: 0xf1c27d, hair: 0x141a19, collar: true, scale: 1.7, wear: [[0.16, 0.4, 0.34, C.white, -0.36, 2.08, 0], [0.16, 0.4, 0.34, C.white, 0.36, 2.08, 0]] }),
    tick(e, g, dt) {
      e.t = (e.t || 0) + dt;
      e.pos.x = AT + Math.sin(e.t * 0.7) * 5;
      e.group.rotation.y = Math.atan2(e.dir.x, e.dir.z);
      if (e.cd <= 0) {
        e.cd = 1.8;
        tell(e, g, 1, 9);
      }
      if (e.cd2 <= 0) {
        // A row of agenda items with one gap in it.
        e.cd2 = 5;
        const gap = Math.floor(Math.random() * 4);
        for (let i = 0; i < 4; i++) if (i !== gap) g.combat.note({ x: AT - 6.6 + i * 4.4, z: -9.5, vx: 0, vz: e.hp < e.maxHp / 2 ? 7.5 : 6, text: `Item ${i + 1}`, dmg: 9, src: e.cfg.name });
      }
    },
  },

  // Fun is mandatory. So are hugs.
  people: {
    id: 'people', name: 'The Head of People', boss: true, hp: 640, speed: 3.4, contact: 9, dmg: 7, radius: 0.95, height: 4.9, eye: 3.4,
    look: () => ({ skin: 0xffdbac, hair: 0x6b4423, shirt: C.white, pants: C.suit, scale: 1.7 }),
    tick(e, g, dt) {
      // A hug has a wind-up: arms out, then a run at you.
      if (e.cd <= 0 && !(e.hug > 0)) {
        e.cd = 4.2;
        e.hug = 1.5;
        e.say('Bring it in!', 1.2);
      }
      if (e.hug > 0) {
        e.hug -= dt;
        e.speed = e.hug > 0.65 ? 0 : 13;
      } else e.speed = e.cfg.speed;
      e.armsUp = e.hug > 0;
      if (e.cd2 <= 0) {
        e.cd2 = 3.4;
        tell(e, g, e.hp < e.maxHp / 2 ? 3 : 2, 7.5, 0.6);
        for (let i = 0; i < 2; i++) drop(e, g, near(g.player.pos.x, 7), near(g.player.pos.z, 7));
      }
    },
  },

  legacy: {
    id: 'legacy', name: 'The Legacy System', boss: true, fixed: true, hp: 860, speed: 0, contact: 10, dmg: 9, radius: 2.4, height: 7.4, eye: 4.6,
    build() {
      const group = new THREE.Group(), mats = [];
      const box = (w, h, d, c, x, y, z, glow) => {
        const m = glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c, flatShading: true });
        if (!glow) mats.push(m);
        const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
        o.position.set(x, y, z);
        o.castShadow = true;
        group.add(o);
        return o;
      };
      box(4.6, 5.6, 3.6, C.white, 0, 2.8, 0);
      box(5, 0.6, 4, C.suit, 0, 5.9, 0);
      box(3.6, 2.2, 0.2, C.screen, 0, 3.9, 1.82, true);
      for (const x of [-0.8, 0.8]) box(0.5, 0.5, 0.1, C.suit, x, 4.2, 1.95);
      const mouth = box(1.6, 0.2, 0.1, C.suit, 0, 3.3, 1.95);
      const smile = [-1, 1].map((s) => box(0.24, 0.34, 0.1, C.suit, s * 0.9, 3.46, 1.95));
      for (const s of smile) s.visible = false;
      for (let i = 0; i < 5; i++) box(3.4, 0.12, 0.1, C.suit, 0, 0.8 + i * 0.35, 1.83);
      return { group, mats, parts: null, extra: { mouth, smile } };
    },
    tick(e, g) {
      const p = g.player.pos;
      if (e.cd <= 0) {
        e.cd = 2.1;
        if ((e.turn = !e.turn)) tell(e, g, e.hp < e.maxHp / 2 ? 3 : 1, 9);
        else burst(e, g, 14, 8);
      }
      if (e.cd2 <= 0) {
        // The error spreads across the row you are standing in.
        e.cd2 = 4.4;
        const across = Math.random() < 0.5;
        for (let i = -1; i <= 1; i++) drop(e, g, p.x + (across ? i * 4.2 : 0), p.z + (across ? 0 : i * 4.2), 1.9);
      }
    },
  },

  cvo: {
    id: 'cvo', name: 'The Chief Vision Officer', boss: true, hp: 1250, speed: 4, keepDist: 6.5, contact: 11, dmg: 11, radius: 1, height: 5, eye: 3.6,
    look: () => ({ skin: 0xffdbac, hair: C.white, scale: 1.8, wear: [[0.62, 0.22, 0.62, C.suit, 0, 1.78, 0]] }),
    tick(e, g) {
      const f = e.hp / e.maxHp, ph = f > 0.66 ? 1 : f > 0.33 ? 2 : 3, p = g.player.pos;
      if (ph !== e.phase) {
        e.phase = ph;
        if (ph > 1) g.hud.callout(Q.cvoPhases[ph - 2]);
        e.speed = [4, 5, 6][ph - 1];
        e.cd = e.cd2 = 1.6;
        g.audio.sfx('boss');
      }
      if (e.cd <= 0) {
        e.cd = [1.6, 1.8, 1.5][ph - 1];
        tell(e, g, ph === 2 ? 1 : ph === 1 ? 2 : 3, 9 + ph);
      }
      if (e.cd2 <= 0) {
        e.cd2 = 3.6;
        if (ph === 2) for (let i = 0; i < 4; i++) drop(e, g, i ? near(p.x, 11) : p.x, i ? near(p.z, 11) : p.z, 2.4);
        else burst(e, g, ph === 1 ? 10 : 14, 9);
      }
    },
  },
};

// Who reviews you on each floor.
export const REVIEWERS = ['reorg', 'meeting', 'people', 'legacy', 'cvo'];
