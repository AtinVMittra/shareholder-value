import * as THREE from 'three';
import { C } from './palette.js';
import { boxGeo } from './util.js';

// The pictures on perks, skills and attack buttons: small objects built from the same blocks as the office, under the same
// low sun, drawn once each into a transparent picture. Anything not listed here falls back to a line drawing (icons.js).
const c = { s: C.suit, w: C.white, r: C.you, m: C.screen, t: 0xe0ac69, g: 0xaeb2ab, y: 0xd9a441, k: 0x4a5653, d: 0xa82c1a };

// [shape, width, height, depth, colour, x, y, z, turn x, turn y, turn z]. A `cyl` takes top and bottom radius, then height.
const box = (w, h, d, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ['box', w, h, d, col, x, y, z, rx, ry, rz];
const cyl = (a, b, h, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ['cyl', a, b, h, col, x, y, z, rx, ry, rz];
const person = (x, z, body = 's', k = 1, y = 0) => [
  box(0.3 * k, 0.8 * k, 0.32 * k, body, x - 0.21 * k, y + 0.4 * k, z), box(0.3 * k, 0.8 * k, 0.32 * k, body, x + 0.21 * k, y + 0.4 * k, z),
  box(0.86 * k, 0.9 * k, 0.5 * k, body, x, y + 1.25 * k, z), box(0.22 * k, 0.8 * k, 0.24 * k, body, x - 0.56 * k, y + 1.28 * k, z), box(0.22 * k, 0.8 * k, 0.24 * k, body, x + 0.56 * k, y + 1.28 * k, z),
  box(0.56 * k, 0.52 * k, 0.55 * k, 't', x, y + 1.98 * k, z), box(0.6 * k, 0.2 * k, 0.6 * k, 's', x, y + 2.32 * k, z),
  box(0.09 * k, 0.09 * k, 0.04 * k, 's', x - 0.13 * k, y + 2 * k, z + 0.29 * k), box(0.09 * k, 0.09 * k, 0.04 * k, 's', x + 0.13 * k, y + 2 * k, z + 0.29 * k),
];
const envelope = (x, y, z, k = 1, body = 'w', flap = 'r') => [
  box(2.6 * k, 1.7 * k, 0.24 * k, body, x, y, z),
  box(1.56 * k, 0.2 * k, 0.1 * k, flap, x - 0.62 * k, y + 0.36 * k, z + 0.15 * k, 0, 0, -0.64), box(1.56 * k, 0.2 * k, 0.1 * k, flap, x + 0.62 * k, y + 0.36 * k, z + 0.15 * k, 0, 0, 0.64),
];
const mug = (x, y, z, k = 1) => [cyl(0.62 * k, 0.55 * k, 1.1 * k, 'w', x, y + 0.55 * k, z), cyl(0.5 * k, 0.5 * k, 0.04 * k, 's', x, y + 1.11 * k, z), box(0.16 * k, 0.6 * k, 0.16 * k, 'w', x + 0.92 * k, y + 0.58 * k, z), box(0.4 * k, 0.15 * k, 0.16 * k, 'w', x + 0.72 * k, y + 0.82 * k, z), box(0.4 * k, 0.15 * k, 0.16 * k, 'w', x + 0.72 * k, y + 0.34 * k, z)];
const terminal = (x, y, z, k = 1, face = 'm') => [box(1.9 * k, 1.6 * k, 1.3 * k, 'w', x, y + 1.05 * k, z), box(1.4 * k, 1 * k, 0.08 * k, face, x, y + 1.12 * k, z + 0.67 * k), box(1.3 * k, 0.25 * k, 1 * k, 'k', x, y + 0.13 * k, z)];
const palm = [box(1.5, 1.5, 0.5, 't', 0, 1.9, 0), ...[-0.57, -0.19, 0.19, 0.57].map((x, i) => box(0.33, [0.95, 1.2, 1.15, 0.85][i], 0.44, 't', x, 2.6 + [0.95, 1.2, 1.15, 0.85][i] / 2, 0)), box(0.95, 0.36, 0.44, 't', 1.05, 1.95, 0, 0, 0, 0.7), box(1.2, 1.1, 0.72, 'r', 0, 0.6, 0)];
const coin = (x, y, z) => [cyl(0.55, 0.55, 0.16, 'y', x, y, z)];

const PROPS = {
  // Attacks and skills
  no: palm,
  mail: envelope(0, 0.9, 0, 1, 'r', 'w'),
  suitcase: [box(2.6, 1.8, 0.8, 'r', 0, 1, 0), box(0.16, 1.84, 0.84, 'd', -0.8, 1, 0), box(0.16, 1.84, 0.84, 'd', 0.8, 1, 0), box(0.14, 0.4, 0.2, 's', -0.4, 2.1, 0), box(0.14, 0.4, 0.2, 's', 0.4, 2.1, 0), box(0.94, 0.14, 0.2, 's', 0, 2.33, 0), box(0.5, 0.7, 0.06, 'w', 0.2, 0.9, 0.44, 0, 0, 0.2)],
  calendar: [box(2.4, 2.3, 0.5, 'w', 0, 1.15, 0), box(2.44, 0.6, 0.54, 'r', 0, 2.1, 0), ...[-0.7, 0, 0.7].flatMap((x) => [1.4, 0.85, 0.3].map((y) => box(0.45, 0.36, 0.06, x === 0 && y === 0.85 ? 'r' : 'k', x, y, 0.26))), cyl(0.08, 0.08, 0.5, 's', -0.7, 2.5, 0), cyl(0.08, 0.08, 0.5, 's', 0.7, 2.5, 0)],
  handoff: [...person(-0.95, 0, 'r'), ...person(0.95, 0, 's'), box(0.7, 0.9, 0.12, 'w', 0, 1.35, 0.55)],
  megaphone: [cyl(0.32, 1.1, 1.7, 'r', 0.5, 1.6, 0, 0, 0, 1.75), cyl(1.12, 1.12, 0.16, 'w', 1.36, 1.76, 0, 0, 0, 1.75), box(0.8, 0.6, 0.6, 's', -0.7, 1.4, 0, 0, 0, 0.18), box(0.26, 0.9, 0.26, 's', -0.4, 0.75, 0, 0, 0, 0.15)],
  clock: [cyl(1.25, 1.25, 0.5, 's', 0, 1.4, 0, Math.PI / 2), cyl(1.05, 1.05, 0.54, 'w', 0, 1.4, 0, Math.PI / 2), box(0.14, 0.8, 0.08, 's', 0, 1.75, 0.31), box(0.6, 0.14, 0.08, 'r', 0.27, 1.4, 0.31), box(0.3, 0.5, 0.3, 's', -0.75, 0.2, 0, 0, 0, -0.5), box(0.3, 0.5, 0.3, 's', 0.75, 0.2, 0, 0, 0, 0.5)],
  skills: [box(2.6, 1.7, 0.9, 's', 0, 0.85, 0), box(2.64, 0.12, 0.94, 'k', 0, 1.05, 0), box(0.4, 0.4, 0.1, 'y', 0, 1, 0.5), box(0.14, 0.4, 0.2, 's', -0.4, 1.85, 0), box(0.14, 0.4, 0.2, 's', 0.4, 1.85, 0), box(0.94, 0.14, 0.2, 's', 0, 2.08, 0)],
  // Emails
  cc: [...envelope(-0.45, 2.1, -0.9, 0.8), ...envelope(0, 1.5, -0.1, 0.8), ...envelope(0.45, 0.8, 0.7, 0.8)],
  storm: [...envelope(-1, 0.75, 0.4, 0.55), ...envelope(0.15, 1.65, 0, 0.55), ...envelope(1.3, 2.6, -0.4, 0.55), box(0.75, 0.13, 0.13, 'r', -0.9, 1.65, 0.2, 0, 0, 0.75), box(0.75, 0.13, 0.13, 'r', 0.3, 2.6, -0.2, 0, 0, 0.75)],
  bankruptcy: [cyl(1.05, 0.8, 1.8, 'k', 0, 0.9, 0), cyl(0.95, 0.95, 0.06, 's', 0, 1.8, 0), ...envelope(-0.25, 2.1, 0.1, 0.55), ...envelope(0.35, 2.4, -0.3, 0.5)],
  // Hard No
  hardstop: [cyl(1.2, 1.2, 0.26, 'r', 0, 2.5, 0, Math.PI / 2, Math.PI / 8), box(1.5, 0.38, 0.1, 'w', 0, 2.5, 0.16), box(0.2, 2.2, 0.2, 'w', 0, 0.9, -0.14), box(1, 0.16, 1, 's', 0, 0.08, 0)],
  boundaries: [...[-1.2, -0.4, 0.4, 1.2].map((x) => box(0.46, 1.8, 0.2, 'w', x, 0.95, 0)), ...[-1.2, -0.4, 0.4, 1.2].map((x) => box(0.33, 0.33, 0.2, 'w', x, 1.85, 0, 0, 0, Math.PI / 4)), box(3.2, 0.26, 0.14, 'r', 0, 1.35, 0.16), box(3.2, 0.26, 0.14, 'r', 0, 0.6, 0.16)],
  standing: [box(3, 0.18, 1.4, 'w', 0, 1.8, 0), box(0.22, 1.8, 0.8, 's', -1, 0.9, 0), box(0.22, 1.8, 0.8, 's', 1, 0.9, 0), ...terminal(0, 1.88, -0.1, 0.65)],
  // Any attack
  perlast: [...envelope(0, 1.15, 0, 1.1), box(0.4, 1.2, 0.4, 'r', 0, 3.95, 0), box(0.4, 0.4, 0.4, 'r', 0, 2.75, 0)],
  inboxzero: [box(2.6, 0.14, 1.7, 'k', 0, 0.1, 0), box(0.14, 0.8, 1.7, 'k', -1.24, 0.45, 0), box(0.14, 0.8, 1.7, 'k', 1.24, 0.45, 0), box(2.6, 0.8, 0.14, 'k', 0, 0.45, -0.8), box(2.6, 0.4, 0.14, 'k', 0, 0.25, 0.8), box(1.35, 0.32, 0.32, 'r', 0.3, 1.75, 0, 0, 0, 0.85), box(0.75, 0.32, 0.32, 'r', -0.45, 1.5, 0, 0, 0, -0.75)],
  exit: [box(1.7, 2.8, 0.2, 'w', 0, 1.4, 0), box(1.3, 2.5, 0.24, 's', 0, 1.25, 0.02), box(1.2, 2.45, 0.14, 'r', -0.42, 1.25, 0.6, 0, -1.1), box(1.3, 0.4, 0.2, 'm', 0, 3.1, 0)],
  firsttouch: [box(1.7, 1.5, 1.3, 'r', 0, 1.7, 0), box(1.5, 0.5, 1.1, 'r', 0.05, 2.5, 0), box(0.6, 0.9, 0.7, 'd', 0.55, 1.75, 0.75), box(1.2, 0.6, 1.1, 'w', -0.1, 0.7, 0), box(1.24, 0.14, 1.14, 'r', -0.1, 0.7, 0)],
  hustle: [cyl(0.05, 0.72, 1.5, 'r', 0, 2, 0), cyl(0.75, 0.5, 0.8, 'r', 0, 0.95, 0), cyl(0.04, 0.42, 1, 'y', 0.12, 1.55, 0.5), cyl(0.05, 0.4, 0.95, 'r', -0.62, 1.55, 0.1, 0, 0, 0.25), box(1.6, 0.55, 1.2, 's', 0, 0.28, 0)],
  // Helpers
  copilot: [box(1.6, 1.2, 1.1, 'r', 0, 1.5, 0), box(1.2, 0.65, 0.08, 'm', 0, 1.55, 0.57), box(0.14, 0.24, 0.05, 's', -0.26, 1.58, 0.63), box(0.14, 0.24, 0.05, 's', 0.26, 1.58, 0.63), box(0.12, 0.5, 0.12, 's', 0, 2.3, 0), box(2.4, 0.1, 0.34, 'w', 0, 2.56, 0, 0, 0.5)],
  intern: person(0, 0, 'r', 1.1),
  // Money
  options: [box(0.6, 0.7, 0.6, 'w', -1.1, 0.35, 0), box(0.6, 1.3, 0.6, 'w', -0.35, 0.65, 0), box(0.6, 2, 0.6, 'w', 0.4, 1, 0), box(0.6, 3, 0.6, 'r', 1.15, 1.5, 0)],
  backlog: [box(2, 0.35, 1.5, 'w', 0, 0.18, 0), box(2, 0.35, 1.5, 'g', 0.1, 0.54, 0, 0, 0.12), box(2, 0.35, 1.5, 'w', -0.06, 0.9, 0, 0, -0.1), box(2, 0.35, 1.5, 'g', 0.08, 1.26, 0, 0, 0.15), box(2, 0.35, 1.5, 'w', 0, 1.62, 0, 0, -0.06), ...coin(-0.2, 1.88, 0.1), ...coin(-0.15, 2.05, 0.1), ...coin(-0.22, 2.22, 0.1)],
  automation: [box(0.65, 1.5, 0.6, 'r', -0.8, 1.5, 0), box(0.65, 1.5, 0.6, 'r', 0.8, 1.5, 0), box(2.25, 0.7, 0.6, 'r', 0, 0.6, 0), box(0.67, 0.5, 0.62, 'w', -0.8, 2.4, 0), box(0.67, 0.5, 0.62, 'w', 0.8, 2.4, 0)],
  dopamine: [box(2, 2, 0.4, 'w', 0, 1, 0), box(1.6, 1.6, 0.1, 'k', 0, 1, 0.18), box(0.85, 0.34, 0.4, 'r', -0.45, 0.95, 0.35, 0, 0, -0.75), box(1.9, 0.34, 0.4, 'r', 0.45, 1.35, 0.35, 0, 0, 0.9)],
  signing: [box(2.7, 0.5, 1.3, 'g', 0, 0.25, 0), box(2.7, 0.5, 1.3, 'g', 0.08, 0.78, 0.06), box(0.6, 1.08, 1.4, 'w', 0.04, 0.53, 0.03), cyl(0.3, 0.3, 0.12, 'y', 0.04, 1.1, 0), box(0.16, 1.7, 0.16, 'r', 0.9, 1.75, 0.2, 0, 0, -0.5)],
  teflon: [cyl(1.15, 0.9, 0.4, 's', -0.4, 0.3, 0), cyl(1, 1, 0.04, 'k', -0.4, 0.5, 0), box(1.9, 0.2, 0.32, 'r', 1.5, 0.45, 0), cyl(0.5, 0.55, 0.1, 'w', -0.4, 1.3, 0), cyl(0.22, 0.24, 0.16, 'y', -0.4, 1.42, 0)],
  // Survival
  headphones: [cyl(0.55, 0.55, 0.45, 'r', -0.95, 0.7, 0, 0, 0, Math.PI / 2), cyl(0.55, 0.55, 0.45, 'r', 0.95, 0.7, 0, 0, 0, Math.PI / 2), box(0.24, 1.3, 0.34, 's', -1.2, 1.35, 0), box(0.24, 1.3, 0.34, 's', 1.2, 1.35, 0), box(0.95, 0.24, 0.34, 's', -0.82, 2.2, 0, 0, 0, 0.65), box(0.95, 0.24, 0.34, 's', 0.82, 2.2, 0, 0, 0, -0.65), box(1, 0.24, 0.34, 's', 0, 2.47, 0)],
  webinar: [...terminal(0, 0, 0, 1.2, 'm'), box(0.12, 0.7, 0.1, 's', 0, 1.2, 0.88), box(0.6, 0.3, 0.1, 's', -0.26, 1.5, 0.88, 0, 0, -0.6), box(0.6, 0.3, 0.1, 's', 0.26, 1.35, 0.88, 0, 0, 0.6)],
  espresso: [...mug(0, 0, 0, 1.4), ...[-0.4, 0.05, 0.5].map((x, i) => box(0.12, 0.6, 0.12, 'w', x, 2.2 + (i % 2) * 0.2, 0, 0, 0, 0.25))],
  parachute: [cyl(0.5, 1.6, 0.7, 'y', 0, 2.9, 0), cyl(1.6, 1.5, 0.12, 'w', 0, 2.5, 0), box(0.05, 1.7, 0.05, 'w', -0.75, 1.75, 0, 0, 0, 0.85), box(0.05, 1.7, 0.05, 'w', 0.75, 1.75, 0, 0, 0, -0.85), ...person(0, 0, 'r', 0.62)],
  couch: [box(3, 0.6, 1.3, 's', 0, 0.5, 0), box(3, 1, 0.4, 's', 0, 1.1, -0.5), box(0.4, 0.9, 1.3, 's', -1.4, 0.75, 0), box(0.4, 0.9, 1.3, 's', 1.4, 0.75, 0), box(1.5, 0.35, 0.7, 'r', 0.15, 0.98, 0.1), box(0.5, 0.45, 0.5, 't', -0.85, 1.02, 0.1), box(0.18, 0.47, 0.52, 's', -1.1, 1.03, 0.1)],
  walking: [box(1.9, 0.6, 0.8, 'r', 0.15, 0.55, 0.5), box(0.9, 0.8, 0.8, 'r', -0.35, 1.05, 0.5), box(2, 0.24, 0.84, 'w', 0.15, 0.13, 0.5), box(1.9, 0.6, 0.8, 'r', 0.55, 1.05, -0.8), box(0.9, 0.8, 0.8, 'r', 0.05, 1.55, -0.8), box(2, 0.24, 0.84, 'w', 0.55, 0.63, -0.8)],
  flex: [box(1.9, 0.24, 1.2, 's', 0, 0.12, 0), box(1.9, 0.24, 1.2, 's', 0, 2.7, 0), cyl(0.7, 0.14, 1.1, 'w', 0, 2, 0), cyl(0.14, 0.7, 1.1, 'w', 0, 0.86, 0), cyl(0.2, 0.68, 0.6, 'r', 0, 0.6, 0.12), box(0.12, 2.4, 0.12, 's', -0.8, 1.4, 0.3), box(0.12, 2.4, 0.12, 's', 0.8, 1.4, 0.3)],
  // With a catch
  openoffice: [box(3.2, 0.14, 1.5, 'w', 0, 0.75, 0), box(0.16, 0.7, 1.4, 'w', -1.4, 0.35, 0), box(0.16, 0.7, 1.4, 'w', 1.4, 0.35, 0), ...[-1.05, 0, 1.05].flatMap((x) => person(x, -1.1, 's', 0.85)), ...[-1.05, 0, 1.05].map((x) => box(0.7, 0.55, 0.4, 'w', x, 1.1, 0.1))],
  handcuffs: [...[-1.15, 1.15].flatMap((x) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(0.62, 0.26, 0.34, 'y', x + Math.cos((i * Math.PI) / 4) * 0.68, 1 + Math.sin((i * Math.PI) / 4) * 0.68, 0, 0, 0, (i * Math.PI) / 4 + Math.PI / 2))), box(0.3, 0.2, 0.3, 'g', -0.27, 1.02, 0, 0, 0, 0.4), box(0.3, 0.2, 0.3, 'g', 0, 0.94, 0), box(0.3, 0.2, 0.3, 'g', 0.27, 1.02, 0, 0, 0, -0.4), box(0.5, 0.5, 0.4, 'g', -0.6, 1, 0), box(0.5, 0.5, 0.4, 'g', 0.6, 1, 0)],
  scope: [box(1.1, 0.7, 1.1, 'w', 0, 0.35, 0), box(1.6, 0.7, 1.2, 'w', 0.15, 1.05, 0), box(2.1, 0.7, 1.3, 'w', -0.1, 1.75, 0), box(2.7, 0.7, 1.4, 'r', 0.12, 2.45, 0)],
  alwayson: [box(1.5, 2.6, 0.3, 's', 0, 1.3, 0), box(1.26, 2.1, 0.08, 'm', 0, 1.35, 0.15), box(0.5, 0.5, 0.5, 'r', 0.75, 2.6, 0.1)],
  pto: [cyl(0.05, 1.7, 0.8, 'r', 0, 2.8, 0, 0.1, 0, 0.15), cyl(0.07, 0.07, 2.6, 'w', 0.1, 1.4, 0, 0, 0, 0.12), box(3, 0.24, 2, 'y', 0, 0.1, 0), box(0.9, 0.18, 1.5, 'w', 0.85, 0.32, 0.1)],
  // Jobs
  badge: person(0, 0, 'r', 1.1),
  crown: [...person(0, 0, 'r', 1), box(0.74, 0.22, 0.74, 'y', 0, 2.5, 0), ...[-0.28, 0, 0.28].map((x) => box(0.16, 0.24, 0.74, 'y', x, 2.7, 0))],
  pager: [box(1.9, 1.3, 0.6, 's', 0, 0.75, 0), box(1.45, 0.5, 0.08, 'm', 0, 0.98, 0.31), box(0.3, 0.2, 0.08, 'r', 0.5, 0.42, 0.31), box(0.3, 0.2, 0.08, 'w', -0.5, 0.42, 0.31)],
};

export const hasProp = (name) => name in PROPS;

const SIZE = 224;
let studio;
function openStudio() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b4aa, 1.9));
  const sun = new THREE.DirectionalLight(0xffedd2, 2.7);
  sun.position.set(-7, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.bias = -0.002;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 26 });
  scene.add(sun);
  return { renderer, scene, camera, mats: {} };
}

