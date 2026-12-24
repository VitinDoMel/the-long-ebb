// Draws the sea floor: chunks at three levels of detail, painted by depth, slope, road and old tide marks.
import * as THREE from 'three';
import { WORLD } from '../config.js';
import { heights, roads, rawHeight, cellSlope } from './terrain.js';
import { noise, lerp, smoothstep, clamp } from '../kit/random.js';
import { dress } from './atmosphere.js';

const N = WORLD.cells + 1,
  PER = WORLD.cells / WORLD.chunks;
const DETAIL = [1, 2, 4, 8];
const C = (h) => new THREE.Color(h);
/** Colour by depth: the same bands, in the same order, tint the chart. */
export const DEPTH_INKS = [
  [-92, C('#1c1e4a')],
  [-58, C('#3a3a7a')],
  [-47, C('#5d4d92')],
  [-38, C('#94609c')],
  [-29, C('#cf7f88')],
  [-20, C('#eba783')],
  [-11, C('#f3c795')],
  [-2, C('#f4dfb0')],
  [6, C('#c9cf93')],
  [22, C('#8fae7d')],
  [60, C('#a59f8a')],
  [140, C('#c9bfae')],
];
const ROCK = C('#8c5566'),
  ROCK_HIGH = C('#b98f7c'),
  ROAD = C('#fbeed2');

export function depthInk(h, out) {
  let k = 0;
  while (k < DEPTH_INKS.length - 2 && DEPTH_INKS[k + 1][0] < h) k++;
  const [ha, a] = DEPTH_INKS[k],
    [hb, b] = DEPTH_INKS[k + 1];
  return out.copy(a).lerp(b, clamp((h - ha) / (hb - ha), 0, 1));
}

const paint = new THREE.Color(),
  rock = new THREE.Color();
function groundInk(h, slope, road, x, z, out) {
  depthInk(h + noise(x / 26, z / 26) * 3 + noise(x / 7, z / 7) * 0.8, paint);
  rock.copy(ROCK).lerp(ROCK_HIGH, smoothstep(-30, 40, h));
  paint.lerp(rock, smoothstep(0.62, 1.05, slope + noise(x / 11, z / 11) * 0.12));
  paint.lerp(ROAD, road * 0.72);
  const v = 1 + noise(x / 4.1, z / 4.1) * 0.035;
  return out.copy(paint).multiplyScalar(v);
}

const groundMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), {
  key: 'ground',
  head: /* glsl */ `
float gh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float gn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
// wind and current ripples: a slow face, a sharp crest, broken up where two currents met
float groundRidge(vec2 p){ float w = gn(p*0.11)*7.0 + gn(p*0.5)*1.6; float s = 0.5 + 0.5*sin(dot(p, vec2(0.62,0.78))*4.4 + w); float t = 0.5 + 0.5*sin(dot(p, vec2(-0.5,0.86))*7.5 + w*1.4);
  return mix(s*s, t*t*0.7, smoothstep(0.5, 0.72, gn(p*0.045 + 7.0)))*2.0 - 1.0; }
float groundSwell(vec2 p){ return sin(dot(p, vec2(0.8,0.6))*0.62 + gn(p*0.06)*9.0); }
/** Dried mud: distance to the nearest crack between plates. */
uniform float uPlain;
float groundCrack(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9.0, b=9.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+vec2(gh(i+o),gh(i+o+31.7))*0.9-f; float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return sqrt(b)-sqrt(a); }`,
  color: /* glsl */ `
vec2 gp = vAirWorld.xz; float gd = distance(vAirWorld, cameraPosition);
float steep = 1.0 - smoothstep(0.62, 0.86, abs(normalize(cross(dFdx(vAirWorld), dFdy(vAirWorld))).y));
// strata on the cliffs, tide marks on the slopes
float layer = vAirWorld.y + gn(gp * 0.05) * 3.0 + gn(gp*0.4)*0.5;
float strata = smoothstep(0.25, 0.75, fract(layer / 3.1)) * 0.5 + smoothstep(0.3, 0.6, fract(layer / 1.13 + 0.4)) * 0.3;
diffuseColor.rgb *= mix(1.0, 0.74 + strata * 0.52, steep);
float ring = abs(fract(vAirWorld.y / 7.0 + 0.5) - 0.5) * 7.0;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.84), (1.0 - smoothstep(0.05, 0.42, ring)) * 0.28 * (1.0 - steep * 0.5) * (1.0 - smoothstep(400.0, 1100.0, gd)));
// ripples, near the eye
float pan = 0.0;
if (uPlain < 0.5) {
float rip = groundRidge(gp);
float flatNear = (1.0 - smoothstep(24.0, 130.0, gd)) * (1.0 - steep);
pan = smoothstep(0.56, 0.7, gn(gp * 0.028 + 3.0)) * (1.0 - smoothstep(0.0, 2.0, vAirWorld.y));
diffuseColor.rgb *= 1.0 + rip * 0.13 * flatNear * (1.0 - pan);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.1, 1.0) + 0.02, smoothstep(0.45, 0.95, rip) * flatNear * (1.0 - pan));
diffuseColor.rgb *= 1.0 + groundSwell(gp) * 0.05 * (1.0 - smoothstep(60.0, 320.0, gd)) * (1.0 - steep);
float crack = pan > 0.01 ? groundCrack(gp * 1.05) : 1.0;
diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(0.5, 0.4, 0.5), diffuseColor.rgb * (1.04 + gh(floor(gp * 1.05)) * 0.1), smoothstep(0.02, 0.1, crack)), pan * flatNear);
// broken shell, scattered like spilled rice
vec2 cell = gp * 5.0; float bit = gh(floor(cell) + 5.0); vec2 inCell = fract(cell) - 0.5; float chip = 1.0 - smoothstep(0.1, 0.24, length(inCell * vec2(1.0, 1.7) + (gh(floor(cell)) - 0.5) * 0.4));
diffuseColor.rgb = mix(diffuseColor.rgb, bit > 0.955 ? vec3(1.0, 0.93, 0.82) : vec3(0.5, 0.27, 0.36), chip * step(0.9, bit) * 0.75 * (1.0 - steep) * (1.0 - smoothstep(10.0, 46.0, gd)));
diffuseColor.rgb *= 0.95 + gn(gp * 6.0) * 0.1 * (1.0 - smoothstep(8.0, 40.0, gd));
// salt sparkle
vec2 grain = gp * 13.0; float sp = gh(floor(grain));
diffuseColor.rgb += step(0.9955, sp) * smoothstep(0.42, 0.2, length(fract(grain) - 0.5)) * 0.55 * (1.0 - steep) * (1.0 - smoothstep(6.0, 34.0, gd)) * (0.5 + 0.5 * sin(uTime * 2.0 + sp * 9000.0));
}
// wet sand at the tide line, blue shade below it
float wet = smoothstep(uSea + 1.6, uSea + 0.1, vAirWorld.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.66, 0.74), wet * 0.8);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.45, 0.95, 1.0), smoothstep(uSea, uSea - 5.0, vAirWorld.y) * 0.7);
// living light in the deep after dark
float vein = smoothstep(0.86, 0.98, 1.0 - abs(gn(gp * 0.09) - 0.5) * 2.0) * gn(gp * 0.9);
vec3 deepGlow = vec3(0.1, 0.75, 0.8) * vein * smoothstep(-30.0, -48.0, vAirWorld.y) * (0.12 + uNight * 0.9);`,
  normal: /* glsl */ `
float rfade = (1.0 - smoothstep(16.0, 105.0, gd)) * (1.0 - steep);
if (rfade > 0.01 && uPlain < 0.5) { vec2 e = vec2(0.06, 0.0); float r0 = groundRidge(gp);
  vec3 bump = vec3(groundRidge(gp + e.xy) - r0, 0.0, groundRidge(gp + e.yx) - r0) * 0.95 * rfade * (1.0 - pan);
  bump += vec3(groundSwell(gp + vec2(0.6, 0.0)) - groundSwell(gp), 0.0, groundSwell(gp + vec2(0.0, 0.6)) - groundSwell(gp)) * 0.42 * rfade;
  normal = normalize(normal - mat3(viewMatrix) * bump); }`,
  glow: 'outgoingLight += deepGlow;',
});

