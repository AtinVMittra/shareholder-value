import * as THREE from 'three';
import { C, CARPET } from '../palette.js';

// The rooms where performance reviews happen: far away from the office, one carpet with a white line round it, and one
// piece of furniture that says whose room it is. They are built when a review starts and thrown away when it ends.
export const AT = 1000; // where the rooms stand, along x
export const HALF = { x: 9, z: 11 };

export function buildRoom(scene, id, zone) {
  const group = new THREE.Group(), colliders = [], movers = [], bobbing = [], mats = {};
  group.position.x = AT;
  scene.add(group);
  const mat = (c, em) => (mats[`${c}${em}`] ||= new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...(em ? { emissive: em, emissiveIntensity: 0.6 } : {}) }));
  const mesh = (geo, m, x, y, z) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    group.add(o);
    return o;
  };
  const box = (w, h, d, c, x, y, z, em) => mesh(new THREE.BoxGeometry(w, h, d), mat(c, em), x, y, z);
  const solid = (x, z, w, d, low = true) => {
    const c = { minX: AT + x - w / 2, maxX: AT + x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, low };
    colliders.push(c);
    return c;
  };

  const floor = mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), mat(CARPET[zone].hex), 0, 0, 0);
  floor.castShadow = false;
  if (id === 'ending') return { group, colliders, movers, bobbing, ...ending(box) };

  // The edge of the room: a low white line you cannot cross.
  const X = HALF.x + 0.8, Z = HALF.z + 0.8;
  for (const s of [-1, 1]) {
    box(0.2, 0.3, Z * 2 + 0.2, C.white, s * X, 0.15, 0);
    box(X * 2, 0.3, 0.2, C.white, 0, 0.15, s * Z);
    solid(s * (X + 2), 0, 4.2, 60, false);
    solid(0, s * (Z + 2), 60, 4.2, false);
  }

  if (id === 'reorg') {
    // Four desks that will not stay where they are.
    for (const [x, z] of [[-5.4, -4], [5.4, -1.5], [-5.4, 2], [5.4, 5]]) {
      const desk = new THREE.Group();
      desk.position.set(x, 0, z);
      group.add(desk);
      for (const [w, h, d, c, dx, y, dz, em] of [[4, 0.14, 1.9, C.white, 0, 1.05, 0], [0.14, 1, 1.8, C.white, -1.85, 0.5, 0], [0.14, 1, 1.8, C.white, 1.85, 0.5, 0], [1.1, 0.95, 0.8, C.white, 0, 1.6, -0.3], [0.84, 0.62, 0.1, C.off, 0, 1.64, 0.13, C.screen]]) {
        const m = box(w, h, d, c, dx, y, dz, em);
        desk.add(m);
      }
      movers.push({ mesh: desk, collider: solid(x, z, 4, 1.9), x, z, tx: x, tz: z });
    }
  } else if (id === 'meeting') {
    box(3, 0.25, 9, C.white, 0, 1.15, -0.5);
    box(1.8, 1.05, 7.4, C.suit, 0, 0.52, -0.5);
    solid(0, -0.5, 3, 9);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      box(0.8, 0.14, 0.8, C.suit, s * 2.2, 0.6, -3.6 + i * 2.1);
      box(0.12, 0.9, 0.8, C.suit, s * 2.6, 1.1, -3.6 + i * 2.1);
    }
    box(9, 5, 0.3, C.white, 0, 5.4, -14);
    box(8.2, 4.2, 0.1, C.screen, 0, 5.4, -13.8, C.screen);
  } else if (id === 'people') {
    for (const [x, y, z, dark] of [[-8, 6, -9], [-6, 8, -12, 1], [7.5, 6.6, -10, 1], [5, 8.6, -13], [9, 9, -15], [-9.6, 9.4, -15], [-8.6, 5, 9, 1], [8.8, 5.4, 7]]) {
      const b = mesh(new THREE.IcosahedronGeometry(1, 2), mat(dark ? C.suit : C.white), x, y, z), s = box(0.05, y - 1, 0.05, C.white, x, (y - 1) / 2, z);
      bobbing.push([b, y, x], [s, (y - 1) / 2, x]);
    }
  } else if (id === 'legacy') {
    for (let r = 0; r < 9; r++) for (const s of [-1, 1]) {
      box(1.8, 5, 2, C.suit, s * 11.4, 2.5, 9 - r * 3);
      for (let k = 0; k < 4; k++) box(0.06, 0.1, 1.3, C.screen, s * 10.46, 1.1 + k * 1.05, 9 - r * 3, C.screen);
    }
  } else if (id === 'cvo') {
    for (let i = 0; i < 9; i++) box(17 - i * 1.3, 0.55, 2, i % 2 ? C.white : 0xe9e4d8, 0, 0.27 + i * 0.5, -13 - i * 1.4);
    for (const s of [-1, 1]) for (let r = 0; r < 4; r++) mesh(new THREE.CylinderGeometry(0.9, 0.9, 14, 10), mat(C.white), s * 12.6, 7, 6 - r * 7);
    mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.04, 28), mat(0xa38e69), 0, 0.03, 0).castShadow = false;
  }
  return { group, colliders, movers, bobbing };
}

// The last picture: a lift, wide open, seen from inside the office.
function ending(box) {
  box(3, 7.4, 0.6, C.white, -3.5, 3.7, 14);
  box(3, 7.4, 0.6, C.white, 3.5, 3.7, 14);
  box(10, 1.2, 0.6, C.white, 0, 8, 14);
  box(4.2, 7.4, 0.2, 0xffffff, 0, 3.7, 16.5, 0xffffff);
  const doors = [-1, 1].map((s) => box(2.05, 7.4, 0.2, 0xd8d4c8, s * 1.02, 3.7, 13.9));
  return { doors };
}
