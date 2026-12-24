// The plotted course: finds a sensible way across the sea floor to a mark and lays it out as a line of floating lights.
import * as THREE from 'three';
import { WORLD } from '../config.js';
import { groundHeight, roadLines } from '../world/terrain.js';
import { pushOut } from './solids.js';
import { anyNear, pushShapes } from './shapes.js';
import { air } from '../world/atmosphere.js';
import { wrapAngle, clamp, ease } from '../kit/random.js';

const G = 150,
  CELL = WORLD.size / G,
  MOTES = 150,
  GAP = 9,
  STEP = 2.5,
  LANE = 8, // how near a light counts as touched
  GARLAND = 12; // touched lights that can circle the mast
const KNEE = [1.7], // the bow rides over whatever is lower
  ROOM = 3.4; // half the way a hull needs
/** True if a skiff at (x, z) on `y` would touch something, and `out` then says which way is clear. */
const blocked = (x, y, z, room, out) => pushShapes({ x, y, z }, room, KNEE, out, 1) || pushOut({ x, z }, room, y, y + 2, out);
/** The same line as points `gap` apart. */
function spaced(line, gap) {
  const points = [];
  let carry = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i],
      [bx, bz] = line[i + 1],
      l = Math.hypot(bx - ax, bz - az);
    let d = carry;
    for (; d < l; d += gap) points.push({ x: ax + ((bx - ax) * d) / l, z: az + ((bz - az) * d) / l });
    carry = d - l;
  }
  return points;
}
const cellOf = (v) => clamp(Math.floor((v + WORLD.half) / CELL), 0, G - 1);
const centre = (c) => (c + 0.5) * CELL - WORLD.half;

