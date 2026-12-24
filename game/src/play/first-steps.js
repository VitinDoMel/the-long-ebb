// Teaches the first voyage one thing at a time, and only when it is needed. Each line is said once per journey.
import { wrapAngle } from '../kit/random.js';

const LESSONS = [
  { id: 'walk', text: 'W A S D to walk, the mouse to look. Your skiff is just ahead: walk to it and press E.', when: (s) => !s.riding && !s.boarded },
  { id: 'sail', text: 'Hold W to fill the sail. A and D steer.', hold: 3.5, when: (s) => s.riding },
  { id: 'wind', text: 'You are pointing into the wind. Turn until the gold bar fills.', when: (s) => s.riding && s.stalled > 2.5 },
  {
    id: 'drops',
    text: 'The blue drops on the compass are lumens, oil for the lamps. Sail through one.',
    when: (s) => s.riding && s.first && s.short && s.sailing > 3,
  },
  {
    id: 'dry',
    text: 'No oil for this lamp yet. Follow the blue drops on the compass, then come back.',
    when: (s) => s.first && s.short && s.toLamp < 45,
  },
  { id: 'brake', text: 'Hold S to slow down, then press E to step off.', when: (s) => s.riding && s.first && !s.short && s.toLamp < 95 },
  {
    id: 'climb',
    text: 'Follow the lights round to the striped gate. The stair starts there, the lamp is at the top.',
    when: (s) => !s.riding && s.first && !s.short && s.toLamp < 45,
  },
  {
    id: 'sing',
    text: 'A lamp burns, and the lights of your course have woken too. Run along them: they fill the sail, and a long run shakes oil loose.',
    hold: 9,
    when: (s) => s.riding && !s.first && s.sailing > 1.5,
  },
];

export class FirstSteps {
  constructor(hud) {
    this.hud = hud;
    this.stalled = 0;
    this.sailing = 0;
  }
  update(dt, journey, traveller, skiff, target, wind) {
    const riding = traveller.riding,
      p = traveller.pos;
    this.sailing = riding ? this.sailing + dt : 0;
    this.stalled = riding && Math.abs(wrapAngle(skiff.heading - wind.angle)) > 2.6 ? this.stalled + dt : 0;
    if (this.hud.hintFor > 0) return;
    const s = {
      riding,
      boarded: journey.boarded,
      first: journey.lit === 0,
      short: journey.lumens < journey.cost,
      stalled: this.stalled,
      sailing: this.sailing,
      toLamp: target?.kind === 'light' ? Math.hypot(target.x - p.x, target.z - p.z) : 1e9,
    };
    const next = LESSONS.find((l) => !journey.taught.includes(l.id) && l.when(s));
    if (next) {
      journey.taught.push(next.id);
      this.hud.hint(next.text, next.hold ?? 6.5);
    }
  }
}
