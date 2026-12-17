# Dropkit Installation Guide

This guide explains exactly what to install to use **Dropkit** in a React application, how to run this repository locally, how to build and inspect the npm package, how to publish it, and what to do when something does not work.

For the full API reference and component props, see [README.md](./README.md).

## 1. Quick answer

If you already have a React application:

```bash
npm install dropkit-react
```

Then import the compiled stylesheet once:

```tsx
import "dropkit-react/styles.css";
```

```tsx
import { FileUploader, createXhrUpload } from "dropkit-react";

const upload = createXhrUpload<{ url: string }>({
  url: "/api/uploads"
});

export function UploadPage() {
  return <FileUploader multiple maxFiles={5} onUpload={upload} />;
}
```

You do **not** need to install Tailwind CSS, shadcn/ui, Radix packages, Lucide, Zustand, or any other file-upload library separately. Dropkit's compiled CSS includes its component styles and theme tokens, and its runtime dependencies are installed automatically by npm.

> **Package name:** the npm package is `dropkit-react` because `dropkit` is already used by another package on npm.

## 2. Requirements

| Requirement | App using Dropkit | This repository |
| --- | --- | --- |
| Node.js | `>=18` (declared in `package.json`) | `^20.19.0` or `>=22.12.0` — required by Vite 7 |
| npm or another package manager | npm, pnpm, Yarn, or Bun | npm with the included lockfile is recommended |
| React | `>=18.2.0` | Installed as a development dependency |
| React DOM | `>=18.2.0` | Installed as a development dependency |
| TypeScript | Optional; TypeScript 5.x recommended | Installed as a development dependency |
| Browser | Modern browser with File, FormData, `AbortController`, `XMLHttpRequest`, and object URL support | Same |

Dropkit is tested in this repository with React 19. It declares React `>=18.2.0` and React DOM `>=18.2.0` as peer dependencies.

Legacy browsers such as Internet Explorer are not supported. Drag and drop needs a browser that emits HTML5 drag/drop file events; the hidden native file input remains available as a fallback.

## 3. What to install for an application

### 3.1 Existing React application

Install Dropkit:

```bash
npm install dropkit-react
```

Other package managers:

```bash
pnpm add dropkit-react
yarn add dropkit-react
bun add dropkit-react
```

If React and React DOM are not installed yet:

```bash
npm install react react-dom
```

Check the peer dependencies:

```bash
npm ls react react-dom
```

Both should be at version `18.2.0` or newer. If npm reports an unmet peer dependency, install a compatible React version or use your package manager's peer-resolution option only after checking that your app's React version is supported.

### 3.2 Fresh Vite + React + TypeScript app

Create a React application:

```bash
npm create vite@latest my-upload-app -- --template react-ts
cd my-upload-app
npm install
npm install dropkit-react
```

Add the stylesheet to `src/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "dropkit-react/styles.css";
import "./index.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

Replace `src/App.tsx` with a complete upload screen:

```tsx
import { FileUploader, createXhrUpload } from "dropkit-react";

interface UploadResponse {
  id: string;
  url: string;
}

const uploadFile = createXhrUpload<UploadResponse>({
  url: "/api/uploads",
  fieldName: "file",
  headers: async () => ({
    Authorization: `Bearer ${await getAccessToken()}`
  }),
  fields: {
    source: "my-upload-app"
  },
  timeout: 60_000
});

