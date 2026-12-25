import * as THREE from 'three';

// The whole office is a black and white photocopy. Colour is fluorescent marker, and it always means something:
// yellow is you, pink (and its neighbours) is trouble, green is good for you, blue is a skill.
export const INK = { you: 0xeaff00, threat: 0xff1f7d, hot: 0xff7a00, weird: 0xa63dff, good: 0x00e676, skill: 0x00c2ff, black: 0x111111, paper: 0xffffff };

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const FRAG = `
#include <packing>
varying vec2 vUv;
uniform sampler2D tColor;
uniform highp sampler2D tDepth;
uniform vec2 px;          // one drawn pixel, in uv
uniform vec3 paper;       // what it is printed on
uniform float dpr, near, far, burn, negative, time, viewH, tanHalf;
uniform mat4 projInv, camWorld;

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
// 0 to 1 in a grid of round dots. Comparing it with a tone gives halftone printing.
float dots(vec2 p) { return 0.5 + 0.25 * (cos(p.x * 6.28318) + cos(p.y * 6.28318)); }
float raw(vec2 o) { return texture2D(tDepth, vUv + o * px).x; }

void main() {
  float d = raw(vec2(0.0));
  float z = (near * far) / (far - d * (far - near));

  // Depth is a straight line across any flat surface, so wherever it bends there is an edge to draw.
  float w = max(1.0, dpr * 0.8);
  float unit = z * z * (far - near) / (near * far); // depth buffer steps to metres
  float pix = 2.0 * z * tanHalf / viewH * w;        // metres covered by the gap between samples
  float ex = abs(raw(vec2(w, 0.0)) + raw(vec2(-w, 0.0)) - 2.0 * d);
  float ey = abs(raw(vec2(0.0, w)) + raw(vec2(0.0, -w)) - 2.0 * d);
  float exy = abs(raw(vec2(w, w)) + raw(vec2(-w, -w)) - 2.0 * d) * 0.7;
  float line = smoothstep(0.5, 1.3, max(max(ex, ey), exy) * unit / pix) * step(d, 0.9999);

  vec3 c = pow(texture2D(tColor, vUv).rgb, vec3(1.0 / 2.2));
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  float ink = smoothstep(0.3, 0.45, (hi - lo) / max(hi, 0.001)) * step(0.12, hi);

  // On the floor the dots are printed on the carpet. On everything else they are printed on the picture.
  vec4 v = projInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec3 wp = (camWorld * vec4(v.xyz / v.w, 1.0)).xyz;
  float onFloor = step(abs(wp.y), 0.1);
  mat2 turn = mat2(0.7071, -0.7071, 0.7071, 0.7071);
  float cell = 0.21, size = 5.0 * dpr;
  vec2 grid = turn * mix(gl_FragCoord.xy / size, wp.xz / cell, onFloor);
  float soft = mix(1.5 / size, min(0.5, pix / w / cell * 1.6), onFloor);
  float g = dots(grid);

  float tone = mix(hi, smoothstep(0.15, 0.62, hi) * 0.5 + 0.5, ink);
  // Burnout is a bad photocopy: too much toner, and streaks down the page.
  float streak = smoothstep(0.93, 1.0, hash(vec2(floor(vUv.x * 190.0), floor(time * 7.0)))) * hash(vec2(floor(vUv.x * 190.0), 3.0));
  tone -= burn * (0.05 + 0.3 * streak + 0.22 * smoothstep(0.35, 0.75, length(vUv - 0.5)));
  float cover = 1.0 - smoothstep(0.2, 0.88, tone);
  float black = smoothstep(g - soft, g + soft, cover * 1.12 - 0.06);
  black = mix(step(0.5, cover), black, smoothstep(0.03, 0.1, cover) * smoothstep(0.985, 0.93, cover)); // keep clean paper clean
  // Specks of toner, stuck to the floor.
  vec2 sp = wp.xz * 2.3;
  black = max(black, onFloor * step(0.985, hash(floor(sp))) * (1.0 - smoothstep(0.05, 0.12, length(fract(sp) - 0.5))) * step(0.6, tone));

  vec3 INKY = vec3(0.055, 0.055, 0.063);
  float dark = smoothstep(0.34, 0.2, hi) * (1.0 - ink); // on black things, lines are white
  float light = max(1.0 - black, 0.0);
  light = mix(light, dark, line);
  light = mix(light, 1.0 - light, negative * (1.0 - ink * (1.0 - line)));
  // Marker the same colour as the page would vanish, so it prints white instead.
  vec3 pen = c / max(hi, 0.001);
  pen = mix(vec3(1.0), pen, smoothstep(0.35, 0.6, distance(pen, paper)));
  // Highlighter on the carpet is scribbled on, so it never hides somebody who is solid yellow.
  float scribble = onFloor * step(0.7, min(c.r, c.g) / max(hi, 0.001)) * smoothstep(0.28, 0.42, abs(fract((wp.x + wp.z * 0.55 + 0.16 * sin(wp.z * 2.1 + wp.x)) * 1.55) - 0.5) + 0.12);
  pen = mix(pen, paper, scribble);
  vec3 marker = mix(paper, pen, ink * (1.0 - line * dark));
  gl_FragColor = vec4(mix(INKY, marker, light), 1.0);
}`;

