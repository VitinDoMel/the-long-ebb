// Every sound, made on the spot: wind that follows the gusts, wheels, surf, bells, and a slow harp that gains voices as lamps are lit.
import { clamp } from '../kit/random.js';

const SCALE = [146.83, 164.81, 196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33];
const ROOTS = [73.42, 98, 82.41, 110];
const MOON = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 739.99]; // the seven moon bells, lowest first

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.beat = 0;
    this.next = 0;
    this.voices = 0;
    this.levels = { master: 1, music: 1, effects: 1, ambience: 1 };
  }
  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const c = (this.ctx = new Audio());
    this.out = c.createGain();
    const squeeze = c.createDynamicsCompressor();
    this.end = c.createGain(); // the last thing before the speakers, with a little room left above the loudest splash
    this.end.gain.value = 0.84;
    this.out.connect(squeeze);
    squeeze.connect(this.end);
    this.end.connect(c.destination);
    // a hall, built from decaying noise
    const len = c.sampleRate * 2.8,
      ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    this.hall = c.createConvolver();
    this.hall.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.42;
    this.hall.connect(wet);
    wet.connect(this.out);
    this.hymn = c.createGain(); // the homecoming's tune, on its own fader
    // three faders, each for what goes straight out and for what goes round the hall first
    this.faders = {};
    for (const name of ['music', 'effects', 'ambience']) {
      const dry = c.createGain(),
        send = c.createGain();
      dry.connect(this.out);
      send.connect(this.hall);
      this.faders[name] = { dry, send };
    }
    this.hymn.connect(this.faders.music.dry);
    this.hymn.connect(this.faders.music.send);
    this.mix(this.levels, 0);
    this.rest = 0; // the harp keeps silent until then
    const noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
      n = noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < n.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * 0.05) / 1.02;
      n[i] = brown * 3.2 + (Math.random() * 2 - 1) * 0.12;
    }
    this.noise = noise;
    const bed = (type, freq, q, on) => {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = noise;
      s.loop = true;
      s.loopStart = Math.random();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.value = 0;
      s.connect(f);
      f.connect(g);
      g.connect(this.faders[on].dry);
      s.start(0, Math.random() * 2);
      return { f, g };
    };
    this.wind = bed('bandpass', 420, 0.9, 'ambience');
    this.roll = bed('lowpass', 210, 1.4, 'effects');
    this.surf = bed('bandpass', 760, 0.5, 'ambience');
    this.next = c.currentTime + 0.6;
  }
  mute(on) {
    this.muted = on;
    this.mix();
  }
  /** Set the faders, each 0 to 1; squared, because that is how ears count. */
  mix(levels = {}, soft = 0.08) {
    Object.assign(this.levels, levels);
    if (!this.ctx) return;
    const set = ({ gain }, v) => (soft ? gain.setTargetAtTime(v, this.ctx.currentTime, soft) : (gain.value = v));
    set(this.out, this.muted ? 0 : 0.8 * this.levels.master ** 2);
    for (const [name, { dry, send }] of Object.entries(this.faders)) for (const g of [dry, send]) set(g, this.levels[name] ** 2);
  }
  /** A few notes to set a fader by. */
  sample(name) {
    if (!this.ctx || this.ctx.currentTime < (this.heard ?? 0)) return;
    this.heard = this.ctx.currentTime + 0.3;
    if (name === 'music') [220, 293.66, 440].forEach((f, i) => this.tone(f, { at: i * 0.16, len: 1.6, vol: 0.09, type: 'triangle', on: 'music' }));
    else if (name === 'effects' || name === 'master') this.play('lumen');
  }
  tone(freq, { type = 'sine', at = 0, len = 1, vol = 0.15, attack = 0.01, slide = 0, hall = 0.6, on = 'effects', to = null } = {}) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + at,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(to ?? this.faders[on].dry);
    if (hall && !to) {
      const h = c.createGain();
      h.gain.value = hall;
      g.connect(h);
      h.connect(this.faders[on].send);
    }
    o.start(t);
    o.stop(t + len + 0.05);
  }
  puff(freq, len, vol, q = 1) {
    const c = this.ctx;
    if (!c) return;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime;
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f);
    f.connect(g);
    g.connect(this.faders.effects.dry);
    s.start(t, Math.random() * 2, len + 0.1);
  }
  bell(freq, vol = 0.16, on = 'effects') {
    [
      [1, 1, 4.5],
      [2.01, 0.6, 3.2],
      [2.77, 0.42, 2.3],
      [5.2, 0.2, 1.1],
      [0.5, 0.5, 5.5],
    ].forEach(([m, v, l]) => this.tone(freq * m, { len: l, vol: vol * v, attack: 0.004, hall: 1, on }));
  }
  /** The note of one moon bell, 0 to 6, with the soft thump of being thrown. */
  moonBell(i) {
    if (!this.ctx) return;
    this.bell(MOON[i], 0.12);
    this.puff(170, 0.35, 0.6);
  }
  /** One light of the course, brushed in passing: up the seven notes and down again, a little louder the longer the run. */
  light(run) {
    const i = run % 12,
      f = MOON[i > 6 ? 12 - i : i];
    this.tone(f * 2, { len: 0.9, vol: 0.03 + Math.min(run, 24) * 0.0012, attack: 0.006, hall: 0.9 });
  }
  /** Wood, shell or bone struck: `hard` 0..1. */
  knock(hard) {
    if (!this.ctx || this.ctx.currentTime < (this.quietTill ?? 0)) return;
    this.quietTill = this.ctx.currentTime + 0.07;
    this.puff(260 + Math.random() * 240, 0.09, 0.15 + hard * 0.5, 1.6);
    this.tone(150 + Math.random() * 60, { type: 'triangle', len: 0.12, vol: 0.05 + hard * 0.12, slide: -50, hall: 0.15 });
  }
  play(name) {
    if (!this.ctx) return;
    if (name === 'knock') return void this.knock(0.35);
    if (name === 'lumen')
      [587, 880, 1175].forEach((f, i) => this.tone(f * (1 + (Math.random() - 0.5) * 0.004), { at: i * 0.07, len: 1.1, vol: 0.12 }));
    else if (name === 'step') this.puff(900 + Math.random() * 500, 0.07, 0.16, 0.8);
    else if (name === 'jump') this.puff(500, 0.16, 0.2);
    else if (name === 'land') this.puff(190, 0.22, 0.6);
    else if (name === 'wing') this.puff(1300, 0.4, 0.22);
    else if (name === 'flog') this.puff(620 + Math.random() * 260, 0.06, 0.12, 0.7);
    else if (name === 'full') {
      this.puff(1700, 0.07, 0.3, 0.6);
      this.puff(170, 0.24, 0.42);
      this.tone(392, { type: 'triangle', at: 0.05, len: 0.5, vol: 0.06 });
    } else if (name === 'snap') {
      this.puff(2300, 0.08, 0.34, 0.6);
      this.puff(210, 0.2, 0.42);
    } else if (name === 'cloak') {
      this.puff(1300, 0.35, 0.3);
      this.puff(320, 0.3, 0.4);
    } else if (name === 'hop') this.tone(130, { type: 'triangle', len: 0.22, vol: 0.2, slide: 120, hall: 0.2 });
    else if (name === 'bump') {
      this.puff(140, 0.3, 1.1);
      this.tone(70, { type: 'triangle', len: 0.25, vol: 0.3, slide: -30, hall: 0.2 });
    } else if (name === 'splash') {
      this.puff(900, 0.6, 0.6);
      this.puff(2400, 0.4, 0.3);
    } else if (name === 'stomp') this.puff(70, 0.5, 1.2);
    else if (name === 'whistle') [1180, 1480, 1180].forEach((f, i) => this.tone(f, { at: i * 0.16, len: 0.2, vol: 0.1, slide: 160 }));
    else if (name === 'sight') [440, 659].forEach((f, i) => this.tone(f, { at: i * 0.12, len: 0.9, vol: 0.13, type: 'triangle' }));
    else if (name === 'found') [293.7, 440, 587.3, 740].forEach((f, i) => this.tone(f, { at: i * 0.13, len: 2.2, vol: 0.13, type: 'triangle' }));
    else if (name === 'keep') {
      this.bell(440, 0.1);
      [440, 554.4, 659.3, 880].forEach((f, i) => this.tone(f, { at: 0.1 + i * 0.1, len: 1.8, vol: 0.1 }));
    } else if (name === 'page') this.puff(2600, 0.14, 0.16, 0.6);
    else if (name === 'lost') [392, 311, 233].forEach((f, i) => this.tone(f, { at: i * 0.35, len: 2.4, vol: 0.12, type: 'triangle' }));
    else if (name === 'peal') MOON.forEach((f, i) => this.tone(f * 2, { at: 0.35 + i * 0.09, len: 2.6, vol: 0.075, attack: 0.006, hall: 1 }));
    else if (name === 'whale')
      [0, 3.1, 6.4].forEach((at, i) => {
        this.tone([110, 146.8, 98][i], { at, len: 2.8, vol: 0.17, attack: 0.7, slide: [70, -50, 95][i], hall: 1, on: 'ambience' });
        this.tone([220, 293.7, 196][i], { at: at + 0.1, len: 2.4, vol: 0.05, attack: 0.8, slide: [150, -90, 190][i], hall: 1, on: 'ambience' });
      });
    else if (name === 'whale-splash') {
      this.puff(110, 1.1, 1);
      this.puff(800, 1.5, 0.5, 0.5);
    } else if (name === 'home') {
      const to = this.hymn;
      to.gain.cancelScheduledValues(this.ctx.currentTime);
      to.gain.setValueAtTime(1, this.ctx.currentTime);
      this.rest = this.ctx.currentTime + 28;
      // the harp's four roots, gathered into one slow hymn: each bar opens on a bell and the tune climbs home
      this.bell(73.4, 0.26, 'music');
      [
        [73.4, 220, 293.7, 370],
        [98, 246.9, 293.7, 392],
        [82.4, 246.9, 329.6, 392],
        [110, 277.2, 329.6, 440],
        [73.4, 293.7, 370, 440],
        [98, 293.7, 392, 493.9],
        [110, 329.6, 440, 554.4],
        [73.4, 293.7, 370, 587.3],
      ].forEach((chord, bar) => {
        const at = 0.4 + bar * 3.1;
        chord.forEach((f, i) => this.tone(f, { at: at + i * 0.09, len: 4.6, vol: i ? 0.05 : 0.12, attack: 0.5, type: 'triangle', to }));
        [0, 1.05, 2.05].forEach((late, i) => this.tone(chord[[3, 2, 3][i]] * 2, { at: at + late, len: 2.4, vol: 0.06, attack: 0.02, to }));
      });
    } else if (name === 'lamp') {
      this.bell(110, 0.26);
      [146.8, 220, 293.7, 370, 440, 587.3, 740, 880].forEach((f, i) => {
        this.tone(f, { at: 0.3 + i * 0.24, len: 5.5 - i * 0.2, vol: 0.12, attack: 0.05, type: i < 3 ? 'triangle' : 'sine', hall: 1 });
      });
    }
  }
  /** Fade the hymn out, for a player who has moved on; the harp takes over again. */
  hush(seconds = 2.4) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.hymn.gain.setTargetAtTime(0, now, seconds / 4);
    this.rest = Math.min(this.rest, now + seconds);
  }
  /** s: { gust, speed, riding, grounded, water, lit, night, bells } */
  update(dt, s) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime,
      set = (p, v, k = 0.25) => p.setTargetAtTime(v, t, k);
    set(this.wind.g.gain, 0.05 + s.gust * 0.07 + clamp(s.speed / 60, 0, 0.3) * 0.35);
    set(this.wind.f.frequency, 240 + s.gust * 260 + s.speed * 11);
    set(this.roll.g.gain, s.riding && s.grounded && !s.water ? clamp(s.speed / 26, 0, 1) * 0.2 : 0, 0.08);
    set(this.roll.f.frequency, 120 + s.speed * 9);
    set(this.surf.g.gain, clamp(s.shore, 0, 1) * (0.1 + 0.07 * Math.sin(t * 0.7)) + (s.water && s.riding ? clamp(s.speed / 30, 0, 1) * 0.2 : 0));
    if (s.bells > 0 && Math.random() < dt * 0.55 * s.bells)
      this.bell([196, 220, 261.6, 293.7, 174.6][(Math.random() * 5) | 0], 0.05 + 0.09 * s.bells * Math.random(), 'ambience');
    this.next = Math.max(this.next, this.rest);
    const on = 'music';
    while (this.next < t + 0.3) {
      const at = Math.max(0, this.next - t),
        bar = this.beat >> 3,
        root = ROOTS[bar % 4],
        pos = this.beat & 7,
        sparse = 0.34 + s.lit * 0.055 + (s.riding ? clamp(s.speed / 70, 0, 0.3) : 0);
      if (pos === 0) {
        this.tone(root, { at, len: 6, vol: 0.075, attack: 1.2, type: 'triangle', hall: 0.7, on });
        this.tone(root * 1.5, { at, len: 6, vol: 0.035, attack: 1.8, hall: 0.8, on });
        if (s.lit > 1) this.tone(root * 4, { at, len: 6, vol: 0.017, attack: 2.2, type: 'sawtooth', hall: 1, on });
      }
      if (Math.random() < sparse * (pos % 2 ? 0.6 : 1)) {
        const f = SCALE[clamp((Math.abs(Math.sin(this.beat * 1.7 + bar)) * 8 + Math.random() * 3) | 0, 0, 10)] * (s.night ? 0.5 : 1);
        this.tone(f, { at, len: 1.9, vol: 0.062, attack: 0.006, type: 'triangle', hall: 0.9, on });
        if (s.lit > 3 && Math.random() < 0.4) this.tone(f * 2, { at: at + 0.18, len: 1.4, vol: 0.025, hall: 1, on });
      }
      this.beat++;
      this.next += s.night ? 0.44 : 0.36;
    }
  }
}
