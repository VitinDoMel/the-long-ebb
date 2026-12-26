// The tale so far: which lamps burn, which keepsakes are carried or lost, how high the tide has come, and what to do next.
import { LIGHTS, WONDERS, PLACES, HOME } from '../places.js';
import { LAMP_COST, TIDES } from '../config.js';
import { groundHeight } from '../world/terrain.js';

const KEY = 'the-long-ebb/1';

/** The tide that closes over a wonder; the Marigold's deck stays dry. */
const drowned = (w) => w.under ?? (w.up ? 1e9 : groundHeight(w.x, w.z) + 5);

export class Journey {
  constructor() {
    this.places = Object.fromEntries(
      PLACES.map((p) => [
        p.id,
        { known: p.id === 'home' || p.id === 'penny', found: p.id === 'home', lit: false, oiled: false, kept: false, lost: false },
      ]),
    );
    this.guided = false; // lights to every lamp, and everything explained: asked for on the title page
    this.hold = null; // the tide at which the skiff was last loaded with something from the deep
    this.lumens = 0;
    this.gathered = 0;
    this.shaken = 0; // lumens the lights of the course have given since the last lamp
    this.time = 0;
    this.gifts = new Set();
    this.crabMet = false;
    this.said = {}; // how many times each person has been listened to
    this.done = false;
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
  /** Is there oil enough to pour into this lamp? */
  canPour(place) {
    const s = this.places[place.id];
    return !s.lit && !s.oiled && this.lumens >= this.cost && (place !== HOME || this.lit === 6);
  }
  pour(place) {
    this.lumens -= this.cost;
    this.places[place.id].oiled = true;
    this.save();
  }
  light(place) {
    this.shaken = 0;
    this.places[place.id].lit = true;
    if (place === HOME) this.done = true;
    this.save();
  }
  keep(place) {
    this.places[place.id].kept = true;
    if (place.deep) this.hold = this.step;
    if (place.gift !== 'tale') this.gifts.add(place.gift);
    this.save();
  }
  /** The skiff carries one thing from the deep to a tide: the choice of which is the player's. */
  get laden() {
    return this.hold === this.step && !this.done;
  }
  /** Wonders the sea has just closed over, their keepsakes unclaimed. */
  drown(level) {
    const gone = WONDERS.filter((w) => !this.places[w.id].kept && !this.places[w.id].lost && level > drowned(w));
    for (const w of gone) this.places[w.id].lost = true;
    return gone;
  }
  atRisk() {
    return WONDERS.filter((w) => !this.places[w.id].kept && !this.places[w.id].lost && this.nextTide > drowned(w));
  }
  /** What the card in the corner says. Out exploring it never says where: only what is still wanting. */
  task(pos, target) {
    const cost = this.cost,
      short = cost - this.lumens;
    if (this.done) return { title: 'The sea is home', text: 'Sail where you like. Every road is water now.' };
    if (this.lit === 6)
      return short > 0
        ? { title: 'The Mother Lamp', text: `Gather ${short} more lumens, then sail home to Lantern Head` }
        : { title: 'The Mother Lamp', text: 'Sail home to Lantern Head and light it' };
    const oiled = LIGHTS.find((l) => this.places[l.id].oiled && !this.places[l.id].lit);
    if (oiled) return { title: oiled.name, text: 'It has its oil, and still it will not burn. See what stops it.' };
    if (target?.kind === 'wonder' && !this.places[target.id].kept && !this.places[target.id].lost) {
      const risk = this.atRisk().includes(target);
      return {
        title: `Make for ${target.name}`,
        text: risk ? 'Take its keepsake before the next tide covers it' : 'Its keepsake is still there for the taking',
        race: risk ? 'Get there first' : '',
      };
    }
    const oil = `Gather ${short} more lumen${short > 1 ? 's' : ''}: the blue drops on the compass`;
    if (this.guided || !this.lit) {
      const aim = target && target.kind === 'light' && !this.places[target.id].lit ? target : this.nextLamp(pos);
      return { title: `Wake ${aim.name}`, text: short > 0 ? oil : 'Follow the lights, climb the stair, light the lamp' };
    }
    const seen = LIGHTS.filter((l) => this.places[l.id].known && !this.places[l.id].lit),
      dark = 6 - this.lit;
    if (seen.includes(target))
      return {
        title: `Make for ${target.name}`,
        text: short > 0 ? oil : 'Marked on your chart, the road is yours to find. Climb the stair, light the lamp',
      };
    return {
      title: `${dark} lamp${dark > 1 ? 's' : ''} still dark`,
      text:
        (seen.length
          ? `On your chart: ${seen.map((l) => l.name).join(', ')}.`
          : 'None of them is on your chart. High ground sees far, and those who live down here know the way.') +
        (short > 0 ? ` You need ${short} more lumen${short > 1 ? 's' : ''}.` : ''),
    };
  }
  save(extra) {
    if (extra) this.extra = extra();
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          places: this.places,
          guided: this.guided,
          hold: this.hold,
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
