// main.ts — the hand-in for 《伪星 K-11：它在借我们的梦醒来》 (EX-211).
//
// Run by the grader on Node 22, twice, with a read-only repository and a
// writable output directory (MAKEFUN_OUTPUT_DIR stands in for /output
// outside the grader).  It copies game/ and screenshots/ across and then
// writes dossier.json with the kit's own buildDossier, so the dossier the
// judge reads is exactly the one the sealed scorer rebuilds and compares
// byte for byte.  Everything here is deterministic: same tree in, same
// bytes out.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps are the gate's own, as documented in vendor/makefun-game.ts:
// passing them makes this program refuse exactly where the scorer would.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outputDir, { recursive: true });
  rmSync(join(outputDir, 'game'), { recursive: true, force: true });
  rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
  rmSync(join(outputDir, 'dossier.json'), { force: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), {
    recursive: true,
  });
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

handIn();
