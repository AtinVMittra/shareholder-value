import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHumanoid, makeHat, mulberry32 } from './util.js';
import { C, CARPET } from './palette.js';

const COLS = 23, ROWS = 11, GAP = 2.6, FRONT = -6;
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];

// One box of a figure, painted, ready to be merged with the others.
function part(w, h, d, x, y, z, color) {
  const geo = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
  const c = new THREE.Color(color), n = geo.attributes.position.count;
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3])), 3));
  return geo;
}

// The picture behind the title and on the Performance Review: you, an empty floor, and everybody else in rows.
export class Stage {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: CARPET.pit.hex }));
    floor.receiveShadow = true;
    this.group.add(floor);

    const body = mergeGeometries([
      part(0.9, 0.9, 0.5, 0, 1.3, 0, C.suit), part(0.24, 0.42, 0.04, 0, 1.53, 0.26, C.white), part(0.08, 0.5, 0.05, 0, 1.47, 0.28, C.suit),
      part(0.32, 0.85, 0.32, -0.22, 0.42, 0, C.suit), part(0.32, 0.85, 0.32, 0.22, 0.42, 0, C.suit),
      part(0.24, 0.8, 0.24, -0.6, 1.3, 0, C.suit), part(0.24, 0.8, 0.24, 0.6, 1.3, 0, C.suit),
    ]);
    const hair = mergeGeometries([part(0.6, 0.18, 0.6, 0, 0.33, 0, 0x141a19), part(0.08, 0.08, 0.05, -0.13, 0.05, 0.28, 0x141a19), part(0.08, 0.08, 0.05, 0.13, 0.05, 0.28, 0x141a19)]);
    const n = COLS * ROWS, painted = new THREE.MeshLambertMaterial({ vertexColors: true });
    const add = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.castShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.bodies = add(body, painted);
    this.heads = add(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    this.hairs = add(hair, painted);
    const rng = mulberry32(7);
    for (let i = 0; i < n; i++) this.heads.setColorAt(i, new THREE.Color(SKINS[Math.floor(rng() * SKINS.length)]));
    this.look = 0; // where every head is turned
    this.step = 0; // how far they have walked towards you
    this.pose = 'standing';
    this.arrange();
  }

  // Dress the hero for the job and hat you have chosen.
  cast(look, hat) {
    if (this.hero) {
      this.group.remove(this.hero);
      this.hero.traverse((o) => o.material?.dispose());
    }
    this.hero = makeHumanoid({ hair: 0x3b2a1a, ...look }).group;
    const h = makeHat(hat);
    if (h) this.hero.add(h);
    this.hero.rotation.y = Math.PI;
    this.group.add(this.hero);
  }

  arrange() {
    const m = new THREE.Matrix4(), turn = new THREE.Matrix4(), base = new THREE.Matrix4(), flat = this.pose === 'fallen';
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = ((i % COLS) - (COLS - 1) / 2) * GAP, z = FRONT - Math.floor(i / COLS) * 3 + this.step;
      base.makeTranslation(x, flat ? 0.3 : 0, z);
      if (flat) base.multiply(turn.makeRotationY((i * 2.4) % 6.28)).multiply(turn.makeRotationX(-Math.PI / 2)); // every which way
      this.bodies.setMatrixAt(i, base);
      m.copy(base).multiply(turn.makeRotationY(this.look).setPosition(0, 2.05, 0));
      this.heads.setMatrixAt(i, m);
      this.hairs.setMatrixAt(i, m);
    }
    for (const o of [this.bodies, this.heads, this.hairs]) o.instanceMatrix.needsUpdate = true;
  }

  // Everyone watches the pointer, in perfect unison. On a phone they look slowly from side to side.
  update(dt, t, pointer) {
    const to = pointer == null ? Math.sin(t * 0.45) * 0.55 : pointer * 0.7;
    const look = this.look + (to - this.look) * Math.min(1, dt * 3), step = this.step + ((this.walk ? 2.2 : 0) - this.step) * Math.min(1, dt * 7);
    if (Math.abs(look - this.look) < 1e-4 && Math.abs(step - this.step) < 1e-4) return;
    this.look = look;
    this.step = step;
    this.arrange();
  }

  // How the run ended, as a picture: they fell, you fell, or everyone simply went home.
  setEnding(kind) {
    this.pose = kind === 'win' ? 'fallen' : 'standing';
    this.look = this.step = 0;
    for (const o of [this.bodies, this.heads, this.hairs]) o.visible = kind !== 'missed';
    this.hero.rotation.set(kind === 'burnout' ? Math.PI / 2 : 0, kind === 'win' ? 0 : Math.PI, 0);
    this.hero.position.y = kind === 'burnout' ? 0.3 : 0;
    this.arrange();
  }

  reset() {
    this.setEnding(null);
    this.walk = false;
  }
}
