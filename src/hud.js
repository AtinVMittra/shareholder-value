import * as THREE from 'three';
import { fmtSV } from './util.js';
import { zoneAt } from './world/office.js';
import { RANKS } from './data/quips.js';
import { SKILLS, ATTACKS } from './skills.js';
import { Screens, esc } from './screens.js';
import { icon } from './icons.js';

const v = new THREE.Vector3();

// Everything drawn over the 3D view during a run. The full-screen menus are in screens.js.
export class Hud extends Screens {
  constructor(g) {
    super(g);
    this.bubbles = [];
    this.floats = [];
    const ui = document.getElementById('ui');
    ui.innerHTML = `
      <svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.500" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="1" seed="9"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 6.600"/><feComposite in="d" operator="in"/></filter></svg>
      <div id="hud" class="hidden">
        <div id="singe"></div>
        <div id="badge">
          <div class="b-top">
            <div class="b-you"><div class="rank" id="h-rank"></div><div class="sv" id="h-sv"></div></div>
            <div class="b-clock"><div class="q" id="h-q"></div><div class="timer" id="h-timer"></div></div>
            <div class="b-tray"><div class="small">Backlog</div><div class="backlog" id="h-backlog"></div></div>
          </div>
          <div class="meter"><span id="h-goal"></span><div class="bar" id="h-bar"><div id="h-promo"></div></div></div>
          <div class="meter"><span>Burnout</span><div class="candle"><div class="wax" id="h-burn"><i></i><i></i></div></div></div>
          <div id="h-obj"></div><div id="h-way">➜</div>
        </div>
        <div id="combo"><b></b><span></span><div class="bar"><div></div></div></div>
        <div id="callout"></div>
        <div class="bottom">
          <div class="slots" id="h-slots"></div>
        </div>
        <div id="pausefx"><span id="pausefx-t"></span></div>
        <div id="hint" role="status"></div>
        <div id="toasts"></div>
        <div id="layer"></div>
        <div id="jolt"></div>
      </div>
      <div id="screen"></div>`;
    const cache = {};
    this.el = (id) => (cache[id]?.isConnected ? cache[id] : (cache[id] = document.getElementById(id)));
    this.hud = this.el('hud');
    this.screen = this.el('screen');
    this.layer = this.el('layer');
    this.screen.addEventListener('pointerdown', (e) => (this.pressed = e.target.closest('[data-act]')), true);

    this.el('h-slots').innerHTML = ATTACKS
      .map((s) => `<div class="slot${s.basic ? ' basic' : ''}" data-id="${s.id}" title="${s.name}"><div class="cd"></div>${icon(s.icon)}<b>${s.key}</b><span class="nm">${s.name}</span></div>`)
      .join('');
    this.slotEls = [...this.el('h-slots').children];
    // Attacks on the bar work like the mouse buttons: press and hold.
    this.el('h-slots').addEventListener('pointerdown', (e) => {
      const slot = e.target.closest('.slot.basic');
      if (!slot || this.g.state !== 'play') return;
      this.g.press(slot.dataset.id);
      const up = () => {
        this.g.release(slot.dataset.id);
        for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, up);
      };
      for (const t of ['pointerup', 'pointercancel']) addEventListener(t, up);
    });
    // Skills on the bar go off as soon as you click or tap them.
    this.el('h-slots').addEventListener('click', (e) => {
      const slot = e.target.closest('.slot');
      if (!slot || slot.classList.contains('basic') || this.g.state !== 'play') return;
      if (slot.classList.contains('locked')) this.toast('Locked. Your next promotion comes with a skill.');
      else this.g.skills.castId(slot.dataset.id);
    });
  }

  // Clear away everything that belonged to the last run.
  resetRun() {
    for (const q of [...this.bubbles, ...this.floats]) q.el.remove();
    this.bubbles = [];
    this.floats = [];
    this.fresh = this.hint = this.hintOn = null;
    this.hintHold = this.nudgeT = 0;
    this.endKind = null;
    this.offered = 0;
    this.passed = false;
    this.el('toasts').innerHTML = '';
    this.el('hint').classList.remove('on');
    this.el('callout').classList.remove('show');
    for (const el of this.hud.querySelectorAll('.nudge')) el.classList.remove('nudge');
  }

  // --- Things that pop up ---
  toast(msg) {
    const box = this.el('toasts');
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = msg;
    box.appendChild(d);
    while (box.children.length > 1) box.firstChild.remove();
    setTimeout(() => d.remove(), 3400);
  }

  replay(el, cls = 'show') {
    el.classList.remove(cls);
    void el.offsetWidth; // restart the animation
    el.classList.add(cls);
  }

  // A big rubber stamp over the action.
  callout(text) {
    const el = this.el('callout');
    el.textContent = text;
    el.style.setProperty('--r', `${(Math.random() * 10 - 7).toFixed(1)}deg`);
    this.replay(el);
  }

  clockNote(text) {
    const d = document.createElement('div');
    d.className = 'clocknote';
    d.textContent = text;
    this.el('h-timer').parentNode.appendChild(d);
    setTimeout(() => d.remove(), 1800);
  }

  jolt() {
    this.replay(this.el('jolt'));
  }

  // Speech bubble that follows a character.
  bubble(obj, text, dur = 2.6, height = 2.9) {
    let b = this.bubbles.find((q) => q.obj === obj);
    if (!b) {
      if (this.bubbles.length >= (this.g.touch ? 2 : 3)) return;
      const el = document.createElement('div');
      el.className = 'bubble';
      this.layer.appendChild(el);
      b = { obj, el };
      this.bubbles.push(b);
    }
    b.el.textContent = text;
    b.t = dur;
    b.h = height;
  }

  // Short text that floats up from a spot in the world.
  float(pos, text, cls = '') {
    if (this.floats.length > 24) return;
    const el = document.createElement('div');
    el.className = 'float ' + cls;
    el.textContent = text;
    this.layer.appendChild(el);
    this.floats.push({ el, x: pos.x + (Math.random() - 0.5), z: pos.z, y: 2.6, t: 0 });
  }

  place(el, x, y, z) {
    v.set(x, y, z).project(this.g.camera);
    if (v.z > 1) {
      el.style.display = 'none';
      return;
    }
    el.style.display = '';
    el.style.transform = `translate(-50%,-100%) translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`;
  }

  // --- Every frame ---
  update(dt) {
    const g = this.g, eco = g.economy, p = g.player;
    const next = eco.next();
    this.el('h-rank').textContent = RANKS[eco.rank].title;
    this.el('h-sv').textContent = fmtSV(eco.sv);
    // The top bar is the money, until a boss turns up and it becomes their health.
    const boss = g.enemies.find((e) => e.cfg.boss && e.awake && !e.dead);
    const full = boss ? boss.hp / boss.maxHp : next ? (eco.sv - next.from) / (next.at - next.from) : 1;
    this.el('h-goal').textContent = boss ? 'Boss' : next ? `To ${fmtSV(next.at).replace(/\.0+(?=\D)/, '')}` : 'Boss';
    this.el('h-promo').style.width = `${Math.max(0, Math.min(1, full)) * 100}%`;
    this.el('h-bar').classList.toggle('boss', !!boss || !next);
    const t = Math.ceil(eco.timeLeft);
    this.el('h-q').textContent = eco.frozen ? 'Earnings call' : `${eco.quarterName()} ends in`;
    this.el('h-timer').textContent = eco.frozen ? 'LIVE' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    this.el('h-timer').classList.toggle('warn', !eco.frozen && t <= 45);
    const rival = g.run.rival;
    this.el('h-obj').textContent = eco.frozen ? (boss ? '' : 'Go to the Executive Floor')
      : rival ? `${rival.name}: ${rival.score.toLocaleString('en-US')}` : '';
    // An arrow to the last boss, so nobody has to hunt for the Executive Floor.
    const cvo = eco.frozen && !boss && g.enemies.find((e) => e.cfg.boss && !e.dead && !e.awake);
    this.el('h-way').style.display = cvo ? 'block' : 'none';
    if (cvo) {
      const m = g.camera.matrixWorld.elements, dx = cvo.pos.x - p.pos.x, dz = cvo.pos.z - p.pos.z;
      const right = dx * m[0] + dz * m[2], ahead = dx * -m[2] + dz * m[0]; // screen directions, on the floor
      this.el('h-way').style.transform = `rotate(${Math.atan2(ahead, right)}rad)`;
    }
    if (rival && !this.passed && eco.sv > rival.score && !eco.quarter) {
      this.passed = true;
      this.callout(`AHEAD OF ${rival.name.toUpperCase()}`);
    }
    this.el('h-backlog').textContent = eco.backlog;
    this.el('h-burn').style.width = `${100 - p.burnout}%`;
    this.el('h-burn').classList.toggle('hot', p.burnout > 65);
    this.el('singe').style.opacity = Math.max(0, (p.burnout - 65) / 35); // the edges of the screen warn you too

    // Synergy
    const combo = this.el('combo');
    combo.classList.toggle('on', eco.combo >= 2);
    if (eco.combo >= 2) {
      combo.children[0].textContent = `×${eco.comboMult().toFixed(1)}`;
      combo.children[1].textContent = 'Synergy';
      combo.children[2].firstChild.style.width = `${Math.max(0, eco.comboT / eco.comboWindow()) * 100}%`;
      combo.dataset.heat = eco.combo >= 15 ? 3 : eco.combo >= 7 ? 2 : 1;
      if (eco.combo > (this.lastCombo || 0)) this.replay(combo.children[0], 'pop');
    }
    this.lastCombo = eco.combo;

    if (this.fresh) {
      this.fresh.t -= dt;
      // The "new" glow ends once the skill is used, or after a few seconds.
      if (this.fresh.t <= 0 || g.skills.cds[this.fresh.id] > 0) this.fresh = null;
    }
    this.slotEls.forEach((el) => {
      const id = el.dataset.id;
      el.classList.toggle('fresh', !!this.fresh && this.fresh.id === id);
      let k;
      if (id === 'melee') k = p.meleeCd / (0.4 * g.perks.attackSpeed());
      else if (id === 'shot') k = p.shotCd / (0.55 * g.perks.attackSpeed());
      else {
        el.classList.toggle('locked', !g.skills.unlocked.has(id));
        k = g.skills.cds[id] / g.perks.cooldown(SKILLS.find((s) => s.id === id).cd);
      }
      if (el.classList.contains('basic')) el.classList.toggle('sel', g.input.attacks.at(-1) === id);
      el.firstChild.style.height = `${Math.max(0, Math.min(1, k)) * 100}%`;
    });
    const skillBtn = this.el('selbtn'), ready = SKILLS.some((s) => g.skills.unlocked.has(s.id) && !(g.skills.cds[s.id] > 0));
    skillBtn.style.display = g.skills.unlocked.size ? '' : 'none'; // phones: only there once you have a skill
    skillBtn.classList.toggle('cooling', !ready);
    this.nudge(dt, ready, skillBtn);

    // Strategic Pause: tint the screen and count it down.
    const pausing = g.skills.pauseT > 0;
    this.el('pausefx').classList.toggle('on', pausing);
    if (pausing) this.el('pausefx-t').textContent = `Strategic pause ${Math.ceil(g.skills.pauseT)}s`;

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.t -= dt;
      if (b.t <= 0 || b.obj.dead) {
        b.el.remove();
        this.bubbles.splice(i, 1);
      } else this.place(b.el, b.obj.pos.x, b.h, b.obj.pos.z);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      if (f.t > 1.1) {
        f.el.remove();
        this.floats.splice(i, 1);
      } else {
        this.place(f.el, f.x, f.y + f.t * 1.6, f.z);
        f.el.style.opacity = Math.min(1, 2.2 * (1 - f.t / 1.1));
      }
    }
  }

  // One-time nudges, each at the moment it is useful: send an email, then use a skill.
  nudge(dt, ready, skillBtn) {
    const g = this.g, p = g.player;
    this.nudgeT -= dt;
    if (this.nudgeT > 0) return;
    this.nudgeT = 0.25;
    const live = g.state === 'play' && g.time > 3 && !g.fan.isOpen;
    let want = null;
    if (live && !p.mailed && p.shouldMail()) want = 'mail';
    else if (live && ready && !g.skills.used && p.pickTarget(9)) want = 'skill';
    if (want) [this.hint, this.hintHold] = [want, 6];
    else this.hintHold = Math.max(0, this.hintHold - 1); // linger, so it does not flicker
    const done = this.hint === 'mail' ? p.mailed : g.skills.used;
    const on = !done && this.hintHold > 0 && !g.fan.isOpen ? this.hint : null;
    if (on === this.hintOn) return;
    this.hintOn = on;
    const first = SKILLS.find((s) => g.skills.unlocked.has(s.id));
    if (on) {
      this.el('hint').innerHTML = on === 'mail' ? '<b>Too far to punch?</b> Send an email.'
        : g.touch ? '<b>Hold Skills and slide</b> to use one' : `<b>Press ${first.key}</b> for ${first.name}, or hold E`;
    }
    this.el('hint').classList.toggle('on', !!on);
    this.el('mail').classList.toggle('nudge', on === 'mail');
    skillBtn.classList.toggle('nudge', on === 'skill');
    for (const el of this.slotEls) el.classList.toggle('nudge', on === 'mail' ? el.dataset.id === 'shot' : on === 'skill' && el.dataset.id === first.id);
  }
}
