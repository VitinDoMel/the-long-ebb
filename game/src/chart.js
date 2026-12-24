// The sea chart: drawn from the same height grid as the ground, inked in as Oona sees it, with the next tide hatched where it will come.
import * as THREE from 'three';
import { WORLD, TIDES } from './config.js';
import { heights, roadLines } from './terrain.js';
import { DEPTH_INKS, depthInk } from './ground-mesh.js';
import { PLACES } from './places.js';
import { clamp } from './random.js';

const SIZE = 800, N = WORLD.cells + 1, SEE = 200, PAPER = '#f4e6c8', INK = '#3a2f4d', RED = '#d23f2c';
const toMap = (v) => ((v + WORLD.half) / WORLD.size) * SIZE;
const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export class Chart {
  constructor() {
    this.base = canvas(SIZE); this.veil = canvas(SEE); this.sheet = canvas(SIZE);
    const v = this.veil.getContext('2d'); v.fillStyle = PAPER; v.fillRect(0, 0, SEE, SEE);
    this.stamps = []; this.last = null; this.level = null; this.dirty = true; this.hover = null;
  }
  /** Paint depth, relief, contours, roads and tide for the current sea level. */
  paint(level, step) {
    this.level = level;
    const g = this.base.getContext('2d'), img = g.createImageData(SIZE, SIZE), d = img.data, c = new THREE.Color(), next = TIDES[Math.min(TIDES.length - 1, step + 1)];
    const inks = DEPTH_INKS.length && Array.from({ length: 240 }, (_, i) => { depthInk(i - 100, c); return [c.r, c.g, c.b].map((q) => Math.round(255 * Math.pow(q, 1 / 2.2))); });
    const at = (x, y) => heights[Math.min(N - 1, Math.round((y / SIZE) * (N - 1))) * N + Math.min(N - 1, Math.round((x / SIZE) * (N - 1)))];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const h = at(x, y), r = at(x + 1.5, y), b = at(x, y + 1.5), o = (y * SIZE + x) * 4;
      const ink = inks[clamp(Math.round(h) + 100, 0, 239)], shade = clamp(1 + (h - r) * 0.055 + (h - b) * 0.075, 0.62, 1.3);
      let R = ink[0] * 0.8 + 50, G = ink[1] * 0.8 + 48, B = ink[2] * 0.8 + 40;
      if (h < level) { const k = clamp((level - h) / 26, 0, 1); R = 122 - k * 92; G = 205 - k * 105; B = 204 - k * 62; }
      R *= shade; G *= shade; B *= shade;
      const band = Math.floor(h / 7), line = band !== Math.floor(r / 7) || band !== Math.floor(b / 7);
      if (line) { R = R * 0.72 + 14; G = G * 0.72 + 8; B = B * 0.72 + 20; }
      if (h < level !== r < level || h < level !== b < level) { R = 250; G = 250; B = 240; }
      if (h >= level && h < next) { if ((x + y) % 9 < 2) { R = R * 0.4 + 24; G = G * 0.4 + 84; B = B * 0.4 + 108; } if (h < next !== r < next || h < next !== b < next) { R = 18; G = 104; B = 140; } }
      d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.lineJoin = 'round';
    for (const line of roadLines) { g.beginPath(); line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](toMap(p.x), toMap(p.z))); g.strokeStyle = 'rgba(80,50,60,.55)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#fff3d6'; g.lineWidth = 3; g.stroke(); }
    this.dirty = true;
  }
  /** Uncover the chart around a point; from high up you see much further. */
  see(x, z, radius) {
    if (this.last && Math.hypot(x - this.last.x, z - this.last.z) < 28 && radius <= this.last.radius + 20) return;
    this.last = { x, z, radius }; this.stamps.push([Math.round(x), Math.round(z), Math.round(radius)]); this.stamp(x, z, radius);
  }
  stamp(x, z, radius) {
    const v = this.veil.getContext('2d'), s = SEE / WORLD.size, cx = (x + WORLD.half) * s, cz = (z + WORLD.half) * s, r = radius * s, k = v.createRadialGradient(cx, cz, r * 0.55, cx, cz, r);
    k.addColorStop(0, 'rgba(0,0,0,1)'); k.addColorStop(1, 'rgba(0,0,0,0)');
    v.globalCompositeOperation = 'destination-out'; v.fillStyle = k; v.beginPath(); v.arc(cx, cz, r, 0, 7); v.fill(); v.globalCompositeOperation = 'source-over'; this.dirty = true;
  }
  compose() {
    if (!this.dirty) return this.sheet;
    const g = this.sheet.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(this.base, 0, 0); g.drawImage(this.veil, 0, 0, SIZE, SIZE); this.dirty = false; return this.sheet;
  }
  /** Full chart. view: { places:{id:{known,found,lit,lost}}, route, foot, skiff, crab, target, headingOf } */
  draw(target, view) {
    const g = target.getContext('2d'), W = target.width, s = W / SIZE; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.compose(), 0, 0, W, W);
    g.setTransform(s, 0, 0, s, 0, 0);
    g.strokeStyle = 'rgba(58,47,77,.16)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo((i * SIZE) / 8, 0); g.lineTo((i * SIZE) / 8, SIZE); g.moveTo(0, (i * SIZE) / 8); g.lineTo(SIZE, (i * SIZE) / 8); } g.stroke();
    this.course(g, view, 5);
    for (const p of PLACES) { const st = view.places[p.id]; if (st.known) this.mark(g, p, st, view.target === p, 1.55); }
    if (view.crab) { this.glyph(g, toMap(view.crab.x), toMap(view.crab.z), 'crab', RED, 1.6); this.label(g, 'Old Tenement', toMap(view.crab.x), toMap(view.crab.z) + 25, 15); }
    if (view.target && !PLACES.includes(view.target)) this.flag(g, toMap(view.target.x), toMap(view.target.z));
    this.boat(g, toMap(view.skiff.x), toMap(view.skiff.z)); this.arrow(g, toMap(view.foot.x), toMap(view.foot.z), view.foot.heading, 1.5);
    this.rose(g, 722, 78, view.wind);
  }
  /** The little round chart in the corner, north up, centred on Oona. */
  drawSmall(target, view) {
    const g = target.getContext('2d'), W = target.width, span = 640, s = W / ((span / WORLD.size) * SIZE), cx = toMap(view.foot.x), cz = toMap(view.foot.z);
    g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, 7); g.clip(); g.fillStyle = PAPER; g.fillRect(0, 0, W, W);
    g.setTransform(s, 0, 0, s, W / 2 - cx * s, W / 2 - cz * s); g.drawImage(this.compose(), 0, 0);
    this.course(g, view, 3.4);
    for (const p of PLACES) { const st = view.places[p.id]; if (st.known) this.mark(g, p, st, view.target === p, 0.92, true); }
    for (const l of view.drops) { g.beginPath(); g.ellipse(toMap(l.x), toMap(l.z), 4.6, 6.4, 0, 0, 7); g.fillStyle = '#25c4bd'; g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.fill(); g.stroke(); }
    if (view.crab) this.glyph(g, toMap(view.crab.x), toMap(view.crab.z), 'crab', RED, 0.95);
    this.boat(g, toMap(view.skiff.x), toMap(view.skiff.z), 0.7); this.arrow(g, cx, cz, view.foot.heading, 0.85); g.restore();
  }
  course(g, view, w) {
    const r = view.route; if (!r.target) return;
    g.beginPath(); g.moveTo(toMap(view.foot.x), toMap(view.foot.z)); for (let i = r.passed + 2; i < r.points.length; i += 2) g.lineTo(toMap(r.points[i].x), toMap(r.points[i].z)); g.lineTo(toMap(r.target.x), toMap(r.target.z));
    g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([]); g.strokeStyle = 'rgba(255,248,226,.9)'; g.lineWidth = w * 1.7; g.stroke(); g.setLineDash([w * 2.2, w * 1.9]); g.strokeStyle = RED; g.lineWidth = w; g.stroke(); g.setLineDash([]);
  }
  mark(g, p, st, aimed, k, bare = false) {
    const x = toMap(p.x), y = toMap(p.z);
    if (aimed) { g.beginPath(); g.arc(x, y, 14 * k, 0, 7); g.strokeStyle = RED; g.lineWidth = 2.4 * k; g.stroke(); }
    if (p.kind === 'wonder') this.glyph(g, x, y, st.kept ? 'kept' : st.lost ? 'lost' : 'wonder', st.lost ? '#4a7f97' : '#6d3f86', k); else this.glyph(g, x, y, p.kind === 'home' ? 'home' : 'light', st.lit ? '#f0a21c' : INK, k * (p.kind === 'home' ? 1.2 : 1.1), st.lit);
    if (!bare) this.label(g, p.name, x, y + 16 * k, 17);
  }
  label(g, text, x, y, size) { g.font = `700 ${size}px "Alegreya Sans SC"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4.5; g.strokeStyle = 'rgba(255,246,222,.94)'; g.strokeText(text, x, y); g.fillStyle = INK; g.fillText(text, x, y); }
  glyph(g, x, y, kind, ink, k, lit) {
    g.save(); g.translate(x, y); g.scale(k, k); g.lineWidth = 1.4; g.strokeStyle = '#fff6df'; g.fillStyle = ink; g.beginPath();
    if (kind === 'light' || kind === 'home') {
      if (lit) { g.save(); g.fillStyle = 'rgba(255,196,70,.5)'; g.beginPath(); g.arc(0, -4, 13, 0, 7); g.fill(); g.strokeStyle = '#f0a21c'; for (let i = 0; i < 8; i++) { const a = i * 0.785; g.moveTo(Math.cos(a) * 11, -4 + Math.sin(a) * 11); g.lineTo(Math.cos(a) * 15, -4 + Math.sin(a) * 15); } g.stroke(); g.restore(); g.beginPath(); }
      g.moveTo(-5, 8); g.lineTo(-3, -4); g.lineTo(-4.5, -4); g.lineTo(-4.5, -6); g.lineTo(-3, -6); g.lineTo(-3, -9); g.lineTo(0, -12); g.lineTo(3, -9); g.lineTo(3, -6); g.lineTo(4.5, -6); g.lineTo(4.5, -4); g.lineTo(3, -4); g.lineTo(5, 8); g.closePath();
    } else if (kind === 'crab') { g.ellipse(0, 0, 8, 5.4, 0, 0, 7); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.rect(s * (8 + (i % 2)) - 2, -5 + i * 4, 4, 1.8); } g.rect(-4, -11, 8, 8); }
    else { for (let i = 0; i < 4; i++) { const a = i * 1.5708; g.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); g.lineTo(Math.cos(a + 0.785) * 3.6, Math.sin(a + 0.785) * 3.6); } g.closePath(); }
    g.stroke(); g.fill();
    if (kind === 'kept') { g.fillStyle = '#ffd45e'; g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fill(); }
    g.restore();
  }
  flag(g, x, y) { g.fillStyle = RED; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 24); g.stroke(); g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 17, y - 18); g.lineTo(x, y - 12); g.fill(); }
  arrow(g, x, y, heading, k) { g.save(); g.translate(x, y); g.rotate(heading); g.scale(k, k); g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, 7); g.lineTo(-3.5, 0); g.lineTo(-7, -7); g.closePath(); g.lineWidth = 3.4; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#128089'; g.fill(); g.restore(); }
  boat(g, x, y, k = 1.2) { g.save(); g.translate(x, y); g.scale(k, k); g.lineWidth = 2.4; g.strokeStyle = '#fff'; g.fillStyle = RED; g.beginPath(); g.moveTo(-8, 3); g.lineTo(8, 3); g.lineTo(5, 8); g.lineTo(-5, 8); g.closePath(); g.moveTo(0, 1); g.lineTo(0, -11); g.lineTo(8, 1); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  rose(g, x, y, wind) {
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, 46, 0, 7); g.fillStyle = 'rgba(255,246,222,.92)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * 0.785); g.beginPath(); g.moveTo(0, i % 2 ? -22 : -34); g.lineTo(6, -6); g.lineTo(-6, -6); g.fillStyle = i ? 'rgba(58,47,77,.45)' : INK; g.fill(); g.restore(); }
    g.font = '700 15px "Alegreya Sans SC"'; g.textAlign = 'center'; g.fillStyle = INK; g.fillText('N', 0, -38); g.rotate(wind); g.beginPath(); g.moveTo(-34, 0); g.lineTo(22, 0); g.lineWidth = 6; g.strokeStyle = '#128089'; g.stroke(); g.beginPath(); g.moveTo(40, 0); g.lineTo(18, -11); g.lineTo(18, 11); g.fillStyle = '#128089'; g.fill(); g.restore();
  }
  toWorld(u, v) { return { x: u * WORLD.size - WORLD.half, z: v * WORLD.size - WORLD.half }; }
  nearest(w, places, reach = 60) { let best = null, d = reach; for (const p of PLACES) { const k = Math.hypot(p.x - w.x, p.z - w.z); if (places[p.id].known && k < d) { d = k; best = p; } } return best; }
}
