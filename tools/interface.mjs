// Uses the real keyboard and mouse: walk, board, sail, open the chart, plot by clicking, close it, reload and carry on.
export default async ({ page, open, snap }) => {
  const read = (f) => page.evaluate(f),
    say = (n, ok, more = '') => {
      console.log(ok ? 'ok  ' : 'FAIL', n, more);
      if (!ok) process.exitCode = 1;
    };
  await open('');
  await page.click('#begin');
  await page.waitForTimeout(400);
  const a = await read(() => longEbb.game.traveller.pos.toArray());
  await page.keyboard.down('w');
  await page.waitForTimeout(700);
  await page.keyboard.up('w');
  const b = await read(() => longEbb.game.traveller.pos.toArray());
  say('W walks', Math.hypot(a[0] - b[0], a[2] - b[2]) > 1.5);
  await read(() => {
    const g = longEbb.game;
    g.traveller.place(g.skiff.pos.x + 3, g.skiff.pos.z + 1);
  });
  await page.waitForTimeout(200);
  await page.keyboard.press('e');
  await page.waitForTimeout(150);
  say('E boards the skiff', await read(() => longEbb.game.traveller.riding));
  await page.keyboard.down('w');
  await page.waitForTimeout(2500);
  say('W sails', (await read(() => longEbb.game.skiff.speed)) > 6, `${(await read(() => longEbb.game.skiff.speed)).toFixed(1)} m/s`);
  await page.keyboard.up('w');
  await page.keyboard.press('m');
  await page.waitForTimeout(300);
  say('M opens the chart', await page.isVisible('#sheet'));
  const box = await page.locator('#sheet').boundingBox(),
    at = (x, z) => [box.x + 8 + ((x + 1200) / 2400) * (box.width - 16), box.y + 8 + ((z + 1200) / 2400) * (box.height - 16)];
  await page.mouse.click(...at(520, 520));
  say('a click where a lamp has not been found gives nothing away', (await read(() => longEbb.game.target.id)) === 'mark');
  // found now: the chart is closed and opened again to draw it
  await page.keyboard.press('m');
  await page.waitForTimeout(200);
  await read(() => ['marrow', 'stilt'].forEach((id) => (longEbb.game.journey.places[id].known = true)));
  await page.keyboard.press('m');
  await page.waitForTimeout(200);
  await page.mouse.click(...at(520, 520));
  say('a click on a lamp marks it', (await read(() => longEbb.game.target.id)) === 'marrow');
  await page.mouse.click(...at(-100, 300));
  const t = await read(() => longEbb.game.target);
  say('a click on open ground drops a flag there', t.id === 'mark' && Math.hypot(t.x + 100, t.z - 300) < 12, `${t.x.toFixed(0)},${t.z.toFixed(0)}`);
  await page.click('#marks button:nth-child(4)');
  say('the list marks too', (await read(() => longEbb.game.target.id)) === 'stilt');
  await snap('ui-chart');
  await page.keyboard.press('m');
  await page.waitForTimeout(200);
  say('M closes it', !(await page.isVisible('#sheet')));
  await page.keyboard.down('s');
  await page.waitForTimeout(3500);
  await page.keyboard.up('s');
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  say('E steps off', !(await read(() => longEbb.game.traveller.riding)));
  await read(() => {
    const g = longEbb.game;
    g.journey.lumens = 7;
    g.journey.places.penny.lit = true;
    g.journey.save(() => g.extra());
  });
  const spot = await read(() => longEbb.game.traveller.pos.toArray());
  await open('');
  await page.waitForTimeout(300);
  await page.click('#resume');
  await page.waitForTimeout(500);
  const s = await read(() => ({
    l: longEbb.game.journey.lumens,
    p: longEbb.game.traveller.pos.toArray(),
    sea: longEbb.game.world.sea.level,
    lit: longEbb.game.journey.lit,
  }));
  say(
    'a saved voyage carries on',
    s.l === 7 && s.lit === 1 && Math.abs(s.sea + 55) < 0.1 && Math.hypot(s.p[0] - spot[0], s.p[2] - spot[2]) < 4,
    JSON.stringify(s),
  );
  // the pause page offers the lights, and takes them back
  const guided = async () => {
    // the mouse is never really held in a test: say that it was let go
    await read(() => document.dispatchEvent(new Event('pointerlockchange')));
    await page.waitForTimeout(200);
    if (!(await page.isVisible('#pause'))) return null;
    await page.click('#mode');
    await page.click('#resume');
    await page.waitForTimeout(200);
    return read(() => [longEbb.game.journey.guided, longEbb.game.route.points.length > 5, document.querySelector('#pause').hidden]);
  };
  const on = await guided(),
    off = await guided();
  say(
    'the pause page turns the guiding lights on and off',
    String(on) === 'true,true,true' && String(off) === 'false,false,true',
    JSON.stringify([on, off]),
  );
  await page.keyboard.press('n');
  say('N mutes', await read(() => document.querySelector('#pause').hidden));
};
