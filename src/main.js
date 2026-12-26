import * as THREE from 'three';
import '@fontsource-variable/libre-franklin/wght.css';
import './styles.css';
import { Stage } from './stage.js';
import { C, CARPET } from './palette.js';
import { buildOffice, ZONES } from './world/office.js';
import { AT, HALF } from './world/rooms.js';
import { Meeting } from './meeting.js';
import { fmtSV } from './util.js';
import { Player } from './player.js';
import { Combat } from './combat.js';
import { Economy } from './economy.js';
import { Skills } from './skills.js';
import { Perks } from './perks.js';
import { Hud } from './hud.js';
import { Sfx } from './audio.js';
import { Enemy } from './enemies/base.js';
import { TYPES, Spawner } from './enemies/types.js';
import { BOSSES } from './enemies/boss.js';
import { PERKS } from './data/perks.js';
import { JOBS } from './data/career.js';
import { POLICIES } from './data/policies.js';
import { ATTACKS } from './skills.js';
import { initTouch } from './touch.js';
import { Fan } from './fan.js';
import { Career } from './career.js';
import { warmProps } from './props.js';
import { normalRun, dailyRun, challengeRun, saveDaily, readChallenge, openDaily } from './run.js';

// Signs and posters are painted once, so give the font a moment to arrive first.
await Promise.race([document.fonts.load('600 20px "Libre Franklin Variable"').catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);

// --- Renderer, scene, lights ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
// Phones (coarse pointer) get cheaper rendering; `?touch` forces the phone layout for testing.
const forceTouch = new URLSearchParams(location.search).has('touch');
const coarse = forceTouch || matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(CARPET.pit.css);
scene.fog = new THREE.Fog(CARPET.pit.css, 200, 300); // only review rooms are far enough across to show it
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 300);
// Late afternoon, always. Long shadows do the decorating.
scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b4aa, 1.9));
const sun = new THREE.DirectionalLight(0xffedd2, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1536 : 3072, coarse ? 1536 : 3072);
sun.shadow.bias = -0.0006;
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 120 });
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);

const camTarget = new THREE.Vector3();
const stage = new Stage(scene);

// --- Game state shared by every system ---
const g = {
  scene: null, // everything belonging to the current run; swapped for a new one on restart
  camera, renderer,
  state: 'title', // title | play | cine | paused | draft | offer | over
  meeting: null, // the performance review you are in
  due: null, // 'review' or 'won': what happens at the end of this step
  hitStop: 0,
  time: 0,
  timeScale: 1,
  shake: 0,
  camYaw: 0,
  camDist: 22,
  touch: coarse,
  forceTouch,
  enemies: [],
  zone: null,
  input: { keys: new Set(), ndc: new THREE.Vector2(), aim: new THREE.Vector3(), stick: { x: 0, y: 0 }, attacks: [] },
};
const setTouch = (on) => {
  g.touch = on;
  document.body.classList.toggle('touch', on);
};
setTouch(coarse);
g.audio = new Sfx();
g.career = new Career();
g.hud = new Hud(g);
initTouch(g);
g.fan = new Fan(g);

