// Smooth floors to stand on besides the ground: posts, blocks, ramps and winding stairs. What stops a body is what is drawn (shapes.js);
// the walls here are only rough outlines, for planning a course, keeping the eye out of houses, and keeping a mast from under a ramp.
import { groundHeight } from '../world/terrain.js';
import { clamp } from '../kit/random.js';

const TAU = Math.PI * 2,
  CELL = 60;
const grid = new Map();
const key = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

function file(solid, reach) {
  for (let i = Math.floor((solid.x - reach) / CELL); i <= Math.floor((solid.x + reach) / CELL); i++)
    for (let j = Math.floor((solid.z - reach) / CELL); j <= Math.floor((solid.z + reach) / CELL); j++) {
      const k = `${i},${j}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(solid);
    }
  return solid;
}
/** An upright post. `top` can be stood on. */
export const addPost = (x, z, r, base, top) => file({ kind: 'post', x, z, r, base, top }, r + 2);
/** A turned block, optionally sloping along its own z from `top` (at -d/2) to `top2` (at +d/2). With `rail`, whoever walks on it is kept on it. */
export const addBlock = (x, z, w, d, turn, base, top, top2 = top, rail = false) =>
  file({ kind: 'block', x, z, w, d, sin: Math.sin(turn), cos: Math.cos(turn), base, top, top2, rail }, Math.hypot(w, d) / 2 + 2);
/** A stair winding up around a post: starts at angle `a0`, climbs `pitch` per turn up to `top`. */
export const addStair = (x, z, inner, outer, base, top, pitch, a0) => file({ kind: 'stair', x, z, inner, outer, base, top, pitch, a0 }, outer + 2);

/** A round gallery with a gap (from angle g0, sweeping gw) where the stair comes up through it. Never blocks from below. */
export const addDeck = (x, z, r, top, g0, gw) => file({ kind: 'deck', x, z, r, top, base: 1e9, g0, gw }, r + 2);

const local = (s, x, z) => {
  const dx = x - s.x,
    dz = z - s.z;
  return [dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos];
};

/** The highest thing under a foot at (x, z) that is no higher than y + step. */
export function floorAt(x, z, y, step) {
  let best = groundHeight(x, z);
  const list = grid.get(key(x, z));
  if (!list) return best;
  const limit = y + step;
  for (const s of list) {
    let top = -1e9;
    const dx = x - s.x,
      dz = z - s.z;
    if (s.kind === 'post') {
      if (dx * dx + dz * dz < s.r * s.r) top = s.top;
    } else if (s.kind === 'block') {
      const [lx, lz] = local(s, x, z);
      if (Math.abs(lx) < s.w / 2 && Math.abs(lz) < s.d / 2) top = s.top + (s.top2 - s.top) * (lz / s.d + 0.5);
    } else if (s.kind === 'deck') {
      let a = (Math.atan2(dz, dx) - s.g0) / TAU;
      a -= Math.floor(a);
      if (dx * dx + dz * dz < s.r * s.r && a * TAU > s.gw) top = s.top;
    } else {
      const r = Math.hypot(dx, dz);
      if (r > s.inner - 0.3 && r < s.outer) {
        let turn = (Math.atan2(dz, dx) - s.a0) / TAU;
        turn -= Math.floor(turn);
        const k = Math.floor((limit - s.base) / s.pitch - turn),
          h = s.base + (k + turn) * s.pitch;
        if (h >= s.base - 0.01 && h <= s.top + 0.05) top = h;
      }
    }
    if (top <= limit && top > best) best = top;
  }
  return best;
}

/** Push a round body out of any outline it is inside: true if it touched one, and `out` gets the correction. `ramps`: true for only those and stairs, as a hull meets them, false for all but those. */
export function pushOut(pos, radius, foot, head, out, ramps = null) {
  out.x = 0;
  out.z = 0;
  const list = grid.get(key(pos.x, pos.z));
  if (!list) return false;
  let hit = false;
  for (const s of list) {
    if (s.kind === 'deck') continue;
    if (s.kind === 'stair') {
      // steps are for feet: a hull is kept off the whole flight
      const d = Math.hypot(pos.x + out.x - s.x, pos.z + out.z - s.z),
        need = s.outer + radius;
      if (ramps !== true || d >= need || d < 1e-4 || foot > s.top || head < s.base) continue;
      out.x += ((pos.x + out.x - s.x) / d) * (need - d);
      out.z += ((pos.z + out.z - s.z) / d) * (need - d);
      hit = true;
      continue;
    }
    if (head < s.base || (ramps !== null && ramps !== (s.top2 !== undefined && s.top2 !== s.top))) continue;
    const dx = pos.x + out.x - s.x,
      dz = pos.z + out.z - s.z;
    if (s.kind === 'post') {
      if (foot > s.top - 0.5) continue;
      const d = Math.hypot(dx, dz),
        need = s.r + radius;
      if (d < need && d > 1e-4) {
        out.x += (dx / d) * (need - d);
        out.z += (dz / d) * (need - d);
        hit = true;
      }
      continue;
    }
    const lx = dx * s.cos - dz * s.sin,
      lz = dx * s.sin + dz * s.cos;
    const top = s.top + (s.top2 - s.top) * clamp(lz / s.d + 0.5, 0, 1);
    if (foot > top - 0.6) {
      const over = Math.abs(lx) - (s.w / 2 - radius);
      // the railing: from a stride above the ground up, and a jump clears it
      if (s.rail && over > 0 && over < radius + 0.3 && Math.abs(lz) < s.d / 2 && top > s.base + 1.7 && foot < top + 0.5) {
        out.x -= Math.sign(lx) * over * s.cos;
        out.z += Math.sign(lx) * over * s.sin;
        hit = true;
      }
      continue;
    }
    const ox = s.w / 2 + radius - Math.abs(lx),
      oz = s.d / 2 + radius - Math.abs(lz);
    if (ox <= 0 || oz <= 0) continue;
    let px = 0,
      pz = 0;
    if (ox < oz) px = Math.sign(lx) * ox;
    else pz = Math.sign(lz) * oz;
    out.x += px * s.cos + pz * s.sin;
    out.z += -px * s.sin + pz * s.cos;
    hit = true;
  }
  return hit;
}
