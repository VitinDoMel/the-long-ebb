// Crates, barrels and crab pots left standing about: at home, down Undertown's street, in the whale's ribs. All of them move.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { HOME, placeById } from '../places.js';
import { groundHeight } from './terrain.js';
import { solidMaterial } from './atmosphere.js';
import { uprightAs } from '../play/loose.js';

const IRON = '#5b5670',
  WOOD = '#9a6a48',
  DARK = '#6b4a3d';
/** Each is one metre tall, with its middle at the origin. */
const MODELS = {
  crate: (f) => {
    f.box(WOOD, 0, 0, 0, 0.98, 0.98, 0.98);
    for (const e of [-0.5, 0.5]) for (const v of [-0.42, 0.42]) f.box(DARK, 0, v, e, 1.04, 0.1, 0.05).box(DARK, e, v, 0, 0.05, 0.1, 1.04);
  },
  barrel: (f) => {
    f.tube(WOOD, 0, -0.5, 0, 0.36, 0.44, 0.5, 10)
      .tube(WOOD, 0, 0, 0, 0.44, 0.36, 0.5, 10)
      .tube(IRON, 0, -0.3, 0, 0.42, 0.43, 0.09, 10)
      .tube(IRON, 0, 0.22, 0, 0.43, 0.41, 0.09, 10);
  },
  pot: (f) => {
    for (let k = 0; k < 4; k++) f.ring(DARK, 0, -0.3, -0.45 + k * 0.3, 0.42, 0.04, 0, 0, 0, Math.PI, 8);
    for (let k = 0; k < 5; k++) {
      const a = (k / 4) * Math.PI,
        x = Math.cos(a) * 0.42,
        y = Math.sin(a) * 0.42 - 0.3;
      f.beam('#d8c398', [x, y, -0.48], [x, y, 0.48], 0.026, 0.026, 4);
    }
  },
};
/** [kind, x, z, size, turn, height above the ground] by the place they belong to. */
const LEFT = {
  home: [
    ...Array.from({ length: 9 }, (_, i) => {
      const a = 0.2 + i * 0.36,
        r = 21 + (i % 3) * 2.5;
      return [i % 4 === 3 ? 'barrel' : 'crate', Math.cos(a) * r, Math.sin(a) * r, 1.1, i];
    }),
    ['crate', 12, -31, 0.9, 0.3],
    ['crate', 12.1, -31, 0.6, 0.9, 0.9],
    ['barrel', 13.4, -31.6, 1.05, 0],
    ['pot', 12.6, -29.6, 0.9, 1],
  ],
  undertown: [
    ['crate', -5.7, -9.6, 0.9, 0.3],
    ['crate', -5.2, -8.6, 0.62, -0.4],
    ['crate', -5.75, -9.55, 0.55, 0.8, 0.9],
    ['crate', 6.4, 4, 0.8, 0.5],
    ['pot', -4.3, -9.7, 0.9, 0.7],
    ['pot', -4.2, -11, 0.9, -0.3],
    ['pot', 5.4, 3.4, 0.9, 1],
    ['barrel', -6.4, 6.6, 1, 0],
    ['barrel', -5.8, 7.6, 1, 0],
    ['barrel', 6.5, -28.5, 1, 0],
  ],
  // the Far Keeper's weights, and whatever else is heavy enough
  far: [
    ['crate', -17, 7, 1.15, 0.4],
    ['crate', -14, 17, 1.15, 1.1],
    ['barrel', -3, 18, 1.15, 0],
    ['crate', -20, 13, 1, 0.2],
    ['barrel', -8, 21, 1.1, 0],
  ],
  grandmother: [
    ['crate', 4, 9, 1.2, 0.8],
    ['barrel', 6, 6.4, 1.2, 0],
  ],
};

export function layCargo(scene, loose) {
  const lots = { crate: [], barrel: [], pot: [] };
  for (const [id, things] of Object.entries(LEFT)) {
    const p = id === 'home' ? HOME : placeById(id);
    for (const [kind, x, z, s, turn, up = 0] of things) lots[kind].push({ x: p.x + x, z: p.z + z, s, turn, up });
  }
  for (const [kind, lot] of Object.entries(lots)) {
    const f = new Forge(4243);
    f.shade = 0.06;
    MODELS[kind](f);
    const mesh = new THREE.InstancedMesh(f.geometry('solid'), solidMaterial, lot.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    lot.forEach(({ x, z, s, turn, up }, i) => {
      const half = kind === 'pot' ? 0.34 : 0.5,
        draw = (_, m) => {
          mesh.setMatrixAt(i, m.scale(new THREE.Vector3(s, s, s)));
          mesh.instanceMatrix.needsUpdate = true;
        },
        body = loose.add({
          kind: kind === 'pot' ? 'flat' : kind,
          pos: new THREE.Vector3(x, groundHeight(x, z) + up + s * half, z),
          turn: uprightAs(turn),
          wide: s,
          draw,
        });
      draw(body, new THREE.Matrix4().compose(body.pos, body.turn, new THREE.Vector3(1, 1, 1)));
    });
    scene.add(mesh);
  }
}
