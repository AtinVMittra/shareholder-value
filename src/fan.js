import { SKILLS } from './skills.js';
import { icon } from './icons.js';

const SLOW = 0.05; // how fast the game runs while you are choosing
const RADIUS = 122; // from the middle of the fan to each skill
const DEAD = 36; // slide at least this far (px) before a skill is chosen; let go inside it to cancel
const TAP_MS = 350; // a quicker press than this leaves the fan open, so you can tap a skill instead of sliding
const rad = (deg) => (deg * Math.PI) / 180;

// The skill fan. Hold the button (or E), slide towards a skill, let go to use it. The game nearly freezes meanwhile.
// Every skill keeps the same direction for the whole game, so choosing one becomes a flick you can do without looking.
export class Fan {
  constructor(g) {
    this.g = g;
    this.isOpen = false;
    this.speed = 1; // eased game speed, read by the main loop
    this.pick = -1;
    this.pid = null; // the finger doing the choosing
    this.byKey = false;
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    this.btn = document.getElementById('selbtn');
    this.el = document.createElement('div');
    this.el.id = 'fan';
    this.el.innerHTML = `<div class="f-label"><b></b><span></span></div><div class="f-mid">Cancel</div>` +
      SKILLS.map((s, i) => `<button type="button" class="f-item" data-i="${i}" aria-label="${s.name}">${icon(s.icon)}<b></b></button>`).join('');
    document.getElementById('hud').appendChild(this.el);
    this.items = [...this.el.querySelectorAll('.f-item')];
    this.label = this.el.querySelector('.f-label');
    this.mid = this.el.querySelector('.f-mid');
    this.listen();
  }

