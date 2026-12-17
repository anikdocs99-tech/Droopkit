import {
  copyFileSync,
  existsSync,
  readFileSync,
  renameSync,
  rmSync
} from "node:fs";
import { resolve } from "node:path";

const dist = resolve(process.cwd(), "dist");

// Rollup has already combined every public declaration into one file. Replace
// the multi-file tree from tsc with that bundle so relative type imports work
// under NodeNext as well as bundler resolution.
rmSync(resolve(dist, "index.d.ts"), { force: true });
renameSync(resolve(dist, "index.bundled.d.ts"), resolve(dist, "index.d.ts"));
copyFileSync(resolve(dist, "index.d.ts"), resolve(dist, "index.d.cts"));
for (const directory of ["components", "core", "hooks", "lib", "store", "types"]) {
  rmSync(resolve(dist, directory), { recursive: true, force: true });
}

// Vite emits tiny JS wrappers for the CSS-only entry. They are not exported
// from package.json, so remove them to keep the published tarball lean.
const unnecessaryFiles = [
  "styles.js",
  "styles.cjs",
  "styles-entry.d.ts"
];

for (const relativePath of unnecessaryFiles) {
  rmSync(resolve(dist, relativePath), { force: true });
}

// Guard the most important packaging and theming regressions at build time.
const requiredFiles = ["index.js", "index.cjs", "index.d.ts", "index.d.cts", "dropkit.css"];
for (const file of requiredFiles) {
  if (!existsSync(resolve(dist, file))) {
    throw new Error(`Build verification failed: dist/${file} is missing.`);
  }
}

const css = readFileSync(resolve(dist, "dropkit.css"), "utf8");
if (!css.includes(".dark{") && !css.includes(".dark {")) {
  throw new Error("Build verification failed: dropkit.css has no .dark theme tokens.");
}
if (!css.includes("--dk-background:222 47% 6%") && !css.includes("--dk-background: 222 47% 6%")) {
  throw new Error("Build verification failed: the dark background token is missing from dropkit.css.");
}
