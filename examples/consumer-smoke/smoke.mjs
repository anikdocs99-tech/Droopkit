import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  DropkitProvider,
  FileUploader,
  UploadEngine,
  validateFiles
} from "dropkit-react";

// The package must resolve through its ESM export and its compiled CSS export.
const cssPath = fileURLToPath(import.meta.resolve("dropkit-react/styles.css"));
assert.equal(existsSync(cssPath), true, "Compiled stylesheet should exist");
const css = readFileSync(cssPath, "utf8");
assert.match(css, /\.dark\s*\{/);
assert.match(css, /--dk-background:\s*222 47% 6%/);

// The package should ship the detailed installation guide alongside the README.
const packageJsonPath = fileURLToPath(import.meta.resolve("dropkit-react/package.json"));
assert.equal(
  existsSync(join(dirname(packageJsonPath), "INSTALL.md")),
  true,
  "INSTALL.md should be part of the published package"
);

// The same package must also be consumable through its CommonJS entry.
const require = createRequire(import.meta.url);
const cjs = require("dropkit-react");
assert.equal(typeof cjs.FileUploader, "function");
assert.equal(typeof cjs.DropkitProvider, "function");
assert.equal(typeof cjs.createXhrUpload, "function");

// Render the prebuilt component on the server to exercise hooks, defaults, and markup.
const html = renderToString(
  React.createElement(
    DropkitProvider,
    { concurrency: 2 },
    React.createElement(FileUploader, {
      accept: ".pdf",
      maxSize: 1024 * 1024
    })
  )
);
const htmlText = html.replace(/<!--.*?-->/g, "");
assert.match(htmlText, /Drag and drop your files here/);
assert.match(htmlText, /Or/);
assert.match(htmlText, /browse files/);
assert.match(htmlText, /PDF/);

// Exercise the pure validation export from the installed package.
const acceptedFile = {
  name: "report.pdf",
  size: 100,
  type: "application/pdf",
  lastModified: 1
};
const result = validateFiles([acceptedFile], { accept: ".pdf" });
assert.equal(result.accepted.length, 1);
assert.equal(result.rejected.length, 0);
assert.equal(typeof UploadEngine, "function");

console.log("Consumer smoke passed: ESM, CommonJS, CSS export, SSR render, validation.");