function chunkGeometry(ci, cj, stride) {
  const n = PER / stride + 1,
    verts = n * n + n * 4;
  const pos = new Float32Array(verts * 3),
    nor = new Float32Array(verts * 3),
    col = new Float32Array(verts * 3);
  const index = [];
  const c = new THREE.Color();
  let v = 0;
  const put = (i, j, drop) => {
    i = clamp(i, 0, N - 1);
    j = clamp(j, 0, N - 1);
    const o = j * N + i,
      x = i * WORLD.step - WORLD.half,
      z = j * WORLD.step - WORLD.half,
      h = heights[o];
    pos.set([x, h - drop, z], v * 3);
    const e = stride,
      dx = heights[j * N + Math.min(N - 1, i + e)] - heights[j * N + Math.max(0, i - e)],
      dz = heights[Math.min(N - 1, j + e) * N + i] - heights[Math.max(0, j - e) * N + i];
    const s = 2 * e * WORLD.step,
      l = Math.hypot(dx, s, dz);
    nor.set([-dx / l, s / l, -dz / l], v * 3);
    groundInk(h, cellSlope(i, j), roads[o], x, z, c);
    col.set([c.r, c.g, c.b], v * 3);
    return v++;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(ci * PER + i * stride, cj * PER + j * stride, 0);
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i,
        b = a + 1,
        d = a + n,
        e = d + 1;
      if ((i + j) & 1) index.push(a, d, b, b, d, e);
      else index.push(a, d, e, a, e, b);
    }
  // skirts hide the seams between levels of detail
  const edge = (from, step, flip) => {
    let prev = -1;
    for (let k = 0; k < n; k++) {
      const top = from + step * k,
        i = top % n,
        j = (top - i) / n;
      const low = put(ci * PER + i * stride, cj * PER + j * stride, stride * 2.2);
      if (prev >= 0) {
        const t0 = top - step;
        if (flip) index.push(t0, top, prev, top, low, prev);
        else index.push(t0, prev, top, top, prev, low);
      }
      prev = low;
    }
  };
  edge(0, 1, true);
  edge(n * (n - 1), 1, false);
  edge(0, n, false);
  edge(n - 1, n, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** The lands past the edge of the map: the old coast on three sides, the drop to the north. */
function farLands() {
  const rings = 26,
    spokes = 192,
    pos = [],
    col = [],
    index = [],
    c = new THREE.Color();
  for (let r = 0; r <= rings; r++) {
    const reach = WORLD.half * lerp(0.985, 5.2, Math.pow(r / rings, 1.7));
    for (let s = 0; s <= spokes; s++) {
      const a = (s / spokes) * Math.PI * 2,
        sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const round = lerp(sq, 1.12, smoothstep(0, 0.6, r / rings));
      const x = Math.cos(a) * reach * round,
        z = Math.sin(a) * reach * round;
      const h = rawHeight(x, z) - (r === 0 ? 5 : 0);
      pos.push(x, h, z);
      const e = 14;
      groundInk(h, Math.hypot(rawHeight(x + e, z) - rawHeight(x - e, z), rawHeight(x, z + e) - rawHeight(x, z - e)) / (2 * e), 0, x, z, c);
      col.push(c.r, c.g, c.b);
      if (r < rings && s < spokes) {
        const o = r * (spokes + 1) + s,
          u = o + spokes + 1;
        index.push(o, o + 1, u, o + 1, u + 1, u);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return new THREE.Mesh(g, groundMaterial);
}

export class GroundMesh {
  constructor(scene) {
    this.group = new THREE.Group();
    this.chunks = [];
    scene.add(this.group);
  }
  *build() {
    for (let cj = 0; cj < WORLD.chunks; cj++) {
      for (let ci = 0; ci < WORLD.chunks; ci++) {
        const levels = DETAIL.map((stride) => {
          const m = new THREE.Mesh(chunkGeometry(ci, cj, stride), groundMaterial);
          m.receiveShadow = true;
          m.castShadow = stride <= 2;
          m.visible = false;
          m.matrixAutoUpdate = false;
          this.group.add(m);
          return m;
        });
        const w = WORLD.size / WORLD.chunks;
        this.chunks.push({ x: (ci + 0.5) * w - WORLD.half, z: (cj + 0.5) * w - WORLD.half, levels });
      }
      yield cj / WORLD.chunks;
    }
    this.group.add(farLands());
  }
  /** Pick each chunk's level of detail for where the eye is. */
  update(eye, reach) {
    for (const c of this.chunks) {
      const d = Math.max(Math.abs(c.x - eye.x), Math.abs(c.z - eye.z)) / reach;
      const want = d < 230 ? 0 : d < 430 ? 1 : d < 800 ? 2 : 3;
      c.levels.forEach((m, i) => {
        m.visible = i === want;
      });
    }
  }
}
