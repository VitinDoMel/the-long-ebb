// The people still living on the sea floor. Warn them before the tide comes and they walk home to Lantern Head, lamp in hand.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { HOME, placeById } from '../places.js';
import { groundHeight } from '../world/terrain.js';
import { ease, wrapAngle } from '../kit/random.js';

/**
 * at: metres from the place they keep. shows, lamp: the places they put on your chart, and `points` the way there in words.
 * hill: where and how they stand for the homecoming: metres along the row and towards the sea, lamp arm, and how much they bounce.
 */
export const FOLK = [
  {
    id: 'tam',
    hill: { side: -0.7, out: 1.3, turn: 0.1, tall: 1.03, lift: 1.15, swing: 0.3, pace: 6, hop: 0.12 },
    name: 'Tam Oddy',
    trade: 'Lamplighter of Undertown',
    by: 'undertown',
    at: [3.2, -13],
    coat: '#c4473a',
    hat: 'cap',
    skin: '#e0ab84',
    shows: 'minnow',
    warned:
      'The tide? Here? I have only just got the street lit. Well, a lamplighter knows when to walk. Take my spare oil. There is a brass boat asleep in the Gut, south of here.',
    lamp: 'far',
    points: 'Due east of our chapel stands the Far Keeper, the tallest of the six.',
    home: ['Eleven lamps down there, all burning under water. I can see them from the pier.', 'I trimmed yours. It smoked.'],
  },
  {
    id: 'quill',
    hill: { side: -3.7, out: -0.2, turn: -0.35, tall: 0.95, lift: 0.3, swing: 0.1, pace: 1.6 },
    name: 'Sister Quill',
    trade: 'Counter of Pearls',
    by: 'pearls',
    at: [-5, 15],
    coat: '#6d4c86',
    hat: 'hood',
    skin: '#8d5a44',
    shows: 'hourglass',
    warned:
      'Four hundred and six, four hundred and seven... You have made me lose count, so I may as well leave. Go through the coral hourglass on your way: it is the short road.',
    lamp: 'tooth',
    points: "South-east of these beds is Gannet's Tooth, on its rock.",
    home: ['I have started again from one. There is no hurry now.', 'Ninety. Do not speak to me.'],
  },
  {
    id: 'bray',
    hill: { side: 3.1, out: -0.9, turn: 0.05, tall: 1.1, lift: 1.15, swing: 0.02, pace: 1 },
    name: 'Captain Bray',
    trade: 'Waiting for the Minnow',
    by: 'minnow',
    at: [-9, 9],
    coat: '#2b3a63',
    hat: 'peak',
    skin: '#c98a62',
    shows: 'pearls',
    warned: 'She will float again? Then I should be ashore to salute her. Mind the clams to the east, they shut without a word.',
    lamp: 'candle',
    points: 'West of my boat, a little to the north, is Candlewick, dripping like a guttered candle.',
    home: ['She lifted her nose when the water came. I saw it. I did.', 'I saluted. Somebody ought to.'],
  },
  {
    id: 'pell',
    hill: { side: 0.95, out: 0.5, turn: -0.5, tall: 0.98, lift: 0.8, swing: 0.32, pace: 4.4, hop: 0.05 },
    name: 'Pell',
    trade: 'Tuner of the Choir',
    by: 'choir',
    at: [13, -5],
    coat: '#d9a441',
    hat: 'cap',
    skin: '#8d5a44',
    shows: 'kelpwood',
    warned:
      'Hear that flat one? Water will bring it up a half tone. I will listen from the hill. North of The Stilt the kelp has turned to stone: knock on it, it is an E.',
    lamp: 'stilt',
    points: 'And go north-west along the salt road if you want The Stilt, up on its iron legs.',
    home: ['All forty in tune. You only had to add a sea.', 'Listen. That low one is new.'],
  },
  {
    id: 'hob',
    hill: { side: -5, out: 0.7, turn: 0.75, tall: 0.88, lift: 0.45, swing: 0.12, pace: 2.2 },
    name: 'Old Hob',
    trade: 'Carver of Kelpwood',
    by: 'kelpwood',
    at: [9, 6],
    coat: '#5f7f5a',
    hat: 'hood',
    skin: '#e0ab84',
    shows: 'grandmother',
    warned: 'I came for one plank and stayed nine years. Tell the whale I said goodbye: she lies where the roads cross, and she is good shelter.',
    lamp: 'candle',
    points: 'Candlewick is north-east of the trees, by the way, all wax and drips.',
    home: ['Made you a spoon. It floats, I tried it.', 'Now I am making a fork.'],
  },
  {
    id: 'ines',
    hill: { side: 5.2, out: 1.1, turn: 0.5, tall: 1, lift: 1.3, swing: 0.16, pace: 3.2, up: 0.62 },
    name: 'Ines',
    trade: 'Lookout on the Ladder',
    by: 'boats',
    at: [-13, 14],
    coat: '#e0762c',
    hat: 'peak',
    skin: '#c98a62',
    shows: 'undertown',
    warned:
      'I have watched for the water every morning, and it comes from behind me, with you. There is a whole town in the north channel. Go before it goes.',
    lamp: 'far',
    points: 'From up here I see the Far Keeper, north-west, past everything.',
    home: ['I still look every morning. It is still there.', 'A ray went by at breakfast. It looked back.'],
  },
];