// Throw away the old run and build a fresh one, which is much faster than reloading the page.
g.setUp = (run) => {
  if (g.scene) {
    scene.remove(g.scene);
    g.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        m?.map?.dispose();
        m?.dispose();
      }
    });
  }
  g.scene = new THREE.Group();
  scene.add(g.scene);
  g.run = run;
  g.stats = { punches: 0, coffee: 0 };
  Object.assign(g, { enemies: [], zone: null, time: 0, timeScale: 1, shake: 0, hitStop: 0, checkT: 0 });
  g.meeting = g.due = null;
  g.hud.cine(null);
  g.career.fresh = [];
  g.world = buildOffice(g.scene);
  g.combat = new Combat(g);
  g.player = new Player(g);
  g.economy = new Economy(g);
  g.skills = new Skills(g);
  g.perks = new Perks(g);
  g.spawner = new Spawner(g);
  g.zone = ZONES[0];
  g.air(CARPET.pit.css);
  stage.cast(run.job.look, g.career.hat);
  g.hud.resetRun();
  camTarget.copy(g.player.pos);
  if (run.policy?.noCoffee) for (const c of g.world.coffee) c.light.material.emissive.setHex(0);
};
// The colour of the distance, and how soon you see it.
g.air = (css, near = 200, far = 300) => {
  scene.background.set(css);
  scene.fog.color.set(css);
  Object.assign(scene.fog, { near, far });
};
// The room you are allowed to be in.
const review = { minX: AT - HALF.x - 1, maxX: AT + HALF.x + 1, minZ: -HALF.z - 1, maxZ: HALF.z + 1 };
g.bounds = () => (g.meeting ? review : g.zone);
// A promotion always means another floor.
g.moving = () => g.zone !== ZONES[g.economy.floor()] || !!g.meeting;
g.toFloor = () => {
  const n = g.economy.floor(), p = g.player;
  g.zone = ZONES[n];
  p.pos.set(g.zone.start[0], 0, g.zone.start[1]);
  g.enemies.filter((e) => !e.cfg.permanent).forEach((e) => e.retire());
  g.enemies = g.enemies.filter((e) => !e.dead);
  g.economy.clearTickets();
  g.meeting?.leave();
  g.meeting = null;
  g.due = null;
  p.settle();
  p.hitCd = 1.5;
  camTarget.copy(p.pos);
  g.air(CARPET[g.zone.id].css);
  g.hud.hideScreen();
  g.state = 'play';
  ride();
};
// The lift doors say where you are and what is expected. The floor waits until they open.
let hold = 0;
const ride = () => {
  g.hud.openDoors(`Floor ${g.economy.floor() + 1}`, `Deliver ${fmtSV(g.economy.next().at).replace(/\.0+(?=[MB])/, '')}`);
  hold = 0.95;
};
g.registry = { ...TYPES, ...BOSSES };
g.spawn = (type, x, z) => {
  const e = new Enemy(g, g.registry[type], x, z);
  g.enemies.push(e);
  return e;
};
// The picture on the Performance Review: how it ended, seen from above.
g.snapshot = (w, h, kind) => {
  const canvas = document.createElement('canvas'), ratio = renderer.getPixelRatio();
  Object.assign(canvas, { width: w, height: h });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const air = [`#${scene.background.getHexString()}`, scene.fog.near, scene.fog.far];
  g.air(CARPET.pit.css);
  stage.setEnding(kind);
  setView(true);
  look(0, 0, 0, 16.5, 0.6);
  renderer.render(scene, camera);
  canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
  stage.reset();
  g.air(...air);
  renderer.setPixelRatio(ratio);
  resize();
  return canvas;
};
g.walkIn = () => (stage.walk = true); // they come a step closer as you clock in
g.end = (kind) => {
  if (g.state === 'over') return;
  g.clearInput();
  g.state = 'over';
  const score = g.economy.score(kind);
  const best = g.career.finish(g, kind, score.total);
  if (g.run.day && !g.run.practice) saveDaily({ day: g.run.day, score: score.total, marks: g.economy.marks, kind });
  g.hud.showEnd(kind, score, best);
  g.audio.sfx(kind === 'win' ? 'promo' : 'over');
  g.audio.sfx('printer');
};
// The boss is down: take the money, or risk half of it on another quarter.
g.offerPackage = () => {
  if (g.state !== 'play') return;
  g.clearInput();
  g.state = 'offer';
  g.audio.sfx('promo');
  g.hud.showOffer();
};
// Attacks being held down, oldest first: 'melee' (Hard No) and 'shot' (Reply-All). The latest press wins.
g.release = (id) => (g.input.attacks = g.input.attacks.filter((a) => a !== id));
g.press = (id) => {
  g.release(id);
  g.input.attacks.push(id);
};
g.pause = () => {
  if (g.state !== 'play') return;
  g.clearInput();
  g.state = 'paused';
  g.hud.showPause();
};
window.__game = g; // handy for debugging in the browser console
window.__data = { JOBS, POLICIES };

