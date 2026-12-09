#!/usr/bin/env node
// Builds the desktop app (npm run dist:mac, npm run dist:win), then puts the finished files in dist/.
//
//   node tools/dist.mjs mac            a universal .dmg and .zip, ad-hoc signed (no certificate needed)
//   node tools/dist.mjs mac --signed   the same with the Developer ID certificate in CSC_LINK (CI sets it up)
//   node tools/dist.mjs win            a Windows installer and .zip (signed if WIN_CSC_LINK is set)
//
// The build itself happens in a temporary folder outside the project: a project kept in iCloud Drive (Documents,
// Desktop) gets Finder tags on every .app and .framework within seconds, and codesign refuses to sign those.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [target, ...flags] = process.argv.slice(2);
if (target !== "mac" && target !== "win") {
  console.error("usage: node tools/dist.mjs mac|win [--signed]");
  process.exit(2);
}
const signed = flags.includes("--signed");

const out = mkdtempSync(join(tmpdir(), "grudge-build-"));
const args = [`--${target}`, "--publish", "never", `-c.directories.output=${out}`];
if (target === "mac" && !signed) args.push("-c.mac.identity=-", "-c.mac.hardenedRuntime=false");

const cli = createRequire(import.meta.url).resolve("electron-builder/cli.js");
console.log(`building in ${out}`);
const r = spawnSync(process.execPath, [cli, ...args], { cwd: ROOT, stdio: "inherit" });

let copied = [];
if (r.status === 0) {
  const dist = join(ROOT, "dist");
  mkdirSync(dist, { recursive: true });
  copied = readdirSync(out).filter((f) => /\.(dmg|zip|exe)$/.test(f));
  for (const f of copied) cpSync(join(out, f), join(dist, f));
  console.log(copied.map((f) => `dist/${f}`).join("\n"));
}
rmSync(out, { recursive: true, force: true });
if (r.status !== 0 || copied.length === 0) {
  console.error(r.status !== 0 ? "build failed" : "the build made no files");
  process.exit(r.status || 1);
}
