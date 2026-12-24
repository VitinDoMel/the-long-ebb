// The same newcomer, on past the landing: steps off when told, follows the course lights to the gate, then keeps climbing.
export default async ({ page, open, snap }) => {
  await open('');
  await page.click('#begin');
  await page.waitForTimeout(200);
  await page.evaluate(async () => {
    window.drops = (await import(new URL('./src/view/readings.js', location.href))).drops;
  });
  const run = (secs) =>
    page.evaluate((secs) => {
      const g = longEbb.game,
        inp = longEbb.input,
        S = (window.S ??= { t: 0, log: [], hint: '', stage: 'sail', still: 0 }),
        wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      window.requestAnimationFrame = () => 0;
      S.log = [];
      for (let c = 0; c < secs && !g.journey.lit; c += 1 / 60) {
        S.t += 1 / 60;
        const t = g.traveller,
          s = g.skiff,
          r = g.route,
          prompt = document.querySelector('#prompt').classList.contains('on') ? document.querySelector('#prompt').textContent : '';
        inp.held.clear();
        const h = document.querySelector('#hint'),
          txt = h.classList.contains('on') ? h.textContent : '';
        if (txt !== S.hint) {
          S.hint = txt;
          if (txt) S.log.push(`${S.t.toFixed(0)}s hint: ${txt}`);
        }
        if (g.freeze <= 0) {
          if (!t.riding && !g.journey.boarded) {
            g.rig.yaw = Math.atan2(s.pos.z - t.pos.z, s.pos.x - t.pos.x);
            inp.held.add('KeyW');
            if (prompt.includes('Board')) inp.fresh.add('KeyE');
          } else if (t.riding) {
            const drop = drops(g)[0],
              goal = drop ?? g.target,
              a = wrap(Math.atan2(goal.z - s.pos.z, goal.x - s.pos.x) - s.heading),
              left = Math.hypot(g.target.x - s.pos.x, g.target.z - s.pos.z);
            inp.held.add(!drop && left < 45 ? 'KeyS' : 'KeyW');
            if (a > 0.08) inp.held.add('KeyD');
            if (a < -0.08) inp.held.add('KeyA');
            if (!drop && left < 45 && prompt.includes('Step off')) {
              inp.fresh.add('KeyE');
              S.log.push(`${S.t.toFixed(0)}s stepped off ${left.toFixed(0)} m from the tower`);
            }
          } else {
            if (prompt.includes('wind')) {
              // the wheel: stand still and keep hold of it
              inp.held.clear();
              inp.held.add('KeyE');
              longEbb.advance(1 / 60);
              continue;
            }
            if (prompt.includes('Pour')) {
              inp.fresh.add('KeyE');
              S.log.push(`${S.t.toFixed(0)}s prompt: ${prompt}`);
            }
            const G = g.target.gate,
              a = Math.atan2(t.pos.z - g.target.z, t.pos.x - g.target.x),
              d = Math.hypot(t.pos.x - g.target.x, t.pos.z - g.target.z),
              up = S.stage === 'climb',
              next = r.points[r.passed + 1] ?? r.points.at(-1),
              end = r.points.at(-1);
            if (!up && Math.hypot(end.x - t.pos.x, end.z - t.pos.z) < 1.4) {
              S.stage = 'climb';
              S.log.push(`${S.t.toFixed(0)}s at the gate`);
            }
            const aim = up
              ? { x: g.target.x + Math.cos(a + 0.35) * G.reach, z: g.target.z + Math.sin(a + 0.35) * G.reach }
              : Math.hypot(next.x - t.pos.x, next.z - t.pos.z) < 1
                ? end
                : next;
            g.rig.yaw = Math.atan2(aim.z - t.pos.z, aim.x - t.pos.x);
            inp.held.add('KeyW');
            if (S.stage === 'walk') inp.held.add('ShiftLeft');
          }
        }
        longEbb.advance(1 / 60);
      }
      longEbb.present(1);
      S.log.push(`${S.t.toFixed(0)}s height ${g.traveller.pos.y.toFixed(1)} lit ${g.journey.lit} lumens ${g.journey.lumens}`);
      return S.log.join('\n');
    }, secs);
  for (const [i, s] of [28, 6, 5, 12, 50, 60].entries()) {
    console.log(await run(s));
    await page.waitForTimeout(500);
    await snap(`g${i}`);
  }
};
