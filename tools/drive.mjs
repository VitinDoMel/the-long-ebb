// Plays the game in a real Chrome and saves what it sees: `node tools/drive.mjs <script.mjs>` or `node tools/drive.mjs shots`.
// Needs PLAYWRIGHT_CORE (path to playwright-core) and CHROME (path to chrome.exe) in the environment.
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_CORE, 'index.mjs')).href);
const port = 8100 + (Math.floor(process.pid / 4) % 1800),
  server = spawn(process.execPath, ['serve.ts', '--port', String(port)], { stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
  args: [
    process.env.SOFTWARE ? '--use-angle=swiftshader' : '--use-angle=d3d11',
    '--enable-unsafe-swiftshader',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--mute-audio',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
// Even headless, Chrome's pointer lock can drag the real mouse of whoever is at this computer: tests never get it.
await page.addInitScript(() => {
  const refuse = function requestPointerLock() {
    return Promise.resolve();
  };
  refuse.forTests = true;
  Element.prototype.requestPointerLock = refuse;
});
const outside = [];
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 1500));
});
let broke;
const failed = new Promise((_, no) => {
  broke = no;
});
failed.catch(() => {});
page.on('pageerror', (e) => {
  console.log('[pageerror]', e.stack.slice(0, 900));
  broke(new Error('the page threw'));
});
const limit = Number(process.env.LIMIT ?? 75),
  watchdog = setTimeout(() => {
    console.log(`stopped after ${limit} s`);
    server.kill();
    process.exit(1);
  }, limit * 1000);
page.on('request', (r) => {
  if (!r.url().startsWith(`http://localhost:${port}/`) && !/^(data|blob):/.test(r.url())) outside.push(r.url());
});
mkdirSync('.shots', { recursive: true });
const open = async (query = '') => {
  const t = Date.now();
  await page.goto(`http://localhost:${port}/${query}`);
  await Promise.race([
    failed,
    page.waitForFunction(() => window.longEbb && (document.body.dataset.ready || document.querySelector('#loading.gone')), null, { timeout: 45000 }),
  ]);
  if (!(await page.evaluate(() => Element.prototype.requestPointerLock.forTests === true && !document.pointerLockElement)))
    throw new Error('pointer lock is not switched off: stopping before any click');
  // the robots sail by hand, with the player's own two keys, unless SAIL=auto lets the sail trim itself
  await page.evaluate((auto) => {
    const { skiff, traveller } = longEbb.game,
      { held } = longEbb.input,
      advance = longEbb.advance;
    if (auto) skiff.byHand = false;
    longEbb.advance = (dt) => {
      if (traveller.riding && skiff.byHand && !window.handsOff) {
        const miss = skiff.trim - skiff.bestTrim(longEbb.game.world.wind);
        held.delete('KeyZ');
        held.delete('KeyX');
        if (Math.abs(miss) > 0.12) held.add(miss > 0 ? 'KeyZ' : 'KeyX');
      }
      return advance(dt);
    };
  }, process.env.SAIL === 'auto');
  console.log('loaded', query, Date.now() - t, 'ms');
};
const snap = (name, options = {}) => page.screenshot({ path: `.shots/${name}.png`, ...options });
try {
  if (process.argv[2] === 'shots') {
    const scenes = ['cover', 'chart', 'undertown', 'glide'];
    for (const [i, s] of scenes.entries())
      if (!process.argv[3] || process.argv[3].split(',').includes(s)) {
        await open(`?shot=${s}`);
        const path = `screenshots/${i + 1}-${s}.jpg`;
        let quality = 92;
        do {
          await page.screenshot({ path, type: 'jpeg', quality });
          quality -= 4;
        } while (statSync(path).size > 255000);
        console.log(path, statSync(path).size, 'bytes at quality', quality + 4);
      }
  } else await (await import(pathToFileURL(resolve(process.argv[2])).href)).default({ page, open, snap });
} catch (e) {
  console.log('failed:', e.message.slice(0, 600));
  process.exitCode = 1;
} finally {
  clearTimeout(watchdog);
  console.log('requests outside:', outside.length, outside.slice(0, 3));
  await browser.close();
  server.kill();
}
