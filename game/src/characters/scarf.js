// Oona's scarf: a length of soft red wool on a chain of knots, pleated across, that streams in the wind and hangs in a calm.
import * as THREE from 'three';
import { woolMaterial } from '../world/atmosphere.js';

const KNOTS = 20,
  LINK = 0.1,
  ACROSS = 7;
const UP = new THREE.Vector3(0, 1, 0),
  d = new THREE.Vector3(),
  along = new THREE.Vector3(),
  side = new THREE.Vector3(),
  face = new THREE.Vector3();

export class Scarf {
  constructor(scene) {
    this.knots = Array.from({ length: KNOTS }, () => ({ p: new THREE.Vector3(), q: new THREE.Vector3() }));
    this.points = new Float32Array(KNOTS * ACROSS * 3);
    const g = new THREE.BufferGeometry(),
      index = [],
      inks = new Float32Array(KNOTS * ACROSS * 3);
    for (let i = 0; i < KNOTS; i++)
      for (let k = 0; k < ACROSS; k++) {
        const o = i * ACROSS + k,
          ink = new THREE.Color(i > 17 ? '#f0b23a' : '#e23b28');
        inks.set([ink.r, ink.g, ink.b], o * 3);
        if (i < KNOTS - 1 && k < ACROSS - 1) index.push(o, o + 1, o + ACROSS, o + 1, o + ACROSS + 1, o + ACROSS);
      }
    g.setAttribute('position', new THREE.BufferAttribute(this.points, 3));
    g.setAttribute('color', new THREE.BufferAttribute(inks, 3));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, woolMaterial);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    scene.add(this.mesh);
  }
  /** neck: where it is tied. back: the way her back faces. */
  update(dt, neck, back, time, windX, windZ) {
    const k = this.knots,
      h = Math.min(dt, 0.033);
    if (k[0].p.distanceTo(neck) > 5)
      k.forEach((n, i) => {
        n.p.copy(neck).addScaledVector(back, 0.1 + i * 0.03).y -= i * LINK * 0.9;
        n.q.copy(n.p);
      });
    for (let i = 1; i < KNOTS; i++) {
      const n = k[i],
        vx = (n.p.x - n.q.x) * 0.9,
        vy = (n.p.y - n.q.y) * 0.9,
        vz = (n.p.z - n.q.z) * 0.9,
        t = i / KNOTS,
        flap = Math.sin(time * 6.5 - i * 0.62) * (1.2 + t * 3.4);
      n.q.copy(n.p);
      n.p.x += vx + (windX * 15 - windZ * flap) * h * h;
      n.p.z += vz + (windZ * 15 + windX * flap) * h * h;
      n.p.y += vy + (-10 + Math.sin(time * 4.6 - i * 0.5) * 5 * Math.min(1.4, Math.hypot(windX, windZ))) * h * h;
    }
    for (let pass = 0; pass < 7; pass++) {
      k[0].p.copy(neck);
      for (let i = 1; i < KNOTS; i++) {
        const inside = d.copy(k[i].p).sub(neck).dot(back);
        if (inside < 0.08 + i * 0.012 && d.length() < 1.2) k[i].p.addScaledVector(back, (0.08 + i * 0.012 - inside) * 0.35); // it lies on her back, not in it
        if (i > 1) {
          d.copy(k[i].p).sub(k[i - 2].p);
          const l = d.length() || 1e-4;
          if (l < LINK * 1.86) k[i].p.addScaledVector(d, (LINK * 1.86 - l) / l);
        } // wool bends, it does not crease
        d.copy(k[i].p).sub(k[i - 1].p);
        k[i].p.addScaledVector(d, (LINK - (d.length() || 1e-4)) / (d.length() || 1e-4));
      }
    }
    this.weave(time, back);
  }
  /** Lay the wool over the knots: gathered at the neck, opening out in soft folds toward the end. */
  weave(time, back) {
    const k = this.knots;
    for (let i = 0; i < KNOTS; i++) {
      along
        .copy(k[Math.min(KNOTS - 1, i + 1)].p)
        .sub(k[Math.max(0, i - 1)].p)
        .normalize();
      side.set(-back.z, 0, back.x).multiplyScalar(0.75).addScaledVector(UP, 0.65);
      side.addScaledVector(along, -side.dot(along)).normalize();
      face.crossVectors(along, side);
      const t = i / (KNOTS - 1),
        wide = 0.08 + 0.12 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5),
        deep = 0.05 - t * 0.018,
        twist = Math.sin(time * 2.2 - i * 0.33) * 0.35 * t;
      for (let c = 0; c < ACROSS; c++) {
        const u = (c / (ACROSS - 1)) * 2 - 1,
          fold = Math.sin(u * 5.2 + i * 0.24 + Math.sin(time * 1.6 - i * 0.4) * 0.8) * deep + u * twist * wide;
        const a = u * wide * (1 - Math.abs(twist) * 0.3),
          o = (i * ACROSS + c) * 3,
          p = k[i].p;
        this.points[o] = p.x + side.x * a + face.x * fold;
        this.points[o + 1] = p.y + side.y * a + face.y * fold;
        this.points[o + 2] = p.z + side.z * a + face.z * fold;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