function dressed(person, seed) {
  const f = new Forge(seed),
    { coat, skin, hat } = person;
  f.shade = 0.035;
  for (const s of [-1, 1])
    f.beam('#4a3f5e', [s * 0.13, 0.6, 0], [s * 0.14, 0.08, 0], 0.1, 0.1, 6).box('#6b3b33', s * 0.14, 0.05, -0.06, 0.16, 0.1, 0.32);
  f.tube(coat, 0, 0.42, 0, 0.42, 0.23, 1.02, 9)
    .ball(coat, 0, 1.42, 0, 0.25, 0.13, 0.2, 1)
    .tube('#f3e4c4', 0, 0.44, 0, 0.43, 0.415, 0.08, 9)
    .tube('#4a3550', 0, 0.88, 0, 0.335, 0.32, 0.07, 9);
  f.beam(coat, [-0.25, 1.36, 0], [-0.36, 0.98, -0.12], 0.085, 0.08).ball(skin, -0.37, 0.92, -0.14, 0.07);
  f.ball(skin, 0, 1.68, 0, 0.21, 0.23, 0.21, 2).ball(skin, 0, 1.65, -0.21, 0.04, 0.04, 0.045, 0).tube('#f3e4c4', 0, 1.42, 0, 0.19, 0.16, 0.09, 9);
  for (const s of [-1, 1]) f.ball('#2a1d2e', s * 0.085, 1.71, -0.19, 0.026, 0.038, 0.018, 1);
  if (hat === 'hood') f.ball(coat, 0, 1.73, 0.06, 0.265, 0.27, 0.24, 1).tube(coat, 0, 1.88, 0.08, 0.17, 0.02, 0.26, 7, 0.35);
  else
    f.ball('#efe6d8', 0, 1.71, 0.06, 0.215, 0.2, 0.2, 1)
      .tube(coat, 0, 1.79, 0.01, 0.25, 0.2, 0.15, 10)
      .box(hat === 'peak' ? '#2a1d2e' : coat, 0, 1.8, -0.25, 0.34, 0.035, 0.2);
  return f.group();
}
/** The raised arm, with the lamp they all carry. */
function lampArm(person) {
  const f = new Forge(171);
  f.shade = 0.035;
  f.beam(person.coat, [0, 0, 0], [0.13, 0.1, -0.42], 0.085, 0.075)
    .ball(person.skin, 0.14, 0.11, -0.47, 0.07)
    .beam('#2c3350', [0.14, 0.09, -0.47], [0.14, -0.06, -0.5], 0.02)
    .tube('#2c3350', 0.14, -0.13, -0.5, 0.11, 0.03, 0.08, 7)
    .tube('#2c3350', 0.14, -0.4, -0.5, 0.1, 0.1, 0.04, 7);
  f.on('glow', () => f.tube('#ffcf7a', 0.14, -0.36, -0.5, 0.075, 0.075, 0.23, 7));
  return f.group();
}

