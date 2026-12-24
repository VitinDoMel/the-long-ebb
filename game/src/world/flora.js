// What grows and lies on the sea floor: coral trees, fans, brain coral, weed, shells, stones and the lantern posts of the salt roads.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { WORLD } from '../config.js';
import { groundHeight, groundNormal, roadAt, roadLines } from './terrain.js';
import { PLACES } from '../places.js';
import { makeRandom, noise } from '../kit/random.js';
import { dress, WET_GLSL, glowMaterial } from './atmosphere.js';
import { addCopies } from '../play/shapes.js';

const TAU = Math.PI * 2;
/** Coral goes chalky when the sea leaves; under water its colour comes back. */
const REVIVE = `${WET_GLSL}\nfloat chalk = 1.0 - smoothstep(uSea - 1.0, uSea + 3.0, vAirWorld.y);\ndiffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.25)) * 1.5, chalk * 0.6);`;
/** What plants feel of her: the last few knocks (x, z, seconds since, how hard), and who is wading through them (x, y, z, how wide). */
const touch = {
  uKnocks: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 99, 0)) },
  uWaders: { value: [new THREE.Vector4(0, -999, 0, 1), new THREE.Vector4(0, -999, 0, 1)] },
};
const TURN = 'mat2(instanceMatrix[0].x, instanceMatrix[0].z, instanceMatrix[2].x, instanceMatrix[2].z)'; // world to plant, across the ground
const coralMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
  key: 'coral',
  color: REVIVE,
  uniforms: touch,
  vertexHead: 'uniform vec4 uKnocks[4];',
  // a knock shivers whatever stands there, the tips most
  vertex: `for (int k = 0; k < 4; k++) {
  vec4 hit = uKnocks[k];
  if (hit.z > 2.5) continue;
  vec2 off = instanceMatrix[3].xz - hit.xy;
  float near = smoothstep(5.5, 2.5, length(off)) * hit.w * exp(-hit.z * 2.2) * sin(hit.z * 17.0 + 0.6);
  transformed.xz += (normalize(off + 0.001) * ${TURN}) * near * position.y * position.y * 0.014;
}`,
});
const weedMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), {
  key: 'weed',
  color: REVIVE,
  uniforms: touch,
  vertexHead: 'uniform vec4 uWaders[2];',
  vertex: `vec3 root = instanceMatrix[3].xyz; float flex = position.y * position.y * 0.16;
float gust = sin(uTime * 1.7 + root.x * 0.09 + root.z * 0.07) * 0.5 + sin(uTime * 4.1 + root.x) * 0.16 + 0.6;
transformed.xz += (uWind * ${TURN}) * flex * gust * 0.12;
// trodden aside by whoever goes through
for (int k = 0; k < 2; k++) {
  vec2 off = root.xz - uWaders[k].xz;
  float near = smoothstep(uWaders[k].w, uWaders[k].w * 0.35, length(off)) * step(abs(root.y - uWaders[k].y), 2.5) * max(0.0, position.y);
  transformed.xz += (normalize(off + 0.001) * ${TURN}) * near * 0.75;
  transformed.y -= near * 0.45;
}`,
});

/** `core` gets the trunk and the first boughs alone: that much of a tree stands in the way, and its crown does not. */
function branch(f, ink, from, dir, len, r, depth, core = null) {
  const to = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len];
  f.beam(ink, from, to, r, r * 0.72, 5);
  if (depth > 2) core?.beam(ink, from, to, r, r * 0.72, 5);
  if (depth === 0) {
    f.ball('#ffe9c9', ...to, r * 1.05, r * 1.05, r * 1.05, 0);
    return;
  }
  for (let i = 0, n = 2 + (f.random() < 0.45 ? 1 : 0); i < n; i++) {
    const a = f.random() * TAU,
      s = 0.75,
      d = [dir[0] + Math.cos(a) * s, dir[1] * 0.9 + 0.35, dir[2] + Math.sin(a) * s],
      l = Math.hypot(...d);
    branch(
      f,
      ink,
      to,
      d.map((v) => v / l),
      len * 0.74,
      r * 0.7,
      depth - 1,
      core,
    );
  }
}
const make = (seed, work, layer = 'solid') => {
  const f = new Forge(seed);
  f.layer = layer;
  f.shade = 0.07;
  work(f);
  return f.geometry(layer);
};