  listen() {
    const g = this.g;
    this.btn.addEventListener('pointerdown', (e) => {
      if (g.state !== 'play' || this.pid !== null) return;
      e.preventDefault();
      const again = this.isOpen;
      if (!again) {
        const r = this.btn.getBoundingClientRect();
        // A quarter circle up and to the left, clear of the thumb and the edge of the screen.
        this.open(r.left + r.width / 2, r.top + r.height / 2, (i) => 200 - i * 29);
      }
      this.track(e, again);
    });
    this.el.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.f-item') || !this.isOpen || this.byKey || this.pid !== null) return;
      e.preventDefault();
      this.track(e, true);
      this.aim(e.clientX - this.x, e.clientY - this.y);
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.mouse = { x: e.clientX, y: e.clientY };
      if (!this.isOpen) return;
      if (e.pointerId === this.pid) this.aim(e.clientX - this.x, e.clientY - this.y);
      else if (this.byKey) this.aim(e.clientX - this.from.x, e.clientY - this.from.y);
    });
    addEventListener('pointerup', (e) => e.pointerId === this.pid && this.lift(e));
    addEventListener('pointercancel', (e) => e.pointerId === this.pid && this.close());
    // While choosing: a click uses the skill under the pointer, and a tap on the game itself closes the fan.
    addEventListener('mousedown', (e) => {
      if (!this.byKey) return;
      e.stopPropagation();
      e.preventDefault();
      this.use();
    }, true);
    addEventListener('pointerdown', (e) => {
      if (!this.isOpen || this.byKey || this.pid !== null) return;
      if (e.clientX < innerWidth * 0.45 && e.target === g.renderer.domElement) return; // the walking thumb
      if (!this.el.contains(e.target) && !this.btn.contains(e.target)) this.close();
    }, true);
  }

  track(e, again) {
    this.pid = e.pointerId;
    this.again = again; // the fan was already open when this press began
    this.slid = false;
    this.t0 = e.timeStamp; // when the finger landed, not when a slow frame got round to it
    try {
      e.target.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers cannot be captured; the window listeners still see them */
    }
  }

  lift(e) {
    this.aim(e.clientX - this.x, e.clientY - this.y); // a fast flick can end before its last move is seen
    this.pid = null;
    if (this.pick >= 0) return this.use();
    const quick = e.timeStamp - this.t0 < TAP_MS;
    if (this.slid || this.again || !quick) this.close();
  }

  // E on the keyboard: the fan is a full circle around the mouse, and any small movement picks a direction.
  key(down) {
    const g = this.g;
    if (!down) {
      if (this.byKey) this.use();
      return;
    }
    if (g.state !== 'play' || this.isOpen) return;
    if (!g.skills.unlocked.size) {
      g.hud.toast('No skills yet. Your next promotion comes with one.');
      return;
    }
    const m = this.mouse, pad = RADIUS + 40;
    const clamp = (v, max) => Math.max(pad, Math.min(max - pad, v));
    this.from = { ...m };
    this.open(clamp(m.x, innerWidth), Math.max(pad + 60, Math.min(innerHeight - pad, m.y)), (i) => 162 - i * 72);
    this.byKey = true;
  }

  open(x, y, angle) {
    this.isOpen = true;
    this.byKey = false;
    this.pick = -1;
    this.x = x;
    this.y = y;
    this.angles = SKILLS.map((_, i) => angle(i));
    this.items.forEach((el, i) => {
      el.style.left = `${x + Math.cos(rad(this.angles[i])) * RADIUS}px`;
      el.style.top = `${y - Math.sin(rad(this.angles[i])) * RADIUS}px`;
    });
    this.mid.style.left = `${x}px`;
    this.mid.style.top = `${y}px`;
    // The name sits above the fan, or beside it (on the roomier side) where there is no space above.
    const above = y - RADIUS - 44, side = above < 130, toRight = side && x < innerWidth / 2;
    const l = this.label.style, gap = RADIUS + 52;
    l.left = toRight ? `${x + gap}px` : 'auto';
    l.right = toRight ? 'auto' : `${side ? innerWidth - x + gap : Math.max(16, innerWidth - x - RADIUS)}px`;
    l.textAlign = toRight ? 'left' : 'right';
    l.bottom = `${innerHeight - (side ? y - 20 : above)}px`;
    this.el.style.setProperty('--x', `${x}px`);
    this.el.style.setProperty('--y0', `${y}px`);
    this.el.classList.add('on');
    document.body.classList.add('fan-open');
    this.g.audio.sfx('select');
    this.show();
  }

  close() {
    this.isOpen = false;
    this.byKey = false;
    this.pid = null;
    this.pick = -1;
    this.el.classList.remove('on');
    document.body.classList.remove('fan-open');
  }

  // Straight back to full speed: for menus, losing focus and the end of a run.
  reset() {
    this.close();
    this.speed = 1;
  }

  // Which skill is in this direction? Distance does not matter once you are out of the middle.
  aim(dx, dy) {
    let pick = -1;
    if (Math.hypot(dx, dy) > DEAD) {
      this.slid = true;
      const a = (Math.atan2(-dy, dx) * 180) / Math.PI;
      const reach = this.byKey ? 36 : 26;
      let best = reach;
      this.angles.forEach((b, i) => {
        const d = Math.abs(((a - b + 540) % 360) - 180);
        if (d <= best) { best = d; pick = i; }
      });
    }
    if (pick === this.pick) return;
    this.pick = pick;
    if (pick >= 0) {
      this.g.audio.sfx('tick');
      try {
        navigator.vibrate?.(8);
      } catch {
        /* vibration is optional */
      }
    }
    this.show();
  }

  use() {
    const s = SKILLS[this.pick];
    this.close();
    if (!s) return;
    if (!this.g.skills.unlocked.has(s.id)) this.g.hud.float(this.g.player.pos, 'Not unlocked yet', 'bad');
    else if (this.g.skills.cast(s)) this.speed = 1; // the skill lands at full speed
  }

  show() {
    const sk = this.g.skills, s = SKILLS[this.pick];
    this.items.forEach((el, i) => {
      const id = SKILLS[i].id, locked = !sk.unlocked.has(id), cd = sk.cds[id];
      el.classList.toggle('locked', locked);
      el.classList.toggle('cooling', !locked && cd > 0);
      el.classList.toggle('pick', i === this.pick);
      el.lastChild.textContent = locked ? '' : cd > 0 ? `${Math.ceil(cd)}s` : '';
    });
    const [name, text] = this.label.children;
    name.textContent = s ? s.name : 'Choose a skill';
    if (!s) text.textContent = this.g.touch ? 'Slide and let go, or tap one' : 'Move the mouse, then let go of E';
    else if (!sk.unlocked.has(s.id)) text.textContent = 'Locked. Promotions unlock skills.';
    else if (sk.cds[s.id] > 0) text.textContent = `Ready in ${Math.ceil(sk.cds[s.id])}s`;
    else text.textContent = s.short;
  }

  // Runs in real time. Slows down in about a tenth of a second and recovers just as fast.
  update(dt) {
    const to = this.isOpen ? SLOW : 1;
    this.speed += (to - this.speed) * Math.min(1, dt * 22);
    if (Math.abs(this.speed - to) < 0.005) this.speed = to;
    if (this.isOpen) this.show();
  }
}
