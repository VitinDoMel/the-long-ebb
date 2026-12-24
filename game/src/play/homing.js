// How the skiff comes to a whistle: round what stands in its way, never through it, to the nearest place it can lie.
import { groundHeight } from '../world/terrain.js';
import { floorAt, pushOut } from './solids.js';
import { pushShapes } from './shapes.js';
import { wrapAngle } from '../kit/random.js';

const CELL = 2,
  FAR = 240, // beyond this it is a speck: it may come up from nearer by, but only from where nobody is looking
  MOST = 30000, // squares looked at before settling for the best so far
  GULP = 300; // and how many of them in one frame
const out = { x: 0, z: 0 };
const key = (i, j) => (i + 4096) * 8192 + j + 4096;
const at = (k) => [(Math.floor(k / 8192) - 4096) * CELL, ((k % 8192) - 4096) * CELL];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Smallest first. */
class Heap {
  list = [];
  push(cost, k) {
    const { list } = this;
    let i = list.push([cost, k]) - 1;
    for (let p; i > 0 && list[(p = (i - 1) >> 1)][0] > list[i][0]; i = p) [list[p], list[i]] = [list[i], list[p]];
  }
  pop() {
    const { list } = this,
      top = list[0],
      last = list.pop();
    if (!list.length) return top;
    list[0] = last;
    for (let i = 0; ;) {
      const l = i * 2 + 1;
      let m = i;
      if (l < list.length && list[l][0] < list[m][0]) m = l;
      if (l + 1 < list.length && list[l + 1][0] < list[m][0]) m = l + 1;
      if (m === i) return top;
      [list[m], list[i]] = [list[i], list[m]];
      i = m;
    }
  }
}

