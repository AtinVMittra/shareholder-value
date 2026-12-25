// Phone controls: a joystick on the left thumb, a button for each of the two attacks on the right thumb,
// and, once a skill is unlocked, a button that opens the skills menu.
export function initTouch(g) {
  const hud = document.getElementById('hud');
  const wrap = document.createElement('div');
  wrap.id = 'touch';
  wrap.innerHTML = `
    <div id="stickhint" aria-hidden="true"><i>▲</i><i>▼</i><i>◀</i><i>▶</i><div class="pad"></div></div>
    <div id="stick" style="display:none"><div id="knob"></div></div>
    <button id="selbtn" type="button" aria-label="Use a skill" style="display:none"><i>⚡</i><span>Skills</span></button>
    <button id="mail" class="atk" type="button"><i>✉️</i><span>Reply-All</span></button>
    <button id="punch" class="atk" type="button"><i>👊</i><span>Hard No</span></button>
    <div id="tbtns">
      <button id="b-pause" type="button" aria-label="Pause">II</button>
    </div>`;
  hud.appendChild(wrap);

  const $ = (id) => document.getElementById(id);
  const stickEl = $('stick'), knob = $('knob'), hint = $('stickhint'), slots = $('h-slots');
  const canvas = g.renderer.domElement;
  const R = 58;
  let sid = null, ox = 0, oy = 0;

  const isTouchy = (e) => e.pointerType === 'touch' || g.forceTouch;
  const closeMenu = () => slots.classList.remove('open');

  function endStick() {
    sid = null;
    g.input.stick.x = g.input.stick.y = 0;
    stickEl.style.display = 'none';
    hint.classList.remove('active');
  }

  function startStick(e) {
    sid = e.pointerId;
    ox = e.clientX;
    oy = e.clientY;
    // Touching the joystick icon anchors the stick on it; touching elsewhere on the left floats it under the thumb.
    const r = hint.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (Math.hypot(ox - cx, oy - cy) < r.width * 0.6) {
      ox = cx;
      oy = cy;
    }
    hint.classList.add('active');
    stickEl.style.display = 'block';
    stickEl.style.left = ox + 'px';
    stickEl.style.top = oy + 'px';
    knob.style.transform = 'translate(0,0)';
    moveStick(e);
  }

  function moveStick(e) {
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const len = Math.hypot(dx, dy);
    if (len > R) {
      // Drag the stick's anchor along so the thumb never runs out of room.
      ox = e.clientX - (dx / len) * R;
      oy = e.clientY - (dy / len) * R;
      dx = e.clientX - ox;
      dy = e.clientY - oy;
      stickEl.style.left = ox + 'px';
      stickEl.style.top = oy + 'px';
    }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    if (Math.hypot(dx, dy) / R < 0.22) g.input.stick.x = g.input.stick.y = 0;
    else {
      g.input.stick.x = dx / R;
      g.input.stick.y = dy / R;
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    closeMenu();
    if (!isTouchy(e) || g.state !== 'play') return;
    if (e.clientX > innerWidth * 0.62) return; // the right side belongs to the right thumb
    // A new touch on the left always takes over, so a stick that missed its lift-off can never stay stuck.
    if (sid !== null) endStick();
    startStick(e);
    e.preventDefault();
  });
  // Listen on the window, not just the canvas, so moving or lifting over any other element still counts.
  addEventListener('pointermove', (e) => e.pointerId === sid && moveStick(e));
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => e.pointerId === sid && endStick());
  canvas.addEventListener('lostpointercapture', (e) => e.pointerId === sid && endStick());

  // Hold either attack button to keep attacking. Each tracks its own finger, so two thumbs never confuse them.
  const offs = [];
  for (const [elId, attack] of [['punch', 'melee'], ['mail', 'shot']]) {
    const el = $(elId);
    let pid = null;
    const off = () => {
      if (pid === null) return;
      pid = null;
      g.release(attack);
      el.classList.remove('down');
    };
    el.addEventListener('pointerdown', (e) => {
      if (g.state !== 'play') return;
      closeMenu();
      pid = e.pointerId;
      g.press(attack);
      el.classList.add('down');
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers cannot be captured; the window listener below still releases the button */
      }
      e.preventDefault();
    });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => e.pointerId === pid && off());
    el.addEventListener('lostpointercapture', (e) => e.pointerId === pid && off());
    offs.push(off);
  }
  const attacksOff = () => offs.forEach((off) => off());

  // Backstop: when every finger is off the screen, nothing can be held.
  for (const t of ['touchend', 'touchcancel']) {
    addEventListener(t, (e) => {
      if (!e.touches || e.touches.length === 0) {
        endStick();
        attacksOff();
      }
    }, { passive: true });
  }
  document.addEventListener('visibilitychange', () => document.hidden && g.clearInput());

  $('selbtn').addEventListener('click', () => slots.classList.toggle('open'));
  $('b-pause').addEventListener('click', () => g.pause());

  g.clearInput = () => {
    endStick();
    attacksOff();
    closeMenu();
    g.input.keys.clear();
    g.input.attacks = [];
  };
}
