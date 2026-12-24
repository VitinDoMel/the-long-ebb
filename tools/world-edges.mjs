// Goes where the main route does not: out past every edge, on foot and under sail, at several tides. Reports anything that breaks.
export default async ({ page, open, snap }) => {
  await open('');
  await page.click('#begin');
  const tide = Number(process.env.TIDE ?? 0);
  console.log(
    await page.evaluate(async (tide) => {
      window.requestAnimationFrame = () => 0;
      const g = longEbb.game,
        inp = longEbb.input,
        { groundHeight: H } = await import('/src/world/terrain.js'),
        out = [];
      const { LIGHTS } = await import('/src/places.js');
      LIGHTS.slice(0, tide).forEach((l) => {
        g.journey.places[l.id].lit = true;
      });
      if (tide === 7) g.journey.done = true;
      g.world.sea.setStep(tide, true);
      g.journey.taught = ['walk', 'sail', 'wind', 'drops', 'dry', 'brake', 'climb'];
      g.journey.boarded = true;
      const bad = (p) => !Number.isFinite(p.x + p.y + p.z);
      for (const how of ['sail', 'foot'])
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4,
            x0 = Math.cos(a) * 1000,
            z0 = Math.sin(a) * 1000;
          g.traveller.riding = how === 'sail';
          g.skiff.place(x0, z0, a);
          g.traveller.place(x0, z0, a);
          g.world.wind.base = a + 1.2;
          const on = how === 'sail' ? g.skiff : g.traveller;
          let sunk = 0,
            cam = 0,
            worst = 0;
          for (let t = 0; t < 45; t += 1 / 30) {
            inp.held.clear();
            inp.held.add('KeyW');
            if (how === 'foot') {
              g.rig.yaw = a;
              inp.held.add('ShiftLeft');
            } else {
              const off = Math.atan2(Math.sin(a - on.heading), Math.cos(a - on.heading));
              if (off > 0.06) inp.held.add('KeyD');
              if (off < -0.06) inp.held.add('KeyA');
            }
            longEbb.advance(1 / 30);
            const under = H(on.pos.x, on.pos.z) - on.pos.y;
            if (under > 0.6) sunk++;
            worst = Math.max(worst, under);
            if (longEbb.game.camera.position.y < Math.max(H(g.camera.position.x, g.camera.position.z), g.world.sea.level) + 0.1) cam++;
            if (bad(on.pos)) break;
          }
          const p = on.pos;
          out.push(
            `${how} ${['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][k]}: ends ${p.x.toFixed(0)},${p.y.toFixed(0)},${p.z.toFixed(0)} ground ${H(p.x, p.z).toFixed(0)} sea ${g.world.sea.level.toFixed(0)} speed ${Math.hypot(on.vel.x, on.vel.z).toFixed(1)}${sunk ? ` UNDER GROUND ${sunk} steps, ${worst.toFixed(1)} m` : ''}${cam ? ` CAMERA BELOW ${cam}` : ''}${bad(p) ? ' NOT A NUMBER' : ''}`,
          );
        }
      longEbb.present(1);
      return out.join('\n');
    }, tide),
  );
  await snap(`e${tide}`);
};
