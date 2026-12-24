// The returning sea: its level, its swell (shared by the eye and the hull), and how it looks over shallow and deep.
import * as THREE from 'three';
import { WORLD, TIDES } from '../config.js';
import { heights } from './terrain.js';
import { air, SKY_GLSL } from './atmosphere.js';
import { clamp, smoothstep } from '../kit/random.js';

const N = WORLD.cells + 1;
/** direction x, z, wavelength, height, speed */
const SWELL = [
  [0.8, 0.6, 38, 0.34, 1.1],
  [-0.35, 0.94, 23, 0.2, 1.4],
  [0.97, -0.24, 12, 0.1, 2.0],
];

export class Sea {
  constructor(scene) {
    // `tide` is where the lamps have called the sea to; `swell` is a surge on top of it; `level` is where the water stands
    this.level = this.tide = TIDES[0];
    this.swell = 0;
    this.target = TIDES[0];
    this.rising = false;
    const depth = new Float32Array(512 * 512);
    for (let j = 0; j < 512; j++)
      for (let i = 0; i < 512; i++) depth[j * 512 + i] = heights[Math.round((j / 511) * (N - 1)) * N + Math.round((i / 511) * (N - 1))];
    const half = new Uint16Array(depth.length);
    for (let i = 0; i < depth.length; i++) half[i] = THREE.DataUtils.toHalfFloat(depth[i]);
    const map = new THREE.DataTexture(half, 512, 512, THREE.RedFormat, THREE.HalfFloatType);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...air, uFloor: { value: map } },
      vertexShader: /* glsl */ `
uniform float uTime, uSea; varying vec3 vW; varying float vCrest;
void main() {
  vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; float y = 0.0;
  ${SWELL.map(([x, z, l, h, s]) => `y += sin(dot(p.xz, vec2(${x.toFixed(3)}, ${z.toFixed(3)})) * ${(6.28318 / l).toFixed(5)} + uTime * ${s.toFixed(3)}) * ${h.toFixed(3)};`).join('\n  ')}
  float d = distance(p.xz, cameraPosition.xz);
  p.y = uSea + y * (1.0 - smoothstep(250.0, 700.0, d)); vCrest = y; vW = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: /* glsl */ `
uniform sampler2D uFloor; varying vec3 vW; varying float vCrest;
${SKY_GLSL}
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main() {
  vec2 uv = clamp((vW.xz + ${WORLD.half.toFixed(1)}) / ${WORLD.size.toFixed(1)}, 0.0, 1.0);
  float deep = vW.y - texture2D(uFloor, uv).r;
  vec3 eye = vW - cameraPosition; float dist = length(eye); vec3 v = eye / dist;
  float near = 1.0 - smoothstep(60.0, 500.0, dist);
  vec2 p = vW.xz; float e = 0.35;
  #define W(q) (n2((q)*0.33 + uTime*0.35) + 0.5*n2((q)*0.9 - uTime*0.5) + 0.25*n2((q)*2.3 + uTime*0.8)*near)
  float w0 = W(p); vec3 n = normalize(vec3((w0 - W(p + vec2(e, 0.0))) * 0.55, 1.0, (w0 - W(p + vec2(0.0, e))) * 0.55));
  n = normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.25 + near * 0.75));
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-v, n), 0.0), 4.0);
  vec3 r = reflect(v, n); r.y = abs(r.y);
  vec3 shallow = mix(vec3(0.16, 0.78, 0.72), vec3(0.05, 0.2, 0.36), uNight), body = mix(vec3(0.02, 0.36, 0.5), vec3(0.02, 0.07, 0.2), uNight);
  vec3 c = mix(shallow, body, smoothstep(0.5, 13.0, deep));
  c = mix(c, vec3(0.02, 0.2, 0.36) * (1.0 - uNight * 0.7), smoothstep(12.0, 40.0, deep));
  c *= 0.86 + 0.3 * w0 * 0.6 + vCrest * 0.12;
  c = mix(c, skyColor(r), fres * 0.72);
  float g = max(dot(r, uSunDir), 0.0);
  c += uSunColor * (pow(g, 220.0) * 2.2 + pow(g, 24.0) * 0.16);
  // foam: a broken lace where it meets the land, flecks on the crests
  float lace = n2(p * 0.8 + uTime * 0.2) * 0.7 + n2(p * 2.6 - uTime * 0.3) * 0.4;
  float edge = 1.0 - smoothstep(0.0, 0.95, deep), pulse = sin(deep * 3.4 - uTime * 1.5 + n2(p * 0.2) * 5.0);
  float foam = smoothstep(0.62, 0.86, edge * 0.7 + lace * 0.38) + smoothstep(0.75, 1.0, pulse) * smoothstep(4.5, 0.6, deep) * step(0.45, lace) * 0.6;
  foam += smoothstep(0.34, 0.6, vCrest) * smoothstep(0.62, 0.85, lace) * near * 0.7;
  c = mix(c, mix(vec3(1.0, 0.97, 0.9), vec3(0.5, 0.6, 0.85), uNight), clamp(foam, 0.0, 1.0) * 0.85);
  float alpha = clamp(smoothstep(0.0, 0.25, deep) * mix(0.66, 0.97, smoothstep(0.4, 9.0, deep)) + fres * 0.2, 0.0, 1.0);
  gl_FragColor = vec4(throughAir(c, vW, cameraPosition), alpha);
}`,
    });
    // a disc that is dense underfoot and wide at the horizon
    const rings = 90,
      spokes = 128,
      pos = [],
      index = [];
    for (let r = 0; r <= rings; r++)
      for (let s = 0; s <= spokes; s++) {
        const a = (s / spokes) * Math.PI * 2,
          d = Math.pow(r / rings, 2.6) * 6200 + r * 0.9;
        pos.push(Math.cos(a) * d, 0, Math.sin(a) * d);
        if (r < rings && s < spokes) {
          const o = r * (spokes + 1) + s,
            u = o + spokes + 1;
          index.push(o, o + 1, u, o + 1, u + 1, u);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }
  /** Height of the moving surface at a point. */
  surface(x, z) {
    let y = this.level;
    for (const [dx, dz, l, h, s] of SWELL) y += Math.sin((x * dx + z * dz) * (6.28318 / l) + air.uTime.value * s) * h;
    return y;
  }
  setStep(step, instant = false) {
    this.from = this.tide;
    this.target = TIDES[clamp(step, 0, TIDES.length - 1)];
    this.clock = 0;
    this.rising = !instant && this.target > this.tide;
    if (instant) this.level = this.tide = this.target;
  }
  update(dt, eye) {
    if (this.rising) {
      this.clock += dt / 26;
      this.tide = this.from + (this.target - this.from) * smoothstep(0, 1, this.clock);
      if (this.clock >= 1) this.rising = false;
    }
    this.level = this.tide + this.swell;
    air.uSea.value = this.level;
    this.mesh.position.set(eye.x, 0, eye.z);
  }
}
