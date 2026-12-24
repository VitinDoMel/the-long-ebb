// What passing leaves behind: dust off the wheels, spray off the bow, puffs underfoot, and the tracks across the sand.
import * as THREE from 'three';
import { air } from './atmosphere.js';
import { groundHeight, groundNormal } from './terrain.js';

const MAX = 420,
  TRACK = 220,
  PRINTS = 160;
const Y = new THREE.Vector3(0, 1, 0),
  ONE = new THREE.Vector3(1, 1, 1),
  at = new THREE.Vector3(),
  slope = new THREE.Vector3(),
  tip = new THREE.Quaternion(),
  spin = new THREE.Quaternion(),
  lay = new THREE.Matrix4();

export class Trails {
  constructor(scene) {
    this.p = Array.from({ length: MAX }, () => ({ life: 0 }));
    this.next = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3);
    this.look = new Float32Array(MAX * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('look', new THREE.BufferAttribute(this.look, 4));
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: air,
        vertexShader:
          'attribute vec4 look; varying vec2 vK; void main(){ vec4 c=viewMatrix*vec4(position,1.); vK=vec2(look.y*smoothstep(3.5,11.,-c.z),look.z); gl_PointSize=clamp(look.x*620./max(-c.z,.5),0.,260.); gl_Position=projectionMatrix*c; if(look.y<=0.) gl_Position=vec4(2.,2.,2.,1.); }',
        fragmentShader:
          'uniform vec3 uHorizon,uSunColor; varying vec2 vK; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.25,r)*vK.x; vec3 dust=mix(uHorizon,vec3(.93,.68,.56),.45); vec3 foam=mix(vec3(1.),uHorizon,.2); gl_FragColor=vec4(mix(dust,foam,vK.y)*(1.05-gl_PointCoord.y*.25),a); }',
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.marks = [];
    const tg = new THREE.BufferGeometry(),
      index = [];
    this.trackPos = new Float32Array(TRACK * 4 * 3);
    this.trackFade = new Float32Array(TRACK * 4);
    for (let i = 0; i < TRACK - 1; i++)
      for (const k of [0, 2]) {
        const o = i * 4 + k;
        index.push(o, o + 1, o + 4, o + 1, o + 5, o + 4);
      }
    tg.setAttribute('position', new THREE.BufferAttribute(this.trackPos, 3));
    tg.setAttribute('fade', new THREE.BufferAttribute(this.trackFade, 1));
    tg.setIndex(index);
    this.track = new THREE.Mesh(
      tg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.MultiplyBlending,
        premultipliedAlpha: true,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        vertexShader:
          'attribute float fade; varying float vF; varying vec2 vP; void main(){ vF=fade; vP=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying float vF; varying vec2 vP; void main(){ float tread=.75+.25*sin(vP.x*17.+vP.y*13.); gl_FragColor=vec4(mix(vec3(1.),vec3(.52,.4,.46),vF*tread),1.); }',
      }),
    );
    this.track.frustumCulled = false;
    scene.add(this.track);
    const sole = new THREE.CircleGeometry(0.12, 10).rotateX(-Math.PI / 2).scale(1.35, 1, 0.72),
      heel = new THREE.CircleGeometry(0.075, 8).rotateX(-Math.PI / 2).translate(-0.22, 0, 0),
      both = new THREE.BufferGeometry();
    both.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([...sole.toNonIndexed().attributes.position.array, ...heel.toNonIndexed().attributes.position.array], 3),
    );
    this.prints = new THREE.InstancedMesh(
      both,
      new THREE.MeshBasicMaterial({
        color: 0xb79aa2,
        transparent: true,
        depthWrite: false,
        blending: THREE.MultiplyBlending,
        premultipliedAlpha: true,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      PRINTS,
    );
    this.prints.count = 0;
    this.printed = 0;
    this.prints.frustumCulled = false;
    scene.add(this.prints);
  }
  /** Press one footprint into the sand, toes toward `heading`; the oldest is the first to blow away. */
  tread(x, z, heading) {
    this.foot = -(this.foot ?? 1);
    const sx = x - Math.sin(heading) * 0.17 * this.foot,
      sz = z + Math.cos(heading) * 0.17 * this.foot;
    lay.compose(
      at.set(sx, groundHeight(sx, sz) + 0.05, sz),
      tip.setFromUnitVectors(Y, groundNormal(sx, sz, slope)).multiply(spin.setFromAxisAngle(Y, -heading)),
      ONE,
    );
    this.prints.setMatrixAt(this.printed % PRINTS, lay);
    this.printed++;
    this.prints.count = Math.min(PRINTS, this.printed);
    this.prints.instanceMatrix.needsUpdate = true;
  }
  puff(x, y, z, vx, vy, vz, size, life, foam = 0, alpha = 0.4) {
    Object.assign(this.p[this.next], { x, y, z, vx, vy, vz, size, life: 1, fade: 1 / life, foam, alpha });
    this.next = (this.next + 1) % MAX;
  }
  /** Lay wheel ruts behind the skiff while it is rolling on sand. */
  roll(skiff) {
    const last = this.marks.at(-1),
      on = skiff.grounded && !skiff.afloat;
    if (last && Math.hypot(last.x - skiff.pos.x, last.z - skiff.pos.z) < 1.1) return;
    const gap = !last || Math.hypot(last.x - skiff.pos.x, last.z - skiff.pos.z) > 6;
    this.marks.push({ x: skiff.pos.x, z: skiff.pos.z, a: skiff.heading, on: on && !gap });
    if (this.marks.length > TRACK) this.marks.shift();
    this.marks.forEach((m, i) => {
      const sx = -Math.sin(m.a),
        sz = Math.cos(m.a),
        bx = m.x - Math.cos(m.a) * 0.95,
        bz = m.z - Math.sin(m.a) * 0.95;
      [-1.6, -1.38, 1.38, 1.6].forEach((o, k) => {
        const x = bx + sx * o,
          z = bz + sz * o;
        this.trackPos.set([x, groundHeight(x, z) + 0.06, z], (i * 4 + k) * 3);
        this.trackFade[i * 4 + k] = m.on ? Math.min(1, (i + TRACK - this.marks.length) / 60) : 0;
      });
    });
    this.track.geometry.setDrawRange(0, Math.max(0, this.marks.length - 1) * 12);
    this.track.geometry.attributes.position.needsUpdate = true;
    this.track.geometry.attributes.fade.needsUpdate = true;
  }
  behind(skiff, dt, wind, sea) {
    const v = skiff.speed;
    if (v < 4 || !skiff.grounded) return;
    const n = Math.random() < dt * v * (skiff.afloat ? 3.2 : 2.6) ? 1 + (v > 16 ? 1 : 0) : 0,
      c = Math.cos(skiff.heading),
      s = Math.sin(skiff.heading),
      wading = !skiff.afloat && sea.level > skiff.pos.y + 0.02;
    if (wading && v > 7) this.sheet(skiff, c, s, v, sea, dt);
    for (let i = 0; i < n; i++)
      for (const side of [-1, 1]) {
        const j = Math.random() - 0.5;
        if (skiff.afloat || wading) {
          const x = skiff.pos.x + c * 2.2 - s * side * 0.8,
            z = skiff.pos.z + s * 2.2 + c * side * 0.8;
          this.puff(
            x,
            sea.surface(x, z) + 0.2,
            z,
            c * v * 0.45 - s * side * (2.5 + v * 0.1),
            1.8 + v * 0.07 + j,
            s * v * 0.45 + c * side * (2.5 + v * 0.1),
            0.2 + Math.random() * 0.32,
            0.55,
            1,
            0.15,
          );
        } else {
          const x = skiff.pos.x - c * 1.2 - s * side * 1.5,
            z = skiff.pos.z - s * 1.2 + c * side * 1.5;
          this.puff(
            x,
            skiff.pos.y + 0.25,
            z,
            c * v * 0.2 + wind.dir.x * 3 + j * 2,
            0.9 + Math.random() * 1.4,
            s * v * 0.2 + wind.dir.y * 3 + j * 2,
            0.35 + Math.random() * 0.6,
            1.0,
            0,
            0.17,
          );
        }
      }
  }
  /** Wheels through shallow water: a wing of spray thrown up on either side. */
  sheet(skiff, c, s, v, sea, dt) {
    for (const side of [-1, 1])
      for (let i = Math.random() < dt * 90 ? 2 : 1; i > 0; i--) {
        const out = 3 + Math.random() * (2 + v * 0.16),
          x = skiff.pos.x - s * side * 1.6 + c * (Math.random() - 0.3),
          z = skiff.pos.z + c * side * 1.6 + s * (Math.random() - 0.3);
        this.puff(
          x,
          sea.level + 0.15,
          z,
          c * v * 0.3 - s * side * out,
          2.4 + Math.random() * v * 0.2,
          s * v * 0.3 + c * side * out,
          0.16 + Math.random() * 0.34,
          0.75,
          1,
          0.2,
        );
      }
  }
  burst(x, y, z, n, speed, size, foam) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        r = Math.random() * speed;
      this.puff(
        x,
        y,
        z,
        Math.cos(a) * r,
        Math.random() * speed * 0.7,
        Math.sin(a) * r,
        size * (0.5 + Math.random()),
        0.7 + Math.random() * 0.7,
        foam,
      );
    }
  }
  update(dt) {
    this.p.forEach((p, i) => {
      if (p.life <= 0) {
        this.look[i * 4 + 1] = 0;
        return;
      }
      p.life -= dt * p.fade;
      p.vy -= (p.foam ? 9 : 0.4) * dt;
      const k = 1 - dt * (p.foam ? 0.5 : 1.3);
      p.vx *= k;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      this.pos.set([p.x, p.y, p.z], i * 3);
      const t = 1 - Math.max(0, p.life);
      this.look.set([p.size * (1 + t * 2.4), Math.max(0, p.life) * Math.min(1, t * 8) * p.alpha, p.foam, 0], i * 4);
    });
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.look.needsUpdate = true;
  }
}
