// What the sea dropped as it left: shells, starfish, urchins, coral sprigs, pebbles and driftwood, laid out afresh around the traveller.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { dress, WET_GLSL } from './atmosphere.js';
import { groundHeight, groundNormal, roadAt } from './terrain.js';
import { noise } from '../kit/random.js';

const CELL = 2.3,
  REACH = 52,
  MOST = 620,
  TAU = Math.PI * 2;

const model = (seed, work) => {
  const f = new Forge(seed);
  f.shade = 0.09;
  work(f);
  return f.geometry('solid');
};
const FINDS = {
  scallop: () =>
    model(401, (f) => {
      for (let k = 0; k < 7; k++) {
        const a = (k / 6 - 0.5) * 2;
        f.beam(k % 2 ? '#fff0dc' : '#f08f7c', [0, 0.05, 0.25], [Math.sin(a) * 0.5, 0.16, 0.25 - Math.cos(a) * 0.62], 0.05, 0.12, 5);
      }
      f.ball('#f6b9a0', 0, 0.06, 0.28, 0.16, 0.08, 0.1, 0);
    }),
  whelk: () =>
    model(402, (f) => {
      for (let k = 0; k < 6; k++)
        f.tube(k % 2 ? '#fff0dc' : '#d9826c', k * 0.15 - 0.4, 0.16, 0, 0.3 - k * 0.046, 0.25 - k * 0.046, 0.18, 7, 0, 0, -Math.PI / 2);
      f.ball('#ffd9b8', -0.42, 0.18, 0.05, 0.12, 0.2, 0.2, 1);
    }),
  starfish: () =>
    model(403, (f) => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        f.beam('#f2632f', [0, 0.12, 0], [Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62], 0.19, 0.05, 5).ball(
          '#ffd08a',
          Math.cos(a) * 0.3,
          0.23,
          Math.sin(a) * 0.3,
          0.05,
          0.04,
          0.05,
          0,
        );
      }
    }),
  urchin: () =>
    model(404, (f) => {
      f.ball('#5b2f78', 0, 0.2, 0, 0.26, 0.22, 0.26, 1);
      for (let k = 0; k < 20; k++) {
        const a = k * 2.4,
          h = 0.15 + (k / 20) * 0.85,
          r = Math.sqrt(1 - h * h * 0.8);
        f.beam('#8d4fae', [0, 0.18, 0], [Math.cos(a) * r * 0.55, 0.18 + h * 0.45, Math.sin(a) * r * 0.55], 0.035, 0.008, 3);
      }
    }),
  sprig: () =>
    model(405, (f) => {
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4,
          x = Math.cos(a),
          z = Math.sin(a),
          h = 0.55 + (k % 3) * 0.2;
        f.limb(
          k % 2 ? '#ef4f6b' : '#ff7f62',
          [
            [0, -0.05, 0],
            [x * 0.16, h * 0.5, z * 0.16],
            [x * 0.36, h, z * 0.36],
          ],
          [0.085, 0.07, 0.05],
          5,
        ).ball('#ffe4c4', x * 0.36, h, z * 0.36, 0.065, 0.065, 0.065, 0);
      }
    }),
  tubes: () =>
    model(406, (f) => {
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4,
          r = 0.1 * Math.sqrt(k) * 1.6;
        f.tube(
          k % 2 ? '#2f9f98' : '#58c9b6',
          Math.cos(a) * r,
          -0.06,
          Math.sin(a) * r,
          0.09,
          0.13,
          0.35 + (k % 4) * 0.14,
          6,
          Math.sin(a) * 0.2,
          0,
          -Math.cos(a) * 0.2,
        );
      }
    }),
  pebbles: () =>
    model(407, (f) => {
      [
        [0, 0, 0.26, '#8f6470'],
        [0.42, 0.14, 0.17, '#c9a08e'],
        [-0.3, 0.3, 0.14, '#6d5470'],
        [0.1, -0.4, 0.12, '#e0c0a4'],
        [-0.45, -0.2, 0.1, '#a87880'],
      ].forEach(([x, z, r, ink]) => f.ball(ink, x, r * 0.3, z, r, r * 0.6, r * 0.85, 1, x * 9));
    }),
  driftwood: () =>
    model(408, (f) => {
      f.limb(
        '#b59a86',
        [
          [-1.1, 0.02, 0],
          [-0.3, 0.16, 0.12],
          [0.5, 0.12, -0.06],
          [1.2, 0.3, 0.1],
        ],
        [0.12, 0.14, 0.1, 0.03],
        5,
      ).beam('#a08673', [0.1, 0.14, 0.05], [0.45, 0.6, 0.3], 0.07, 0.02, 4);
    }),
};
const NAMES = Object.keys(FINDS);
/** Three sorts of ground, each with its own mix: shell banks, reef gardens, and bare flats. */
const BANK = ['scallop', 'whelk', 'scallop', 'pebbles', 'starfish'],
  REEF = ['sprig', 'tubes', 'sprig', 'urchin', 'starfish', 'pebbles'],
  FLAT = ['pebbles', 'whelk', 'pebbles', 'scallop', 'driftwood'],
  MEADOW = ['pebbles', 'driftwood'];

