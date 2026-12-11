#!/usr/bin/env node
/**
 * Keeps the vendored copy of the shared analytics library (@imperium/analytics)
 * in step with its pinned release, the tarball
 * C:\Apps\1_Shared_App_Tools\_releases\imperium-analytics-<VERSION>.tgz.
 * Never edit src/vendor/imperium-analytics by hand. Adapted from AGITerminator's
 * scripts/sync-shared.mjs.
 *
 *   node scripts/sync-shared.mjs          copy the release's src/ into the site
 *   node scripts/sync-shared.mjs --check  fail if the copy has drifted
 *
 * To move to a new release, change VERSION and run sync:shared. IMPERIUM_SHARED_ANALYTICS
 * may point at an unpacked package folder (one holding src/) instead of the tarball.
 * server.ts and conversions.ts are left out: the site sends nothing to PostHog from its
 * server and does not install posthog-node. Where the release is absent (Vercel,
 * another PC) the check is skipped.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const VERSION = "0.7.4";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TARBALLS = [
  // C:\Apps\2_Webpages\imperium-bi-site -> C:\Apps\1_Shared_App_Tools
  join(ROOT, "..", "..", "1_Shared_App_Tools", "_releases", `imperium-analytics-${VERSION}.tgz`),
  `C:/Apps/1_Shared_App_Tools/_releases/imperium-analytics-${VERSION}.tgz`,
];
const LEFT_OUT = new Set(["server.ts", "conversions.ts"]);
const TARGET = join(ROOT, "src", "vendor", "imperium-analytics");
const check = process.argv.includes("--check");

/** The package/src/*.ts files of an npm tarball, by name (a plain ustar reader: no tar binary needed). */
function srcFromTarball(path) {
  const tar = gunzipSync(readFileSync(path));
  const out = new Map();
  const text = (start, length) => tar.toString("utf8", start, start + length).replace(/\0[\s\S]*$/, "");
  for (let at = 0; at + 512 <= tar.length; ) {
    const name = text(at, 100);
    if (!name) break;
    const size = parseInt(text(at + 124, 12).trim() || "0", 8);
    const prefix = text(at + 345, 155);
    const full = prefix ? `${prefix}/${name}` : name;
    const type = text(at + 156, 1);
    const m = /^package\/src\/([^/]+\.ts)$/.exec(full);
    if (m && (type === "0" || type === "")) out.set(m[1], tar.toString("utf8", at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

/** The release's source files: name -> text. */
let source = null;
if (process.env.IMPERIUM_SHARED_ANALYTICS) {
  const dir = join(process.env.IMPERIUM_SHARED_ANALYTICS, "src");
  if (existsSync(dir)) {
    source = new Map(
      readdirSync(dir)
        .filter((f) => f.endsWith(".ts"))
        .map((f) => [f, readFileSync(join(dir, f), "utf8")]),
    );
  }
} else {
  const tarball = TARBALLS.find((t) => existsSync(t));
  if (tarball) source = srcFromTarball(tarball);
}

if (!source || !source.has("index.ts")) {
  console.log(`- @imperium/analytics ${VERSION} not found; skipping.`);
  process.exit(0);
}

const lf = (s) => s.replace(/\r\n/g, "\n");
const files = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".ts"))
    .sort();
const src = [...source.keys()].filter((f) => !LEFT_OUT.has(f)).sort();
const dst = existsSync(TARGET) ? files(TARGET) : [];

const drift = [
  ...src.filter(
    (f) =>
      !dst.includes(f) ||
      lf(source.get(f)) !== lf(readFileSync(join(TARGET, f), "utf8")),
  ),
  ...dst.filter((f) => !src.includes(f)),
];

if (check) {
  if (drift.length) {
    console.error(`x The vendored analytics differs from @imperium/analytics ${VERSION}: ${drift.join(", ")}.`);
    console.error("  Run `pnpm sync:shared`, or make the change in the shared library first.");
    process.exit(1);
  }
  console.log(`ok The vendored analytics matches @imperium/analytics ${VERSION}.`);
  process.exit(0);
}

mkdirSync(TARGET, { recursive: true });
for (const f of dst) if (!src.includes(f)) unlinkSync(join(TARGET, f));
for (const f of src) writeFileSync(join(TARGET, f), source.get(f));
console.log(drift.length ? `ok Synced ${drift.join(", ")}.` : "ok Already in step.");
