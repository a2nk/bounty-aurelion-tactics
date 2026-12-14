import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const project = fileURLToPath(new URL('.', import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(destination, { recursive: true });
for (const directory of ['game', 'screenshots']) {
  cpSync(join(project, directory), join(destination, directory), { recursive: true });
}

const dossier = buildDossier(destination, limits);
writeFileSync(join(destination, 'dossier.json'), dossier);
