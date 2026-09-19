// Cross-platform standalone packaging (v0.19.4 production hardening).
//
// Replaces the previous `cp -r` shell steps in the build script, which are
// not portable (Windows bun shell: "cp: illegal option -- r"). fs.cpSync is
// recursive by flag and behaves identically on win32 and linux, so the same
// command works for local Windows builds and the Ubuntu CI.
//
// What it does (standard standalone layout):
//   .next/static  → .next/standalone/.next/static
//   public        → .next/standalone/public
//
// Fails loudly (exit 1) if the build output is missing instead of packaging
// a broken artifact.

import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const nextDir = join(root, ".next");
const standaloneDir = join(nextDir, "standalone");

function fail(message: string): never {
  console.error(`[package-standalone] ${message}`);
  process.exit(1);
}

if (!existsSync(nextDir)) fail(".next not found — run `next build` first");
if (!existsSync(join(standaloneDir, "server.js"))) {
  fail(".next/standalone/server.js not found — was the build `output: 'standalone'`?");
}

const staticSrc = join(nextDir, "static");
const staticDest = join(standaloneDir, ".next", "static");
if (!existsSync(staticSrc)) fail(".next/static not found — incomplete build output");

const publicSrc = join(root, "public");
if (!existsSync(publicSrc)) fail("public/ not found — the repo always ships a public dir");

// Remove previous copies so the artifact never contains stale assets.
rmSync(staticDest, { recursive: true, force: true });
rmSync(join(standaloneDir, "public"), { recursive: true, force: true });

cpSync(staticSrc, staticDest, { recursive: true });
cpSync(publicSrc, join(standaloneDir, "public"), { recursive: true });

const staticFiles = countFiles(staticDest);
const publicFiles = countFiles(join(standaloneDir, "public"));
if (staticFiles === 0 || publicFiles === 0) {
  fail("packaging produced empty static/public dirs");
}
console.log(
  `[package-standalone] OK — server.js + ${staticFiles} static files + ${publicFiles} public files`
);

function countFiles(dir: string): number {
  let n = 0;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      if (entry.isDirectory()) stack.push(join(cur, entry.name));
      else n++;
    }
  }
  return n;
}
