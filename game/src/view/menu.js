// The one menu: on the title page and whenever the game is becalmed. Arrows, Enter and Esc work it as well as the mouse does.
import { settings, keep } from './settings.js';
import { clamp } from '../kit/random.js';

const KEYS = [
  ['W A S D', 'walk, or set the sail and steer'],
  ['Z X, Wheel', 'aboard: haul the sail in, let it out'],
  ['Mouse', 'look around; Shift and wheel, nearer or farther'],
  ['Shift', 'run'],
  ['Space', 'jump; hold in the air to glide; hop the skiff'],
  ['E', 'board, light, take, talk'],
  ['Right mouse, Q', 'raise the spyglass'],
  ['M', 'open the chart and choose a mark'],
  ['R', 'whistle for the skiff'],
  ['N', 'mute'],
  ['Esc', 'end a talk, or open this menu'],
];
const onOff = [
  [false, 'Off'],
  [true, 'On'],
];
const ROWS = [
  { id: 'master', name: 'Volume', least: 0, most: 1 },
  { id: 'music', name: 'Music', least: 0, most: 1 },
  { id: 'effects', name: 'Effects', least: 0, most: 1 },
  { id: 'ambience', name: 'Wind and sea', least: 0, most: 1 },
  { id: 'mouse', name: 'Mouse speed', least: 0.2, most: 2.5 },
  { id: 'invert', name: 'Invert up and down', choices: onOff },
  {
    id: 'sail',
    name: 'Sail',
    choices: [
      [true, 'By hand: faster, well trimmed'],
      [false, 'Trims itself'],
    ],
  },
  {
    id: 'quality',
    name: 'Picture',
    choices: [
      [-1, 'Automatic'],
      [0, 'Finest'],
      [1, 'Fine'],
      [2, 'Medium'],
      [3, 'Light'],
      [4, 'Lightest'],
    ],
  },
  {
    id: 'size',
    name: 'Size of writing',
    choices: [
      [0.85, 'Small'],
      [1, 'Normal'],
      [1.2, 'Large'],
    ],
  },
  { id: 'full', name: 'Full screen', choices: onOff },
];

export class Menu {
  /** does: { carryOn, setOut, leave, guided(), guide(on), apply(name), mute() } */
  constructor(box, does) {
    Object.assign(this, { box, does, page: '', paused: false, opened: 0 });
    addEventListener('keydown', (e) => this.key(e), true); // first in line: nothing typed here reaches the game
  }
  /** Show it in `home`. `saved`: there is a journey to carry on with. */
  open(home, { paused, saved }) {
    home.append(this.box);
    Object.assign(this, { paused, saved, opened: performance.now() });
    this.turn('main');
  }
  close() {
    this.page = '';
  }
  /** Every page is a list of things to do, with whatever has to be said above it. */
  turn(page, from) {
    this.page = page;
    const { box, does, saved, paused } = this;
    box.replaceChildren();
    box.dataset.page = page;
    const button = (id, text, run) => {
      const b = document.createElement('button');
      Object.assign(b, { id, innerHTML: text, onclick: run });
      box.append(b);
      return b;
    };
    const head = (title, text = '') => box.insertAdjacentHTML('beforeend', `<h2>${title}</h2>${text && `<p>${text}</p>`}`);
    if (page === 'main') {
      if (saved) button('resume', paused ? 'Sail on' : 'Continue', does.carryOn);
      button('begin', 'New game', () => (saved ? this.turn('sure') : does.setOut()));
      const way = () =>
        does.guided() ? 'Guided<small>lights lead to every lamp</small>' : 'Explore<small>after the first lamp, find your own way</small>';
      const mode = button('mode', way(), () => {
        does.guide(!does.guided());
        mode.innerHTML = way();
      });
      button('options', 'Options', () => this.turn('options'));
      button('keys', 'Controls', () => this.turn('controls'));
      if (paused) button('leave', 'Save and leave', does.leave);
    } else if (page === 'sure') {
      head('Begin again?', 'The journey you have now will be lost.');
      button('back', 'Keep it', () => this.back());
      button('sure', 'Begin again', does.setOut);
    } else if (page === 'options') {
      head('Options');
      for (const row of ROWS) box.append(this.row(row));
      button('back', 'Back', () => this.back());
    } else {
      head('Controls');
      box.insertAdjacentHTML('beforeend', `<dl>${KEYS.map(([k, v]) => `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join('')}</dl>`);
      button('back', 'Back', () => this.back());
    }
    (box.querySelector(from ?? 'button, input') ?? box.querySelector('button')).focus({ preventScroll: true });
  }
  back() {
    const from = { options: '#options', controls: '#keys', sure: '#begin' }[this.page];
    this.turn('main', from);
  }
  /** One option: a slider, or a button that goes round its choices. */
  row({ id, name, least, most, choices }) {
    const line = document.createElement('label');
    line.innerHTML = `<span>${name}</span>${choices ? `<button id="opt-${id}"></button>` : `<input id="opt-${id}" type="range" min="${least}" max="${most}" step="0.05"><b></b>`}`;
    const it = line.querySelector('button, input');
    if (choices) it.onclick = () => this.step(id, 1, true);
    else {
      it.value = settings[id];
      it.oninput = () => this.put(id, Number(it.value));
    }
    this.label(id, line);
    return line;
  }
  label(id, line = this.box.querySelector(`#opt-${id}`)?.parentElement) {
    if (!line) return;
    const { choices } = ROWS.find((r) => r.id === id);
    if (choices) line.querySelector('button').textContent = choices.find(([v]) => v === settings[id])?.[1] ?? choices[0][1];
    else {
      line.querySelector('b').textContent = `${Math.round(settings[id] * 100)}%`;
      const { least, most } = ROWS.find((r) => r.id === id);
      line.querySelector('input').style.setProperty('--full', `${((settings[id] - least) / (most - least)) * 100}%`);
    }
  }
  put(id, value) {
    keep(id, value);
    this.does.apply(id);
    this.label(id);
  }
  /** Left and right, or a click: the next choice. */
  step(id, by, round = false) {
    const { choices, least, most } = ROWS.find((r) => r.id === id);
    if (choices) {
      const k = choices.findIndex(([v]) => v === settings[id]) + by;
      this.put(id, choices[round ? (k + choices.length) % choices.length : clamp(k, 0, choices.length - 1)][0]);
    } else {
      this.put(id, clamp(Math.round((settings[id] + by * 0.05) * 20) / 20, least, most));
      this.box.querySelector(`#opt-${id}`).value = settings[id];
    }
  }
  key(e) {
    if (!this.page || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.code)) return;
    e.stopImmediatePropagation();
    const at = document.activeElement,
      all = [...this.box.querySelectorAll('button, input')],
      go = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code],
      turn = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (go) {
      e.preventDefault();
      all[(all.indexOf(at) + go + all.length) % all.length].focus();
    } else if (turn && at?.id.startsWith('opt-')) {
      e.preventDefault();
      this.step(at.id.slice(4), turn);
    } else if (e.code === 'KeyN' && !e.repeat) this.does.mute();
    else if (e.code === 'Escape' && !e.repeat && performance.now() - this.opened > 300) {
      // the press that opened it may still be on its way
      if (this.page !== 'main') this.back();
      else if (this.paused) this.does.carryOn();
    }
  }
}
