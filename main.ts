// Hands in The Long Ebb: copies the game and its four pictures to /output and writes the dossier the judge reads.
// Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const home = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The bounty's own limits, so an oversized hand-in is caught here and not by the gate. */
const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function handOver(folder: string): void {
  const target = join(output, folder);
  mkdirSync(target, { recursive: true });
  cpSync(join(home, folder), target, { recursive: true });
}

function describePictures(): string {
  const folder = join(output, 'screenshots');
  return readdirSync(folder)
    .sort()
    .map((name) => `  ${name}: ${statSync(join(folder, name)).size} bytes`)
    .join('\n');
}

for (const folder of ['game', 'screenshots']) handOver(folder);
try {
  const dossier = buildDossier(output, limits);
  writeFileSync(join(output, 'dossier.json'), dossier);
  console.log(`The Long Ebb is ready in ${output}: dossier of ${dossier.length} bytes, pictures:\n${describePictures()}`);
} catch (problem) {
  if (!(problem instanceof DossierError)) throw problem;
  console.error(`The dossier was refused: ${problem.message}\nPictures handed over:\n${describePictures()}`);
  process.exitCode = 1;
}
