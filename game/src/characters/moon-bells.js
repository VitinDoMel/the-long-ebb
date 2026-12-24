// The moon bells: seven great jellyfish that live wherever the tide ends. Step on one and it rings, and throws you to the next.
// Every lamp moves the shore, so after every lamp they cross the sky to a new one, and the stair they hang in grows steeper.
// Ring all seven in one flight and the last one does not throw: it lets go of the stair and carries you to the next lamp.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { BLOOMS } from '../places.js';
import { TIDES } from '../config.js';
import { groundHeight } from '../world/terrain.js';
import { dress } from '../world/atmosphere.js';
import { ease, lerp, makeRandom, smoothstep, wrapAngle } from '../kit/random.js';

export const BELLS = 7;
const SMALL = 20, // young ones, too light to ring
  WIDE = 5.2,
  APART = 13,
  BEND = 0.28,
  TINTS = ['#6fe3d6', '#7fc9ff', '#a9a6ff', '#e29cf5', '#ff9cc0', '#ffb98a', '#ffe08a'];

/** How far the dome has dropped, `d` metres out from its crown. */
const fall = (d) => 0.62 * WIDE * Math.pow(Math.min(1, d / WIDE), 2.4);
/** How much higher each bell hangs than the last: almost level on the dry floor, a real climb once there is water. */
const arch = (t) => smoothstep(0, 0.4, t) * (1 - smoothstep(0.6, 1, t)); // the shape of a ride: up first, then along, then down
const riseAt = (step) => (step ? 3 + step * 0.5 : 1.2);

/** Where the seven hang at each tide: the first at the water's edge, the rest curling up and out over the sea. */
const STAIRS = () =>
  BLOOMS.map(({ x, z, turn }, step) => {
    const foot = Math.max(groundHeight(x, z), TIDES[step]) + 1.1,
      stair = [];
    for (let i = 0; i < BELLS; i++) {
      stair.push(new THREE.Vector3(x, Math.max(foot + i * riseAt(step), groundHeight(x, z) + 1.1), z));
      x += Math.cos(turn + (i + 1) * BEND) * APART;
      z += Math.sin(turn + (i + 1) * BEND) * APART;
    }
    return stair;
  });

/** One bell of radius 1 with its crown at the origin: a scalloped skin the light comes through, and a lit clover inside. */
function shapes() {
  const f = new Forge(230),
    sides = 18,
    ring = (r, y, scallop = 0) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2,
          k = r * (1 - (i % 2) * scallop);
        return [Math.cos(a) * k, y + (i % 2) * scallop * 0.7, Math.sin(a) * k];
      });
  f.shade = 0.04;
  f.on('double', () => {
    f.loft(
      [
        ring(0.01, 0),
        ring(0.3, -0.03),
        ring(0.6, -0.16),
        ring(0.84, -0.36),
        ring(0.98, -0.6),
        ring(1, -0.74, 0.09),
        ring(0.8, -0.7),
        ring(0.2, -0.42),
      ],
      (r, i) => (r === 5 ? '#ffffff' : r === 4 ? '#fff0f4' : r > 5 ? '#b9a8dc' : (i >> 1) % 3 ? '#e9e2ff' : '#ffffff'),
      true,
    );
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2,
        r = i % 3 ? 0.86 : 0.34,
        long = i % 3 ? 1.5 : 2.1,
        wide = i % 3 ? 0.035 : 0.11,
        at = (k, side) => [
          Math.cos(a) * r - Math.sin(a) * side * wide * (1 - k * 0.8),
          -0.62 - k * long,
          Math.sin(a) * r + Math.cos(a) * side * wide * (1 - k * 0.8),
        ];
      for (let k = 0; k < 8; k++) f.quad(k % 2 ? '#ffffff' : '#e3d3ff', at(k / 8, -1), at(k / 8, 1), at((k + 1) / 8, 1), at((k + 1) / 8, -1));
    }
  });
  f.on('glow', () => {
    for (let i = 0; i < 4; i++)
      f.ring('#fff6dc', Math.cos(i * 1.571) * 0.27, -0.24, Math.sin(i * 1.571) * 0.27, 0.17, 0.04, Math.PI / 2, 0, 0, Math.PI * 2, 10);
    f.ball('#ffffff', 0, -0.4, 0, 0.13, 0.2, 0.13, 1);
  });
  return [f.geometry('double'), f.geometry('glow')];
}

