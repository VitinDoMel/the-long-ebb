// What is written over the world: the task card, compass, tide glass, small chart, purse, prompts, letters and the final ledger.
import { LIGHTS, WONDERS, PLACES, HOME } from '../places.js';
import { TIDES } from '../config.js';
import { FOLK } from '../characters/wayfarers.js';
import { shelf } from '../play/homecoming.js';
import { wrapAngle, clamp } from '../kit/random.js';

const $ = (s) => document.querySelector(s);
const FACING = [
  ['N', -Math.PI / 2],
  ['E', 0],
  ['S', Math.PI / 2],
  ['W', Math.PI],
];

export class Hud {
  constructor() {
    $('#lamps').innerHTML = LIGHTS.map(() => '<i></i>').join('') + '<i class="mother"></i>';
    this.text = new Map();
    this.bannerFor = 0;
    this.letterFor = 0;
    this.hintFor = 0;
    this.queue = [];
  }
  set(sel, html) {
    if (this.text.get(sel) !== html) {
      this.text.set(sel, html);
      $(sel).innerHTML = html;
    }
  }
  show(sel, on) {
    $(sel).hidden = !on;
  }
  banner(small, big, line = '', hold = 4.6) {
    this.queue.push({ small, big, line, hold });
  }
  /** A banner that will not wait its turn. */
  caption(small, big, line, hold) {
    this.quiet();
    this.banner(small, big, line, hold);
  }
  /** `go` names what E does to a conversation; without it the letter fades by itself. */
  letter(small, title, body, foot, hold = 11, go = '') {
    $('#letter small').textContent = small;
    $('#letter h2').textContent = title;
    $('#letter p').textContent = body;
    $('#letter em').textContent = foot;
    $('#letter div').innerHTML = `${go && `<kbd>E</kbd>${go}`}<kbd>Esc</kbd>${go ? 'Leave' : 'Put away'}`;
    this.show('#letter', true);
    this.letterFor = hold;
  }
  /** Put the letter away now. Returns whether there was one. */
  dismiss() {
    const open = this.letterFor > 0;
    this.letterFor = 0;
    this.show('#letter', false);
    return open;
  }
  hint(text, hold = 7) {
    this.set('#hint', text);
    $('#hint').classList.add('on');
    this.hintFor = hold;
  }
  prompt(key, text) {
    $('#prompt').classList.toggle('on', Boolean(text));
    if (text) this.set('#prompt', `<kbd>${key}</kbd>${text}`);
  }
  /** Put away anything that would fade by itself. */
  quiet() {
    this.queue = [];
    this.bannerFor = 0;
    $('#banner').classList.remove('on');
    $('#hint').classList.remove('on');
    this.dismiss();
  }
  tick(dt) {
    if (this.bannerFor > 0) {
      this.bannerFor -= dt;
      if (this.bannerFor <= 0.8) $('#banner').classList.remove('on');
    } else if (this.queue.length) {
      const b = this.queue.shift();
      $('#banner small').textContent = b.small;
      $('#banner strong').textContent = b.big;
      $('#banner p').textContent = b.line;
      $('#banner').classList.add('on');
      this.bannerFor = b.hold + 0.8;
      $('#status').textContent = `${b.small} ${b.big}. ${b.line}`;
    }
    if (this.letterFor > 0 && (this.letterFor -= dt) <= 0) this.show('#letter', false);
    if (this.hintFor > 0 && (this.hintFor -= dt) <= 0) $('#hint').classList.remove('on');
  }
  /** v: { journey, pos, yaw, wind, route, sea, skiff, riding, target } */
  update(v) {
    const j = v.journey,
      task = j.task(v.pos, v.target);
    this.set('#task h2', task.title);
    const toCome = Math.ceil(v.sea.target - v.sea.tide);
    this.set(
      '#task p',
      v.sea.rising && toCome > 0 && !j.done
        ? `The sea is rising over the low roads: ${toCome} m to come. ${task.race || (v.led ? 'Follow the lights' : 'Keep ahead of it')}`
        : task.text,
    );
    [...$('#lamps').children].forEach((el, i) => el.classList.toggle('lit', i < 6 ? j.places[LIGHTS[i].id].lit : j.done));
    // counted only once there is something to count, so a new player is not handed two riddles
    this.show('#tally', j.kept + j.warned > 0);
    this.set('#tally', `<i></i>${j.kept} of 11 keepsakes<b></b>${j.warned} of 6 warned`);
    this.set('#lumens', `<i></i>${j.lumens}${j.done ? '' : `<small>/ ${j.cost}</small>`}`);
    this.show('#sail', v.riding);
    if (v.riding) this.sail(v);
    this.set(
      '#course',
      v.route.target ? `${v.route.target.name}<br><span>${(v.route.left() / 1000).toFixed(1)} km by this course</span>` : (v.target?.name ?? ''),
    );
    $('#windvane').style.transform = `rotate(${v.wind.angle}rad)`;
    this.compass(v);
    this.gauge(v);
  }
  /** Speed, pull and, when the sail is in the player's hands, a dial: the hull from above, its wind, its boom, and where the boom should be. */
  sail({ skiff: s, wind, point }) {
    const best = s.bestTrim(wind),
      off = wrapAngle(wind.angle - s.heading),
      deg = (r) => (r * 180) / Math.PI,
      lee = Math.sin(off) >= 0 ? -1 : 1, // the dial's boom hangs aft; to starboard is against the clock
      full = s.fit > 0.9;
    this.set(
      '#sail p',
      `<b>${Math.round(s.speed * 1.94)}</b> knots<br>${point}${s.byHand && !full ? `<br>${s.trim > best ? '<kbd>Z</kbd> haul in' : '<kbd>X</kbd> let out'}` : ''}`,
    );
    $('#sail u i').style.width = `${Math.round(clamp(s.fill / 1.5, 0, 1) * 100)}%`;
    this.show('#dial', s.byHand);
    if (!s.byHand) return;
    $('#dial').classList.toggle('full', full);
    $('#dial .wind').setAttribute('transform', `rotate(${deg(off).toFixed(1)})`);
    $('#dial .best').setAttribute('transform', `rotate(${(lee * deg(best)).toFixed(1)})`);
    $('#dial .boom').setAttribute('transform', `rotate(${deg(s.boom * -1).toFixed(1)})`);
  }
  /** The sail has just cracked full. */
  gleam() {
    const d = $('#dial');
    d.classList.remove('gleam');
    void d.getBoundingClientRect(); // so that it can start over
    d.classList.add('gleam');
  }
  compass(v) {
    const c = $('#compass'),
      g = c.getContext('2d'),
      W = c.width,
      mid = W / 2,
      span = 1.15;
    g.clearRect(0, 0, W, c.height);
    const x = (a) => mid + (wrapAngle(a - v.yaw) / span) * mid,
      fade = (px) => clamp(1.25 - Math.abs(px - mid) / mid, 0, 1);
    const k = g.createLinearGradient(0, 0, W, 0);
    k.addColorStop(0, 'rgba(51,41,74,0)');
    k.addColorStop(0.25, 'rgba(51,41,74,.62)');
    k.addColorStop(0.75, 'rgba(51,41,74,.62)');
    k.addColorStop(1, 'rgba(51,41,74,0)');
    g.fillStyle = k;
    g.fillRect(0, 10, W, 44);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2,
        px = x(a);
      if (Math.abs(wrapAngle(a - v.yaw)) > span) continue;
      g.globalAlpha = fade(px) * 0.6;
      g.fillStyle = '#f8ecd0';
      g.fillRect(px - 1.5, i % 6 ? 36 : 28, 3, i % 6 ? 12 : 20);
    }
    g.font = '700 38px "Alegreya Sans SC"';
    for (const [t, a] of FACING)
      if (Math.abs(wrapAngle(a - v.yaw)) < span) {
        g.globalAlpha = fade(x(a));
        g.fillStyle = t === 'N' ? '#ffb48f' : '#fff';
        g.fillText(t, x(a), 31);
      }
    // out exploring, the compass only knows what burns, what is home, and what she has chosen to make for
    const marks = PLACES.filter((p) => v.journey.places[p.id].known && (v.led || p === v.target || p === HOME || v.journey.places[p.id].lit))
      .map((p) => ({ p, d: Math.hypot(p.x - v.pos.x, p.z - v.pos.z), a: Math.atan2(p.z - v.pos.z, p.x - v.pos.x) }))
      .filter((m) => m.d > 40 && Math.abs(wrapAngle(m.a - v.yaw)) < span * 0.92)
      .sort((a, b) => b.d - a.d);
    for (const { p, d, a } of marks) {
      const px = x(a),
        st = v.journey.places[p.id],
        aim = v.target === p,
        s = (aim ? 1.35 : 0.95) * clamp(1.25 - d / 2600, 0.55, 1.1);
      g.globalAlpha = fade(px) * (aim ? 1 : 0.85);
      g.fillStyle = aim ? '#ff6a4d' : st.lit ? '#ffc23d' : p.kind === 'wonder' ? '#c9a5e6' : '#f8ecd0';
      g.strokeStyle = '#33294a';
      g.lineWidth = 4;
      g.beginPath();
      if (p.kind === 'wonder') {
        g.moveTo(px, 60);
        g.lineTo(px + 13 * s, 60 + 13 * s);
        g.lineTo(px, 60 + 26 * s);
        g.lineTo(px - 13 * s, 60 + 13 * s);
      } else {
        g.moveTo(px, 58);
        g.lineTo(px + 9 * s, 58 + 9 * s);
        g.lineTo(px + 6 * s, 58 + 13 * s);
        g.lineTo(px + 11 * s, 58 + 36 * s);
        g.lineTo(px - 11 * s, 58 + 36 * s);
        g.lineTo(px - 6 * s, 58 + 13 * s);
        g.lineTo(px - 9 * s, 58 + 9 * s);
      }
      g.closePath();
      g.stroke();
      g.fill();
    }
    // the skiff while on foot, and the nearest lumens while oil is short
    const blip = (at, draw) => {
      const d = Math.hypot(at.x - v.pos.x, at.z - v.pos.z),
        a = Math.atan2(at.z - v.pos.z, at.x - v.pos.x),
        px = x(a);
      if (d < 9 || Math.abs(wrapAngle(a - v.yaw)) > span * 0.92) return;
      g.globalAlpha = fade(px);
      g.strokeStyle = '#33294a';
      g.lineWidth = 4;
      g.beginPath();
      draw(px);
      g.closePath();
      g.stroke();
      g.fill();
    };
    for (const [i, l] of [...v.drops.entries()].reverse()) {
      const s = i ? 0.8 : 1.15;
      g.fillStyle = i ? '#8ff7e6' : '#4df2e4';
      blip(l, (px) => {
        g.moveTo(px, 58);
        g.bezierCurveTo(px + 5 * s, 58 + 12 * s, px + 11 * s, 58 + 16 * s, px + 10 * s, 58 + 24 * s);
        g.arc(px, 58 + 24 * s, 10 * s, 0, Math.PI);
        g.bezierCurveTo(px - 11 * s, 58 + 16 * s, px - 5 * s, 58 + 12 * s, px, 58);
      });
    }
    if (!v.riding) {
      g.fillStyle = '#ff6a4d';
      blip(v.skiff.pos, (px) => {
        g.moveTo(px - 17, 84);
        g.lineTo(px + 17, 84);
        g.lineTo(px + 10, 96);
        g.lineTo(px - 10, 96);
        g.closePath();
        g.moveTo(px, 58);
        g.lineTo(px + 14, 80);
        g.lineTo(px, 80);
      });
    }
    const aimed = v.led && marks.find((m) => m.p === v.target);
    if (aimed) {
      g.globalAlpha = 1;
      g.font = '700 27px "Alegreya Sans SC"';
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(51,41,74,.85)';
      g.fillStyle = '#fff';
      const px = clamp(x(aimed.a), 90, W - 90) + 34;
      g.textAlign = 'left';
      const t = `${Math.round(aimed.d)} m`;
      g.strokeText(t, px, 82);
      g.fillText(t, px, 82);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#ff6a4d';
    g.beginPath();
    g.moveTo(mid - 10, 2);
    g.lineTo(mid + 10, 2);
    g.lineTo(mid, 16);
    g.fill();
  }
  /** The tide glass: sea now, sea after the next lamp, and Oona's own height against both. */
  gauge(v) {
    const c = $('#gauge'),
      g = c.getContext('2d'),
      W = c.width,
      H = c.height,
      lo = -64,
      hi = 14,
      y = (h) => 40 + (1 - clamp((h - lo) / (hi - lo), 0, 1)) * (H - 80),
      L = 104,
      R = 148;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(51,41,74,.72)';
    g.beginPath();
    g.roundRect(L - 10, 22, R - L + 20, H - 44, 32);
    g.fill();
    g.save();
    g.beginPath();
    g.roundRect(L, 32, R - L, H - 64, 22);
    g.clip();
    const k = g.createLinearGradient(0, 40, 0, H - 40);
    k.addColorStop(0, '#dfe2a8');
    k.addColorStop(0.3, '#f3c795');
    k.addColorStop(0.55, '#cf7f88');
    k.addColorStop(0.8, '#5d4d92');
    k.addColorStop(1, '#2a2a66');
    g.fillStyle = k;
    g.fillRect(L, 0, R - L, H);
    g.fillStyle = '#27b5b2';
    g.fillRect(L, y(v.sea.level), R - L, H);
    if (!v.journey.done) {
      const n = v.journey.nextTide;
      g.fillStyle = 'rgba(39,181,178,.45)';
      g.fillRect(L, y(n), R - L, y(v.sea.level) - y(n));
      g.strokeStyle = 'rgba(255,255,255,.8)';
      g.lineWidth = 3;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.moveTo(L, y(n));
      g.lineTo(R, y(n));
      g.stroke();
      g.setLineDash([]);
    }
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (const t of TIDES) g.fillRect(R - 12, y(t) - 1, 12, 2.5);
    g.restore();
    const put = (t, h, ink) => {
      g.font = '700 27px "Alegreya Sans SC"';
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(51,41,74,.85)';
      g.strokeText(t, L - 16, h);
      g.fillStyle = ink;
      g.fillText(t, L - 16, h);
    };
    const own = y(v.pos.y);
    let sea = y(v.sea.level),
      nxt = y(v.journey.nextTide);
    if (Math.abs(sea - nxt) < 28) nxt = sea - 28;
    const near = (a, b) => (Math.abs(a - b) < 26 ? b + (a >= b ? 26 : -26) : a);
    put('Sea', sea, '#8ff7e6');
    if (!v.journey.done) put('Next', nxt, '#d5fffa');
    const oy = near(near(own, nxt), sea);
    put('You', oy, '#ffd27a');
    // while a surge is on its way: how high it will stand
    if (v.crest !== null) {
      const top = y(v.crest);
      g.fillStyle = `rgba(255,106,77,${0.55 + 0.35 * Math.sin(v.time * 7)})`;
      g.fillRect(L - 8, top - 4, R - L + 16, 8);
      if (Math.abs(top - oy) > 24) put('Surge', top, '#ff9b7d');
    }
    g.fillStyle = '#ffb51f';
    g.strokeStyle = '#33294a';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(R + 4, own);
    g.lineTo(R + 24, own - 12);
    g.lineTo(R + 24, own + 12);
    g.closePath();
    g.stroke();
    g.fill();
  }
  marks({ journey, traveller: { pos }, target }, plot) {
    const row = (p) => {
      const s = journey.places[p.id],
        d = Math.hypot(p.x - pos.x, p.z - pos.z),
        b = document.createElement('button'),
        risk = journey.atRisk().includes(p);
      b.className = target === p ? 'aim' : '';
      b.innerHTML = `<i class="${s.lit ? 'lit' : s.lost ? 'lost' : p.kind}"></i>${p.name}<span>${s.lit ? 'burning' : s.kept ? 'keepsake taken' : s.lost ? 'under the sea' : risk ? 'drowns next tide' : journey.guided ? `${(d / 1000).toFixed(1)} km` : ''}</span>`;
      b.onclick = () => plot(p);
      return b;
    };
    $('#marks').replaceChildren(...[HOME, ...LIGHTS, ...WONDERS].filter((p) => journey.places[p.id].known).map(row));
    const left = WONDERS.filter((w) => !journey.places[w.id].known).length,
      risk = journey.atRisk().filter((w) => journey.places[w.id].known);
    this.set(
      '#chartnote',
      journey.done
        ? 'All water now.'
        : `Click any mark or open ground to make for it. ${risk.length ? `The next lamp will drown ${risk.map((r) => r.name).join(', ')}.` : left ? `${left} wonder${left > 1 ? 's' : ''} still uncharted.` : 'Every wonder is on the chart.'}`,
    );
    this.set(
      '#key',
      `<li style="--c:#fff3d6;">Salt road</li>${target ? '<li style="--c:repeating-linear-gradient(90deg,#d23f2c 0 .4rem,transparent .4rem .65rem)">Your course</li>' : ''}<li style="--c:#4fb3b0">Sea now</li><li style="--c:repeating-linear-gradient(135deg,#1f86a4 0 .13rem,#eac2a0 .13rem .4rem)">Next tide</li>`,
    );
  }
  /** The last page: who came home, what came with them, and how far it was. */
  ledger(journey, traveller, skiff, word, again) {
    const el = $('#ledger'),
      km = (metres) => `${(metres / 1000).toFixed(1)} km`,
      wonders = WONDERS.filter((w) => journey.places[w.id].known).length;
    const people = FOLK.map((one) => {
      const dry = journey.folk[one.id] === 'warned';
      return `<li class="${dry ? 'dry' : ''}"><i></i>${one.name}<small>${dry ? 'warned in time' : 'got wet boots'}</small></li>`;
    });
    const things = shelf(journey).map((k) => `<li class="${k.kept ? 'kept' : ''}">${k.name}</li>`);
    el.innerHTML = `<small>The first evening with a sea</small><h2>The sea came home</h2><p>${word}</p>
<h3>On the hill</h3><ul class="people">${people.join('')}</ul>
<h3>On the shelf, ${journey.kept} of 11</h3><ul class="things">${things.join('')}</ul>
<p class="road">${km(skiff.sailed)} sailed and ${km(traveller.walked)} walked in ${Math.round(journey.time / 60)} minutes. ${wonders} of 10 wonders on the chart. ${journey.gathered} lumens burnt.${journey.peals.length ? ` The moon bells rang whole for you on ${journey.peals.length === 1 ? 'one shore' : `${journey.peals.length} shores`}.` : ''}</p>
<button>Sail the new sea</button>`;
    $('#hint').classList.remove('on');
    el.hidden = false;
    el.querySelector('button').onclick = () => {
      el.hidden = true;
      again();
    };
  }
}