function draw(name) {
  studio ||= openStudio();
  const { renderer, scene, camera, mats } = studio, group = new THREE.Group(), own = [];
  for (const [shape, a, b, d, col, x, y, z, rx, ry, rz] of PROPS[name]) {
    const geo = shape === 'box' ? boxGeo(a, b, d) : new THREE.CylinderGeometry(a, b, d, 16);
    if (shape !== 'box') own.push(geo);
    const m = new THREE.Mesh(geo, (mats[col] ||= new THREE.MeshLambertMaterial({ color: c[col], emissive: col === 'm' ? C.screen : 0, emissiveIntensity: 0.35, flatShading: true })));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  group.rotation.y = -0.5;
  group.updateMatrixWorld(true);
  // Fill the frame, whatever the object's size.
  const ball = new THREE.Box3().setFromObject(group), mid = ball.getCenter(new THREE.Vector3()), size = ball.getSize(new THREE.Vector3());
  const half = Math.max(size.x * 0.52, size.y * 0.47 + size.z * 0.24) + 0.08;
  Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
  camera.updateProjectionMatrix();
  camera.position.set(mid.x, mid.y + 6, mid.z + 12);
  camera.lookAt(mid);
  scene.add(group);
  renderer.render(scene, camera);
  scene.remove(group);
  own.forEach((geo) => geo.dispose());
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return { canvas, url: canvas.toDataURL() };
}

const drawn = new Map();
export function prop(name) {
  if (!drawn.has(name)) {
    try {
      drawn.set(name, draw(name));
    } catch {
      drawn.set(name, null); // no second WebGL context: the line drawing will do
    }
  }
  return drawn.get(name);
}

// Draw the rest a few at a time while nothing much is happening, so the first card never waits. `idle` says when that is.
export function warmProps(idle) {
  const names = Object.keys(PROPS), next = () => {
    if (!idle()) return setTimeout(next, 500);
    const name = names.shift();
    if (!name) return;
    prop(name);
    setTimeout(next, 30);
  };
  next();
}
