import * as THREE from 'three';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/reenie-beanie/latin-400.css';
import './styles.css';
import { buildOffice, zoneAt } from './world/office.js';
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
import { preloadIcons } from './icons.js';
import { Photocopier, Marks, INK } from './ink.js';
import { normalRun, dailyRun, challengeRun, saveDaily, readChallenge, openDaily } from './run.js';

// Signs and posters are painted once, so give the fonts a moment to arrive first.
const fonts = ['900 20px "Archivo Variable"', '400 20px "Courier Prime"', '700 20px "Courier Prime"', '20px "Reenie Beanie"'];
await Promise.race([Promise.all(fonts.map((f) => document.fonts.load(f))).catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
preloadIcons();

// --- Renderer, scene, lights ---
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// Phones (coarse pointer) get cheaper rendering; `?touch` forces the phone layout for testing.
const forceTouch = new URLSearchParams(location.search).has('touch');
const coarse = forceTouch || matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0e0e10);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 2, 160);
const copier = new Photocopier(renderer, camera, coarse ? 0 : 4);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.35));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 90 });
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

const camTarget = new THREE.Vector3();

// --- Game state shared by every system ---
const g = {
  scene: null, // everything belonging to the current run; swapped for a new one on restart
  camera, renderer,
  paper: new THREE.Vector3(1, 1, 1), // the colour of paper in the copier
  state: 'title', // title | play | paused | draft | offer | over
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
  g.career.fresh = [];
  g.world = buildOffice(g.scene);
  g.marks = new Marks(g.scene);
  g.combat = new Combat(g);
  g.player = new Player(g);
  g.economy = new Economy(g);
  g.skills = new Skills(g);
  g.perks = new Perks(g);
  g.spawner = new Spawner(g);
  g.hud.resetRun();
  camTarget.copy(g.player.pos);
  if (run.policy?.noCoffee) for (const c of g.world.coffee) c.light.material.emissive.setHex(0x222222);
};
g.registry = { ...TYPES, ...BOSSES };
g.spawn = (type, x, z) => {
  const e = new Enemy(g, g.registry[type], x, z);
  g.enemies.push(e);
  return e;
};
// A close-up of the player at this moment, for the Performance Review.
g.snapshot = (w, h) => {
  const canvas = document.createElement('canvas'), ratio = renderer.getPixelRatio(), p = g.player, f = p.facing, yaw = Math.atan2(f.x, f.z) + 0.5;
  Object.assign(canvas, { width: w, height: h });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  camera.position.set(p.pos.x + Math.sin(yaw) * 7, 6, p.pos.z + Math.cos(yaw) * 7);
  camera.lookAt(p.pos.x, 1.3, p.pos.z);
  copier.set('burn', 0);
  copier.set('negative', 0);
  copier.set('paper', new THREE.Vector3(1, 1, 1));
  copier.render(scene);
  canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
  renderer.setPixelRatio(ratio);
  resize();
  return canvas;
};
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
  g.hud.hideScreen();
  for (const e of g.enemies) if (e.extra) e.retire();
  const { job, policy } = g.run;
  if (job.skill) g.skills.unlock(job.skill);
  for (const id of [job.perk, policy?.perk]) if (id) g.perks.grant(PERKS.find((p) => p.id === id));
  if (job.sv) g.economy.addSV(job.sv);
};
g.hud.on.start = () => g.start();
// The crowd on the title page. They leave when you clock in, then come back one by one.
g.crowd = () => {
  const p = g.player.pos;
  [['quickask', 3.2, -1.2], ['evangelist', -3.4, -2], ['process', 0.6, -4], ['magnet', -3, 2.6], ['quickask', 4.6, 2.4], ['quickask', -6, 0.8], ['auditor', 6.6, -3.4]].forEach(([type, x, z]) => {
    const e = g.spawn(type, p.x + x, p.z + z);
    e.extra = true;
    e.group.rotation.y = Math.atan2(-x, -z);
    if (type === 'auditor') e.ring.visible = false;
  });
  for (let i = 0; i < 9; i++) g.marks.splat({ x: p.x - 9 + i * 2.2, z: p.z - 5 + ((i * 7) % 11) }, 1 + (i % 3) * 0.4);
};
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
g.hud.on.refit = () => {
  g.setUp(normalRun(g.career.job));
  g.crowd();
};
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
  g.crowd();
  g.state = 'title';
  g.hud.showTitle();
};
g.hud.on.cashout = () => g.state === 'offer' && g.end('win');
g.hud.on.gamble = () => {
  if (g.state !== 'offer') return;
  g.state = 'play';
  g.hud.hideScreen();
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
g.crowd();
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
addEventListener('resize', resize);

// --- Per-frame update ---
const raycaster = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function updateCamera(dt) {
  const p = g.player.pos;
  camTarget.lerp(p, Math.min(1, dt * 8));
  const pitch = 0.92;
  const dist = (g.state === 'title' ? 15 : g.camDist) * (camera.aspect < 1 ? 1.35 : 1); // pull back on tall (portrait) screens
  const h = Math.cos(pitch) * dist, y = Math.sin(pitch) * dist;
  let sx = 0, sz = 0;
  if (g.shake > 0) {
    g.shake -= dt;
    sx = (Math.random() - 0.5) * g.shake * 1.5;
    sz = (Math.random() - 0.5) * g.shake * 1.5;
  }
  camera.position.set(camTarget.x + Math.sin(g.camYaw) * h + sx, y, camTarget.z + Math.cos(g.camYaw) * h + sz);
  camera.lookAt(camTarget.x, g.state === 'title' ? (camera.aspect < 1 ? 0 : 4) : 1, camTarget.z);
  sun.position.set(p.x + 18, 34, p.z + 12);
  sun.target.position.set(p.x, 0, p.z);
  raycaster.setFromCamera(g.input.ndc, camera);
  raycaster.ray.intersectPlane(ground, g.input.aim);
}

function update(dt) {
  g.time += dt;
  const k = g.input.keys;
  g.camYaw += ((k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0)) * 1.8 * dt;
  g.skills.update(dt);
  const edt = dt * g.timeScale; // stakeholders slow down during Strategic Pause
  g.player.update(dt);
  g.spawner.update(edt);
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
      if (Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 2.6) p.tellOnce('nocoffee', 'COFFEE IS CANCELLED');
    } else if (g.perks.has('handcuffs')) {
      if (p.burnout > 5 && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 2.6) p.tellOnce('handcuffs', 'NO COFFEE FOR YOU');
    } else if (c.cd > 0) {
      c.cd -= dt;
      if (c.cd <= 0) c.light.material.emissive.setHex(INK.good);
    } else if (p.burnout > 5 && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 2.6) {
      const quad = g.perks.has('espresso');
      c.cd = quad ? 12 : 25;
      c.light.material.emissive.setHex(0x222222);
      const cut = quad ? 100 : Math.round(45 * (g.run.job.coffee || 1));
      p.heal(cut);
      g.stats.coffee++;
      if (quad) g.combat.blast(p.pos, 9, 45, INK.good);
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
      g.hud.callout('UNLIMITED PTO');
      g.audio.sfx('promo');
    }
  }
  const zn = zoneAt(p.pos.x, p.pos.z);
  if (zn !== g.zone) {
    g.zone = zn;
  }
  g.checkT -= dt;
  if (g.checkT <= 0) {
    g.checkT = 1;
    g.career.check(g);
  }
  g.world.leds.material.emissiveIntensity = 0.55 + 0.45 * Math.sin(g.time * 7);
}

