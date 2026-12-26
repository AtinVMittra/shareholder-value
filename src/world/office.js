import * as THREE from 'three';
import { makeLabel, makePoster, pointBlocked } from '../util.js';
import { C, CARPET } from '../palette.js';
import { POSTERS, ROOM_NAMES, RANKS } from '../data/quips.js';

// The floor plan: five zones on one continuous floor. `rank` is the rank needed to enter.
export const ZONES = [
  { id: 'pit', name: 'Open-Plan Pit', minX: -60, maxX: 0, minZ: -40, maxZ: 40, rank: 0 },
  { id: 'meet', name: 'Meeting Room Corridor', minX: 0, maxX: 30, minZ: -40, maxZ: 0, rank: 1 },
  { id: 'break', name: 'Break Room & Kombucha Bar', minX: 0, maxX: 30, minZ: 0, maxZ: 40, rank: 2 },
  { id: 'server', name: 'Server Room', minX: 30, maxX: 60, minZ: 0, maxZ: 40, rank: 3 },
  { id: 'exec', name: 'Executive Floor', minX: 30, maxX: 60, minZ: -40, maxZ: 0, rank: 5 },
];

// Doorways between zones. Each starts blocked by a badge gate.
export const DOORS = [
  { a: 'pit', b: 'meet', x: 0, z: -20, rank: 1 },
  { a: 'pit', b: 'break', x: 0, z: 20, rank: 2 },
  { a: 'break', b: 'server', x: 30, z: 20, rank: 3 },
  { a: 'meet', b: 'exec', x: 30, z: -20, rank: 5 },
];

export function zoneAt(x, z) {
  for (const zn of ZONES) if (x >= zn.minX && x < zn.maxX && z >= zn.minZ && z < zn.maxZ) return zn;
  return ZONES[0];
}

// Which doorway to walk to first when going from one zone to another.
const navCache = new Map();
export function navDoor(from, to) {
  const key = from + '>' + to;
  if (navCache.has(key)) return navCache.get(key);
  const queue = [[from, null]];
  const seen = new Set([from]);
  let result = null;
  while (queue.length) {
    const [z, first] = queue.shift();
    if (z === to) {
      if (first) {
        const zn = ZONES.find((q) => q.id === first.toward);
        const sign = Math.sign((zn.minX + zn.maxX) / 2 - first.door.x);
        result = { x: first.door.x + sign * 2.5, z: first.door.z };
      }
      break;
    }
    for (const d of DOORS) {
      const n = d.a === z ? d.b : d.b === z ? d.a : null;
      if (n && !seen.has(n)) {
        seen.add(n);
        queue.push([n, first || { door: d, toward: n }]);
      }
    }
  }
  navCache.set(key, result);
  return result;
}

