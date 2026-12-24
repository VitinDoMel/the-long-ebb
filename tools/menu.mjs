// The menu with a real keyboard and mouse: every page, every option, the same on the title page and when becalmed, kept after a reload.
export default async ({ page, open, snap }) => {
  const read = (f, a) => page.evaluate(f, a),
    say = (n, ok, more = '') => {
      console.log(ok ? 'ok  ' : 'FAIL', n, more);
      if (!ok) process.exitCode = 1;
    },
    items = () => read(() => [...document.querySelectorAll('#menu > button')].map((b) => b.id).join(' ')),
    at = () => read(() => document.activeElement.id),
    press = async (...keys) => {
      for (const k of keys) await page.keyboard.press(k);
      await page.waitForTimeout(60);
    },
    fits = () =>
      read(() => {
        const r = document.querySelector('#menu').getBoundingClientRect();
        return {
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          of: innerHeight,
          ok: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
        };
      }),
    everywhere = async (what) => {
      for (const [width, height] of [
        [1920, 1080],
        [1366, 768],
        [1024, 768],
        [1280, 720],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(80);
        const f = await fits();
        say(`${what} fits ${width} by ${height}`, f.ok, `${f.top} to ${f.bottom}`);
      }
    },
    set = () => read(() => JSON.parse(localStorage.getItem('the-long-ebb-options')));
  await open('');
  await page.waitForTimeout(900);
  say('a first visit offers a new game', (await items()) === 'begin mode options keys' && (await at()) === 'begin', await items());
  await snap('menu-title');
  await everywhere('the first page');
  await press('ArrowUp');
  say('the arrows go round', (await at()) === 'keys');
  await press('Enter');
  say('Enter opens the controls', await page.isVisible('#menu dl'));
  await everywhere('the controls');
  await press('Escape');
  say('Esc goes back to where it was', (await at()) === 'keys');
  await press('ArrowUp', 'Enter');
  await everywhere('the options');
  await snap('menu-options');
  // volume, by keyboard and by mouse
  const gains = () =>
    read(() => {
      const s = longEbb.sound,
        v = { out: +s.out.gain.value.toFixed(3) };
      for (const k in s.faders) v[k] = +s.faders[k].dry.gain.value.toFixed(3);
      return v;
    });
  for (let k = 0; k < 10; k++) await press('ArrowLeft');
  await press('ArrowDown');
  for (let k = 0; k < 25; k++) await press('ArrowLeft');
  const slide = await page.locator('#opt-ambience').boundingBox();
  await page.mouse.click(slide.x + slide.width / 2, slide.y + slide.height / 2);
  await page.waitForTimeout(700);
  const g = await gains(),
    o = await set();
  say(
    'each fader moves its own sounds',
    g.out < 0.22 && g.out > 0.18 && g.music < 0.01 && g.effects > 0.98 && g.ambience > 0.2 && g.ambience < 0.32,
    `${JSON.stringify(g)} ${JSON.stringify(o)}`,
  );
  // the rest, all by keyboard
  await read(() => document.querySelector('#opt-mouse').focus());
  for (let k = 0; k < 4; k++) await press('ArrowRight');
  await press('ArrowDown', 'Enter', 'ArrowDown');
  const byHand = () => page.evaluate(() => longEbb.game.skiff.byHand);
  const handSail = await byHand();
  await press('Enter');
  const ownSail = await byHand();
  await press('Enter');
  say('the sail is trimmed by hand, or trims itself', handSail && !ownSail && (await byHand()));
  await press('ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowRight');
  const big = await read(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await everywhere('the options in large writing');
  await press('ArrowLeft');
  const plain = await read(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  say('writing grows and shrinks', Math.abs(big / plain - 1.2) < 0.02, `${plain} ${big}`);
  say('the picture stays on the step chosen', await read(() => longEbb.quality.level === 2 && longEbb.quality.fixed));
  await press('ArrowDown', 'Enter');
  await page.waitForTimeout(500);
  say('full screen is asked for', (await set()).full, `granted: ${await read(() => Boolean(document.fullscreenElement))}`);
  await press('Enter');
  await press('Escape', 'ArrowUp');
  const mode = () => read(() => [longEbb.game.journey.guided, document.querySelector('#mode').firstChild.textContent].join(' '));
  const first = await mode();
  await press('Enter');
  const second = await mode();
  await press('Enter');
  say(
    'Explore to begin with, Guided for the asking',
    [first, second, await mode()].join() === 'false Explore,true Guided,false Explore',
    `${first}, ${second}`,
  );
  say('and the chart gives nothing away yet', await read(() => !longEbb.game.journey.places.far.known));
  await press('ArrowUp', 'Enter');
  await page.waitForTimeout(400);
  say('New game starts it', await read(() => longEbb.game.mode === 'play' && document.querySelector('#title').hidden));
  const look = () => read(() => ({ yaw: longEbb.game.rig.yaw, pitch: longEbb.game.rig.pitch }));
  const turn = await read(() => {
    const { rig } = longEbb.game,
      a = [rig.yaw, rig.pitch];
    rig.look(100, 100);
    return [rig.yaw - a[0], rig.pitch - a[1]];
  });
  say(
    'mouse speed and inverted height are felt',
    Math.abs(turn[0] - 0.23 * 1.2) < 0.01 && turn[1] < -0.2,
    JSON.stringify(turn.map((v) => +v.toFixed(3))),
  );
  await look();
  const lit = await read(() => {
    const { game } = longEbb,
      first = game.target?.id;
    game.journey.places.penny.lit = true;
    game.lead();
    const after = game.target;
    game.guide(true);
    const led = game.target?.id;
    game.guide(false);
    return { first, after, led };
  });
  say('Explore leads to the first lamp only, Guided to the next', lit.first === 'penny' && lit.after === null && lit.led, JSON.stringify(lit));
  // the mouse, given and refused by a stand-in that follows Chrome's rules: not within 1.3 s of Esc, and only after a key or a click
  await read(() => {
    const m = (window.mouse = { held: null, left: -1e9, asked: 0, refused: 0, hand: performance.now() });
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => m.held });
    const tell = () => document.dispatchEvent(new Event('pointerlockchange'));
    for (const e of ['keydown', 'mousedown']) addEventListener(e, (k) => k.code !== 'Escape' && (m.hand = performance.now()), true);
    Element.prototype.requestPointerLock = function () {
      m.asked++;
      const now = performance.now();
      if (now - m.left < 1300 || now - m.hand > 4900) {
        m.refused++;
        return Promise.reject(new DOMException('refused', 'SecurityError'));
      }
      m.held = this;
      setTimeout(tell);
      return Promise.resolve();
    };
    document.exitPointerLock = () => {
      m.held = null;
      setTimeout(tell);
    };
    m.esc = () => {
      m.left = performance.now();
      m.hand = -1e9;
      m.held = null;
      tell();
    };
  });
  const mouse = () =>
    read(() => ({ held: Boolean(mouse.held), asked: mouse.asked, refused: mouse.refused, paused: !document.querySelector('#pause').hidden }));
  await page.mouse.click(640, 200);
  await page.waitForTimeout(100);
  say('a click takes the mouse', (await mouse()).held);
  await read(() => mouse.esc());
  await page.waitForTimeout(100);
  const stopped = await mouse();
  await page.click('#resume');
  await page.waitForTimeout(500);
  const early = await mouse();
  await page.waitForTimeout(1500);
  const late = await mouse();
  say(
    'Sail on by click: refused at first, held by itself soon after, never paused again',
    stopped.paused && !early.held && early.refused > 0 && !early.paused && late.held && !late.paused,
    JSON.stringify([early, late]),
  );
  await read(() => mouse.esc());
  await page.waitForTimeout(400);
  await press('Escape');
  await page.waitForTimeout(2800);
  const loose = await mouse(),
    yaw = () => read(() => longEbb.game.rig.yaw);
  await page.mouse.move(700, 300);
  const y0 = await yaw();
  await page.mouse.move(760, 300);
  await page.waitForTimeout(80);
  const y1 = await yaw();
  say(
    'Sail on by Esc: the loose mouse already turns the view',
    !loose.held && !loose.paused && Math.abs(y1 - y0) > 0.05,
    `${JSON.stringify(loose)} ${(y1 - y0).toFixed(2)}`,
  );
  await page.keyboard.down('w');
  await page.waitForTimeout(350);
  await page.keyboard.up('w');
  const y2 = await yaw();
  say(
    'and the first step takes it, without a jump',
    (await mouse()).held && !(await mouse()).paused && Math.abs(y2 - y1) < 0.01,
    JSON.stringify(await mouse()),
  );
  await read(() => {
    delete document.pointerLockElement;
    delete document.exitPointerLock;
    Element.prototype.requestPointerLock = () => Promise.resolve();
    document.dispatchEvent(new Event('pointerlockchange'));
  });
  if (await page.isVisible('#pause')) await page.click('#resume');
  // becalmed: the same menu
  await page.waitForTimeout(300);
  await press('Escape');
  await page.waitForTimeout(100);
  say('Esc opens the same menu', (await page.isVisible('#pause')) && (await items()) === 'resume begin mode options keys leave', await items());
  await snap('menu-pause');
  await everywhere('the becalmed page');
  const t0 = await read(() => longEbb.game.time);
  await page.waitForTimeout(400);
  say('and the world stands still', (await read(() => longEbb.game.time)) === t0);
  await press('Escape');
  await page.waitForTimeout(200);
  say('Esc again sails on', !(await page.isVisible('#pause')) && (await read(() => longEbb.game.time)) > t0);
  await page.waitForTimeout(300);
  await press('Escape');
  await page.click('#options');
  await page.click('#back');
  await page.click('#begin');
  say('a new game has to be confirmed', (await page.isVisible('#sure')) && (await at()) === 'back');
  await press('Enter');
  say('and keeping the old one is the first answer', (await at()) === 'begin' && (await read(() => longEbb.game.mode)) === 'play');
  await press('n');
  say('N mutes here too', await read(() => longEbb.sound.muted));
  // leave, come back, and everything set is still set
  await read(() => void (longEbb.game.journey.lumens = 5));
  await Promise.all([page.waitForNavigation(), page.click('#leave')]);
  await page.waitForFunction(() => window.longEbb && document.querySelector('#resume'), null, { timeout: 30000 });
  await page.waitForTimeout(900);
  const back = await read(() => ({
    first: document.activeElement.id,
    size: getComputedStyle(document.documentElement).getPropertyValue('--size'),
    level: longEbb.quality.level,
    master: longEbb.sound.levels.master,
    explore: !longEbb.game.journey.guided,
  }));
  say(
    'saved: Continue comes first and the options are kept',
    back.first === 'resume' && back.level === 2 && back.master === 0.5 && back.explore,
    JSON.stringify(back),
  );
  await everywhere('the first page with a saved game');
  await press('Enter');
  await page.waitForTimeout(400);
  say('Continue carries on', await read(() => longEbb.game.mode === 'play' && longEbb.game.journey.lumens === 5 && longEbb.game.target === null));
  // and a new game over a saved one
  await press('Escape');
  await page.waitForTimeout(100);
  await page.click('#begin');
  await Promise.all([page.waitForNavigation(), page.click('#sure')]);
  await page.waitForFunction(() => window.longEbb && document.querySelector('#begin'), null, { timeout: 30000 });
  await page.waitForTimeout(700);
  say('begun again, nothing is left of the old journey', (await items()) === 'begin mode options keys');
};
