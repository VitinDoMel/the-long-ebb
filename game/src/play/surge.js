// The sea is impatient. Now and then it draws back, a bell tolls, the sky turns, and then it comes in far higher than the tide.
// High ground is safe, and so is a boat with someone in it. Anything else is swept: oil from the purse, a skiff from its mooring.
import { clamp, smoothstep } from '../kit/random.js';

const HEIGHT = [0, 14, 14, 14, 14, 13, 7], // metres above the tide, by lamps lit
  FIRST = 75,
  CALM = 165,
  WARN = 17,
  RISE = 7,
  STAY = 6,
  FALL = 10,
  ADRIFT = 100; // after so long it has run aground somewhere, and answers the whistle again

export class Surge {
  constructor() {
    this.wait = FIRST;
    this.clock = -1; // seconds since the water began to draw back, or -1
    this.swept = false;
  }
  get omen() {
    return this.clock < 0 ? 0 : smoothstep(0, 4, this.clock) * (1 - smoothstep(WARN + RISE + STAY, WARN + RISE + STAY + FALL, this.clock));
  }
  /** Where the crest of this surge, or of the next one, will stand. */
  crest(game) {
    return game.world.sea.tide + HEIGHT[clamp(game.journey.lit, 0, 6)];
  }
  begin(game) {
    this.clock = 0;
    this.tolled = 0;
    this.swept = this.took = false;
    const low = (game.traveller.riding ? 1e9 : game.traveller.pos.y) < this.crest(game),
      boat = !game.traveller.riding && game.skiff.pos.y < this.crest(game);
    game.hud.banner(
      'The water is drawing back',
      'A surge is coming',
      low ? 'You are standing where it will stand. Climb, or get aboard.' : boat ? 'The skiff is lying low.' : 'Stay high until it has passed.',
      6,
    );
  }
  update(dt, game) {
    const { sea } = game.world,
      j = game.journey;
    if (game.skiff.adrift && (this.loose -= dt) <= 0) game.skiff.adrift = false;
    if (this.clock < 0) {
      sea.swell = 0;
      if (j.lit && !j.done && !sea.rising && (this.wait -= dt) <= 0) this.begin(game);
      return;
    }
    this.clock += dt;
    const t = this.clock,
      high = HEIGHT[clamp(j.lit, 0, 6)];
    if (t < WARN && t > this.tolled * 4) {
      this.tolled++;
      game.sound.bell(98, 0.3);
    }
    sea.swell =
      t < WARN
        ? -3.5 * smoothstep(0, 6, t)
        : t < WARN + RISE + STAY
          ? -3.5 + (high + 3.5) * smoothstep(WARN, WARN + RISE, t)
          : high * (1 - smoothstep(WARN + RISE + STAY, WARN + RISE + STAY + FALL, t));
    if (t > WARN && t < WARN + RISE + STAY) this.sweep(dt, game);
    if (t < WARN + RISE + STAY + FALL && !j.done) return;
    this.clock = -1;
    this.wait = CALM;
    sea.swell = 0;
  }
  sweep(dt, game) {
    const { traveller: t, skiff: s, journey: j, world: w } = game;
    if (!t.riding && !t.gliding && !this.took && w.sea.surface(t.pos.x, t.pos.z) > t.pos.y + 1.2) {
      this.took = true;
      const gone = w.lumens.spill(Math.min(2, j.lumens), t.pos);
      j.lumens -= gone;
      game.sound.play('splash');
      game.sound.play('lost');
      game.rig.shake = 1;
      game.hud.banner(
        'Caught by the surge',
        gone ? `${gone} lumen${gone > 1 ? 's' : ''} washed away` : 'Soaked through',
        gone ? 'They will be lying where you first found them.' : '',
        4,
      );
    }
    if (t.riding || game.calling || w.sea.surface(s.pos.x, s.pos.z) < s.pos.y + 0.3) return;
    if (!this.swept) {
      this.swept = true;
      s.adrift = true;
      this.loose = ADRIFT;
      game.hud.banner('The skiff is adrift', 'It has slipped its mooring', 'It will not hear the whistle for a while. Look for its sail.', 4.5);
    }
    // it runs before the wind, well away but never off the chart
    s.vel.x += w.wind.dir.x * 26 * dt;
    s.vel.z += w.wind.dir.y * 26 * dt;
    s.vel.clampLength(0, 15);
  }
}