const SWAY = /* glsl */ `
float loose = max(0.0, -0.62 - transformed.y), own = instanceMatrix[3].x * 0.7;
transformed.x += sin(uTime * 1.5 + transformed.y * 3.2 + own) * loose * 0.16;
transformed.z += cos(uTime * 1.2 + transformed.y * 2.7 + own) * loose * 0.16;`;

export class MoonBells {
  constructor(scene) {
    const [skin, heart] = shapes(),
      all = BELLS + SMALL,
      rnd = makeRandom(77);
    this.stairs = STAIRS();
    this.skin = new THREE.InstancedMesh(
      skin,
      dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.74 }), {
        key: 'moon-bell',
        vertex: SWAY,
        color: 'diffuseColor.a *= smoothstep(uSea - 5.0, uSea + 0.2, vAirWorld.y);',
        glow: `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
outgoingLight += diffuseColor.rgb * (uSunColor * 0.22 + 0.16 + uNight * 0.45 + rim * 0.7);
diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a * 1.3), rim);`,
      }),
      all,
    );
    this.heart = new THREE.InstancedMesh(
      heart,
      dress(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'moon-heart', glow: 'outgoingLight *= 1.3 + uNight * 0.9;' }),
      all,
    );
    this.skin.castShadow = true;
    this.skin.renderOrder = 5; // over the water, which is drawn at 4
    for (const m of [this.skin, this.heart]) {
      m.frustumCulled = false;
      scene.add(m);
    }
    this.list = Array.from({ length: all }, (_, i) => {
      const big = i < BELLS;
      return {
        big,
        size: big ? WIDE : 0.7 + rnd() * 1.3,
        tint: new THREE.Color(TINTS[big ? i : i % BELLS]),
        near: big ? i : Math.floor(rnd() * BELLS), // a young one keeps close to one of the seven
        turn: rnd() * 6.28,
        reach: 8 + rnd() * 9,
        lift: rnd() * 11 - 3,
        pace: (0.05 + rnd() * 0.11) * (rnd() < 0.35 ? -1 : 1), // round its elder, one way or the other
        own: 0.75 + rnd() * 0.6, // each beats and bobs in its own time
        pos: new THREE.Vector3(),
        since: 9, // seconds since it last rang
        glow: 0,
        calm: 0,
      };
    });
    this.rung = new Set();
    this.ferry = null; // the bell that has let go: { i, to, t: how far along 0..1, long: seconds, high: metres, back }
    this.stray = null; // where a tide found it, if it was still away from the stair
    this.drift = new THREE.Vector3(); // how far it moved this step
    this.step = this.from = 0;
    this.o = new THREE.Object3D();
    this.c = new THREE.Color();
  }
  /** The bell at the water's edge, where a peal begins. */
  get foot() {
    return this.list[0].pos;
  }
  /** Where that bell will hang once the tide has settled. */
  get shore() {
    return this.stairs[this.step][0];
  }
  /** Rings the bell under a pair of feet, if there is one. Returns its place in the peal and how hard it throws. */
  touch({ pos, vel }) {
    if (vel.y > 1) return null;
    for (let i = 0; i < BELLS; i++) {
      if (this.ferry?.i === i) continue;
      const b = this.list[i],
        d = Math.hypot(pos.x - b.pos.x, pos.z - b.pos.z),
        over = pos.y - (b.pos.y - fall(d));
      if (d > WIDE || over > 0.2 || over < -2.4) continue;
      b.since = 0;
      this.rung.add(i);
      return { i, throwUp: Math.sqrt(46 * (riseAt(this.step) + 4)) }; // enough to clear the next crown by four metres
    }
    return null;
  }
  /** Bell `i` lets go of the stair, its young ones after it, and sets out for the gallery of a lamp. */
  carry(i, { place, top, rim, open }) {
    const from = this.list[i].pos;
    let side = Math.atan2(from.z - place.z, from.x - place.x);
    if (open) {
      // never where the stair comes up through the gallery: there is no floor to step down on to
      const off = wrapAngle(side - open.middle),
        clear = open.half + 0.5;
      if (Math.abs(off) < clear) side = open.middle + (off < 0 ? -clear : clear);
    }
    const out = rim + WIDE - 0.7, // its skirt just over the railing, so that walking off it is stepping down on to the gallery
      to = new THREE.Vector3(place.x + Math.cos(side) * out, top + fall(WIDE - 0.7) + 0.5, place.z + Math.sin(side) * out);
    // as high as it takes to pass over whatever land lies between
    let high = 40;
    for (let t = 0.04; t < 0.94; t += 0.01) {
      const k = smoothstep(0, 1, t),
        land = groundHeight(lerp(from.x, to.x, k), lerp(from.z, to.z, k));
      high = Math.max(high, Math.min(130, (land - lerp(from.y, to.y, k)) / arch(t) + 9));
    }
    this.ferry = { i, to, t: 0, long: Math.max(8, from.distanceTo(to) / 24), high, back: false };
  }
  /** The height of the carrying bell's skin at a spot, for feet to stand on; far below everything if it is not there. */
  deck(x, z) {
    const p = this.ferry && this.list[this.ferry.i].pos,
      d = p ? Math.hypot(x - p.x, z - p.z) : WIDE;
    return d < WIDE ? p.y - fall(d) : -1e9;
  }
  update(dt, time, sea) {
    const step = TIDES.indexOf(sea.target);
    if (step !== this.step) {
      this.from = this.step;
      this.step = step;
      this.rung.clear();
      this.stray = this.ferry && { i: this.ferry.i, pos: this.list[this.ferry.i].pos.clone() };
      this.ferry = null;
    }
    const f = this.ferry,
      was = f && this.drift.copy(this.list[f.i].pos);
    if (f) {
      f.t = Math.min(1, f.t + (dt / f.long) * (f.back ? -2 : 1));
      if (f.t < 0) this.ferry = null;
    }
    const { o, c } = this;
    this.list.forEach((b, i) => {
      // they leave one after another, and arrive with the tide
      const away = f?.i === b.near,
        k = away ? smoothstep(0, 1, f.t) : sea.rising ? smoothstep(b.near * 0.05, 0.7 + b.near * 0.05, sea.clock) : 1,
        stair = this.stairs[this.step][b.near],
        a = away ? stair : this.stray?.i === b.near ? this.stray.pos : this.stairs[this.from][b.near],
        z = away ? f.to : stair,
        spin = time * (b.big ? 0 : b.pace) + b.turn,
        reach = b.big ? 0 : b.reach * (1 + 0.35 * Math.sin(time * 0.13 * b.own + b.turn * 2));
      b.pos.set(
        lerp(a.x, z.x, k) + Math.cos(spin) * reach,
        lerp(a.y, z.y, k) +
          (away ? arch(f.t) * f.high : Math.sin(Math.PI * k) * 60) +
          (b.big ? 0 : b.lift + Math.sin(time * 0.21 * b.own + b.turn * 3) * 2.5) +
          Math.sin(time * 0.8 * b.own + b.turn) * (b.near ? 0.45 : 0.1),
        lerp(a.z, z.z, k) + Math.sin(spin) * reach,
      );
      b.since += dt;
      b.calm = ease(b.calm, away && b.big ? 1 : 0, 1.5, dt); // dimmer while someone stands on it, so its heart shows through
      b.glow = ease(b.glow, away || this.rung.has(b.near) ? 1 : 0, 3, dt);
      const pulse =
        Math.sin(time * 1.7 * b.own + b.turn) * (away && b.big ? 0.015 : 0.045) -
        Math.cos(b.since * 13) * Math.exp(-b.since * 3.2) * (away ? 0.12 : 0.42);
      o.position.copy(b.pos);
      o.rotation.set(Math.sin(time * 0.5 * b.own + b.turn) * 0.05, b.turn, Math.cos(time * 0.43 * b.own + b.turn) * 0.05);
      o.scale.set(b.size * (1 - pulse * 0.4), b.size * (1 + pulse), b.size * (1 - pulse * 0.4));
      o.updateMatrix();
      for (const m of [this.skin, this.heart]) {
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, c.copy(b.tint).multiplyScalar(1 + b.glow * 0.38 - b.calm * 0.75));
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      }
    });
    if (was) this.drift.subVectors(this.list[f.i].pos, was);
  }
}
