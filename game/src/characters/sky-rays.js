// Sky-rays: mantas that learned to fly when the sea left. They wheel over the wonders, so a turning flock means something is below.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { WONDERS } from '../places.js';
import { dress } from '../world/atmosphere.js';
import { groundHeight } from '../world/terrain.js';
import { makeRandom } from '../kit/random.js';

const PER = 7;

export class SkyRays {
  constructor(scene) {
    const f = new Forge(120);
    f.shade = 0.03;
    const row = (z, w, y) => [
      [-w, y, z + w * 0.42],
      [-w * 0.5, 0.12, z + w * 0.1],
      [0, 0.42, z],
      [w * 0.5, 0.12, z + w * 0.1],
      [w, y, z + w * 0.42],
    ];
    f.on('double', () => {
      f.loft([row(-2.2, 0.9, 0.1), row(-1.2, 3.1, 0), row(-0.2, 5.4, 0), row(0.9, 4.1, 0), row(2.2, 1.4, 0), row(3, 0.3, 0.1)], (r, i) =>
        r === 1 && (i === 0 || i === 3) ? '#f6ead2' : i === 1 || i === 2 ? '#39407c' : '#4c5a9c',
      );
      f.quad('#f6ead2', [-3.6, -0.14, 0.6], [0, -0.12, -1.6], [3.6, -0.14, 0.6], [0, -0.12, 2.4]);
      f.quad('#39407c', [-0.12, 0.2, 2.8], [0.12, 0.2, 2.8], [0.03, 0.1, 9], [-0.03, 0.1, 9]);
      for (const s of [-1, 1]) f.quad('#39407c', [s * 0.5, 0.1, -2.1], [s * 0.95, 0.1, -2], [s * 0.85, -0.1, -3.3], [s * 0.6, -0.1, -3.3]);
    });
    const material = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), {
      key: 'ray',
      vertexHead: 'attribute float beat;',
      vertex:
        'float flapT = uTime * 1.9 + beat; float reachX = abs(position.x); transformed.y += sin(flapT - reachX * 0.38) * reachX * reachX * 0.062 + sin(flapT) * 0.25; transformed.y += sin(flapT * 0.5 - position.z * 0.5) * max(0.0, position.z - 2.5) * 0.14;',
    });
    const rnd = makeRandom(44),
      g = f.geometry('double');
    this.flocks = [...WONDERS.map((w) => ({ x: w.x, z: w.z, r: 46 + rnd() * 26, h: 34 + rnd() * 22 })), { x: 20, z: 760, r: 90, h: 44 }];
    this.count = this.flocks.length * PER;
    g.setAttribute(
      'beat',
      new THREE.InstancedBufferAttribute(
        new Float32Array(this.count).map(() => rnd() * 6.28),
        1,
      ),
    );
    this.each = Array.from({ length: this.count }, (_, i) => ({
      flock: this.flocks[Math.floor(i / PER)],
      a: ((i % PER) / PER) * 6.28 + rnd() * 0.5,
      r: 0.7 + rnd() * 0.6,
      h: rnd() * 16 - 8,
      s: 0.6 + rnd() * 0.7,
      v: 0.09 + rnd() * 0.05,
    }));
    for (const k of this.flocks) k.y = Math.max(groundHeight(k.x, k.z), -8) + k.h;
    this.mesh = new THREE.InstancedMesh(g, material, this.count);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    scene.add(this.mesh);
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
  }
  update(time) {
    const o = this.o;
    this.each.forEach((e, i) => {
      const a = e.a + time * e.v,
        r = e.flock.r * e.r;
      o.position.set(e.flock.x + Math.cos(a) * r, e.flock.y + e.h + Math.sin(time * 0.3 + e.a) * 3, e.flock.z + Math.sin(a) * r * 0.85);
      o.rotation.set(0, -a - Math.PI, -0.32);
      o.scale.setScalar(e.s);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
