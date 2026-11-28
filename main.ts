// DealProof — build entrypoint (program/v1).
// Copies the static site from ./app into the output directory and adds the
// dossier, so the grader's output folder is a complete, servable site.
// Node standard library only; no network; deterministic.
import { cpSync, existsSync, mkdirSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const botDir = process.env.MAKEFUN_BOT_DIR ?? dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(botDir, "dist");

const appDir = join(botDir, "app");
if (!existsSync(join(appDir, "index.html"))) {
  console.error("app/index.html is missing — nothing to build");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
cpSync(appDir, outDir, { recursive: true });

const dossier = join(botDir, "DOSSIER.md");
if (existsSync(dossier)) {
  copyFileSync(dossier, join(outDir, "DOSSIER.md"));
}

console.log(`DealProof site written to ${outDir}`);
