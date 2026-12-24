// The shape of the drained sea: one height grid that the ground mesh, the physics, the water and the chart all read.
import { WORLD } from '../config.js';
import { noise, fbm, clamp, lerp, smoothstep } from '../kit/random.js';
import { PLACES, ROADS, placeById } from '../places.js';

const N = WORLD.cells + 1;
export const heights = new Float32Array(N * N);
export const roads = new Float32Array(N * N);

/** The Gut: the deep crooked channel the sea drained out through, north to south. */
const GUT = [
  [-60, -1300],
  [-90, -900],
  [-90, -740],
  [20, -560],
  [40, -400],
  [170, -300],
  [330, -270],
  [500, -230],
];

function gutDistance(x, z) {
  let best = 1e9;
  for (let i = 1; i < GUT.length; i++) best = Math.min(best, segmentDistance(x, z, GUT[i - 1], GUT[i]).d);
  return best;
}
function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return { d: Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t };
}

/** Raw sea floor before places and roads are pressed into it. Defined everywhere, also beyond the walkable map. */
export function rawHeight(x, z) {
  const wx = x + noise(x / 210, z / 210) * 60,
    wz = z + noise(x / 190 + 40, z / 190) * 60;
  let h = -23 + fbm(wx / 430, wz / 430, 4) * 17;
  // terraces: old currents cut the floor into shelves
  const shelf = 7,
    k = h / shelf,
    f = k - Math.floor(k);
  h = lerp(h, (Math.floor(k) + smoothstep(0.55, 1, f)) * shelf, 0.62);
  // long dunes lying across the north-west wind
  const across = (wx * 0.62 + wz * 0.78) / 46;
  const crest = 1 - Math.abs(Math.sin(across + noise(x / 90, z / 90) * 1.3));
  h += crest * crest * 4.6 * smoothstep(-0.25, 0.35, noise(x / 330 + 9, z / 330 + 3));
  h += fbm(x / 58, z / 58, 3) * 2.4;
  // coral ridge that walls the south from the north, with gaps
  const ridge = Math.abs(z - 175 - Math.sin(x / 210) * 70 - noise(x / 120, 4) * 40);
  h += smoothstep(58, 0, ridge) * 19 * smoothstep(-0.05, 0.4, noise(x / 170 + 3, 7.7));
  // sea stacks
  const st = noise(x / 74 + 90, z / 74 + 20);
  h += smoothstep(0.62, 0.7, st) * (20 + noise(x / 9, z / 9) * 2);
  const g = gutDistance(wx, wz);
  h = lerp(h, -55 + fbm(x / 60, z / 60, 2) * 4, smoothstep(150, 48, g));
  // the north falls away to where the water went
  const n = smoothstep(-960, -1260, z + noise(x / 160, 2) * 90);
  h = lerp(h, -92, n);
  // the old coast on the other three sides
  const south = smoothstep(985, 1075, z + noise(x / 130, 11) * 46);
  const sides = smoothstep(985, 1085, Math.abs(x) + noise(z / 120, x > 0 ? 21 : 31) * 52) * (1 - n * 0.75);
  const coast = Math.max(south, sides);
  if (coast > 0) {
    const mesa = 44 + fbm(x / 260, z / 260, 4) * 46 + smoothstep(1100, 2200, Math.max(Math.abs(x), z)) * 60;
    h = lerp(h, mesa, coast);
  }
  return h;
}

const at = (i, j) => heights[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];

