// Home: the village at Lantern Head. Crooked cottages round the Mother Lamp, a sail mill, and a long pier that ends in dry air.
import { Forge } from '../kit/forge.js';
import { HOME } from '../places.js';
import { groundHeight } from '../world/terrain.js';
import { addBlock, addPost } from '../play/solids.js';

const TAU = Math.PI * 2,
  CREAM = '#f6ead2',
  RED = '#d8443a',
  TEAL = '#3f8f8a',
  BRASS = '#d9a441',
  WOOD = '#9a6a48',
  DARK = '#4a3550';
const WALLS = ['#f3dcae', '#e79a7c', '#8fc0b8', '#f0c25e', '#d8889c'],
  ROOFS = ['#4d4470', '#a2454a', '#2f6f74'];
/** Cottages by bearing and distance from the Mother Lamp; the north side stays open to the view. */
const LOTS = [
  [0.35, 33],
  [0.95, 36],
  [1.6, 30],
  [2.2, 37],
  [2.85, 32],
  [-0.25, 44],
  [3.4, 45],
  [1.25, 52],
  [1.95, 53],
];

function cottage(f, i) {
  const w = 6.4 + f.random() * 1.6,
    d = 5.6 + f.random() * 1.4,
    h = 3.6 + f.random() * 2.2,
    wall = WALLS[i % 5],
    roof = ROOFS[i % 3];
  f.box('#b39a86', 0, -0.6, 0, w + 0.5, 2, d + 0.5).box(wall, 0, h / 2, 0, w, h, d);
  f.loft(
    [
      [
        [-w / 2 - 0.5, h - 0.2, -d / 2 - 0.5],
        [0, h + 3.3, -d / 2 - 0.5],
        [w / 2 + 0.5, h - 0.2, -d / 2 - 0.5],
      ],
      [
        [-w / 2 - 0.5, h - 0.2, d / 2 + 0.5],
        [0, h + 3.3, d / 2 + 0.5],
        [w / 2 + 0.5, h - 0.2, d / 2 + 0.5],
      ],
    ],
    () => roof,
  );
  f.on('double', () =>
    f.triangles([-w / 2, h, d / 2, w / 2, h, d / 2, 0, h + 3, d / 2, w / 2, h, -d / 2, -w / 2, h, -d / 2, 0, h + 3, -d / 2], wall),
  );
  f.box(DARK, 0.9, 1.35, -d / 2, 1.2, 2.5, 0.2)
    .box(CREAM, -1.6, 1.9, -d / 2, 1.5, 1.5, 0.16)
    .on('glow', () => f.box('#ffcf7a', -1.6, 1.9, -d / 2 - 0.06, 1.15, 1.15, 0.12).ball('#ffd98a', 0, h + 1.1, -d / 2, 0.42, 0.42, 0.14));
  f.box('#a86a5c', w * 0.24, h + 2.3, d * 0.15, 0.9, 2.8, 0.9).tube(BRASS, w * 0.24, h + 3.7, d * 0.15, 0.2, 0.2, 0.5, 6);
  return [w, d, h];
}

