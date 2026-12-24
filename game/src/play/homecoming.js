// The end of the tale, played once the Mother Lamp burns: evening falls, the neighbours are on the hill, and the whales come back.
import * as THREE from 'three';
import { TIDES } from '../config.js';
import { HOME, WONDERS, placeById } from '../places.js';
import { groundHeight } from '../world/terrain.js';
import { clock, glowMaterial } from '../world/atmosphere.js';
import { Forge } from '../kit/forge.js';
import { clamp, lerp, smoothstep } from '../kit/random.js';

const SUNSET = 18.7,
  GREEN = 5.75; // bearing of the grass where the neighbours gather
const count = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

/** A camera that drifts from one point to another while it watches a third. Points are [x, y, z]. */
const drift = (from, to, look, fov, seconds) => {
  let t = 0;
  return (camera, dt) => {
    t += dt;
    const k = smoothstep(0, 1, t / seconds);
    camera.position.set(lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k));
    camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) + 1.4);
    camera.lookAt(...look);
    camera.fov = fov;
  };
};

/** Grandmother as she was, seen from the side, head to the left: [along, up] in half-lengths of her body. */
const LINES = [
  [
    [-0.96, 0],
    [-0.92, 0.17],
    [-0.78, 0.31],
    [-0.52, 0.4],
    [-0.2, 0.4],
    [0.1, 0.33],
    [0.32, 0.25],
    [0.4, 0.33],
    [0.47, 0.2],
    [0.66, 0.16],
    [0.82, 0.27],
    [0.74, 0.5],
    [0.91, 0.42],
    [1.08, 0.5],
    [0.98, 0.26],
    [0.84, 0.06],
    [0.58, -0.08],
    [0.26, -0.2],
    [-0.1, -0.28],
    [-0.45, -0.28],
    [-0.75, -0.19],
    [-0.92, -0.09],
    [-0.96, 0],
  ],
  [
    [-0.93, -0.02],
    [-0.78, -0.04],
    [-0.64, 0.04],
  ],
  [
    [-0.42, -0.06],
    [-0.32, -0.3],
    [-0.14, -0.42],
    [-0.22, -0.2],
    [-0.24, -0.06],
  ],
  [
    [-0.7, 0.42],
    [-0.7, 0.56],
    [-0.8, 0.66],
    [-0.9, 0.6],
  ],
  [
    [-0.7, 0.56],
    [-0.6, 0.66],
    [-0.5, 0.6],
  ],
];
const LONG = 47, // metres from her middle to her nose
  TALL = 60, // stretched away from the camera, which looks along the water
  APART = 2.3;

/** Grandmother drawn in lights on the water above her bones. `draw(k)` shows the first part of the drawing, 0 to 1. */
export class Portrait {
  constructor(scene, bones) {
    const spots = [];
    LINES.forEach((line, n) => {
      let left = 0;
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]].map(([u, v]) => [-v * TALL + 4, -u * LONG]),
          far = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (; left < far; left += APART) spots.push([lerp(a[0], b[0], left / far), lerp(a[1], b[1], left / far), n ? 0.55 : 0.62, n > 2]);
        left -= far;
      }
    });
    spots.push([-0.12 * TALL + 4, 0.62 * LONG, 1.15, false]); // her eye
    const ball = new Forge(212).on('glow', (f) => f.ball('#ffffff', 0, 0, 0, 1, 0.8, 1, 1)).geometry('glow'),
      at = new THREE.Object3D(),
      gold = new THREE.Color('#ffe7a6'),
      foam = new THREE.Color('#9ff0e6');
    this.mesh = new THREE.InstancedMesh(ball, glowMaterial, spots.length);
    this.mesh.frustumCulled = false;
    spots.forEach(([x, z, size, spray], i) => {
      at.position.set(x, 0, z);
      at.scale.setScalar(size);
      at.updateMatrix();
      this.mesh.setMatrixAt(i, at.matrix);
      this.mesh.setColorAt(i, spray ? foam : gold);
    });
    this.all = spots.length;
    this.mesh.position.set(bones.x, TIDES.at(-1) + 0.5, bones.z);
    scene.add(this.mesh);
  }
  draw(k) {
    this.mesh.count = Math.round(this.all * clamp(k, 0, 1));
  }
}

