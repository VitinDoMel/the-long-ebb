// The tale so far: which lamps burn, which keepsakes are carried or lost, how high the tide has come, and what to do next.
import { LIGHTS, WONDERS, PLACES, HOME } from '../places.js';
import { LAMP_COST, TIDES } from '../config.js';
import { groundHeight } from '../world/terrain.js';

const KEY = 'the-long-ebb/1';

export class Journey {
  constructor() {
    this.places = Object.fromEntries(
      PLACES.map((p) => [p.id, { known: p.kind !== 'wonder', found: p.id === 'home', lit: false, kept: false, lost: false }]),
    );
    this.lumens = 0;
    this.gathered = 0;
    this.shaken = 0; // lumens the lights of the course have given since the last lamp
    this.time = 0;
    this.gifts = new Set();
    this.crabMet = false;
    this.said = {}; // how many times each person has been listened to
    this.done = false;
    this.guided = true; // lights to every lamp; otherwise only to the first
    this.boarded = false;
    this.taught = [];
    this.bellsMet = false;
    this.peals = []; // the tides at which all seven moon bells were rung in one flight
    this.folk = {}; // who has been spoken to: 'warned' in time, or 'wet'
  }
  get lit() {
    return LIGHTS.filter((l) => this.places[l.id].lit).length;
  }
  get kept() {
    return WONDERS.filter((w) => this.places[w.id].kept).length + (this.crabMet ? 1 : 0);
  }
  get lost() {
    return WONDERS.filter((w) => this.places[w.id].lost).length;
  }
  get warned() {
    return Object.values(this.folk).filter((how) => how === 'warned').length;
  }
  get step() {
    return this.done ? 7 : this.lit;
  }
  get cost() {
    return LAMP_COST[Math.min(this.lit, LAMP_COST.length - 1)];
  }
  get nextTide() {
    return TIDES[Math.min(TIDES.length - 1, this.step + 1)];
  }
  /** The nearest dark lamp, or home once all six burn. */
  nextLamp(pos) {
    const dark = LIGHTS.filter((l) => !this.places[l.id].lit);
    if (!dark.length) return HOME;
    if (this.lit === 0) return LIGHTS[0];
    return dark.reduce((a, b) => (Math.hypot(a.x - pos.x, a.z - pos.z) < Math.hypot(b.x - pos.x, b.z - pos.z) ? a : b));
  }
  canLight(place) {
    const s = this.places[place.id];
    return !s.lit && this.lumens >= this.cost && (place !== HOME || this.lit === 6);
  }
  light(place) {
    this.lumens -= this.cost;
    this.shaken = 0;
    this.places[place.id].lit = true;
    if (place === HOME) this.done = true;
    this.save();
  }
  keep(place) {
    this.places[place.id].kept = true;
    if (place.gift !== 'tale') this.gifts.add(place.gift);
    this.save();
  }
  /** Wonders the sea has just closed over, their keepsakes unclaimed. */
  drown(level) {
    const gone = [];
    for (const w of WONDERS) {
      const s = this.places[w.id];
      if (w.deep && !s.kept && !s.lost && level > groundHeight(w.x, w.z) + 5) {
        s.lost = true;
        gone.push(w);
      }
    }
    return gone;
  }
  atRisk() {
    return WONDERS.filter((w) => w.deep && !this.places[w.id].kept && !this.places[w.id].lost && this.nextTide > groundHeight(w.x, w.z) + 5);
  }
  task(pos, target) {
    const cost = this.cost;
    if (this.done) return { title: 'The sea is home', text: 'Sail where you like. Every road is water now.' };
    if (this.lit === 6)
      return this.lumens < cost
        ? { title: 'The Mother Lamp', text: `Gather ${cost - this.lumens} more lumens, then sail home to Lantern Head` }
        : { title: 'The Mother Lamp', text: 'Sail home to Lantern Head and light it' };
    const aim = target && target.kind === 'light' && !this.places[target.id].lit ? target : this.nextLamp(pos);
    if (this.lumens < cost)
      return {
        title: `Wake ${aim.name}`,
        text: `Gather ${cost - this.lumens} more lumen${cost - this.lumens > 1 ? 's' : ''}: the blue drops on the compass`,
      };
    return {
      title: `Wake ${aim.name}`,
      text: this.guided || !this.lit ? 'Follow the lights, climb the stair, light the lamp' : 'Find the tower, climb the stair, light the lamp',
    };
  }
  save(extra) {
    if (extra) this.extra = extra();
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          places: this.places,
          lumens: this.lumens,
          gathered: this.gathered,
          shaken: this.shaken,
          time: this.time,
          gifts: [...this.gifts],
          crabMet: this.crabMet,
          bellsMet: this.bellsMet,
          peals: this.peals,
          said: this.said,
          done: this.done,
          boarded: this.boarded,
          guided: this.guided,
          taught: this.taught,
          folk: this.folk,
          extra: this.extra,
        }),
      );
    } catch {
      /* private window: play on without saving */
    }
  }
  static saved() {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  }
  static forget() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing kept */
    }
  }
  restore(s) {
    Object.assign(this, { ...s, places: { ...this.places, ...s.places }, gifts: new Set(s.gifts) });
  }
}