export function raiseLanternHead(scene) {
  const f = new Forge(310),
    y0 = groundHeight(HOME.x, HOME.z);
  LOTS.forEach(([a, r], i) => {
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = groundHeight(HOME.x + x, HOME.z + z) - y0,
      turn = Math.PI / 2 - a + (f.random() - 0.5) * 0.3 + Math.PI * 0;
    let size;
    f.at(x, y, z, 0, turn, 0, () => {
      size = cottage(f, i);
    });
    addBlock(HOME.x + x, HOME.z + z, size[0], size[1], turn, y0 + y - 2, y0 + y + size[2] + 1);
  });
  // the sail mill that grinds shell for the paths
  f.at(-47, groundHeight(HOME.x - 47, HOME.z - 14) - y0, -14, 0, 0.5, 0, () => {
    f.tube(CREAM, 0, -1, 0, 3.6, 2.3, 11, 9)
      .tube(RED, 0, 10, 0, 2.7, 0.2, 2.8, 9)
      .tube(RED, 0, 4, 0, 3.15, 3.02, 0.8, 9)
      .box(DARK, 0, 1.2, -3.3, 1.3, 2.6, 0.5)
      .beam(WOOD, [0, 9.4, 0], [0, 9.4, -3.6], 0.2);
    for (let k = 0; k < 6; k++)
      f.at(0, 9.4, -3.6, 0, 0, (k / 6) * TAU + 0.2, () =>
        f
          .beam(WOOD, [0, 0, 0], [0, 6.6, 0], 0.1, 0.06, 4)
          .on('double', () => f.quad(k % 2 ? RED : CREAM, [0.1, 1.2, 0], [1.7, 1.7, 0.25], [1.4, 6.2, 0.25], [0.1, 6.4, 0])),
      );
  });
  addPost(HOME.x - 47, HOME.z - 14, 3.6, y0 - 3, y0 + 10);
  // the pier, striding out over nothing on long legs, with a boat hung from its end
  f.at(40, 0, -40, 0, -0.55, 0, () => {
    for (let k = 0; k < 15; k++) {
      const z = -k * 3.4,
        gx = HOME.x + 40 + z * Math.sin(-0.55),
        gz = HOME.z - 40 + z * Math.cos(-0.55),
        low = groundHeight(gx, gz) - y0;
      for (let b = 0; b < 4; b++) f.box((k + b) % 3 ? '#b98f62' : '#a57c55', 0, 0.55, z - b * 0.85, 4.2, 0.2, 0.78);
      for (const s of [-1, 1]) {
        f.beam(WOOD, [s * 1.9, low - 1, z], [s * 1.8, 1.7, z], 0.17, 0.14, 5);
        if (k % 3 === 0) f.on('glow', () => f.ball('#ffc46a', s * 1.8, 2, z, 0.2, 0.26, 0.2));
      }
      f.beam('#d8c398', [-1.8, 1.6, z], [-1.8, 1.6, z - 3.4], 0.04, 0.04, 4).beam('#d8c398', [1.8, 1.6, z], [1.8, 1.6, z - 3.4], 0.04, 0.04, 4);
    }
    f.beam(WOOD, [1.6, 0.6, -49], [1.6, 6, -49], 0.2)
      .beam(WOOD, [1.6, 5.8, -49], [5, 6.4, -51], 0.15)
      .beam('#d8c398', [5, 6.3, -51], [5, 2, -51], 0.04, 0.04, 4)
      .at(5, 0.4, -51, 0.12, 0.5, 0, () => f.hull(5, 1.9, 1.1, [WOOD, TEAL, CREAM], 0.3, 0.7, 8));
  });
  addBlock(HOME.x + 40 + Math.sin(0.55) * 25.5, HOME.z - 40 - Math.cos(0.55) * 25.5, 4.2, 51, -0.55, 1e8, y0 + 0.65);
  // washing, crates, nets, and a bench with a view
  for (const [ax, az, bx, bz] of [
    [24, 22, 32, 14],
    [-24, 24, -33, 17],
  ]) {
    f.beam(WOOD, [ax, 0, az], [ax, 3, az], 0.09)
      .beam(WOOD, [bx, 0, bz], [bx, 3, bz], 0.09)
      .beam('#d8c398', [ax, 2.9, az], [bx, 2.9, bz], 0.03, 0.03, 3);
    for (let k = 1; k < 6; k++) {
      const t = k / 6.5,
        u = t + 0.1,
        p = (q, h) => [ax + (bx - ax) * q, h, az + (bz - az) * q];
      f.on('double', () =>
        f.quad([RED, CREAM, TEAL, BRASS, CREAM][k % 5], p(t, 2.9), p(u, 2.9), p(u, 1.4 + (k % 2) * 0.4), p(t, 1.4 + (k % 2) * 0.4)),
      );
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = 0.2 + i * 0.36,
      r = 21 + (i % 3) * 2.5;
    f.box(i % 2 ? WOOD : '#b98f62', Math.cos(a) * r, 0.5, Math.sin(a) * r, 1.1, 1.1, 1.1, 0, i);
  }
  const g = f.group();
  g.position.set(HOME.x, y0, HOME.z);
  scene.add(g);
}
