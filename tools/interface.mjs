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
  say('a click on a lamp plots a course to it', (await read(() => longEbb.game.target.id)) === 'marrow');
  await page.mouse.click(...at(-100, 300));
  const t = await read(() => longEbb.game.target);
  say('a click on open ground drops a flag there', t.id === 'mark' && Math.hypot(t.x + 100, t.z - 300) < 12, `${t.x.toFixed(0)},${t.z.toFixed(0)}`);
  await page.click('#marks button:nth-child(4)');
  say('the list plots too', (await read(() => longEbb.game.target.id)) === 'stilt');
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
  await page.keyboard.press('n');
  say('N mutes', await read(() => document.querySelector('#pause').hidden));
};
