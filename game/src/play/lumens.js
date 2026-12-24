// Lumens: drops of sea-light left in the sand. They fuel lamps, drift up to the surface when the tide covers them, and leap to a passing hand.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { PLACES, WONDERS, LIGHTS } from '../places.js';
import { groundHeight, roadAt } from '../world/terrain.js';
import { makeRandom } from '../kit/random.js';
import { air, dress } from '../world/atmosphere.js';
import { WORLD } from '../config.js';

export class Lumens {
  constructor(scene) {
    const rnd = makeRandom(5150);
    this.list = [];
    const put = (x, z) => {
      const y = groundHeight(x, z);
      if (y < 30) this.list.push({ x, z, y: y + 1.25, taken: false, pull: 0, id: this.list.length });
    };
    for (const p of LIGHTS)
      for (let i = 0; i < 2; i++) {
        const a = rnd() * 6.28;
        put(p.x + Math.cos(a) * 17, p.z + Math.sin(a) * 17);
      }
    for (const p of WONDERS)
      for (let i = 0; i < (p.deep ? 7 : 3); i++) {
        const a = rnd() * 6.28,
          d = p.pad * (0.35 + rnd() * 0.55);
        put(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
      }
    for (const [x, z] of [
      [-40, 770],
      [-190, 650],
      [40, 700],
    ])
      put(x, z);
    for (let tries = 0; this.list.length < 78 && tries < 4000; tries++) {
      const x = (rnd() - 0.5) * WORLD.size * 0.82,
        z = (rnd() - 0.5) * WORLD.size * 0.74;
      if (
        PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < p.pad + 30) ||
        groundHeight(x, z) > -8 ||
        this.list.some((l) => Math.hypot(l.x - x, l.z - z) < 95) ||
        roadAt(x, z) > 0
      )
        continue;
      put(x, z);
    }
    for (const [x, z] of [
      [-66, 753],
      [-172, 665],
    ])
      put(x, z); // on the road to the first lamp
    const f = new Forge(130);
    f.shade = 0.12;
    f.layer = 'glow';
    f.ball('#a8fff0', 0, 0, 0, 0.34, 0.5, 0.34, 1)
      .ring('#ffffff', 0, 0, 0, 0.72, 0.03, Math.PI / 2, 0, 0, 6.283, 18)
      .ring('#7cf0ff', 0, 0, 0, 0.95, 0.022, Math.PI / 2 + 0.5, 0, 0, 6.283, 18);
    const m = dress(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'lumen', glow: 'outgoingLight *= 1.7 + uNight;' });
    this.mesh = new THREE.InstancedMesh(f.geometry('glow'), m, this.list.length);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    // a thin shaft of light over each, so they can be read from a hill away
    const shaft = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.shafts = new THREE.InstancedMesh(
      shaft,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: air,
        vertexShader:
          'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.); vD=-c.z; float s=length(instanceMatrix[0].xyz); c.xy+=vec2(position.x*(1.1+vD*.006),position.y*(15.+vD*.03))*s; gl_Position=projectionMatrix*c; }',
        fragmentShader:
          'uniform float uNight; varying vec2 vUv; varying float vD; void main(){ float x=max(0.,1.-abs(vUv.x-.5)*2.); float a=pow(x,2.5)*pow(clamp(1.-vUv.y,0.,1.),1.6)*(.34+uNight*.35)*(1.-smoothstep(420.,760.,vD)); gl_FragColor=vec4(vec3(.45,1.,.92)*a,a); }',
      }),
      this.list.length,
    );
    this.shafts.frustumCulled = false;
    this.shafts.renderOrder = 6;
    scene.add(this.shafts);
    this.o = new THREE.Object3D();
  }
  /** The nearest few still lying about, for the compass and the small chart. */
  nearest(pos, most = 3, reach = 340) {
    return this.list
      .filter((l) => !l.taken && Math.hypot(l.x - pos.x, l.z - pos.z) < reach)
      .sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))
      .slice(0, most);
  }
  /** Up to `count` gathered lumens go back to where they lay, the nearest ones first. Returns how many. */
  spill(count, pos) {
    const back = this.list
      .filter((l) => l.taken && l.home)
      .sort((a, b) => Math.hypot(a.home[0] - pos.x, a.home[1] - pos.z) - Math.hypot(b.home[0] - pos.x, b.home[1] - pos.z))
      .slice(0, count);
    for (const l of back) Object.assign(l, { taken: false, pull: 0, x: l.home[0], z: l.home[1], now: undefined });
    return back.length;
  }
  /** Returns how many were gathered this frame. */
  update(dt, time, hand, reach, sea) {
    let got = 0;
    const o = this.o;
    this.list.forEach((l, i) => {
      if (l.taken) {
        o.scale.setScalar(0);
        o.position.set(0, -500, 0);
        o.updateMatrix();
        this.mesh.setMatrixAt(i, o.matrix);
        this.shafts.setMatrixAt(i, o.matrix);
        return;
      }
      const y = Math.max(l.y, sea.level + 1.1),
        dx = hand.x - l.x,
        dy = hand.y + 1 - (l.now ?? y),
        dz = hand.z - l.z,
        d = Math.hypot(dx, dy, dz);
      if (d < reach) l.pull = Math.min(1, l.pull + dt * 4);
      else l.pull = Math.max(0, l.pull - dt);
      if (l.pull > 0 && d < reach * 3) {
        l.home ??= [l.x, l.z];
        const k = Math.min(1, dt * (4 + l.pull * 22));
        l.x += dx * k;
        l.z += dz * k;
        l.now = (l.now ?? y) + dy * k;
        if (d < 0.9) {
          l.taken = true;
          got++;
        }
      } else l.now = y;
      o.position.set(l.x, l.now + Math.sin(time * 1.6 + i) * 0.18, l.z);
      o.rotation.set(0, time * 0.9 + i, 0);
      o.scale.setScalar(1 + Math.sin(time * 2.4 + i * 2) * 0.08);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      this.shafts.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.shafts.instanceMatrix.needsUpdate = true;
    return got;
  }
}
