import * as THREE from 'three';
import { C } from './palette.js';
import { makeLabel, pick, pointBlocked } from './util.js';
import { Q } from './data/quips.js';

// Attacks, projectiles, floor hazards and short-lived visual effects.
export class Combat {
  constructor(g) {
    this.g = g;
    this.projs = [];
    this.fx = [];
    this.puddles = [];
    this.projGeo = new THREE.BoxGeometry(1, 1, 1);
    this.mailGeo = new THREE.BoxGeometry(1.3, 0.8, 0.15);
    this.ringGeo = new THREE.RingGeometry(0.86, 1, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.arcGeo = new THREE.RingGeometry(1.1, 3.4, 10, 1, Math.PI / 2 - 1.2, 2.4);
    this.arcGeo.rotateX(-Math.PI / 2);
    this.paperGeo = new THREE.PlaneGeometry(0.42, 0.56);
    this.paperMat = new THREE.MeshBasicMaterial({ color: C.white, side: THREE.DoubleSide });
    this.sheets = [];
    this.puddleGeo = new THREE.CylinderGeometry(1, 1, 0.06, 14);
  }

  // "Hard No": hits every stakeholder in an arc in front of the player. Returns how many it hit.
  melee(origin, dir, range, cosArc, dmg, kb) {
    const g = this.g;
    let hits = 0;
    for (const e of g.enemies) {
      if (e.ally || e.dead) continue;
      const dx = e.pos.x - origin.x, dz = e.pos.z - origin.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d - e.radius > range) continue;
      if (d > 1.2 && (dx / d) * dir.x + (dz / d) * dir.z < cosArc) continue;
      e.damage(dmg, dir, kb);
      hits++;
    }
    // Punch written feedback and it goes back where it came from, with an answer on it.
    for (const pr of this.projs) {
      if (!pr.note || pr.friendly) continue;
      const dx = pr.mesh.position.x - origin.x, dz = pr.mesh.position.z - origin.z;
      if (Math.abs(dx) > pr.hw + range * 0.6 || Math.abs(dz) > range + 0.6 || dx * dir.x + dz * dir.z < -1.4) continue;
      this.sendBack(pr, dmg * 1.6);
      hits++;
    }
    const m = new THREE.Mesh(this.arcGeo, new THREE.MeshBasicMaterial({ color: C.you, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(origin.x, 1.1, origin.z);
    const reach = range / 3.4; // the arc is drawn for the standard reach
    // The arc is built around +Z after the flat rotation; turn it to face `dir`.
    m.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
    g.scene.add(m);
    this.fx.push({ mesh: m, t: 0, dur: 0.16, step: (k) => { m.material.opacity = 0.8 * (1 - k); m.scale.setScalar(reach * (0.8 + k * 0.4)); } });
    g.audio.sfx('swing');
    return hits;
  }

  shoot({ x, z, dir, speed, dmg, friendly, color, size = 0.5, life = 3, effect, splash = 0, mail = false, src, bounce = 0, skip = null }) {
    const mat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35, flatShading: true });
    const mesh = new THREE.Mesh(mail ? this.mailGeo : this.projGeo, mat);
    mesh.scale.setScalar(size);
    mesh.position.set(x, 1.3, z);
    if (mail) mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.g.scene.add(mesh);
    this.projs.push({ mesh, vx: dir.x * speed, vz: dir.z * speed, dmg, friendly, life, effect, splash, r: size * 0.6, mail, src, bounce, skip });
  }

  // --- Performance reviews ---
  // A piece of feedback, in writing. `hw` is half its width.
  note({ x, z, vx, vz, text, dmg, src }) {
    const mesh = makeLabel(text, 1);
    mesh.position.set(x, 1.5, z);
    mesh.material.depthTest = false; // furniture never hides a word
    mesh.renderOrder = 5;
    this.g.scene.add(mesh);
    this.projs.push({ mesh, vx, vz, dmg, friendly: false, life: 5, r: 0.5, hw: mesh.scale.x / 2, src, note: true });
  }

  sendBack(pr, dmg) {
    const g = this.g, boss = g.meeting?.boss, { x, y, z } = pr.mesh.position;
    if (!boss) return;
    g.scene.remove(pr.mesh);
    this.drained(pr.mesh);
    pr.mesh = makeLabel(pick(Q.replies), 1, '#d93a22', '#ffffff');
    pr.mesh.position.set(x, y, z);
    g.scene.add(pr.mesh);
    const dx = boss.pos.x - x, dz = boss.pos.z - z, l = Math.hypot(dx, dz) || 1;
    Object.assign(pr, { friendly: true, dmg, vx: (dx / l) * 24, vz: (dz / l) * 24, life: 2, hw: 0.6 });
    g.stats.answered = (g.stats.answered || 0) + 1;
    g.audio.sfx('stamp');
    g.hitStop = Math.max(g.hitStop, 0.05);
  }

  drained(mesh) {
    mesh.material.map?.dispose();
    mesh.material.dispose();
  }

  // A dark circle fills up on the floor, then lands.
  drop({ x, z, r, delay, dmg, src }) {
    const p = this.g.player;
    const rim = new THREE.Mesh(this.puddleGeo, new THREE.MeshBasicMaterial({ color: C.suit, transparent: true, opacity: 0.22, depthWrite: false }));
    rim.scale.set(r, 1, r);
    rim.position.set(x, 0.04, z);
    const fill = new THREE.Mesh(this.puddleGeo, new THREE.MeshBasicMaterial({ color: C.suit, transparent: true, opacity: 0.6, depthWrite: false }));
    fill.position.set(x, 0.06, z);
    this.g.scene.add(rim, fill);
    this.fx.push({ mesh: rim, t: 0, dur: delay, step: () => {} });
    this.fx.push({ mesh: fill, t: 0, dur: delay, hostile: true, step: (k) => {
      fill.scale.set(r * k, 1, r * k);
      if (k < 1) return;
      this.ring({ x, z }, r * 1.2, C.white, 0.25);
      if (Math.hypot(p.pos.x - x, p.pos.z - z) < r + 0.2) p.hurt(dmg, null, src);
    } });
  }

  // Something solid flies off and lands on the floor.
  toss(m, turn) {
    const a = turn * Math.PI * 2;
    this.g.scene.add(m);
    this.sheets.push({ m, vx: Math.cos(a) * 5, vz: Math.sin(a) * 5, vy: 7, spin: 6, t: -9, heavy: true });
  }

  // Everything in the air and on the floor goes.
  clear() {
    for (const list of [this.projs, this.fx, this.puddles]) for (let i = list.length - 1; i >= 0; i--) this.kill(list, i);
    for (const s of this.sheets) this.g.scene.remove(s.m);
    this.sheets = [];
  }

  // A shockwave that damages and knocks back everyone within `radius`.
  blast(pos, radius, dmg, color) {
    const g = this.g;
    this.ring(pos, radius, color, 0.45);
    g.shake = 0.4;
    for (const e of [...g.enemies]) {
      if (e.ally || e.dead) continue;
      const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < radius + e.radius) e.damage(dmg, { x: dx / d, z: dz / d }, 26);
    }
  }