export class Homecoming {
  /** `lampTop` is the height of the Mother Lamp. */
  constructor(game, lampTop) {
    this.game = game;
    this.lampTop = lampTop;
    this.time = 0;
    this.next = 0;
    this.focus = null; // what the light and shadows should follow, when it is not Oona
    this.hour = clock.hour;
    this.wait = (SUNSET - clock.hour + 24) % 24;
    this.scenes = [
      { at: 0, play: () => this.lamp() },
      { at: 7, play: () => this.neighbours() },
      { at: 13.5, play: () => this.whales() },
      { at: 17.4, play: () => this.why() },
    ];
    this.length = 26;
    this.update(0);
  }
  /** Returns true once it is over, or the player has seen enough. */
  update(dt) {
    this.time += dt;
    if (this.time < 7) clock.hour = (this.hour + this.wait * smoothstep(0, 1, this.time / 6.5)) % 24;
    if (this.portrait) {
      this.portrait.mesh.position.y = this.game.world.sea.level + 0.5 + Math.sin(this.time) * 0.15;
      this.portrait.draw((this.time - 15.5) / 5.5);
    }
    while (this.next < this.scenes.length && this.time >= this.scenes[this.next].at) this.scenes[this.next++].play();
    const over = this.time >= this.length || (this.time > 1.5 && this.game.input.pressed('Space', 'Enter'));
    if (over) this.end();
    return over;
  }
  /** However it was left, the evening, the whales and the lights stay in the world. */
  end() {
    const { world } = this.game,
      bones = placeById('grandmother');
    world.hearth = 0;
    if (this.time < 7) clock.hour = SUNSET;
    if (!this.portrait) {
      world.whales.gather(bones.x, bones.z);
      this.portrait = new Portrait(world.scene, bones);
    }
    this.portrait.draw(1);
    if (this.time < this.length) this.game.sound.hush();
  }
  lamp() {
    const { hud, sound, rig } = this.game,
      y = this.lampTop;
    sound.play('home');
    rig.scene = drift([HOME.x + 34, y + 5, HOME.z + 46], [HOME.x - 14, y + 17, HOME.z + 66], [HOME.x, y - 3, HOME.z - 40], 58, 7.5);
    hud.caption('All seven burn', 'The Mother Lamp', 'Far out, something enormous turns around.', 5);
  }
  neighbours() {
    const { hud, rig, world, journey } = this.game,
      c = Math.cos(GREEN),
      s = Math.sin(GREEN),
      ground = groundHeight(HOME.x + c * 33, HOME.z + s * 33),
      spot = (r, side, up) => [HOME.x + c * r - s * side, ground + up, HOME.z + s * r + c * side];
    this.focus = new THREE.Vector3(...spot(35.5, 0, -0.4));
    world.hearth = 17;
    world.folk.gather((side, out) => spot(33 + out, side, 0), GREEN);
    rig.scene = drift(spot(48, -4.5, 2.2), spot(43.6, 0.8, 1.8), spot(28, 0.5, 3.2), 47, 7);
    const told = journey.warned;
    hud.caption(
      'On the hill, by the door',
      'Everyone is home',
      told === 6
        ? 'Six lamps, and not one wet boot.'
        : told
          ? `${count[told]} came when you called. The rest came running.`
          : 'They came late, and dripping, and they came.',
      4.8,
    );
  }
  whales() {
    const { hud, rig, world, sound } = this.game,
      bones = placeById('grandmother'),
      level = world.sea.level;
    this.focus = new THREE.Vector3(bones.x, level, bones.z);
    world.hearth = 0;
    world.whales.gather(bones.x, bones.z);
    this.portrait = new Portrait(world.scene, bones);
    this.portrait.draw(0);
    sound.play('whale');
    rig.scene = drift([bones.x + 80, level + 6, bones.z - 34], [bones.x + 72, level + 36, bones.z - 2], [bones.x - 4, level + 4, bones.z + 2], 60, 9);
    hud.quiet(); // the first leap needs no words
  }
  why() {
    this.game.hud.caption('Eleven years late', 'They came back for her', 'Grandmother lies just below, and she is not alone any more.', 5.4);
  }
}

/** What Aunt Bask says over the final ledger. */
export function lastWord(journey) {
  const told = clamp(journey.warned, 0, 6);
  if (told === 6 && !journey.lost) return 'Aunt Bask counted six lamps coming up the path and put the big kettle on. Nothing was left behind.';
  if (told === 6) return 'Aunt Bask counted six lamps coming up the path, and put the big kettle on.';
  if (told) return `Aunt Bask counted ${count[told].toLowerCase()} dry coat${told > 1 ? 's' : ''} and lent out every blanket she had.`;
  return 'Aunt Bask lent out every blanket she had, and did not say a word about it.';
}
/** Every keepsake in the tale: what it is called, and whether it came home. */
export const shelf = (journey) => [
  ...WONDERS.map((w) => ({ name: w.keep, kept: journey.places[w.id].kept })),
  { name: "Old Tenement's bell", kept: journey.crabMet },
];