const material = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
  key: 'litter',
  color: WET_GLSL,
  vertex: `transformed *= 1.0 - smoothstep(${(REACH * 0.62).toFixed(1)}, ${(REACH - 5).toFixed(1)}, distance(instanceMatrix[3].xyz, cameraPosition));`,
});
const chance = (i, j, k) => {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** What a foot or a hull sends flying, and how it lies; coral stays rooted and gravel stays put. */
const KICKED = { scallop: 'flat', starfish: 'flat', driftwood: 'flat', whelk: 'shell', urchin: 'shell' },
  MOVED = 260; // finds out of their place that are remembered
const square = (i, j) => (i + 4096) * 8192 + j + 4096;

export class TideLitter {
  constructor(scene, loose) {
    this.loose = loose;
    this.slots = new Map(); // square of sand -> where its find is drawn
    this.moved = new Map(); // square of sand -> the body its find has become
    this.piles = Object.fromEntries(
      NAMES.map((name) => {
        const mesh = new THREE.InstancedMesh(FINDS[name](), material, MOST);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        return [name, mesh];
      }),
    );
    this.at = { x: 1e9, z: 1e9 };
  }
  update(eye, reach) {
    if (reach === this.reach && Math.hypot(eye.x - this.at.x, eye.z - this.at.z) < 4) return;
    this.at = { x: eye.x, z: eye.z };
    this.reach = reach;
    for (const name of NAMES) this.piles[name].count = 0;
    this.slots.clear();
    const i0 = Math.floor(eye.x / CELL),
      j0 = Math.floor(eye.z / CELL),
      n = Math.ceil((REACH * reach) / CELL);
    for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) this.dropAt(i, j, eye);
    for (const body of this.moved.values()) {
      const pile = this.piles[body.name],
        near = Math.hypot(body.pos.x - eye.x, body.pos.z - eye.z) < REACH * reach && pile.count < MOST;
      body.slot = near ? pile.count++ : -1;
      if (near) pile.setMatrixAt(body.slot, body.last);
    }
    for (const name of NAMES) this.piles[name].instanceMatrix.needsUpdate = true;
  }
  /** The same square of sand always holds the same find. */
  dropAt(i, j, eye) {
    if (this.moved.has(square(i, j))) return;
    const x = (i + chance(i, j, 1)) * CELL,
      z = (j + chance(i, j, 2)) * CELL;
    if (Math.hypot(x - eye.x, z - eye.z) > REACH * this.reach) return;
    const drift = noise(x / 19 + 4, z / 19),
      reef = noise(x / 34 + 70, z / 34),
      y = groundHeight(x, z);
    if (chance(i, j, 3) > 0.2 + Math.max(0, drift) * 0.9 || roadAt(x, z) > 0.2) return;
    groundNormal(x, z, up);
    if (up.y < 0.8) return;
    const mix = y > 1 ? MEADOW : reef > 0.22 ? REEF : drift > 0.18 ? BANK : FLAT,
      name = mix[Math.floor(chance(i, j, 4) * mix.length)],
      pile = this.piles[name];
    if (pile.count >= MOST) return;
    const s = 0.4 + chance(i, j, 5) ** 3 * 0.5;
    turn.setFromAxisAngle(Y, chance(i, j, 6) * TAU).premultiply(tilt.setFromUnitVectors(Y, up));
    if (name in KICKED) this.slots.set(square(i, j), { name, index: pile.count });
    pile.setMatrixAt(pile.count++, place.compose(spot.set(x, y, z), turn, size.set(s, s, s)));
  }
  /** Whatever lies within r of someone passing comes loose. */
  stir({ x, y, z }, r) {
    const i0 = Math.floor(x / CELL),
      j0 = Math.floor(z / CELL);
    for (let j = j0 - 1; j <= j0 + 1; j++)
      for (let i = i0 - 1; i <= i0 + 1; i++) {
        const k = square(i, j),
          slot = this.slots.get(k);
        if (!slot) continue;
        const pile = this.piles[slot.name];
        pile.getMatrixAt(slot.index, place);
        place.decompose(spot, turn, size);
        if (Math.hypot(spot.x - x, spot.z - z) > r + size.x * 0.5 || Math.abs(spot.y - y) > 1.2) continue;
        this.slots.delete(k);
        this.moved.set(k, this.unmoor(slot, pile));
        if (this.moved.size > MOVED) this.forget(this.moved.keys().next().value);
      }
  }
  unmoor({ name, index }, pile) {
    pile.geometry.computeBoundingSphere();
    const { center, radius } = pile.geometry.boundingSphere,
      s = size.x,
      sink = center.clone().multiplyScalar(-s),
      body = this.loose.add({
        kind: KICKED[name],
        pos: spot.clone().sub(sink.clone().applyQuaternion(turn)),
        turn,
        wide: Math.min(0.48, radius * 1.4 * s),
        light: 1.6,
        sink,
        draw: (b, m) => {
          b.last.copy(m).scale(size.set(s, s, s));
          if (b.slot < 0) return;
          pile.setMatrixAt(b.slot, b.last);
          pile.instanceMatrix.needsUpdate = true;
        },
      });
    return Object.assign(body, { name, slot: index, last: place.clone() });
  }
  forget(k) {
    this.loose.remove(this.moved.get(k));
    this.moved.delete(k);
  }
}
const Y = new THREE.Vector3(0, 1, 0),
  up = new THREE.Vector3(),
  spot = new THREE.Vector3(),
  size = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  tilt = new THREE.Quaternion(),
  place = new THREE.Matrix4();