export class Homing {
  /** who: { x, y, z } of Oona; company: people and boxes to keep clear of; eye: { x, y, z, yaw } */
  constructor(who, company, eye, sea) {
    Object.assign(this, { who: { ...who }, company, eye, sea, open: new Map() });
  }
  /** Where the keel would be. */
  keel(x, z) {
    return Math.max(floorAt(x, z, groundHeight(x, z), 0.9), this.sea.level - 0.42);
  }
  /** Is there room for the hull? The same walls that stop it under sail, felt a little wider. */
  clear(x, z, r = 1.7) {
    const y = this.keel(x, z);
    if (Math.hypot(x - this.who.x, z - this.who.z) < 3.2 && Math.abs(y - this.who.y) < 5) return false;
    if (this.company.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2 && Math.abs(c.y - y) < 4)) return false;
    return !pushOut({ x, z }, r - 0.2, y, y + 2, out) && !pushShapes({ x, y, z }, r, [1.7], out);
  }
  free(k) {
    if (!this.open.has(k)) this.open.set(k, this.clear(...at(k)));
    return this.open.get(k);
  }
  /** Nothing in the way on the straight line, nor a drop. */
  straight(a, b, r = 1.5) {
    const n = Math.ceil(flat(a, b) / 0.7);
    let y = this.keel(a.x, a.z);
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n,
        next = this.keel(x, z);
      if (Math.abs(next - y) > 0.75 || !this.clear(x, z, r)) return false;
      y = next;
    }
    return true;
  }
  /** Spread from the given squares until `enough`, a gulp at a time; gives the way back from there, or from the square that `rate` likes best. */
  *spread(from, rate, enough, toward = null) {
    const heap = new Heap(),
      cost = new Map(),
      back = new Map(),
      done = new Set();
    let best = null,
      least = Infinity;
    for (const k of from) {
      cost.set(k, 0);
      heap.push(0, k);
    }
    while (heap.list.length && done.size < MOST) {
      const [, k] = heap.pop();
      if (done.has(k)) continue;
      done.add(k);
      if (done.size % GULP === 0) yield;
      const [x, z] = at(k),
        y = this.keel(x, z),
        score = rate(x, y, z);
      if (score < least) {
        least = score;
        best = k;
      }
      if (enough(score)) break;
      const i = x / CELL,
        j = z / CELL;
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++) {
          const n = key(i + u, j + v);
          if ((!u && !v) || done.has(n) || !this.free(n) || (u && v && !(this.free(key(i + u, j)) && this.free(key(i, j + v))))) continue;
          const d = Math.hypot(u, v) * CELL,
            [nx, nz] = at(n),
            climb = Math.abs(this.keel(nx, nz) - y) / d;
          if (climb > 0.8) continue;
          const c = cost.get(k) + d * (1 + climb * climb * 5);
          if (c >= (cost.get(n) ?? Infinity)) continue;
          cost.set(n, c);
          back.set(n, k);
          heap.push(c + (toward ? 1.5 * Math.hypot(nx - toward.x, nz - toward.z) : 0), n);
        }
    }
    const way = [];
    for (let k = best; k !== undefined && k !== null; k = back.get(k)) way.push(at(k));
    return { way: way.map(([x, z]) => ({ x, z })), score: least, done };
  }
  /** How good a berth is: beside her, in view and level first; then whatever is nearest. Under 10 is one she can simply walk to. */
  berth = (x, y, z) => {
    const { who, eye } = this,
      d = Math.hypot(x - who.x, z - who.z),
      up = Math.abs(y - who.y),
      steep = y > who.y ? 4 : 1.6, // down to it she can always get, up a rock face she cannot
      ahead = Math.cos(Math.atan2(z - who.z, x - who.x) - eye.yaw);
    return (
      Math.abs(d - 5) +
      (up > 2 ? up * steep : 0) +
      (d < 9 ? (1 - ahead) * 2.2 : 5) +
      (up <= 2 && this.stepped(x, z) ? 12 : 0) +
      (this.tilted(x, z) ? 6 : 0)
    );
  };
  /** Would it slide from where it lies? */
  tilted(x, z) {
    const high = [0, 1, 2, 3].map((k) => this.keel(x + Math.cos(k * 1.57) * 1.8, z + Math.sin(k * 1.57) * 1.8));
    return Math.max(...high) - Math.min(...high) > 1.6;
  }
  /** Is there a step she could not walk up between here and her? */
  stepped(x, z) {
    const { who } = this,
      n = Math.ceil(Math.hypot(x - who.x, z - who.z) / 0.8);
    let last = this.keel(x, z);
    for (let i = 1; i <= n; i++) {
      const y = this.keel(x + ((who.x - x) * i) / n, z + ((who.z - z) * i) / n);
      if (Math.abs(y - last) > 1.1) return true;
      last = y;
    }
    return false;
  }
  unseen(x, y, z) {
    const { eye } = this;
    if (Math.abs(wrapAngle(Math.atan2(z - eye.z, x - eye.x) - eye.yaw)) > 1.05) return true;
    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      if (groundHeight(eye.x + (x - eye.x) * t, eye.z + (z - eye.z) * t) > eye.y + (y + 7 - eye.y) * t) return true;
    }
    return false;
  }
  /** The squares a boat lying at p can reach at once. */
  around(p, wide = 2) {
    const i = Math.round(p.x / CELL),
      j = Math.round(p.z / CELL),
      list = [];
    for (let u = -wide; u <= wide; u++)
      for (let v = -wide; v <= wide; v++) {
        const k = key(i + u, j + v),
          [x, z] = at(k);
        if (this.free(k) && this.straight(p, { x, z }, 1)) list.push(k);
      }
    return list;
  }
  /** The way for a skiff lying at `p`: { points, score }, or null if there is no water or floor for it anywhere near. Yields between gulps. */
  *plan(p) {
    const start = flat(p, this.who) < FAR || !this.unseen(p.x, p.y, p.z) ? this.around(p) : [];
    if (start.length) {
      const { way, score } = yield* this.spread(start, this.berth, (s) => s < 2.2, this.who);
      return { points: this.ease([{ x: p.x, z: p.z }, ...way.reverse()]), score };
    }
    // out of sight and far away: it comes up from behind her, or from behind a hill, but still by a way that is open
    const tried = new Set(),
      i = Math.round(this.who.x / CELL),
      j = Math.round(this.who.z / CELL),
      list = [];
    for (let u = -24; u <= 24; u++)
      for (let v = -24; v <= 24; v++) {
        const k = key(i + u, j + v),
          [x, z] = at(k);
        list.push([this.berth(x, this.keel(x, z), z), k]);
      }
    list.sort((a, b) => a[0] - b[0]);
    for (const [score, k] of list) {
      if (tried.has(k) || !this.free(k)) continue;
      const rate = (x, y, z) => {
        const d = Math.hypot(x - this.who.x, z - this.who.z);
        return Math.max(0, 46 - d) + (this.unseen(x, y, z) ? 0 : 30);
      };
      const { way, score: left, done } = yield* this.spread([k], rate, (s) => s === 0);
      if (left < 34 && way.length > 6) return { points: this.ease(way), score, moved: true };
      if (done.size > 3000) return { points: this.ease(way), score, moved: true };
      for (const q of done) tried.add(q); // a closed yard: look outside it
    }
    return null;
  }
  /** Pull the way taut, then round its corners wherever there is room to. */
  ease(way) {
    const taut = [way[0]];
    for (let i = 0; i < way.length - 1;) {
      let j = Math.min(way.length - 1, i + 24);
      while (j > i + 1 && !this.straight(way[i], way[j])) j--;
      taut.push(way[j]);
      i = j;
    }
    let line = taut;
    for (let pass = 0; pass < 2; pass++) {
      const next = [line[0]];
      for (let i = 1; i < line.length - 1; i++) {
        const cut = (a, b) => ({ x: b.x + (a.x - b.x) * 0.3, z: b.z + (a.z - b.z) * 0.3 }),
          p = cut(line[i - 1], line[i]),
          q = cut(line[i + 1], line[i]);
        if (this.straight(p, q)) next.push(p, q);
        else next.push(line[i]);
      }
      next.push(line.at(-1));
      line = next;
    }
    return line;
  }
}