export default function App() {
  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: 32 }}>
      <h1>Upload files</h1>
      <FileUploader
        multiple
        autoUpload
        accept=".pdf,.png,.jpg,.zip"
        maxFiles={5}
        maxSize={10 * 1024 * 1024}
        concurrency={2}
        onUpload={uploadFile}
        onUploadSuccess={(file, response) => {
          console.log("Uploaded", file.name, response.id);
        }}
        onUploadError={(file, error) => {
          console.error("Failed", file.name, error);
        }}
      />
    </main>
  );
}
```

Start the app:

```bash
npm run dev
```

The example uses `/api/uploads`; your backend must provide that endpoint or you must replace the URL with your own API.

### 3.3 Install from the local tarball instead of npm

From the Dropkit project root:

```bash
npm pack
```

This creates `dropkit-react-0.1.0.tgz`. Install it in another application:

```bash
npm install ./path/to/dropkit-react-0.1.0.tgz
```

Inside this repository, the smoke-test app does this through a relative `file:` dependency:

```bash
cd examples/consumer-smoke
npm install
```

The local tarball is build output and is ignored by Git. Generate it again with `npm pack` whenever you need it.

### 3.4 What not to install

For a **consumer application**, you do not need to install any of these separately:

- Tailwind CSS
- shadcn/ui CLI or component packages
- `@radix-ui/*`
- `lucide-react`
- `zustand`
- `clsx`, `tailwind-merge`, or `class-variance-authority`
- React Dropzone, Uppy, FilePond, or another upload library
- `@types/dropkit-react` — Dropkit ships its own declarations

The Radix, Zustand, Lucide, and utility packages listed above are normal runtime dependencies of Dropkit and are installed automatically. Tailwind is only a development/build tool for this repository; the published CSS is already compiled.

### 3.5 What npm installs automatically

The published package declares these runtime dependencies:

| Dependency | Purpose |
| --- | --- |
| `zustand` | Queue state and store subscriptions |
| `lucide-react` | Icons |
| `@radix-ui/react-dialog` | Accessible image-preview dialog |
| `@radix-ui/react-progress` | Progress bar behavior |
| `@radix-ui/react-slot` | `asChild` support in `Button` |
| `@radix-ui/react-tooltip` | Accessible tooltips |
| `class-variance-authority` | Component variants |
| `clsx` | Conditional class names |
| `tailwind-merge` | Utility class conflict resolution |

Peer dependencies, which your React app normally already has:

```json
{
  "react": ">=18.2.0",
  "react-dom": ">=18.2.0"
}
```

## 4. Package contents and exports

The npm tarball contains only:

```text
dist/
├── index.js       ESM bundle
├── index.cjs      CommonJS bundle
├── index.d.ts     bundled ESM TypeScript declarations
├── index.d.cts    bundled CommonJS TypeScript declarations
└── dropkit.css    compiled component CSS and light/dark tokens
README.md
INSTALL.md
LICENSE
package.json
```

Public entry points:

| Import | Resolves to |
| --- | --- |
| `import { FileUploader } from "dropkit-react"` | `dist/index.js` + `dist/index.d.ts` |
| `const { FileUploader } = require("dropkit-react")` | `dist/index.cjs` + `dist/index.d.cts` |
| `import "dropkit-react/styles.css"` | `dist/dropkit.css` |
| `import pkg from "dropkit-react/package.json"` | Package metadata |

The declarations are bundled into one file with conditional ESM/CommonJS type entries. Consumer checks cover `Bundler`, `NodeNext` ESM, and `NodeNext` CommonJS resolution.

## 5. CSS and theme setup

### 5.1 Required stylesheet

```tsx
import "dropkit-react/styles.css";
```

Import it once in your app entry point, layout, or root component. Without it, the components render structurally but lose their layout, colors, borders, focus rings, and transitions.

The CSS includes:

- Tailwind's preflight/base reset used by the prebuilt components
- `--dk-*` design tokens for light mode
- `--dk-*` overrides under `.dark`
- Component utility classes
- Reduced-motion overrides for Dropkit components

### 5.2 Dark mode

Toggle the `dark` class on an ancestor, usually `<html>`:

```tsx
document.documentElement.classList.toggle("dark", isDark);
```

Dropkit does not persist the theme choice. Use your own state, cookie, or theme library.

### 5.3 Existing Tailwind or shadcn/ui apps

You can keep your existing Tailwind setup. Import Dropkit's compiled CSS after your base stylesheet:

```tsx
import "./globals.css";
import "dropkit-react/styles.css";
```

No `tailwind.config` or `content` change is needed for the prebuilt components. Dropkit's CSS includes a preflight reset, so review it if your application has strict global reset rules or uses a customized Tailwind preflight.

### 5.4 Optional UI primitive overrides

Dropkit exports its UI primitives too: `Button`, `Badge`, `Progress`, `Dialog*`, and `Tooltip*` components, plus `cn`. They use the same `--dk-*` tokens. If you override them with Tailwind utilities in your own app, your app's Tailwind setup compiles those overrides.

## 6. Connect an upload backend

Dropkit does not include a server. A handler receives each `File` and returns or throws a promise.

### 6.1 Recommended: real XHR progress

```tsx
import { createXhrUpload } from "dropkit-react";

const upload = createXhrUpload<{ id: string; url: string }>({
  url: "https://api.example.com/uploads",
  method: "POST",
  fieldName: "file",
  headers: async () => ({
    Authorization: `Bearer ${await getShortLivedUploadToken()}`
  }),
  fields: {
    folder: "contracts"
  },
  timeout: 60_000,
  withCredentials: false
});
```

The browser sends a `multipart/form-data` request. By default:

- the file is sent under the `file` field;
- extra `fields` become additional text parts;
- a `2xx` response resolves the upload, with JSON parsed when possible;
- a non-`2xx` response rejects with `UploadHttpError` containing `status` and `response`;
- network errors and timeouts reject with readable errors;
- progress comes from real `xhr.upload.onprogress` events;
- cancelling aborts the XHR request.

Your endpoint should return a success status such as `201 Created` or `200 OK`. The parsed response is available as `file.response` and as the second argument to `onUploadSuccess`.

### 6.2 Using fetch

```tsx
import type { UploadHandler } from "dropkit-react";

const upload: UploadHandler<{ id: string }> = async (file, { signal }) => {
  const body = new FormData();
  body.append("file", file);

  const response = await fetch("/api/uploads", {
    method: "POST",
    body,
    signal
  });

  if (!response.ok) {
    throw new Error(`Upload failed with status ${response.status}`);
  }

  return (await response.json()) as { id: string };
};
```

Browsers do not expose upload progress through `fetch`. With this handler, Dropkit shows `0%` during the transfer and `100%` when the promise resolves. Use `createXhrUpload` or call `context.onProgress` from a transport that provides real byte progress.

### 6.3 Security note

Anything running in the browser is visible to the user. Do not put long-lived secret API keys in a frontend upload handler. Prefer short-lived tokens from your authenticated backend, cookies with appropriate protections, or presigned upload URLs.

## 7. Run this repository

Use a Node version supported by Vite (`^20.19.0` or `>=22.12.0`). Development dependencies are installed from the root lockfile:

```bash
cd C:\Droopkit
npm ci
```

If you are changing dependency versions, `npm install` updates the lockfile; `npm ci` is the reproducible choice for an unchanged lockfile.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Vite playground, normally at `http://localhost:5173` |
| `npm run typecheck` | Strict TypeScript check of library, playground, and tests |
| `npm run test` | Runs the full Vitest + React Testing Library suite once |
| `npm run test:watch` | Runs tests in watch mode |
| `npm run build` | Cleans and builds ESM, CommonJS, CSS, and bundled declarations |
| `npm run build:playground` | Builds the static demo into `playground-dist/` |
| `npm run build:all` | Runs both builds |
| `npm run preview:dist` | Serves the built playground at `http://127.0.0.1:4173` |
| `npm run clean` | Removes `dist/` |
| `npm pack --dry-run` | Lists the npm tarball contents without keeping it |
| `npm pack` | Creates `dropkit-react-0.1.0.tgz` |

`npm run preview:dist` serves a production build and assumes `npm run build:playground` has already been run.

### 7.1 Demo playground

```bash
npm run dev
```

The playground has ten examples: single file, multiple files, images with previews, PDFs, size validation, file-count limits, progress, retry lab, a custom `useDropkit` queue, and a custom `useDropzone` drop surface.

All playground uploads are simulated with timers and are labelled “Demo upload · simulated”. They never leave the browser and are not cloud storage. To deploy a public demo, deploy the static `playground-dist/` folder to a static host such as Vercel, Netlify, Cloudflare Pages, or GitHub Pages. No backend is required for the simulated demo.

### 7.2 Consumer smoke test

The separate app in `examples/consumer-smoke/` installs Dropkit from the packed tarball:

```bash
# From the Dropkit project root
npm pack

cd examples/consumer-smoke
npm install
npm run smoke
npm run build
```

What these checks cover:

- `npm run smoke` imports the ESM entry, requires the CommonJS entry, resolves the CSS export, checks light/dark tokens, renders `FileUploader` and `DropkitProvider` on the server, and calls `validateFiles`.
- `npm run build` type-checks the app with Bundler resolution, type-checks `NodeNext` ESM and CommonJS consumers, and creates a production Vite bundle.

After pulling updates to Dropkit, run `npm pack` again and reinstall the consumer dependencies if you need it to pick up a new tarball.

## 8. Build and inspect the npm package

```bash
npm run build
npm pack --dry-run
```

`npm pack --dry-run` triggers the `prepack` script, which runs `npm run build` again before listing the tarball.

Expected final `dist/` files:

| File | Purpose |
| --- | --- |
| `dist/index.js` | ESM entry |
| `dist/index.cjs` | CommonJS entry |
| `dist/index.d.ts` | Bundled ESM declaration file |
| `dist/index.d.cts` | Bundled CommonJS declaration file |
| `dist/dropkit.css` | Compiled CSS with both light and dark tokens |

The build script also verifies that the required dist files exist and that the compiled CSS contains the `.dark` theme tokens. It then removes temporary style wrappers and per-module declaration files so the tarball stays small.

Expected tarball documentation and metadata:

- `README.md`
- `INSTALL.md`
- `LICENSE`
- `package.json` (npm always includes it)

The tarball must not contain `node_modules`, source tests, playground assets, `.env` files, caches, or `.tgz` files.

## 9. Publish to npm

Publishing is intentionally manual. Nothing in this repository publishes automatically.

### 9.1 Before publishing

1. Confirm you are signed in to the correct npm account:

   ```bash
   npm whoami
   ```

2. Check that the name is available:

   ```bash
   npm view dropkit-react version
   ```

   An `E404` / `Not Found` response means the package name is currently unused. If a version number is printed, the name already exists.

3. Run the checks:

   ```bash
   npm run typecheck
   npm run test
   npm pack --dry-run
   ```

4. Review the package files once more. Do not commit `.npmrc`, npm tokens, or `.env` files. They are ignored by `.gitignore`, but verify before pushing or sharing your repository.

### 9.2 Publish

```bash
npm login
npm publish --access public
```

If your npm account requires two-factor authentication, npm prompts for a one-time password. Complete that step in your own terminal; never share the code.

### 9.3 If the name is already taken

Use an npm scope that you own, for example:

```json
{
  "name": "@your-npm-username/dropkit-react"
}
```

Then publish with:

```bash
npm publish --access public
```

Update the install and import examples from `dropkit-react` to the scoped name. For a scoped package, `--access public` is required for a public release.

### 9.4 After publishing

```bash
npm view dropkit-react version
npm view dropkit-react dist.tarball
```

Then create a separate temporary React app and install the published package:

```bash
npm install dropkit-react
```

The release is not complete until the published package can be installed and rendered by a separate app. Do not publish again until the first release is verified.

### 9.5 Future versions

Use semantic versioning:

```bash
npm version patch   # bug fixes: 0.1.0 -> 0.1.1
npm version minor   # backward-compatible features: 0.1.0 -> 0.2.0
npm version major   # breaking changes: 0.1.0 -> 1.0.0
npm publish --access public
```

`npm version` creates a commit and tag when run inside a Git repository. Push those with `git push --follow-tags` if you use tags. `prepack` builds the package before every publish.

## 10. Upload the project to GitHub

The root `.gitignore` excludes dependencies, build output, caches, test coverage, logs, environment files, local npm configuration, editor folders, OS files, and packed tarballs.

With Git:

```bash
git status
git add .
git commit -m "docs: add detailed installation guide"
git push
```

If you use the GitHub website uploader, do **not** drag in `node_modules`, `dist`, `playground-dist`, `.npm-cache`, `.tmp`, `.git`, or the `.tgz` file. Commit through Git when possible so `.gitignore` is applied.

## 11. Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| `Cannot find module 'dropkit-react'` | Run `npm install dropkit-react` in the app that imports it. Confirm with `npm ls dropkit-react`. |
| `Cannot find module 'dropkit-react/styles.css'` | Import the exact export path. Do not import `dist/dropkit.css` or `src/styles/index.css` from the published package. |
| Components render without styling | Add `import "dropkit-react/styles.css";` to your app entry point. |
| Dark mode does nothing | Add the `dark` class to an ancestor, normally `<html>`. |
| `useDropkit must be used inside a <DropkitProvider>` | Wrap the component that calls `useDropkit` in `DropkitProvider`, or use `FileUploader` standalone. |
| Upload button is disabled | `pendingCount` is zero, the uploader is disabled, or no handler is configured. Pass `onUpload` to `FileUploader` or `upload` to `DropkitProvider`. |
| Progress stays at 0% while uploading | The handler is not calling `context.onProgress`. `fetch` does not expose upload progress; use `createXhrUpload` or a transport that reports bytes. |
| Upload fails with `No upload handler is configured` | Pass `onUpload` to `FileUploader` or the `upload` prop to `DropkitProvider`. |
| Cancel takes no effect on my request | The custom handler is ignoring `context.signal`. Abort the underlying request when the signal fires. |
| Type errors from package declarations | Upgrade TypeScript to a current 5.x release and use `moduleResolution: "Bundler"`, `"NodeNext"`, or `"Node16"`. The package includes conditional ESM/CommonJS declarations. |
| `npm run dev` says the Node version is unsupported | Install Node `^20.19.0` or `>=22.12.0` for this repository, then reinstall dependencies. |
| `npm ERR! 403` or name error when publishing | The package name may already belong to another account. Check `npm view dropkit-react version` and use a scope if necessary. |
| `npm ERR! EOTP` when publishing | Your npm account requires a two-factor one-time password. Enter it in your own terminal. |
| Git wants to add `node_modules` or `dist` | Run `git status --ignored` and confirm `.gitignore` is present at the repository root. Do not use `git add -f` on generated folders. |
| Playground preview fails | Run `npm run build:playground` first, then `npm run preview:dist`. The dev playground is `npm run dev`. |
| Consumer smoke app cannot resolve the tarball | Run `npm pack` in the project root before `npm install` in `examples/consumer-smoke/`. |

## 12. Uninstall

```bash
npm uninstall dropkit-react
```

Remove the `dropkit-react/styles.css` import and any Dropkit component imports from your app. No database, backend, or persisted queue is created by the package.

## 13. Final checklist

- [ ] React and React DOM are `18.2.0` or newer.
- [ ] `dropkit-react` is installed.
- [ ] `dropkit-react/styles.css` is imported once.
- [ ] The upload handler points at your API and respects `AbortSignal`.
- [ ] Real progress uses `createXhrUpload` or custom `onProgress` calls.
- [ ] `npm run typecheck` passes.
- [ ] `npm run test` passes.
- [ ] `npm run build` passes.
- [ ] `npm pack --dry-run` shows only the intended package files.
- [ ] The packed package works in a separate React app.
- [ ] No npm token, `.npmrc`, or `.env` secret is committed.
- [ ] The package name is available before running `npm publish --access public`.