g.step = update; // lets tests advance the game deterministically

let last = performance.now(), negative = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (g.hitStop > 0) g.hitStop -= dt; // a frozen instant that makes big hits land
  else if (g.state === 'play') {
    g.fan.update(dt);
    update(dt * g.fan.speed); // everything slows together, you included
  }
  else if (g.state === 'title' || g.state === 'over') g.camYaw += dt * 0.08; // slow showcase orbit
  updateCamera(dt);
  if (g.state !== 'title') g.hud.update(dt);
  const heat = g.economy.combo;
  g.audio.update(g.state !== 'play' ? 0 : heat >= 15 || (g.economy.frozen && g.enemies.some((e) => e.cfg.boss && e.awake)) ? 3 : heat >= 7 ? 2 : 1, g.fan.isOpen);
  // Menus are printed on coloured paper, and so is the office behind them.
  copier.set('paper', g.paper);
  copier.set('time', g.time);
  copier.set('burn', g.state === 'title' ? 0 : Math.max(0, (g.player.burnout - 45) / 55));
  negative += ((g.skills.pauseT > 0 ? 1 : 0) - negative) * Math.min(1, dt * 14); // Strategic Pause is a photographic negative
  copier.set('negative', negative);
  copier.render(scene);
}
requestAnimationFrame(frame);