/** A coral tree, and with `core` only as much of it as is solid. */
const tree = (seed, ink, lean, len, r) => (core) => {
  const boughs = new Forge(seed),
    whole = make(seed, (f) => branch(f, ink, [0, -0.4, 0], [lean, 1, 0], len, r, 4, boughs));
  return core ? boughs.geometry('solid') : whole;
};

const KINDS = {
  treeA: { near: 620, cast: true, geo: tree(11, '#e8586e', 0, 3, 0.55) },
  treeB: { near: 620, cast: true, geo: tree(23, '#f0954f', 0.1, 2.7, 0.6) },
  fan: {
    near: 330,
    cast: true,
    geo: () =>
      make(5, (f) => {
        for (let i = 0; i < 9; i++) {
          const a = (i / 8 - 0.5) * 2.1;
          f.limb(
            i % 2 ? '#a24f9c' : '#8a45a0',
            [
              [0, -0.2, 0],
              [Math.sin(a) * 1.4, Math.cos(a) * 1.5, 0.1],
              [Math.sin(a * 1.15) * 2.8, Math.cos(a) * 3.1, -0.1],
            ],
            [0.16, 0.13, 0.06],
            4,
          );
        }
        for (let k = 1; k < 4; k++)
          for (let i = 0; i < 8; i++) {
            const a = (i / 8 - 0.5) * 2.1,
              b = ((i + 1) / 8 - 0.5) * 2.1,
              r = k * 0.85;
            f.beam('#c06ab0', [Math.sin(a) * r, Math.cos(a) * r, 0], [Math.sin(b) * r, Math.cos(b) * r, 0], 0.06, 0.06, 4);
          }
      }),
  },
  brain: {
    near: 300,
    cast: true,
    geo: () =>
      make(6, (f) => {
        f.ball('#e6b26a', 0, 0.3, 0, 1.5, 1.15, 1.4, 2)
          .ball('#d99a5c', 1.4, 0.1, 0.5, 0.8, 0.65, 0.8, 1)
          .ball('#efc583', -0.9, 0.1, 1, 0.6, 0.5, 0.6, 1);
      }),
  },
  pipes: {
    near: 300,
    cast: true,
    geo: () =>
      make(7, (f) => {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4,
            r = 0.22 * Math.sqrt(i) * 1.5,
            h = 1 + f.random() * 2.2;
          f.tube(i % 2 ? '#3fa59c' : '#58bfae', Math.cos(a) * r, -0.2, Math.sin(a) * r, 0.24, 0.33, h, 7, Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
        }
      }),
  },
  shelf: {
    near: 420,
    cast: true,
    geo: () =>
      make(8, (f) => {
        f.tube('#c9607a', 0, -0.4, 0, 0.7, 0.45, 2.3, 7);
        for (let k = 0; k < 3; k++)
          f.tube(['#f2a08c', '#e88579', '#f6b99a'][k], (k - 1) * 0.7, 0.9 + k * 0.65, (k % 2) * 0.5, 1 + 0.35 * k, 2.3 - k * 0.35, 0.28, 9);
      }),
  },
  weed: {
    near: 190,
    material: weedMaterial,
    geo: () =>
      make(
        9,
        (f) => {
          for (let i = 0; i < 9; i++) {
            const a = i * 2.4,
              x = Math.cos(a) * 0.35,
              z = Math.sin(a) * 0.35,
              h = 0.9 + f.random() * 1.3,
              l = 0.35;
            f.quad(
              i % 3 ? '#a9b35a' : '#d3b45c',
              [x - 0.09, -0.1, z],
              [x + 0.09, -0.1, z],
              [x + Math.cos(a) * l + 0.05, h * 0.6, z + Math.sin(a) * l],
              [x + Math.cos(a) * l * 2, h, z + Math.sin(a) * l * 2],
            );
          }
        },
        'double',
      ),
  },
  grass: {
    near: 210,
    material: weedMaterial,
    geo: () =>
      make(
        17,
        (f) => {
          for (let i = 0; i < 11; i++) {
            const a = i * 2.4,
              r = 0.09 * Math.sqrt(i) * 2.2,
              x = Math.cos(a) * r,
              z = Math.sin(a) * r,
              h = 0.42 + f.random() * 0.5;
            f.triangles(
              [x - 0.05, -0.05, z, x + 0.05, -0.05, z + 0.02, x + Math.cos(a) * 0.24, h, z + Math.sin(a) * 0.24],
              i % 3 ? '#8fae5e' : '#c2c26a',
            );
          }
        },
        'double',
      ),
  },
  thrift: {
    near: 230,
    material: weedMaterial,
    geo: () =>
      make(
        18,
        (f) => {
          for (let i = 0; i < 9; i++) {
            const a = i * 2.4,
              r = 0.11 * Math.sqrt(i) * 2.4,
              x = Math.cos(a) * r,
              z = Math.sin(a) * r,
              h = 0.3 + f.random() * 0.28;
            f.triangles([x - 0.02, -0.05, z, x + 0.02, -0.05, z, x, h, z], '#8fae5e').ball(
              i % 3 ? '#e8709a' : '#f7b3c8',
              x,
              h,
              z,
              0.075,
              0.06,
              0.075,
              0,
            );
          }
        },
        'double',
      ),
  },
  shell: {
    near: 120,
    geo: () =>
      make(10, (f) => {
        for (let k = 0; k < 6; k++)
          f.tube(k % 2 ? '#fbe6cf' : '#e79a84', k * 0.17 - 0.3, 0.14, 0, 0.36 - k * 0.055, 0.3 - k * 0.055, 0.2, 7, 0, 0, -Math.PI / 2);
      }),
  },
  star: {
    near: 110,
    geo: () =>
      make(12, (f) => {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU;
          f.beam('#f0703f', [0, 0.1, 0], [Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62], 0.17, 0.05, 5);
        }
      }),
  },
  stone: {
    near: 380,
    cast: true,
    geo: () =>
      make(13, (f) => {
        f.shade = 0.09;
        f.ball('#a86f74', 0, 0.2, 0, 1.6, 1.1, 1.3, 1, 0.5).ball('#96606c', 1.2, 0, 0.6, 0.8, 0.6, 0.9, 1);
      }),
  },
  spire: {
    near: 900,
    cast: true,
    geo: () =>
      make(14, (f) => {
        f.shade = 0.08;
        let y = -2;
        for (let k = 0; k < 6; k++) {
          const h = 3.4 - k * 0.15,
            r = [2.9, 2.3, 2.6, 1.9, 2.3, 1.2][k];
          f.tube(
            ['#a35f6b', '#c98474', '#8f5566', '#d99a7c', '#a86a70', '#e8b58c'][k],
            Math.sin(k) * 0.3,
            y,
            Math.cos(k * 2) * 0.3,
            r,
            r * 0.88,
            h,
            7,
            0,
            k,
          );
          y += h;
        }
      }),
  },
};

