import * as THREE from 'three';
import { FONT, makeLabel, makePoster, mulberry32, pointBlocked } from '../util.js';
import { INK } from '../ink.js';
import { POSTERS, ROOM_NAMES, RANKS } from '../data/quips.js';

// The floor plan: five zones on one continuous floor. `rank` is the rank needed to enter.
export const ZONES = [
  { id: 'pit', name: 'Open-Plan Pit', minX: -60, maxX: 0, minZ: -40, maxZ: 40, rank: 0, print: 'pit' },
  { id: 'meet', name: 'Meeting Room Corridor', minX: 0, maxX: 30, minZ: -40, maxZ: 0, rank: 1, print: 'meet' },
  { id: 'break', name: 'Break Room & Kombucha Bar', minX: 0, maxX: 30, minZ: 0, maxZ: 40, rank: 2, print: 'break' },
  { id: 'server', name: 'Server Room', minX: 30, maxX: 60, minZ: 0, maxZ: 40, rank: 3, print: 'server' },
  { id: 'exec', name: 'Executive Floor', minX: 30, maxX: 60, minZ: -40, maxZ: 0, rank: 5, print: 'exec' },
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

// Every room is printed on the floor, in type far too big to ignore.
const FLOORS = {
  pit: { bg: '#fff', fg: '#c9c9c9', words: 'WE ARE A FAMILY.' },
  meet: { bg: '#fff', fg: '#c9c9c9', words: 'COULD BE AN EMAIL.' },
  break: { bg: '#fff', check: '#c4c4c4' },
  server: { bg: '#141414', grid: '#ffffff' },
  exec: { bg: '#ff1f7d', fg: '#101010', rays: true },
};
function floorPrint(id, w, d) {
  const f = FLOORS[id], k = 28, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = w * k;
  c.height = d * k;
  x.fillStyle = f.bg;
  x.fillRect(0, 0, c.width, c.height);
  if (f.check) {
    x.fillStyle = f.check;
    for (let i = 0; i < w / 2.5; i++) for (let j = i % 2; j < d / 2.5; j += 2) x.fillRect(i * 2.5 * k, j * 2.5 * k, 2.5 * k, 2.5 * k);
  }
  if (f.grid) {
    x.fillStyle = f.grid;
    for (let i = 0; i <= w / 5; i++) x.fillRect(i * 5 * k - 2, 0, 4, c.height);
    for (let j = 0; j <= d / 5; j++) x.fillRect(0, j * 5 * k - 2, c.width, 4);
  }
  if (f.rays) {
    // Everything on the Executive Floor points at one person.
    x.fillStyle = f.fg;
    for (let i = 0; i < 36; i += 2) {
      x.beginPath();
      x.moveTo(c.width / 2, c.height / 2);
      x.arc(c.width / 2, c.height / 2, c.height, (i / 36) * 6.2832, ((i + 0.45) / 36) * 6.2832);
      x.fill();
    }
    x.fillStyle = f.bg;
    x.beginPath();
    x.arc(c.width / 2, c.height / 2, 9.6 * k, 0, 7);
    x.fill();
  }
  if (f.words) {
    // Rows of the same slogan, like a carpet that has been to a workshop.
    x.fillStyle = f.fg;
    x.textBaseline = 'middle';
    x.font = `900 ${7.4 * k}px ${FONT.print}`;
    const line = `${f.words} `.repeat(4), one = x.measureText(`${f.words} `).width, rows = Math.round(d / 10);
    for (let r = 0; r < rows; r++) x.fillText(line, -((r * 0.37) % 1) * one, ((r + 0.5) * c.height) / rows);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildOffice(scene) {
  const colliders = [];
  const rng = mulberry32(2026);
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
    box(w, 0.2, d, new THREE.MeshLambertMaterial({ map: floorPrint(zn.print, w, d) }), (zn.minX + zn.maxX) / 2, -0.1, (zn.minZ + zn.maxZ) / 2, { receive: true });
  }

  // Walls: a solid base with a rail above, so the camera can always see the player.
  const wallBase = M(0xffffff), rail = M(INK.black);
  function wall(x1, z1, x2, z2) {
    const t = 0.6;
    const w = Math.abs(x2 - x1) + t, d = Math.abs(z2 - z1) + t;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    box(w, 0.8, d, wallBase, cx, 0.4, cz, { collide: true });
    box(w * 0.999, 0.12, d * 0.5, rail, cx, 2.6, cz);
    const n = Math.max(1, Math.round((w + d) / 5));
    for (let i = 0; i <= n; i++) box(0.1, 1.8, 0.1, rail, x1 + ((x2 - x1) * i) / n, 1.7, z1 + ((z2 - z1) * i) / n);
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
  const gateMat = new THREE.MeshLambertMaterial({ color: INK.threat, transparent: true, opacity: 0.75 });
  const gates = DOORS.map((d) => {
    const mesh = box(0.5, 2.6, 5, gateMat, d.x, 1.3, d.z);
    const collider = { minX: d.x - 0.4, maxX: d.x + 0.4, minZ: d.z - 2.6, maxZ: d.z + 2.6 };
    colliders.push(collider);
    const zn = ZONES.find((q) => q.id === d.b);
    const label = makeLabel(`BADGE: ${RANKS[d.rank].title}+`, { scale: 0.9, bg: '#ff1f7d', color: '#0e0e10' });
    label.position.set(d.x, 3.5, d.z);
    scene.add(label);
    return { rank: d.rank, mesh, collider, label, zoneName: zn.name, open: false };
  });

  // --- Open-Plan Pit: rows of desks ---
  const deskM = [], sideM = [], monM = [], seatM = [], backM = [];
  const mtx = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const beanMat = [M(0x8a8a8a), M(0xffffff), M(0x3a3a3a), M(0xbdbdbd)];
  const potMat = M(0xffffff), leafMat = M(0x6a6a6a);
  function plant(x, z) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.7, 6), potMat);
    pot.position.set(x, 0.35, z);
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.7, 6), leafMat);
    leaf.position.set(x, 1.5, z);
    leaf.castShadow = true;
    scene.add(pot, leaf);
    colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, low: true });
  }
  function beanbag(x, z) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), beanMat[Math.floor(rng() * beanMat.length)]);
    b.scale.y = 0.55;
    b.position.set(x, 0.45, z);
    b.castShadow = true;
    scene.add(b);
  }
  for (const x of [-52, -44, -36, -24, -16, -8]) {
    for (let j = 0; j < 10; j++) {
      const z = -33 + j * 7;
      if (x === -8 && (Math.abs(z + 20) < 5 || Math.abs(z - 20) < 5)) continue; // keep the doorways clear
      const r = rng();
      if (r < 0.1) { beanbag(x, z); continue; }
      if (r < 0.18) { plant(x, z); continue; }
      deskM.push(mtx(x, 1.05, z));
      sideM.push(mtx(x - 1.5, 0.5, z), mtx(x + 1.5, 0.5, z));
      monM.push(mtx(x + (rng() - 0.5), 1.5, z - 0.4));
      seatM.push(mtx(x, 0.55, z + 1.3));
      backM.push(mtx(x, 1.05, z + 1.62));
      colliders.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 0.8, maxZ: z + 0.8, low: true });
    }
  }
  function instanced(geo, mat, matrices, cast = true) {
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = cast;
    im.receiveShadow = true;
    scene.add(im);
    return im;
  }
  instanced(new THREE.BoxGeometry(3.2, 0.12, 1.6), M(0xffffff), deskM);
  instanced(new THREE.BoxGeometry(0.1, 1.0, 1.4), M(0x9a9a9a), sideM, false);
  instanced(new THREE.BoxGeometry(0.95, 0.6, 0.08), M(INK.black), monM, false);
  instanced(new THREE.BoxGeometry(0.75, 0.14, 0.75), M(0x4a4a4a), seatM, false);
  instanced(new THREE.BoxGeometry(0.75, 0.9, 0.12), M(0x4a4a4a), backM, false);

  // The ping-pong table nobody uses
  box(5, 0.15, 2.8, M(0x5a5a5a), -30, 1.0, -30, { collide: true, low: true, cast: true });
  box(0.08, 0.3, 2.8, M(0xffffff), -30, 1.22, -30);
  box(0.3, 0.95, 0.3, M(INK.black), -32, 0.47, -30);
  box(0.3, 0.95, 0.3, M(INK.black), -28, 0.47, -30);
  const culture = makeLabel('Culture™ (do not use)', { scale: 0.7 });
  culture.position.set(-30, 2.6, -30);
  scene.add(culture);

  // Coffee machines: stand next to one to reduce Burnout.
  const coffee = [];
  const coffeeBody = M(INK.black);
  function coffeeMachine(x, z) {
    box(1.2, 2.0, 1.0, coffeeBody, x, 1.0, z, { collide: true, cast: true });
    const light = box(1.3, 0.5, 1.1, new THREE.MeshLambertMaterial({ color: 0x111111, emissive: INK.good }), x, 2.25, z);
    const label = makeLabel('COFFEE', { scale: 0.85, bg: '#00e676' });
    label.position.set(x, 3.3, z);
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
  const roomGlass = new THREE.MeshLambertMaterial({ color: 0x777777, transparent: true, opacity: 0.45 });
  const tableMat = M(0xffffff);
  [[8, -33], [22, -33], [8, -7], [22, -7]].forEach(([x, z], i) => {
    box(9, 2.6, 9, roomGlass, x, 1.3, z, { collide: true });
    box(5, 0.9, 2.4, tableMat, x, 0.45, z);
    const l = makeLabel(ROOM_NAMES[i], { scale: 0.8 });
    l.position.set(x, 3.3, z);
    scene.add(l);
  });

  // --- Break Room: kombucha bar, tables, snack wall, hidden PTO ---
  box(16, 1.1, 1.2, M(INK.black), 15, 0.55, 34, { collide: true, low: true, cast: true });
  const tapMat = M(0xffffff);
  for (let i = 0; i < 5; i++) {
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 6), tapMat);
    tap.position.set(9 + i * 3, 1.45, 34);
    scene.add(tap);
  }
  const bar = makeLabel('KOMBUCHA BAR', { scale: 0.8 });
  bar.position.set(15, 3.0, 34);
  scene.add(bar);
  const roundTop = M(0xffffff);
  [[8, 12], [20, 14], [14, 24]].forEach(([x, z]) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 8), roundTop);
    t.position.set(x, 1.0, z);
    t.castShadow = true;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 1.0, 6), coffeeBody);
    leg.position.set(x, 0.5, z);
    scene.add(t, leg);
    colliders.push({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 1.2, maxZ: z + 1.2, low: true });
  });
  box(0.8, 2.2, 9, M(0x5a5a5a), 28.9, 1.1, 9, { collide: true, cast: true });
  const snack = makeLabel('FREE SNACKS (in lieu of raises)', { scale: 0.6 });
  snack.position.set(27.5, 3.0, 9);
  scene.add(snack);
  const ptoMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshLambertMaterial({ color: INK.good, flatShading: true }));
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
  instanced(new THREE.BoxGeometry(1.4, 2.4, 2.4), M(INK.black), rackM);
  const leds = instanced(new THREE.BoxGeometry(1.0, 0.12, 0.05), new THREE.MeshLambertMaterial({ color: 0x111111, emissive: INK.skill }), ledM, false);

  // --- Executive Floor: big desk, columns, rug ---
  box(2, 1.1, 7, M(INK.black), 56, 0.55, -20, { collide: true, low: true, cast: true });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.05, 24), M(0xffffff));
  rug.position.set(45, 0.03, -20);
  rug.receiveShadow = true;
  scene.add(rug);
  const colMat = M(0xffffff);
  [[36, -34], [36, -6], [54, -34], [54, -6]].forEach(([x, z]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 3.2, 8), colMat);
    c.position.set(x, 1.6, z);
    c.castShadow = true;
    scene.add(c);
    colliders.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8 });
  });

  // Motivational posters along the north and south walls
  const posterColors = [['#0e0e10', '#ffffff'], ['#ffffff', '#0e0e10']];
  POSTERS.forEach((lines, i) => {
    const [bg, fg] = posterColors[i % posterColors.length];
    const p = makePoster(lines, 3.2, 2.2, bg, fg);
    const north = i % 2 === 0;
    p.position.set(-52 + i * 14, 1.75, north ? -39.6 : 39.6);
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
