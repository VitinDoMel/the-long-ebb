// The end of the tale: every scene of the homecoming, the ledger, the sea after it; then again skipped with Space, and again from a saved game.
const ok = (what, good, more = '') => console.log(`${good ? 'ok' : 'FAIL'}  ${what} ${more}`);
const lastLamp = async () => {
  window.requestAnimationFrame = () => 0;
  const g = longEbb.game,
    j = g.journey,
    { LIGHTS, WONDERS } = await import('/src/places.js'),
    { setHour } = await import('/src/world/atmosphere.js');
  for (const l of g.world.lighthouses.list)
    if (l.place.id !== 'home') {
      j.places[l.place.id].lit = true;
      l.lamp.light(true);
    }
  WONDERS.forEach((w, i) => Object.assign(j.places[w.id], { known: true, kept: i % 3 !== 0 }));
  for (const id of ['tam', 'quill', 'pell', 'ines']) j.folk[id] = 'warned';
  Object.assign(j, { lumens: 5, gathered: 34, boarded: true, time: 3000, taught: ['walk', 'sail', 'wind', 'drops', 'dry', 'brake', 'climb'] });
  g.world.sea.setStep(LIGHTS.length, true);
  const home = g.world.lighthouses.list.find((l) => l.place.id === 'home');
  g.traveller.place(home.place.x + 3, home.place.z);
  g.traveller.pos.y = home.top;
  setHour(10);
  window.go = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 30) longEbb.advance(1 / 30);
    longEbb.present(1 / 30);
  };
  window.go(1);
  g.lightLamp(home);
};
const state = () => {
  const g = longEbb.game,
    ledger = document.querySelector('#ledger');
  return {
    text: document.querySelector('#banner strong').textContent,
    ledger: !ledger.hidden,
    fits: ledger.getBoundingClientRect().top >= 0 && ledger.scrollHeight <= ledger.clientHeight + 1,
    whales: g.world.whales.home,
    playing: !g.finale && !g.rig.scene,
    hour: g.finale?.hour,
  };
};

export default async ({ page, open, snap }) => {
  await open('');
  await page.click('#begin');
  await page.evaluate(lastLamp);
  let now = 0;
  for (const [at, title] of [
    [3, 'The Mother Lamp'],
    [8.6, 'Everyone is home'],
    [12.4, 'Everyone is home'],
    [16, 'Everyone is home'], // the words are put away for the first leap
    [19, 'They came back for her'],
    [23.5, 'They came back for her'],
  ]) {
    await page.evaluate((s) => window.go(s), at - now);
    now = at;
    await page.waitForTimeout(900);
    await snap(`end-${at}`);
    const s = await page.evaluate(state);
    ok(`second ${at}`, s.text === title && !s.ledger, s.text);
  }
  await page.evaluate(() => window.go(4));
  await page.waitForTimeout(900);
  await snap('end-ledger');
  let s = await page.evaluate(state);
  ok('ledger shown and fits the window', s.ledger && s.fits);
  await page.setViewportSize({ width: 800, height: 450 });
  ok('ledger fits a small window', (await page.evaluate(state)).fits);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('#ledger button');
  s = await page.evaluate(state);
  ok('free to sail afterwards', s.playing && !s.ledger && s.whales);
  await page.evaluate(() => {
    const g = longEbb.game;
    g.traveller.riding = true;
    g.skiff.place(120, 560, -1.6);
    g.world.wind.base = -1.2;
    longEbb.input.held.add('KeyW');
    window.go(16);
    g.journey.save(() => g.extra());
  });
  const near = await page.evaluate(() => Math.min(...longEbb.game.world.whales.pod.map((w) => w.root.position.distanceTo(longEbb.game.skiff.pos))));
  ok('whales swim with the skiff', near < 160, `${near.toFixed(0)} m`);
  await snap('end-sea');
  await open('');
  await page.click('#resume');
  await page.waitForTimeout(300);
  ok('whales are there in a saved game', (await page.evaluate(state)).whales);
  await page.evaluate(() => localStorage.clear());
  await open('');
  await page.click('#begin');
  await page.evaluate(lastLamp);
  await page.evaluate(() => {
    window.go(2);
    longEbb.input.fresh.add('Space');
    window.go(0.3);
  });
  s = await page.evaluate(state);
  ok('Space skips to the ledger, whales kept', s.ledger && s.whales);
};