/** What stands in the way as it is drawn; true where its top will bear a foot. Weed, grass and thrift give way, and shells roll. */
export const FIRM = { treeA: false, treeB: false, spire: true, stone: true, brain: true, shelf: true, fan: false, pipes: false, post: false };

const CELL = 300,
  CELLS = WORLD.size / CELL;

export class Flora {
  constructor(scene) {
    this.group = new THREE.Group();
    this.patches = [];
    scene.add(this.group);
  }
  *plant(loose) {
    const rnd = makeRandom(991),
      lots = new Map(),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      tilt = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      n = new THREE.Vector3();
    const drop = (kind, x, z, s, lean = 0.6, sy = 1) => {
      const cell = Math.floor((x + WORLD.half) / CELL) + CELLS * Math.floor((z + WORLD.half) / CELL),
        k = `${kind}|${cell}`;
      groundNormal(x, z, n);
      tilt.setFromUnitVectors(up, n.lerp(up, 1 - lean).normalize());
      q.setFromAxisAngle(up, rnd() * TAU).premultiply(tilt);
      if (!lots.has(k)) lots.set(k, []);
      lots.get(k).push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundHeight(x, z) - 0.05 * s, z), q, new THREE.Vector3(s, s * sy, s)));
    };
    const clear = (x, z, slack) => PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > p.pad * 0.62 + slack);
    for (let i = 0; i < 23000; i++) {
      const x = (rnd() - 0.5) * (WORLD.size - 200),
        z = (rnd() - 0.5) * (WORLD.size - 160),
        h = groundHeight(x, z);
      if (h > 34 || roadAt(x, z) > 0.05) continue;
      groundNormal(x, z, n);
      const flat = n.y,
        reef = noise(x / 95, z / 95) + noise(x / 31, z / 31) * 0.4,
        r = rnd();
      if (flat < 0.74) {
        if (r < 0.12) drop('stone', x, z, 0.6 + rnd() * 1.6, 1);
        continue;
      }
      if (h > 1) {
        if (r < 0.2) drop('weed', x, z, 0.9 + rnd() * 0.8);
        else if (r < 0.24) drop('stone', x, z, 0.5 + rnd());
        continue;
      }
      if (reef > 0.12) {
        const open = clear(x, z, 9);
        if (r < 0.075 && open) {
          const s = 0.75 + rnd() * rnd() * 1.6;
          drop(rnd() < 0.55 ? 'treeA' : 'treeB', x, z, s, 0.2);
        } else if (r < 0.2) drop('fan', x, z, 0.6 + rnd() * 1.3, 0.4);
        else if (r < 0.32) drop('brain', x, z, 0.5 + rnd() * 1.5);
        else if (r < 0.46) drop('pipes', x, z, 0.6 + rnd() * 1.2, 0.5);
        else if (r < 0.54 && open) drop('shelf', x, z, 0.6 + rnd() * 1.5, 0.3);
        else if (r < 0.9) drop('weed', x, z, 0.8 + rnd());
      } else if (r < 0.06) drop('shell', x, z, 0.7 + rnd() * 1.6);
      else if (r < 0.1) drop('star', x, z, 0.8 + rnd() * 1.2, 1);
      else if (r < 0.15) drop('stone', x, z, 0.4 + rnd() * 1.4, 0.8);
      else if (r < 0.32) drop('weed', x, z, 0.6 + rnd() * 0.7);
      else if (r < 0.326 && clear(x, z, 26)) {
        const s = 0.9 + rnd() * 1.5;
        drop('spire', x, z, s, 0.1, 0.8 + rnd() * 0.7);
      }
    }
    // the few places that were always dry have had grass and thrift on them all along
    for (const p of PLACES)
      if (p.rise)
        for (let i = 0; i < 1500; i++) {
          const a = rnd() * TAU,
            d = Math.sqrt(rnd()) * (p.pad + 85),
            x = p.x + Math.cos(a) * d,
            z = p.z + Math.sin(a) * d,
            h = groundHeight(x, z);
          if (d < 11 || h < 0.6 || h > 40 || roadAt(x, z) > 0.1) continue;
          const tuft = noise(x / 19 + 5, z / 19);
          if (tuft > -0.1) drop(rnd() < 0.68 ? 'grass' : 'thrift', x, z, 1.1 + rnd() * 1.1, 0.8);
        }
    yield 0.6;
    // lantern posts, one side then the other, all along the salt roads
    this.posts = [];
    for (const line of roadLines)
      for (let i = 6; i < line.length - 3; i += 9) {
        const a = line[i],
          b = line[i + 1],
          l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
          s = (i / 9) % 2 < 1 ? 1 : -1;
        const x = a.x - ((b.z - a.z) / l) * 4.4 * s,
          z = a.z + ((b.x - a.x) / l) * 4.4 * s;
        if (PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < Math.min(p.pad * 0.5, 26))) continue;
        this.posts.push({ x, z, y: groundHeight(x, z), turn: Math.atan2(-(b.z - a.z) * s, (b.x - a.x) * s) });
      }
    KINDS.post = {
      near: 700,
      cast: true,
      geo: () =>
        make(15, (f) =>
          f
            .beam('#6a4a4e', [0, -0.6, 0], [0.12, 4.6, 0], 0.13, 0.09, 5)
            .beam('#6a4a4e', [0.12, 4.4, 0], [0, 4.6, 1.2], 0.07, 0.06, 4)
            .box('#d8443a', 0.05, 3.1, 0, 0.3, 0.5, 0.3)
            .box('#2c3350', 0, 4.42, 1.15, 0.36, 0.09, 0.36),
        ),
    };
    KINDS.lantern = { near: 1100, material: glowMaterial, geo: () => make(16, (f) => f.ball('#ffc46a', 0, 4.08, 1.15, 0.25, 0.34, 0.25, 1), 'glow') };
    for (const p of this.posts)
      for (const kind of ['post', 'lantern']) {
        const k = `${kind}|${Math.floor((p.x + WORLD.half) / CELL) + CELLS * Math.floor((p.z + WORLD.half) / CELL)}`;
        if (!lots.has(k)) lots.set(k, []);
        lots.get(k).push(m.clone().makeRotationY(p.turn).setPosition(p.x, p.y, p.z));
      }
    yield 0.75;
    const geos = {},
      cores = {};
    for (const [k, list] of lots) {
      const [name, cell] = k.split('|'),
        kind = KINDS[name];
      geos[name] ??= kind.geo();
      const mesh = new THREE.InstancedMesh(geos[name], kind.material ?? coralMaterial, list.length);
      list.forEach((mat, i) => mesh.setMatrixAt(i, mat));
      mesh.name = name;
      mesh.castShadow = Boolean(kind.cast);
      mesh.receiveShadow = !kind.material;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      if (name in FIRM) addCopies((cores[name] ??= name.startsWith('tree') ? kind.geo(true) : geos[name]), list, FIRM[name]);
      if (name === 'shell') list.forEach((mat, i) => this.unmoor(loose, mesh, mat, i));
      this.patches.push({
        mesh,
        near: kind.near,
        x: ((cell % CELLS) + 0.5) * CELL - WORLD.half,
        z: (Math.floor(cell / CELLS) + 0.5) * CELL - WORLD.half,
      });
    }
    yield 1;
  }
  /** The big shells lie loose on the sand. */
  unmoor(loose, mesh, mat, i) {
    mesh.geometry.computeBoundingSphere();
    mesh.boundingSphere.radius += 40; // they may roll some way from where they lay
    const { center, radius } = mesh.geometry.boundingSphere,
      pos = new THREE.Vector3(),
      turn = new THREE.Quaternion(),
      size = new THREE.Vector3();
    mat.decompose(pos, turn, size);
    const sink = center.clone().multiplyScalar(-size.x);
    loose.add({
      kind: 'shell',
      pos: pos.sub(sink.clone().applyQuaternion(turn)),
      turn,
      wide: radius * 1.35 * size.x,
      light: 1.3,
      sink,
      draw: (_, m) => {
        mesh.setMatrixAt(i, m.scale(size));
        mesh.instanceMatrix.needsUpdate = true;
      },
    });
  }
  /** Something ran into something at (x, z). */
  knock(x, z, hard) {
    const oldest = touch.uKnocks.value.reduce((a, b) => (b.z > a.z ? b : a));
    oldest.set(x, z, 0, hard);
  }
  /** her, boat: where they are now. What they pass over bends, and rises behind them. */
  wade(dt, her, boat) {
    for (const k of touch.uKnocks.value) k.z += dt;
    const [a, b] = touch.uWaders.value,
      follow = 1 - Math.exp(-9 * dt);
    for (const [w, p, wide] of [
      [a, her, 1.3],
      [b, boat, 2.9],
    ]) {
      if (Math.hypot(w.x - p.x, w.z - p.z) > 12) w.set(p.x, p.y, p.z, wide);
      w.set(w.x + (p.x - w.x) * follow, p.y, w.z + (p.z - w.z) * follow, wide);
    }
  }
  update(eye, reach) {
    for (const p of this.patches) {
      const d = Math.hypot(Math.max(0, Math.abs(p.x - eye.x) - CELL / 2), Math.max(0, Math.abs(p.z - eye.z) - CELL / 2));
      p.mesh.visible = d < p.near * reach;
    }
  }
}