export class Route {
  constructor(scene) {
    this.points = [];
    this.target = null;
    this.length = 0;
    this.passed = 0;
    this.run = 0; // lights passed in a row, close enough to touch
    this.high = new Float32Array(G * G);
    this.road = new Uint8Array(G * G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) this.high[j * G + i] = groundHeight(centre(i), centre(j));
    for (const line of roadLines) for (const p of line) this.road[cellOf(p.z) * G + cellOf(p.x)] = 1;
    // cells with a hull, tower or wall in them are gone around, not through
    this.shut = new Uint8Array(G * G);
    const out = { x: 0, z: 0 };
    for (let j = 0; j < G; j++)
      for (let i = 0; i < G; i++) {
        const near = anyNear(centre(i), centre(j), CELL);
        for (let k = 0; k < 9; k++) {
          const x = centre(i) + ((k % 3) - 1) * 5.5,
            z = centre(j) + (((k / 3) | 0) - 1) * 5.5,
            y = groundHeight(x, z);
          if (near ? blocked(x, y, z, 2, out) : pushOut({ x, z }, 2, y, y + 2, out)) this.shut[j * G + i]++;
        }
      }
    const g = new THREE.PlaneGeometry(1, 1),
      m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: air,
        vertexShader:
          'attribute float order; varying vec2 vUv; varying float vA; uniform float uTime; void main(){ vUv=uv*2.-1.; vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.); float d=-c.z; float pulse=.5+.5*sin(uTime*3.-order*.55); float s=length(instanceMatrix[0].xyz); vA=s>0.?(.55+.45*pulse)*smoothstep(3.,14.,d)*(1.-smoothstep(900.,1300.,d)):0.; c.xy+=position.xy*(1.5+d*.0125)*(1.+pulse*.25)*s; gl_Position=projectionMatrix*c; }',
        fragmentShader:
          'varying vec2 vUv; varying float vA; void main(){ float r=length(vUv); float core=smoothstep(.34,.2,r); float halo=pow(clamp(1.-r,0.,1.),2.4)*.55; vec3 c=mix(vec3(1.,.55,.16),vec3(1.,.95,.7),core); gl_FragColor=vec4(c*(core*1.5+halo)*vA,1.); }',
      });
    this.order = new THREE.InstancedBufferAttribute(new Float32Array(MOTES + GARLAND), 1);
    g.setAttribute('order', this.order);
    this.motes = new THREE.InstancedMesh(g, m, MOTES + GARLAND);
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 7;
    scene.add(this.motes);
    this.hung = new Float32Array(GARLAND); // how far each light of the garland has come out, 0..1
    this.o = new THREE.Object3D();
  }
  /** A* over a coarse grid: roads are quick, climbs are dear, cliffs are shut; open water is fair going for the skiff. */
  find(from, to, sea) {
    const s = cellOf(from.z) * G + cellOf(from.x),
      t = cellOf(to.z) * G + cellOf(to.x),
      cost = new Float32Array(G * G).fill(1e9),
      back = new Int32Array(G * G).fill(-1),
      done = new Uint8Array(G * G);
    const heap = [[0, s]];
    cost[s] = 0;
    const push = (n) => {
      heap.push(n);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0],
        last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          let m = i;
          const l = i * 2 + 1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    const tx = t % G,
      tz = (t / G) | 0;
    while (heap.length) {
      const [, c] = pop();
      if (done[c]) continue;
      done[c] = 1;
      if (c === t) break;
      const cx = c % G,
        cz = (c / G) | 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx,
            z = cz + dz;
          if ((!dx && !dz) || x < 0 || z < 0 || x >= G || z >= G) continue;
          const n = z * G + x,
            d = Math.hypot(dx, dz),
            wet = this.high[n] < sea.level - 1,
            a = Math.max(this.high[c], sea.level),
            b = Math.max(this.high[n], sea.level),
            slope = Math.abs(b - a) / (d * CELL);
          const w =
            cost[c] +
            d * (wet ? 1.1 : this.road[n] && this.road[c] ? 0.5 : 1.15) * (1 + slope * slope * 26) +
            (slope > 0.8 && !(this.road[n] && this.road[c]) ? 60 : 0) +
            this.shut[n] * 10;
          if (w < cost[n]) {
            cost[n] = w;
            back[n] = c;
            push([w + Math.hypot(x - tx, z - tz) * 0.5, n]);
          }
        }
    }
    const pts = [];
    for (let c = t; c !== -1; c = back[c]) pts.push([centre(c % G), centre((c / G) | 0)]);
    pts.reverse();
    if (pts.length < 2)
      return [
        [from.x, from.z],
        [to.x, to.z],
      ];
    pts[0] = [from.x, from.z];
    pts[pts.length - 1] = [to.x, to.z];
    for (let pass = 0; pass < 5; pass++)
      for (let i = 1; i < pts.length - 1; i++) {
        pts[i][0] = (pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4;
        pts[i][1] = (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4;
      }
    return pts;
  }
  /** Plot a course to a mark { x, z, name }. */
  plot(from, target, sea) {
    this.target = target;
    this.points = [];
    this.passed = this.run = 0;
    this.length = 0;
    this.level = sea.level;
    if (!target) {
      this.lay(sea);
      return;
    }
    // close steps first, so that no wall slips between two of them; the lights are then hung along what is left
    const line = this.clear(spaced(this.find(from, target, sea), STEP), sea);
    for (let i = 1; i < line.length; i++) this.length += Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z);
    this.points = spaced(
      line.map((p) => [p.x, p.z]),
      GAP,
    );
    if (target.gate) this.roundTo(target);
    else this.points.push({ x: target.x, z: target.z });
    this.lay(sea);
  }
  /** Wherever the smoothing has drawn the line into a hull or a wall, it is moved to the open side and eased again. */
  clear(line, sea) {
    const out = { x: 0, z: 0 };
    let look = line.map((_, i) => i);
    for (let pass = 0; pass < 5 && look.length; pass++) {
      const eased = new Set();
      for (const i of look) {
        const p = line[i];
        let moved = false;
        for (let k = 0; k < 4 && blocked(p.x, Math.max(groundHeight(p.x, p.z), sea.level - 0.42), p.z, ROOM, out); k++) {
          p.x += out.x * 1.1;
          p.z += out.z * 1.1;
          moved = true;
        }
        if (moved) for (let n = Math.max(1, i - 3); n <= Math.min(line.length - 2, i + 3); n++) eased.add(n);
      }
      look = pass < 4 ? [...eased].sort((a, b) => a - b) : [];
      for (const i of look) {
        line[i].x = (line[i - 1].x + line[i].x * 2 + line[i + 1].x) / 4;
        line[i].z = (line[i - 1].z + line[i].z * 2 + line[i + 1].z) / 4;
      }
    }
    return line;
  }
  /** The last few lights go round the foot of a tower to the gate of its stair. */
  roundTo({ x, z, gate }) {
    const wide = gate.reach + 4.5;
    while (this.points.length > 1 && Math.hypot(this.points.at(-1).x - x, this.points.at(-1).z - z) < wide + 1) this.points.pop();
    const last = this.points.at(-1) ?? { x: x + Math.cos(gate.angle), z: z + Math.sin(gate.angle) }, // plotted from its very foot
      from = Math.atan2(last.z - z, last.x - x),
      swing = wrapAngle(gate.angle - 0.45 - from),
      steps = Math.max(1, Math.ceil((Math.abs(swing) * wide) / 3.5));
    for (let i = 0; i <= steps; i++) {
      const a = from + (swing * i) / steps;
      this.points.push({ x: x + Math.cos(a) * wide, z: z + Math.sin(a) * wide });
    }
    this.points.push({ x: x + Math.cos(gate.angle) * gate.reach, z: z + Math.sin(gate.angle) * gate.reach });
  }
  /** Which way the course runs from here, or null if there is none. */
  heading({ x, z }) {
    const p = this.points[Math.min(this.points.length - 1, this.passed + 4)];
    return p && Math.hypot(p.x - x, p.z - z) > 6 ? Math.atan2(p.z - z, p.x - x) : null;
  }
  left() {
    return Math.max(0, (this.points.length - this.passed) * GAP);
  }
  update(pos, sea) {
    if (!this.target) return;
    let best = -1,
      near = 1e9;
    for (let i = this.passed; i < Math.min(this.points.length, this.passed + 40); i++) {
      const p = this.points[i],
        d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < near) {
        near = d;
        best = i;
      }
    }
    if (near > LANE * 2) this.run = 0;
    if (near < 26 && best > this.passed) {
      this.run = near < LANE && best - this.passed < 4 ? this.run + best - this.passed : 0;
      this.passed = best;
      this.lay(sea);
    }
    if (near > 90 || Math.abs(sea.level - this.level) > 3) this.plot(pos, this.target, sea);
  }
  /** Lights that were touched leave the road and wind up the mast; `full` 0..1 says how much of the garland is hung. */
  garland({ x, y, z }, time, dt, full) {
    const { o, hung } = this;
    for (let k = 0; k < GARLAND; k++) {
      const up = k / GARLAND,
        a = time * 2.6 - up * 9;
      hung[k] = ease(hung[k], up < full - 0.001 ? 1 : 0, 7, dt);
      const wide = (2.3 - up * 1.6) * (2 - hung[k]);
      o.position.set(x + Math.cos(a) * wide, y + 0.8 + up * 6.2, z + Math.sin(a) * wide);
      o.scale.setScalar(hung[k] > 0.02 ? hung[k] * 0.62 : 0);
      o.updateMatrix();
      this.motes.setMatrixAt(MOTES + k, o.matrix);
    }
    this.motes.instanceMatrix.needsUpdate = true;
  }
  lay(sea) {
    const { o } = this;
    for (let i = 0; i < MOTES; i++) {
      const p = this.points[this.passed + 1 + i];
      if (p) {
        o.position.set(p.x, Math.max(groundHeight(p.x, p.z), sea.level) + 1.5, p.z);
        o.scale.setScalar(1);
      } else {
        o.position.set(0, -900, 0);
        o.scale.setScalar(0);
      }
      o.updateMatrix();
      this.motes.setMatrixAt(i, o.matrix);
      this.order.array[i] = this.passed + i;
    }
    this.order.needsUpdate = true;
    this.motes.instanceMatrix.needsUpdate = true;
  }
}
