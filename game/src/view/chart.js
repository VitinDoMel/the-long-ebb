// The sea chart: drawn from the same height grid as the ground, inked in as Oona sees it, with the next tide hatched where it will come.
import * as THREE from 'three';
import { WORLD, TIDES } from '../config.js';
import { heights, roadLines } from '../world/terrain.js';
import { DEPTH_INKS, depthInk } from '../world/ground-mesh.js';
import { PLACES } from '../places.js';
import { clamp, makeRandom } from '../kit/random.js';
import { sewCloth, drawWonder, drawLight, drawLabel, drawFlag, drawTraveller, drawBoat, drawRose } from './chart-signs.js';

const SIZE = 800,
  N = WORLD.cells + 1,
  SEE = 200,
  CLOTH = '#262a5c',
  RED = '#d23f2c';
const toMap = (v) => ((v + WORLD.half) / WORLD.size) * SIZE;
const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export class Chart {
  constructor() {
    this.base = canvas(SIZE);
    this.veil = canvas(SEE);
    this.sheet = canvas(SIZE);
    this.cloth = canvas(SIZE);
    this.cover = canvas(SIZE);
    sewCloth(this.cloth.getContext('2d'), SIZE, makeRandom(61));
    const v = this.veil.getContext('2d');
    v.fillStyle = CLOTH;
    v.fillRect(0, 0, SEE, SEE);
    this.stamps = [];
    this.seen = new Map(); // widest look taken from each 40 m square, so the list stops growing once the world is known
    this.last = null;
    this.level = null;
    this.dirty = true;
    this.hover = null;
  }
  /** Paint depth, relief, contours, roads and tide for the current sea level. */
  paint(level, step) {
    this.level = level;
    const g = this.base.getContext('2d'),
      img = g.createImageData(SIZE, SIZE),
      d = img.data,
      c = new THREE.Color(),
      next = TIDES[Math.min(TIDES.length - 1, step + 1)];
    const inks =
      DEPTH_INKS.length &&
      Array.from({ length: 240 }, (_, i) => {
        depthInk(i - 100, c);
        return [c.r, c.g, c.b].map((q) => Math.round(255 * Math.pow(q, 1 / 2.2)));
      });
    const at = (x, y) => heights[Math.min(N - 1, Math.round((y / SIZE) * (N - 1))) * N + Math.min(N - 1, Math.round((x / SIZE) * (N - 1)))];
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const h = at(x, y),
          r = at(x + 1.5, y),
          b = at(x, y + 1.5),
          o = (y * SIZE + x) * 4;
        const ink = inks[clamp(Math.round(h) + 100, 0, 239)],
          shade = clamp(1 + (h - r) * 0.055 + (h - b) * 0.075, 0.62, 1.3);
        let R = ink[0] * 0.98 + 22,
          G = ink[1] * 0.96 + 16,
          B = ink[2] * 0.94 + 10;
        if (h < level) {
          const k = clamp((level - h) / 26, 0, 1);
          R = 84 - k * 70;
          G = 208 - k * 118;
          B = 206 - k * 66;
        }
        R *= shade;
        G *= shade;
        B *= shade;
        const band = Math.floor(h / 7),
          line = band !== Math.floor(r / 7) || band !== Math.floor(b / 7);
        if (line) {
          R = R * 0.72 + 14;
          G = G * 0.72 + 8;
          B = B * 0.72 + 20;
        }
        if (h < level !== r < level || h < level !== b < level) {
          R = 250;
          G = 250;
          B = 240;
        }
        if (h >= level && h < next) {
          if ((x + y) % 9 < 2) {
            R = R * 0.4 + 24;
            G = G * 0.4 + 84;
            B = B * 0.4 + 108;
          }
          if (h < next !== r < next || h < next !== b < next) {
            R = 18;
            G = 104;
            B = 140;
          }
        }
        d[o] = R;
        d[o + 1] = G;
        d[o + 2] = B;
        d[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    g.lineJoin = 'round';
    for (const line of roadLines) {
      g.beginPath();
      line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](toMap(p.x), toMap(p.z)));
      g.strokeStyle = 'rgba(80,50,60,.55)';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = '#fff3d6';
      g.lineWidth = 3;
      g.stroke();
    }
    this.dirty = true;
  }
  /** Uncover the chart around a point; from high up you see much further. */
  see(x, z, radius) {
    if (this.last && Math.hypot(x - this.last.x, z - this.last.z) < 28 && radius <= this.last.radius + 20) return;
    this.last = { x, z, radius };
    this.uncover(Math.round(x), Math.round(z), Math.round(radius));
  }
  /** Uncover a round patch, and remember it for the saved game. */
  uncover(x, z, radius) {
    const square = `${Math.floor(x / 40)},${Math.floor(z / 40)}`,
      widest = this.seen.get(square) ?? 0;
    if (radius <= widest + (widest ? 20 : 0)) return;
    this.seen.set(square, radius);
    this.stamps.push([x, z, radius]);
    this.stamp(x, z, radius);
  }
  stamp(x, z, radius) {
    const v = this.veil.getContext('2d'),
      s = SEE / WORLD.size,
      cx = (x + WORLD.half) * s,
      cz = (z + WORLD.half) * s,
      r = radius * s,
      k = v.createRadialGradient(cx, cz, r * 0.55, cx, cz, r);
    k.addColorStop(0, 'rgba(0,0,0,1)');
    k.addColorStop(1, 'rgba(0,0,0,0)');
    v.globalCompositeOperation = 'destination-out';
    v.fillStyle = k;
    v.beginPath();
    v.arc(cx, cz, r, 0, 7);
    v.fill();
    v.globalCompositeOperation = 'source-over';
    this.dirty = true;
  }
  compose() {
    if (!this.dirty) return this.sheet;
    const g = this.sheet.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.base, 0, 0);
    // the cloth, wherever it has not been inked over yet
    const c = this.cover.getContext('2d');
    c.globalCompositeOperation = 'copy';
    c.drawImage(this.cloth, 0, 0);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.veil, 0, 0, SIZE, SIZE);
    g.drawImage(this.cover, 0, 0);
    this.dirty = false;
    return this.sheet;
  }
  /** Full chart. view: { places:{id:{known,found,lit,lost}}, route, foot, skiff, crab, target, headingOf } */
  draw(target, view) {
    const g = target.getContext('2d'),
      W = target.width,
      s = W / SIZE;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.compose(), 0, 0, W, W);
    g.setTransform(s, 0, 0, s, 0, 0);
    this.course(g, view, 10);
    for (const p of PLACES) {
      const st = view.places[p.id];
      if (st.known) this.mark(g, p, st, view.target === p, 1.3);
    }
    if (view.crab) {
      drawWonder(g, toMap(view.crab.x), toMap(view.crab.z), 'crab', 1.35);
      drawLabel(g, 'Old Tenement', toMap(view.crab.x), toMap(view.crab.z) + 32, 16);
    }
    if (view.bells) {
      drawWonder(g, toMap(view.bells.x), toMap(view.bells.z), 'bells', 1.2);
      drawLabel(g, 'Moon Bells', toMap(view.bells.x), toMap(view.bells.z) + 32, 16);
    }
    if (view.target && !PLACES.includes(view.target)) drawFlag(g, toMap(view.target.x), toMap(view.target.z));
    drawBoat(g, toMap(view.skiff.x), toMap(view.skiff.z));
    drawTraveller(g, toMap(view.foot.x), toMap(view.foot.z), view.foot.heading, 1.5);
    drawRose(g, 722, 82, view.wind);
  }
  /** The little round chart in the corner, north up, centred on Oona. */
  drawSmall(target, view) {
    const g = target.getContext('2d'),
      W = target.width,
      span = 640,
      s = W / ((span / WORLD.size) * SIZE),
      cx = toMap(view.foot.x),
      cz = toMap(view.foot.z);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.arc(W / 2, W / 2, W / 2, 0, 7);
    g.clip();
    g.fillStyle = CLOTH;
    g.fillRect(0, 0, W, W);
    g.setTransform(s, 0, 0, s, W / 2 - cx * s, W / 2 - cz * s);
    g.drawImage(this.compose(), 0, 0);
    this.course(g, view, 3.4);
    for (const p of PLACES) {
      const st = view.places[p.id];
      if (st.known) this.mark(g, p, st, view.target === p, 0.78, true);
    }
    for (const l of view.drops) {
      g.beginPath();
      g.ellipse(toMap(l.x), toMap(l.z), 4.6, 6.4, 0, 0, 7);
      g.fillStyle = '#25c4bd';
      g.strokeStyle = '#fff';
      g.lineWidth = 2.2;
      g.fill();
      g.stroke();
    }
    if (view.crab) drawWonder(g, toMap(view.crab.x), toMap(view.crab.z), 'crab', 0.8);
    if (view.bells) drawWonder(g, toMap(view.bells.x), toMap(view.bells.z), 'bells', 0.8);
    drawBoat(g, toMap(view.skiff.x), toMap(view.skiff.z), 0.7);
    drawTraveller(g, cx, cz, view.foot.heading, 0.85);
    g.restore();
  }
  course(g, view, w) {
    const r = view.route,
      to = r.target ?? view.target; // with no lights to follow, only the bearing
    if (!to) return;
    g.beginPath();
    g.moveTo(toMap(view.foot.x), toMap(view.foot.z));
    if (r.target) for (let i = r.passed + 2; i < r.points.length; i += 2) g.lineTo(toMap(r.points[i].x), toMap(r.points[i].z));
    g.lineTo(toMap(to.x), toMap(to.z));
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.setLineDash([]);
    g.strokeStyle = 'rgba(255,248,226,.9)';
    g.lineWidth = w * 1.7;
    g.stroke();
    g.setLineDash([w * 2.2, w * 1.9]);
    g.strokeStyle = RED;
    g.lineWidth = w;
    g.stroke();
    g.setLineDash([]);
  }
  mark(g, p, st, aimed, k, bare = false) {
    const x = toMap(p.x),
      y = toMap(p.z);
    if (aimed) {
      g.beginPath();
      g.arc(x, y - 3 * k, 27 * k, 0, 7);
      g.strokeStyle = '#fff3d6';
      g.lineWidth = 7 * k;
      g.stroke();
      g.strokeStyle = RED;
      g.lineWidth = 4 * k;
      g.stroke();
    }
    if (p.kind === 'wonder') drawWonder(g, x, y, p.id, k, st);
    else drawLight(g, x, y, p.kind === 'home' ? RED : `#${p.ink.toString(16).padStart(6, '0')}`, k * (p.kind === 'home' ? 1.4 : 1.1), st.lit);
    if (!bare) drawLabel(g, p.name, x, y + (p.kind === 'home' ? 32 : 26) * k, 18);
  }
  toWorld(u, v) {
    return { x: u * WORLD.size - WORLD.half, z: v * WORLD.size - WORLD.half };
  }
  nearest(w, places, reach = 60) {
    let best = null,
      d = reach;
    for (const p of PLACES) {
      const k = Math.hypot(p.x - w.x, p.z - w.z);
      if (places[p.id].known && k < d) {
        d = k;
        best = p;
      }
    }
    return best;
  }
}