  // "Reply Storm": the email carries on to the nearest stakeholder who has not had it yet.
  bounce(pr, from) {
    const skip = [...(pr.skip || []), from];
    let best = null, bd = 11;
    for (const e of this.g.enemies) {
      if (e.ally || e.dead || !e.awake || skip.includes(e)) continue;
      const d = Math.hypot(e.pos.x - from.pos.x, e.pos.z - from.pos.z);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return;
    const x = pr.mesh.position.x, z = pr.mesh.position.z;
    const dx = best.pos.x - x, dz = best.pos.z - z, l = Math.hypot(dx, dz) || 1;
    this.shoot({ x, z, dir: { x: dx / l, z: dz / l }, speed: 26, dmg: pr.dmg, friendly: true, color: C.you, size: 0.45, splash: pr.splash, life: 0.8, mail: true, bounce: pr.bounce - 1, skip });
  }

  // Paperwork goes everywhere when somebody is let go.
  papers(pos, n) {
    for (let i = 0; i < n && this.sheets.length < 90; i++) {
      const m = new THREE.Mesh(this.paperGeo, this.paperMat);
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 4;
      m.position.set(pos.x, 1.2 + Math.random(), pos.z);
      m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      this.g.scene.add(m);
      this.sheets.push({ m, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4 + Math.random() * 4, spin: 4 + Math.random() * 8, t: 0 });
    }
  }

  addPuddle(x, z) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
    const mesh = new THREE.Mesh(this.puddleGeo, mat);
    mesh.scale.set(1.9, 1, 1.9);
    mesh.position.set(x, 0.05, z);
    this.g.scene.add(mesh);
    this.puddles.push({ mesh, x, z, r: 1.9, t: 0, life: 8 });
  }

