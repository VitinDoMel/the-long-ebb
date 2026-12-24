// The wind: it backs and veers, gusts in lanes you can see coming, and drives sails, cloaks, weed and dust alike.
import * as THREE from 'three';
import { groundHeight } from './terrain.js';
import { noise, wrapAngle } from '../kit/random.js';
import { air } from './atmosphere.js';

const COUNT = 260,
  SEGS = 9,
  USUAL = 0.35;
/** Behind her on the way from Lantern Head to Penny Light, and gentle: a first sail should not end in a wall. */
const FAIR = -2.1,
  GENTLE = 0.8;

export class Wind {
  constructor(scene) {
    this.angle = 0.35; // the way it blows toward, 0 = east, PI/2 = south
    this.base = FAIR;
    this.strength = 1;
    this.power = GENTLE;
    this.time = 0;
    this.dir = new THREE.Vector2(1, 0);
    const g = new THREE.BufferGeometry();
    this.positions = new Float32Array(COUNT * SEGS * 2 * 3);
    this.alpha = new Float32Array(COUNT * SEGS * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < COUNT; i++)
      for (let s = 0; s < SEGS - 1; s++) {
        const o = (i * SEGS + s) * 2;
        index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    g.setIndex(index);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: air,
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform vec3 uHorizon; uniform float uNight; varying float vA; void main(){ gl_FragColor=vec4(mix(uHorizon,vec3(1.),.6-uNight*.4),vA*(1.-uNight*.65)); }',
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    this.streaks = Array.from({ length: COUNT }, () => ({ x: 1e6, z: 0, y: 0, life: 0, span: 1, wob: Math.random() * 9 }));
  }
  /** Gust factor at a point: about 0.7 in a lull, 1.6 inside a lane. */
  gust(x, z) {
    const u = x * this.dir.x + z * this.dir.y,
      v = -x * this.dir.y + z * this.dir.x;
    const n = noise((u - this.time * 17) / 170, v / 62);
    return 0.9 + Math.max(0, n) * 1.15 + Math.min(0, n) * 0.35;
  }
  /** Fair for the first voyage; from the first lamp on it swings round to where it usually blows. */
  settle(dt, begun) {
    const to = begun ? USUAL : FAIR;
    this.base += Math.max(-1, Math.min(1, to - this.base)) * Math.min(1, dt * 0.05);
    this.power += ((begun ? 1 : GENTLE) - this.power) * Math.min(1, dt * 0.1);
  }
  update(dt, eye) {
    this.time += dt;
    this.angle = this.base + noise(this.time / 95, 3.3) * 1.5 + noise(this.time / 23, 8.8) * 0.16;
    this.strength = (1 + noise(this.time / 60, 1.1) * 0.25) * this.power;
    this.dir.set(Math.cos(this.angle), Math.sin(this.angle));
    air.uWind.value.copy(this.dir).multiplyScalar(this.strength);
    const px = -this.dir.y,
      pz = this.dir.x;
    this.streaks.forEach((s, i) => {
      s.life -= dt / s.span;
      if (s.life <= 0 || Math.hypot(s.x - eye.x, s.z - eye.z) > 150 || Math.hypot(s.x - eye.x, s.z - eye.z) < 9) {
        const a = Math.random() * Math.PI * 2,
          d = 12 + Math.sqrt(Math.random()) * 120;
        s.x = eye.x + Math.cos(a) * d;
        s.z = eye.z + Math.sin(a) * d;
        s.force = this.gust(s.x, s.z);
        s.life = Math.random() < (s.force - 0.75) * 1.3 ? 1 : 0.05;
        s.span = 1.4 + Math.random() * 1.6;
        s.y = Math.max(groundHeight(s.x, s.z), air.uSea.value) + 0.5 + Math.random() * Math.random() * 7;
        s.show = s.life === 1;
      }
      const v = 19 * s.force;
      s.x += this.dir.x * v * dt;
      s.z += this.dir.y * v * dt;
      const want = Math.max(groundHeight(s.x, s.z), air.uSea.value) + 1.2;
      if (s.y < want) s.y += (want - s.y) * Math.min(1, dt * 6);
      const fade = s.show ? Math.sin(Math.min(1, s.life) * Math.PI) * 0.34 * Math.min(1.4, s.force) : 0;
      for (let k = 0; k < SEGS; k++) {
        const t = k / (SEGS - 1),
          back = t * (5 + s.force * 5),
          curl = Math.sin(t * 5 + s.wob + s.life * 4) * 0.5 * t,
          o = (i * SEGS + k) * 6,
          w = 0.035 + 0.05 * Math.sin(t * Math.PI);
        const x = s.x - this.dir.x * back + px * curl,
          z = s.z - this.dir.y * back + pz * curl,
          y = s.y + Math.sin(t * 4 + s.wob) * 0.16;
        this.positions[o] = x;
        this.positions[o + 1] = y - w;
        this.positions[o + 2] = z;
        this.positions[o + 3] = x;
        this.positions[o + 4] = y + w;
        this.positions[o + 5] = z;
        this.alpha[(i * SEGS + k) * 2] = this.alpha[(i * SEGS + k) * 2 + 1] = fade * Math.sin(t * Math.PI);
      }
    });
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }
  /** Drive a sail gets on a heading (radians, same sense as `angle`), 0..1.1. Best across the wind, poor straight into it. */
  drive(heading) {
    const off = Math.abs(wrapAngle(heading - this.angle));
    if (off > 2.6) return 0.36;
    if (off > 2.1) return 0.36 + (2.6 - off) * 1.24;
    return 0.72 + 0.38 * Math.sin(Math.min(off, 1.75) * 0.9);
  }
}