export class Wayfarers {
  constructor(scene) {
    this.list = FOLK.map((person, i) => {
      const p = placeById(person.by),
        x = p.x + person.at[0],
        z = p.z + person.at[1],
        bearing = 3.75 + i * 0.34;
      const root = new THREE.Group(),
        arm = lampArm(person);
      arm.position.set(0.25, 1.34, 0);
      const body = new THREE.Group();
      body.add(dressed(person, 160 + i), arm);
      root.add(body);
      scene.add(root);
      return {
        ...person,
        root,
        body,
        arm,
        camp: { x, z },
        porch: { x: HOME.x + Math.cos(bearing) * 24, z: HOME.z + Math.sin(bearing) * 24 },
        away: true,
        turn: i,
      };
    });
    for (const one of this.list) this.stand(one, one.camp);
  }
  stand(one, spot) {
    one.root.position.set(spot.x, groundHeight(spot.x, spot.z), spot.z);
    one.away = spot === one.camp;
  }
  /** All of them out on the grass, each in their own way. `spot(side, out)` gives [x, y, z]; `bearing` is where the sea is. */
  gather(spot, bearing) {
    this.waving = true;
    for (const one of this.list) {
      const { side, out, turn, up = 0 } = one.hill,
        [x, , z] = spot(side, out);
      this.stand(one, { x, z });
      one.turn = bearing + turn;
      if (!up) continue;
      const crate = new Forge(172)
        .box('#9a6a48', 0, up / 2, 0, 0.95, up, 0.95)
        .box('#6b4a3a', 0, up * 0.5, 0, 1, 0.1, 1)
        .group();
      crate.position.copy(one.root.position);
      crate.rotation.y = 0.4;
      one.root.parent.add(crate);
      one.root.position.y += up;
    }
  }
  /** Whoever is close enough to talk to. */
  near(p) {
    return this.list.find((one) => one.root.position.distanceTo(p) < 3.6);
  }
  /** People a sea at `level` would reach who have not been told. */
  unwarned(journey, level) {
    return this.list.filter((one) => !journey.folk[one.id] && level > one.root.position.y + 0.6);
  }
  /** They leave for home once your back is turned; the unwarned leave when the water is at the door. Returns who got wet. */
  update(dt, time, pos, journey, level) {
    const wet = [];
    for (const one of this.list) {
      const at = one.root.position,
        far = Math.hypot(pos.x - at.x, pos.z - at.z);
      if (one.away && !journey.folk[one.id] && level > at.y + 0.6) {
        journey.folk[one.id] = 'wet';
        wet.push(one);
      }
      if (one.away && journey.folk[one.id] && (far > 110 || level > at.y + 0.6)) this.stand(one, one.porch);
      one.root.visible = far < 420;
      if (!one.root.visible) continue;
      if (far < 26 && !this.waving) one.turn += wrapAngle(Math.atan2(pos.z - at.z, pos.x - at.x) - one.turn) * (1 - Math.exp(-4 * dt));
      one.root.rotation.y = -one.turn - Math.PI / 2;
      const { tall, lift, swing, pace, hop = 0 } = one.hill;
      one.root.scale.set(tall, tall * (1 + Math.sin(time * 1.7 + at.x) * 0.008), tall);
      one.body.position.y = this.waving ? Math.abs(Math.sin(time * pace * 0.5)) * hop : 0;
      const arm = this.waving ? lift + Math.sin(time * pace) * swing : far < 26 && far > 5 ? 0.75 + Math.sin(time * 5) * 0.28 : 0.1;
      one.arm.rotation.x = ease(one.arm.rotation.x, arm, 6, dt);
    }
    return wet;
  }
}