// --- Menus ---
g.start = () => {
  g.audio.init();
  g.state = 'play';
  stage.reset();
  g.hud.hideScreen();
  const { job, policy } = g.run;
  if (job.skill) g.skills.unlock(job.skill);
  for (const id of [job.perk, policy?.perk]) if (id) g.perks.grant(PERKS.find((p) => p.id === id));
  if (!job.sv) return ride();
  // Some people skip the first floor.
  g.economy.sv = job.sv;
  g.economy.promote();
  g.perks.open();
};
g.hud.on.start = () => g.start();
const startWith = (run) => {
  g.setUp(run);
  if (g.taught) g.start();
  else g.hud.showHow('start');
};
// Clock In always opens the tutorial. The other ways in only do if you have not seen it on this visit.
g.hud.on.begin = () => g.hud.punchIn(() => {
  g.taught = false;
  startWith(normalRun(g.career.job));
});
// A new job or hat shows up on the character behind the menu straight away.
g.hud.on.refit = () => g.setUp(normalRun(g.career.job));
g.hud.on.daily = () => startWith(dailyRun());
g.hud.on.accept = () => startWith(challengeRun(g.challenge));
// Straight into another run, with no menu in between.
g.hud.on.restart = () => {
  const { day, rival } = g.run;
  g.setUp(day ? dailyRun(day) : rival ? challengeRun(g.challenge) : normalRun(g.career.job));
  g.start();
};
g.hud.on.home = () => {
  g.setUp(normalRun(g.career.job));
  g.state = 'title';
  g.hud.showTitle();
};
g.hud.on.cashout = () => {
  if (g.state !== 'offer') return;
  g.hud.hideScreen();
  g.meeting.ending(() => g.end('win'));
};
g.hud.on.gamble = () => {
  if (g.state !== 'offer') return;
  g.economy.nextQuarter();
};
g.hud.on.resume = () => {
  g.state = 'play';
  g.hud.hideScreen();
  g.input.keys.clear();
};
g.hud.on.perk = (i) => g.perks.choose(+i);
g.challenge = readChallenge();
g.setUp(normalRun(g.career.job));
if (g.challenge) g.hud.showChallenge();
else if (openDaily) g.hud.showStandup();
else g.hud.showTitle();

