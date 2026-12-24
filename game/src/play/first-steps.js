// A word in time: each line is said once per journey, and only to someone who has been stuck for `wait` seconds. A guided journey says it at once.
import { LIGHTS } from '../places.js';
import { wrapAngle } from '../kit/random.js';

const LESSONS = [
  {
    id: 'walk',
    wait: 5,
    text: 'W A S D to walk, the mouse to look. Your skiff is just ahead: walk to it and press E.',
    when: (s) => !s.riding && !s.boarded && s.idle,
  },
  { id: 'sail', wait: 4, text: 'Hold W to fill the sail. A and D steer.', hold: 3.5, when: (s) => s.riding && (s.guided || s.idle) },
  { id: 'wind', wait: 4, text: 'You are pointing into the wind. Turn until the gold bar fills.', when: (s) => s.riding && s.stalled },
  {
    id: 'drops',
    wait: 14,
    text: 'The blue drops on the compass are lumens, oil for the lamps. Sail through one.',
    when: (s) => s.riding && s.first && s.short && !s.idle,
  },
  {
    id: 'dry',
    wait: 5,
    text: 'No oil for this lamp yet. Follow the blue drops on the compass, then come back.',
    when: (s) => s.first && s.short && s.toLamp < 45,
  },
  { id: 'brake', wait: 7, text: 'Hold S to slow down, then press E to step off.', when: (s) => s.riding && s.first && !s.short && s.toLamp < 95 },
  {
    id: 'climb',
    wait: 14,
    text: 'Follow the lights round to the striped gate. The stair starts there, the lamp is at the top.',
    when: (s) => !s.riding && s.first && !s.short && s.toLamp < 45 && s.low,
  },
  {
    id: 'glass',
    wait: 25,
    text: 'Hold the right mouse button, or Q, for the spyglass. From high up it finds what the chart does not show.',
    when: (s) => !s.guided && !s.first && !s.leads,
  },
  {
    id: 'ask',
    wait: 80,
    text: 'People still live on the sea floor, and Aunt Bask knows this coast. Any of them can tell you where a lamp stands.',
    when: (s) => !s.guided && !s.first && !s.leads,
  },
  {
    id: 'mark',
    wait: 40,
    text: 'M opens the chart. Choose a mark there and the compass will keep it for you.',
    when: (s) => !s.guided && !s.first && s.leads && !s.marked,
  },
  {
    id: 'sing',
    wait: 1.5,
    text: 'The lights of your course are awake. Run along them: they fill the sail, and a full garland is a lumen.',
    hold: 9,
    when: (s) => s.guided && s.riding && !s.first,
  },
];

export class FirstSteps {
  constructor(hud) {
    this.hud = hud;
    this.stuck = {}; // seconds each lesson has been wanted for
  }
  update(dt, { journey: j, traveller, skiff, target, led, world }) {
    if (this.hud.hintFor > 0) return;
    const { riding, pos } = traveller,
      s = {
        riding,
        guided: j.guided,
        boarded: j.boarded,
        first: j.lit === 0,
        short: j.lumens < j.cost,
        idle: (riding ? skiff.speed : Math.hypot(traveller.vel.x, traveller.vel.z)) < 2,
        stalled: riding && Math.abs(wrapAngle(skiff.heading - world.wind.angle)) > 2.6,
        toLamp: led && target?.kind === 'light' ? Math.hypot(target.x - pos.x, target.z - pos.z) : 1e9,
        low: pos.y - world.lighthouses.list[0].y < 3,
        leads: j.lit >= 6 || LIGHTS.some((l) => j.places[l.id].known && !j.places[l.id].lit), // is there a dark lamp she could make for?
        marked: Boolean(target),
      };
    for (const l of LESSONS) {
      if (j.taught.includes(l.id)) continue;
      this.stuck[l.id] = l.when(s) ? (this.stuck[l.id] ?? 0) + dt : 0;
      if (this.stuck[l.id] < (j.guided ? Math.min(l.wait, 1.5) : l.wait) || !this.stuck[l.id]) continue;
      j.taught.push(l.id);
      this.hud.hint(l.text, l.hold ?? 6.5);
      return;
    }
  }
}
