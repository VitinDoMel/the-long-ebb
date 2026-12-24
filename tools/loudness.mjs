// Listens to the last thing before the speakers, in real time: how loud each scene is, whether anything clips, whether the hymn is ever cut off.
// PART=play: sailing, walking, a lamp. PART=end: the whole homecoming into the ledger. PART=skip: the same, left early with Space.
const ok = (what, good, more = '') => console.log(`${good ? 'ok' : 'FAIL'}  ${what} ${more}`);
const db = (v) => (20 * Math.log10(Math.max(v, 1e-5))).toFixed(1);

export default async ({ page, open }) => {
  const part = process.env.PART ?? 'end';
  await open('');
  await page.click('#begin');
  await page.evaluate(async () => {
    const { sound: s } = longEbb.game,
      c = s.ctx,
      ear = c.createScriptProcessor(4096, 1, 1);
    window.heard = [];
    let last = 0;
    ear.onaudioprocess = (e) => {
      const d = e.inputBuffer.getChannelData(0);
      let peak = 0,
        sum = 0,
        jump = 0;
      for (const v of d) {
        peak = Math.max(peak, Math.abs(v));
        jump = Math.max(jump, Math.abs(v - last));
        sum += v * v;
        last = v;
      }
      window.heard.push({ at: c.currentTime, peak, jump, power: sum / d.length });
    };
    s.end.connect(ear);
    ear.connect(c.destination);
    window.rate = c.sampleRate;
    const g = longEbb.game,
      j = g.journey;
    for (const l of g.world.lighthouses.list) if (l.place.id !== 'home') j.places[l.place.id].lit = true;
    Object.assign(j, { lumens: 5, boarded: true, taught: ['walk', 'sail', 'wind', 'drops', 'dry', 'brake', 'climb'] });
    for (const id of ['tam', 'quill', 'bray', 'pell', 'hob', 'ines']) j.folk[id] = 'warned';
    g.world.sea.setStep(6, true);
  });
  const listen = async (seconds) => {
    await page.evaluate(() => (window.heard.length = 0));
    await page.waitForTimeout(seconds * 1000);
    return page.evaluate(() => window.heard.slice());
  };
  const sum = (w) => ({
    peak: Math.max(...w.map((x) => x.peak)),
    rms: Math.sqrt(w.reduce((a, x) => a + x.power, 0) / w.length),
    jump: Math.max(...w.map((x) => x.jump)),
  });
  const tell = (name, w) => {
    const r = sum(w);
    ok(name, r.peak < 0.98 && r.rms > 0.004, `peak ${db(r.peak)} dB, loudness ${db(r.rms)} dB, steepest step ${r.jump.toFixed(3)}`);
    const loud = w.reduce((a, x) => (x.jump > a.jump ? x : a));
    if (loud.jump > 0.1) console.log(`      steepest at ${loud.at.toFixed(1)} s on the sound clock, peak there ${loud.peak.toFixed(2)}`);
    return r;
  };
  const lamp = () =>
    page.evaluate(() => {
      const g = longEbb.game,
        home = g.world.lighthouses.list.find((l) => l.place.id === 'home');
      longEbb.input.held.clear();
      g.traveller.riding = false;
      g.traveller.place(home.place.x + 3, home.place.z);
      g.traveller.pos.y = home.top;
      g.lightLamp(home);
    });
  await page.waitForTimeout(3000);
  if (part === 'play') {
    tell('standing on the hill', await listen(6));
    await page.evaluate(() => {
      const g = longEbb.game;
      g.skiff.place(60, 480, -1.2);
      g.traveller.riding = true;
      g.world.wind.base = -0.7;
      longEbb.input.held.add('KeyW');
    });
    await page.waitForTimeout(3000);
    tell('sailing on the sea', await listen(8));
    await page.evaluate(() => longEbb.game.sound.play('lamp'));
    tell('a lamp catching, under sail', await listen(6));
    await page.evaluate(() => ['whale-splash', 'splash', 'stomp', 'bump', 'found', 'keep', 'whale'].forEach((n) => longEbb.game.sound.play(n)));
    tell('seven loud things at once', await listen(4));
    await page.evaluate(() => {
      const { sound } = longEbb.game;
      let run = 24;
      const go = setInterval(() => (run++ < 60 ? sound.light(run) : clearInterval(go)), 180);
      sound.play('peal');
      sound.play('lumen');
    });
    tell('the lights of the course at full speed, over a peal', await listen(6));
    return;
  }
  const before = tell('before the lamp', await listen(4));
  await page.evaluate(() => (window.heard.length = 0));
  await lamp();
  const from = await page.evaluate(() => longEbb.game.sound.ctx.currentTime);
  if (part === 'skip') {
    await page.waitForTimeout(6000);
    await page.evaluate(() => longEbb.input.fresh.add('Space'));
  }
  await page.waitForTimeout(part === 'skip' ? 9000 : 34000);
  const all = await page.evaluate(() => window.heard.slice()),
    span = (a, b) => all.filter((x) => x.at - from >= a && x.at - from < b);
  const names =
    part === 'skip'
      ? [
          ['hymn', 0.5, 6],
          ['fading', 6, 9],
          ['ledger', 9, 15],
        ]
      : [
          ['the lamp', 0.5, 7],
          ['neighbours', 7, 13.5],
          ['whales', 13.5, 26],
          ['last chord', 26, 30],
          ['ledger', 30, 34],
        ];
  const heard = names.map(([n, a, b]) => tell(n, span(a, b)));
  const levels = [before, ...heard].map((r) => Number(db(r.rms)));
  ok('no scene leaps out or drops away', Math.max(...levels) - Math.min(...levels) < 14, `${Math.min(...levels)} to ${Math.max(...levels)} dB`);
  // a tune that is cut off falls by a lot within one block; one that fades does not
  let worst = 0,
    when = 0;
  for (let i = 1; i < all.length; i++) {
    const fall = Math.sqrt(all[i - 1].power) - Math.sqrt(all[i].power);
    if (fall > worst) [worst, when] = [fall, all[i].at - from];
  }
  console.log(`      largest fall between two blocks: ${worst.toFixed(3)} at ${when.toFixed(1)} s`);
  const second = [];
  for (let t = 0; t < (part === 'skip' ? 15 : 34); t++)
    second.push(db(Math.sqrt(span(t, t + 1).reduce((a, x) => a + x.power, 0) / Math.max(1, span(t, t + 1).length))));
  console.log(`      loudness second by second: ${second.join(' ')}`);
};
