// What the player has set, kept between games and apart from the journey itself.
const KEY = 'the-long-ebb-options';

export const settings = {
  master: 1,
  music: 1,
  effects: 1,
  ambience: 1,
  mouse: 1, // how far the view turns for the same stroke
  invert: false,
  sail: true, // trimmed by hand; false: it trims itself
  quality: -1, // a step of quality.js, or -1: as good as the machine keeps up with
  size: 1, // of everything written on the screen
  full: false, // asked for again each time the game goes on
};
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(KEY)));
} catch {
  /* nothing kept, or nothing legible */
}
export function keep(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* private window: good for this visit */
  }
}