  // Expanding ring on the floor.
  ring(pos, radius, color, dur) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(pos.x, 0.15, pos.z);
    this.g.scene.add(m);
    this.fx.push({ mesh: m, t: 0, dur, step: (k) => { m.scale.setScalar(0.3 + k * radius); m.material.opacity = 0.9 * (1 - k); } });
  }

  kill(list, i) {
    const o = list[i];
    this.g.scene.remove(o.mesh);
    if (o.note) this.drained(o.mesh);
    else o.mesh.material.dispose();
    list.splice(i, 1);
  }

  // dt is real time (player things); edt is slowed by Strategic Pause (stakeholder things).
  update(dt, edt) {
    const g = this.g, p = g.player;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i];
      const step = pr.friendly ? dt : edt;
      pr.mesh.position.x += pr.vx * step;
      pr.mesh.position.z += pr.vz * step;
      if (!pr.mail && !pr.note) {
        pr.mesh.rotation.x += step * 6;
        pr.mesh.rotation.y += step * 4;
      }
      pr.life -= step;
      const x = pr.mesh.position.x, z = pr.mesh.position.z;
      let hit = pr.life <= 0 || pointBlocked(x, z, g.world.colliders, 0, true);
      // An email and a piece of feedback cancel each other out.
      const met = !hit && pr.mail && this.projs.find((o) => o.note && !o.friendly && o.life > 0 && Math.abs(o.mesh.position.x - x) < o.hw + 0.3 && Math.abs(o.mesh.position.z - z) < 0.9);
      if (met) {
        met.life = pr.life = 0;
        this.papers(pr.mesh.position, 2);
        hit = true;
      }
      if (!hit && pr.friendly) {
        for (const e of g.enemies) {
          if (e.ally || e.dead || pr.skip?.includes(e)) continue;
          if (Math.hypot(e.pos.x - x, e.pos.z - z) < e.radius + pr.r + 0.2) {
            if (pr.bounce > 0) this.bounce(pr, e);
            const soft = pr.mail && e.cfg.mailMult; // some people cannot resist an email
            if (soft) this.g.hud.float(e.pos, 'Inbox overload', 'good');
            e.damage(pr.dmg * (soft || 1), { x: pr.vx, z: pr.vz, norm: true }, 5);
            hit = true;
            break;
          }
        }
      } else if (!hit && p.invisT <= 0 && (pr.note ? Math.abs(p.pos.x - x) < pr.hw + 0.25 && Math.abs(p.pos.z - z) < 0.85 : Math.hypot(p.pos.x - x, p.pos.z - z) < p.radius + pr.r)) {
        p.hurt(pr.dmg, pr.effect, pr.src);
        hit = true;
      }
      if (hit) {
        if (pr.friendly && pr.splash && pr.life > 0) {
          // "Reply-All": everyone nearby gets a copy.
          this.ring(pr.mesh.position, pr.splash, C.you, 0.25);
          for (const e of g.enemies) {
            if (e.ally || e.dead) continue;
            if (Math.hypot(e.pos.x - x, e.pos.z - z) < pr.splash + e.radius) e.damage(9, null, 0);
          }
        }
        this.kill(this.projs, i);
      }
    }

    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += f.hostile ? edt : dt;
      f.step(Math.min(1, f.t / f.dur));
      if (f.t >= f.dur) this.kill(this.fx, i);
    }

    for (let i = this.sheets.length - 1; i >= 0; i--) {
      const s = this.sheets[i];
      s.t += dt;
      if (s.m.position.y > 0.08) {
        s.vy = Math.max(-2.2, s.vy - 14 * dt); // paper falls slowly
        s.m.position.x += s.vx * dt;
        s.m.position.y += s.vy * dt;
        s.m.position.z += s.vz * dt;
        s.vx *= 1 - 1.5 * dt;
        s.vz *= 1 - 1.5 * dt;
        s.m.rotation.x += s.spin * dt;
        s.m.rotation.z += s.spin * 0.6 * dt;
      } else s.m.rotation.set(s.heavy ? 0 : -Math.PI / 2, 0, s.heavy ? 0 : s.m.rotation.z);
      if (s.t > 2.6) {
        g.scene.remove(s.m);
        this.sheets.splice(i, 1);
      }
    }

    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      pd.t += edt;
      const armed = pd.t > 0.9;
      pd.mesh.material.opacity = armed ? 0.85 : 0.3 + 0.2 * Math.sin(pd.t * 20);
      if (armed && p.shieldT <= 0 && p.dashT <= 0 && Math.hypot(p.pos.x - pd.x, p.pos.z - pd.z) < pd.r) {
        p.hurt(5, 'stun', 'Process Owner');
        g.hud.float(p.pos, 'Stuck in approvals', 'bad');
        this.kill(this.puddles, i);
      } else if (pd.t > pd.life) {
        this.kill(this.puddles, i);
      }
    }
  }
}