/** Ground height, bilinear on the grid (raw floor outside it). */
export function groundHeight(x, z) {
  const gx = (x + WORLD.half) / WORLD.step,
    gz = (z + WORLD.half) / WORLD.step;
  if (gx < 0 || gz < 0 || gx >= N - 1 || gz >= N - 1) return rawHeight(x, z);
  const i = Math.floor(gx),
    j = Math.floor(gz),
    fx = gx - i,
    fz = gz - j,
    o = j * N + i;
  const a = heights[o],
    b = heights[o + 1],
    c = heights[o + N],
    d = heights[o + N + 1];
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
export function groundNormal(x, z, out, e = 1.6) {
  const dx = groundHeight(x + e, z) - groundHeight(x - e, z),
    dz = groundHeight(x, z + e) - groundHeight(x, z - e);
  return out.set(-dx, 2 * e, -dz).normalize();
}
export function roadAt(x, z) {
  const i = Math.round((x + WORLD.half) / WORLD.step),
    j = Math.round((z + WORLD.half) / WORLD.step);
  return i < 0 || j < 0 || i >= N || j >= N ? 0 : roads[j * N + i];
}

/** How far a ray from `from` toward `to` gets before the ground blocks it, 0..1. */
export function sightLine(from, to) {
  const steps = 60;
  for (let s = 2; s < steps - 2; s++) {
    const t = s / steps;
    if (groundHeight(lerp(from.x, to.x, t), lerp(from.z, to.z, t)) > lerp(from.y, to.y, t) + 1) return t;
  }
  return 1;
}

export const roadLines = [];

function eachCell(x, z, radius, visit) {
  const i0 = Math.max(0, Math.floor((x - radius + WORLD.half) / WORLD.step)),
    i1 = Math.min(N - 1, Math.ceil((x + radius + WORLD.half) / WORLD.step));
  const j0 = Math.max(0, Math.floor((z - radius + WORLD.half) / WORLD.step)),
    j1 = Math.min(N - 1, Math.ceil((z + radius + WORLD.half) / WORLD.step));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) visit(j * N + i, i * WORLD.step - WORLD.half, j * WORLD.step - WORLD.half);
}

function pressPlace(p) {
  const level = p.rise ?? p.floor;
  const hill = p.kind === 'light' ? 95 : p.kind === 'home' ? 120 : 60;
  eachCell(p.x, p.z, p.pad + hill, (o, x, z) => {
    const d = Math.hypot(x - p.x, z - p.z) + noise(x / 22, z / 22) * 7 * smoothstep(p.pad * 0.8, p.pad + 20, Math.hypot(x - p.x, z - p.z));
    const w = 1 - smoothstep(p.pad, p.pad + hill, d);
    heights[o] = lerp(heights[o], level + noise(x / 17, z / 17) * 0.25, p.kind === 'light' ? w * w * (3 - 2 * w) : w);
  });
}

/** Smooth a bent line into evenly spaced points. */
function smoothPath(nodes) {
  const pts = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const p0 = nodes[Math.max(0, i - 1)],
      p1 = nodes[i],
      p2 = nodes[i + 1],
      p3 = nodes[Math.min(nodes.length - 1, i + 2)];
    const steps = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps,
        t2 = t * t,
        t3 = t2 * t;
      pts.push(
        [0, 1].map(
          (k) =>
            0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3),
        ),
      );
    }
  }
  pts.push(nodes[nodes.length - 1]);
  return pts;
}

function pressRoad(def) {
  const nodes = def.map((n) => (typeof n === 'string' ? [placeById(n).x, placeById(n).z] : n));
  const pts = smoothPath(nodes);
  let ys = pts.map(([x, z]) => groundHeight(x, z));
  for (let pass = 0; pass < 46; pass++) ys = ys.map((y, i) => (i === 0 || i === ys.length - 1 ? y : (ys[i - 1] + y * 1.2 + ys[i + 1]) / 3.2));
  roadLines.push(pts.map(([x, z], i) => ({ x, y: ys[i], z })));
  const best = new Map();
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i],
      B = pts[i + 1];
    eachCell((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 27, (o, cx, cz) => {
      const { d, t } = segmentDistance(cx, cz, A, B),
        b = best.get(o);
      if (!b || d < b.d) best.set(o, { d, y: lerp(ys[i], ys[i + 1], t) });
    });
  }
  for (const [o, { d, y }] of best) {
    heights[o] = lerp(heights[o], y, 1 - smoothstep(5, 24, d));
    roads[o] = Math.max(roads[o], 1 - smoothstep(2.6, 5.4, d));
  }
}

/** Lay the whole sea floor down. A generator so the loading screen can breathe between bands. */
export function* layFloor() {
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) heights[j * N + i] = rawHeight(i * WORLD.step - WORLD.half, j * WORLD.step - WORLD.half);
    if (j % 64 === 0) yield j / N;
  }
  for (const p of PLACES) pressPlace(p);
  for (const r of ROADS) pressRoad(r);
  yield 1;
}

/** Slope (rise over run) at a grid vertex, for colouring and the chart. */
export function cellSlope(i, j) {
  return Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * WORLD.step);
}