export class Photocopier {
  constructor(renderer, camera, samples) {
    this.renderer = renderer;
    this.camera = camera;
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: Object.fromEntries(Object.entries({
        tColor: this.target.texture, tDepth: this.target.depthTexture, px: new THREE.Vector2(), paper: new THREE.Vector3(1, 1, 1), dpr: 1, near: 1, far: 100, burn: 0, negative: 0, time: 0,
        viewH: 1, tanHalf: 1, projInv: camera.projectionMatrixInverse, camWorld: camera.matrixWorld,
      }).map(([k, value]) => [k, { value }])),
    });
    this.page = new THREE.Scene();
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const mesh = new THREE.Mesh(tri, this.mat);
    mesh.frustumCulled = false;
    this.page.add(mesh);
    this.size = new THREE.Vector2();
  }

  set(name, value) {
    this.mat.uniforms[name].value = value;
  }

  render(scene) {
    const { renderer: r, camera, target, size } = this;
    r.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
    this.mat.uniforms.px.value.set(1 / size.x, 1 / size.y);
    this.set('dpr', r.getPixelRatio());
    this.set('near', camera.near);
    this.set('far', camera.far);
    this.set('viewH', size.y);
    this.set('tanHalf', Math.tan((camera.fov * Math.PI) / 360));
    r.setRenderTarget(target);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.page, camera);
  }
}

// --- The mess you make: every hit leaves marker on the floor, and it stays there. ---
const MAX_MARKS = 260;
function blob(seed) {
  const shape = new THREE.Shape(), r = (i) => Math.abs(Math.sin(i * 12.99 + seed * 78.2) * 43758.5) % 1;
  shape.setFromPoints(Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2, k = 0.88 + 0.13 * Math.sin(3 * a + seed * 2) + 0.12 * Math.sin(5 * a + seed * 5) + 0.07 * Math.sin(9 * a + seed);
    return new THREE.Vector2(Math.cos(a) * k, Math.sin(a) * k);
  }));
  const shapes = [shape];
  for (let i = 0; i < 4; i++) {
    const a = r(i + 40) * 6.28, q = 1.35 + r(i + 50) * 0.6, dot = new THREE.Shape();
    dot.absarc(Math.cos(a) * q, Math.sin(a) * q, 0.07 + r(i + 60) * 0.13, 0, 6.29);
    shapes.push(dot);
  }
  return new THREE.ShapeGeometry(shapes, 5).rotateX(-Math.PI / 2);
}
// One pull of a chisel-tip highlighter, with ragged ends.
function stroke() {
  const s = new THREE.Shape();
  s.setFromPoints([[-1, -0.2], [-0.94, 0.02], [-1.03, 0.2], [0.93, 0.24], [1.04, 0.06], [0.95, -0.03], [1.02, -0.18]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}

export class Marks {
  constructor(scene) {
    this.n = 0;
    this.sets = [blob(1), blob(2), blob(3), stroke()].map((geo) => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_MARKS / 4);
      m.count = 0;
      m.frustumCulled = false;
      scene.add(m);
      return { m, i: 0 };
    });
    this.o = new THREE.Object3D();
    this.c = new THREE.Color();
  }

  put(set, x, z, sx, sz, turn, color) {
    const { m } = set, i = set.i++ % (MAX_MARKS / 4);
    this.n++;
    this.o.position.set(x, 0.012 + (this.n % 200) * 0.0002, z); // newest on top
    this.o.rotation.y = turn;
    this.o.scale.set(sx, 1, sz);
    this.o.updateMatrix();
    m.setMatrixAt(i, this.o.matrix);
    m.setColorAt(i, this.c.setHex(color));
    m.count = Math.max(m.count, i + 1);
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }

  splat(pos, size, color = INK.you) {
    this.put(this.sets[this.n % 3], pos.x, pos.z, size, size, Math.random() * 6.28, color);
  }

  swipe(x, z, dir, len, color = INK.you) {
    this.put(this.sets[3], x, z, len, 1.5, Math.atan2(-dir.z, dir.x), color);
  }
}
