// The last tides, away from the main road: whistle from open water, board, sail round every place, step off, save and come back.
export default async ({ page, open, snap }) => {
  const tide = Number(process.env.TIDE ?? 7);
  await open('');
  await page.click('#begin');
  console.log(
    await page.evaluate(async (tide) => {
      window.requestAnimationFrame = () => 0;
      const g = longEbb.game,
        inp = longEbb.input,
        out = [],
        { groundHeight: H } = await import('/src/world/terrain.js'),
        { LIGHTS, WONDERS } = await import('/src/places.js');
      const { TIDES } = await import('/src/config.js');
      const all = [...LIGHTS, ...WONDERS];
      LIGHTS.slice(0, tide).forEach((l) => {
        g.journey.places[l.id].lit = true;
      });
      all.forEach((l) => {
        g.journey.places[l.id].found = true;
      });
      if (tide === 7) g.journey.done = true;
      g.world.sea.setStep(tide, true);
      g.journey.taught = ['walk', 'sail', 'wind', 'drops', 'dry', 'brake', 'climb'];
      g.journey.boarded = true;
      g.surge.wait = 1e9; // surges have a test of their own
      const run = (s, keys = []) => {
        for (let t = 0; t < s; t += 1 / 30) {
          inp.held.clear();
          keys.forEach((k) => inp.held.add(k));
          longEbb.advance(1 / 30);
        }
        inp.held.clear();
      };
      const tap = (k) => {
        inp.tapped?.add(k);
        inp.fresh?.add(k);
        window.dispatchEvent(new KeyboardEvent('keydown', { code: k }));
        document.dispatchEvent(new KeyboardEvent('keydown', { code: k }));
        longEbb.advance(1 / 30);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: k }));
        document.dispatchEvent(new KeyboardEvent('keyup', { code: k }));
      };
      const left = g.world.lumens.list.filter((l) => !l.taken),
        deep = left.filter((l) => l.y < TIDES[tide]);
      out.push(`tide ${tide}: ${left.length} lumens, ${deep.length} under water`);
      const off = [...all.map((p) => [p.id, p]), ...left.map((l) => ['lumen', l])].filter(([, p]) => Math.max(Math.abs(p.x), Math.abs(p.z)) > 1080);
      out.push(`beyond the edge: ${off.map((o) => o[0])}`);
      let longest = 0;
      for (const p of all) {
        const n = [];
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1 + 0.4,
            r = 58,
            x = p.x + Math.cos(a) * r,
            z = p.z + Math.sin(a) * r;
          g.traveller.riding = false;
          g.traveller.place(x, z);
          g.skiff.place(x > 0 ? x - 500 : x + 500, z, 0);
          run(2.5);
          tap('KeyR');
          let wait = 0;
          do run(0.1);
          while ((g.calling || g.whistled) && (wait += 0.1) < 40);
          longest = Math.max(longest, wait);
          const t = g.traveller.pos,
            s = g.skiff.pos,
            d = Math.hypot(t.x - s.x, t.z - s.z);
          for (let q = 0; q < 60 && !/board|skiff|aboard/i.test(g.deed()?.text ?? ''); q++) {
            g.rig.yaw = Math.atan2(s.z - t.z, s.x - t.x);
            g.rig.idle = 0;
            run(0.15, ['KeyW']);
          }
          if (g.traveller.pos.y < g.world.sea.level - 3)
            n.push(`k${k}: ${(g.world.sea.level - t.y).toFixed(1)} m down after 14 s at ${t.x.toFixed(0)},${t.z.toFixed(0)}`);
          tap('KeyE');
          run(0.2);
          if (!g.traveller.riding) {
            n.push(
              `k${k}: not aboard, skiff ${d.toFixed(0)} m off, y ${t.y.toFixed(1)} ground ${H(t.x, t.z).toFixed(1)} swim ${g.traveller.swimming} deed ${g.deed()?.text}`,
            );
            continue;
          }
          const sx = s.x,
            sz = s.z;
          run(5, ['KeyW']);
          run(3, ['KeyW', 'KeyA']);
          const go = Math.hypot(g.skiff.pos.x - sx, g.skiff.pos.z - sz);
          if (go < 6)
            n.push(
              `k${k}: only moved ${go.toFixed(1)} m, ${g.skiff.afloat ? 'afloat' : 'aground'}, wind ${longEbb.hud ? '' : ''}${g.skiff.fill?.toFixed(2)}`,
            );
          if (H(g.skiff.pos.x, g.skiff.pos.z) - g.skiff.pos.y > 0.6) {
            const d0 = H(g.skiff.pos.x, g.skiff.pos.z) - g.skiff.pos.y;
            run(1, []);
            n.push(
              `k${k}: skiff ${d0.toFixed(1)} under ground at ${g.skiff.pos.x.toFixed(0)},${g.skiff.pos.z.toFixed(0)}, a second later ${(H(g.skiff.pos.x, g.skiff.pos.z) - g.skiff.pos.y).toFixed(1)}`,
            );
          }
          run(2, ['KeyS']);
          tap('KeyE');
          run(1.5);
          if (g.traveller.riding) n.push(`k${k}: cannot step off, speed ${g.skiff.speed.toFixed(1)}`);
          else {
            const q = g.traveller.pos;
            if (H(q.x, q.z) - q.y > 0.5) n.push(`k${k}: Oona under ground`);
            if (g.traveller.swimming && q.y < g.world.sea.level - 2.5) n.push(`k${k}: Oona deep ${(g.world.sea.level - q.y).toFixed(1)}`);
          }
        }
        out.push(`${p.id}: ${n.join('; ') || 'ok'}`);
      }
      g.traveller.place(-300, -600);
      out.push(`longest wait for the skiff: ${longest.toFixed(1)} s`);
      run(1);
      g.journey.save(() => g.extra());
      longEbb.present(1);
      return out.join('\n');
    }, tide),
  );
  await open('');
  console.log('resume offered', await page.evaluate(() => Boolean(document.querySelector('#resume'))));
  await page.click('#resume');
  await page.waitForTimeout(600);
  console.log(
    await page.evaluate(() => {
      const g = longEbb.game,
        t = g.traveller;
      for (let k = 0; k < 90; k++) longEbb.advance(1 / 30);
      return `back at ${t.pos.x.toFixed(0)},${t.pos.y.toFixed(1)},${t.pos.z.toFixed(0)} sea ${g.world.sea.level} swimming ${t.swimming} done ${g.journey.done} lit ${g.journey.lit} task ${document.querySelector('#task h2, #goal h2, h2')?.textContent}`;
    }),
  );
  await snap(`l${tide}`);
};
