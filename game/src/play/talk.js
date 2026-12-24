// Conversations: one page at a time. E turns the page, Esc or walking away ends it at once, and the last page is the end.
const EARSHOT = 5.5, // metres at which she has walked away
  AGAIN = 8; // metres she must have gone before the same person has anything new to say

export class Talk {
  constructor(hud, sound) {
    this.hud = hud;
    this.sound = sound;
    this.with = null;
    this.spent = null; // who has just finished, while she is still beside them
  }
  get on() {
    return Boolean(this.with);
  }
  /** who: { id, name, trade, pos }; pages: what they say; foot: a line under the last page. */
  begin(who, pages, foot = '') {
    this.with = who;
    this.pages = pages;
    this.page = 0;
    this.foot = foot;
    this.show();
  }
  show() {
    const last = this.page === this.pages.length - 1;
    this.hud.letter(this.with.name, this.with.trade, this.pages[this.page], last ? this.foot : '', 1e9, last ? 'Goodbye' : 'Go on');
    this.sound.play('page');
  }
  next() {
    if (++this.page < this.pages.length) this.show();
    else this.end();
  }
  end() {
    if (!this.with) return;
    this.spent = this.with;
    this.with = null;
    this.hud.dismiss();
  }
  /** Is there any point in talking to them now? Not twice in one breath. */
  fresh(id) {
    return this.spent?.id !== id;
  }
  update(pos) {
    if (this.with && this.with.pos.distanceTo(pos) > EARSHOT) this.end();
    if (this.spent && this.spent.pos.distanceTo(pos) > AGAIN) this.spent = null;
  }
}
/** Cut a speech into pages of a sentence or two. */
export function pagesOf(speech) {
  const pages = [''];
  for (const s of speech.match(/[^.?!]+[.?!]+\s*/g) ?? [speech]) {
    if (pages.at(-1) && (pages.at(-1) + s).length > 92) pages.push('');
    pages[pages.length - 1] += s;
  }
  return pages.map((p) => p.trim());
}