// --- Input ---
const canvas = renderer.domElement;
const ATTACK_KEYS = { Digit1: 'melee', Digit2: 'shot' };
const ATTACK_BUTTONS = { 0: 'melee', 2: 'shot' }; // left and right mouse buttons
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return; // typing a name: leave the keys alone
  if (['Tab', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyM') g.audio.toggle('all');
  if (g.state === 'cine') return g.meeting.skip();
  if (g.state === 'title') {
    if (e.code === 'Enter') g.hud.onEnter();
  } else if (g.state === 'play') {
    g.input.keys.add(e.code);
    if (e.code === 'KeyE') g.fan.key(true);
    else if (e.code === 'Escape' || e.code === 'KeyP') g.pause();
    else if (e.code in ATTACK_KEYS) g.press(ATTACK_KEYS[e.code]);
    else if (/^Digit[3-7]$/.test(e.code)) g.skills.castId(ATTACKS[+e.code.slice(5) - 1].id);
    else g.skills.use(e.code);
  } else if (g.state === 'draft') {
    if (/^(Digit|Numpad)[1-5]$/.test(e.code)) g.perks.choose(+e.code.slice(-1) - 1);
  } else if (g.state === 'over') {
    if (e.code === 'KeyR') g.hud.on.restart();
  } else if (g.state === 'paused') {
    if (['Escape', 'KeyP'].includes(e.code)) g.hud.on.resume();
  }
});
addEventListener('keyup', (e) => {
  g.input.keys.delete(e.code);
  if (e.code === 'KeyE') g.fan.key(false);
  if (e.code in ATTACK_KEYS) g.release(ATTACK_KEYS[e.code]);
});
addEventListener('blur', () => g.clearInput());
// Switch between the phone and desktop layouts depending on what the player is actually using.
addEventListener('pointerdown', (e) => {
  if (g.state === 'cine') g.meeting.skip();
  if (g.forceTouch) return;
  const t = e.pointerType === 'touch';
  if (t !== g.touch) {
    g.clearInput(); // nothing may stay held across the switch
    setTouch(t);
  }
}, true);
addEventListener('mousemove', (e) => g.input.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
canvas.addEventListener('mousedown', (e) => {
  if (g.touch) return; // phones send emulated mouse events after a tap
  g.input.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (e.button in ATTACK_BUTTONS) g.press(ATTACK_BUTTONS[e.button]);
});
addEventListener('mouseup', (e) => !g.touch && e.button in ATTACK_BUTTONS && g.release(ATTACK_BUTTONS[e.button]));
// Right click is an attack, except on the Performance Review image, which people need to be able to save.
addEventListener('contextmenu', (e) => e.target.id !== 'rv-img' && e.preventDefault());
addEventListener('wheel', (e) => (g.camDist = Math.max(10, Math.min(30, g.camDist + e.deltaY * 0.01))), { passive: true });
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

// --- Per-frame update ---
const aim = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// Point the camera and the sun at a spot on the floor. `drop` slides the picture down the screen.
function look(x, z, yaw, dist, drop, sx = 0, sz = 0) {
  const pitch = 0.92, h = Math.cos(pitch) * dist;
  camera.position.set(x + Math.sin(yaw) * h + sx, Math.sin(pitch) * dist, z + Math.cos(yaw) * h + sz);
  camera.lookAt(x, 1, z - drop);
  sun.position.set(x - 42, 20, z + 16);
  sun.target.position.set(x, 0, z);
}

// The camera during an entrance: a place, a point to look at, and a lens.
g.film = (x, y, z, tx, ty, tz, fov) => {
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.position.set(x, y, z);
  camera.lookAt(tx, ty, tz);
  sun.position.set(AT - 42, 20, 16);
  sun.target.position.set(AT, 0, 0);
};

function setView(onStage) {
  stage.group.visible = onStage;
  g.scene.visible = !onStage;
}

function updateCamera(dt) {
  const p = g.player.pos;
  if (camera.fov !== 50) {
    camera.fov = 50;
    camera.updateProjectionMatrix();
  }
  // In a review, lean towards the other person so you can both be seen.
  const boss = g.meeting?.boss;
  if (boss) aim.set(p.x + Math.max(-3, Math.min(3, (boss.pos.x - p.x) * 0.3)), 0, p.z + Math.max(-7, Math.min(5, (boss.pos.z - p.z) * (innerWidth > innerHeight ? 0.6 : 0.42))));
  else aim.copy(p);
  camTarget.lerp(aim, Math.min(1, dt * 8));
  let sx = 0, sz = 0;
  if (g.shake > 0) {
    g.shake -= dt;
    sx = (Math.random() - 0.5) * g.shake * 1.5;
    sz = (Math.random() - 0.5) * g.shake * 1.5;
  }
  look(camTarget.x, camTarget.z, g.camYaw, g.camDist * (camera.aspect < 1 ? 1.35 : 1), 0, sx, sz); // pull back on tall (portrait) screens
  raycaster.setFromCamera(g.input.ndc, camera);
  raycaster.ray.intersectPlane(ground, g.input.aim);
}

function update(dt) {
  g.time += dt;
  const k = g.input.keys;
  if (!g.meeting) g.camYaw += ((k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0)) * 1.8 * dt;
  g.skills.update(dt);
  const edt = dt * g.timeScale; // stakeholders slow down during Strategic Pause
  g.player.update(dt);
  if (g.meeting) g.meeting.update(edt);
  else g.spawner.update(edt);
  for (const e of g.enemies) e.update(edt);

  // Keep stakeholders from stacking on top of each other.
  const es = g.enemies;
  for (let i = 0; i < es.length; i++) {
    for (let j = i + 1; j < es.length; j++) {
      const a = es[i], b = es[j];
      if (a.dead || b.dead) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz), min = a.radius + b.radius;
      if (d < min && d > 0.001) {
        const push = (min - d) / 2;
        if (!a.cfg.fixed) { a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push; }
        if (!b.cfg.fixed) { b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push; }
      }
    }
  }
  g.enemies = es.filter((e) => !e.dead);

  g.combat.update(dt, edt);
  g.economy.update(dt);
  g.perks.update(dt);

  // World interactions: coffee, the hidden PTO, zone signs
  const p = g.player;
  for (const c of g.world.coffee) {
    if (g.run.policy?.noCoffee) {
      if (Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 2.6) p.tellOnce('nocoffee', 'Coffee is cancelled');
    } else if (g.perks.has('handcuffs')) {
      if (p.burnout > 5 && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 2.6) p.tellOnce('handcuffs', 'No coffee for you');
    } else if (c.cd > 0) {
      c.cd -= dt;
      if (c.cd <= 0) c.light.material.emissive.setHex(C.screen);
    } else if (p.burnout > 5 && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 2.6) {
      const quad = g.perks.has('espresso');
      c.cd = quad ? 12 : 25;
      c.light.material.emissive.setHex(0);
      const cut = quad ? 100 : Math.round(45 * (g.run.job.coffee || 1));
      p.heal(cut);
      g.stats.coffee++;
      if (quad) g.combat.blast(p.pos, 9, 45, C.you);
      g.hud.float(p.pos, quad ? 'Burnout cleared' : `-${cut} Burnout`, 'good');
      g.audio.sfx('coffee');
    }
  }
  const pto = g.world.pto;
  if (!pto.taken) {
    pto.mesh.rotation.y += dt * 2;
    if (Math.hypot(p.pos.x - pto.x, p.pos.z - pto.z) < 1.6) {
      pto.taken = true;
      g.scene.remove(pto.mesh);
      g.hud.callout('Unlimited PTO');
      g.audio.sfx('promo');
    }
  }
  g.checkT -= dt;
  if (g.checkT <= 0) {
    g.checkT = 1;
    g.career.check(g);
  }
  g.world.leds.material.emissiveIntensity = 0.55 + 0.45 * Math.sin(g.time * 7);

  // Rooms change only between steps, never in the middle of one.
  const due = g.state === 'play' && g.due;
  g.due = null;
  if (due === 'review' && !g.meeting) {
    g.meeting = new Meeting(g, g.economy.floor());
    g.meeting.start();
  } else if (due === 'won') g.meeting.won();
}

g.step = update; // lets tests advance the game deterministically

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (g.hitStop > 0) g.hitStop -= dt; // a frozen instant that makes big hits land
  else if (hold > 0) hold -= dt;
  else if (g.state === 'play') {
    g.fan.update(dt);
    update(dt * g.fan.speed); // everything slows together, you included
  }
  const title = g.state === 'title';
  setView(title);
  if (title) {
    stage.update(dt, now / 1000, g.touch ? null : g.input.ndc.x);
    look(0, 0, 0, camera.aspect < 1 ? 28 : 23, camera.aspect < 1 ? -3 : 0);
  } else if (g.state === 'cine') g.meeting.cine(dt);
  else if (g.state !== 'over') updateCamera(dt);
  if (!title) g.hud.update(dt);
  const heat = g.economy.combo;
  g.audio.update(g.state !== 'play' ? 0 : heat >= 15 || g.meeting ? 3 : heat >= 7 ? 2 : 1, g.fan.isOpen);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
setTimeout(() => warmProps(() => g.state !== 'play'), 400);
