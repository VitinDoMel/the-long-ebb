// The end of the tale, played once the Mother Lamp burns: evening falls, the neighbours are on the hill, and the whales come back.
import * as THREE from 'three';
import { TIDES } from '../config.js';
import { HOME, WONDERS, placeById } from '../places.js';
import { groundHeight } from '../world/terrain.js';
import { clock } from '../world/atmosphere.js';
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

/** Grandmother drawn in small lights on the water above her bones: spine, ribs and tail. */
export function outline(scene, bones) {
  const f = new Forge(212),
    spine = (t) => [Math.sin(t * 2.6) * 9, -38 + t * 96];
  f.on('glow', () => {
    const light = (x, z, size) => f.ball(size > 0.5 ? '#fff1c0' : '#9ff0e6', x, 0, z, size, size * 0.8, size, 1);
    for (let i = 0; i <= 24; i++) light(...spine(i / 24), 0.72);
    for (let i = 0; i < 9; i++) {
      const [x, z] = spine(0.04 + i * 0.068),
        wide = 16 * Math.sin(0.5 + i * 0.29);
      for (const s of [-1, 1]) for (const k of [0.36, 0.7, 1]) light(x + s * wide * k, z + k * k * 5, 0.46);
    }
    const [x, z] = spine(1);
    for (const s of [-1, 1]) for (let k = 1; k < 5; k++) light(x + s * k * 3.1, z + 2 + k * 1.7, 0.6);
  });
  const group = f.group(false);
  group.position.set(bones.x, TIDES.at(-1) + 0.5, bones.z);
  scene.add(group);
  return group;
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
    ];
    this.length = 26;
    this.update(0);
  }
  /** Returns true once it is over, or the player has seen enough. */
  update(dt) {
    this.time += dt;
    if (this.time < 7) clock.hour = (this.hour + this.wait * smoothstep(0, 1, this.time / 6.5)) % 24;
    if (this.lights) {
      // they rise off the bones and settle on the swell
      const sea = this.game.world.sea,
        k = smoothstep(0, 4, this.time - 13.5);
      this.lights.position.y = lerp(sea.level - 14, sea.level + 0.5 + Math.sin(this.time) * 0.15, k);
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
    if (!this.lights) {
      world.whales.gather(bones.x, bones.z);
      outline(world.scene, bones);
    }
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
    world.folk.gather((side) => spot(33 - Math.abs(side) * 0.5, side, 0), GREEN);
    rig.scene = drift(spot(47, -5, 2.2), spot(41.5, 1.5, 1.7), spot(28, 0, 3.2), 44, 7);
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
    this.lights = outline(world.scene, bones);
    sound.play('whale');
    rig.scene = drift([bones.x + 84, level + 9, bones.z - 40], [bones.x + 74, level + 27, bones.z - 18], [bones.x, level + 3, bones.z + 4], 58, 13);
    hud.caption('Eleven years late', 'They came back for her', 'Grandmother lies just below, and she is not alone any more.', 7);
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