export function buildOffice(scene) {
  const colliders = [];
  const M = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

  function box(w, h, d, mat, x, y, z, { collide = false, low = false, cast = false, receive = false } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    scene.add(m);
    if (collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, low });
    return m;
  }

  // Floors
  for (const zn of ZONES) {
    const w = zn.maxX - zn.minX, d = zn.maxZ - zn.minZ;
    box(w, 0.2, d, M(CARPET[zn.id].hex), (zn.minX + zn.maxX) / 2, -0.1, (zn.minZ + zn.maxZ) / 2, { receive: true });
  }

  // Walls: white, plain, and low enough for the camera to always see the player.
  const white = M(C.white), dark = M(C.suit);
  function wall(x1, z1, x2, z2) {
    const t = 0.6;
    const w = Math.abs(x2 - x1) + t, d = Math.abs(z2 - z1) + t;
    box(w, 1.3, d, white, (x1 + x2) / 2, 0.65, (z1 + z2) / 2, { collide: true, cast: true });
  }
  wall(-60, -40, 60, -40);
  wall(-60, 40, 60, 40);
  wall(-60, -40, -60, 40);
  wall(60, -40, 60, 40);
  for (const x of [0, 30]) {
    wall(x, -40, x, -22.5);
    wall(x, -17.5, x, 17.5);
    wall(x, 22.5, x, 40);
  }
  wall(0, 0, 60, 0);

  // Badge gates
  const gateMat = new THREE.MeshLambertMaterial({ color: C.white, transparent: true, opacity: 0.4, depthWrite: false });
  const gates = DOORS.map((d) => {
    const mesh = box(0.5, 2.6, 5, gateMat, d.x, 1.3, d.z);
    const collider = { minX: d.x - 0.4, maxX: d.x + 0.4, minZ: d.z - 2.6, maxZ: d.z + 2.6 };
    colliders.push(collider);
    const zn = ZONES.find((q) => q.id === d.b);
    const label = makeLabel(`${RANKS[d.rank].title}s only`, 0.8);
    label.position.set(d.x, 3.5, d.z);
    scene.add(label);
    return { rank: d.rank, mesh, collider, label, zoneName: zn.name, open: false };
  });

  // --- Open-Plan Pit: islands of four desks, far apart, on a great deal of carpet ---
  const mtx = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  function plant(x, z) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.8, 8), white);
    pot.position.set(x, 0.4, z);
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 6), dark);
    leaf.position.set(x, 1.8, z);
    leaf.castShadow = pot.castShadow = true;
    scene.add(pot, leaf);
    colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, low: true });
  }
  const topM = [], sideM = [], wallM = [], tubeM = [], glowM = [], keysM = [], seatM = [], backM = [];
  function island(x, z) {
    wallM.push(mtx(x, 1.35, z));
    for (const sx of [-1, 1]) {
      sideM.push(mtx(x + sx * 3.3, 0.5, z));
      for (const sz of [-1, 1]) {
        const dx = x + sx * 1.65, at = (y, dz) => mtx(dx, y, z + sz * dz);
        topM.push(at(1.05, 0.95));
        tubeM.push(at(1.55, 0.65));
        glowM.push(at(1.6, 1.09));
        keysM.push(at(1.14, 1.5));
        seatM.push(at(0.55, 2.5));
        backM.push(at(1.05, 2.86));
      }
    }
    colliders.push({ minX: x - 3.35, maxX: x + 3.35, minZ: z - 1.8, maxZ: z + 1.8, low: true });
  }
  for (const x of [-48, -30, -12]) for (const z of [-30, -15, 0, 15, 30]) if (x !== -30 || Math.abs(z) === 15) island(x, z);
  for (const [x, z] of [[-57, -37], [-57, 37], [-3, -37], [-3, 37]]) plant(x, z);
  function instanced(geo, mat, matrices, cast = true) {
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = cast;
    im.receiveShadow = true;
    scene.add(im);
    return im;
  }
  const glow = new THREE.MeshLambertMaterial({ color: C.off, emissive: C.screen });
  instanced(new THREE.BoxGeometry(3.24, 0.12, 1.7), white, topM);
  instanced(new THREE.BoxGeometry(0.1, 1.0, 3.5), white, sideM);
  instanced(new THREE.BoxGeometry(6.7, 0.9, 0.12), white, wallM);
  instanced(new THREE.BoxGeometry(1.05, 0.9, 0.8), white, tubeM);
  instanced(new THREE.BoxGeometry(0.8, 0.6, 0.1), glow, glowM, false);
  instanced(new THREE.BoxGeometry(0.9, 0.08, 0.34), dark, keysM, false);
  instanced(new THREE.BoxGeometry(0.8, 0.14, 0.8), dark, seatM);
  instanced(new THREE.BoxGeometry(0.8, 0.9, 0.12), dark, backM);

  // Culture, on display. Do not use.
  function exhibit(x, z, w, d, text) {
    box(w, 0.3, d, white, x, 0.15, z, { collide: true, low: true, cast: true, receive: true });
    const l = makeLabel(text, 0.55);
    l.position.set(x, 2.8, z);
    scene.add(l);
  }
  exhibit(-30, -31, 8, 5.4, 'Culture (do not use)');
  box(5, 0.15, 2.8, dark, -30, 1.3, -31, { cast: true });
  box(0.08, 0.3, 2.8, white, -30, 1.5, -31);
  for (const x of [-32, -28]) box(0.3, 0.95, 0.3, dark, x, 0.8, -31);
  exhibit(-30, 31, 4.4, 4.4, 'Fun (by appointment)');
  const bean = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), dark);
  bean.scale.y = 0.6;
  bean.position.set(-30, 0.9, 31);
  bean.castShadow = true;
  scene.add(bean);

  // Coffee machines: stand next to one to reduce Burnout.
  const coffee = [];
  function coffeeMachine(x, z) {
    box(1.2, 2.0, 1.0, white, x, 1.0, z, { collide: true, cast: true });
    const light = box(1.0, 0.5, 0.8, new THREE.MeshLambertMaterial({ color: C.off, emissive: C.screen }), x, 2.25, z);
    const label = makeLabel('Coffee', 0.6);
    label.position.set(x, 3.2, z);
    scene.add(label);
    coffee.push({ x, z, cd: 0, light });
  }
  coffeeMachine(-58.6, 0);
  coffeeMachine(-30, 38.7);
  coffeeMachine(15, -38.7);
  coffeeMachine(3, 38.7);
  coffeeMachine(27, 38.7);
  coffeeMachine(58.6, 20);
  coffeeMachine(58.6, -8);

  // --- Meeting Room Corridor: four glass rooms ---
  const roomGlass = new THREE.MeshLambertMaterial({ color: C.white, transparent: true, opacity: 0.26, depthWrite: false });
  [[8, -33], [22, -33], [8, -7], [22, -7]].forEach(([x, z], i) => {
    box(9, 2.6, 9, roomGlass, x, 1.3, z, { collide: true });
    box(5, 0.9, 2.4, dark, x, 0.45, z, { cast: true });
    for (const s of [-4.5, 4.5]) for (const q of [-4.5, 4.5]) box(0.14, 2.6, 0.14, white, x + s, 1.3, z + q, { cast: true });
    const l = makeLabel(ROOM_NAMES[i]);
    l.position.set(x, 3.3, z);
    scene.add(l);
  });

  // --- Break Room: kombucha bar, tables, snack wall, hidden PTO ---
  box(16, 1.1, 1.2, white, 15, 0.55, 34, { collide: true, low: true, cast: true });
  for (let i = 0; i < 5; i++) {
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 6), dark);
    tap.position.set(9 + i * 3, 1.45, 34);
    scene.add(tap);
  }
  const bar = makeLabel('Kombucha bar');
  bar.position.set(15, 3.0, 34);
  scene.add(bar);
  [[8, 12], [20, 14], [14, 24]].forEach(([x, z]) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 8), white);
    t.position.set(x, 1.0, z);
    t.castShadow = true;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 1.0, 6), dark);
    leg.position.set(x, 0.5, z);
    scene.add(t, leg);
    colliders.push({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 1.2, maxZ: z + 1.2, low: true });
  });
  box(0.8, 2.2, 9, white, 28.9, 1.1, 9, { collide: true, cast: true });
  const snack = makeLabel('Free snacks, in lieu of raises', 0.6);
  snack.position.set(27.5, 3.0, 9);
  scene.add(snack);
  const ptoMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshLambertMaterial({ color: C.you, emissive: 0x661100, flatShading: true }));
  ptoMesh.position.set(15, 1.2, 37.3);
  scene.add(ptoMesh);
  const pto = { x: 15, z: 37.3, mesh: ptoMesh, taken: false };

  // --- Server Room: racks with blinking lights ---
  const rackM = [], ledM = [];
  for (const x of [35, 41, 49, 55]) {
    for (const z of [5, 9, 13, 31, 35]) {
      rackM.push(mtx(x, 1.2, z));
      ledM.push(mtx(x, 1.6, z + 1.22));
      colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 1.2, maxZ: z + 1.2 });
    }
  }
  instanced(new THREE.BoxGeometry(1.4, 2.4, 2.4), dark, rackM);
  const leds = instanced(new THREE.BoxGeometry(1.0, 0.12, 0.05), new THREE.MeshLambertMaterial({ color: C.off, emissive: C.screen }), ledM, false);

  // --- Executive Floor: big desk, columns, rug ---
  box(2, 1.1, 7, dark, 56, 0.55, -20, { collide: true, low: true, cast: true });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.05, 24), M(0xa38e69));
  rug.position.set(45, 0.03, -20);
  rug.receiveShadow = true;
  scene.add(rug);
  [[36, -34], [36, -6], [54, -34], [54, -6]].forEach(([x, z]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 3.2, 8), white);
    c.position.set(x, 1.6, z);
    c.castShadow = true;
    scene.add(c);
    colliders.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8 });
  });

  // Motivational posters along the north and south walls
  POSTERS.forEach((lines, i) => {
    const p = makePoster(lines, 3.6, 2.4);
    const north = i % 2 === 0;
    p.position.set(-52 + i * 14, 1.9, north ? -39.6 : 39.6);
    if (!north) p.rotation.y = Math.PI;
    scene.add(p);
  });

  function randomFreePoint(zn, margin = 1.4, random = Math.random) {
    for (let i = 0; i < 40; i++) {
      const x = zn.minX + 2 + random() * (zn.maxX - zn.minX - 4);
      const z = zn.minZ + 2 + random() * (zn.maxZ - zn.minZ - 4);
      if (!pointBlocked(x, z, colliders, margin)) return { x, z };
    }
    return { x: (zn.minX + zn.maxX) / 2, z: (zn.minZ + zn.maxZ) / 2 };
  }

  // A clear spot a few steps away from `p` (or `p` itself if it is boxed in).
  function randomFreePointNear(p) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, x = p.x + Math.cos(a) * 2.5, z = p.z + Math.sin(a) * 2.5;
      if (Math.abs(x) < 59 && Math.abs(z) < 39 && !pointBlocked(x, z, colliders, 0.6)) return { x, z };
    }
    return { x: p.x, z: p.z };
  }

  // Open every gate the given rank has earned. Returns the names of newly opened zones.
  function unlock(rank) {
    const opened = [];
    for (const g of gates) {
      if (g.open || g.rank > rank) continue;
      g.open = true;
      scene.remove(g.mesh, g.label);
      const i = colliders.indexOf(g.collider);
      if (i >= 0) colliders.splice(i, 1);
      opened.push(g.zoneName);
    }
    return opened;
  }

  return { colliders, gates, coffee, pto, leds, randomFreePoint, randomFreePointNear, unlock };
}
