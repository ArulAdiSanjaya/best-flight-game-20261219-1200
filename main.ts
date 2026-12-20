// Cinder Coast Courier — entrypoint for the make.fun best flight game bounty.
//
// The grader runs this file with Node 22 from the repository root. Its whole
// job is to hand the game in: copy the playable static files and the
// screenshots into the output directory, then ask the kit's dossier library
// to describe what landed there in dossier.json. Nothing here touches the
// network, and running it twice over the same repository writes the same
// bytes twice.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier } from "./vendor/makefun-game.ts";

// The repository root is wherever this file sits, so the copy works no
// matter which directory the grader starts the process from.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// Outside the grader there is no /output to write to; MAKEFUN_OUTPUT_DIR
// stands in for it during local runs and screenshot checks.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The caps this bounty holds the dossier to: 160 KiB of source text, at most
// four screenshots of 256 KiB each, and the game tree limits from the gate.
const dossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

function copyIntoOutput(folder: string): void {
  cpSync(join(repoRoot, folder), join(outputDir, folder), {
    recursive: true,
    dereference: false,
  });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput("game");
copyIntoOutput("screenshots");

const dossier = buildDossier(outputDir, dossierCaps);
writeFileSync(join(outputDir, "dossier.json"), dossier);

console.log(
  `handed in game/ + screenshots/ and a ${dossier.byteLength}-byte dossier to ${outputDir}`,
);
