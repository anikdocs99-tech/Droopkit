# Dropkit

**A modern, accessible React file-upload library.** Dropkit combines an original drag-and-drop file picker, validation, a Zustand-powered queue, and a backend-independent upload engine with prebuilt shadcn/ui-style components.

Dropkit gives you the whole workflow: drop or browse for files, validate them, show a queue, upload with real progress, retry failures, cancel transfers, preview images, and clean up object URLs. Bring your own API — Dropkit never assumes a backend or a cloud provider.

> **Package name:** this project is published as **`dropkit-react`**. The npm name `dropkit` already belongs to another package.

For the complete step-by-step setup — dependency checklist, fresh Vite app example, local tarball install, development commands, npm publishing, GitHub upload, and troubleshooting — see [INSTALL.md](./INSTALL.md).

## Contents

- [Features](#features)
- [Installation](#installation)
- [Detailed installation guide](./INSTALL.md)
- [CSS setup](#css-setup)
- [Basic usage](#basic-usage)
- [Multiple-file upload](#multiple-file-upload)
- [File validation](#file-validation)
- [Accepted and rejected files](#accepted-and-rejected-files)
- [Custom upload API](#custom-upload-api)
- [Upload progress](#upload-progress)
- [Retry and cancellation](#retry-and-cancellation)
- [Using `useDropkit`](#using-usedropkit)
- [Using the file-selection hook](#using-the-file-selection-hook)
- [Components and props](#components-and-props)
- [TypeScript support](#typescript-support)
- [Accessibility](#accessibility)
- [Playground](#playground)
- [Package development](#package-development)
- [Limitations](#limitations)

## Features

- **Selection from scratch** — drag and drop, click-to-browse, and keyboard activation built on native browser APIs. No upload library is used internally.
- **Single and multiple modes** — limit the queue by file count, MIME type, wildcard, or extension.
- **Validation outside React** — size rules, empty-file rules, duplicate prevention, and per-file error messages in a pure function.
- **Upload engine with bounded concurrency** — developer-provided async handlers, real progress callbacks, `AbortSignal` cancellation, and duplicate-job protection.
- **Built-in XHR adapter** — `createXhrUpload` sends `multipart/form-data`, supports custom headers, fields, timeouts, credentials, and response parsing, and reports actual `xhr.upload` progress.
- **Zustand queue state** — `pending`, `uploading`, `completed`, `failed`, and `cancelled` statuses shared through `DropkitProvider`.
- **Queue actions** — retry one file, retry all failed files, cancel, remove, clear completed, reset, and dismiss rejected files.
- **Image previews** — thumbnail, accessible full-size dialog, and automatic `URL.revokeObjectURL` cleanup.
- **Accessible components** — keyboard-operable drop area, visible focus rings, ARIA descriptions, live announcements, labelled alerts, tooltips, and reduced-motion support.
- **Reusable and headless** — use `FileUploader` as-is, assemble components with `useDropkit`, or build a completely custom surface with `useDropzone`.
- **TypeScript first** — response types flow through providers, upload handlers, queue entries, components, and the hook.
- **ESM, CommonJS, declarations, and precompiled CSS** — consumers do not need Tailwind or shadcn/ui installed.

## Installation

### What you need

| Need | Install | Notes |
| --- | --- | --- |
| Node.js | [nodejs.org](https://nodejs.org/) | `>=18` is declared for the package. Running this repository's Vite tooling needs `^20.19.0` or `>=22.12.0`. |
| React and React DOM | `npm install react react-dom` | Peer dependencies, `>=18.2.0`. React 19 is tested in this repository. |
| Dropkit | `npm install dropkit-react` | Includes the prebuilt components, upload engine, Zustand store, hooks, styles, and TypeScript declarations. |

You do **not** need to install Tailwind CSS, shadcn/ui, Radix, Zustand, Lucide, or `@types/dropkit-react` separately in an app that uses the published package.

### Install the package

```bash
npm install dropkit-react
```

```bash
pnpm add dropkit-react
yarn add dropkit-react
bun add dropkit-react
```

Then import the stylesheet once and use a component:

```tsx
import "dropkit-react/styles.css";
import { FileUploader, createXhrUpload } from "dropkit-react";

const upload = createXhrUpload<{ url: string }>({ url: "/api/uploads" });

export function UploadPage() {
  return <FileUploader multiple maxFiles={5} onUpload={upload} />;
}
```

Dropkit requires React and React DOM **18.2 or newer**. They are peer dependencies and are not bundled. Runtime dependencies used by the prebuilt UI — Radix primitives, Zustand, Lucide icons, `clsx`, `tailwind-merge`, and `class-variance-authority` — are installed automatically.

The package ships ESM (`dist/index.js`), CommonJS (`dist/index.cjs`), bundled ESM/CommonJS TypeScript declarations, and a compiled stylesheet (`dist/dropkit.css`) with light and `.dark` theme tokens. No upload library is used internally, and no backend is included — connect your own API through `onUpload`.

Installing from a generated local tarball works too:

```bash
npm pack
npm install ./dropkit-react-0.1.0.tgz
```

For a fresh Vite app walkthrough, the full dependency list, backend contract, npm publish checklist, and troubleshooting table, read [INSTALL.md](./INSTALL.md).

## CSS setup

Import the compiled stylesheet once in your application entry point:

```tsx
import "dropkit-react/styles.css";
```

That single import includes the component styles, design tokens, and all styles needed by Dropkit's prebuilt components. You do **not** need to install Tailwind or shadcn/ui separately.

### Dark mode

Dropkit's tokens switch when a `.dark` class is present on an ancestor (normally `<html>`):

```tsx
document.documentElement.classList.toggle("dark", isDark);
```

You can also put `.dark` on a subtree to theme only that part of the page. All library variables are prefixed with `--dk-` to avoid collisions with your own design tokens.

Both the light `:root` tokens and the `.dark` overrides are written outside Tailwind's purgeable layers, so they are always present in the compiled `dist/dropkit.css`.

### Notes for existing Tailwind apps

- The stylesheet is precompiled and includes Tailwind's preflight/base reset. If your app already loads Tailwind, importing Dropkit's CSS after your base stylesheet is usually all that is needed.
- Classes are generated ahead of time. There is no `content` configuration to add, and no `tailwind.config` changes are required for the published package.
- If you use the optional exported UI primitives and want to override them with your own Tailwind utilities, normal utility classes work as expected.

## Basic usage

```tsx
import "dropkit-react/styles.css";
import { FileUploader, createXhrUpload } from "dropkit-react";

const uploadPdf = createXhrUpload<{ url: string }>({
  url: "/api/uploads",
  headers: async () => ({
    Authorization: `Bearer ${await getAccessToken()}`
  })
});

export default function ContractUpload() {
  return (
    <FileUploader
      multiple={false}
      accept={{ "application/pdf": [".pdf"] }}
      maxSize={10 * 1024 * 1024}
      onUpload={uploadPdf}
    />
  );
}
```

`FileUploader` works on its own. It creates a private queue, shows validation feedback, and lets the user upload, retry, cancel, or remove the file. The drop area renders the expected copy (“Drag and drop your files here”, “Or browse files”), the supported types, and the size limit; override them with `title` and `browseText` or render `Dropzone` yourself.

### Using `fetch` instead of the XHR adapter

Any async function with the `UploadHandler` shape works:

```tsx
import type { UploadHandler } from "dropkit-react";
import { FileUploader } from "dropkit-react";

interface UploadResponse {
  id: string;
  url: string;
}

const uploadWithFetch: UploadHandler<UploadResponse> = async (file, { signal }) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
    signal
  });

  if (!response.ok) {
    throw new Error(`Upload failed with status ${response.status}`);
  }

  return (await response.json()) as UploadResponse;
};

export function UploadWithFetch() {
  return <FileUploader multiple maxFiles={5} onUpload={uploadWithFetch} />;
}
```

`fetch` does not expose upload progress in browsers. With this handler, a file remains at `0%` while it is uploading and moves to `100%` when the promise resolves. Use `createXhrUpload` (or call `context.onProgress` from your own transport) when you need real progress while bytes are being sent.

## Multiple-file upload

```tsx
<FileUploader
  multiple
  accept=".pdf,.png,.jpg,.zip"
  maxFiles={5}
  maxSize={10 * 1024 * 1024}
  concurrency={2}
  autoUpload
  onUpload={uploadFile}
  onUploadSuccess={(file, response) => {
    console.log("Uploaded", file.name, response);
  }}
  onUploadError={(file, error) => {
    console.error("Failed", file.name, error);
  }}
/>
```

- `multiple` defaults to `true` on `FileUploader`. A `multiple: false` default from `DropkitProvider`'s `validation` prop applies when the uploader itself does not set the prop; an explicit `multiple` on `FileUploader` takes precedence.
- Files enter the queue as `pending` and start only when `uploadAll`, `uploadFile`, `autoUpload`, or the upload button triggers them.
- `concurrency` bounds how many uploads run at once. Extra files wait in FIFO order.
- `autoUpload` starts accepted files immediately after they are added. It does nothing when no upload handler is available.
- For a standalone uploader, `concurrency` is applied to its private engine. When `FileUploader` is nested in `DropkitProvider`, the provider's `concurrency` controls the shared engine.

## File validation

Pass rules directly to `FileUploader`, or set defaults on `DropkitProvider` / `addFiles`.

| Option | Type | Default | Behavior |
| --- | --- | --- | --- |
| `accept` | `string \| string[] \| Record<string, string[]>` | any | MIME types, `type/*` wildcards, extensions, or a MIME-to-extensions map. A file is accepted when its MIME type or extension matches any token. |
| `maxSize` | `number` | no limit | Maximum size in bytes. A file exactly at the limit is accepted. |
| `minSize` | `number` | no limit | Minimum size in bytes. Empty files are rejected when `minSize` is set and `allowEmpty` is not `false`. |
| `maxFiles` | `number` | no limit | Maximum number of files in the queue, including existing files. |
| `multiple` | `boolean` | `true` (or provider default) | When `false`, at most one file can be in the queue. `FileUploader` uses `true` unless the prop or `DropkitProvider`'s `validation.multiple` sets it to `false`; an explicit uploader prop wins. |
| `preventDuplicates` | `boolean` | `true` | Reject files already queued or repeated within the same selection. Comparison uses file metadata, not a content hash. |
| `allowEmpty` | `boolean` | `true` | When `false`, zero-byte files are rejected with `empty-file`. |

Drag-and-drop bypasses the native picker's `accept` filter, so every drop is validated by the same rules.

Validation messages are written per file, for example:

- `"report.pdf" has an unsupported file type.`
- `"large.pdf" is too large. The maximum size is 10 MB.`
- `"notes.txt" is too small. The minimum size is 10 KB.`
- `"photo.png" is already in the upload queue.`
- `"extra.pdf" was not added. The maximum number of files has been reached.`
- `"empty.txt" is empty and cannot be uploaded.`

### Pure validation helper

```ts
import { validateFiles } from "dropkit-react";

const { accepted, rejected } = validateFiles(files, {
  accept: { "image/*": [".png", ".jpg", ".webp"], "application/pdf": [".pdf"] },
  maxSize: 10 * 1024 * 1024,
  minSize: 1024,
  maxFiles: 5,
  existingFiles: queuedFiles,
  preventDuplicates: true,
  allowEmpty: false
});

for (const { file, errors } of rejected) {
  console.log(file.name, errors.map((error) => error.code));
}
```

`validateFiles` accepts a `FileList` or a `File[]`. It never mutates its input. Error codes are `invalid-type`, `file-too-large`, `file-too-small`, `too-many-files`, `duplicate-file`, and `empty-file`. A file can have several errors, except `too-many-files` which is only added when the file has no other problem.

## Accepted and rejected files

`addFiles` and `onFilesAdded` return the two lists separately:

```tsx
import type { AddFilesResult } from "dropkit-react";
import { FileUploader } from "dropkit-react";

function UploadWithReport() {
  const handleAdded = ({ accepted, rejected }: AddFilesResult) => {
    console.log("Queued:", accepted.map((file) => file.name));
    console.log(
      "Rejected:",
      rejected.map(({ file, errors }) => ({
        name: file.name,
        reasons: errors.map((error) => error.code)
      }))
    );
  };

  return <FileUploader multiple onFilesAdded={handleAdded} onUpload={uploadFile} />;
}
```

`FileUploader` also shows rejected files inline with their messages. In a custom interface, read `rejectedFiles` from `useDropkit` and call `clearRejected()` or `removeRejected(index)`. `rejectedFiles` always represents the most recent `addFiles` call; adding a new selection replaces it (including with an empty array). The queue itself remains unchanged when validation fails.

## Custom upload API

### `UploadHandler`

```ts
interface UploadRequestContext {
  fileId: string;
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

type UploadHandler<TResponse = unknown> = (
  file: File,
  context: UploadRequestContext
) => Promise<TResponse> | TResponse;
```

- Call `context.onProgress(0–100)` with real byte progress from your transport. Values are clamped.
- Respect `context.signal`: abort your request when it fires, and reject with an error. Dropkit ignores late progress and late settlement after cancellation, removal, reset, or unmount.
- Return any JSON-serializable or in-memory value. It is stored on the queue entry as `response` and typed as `TResponse`.
- Throw or reject with an `Error` for network failures, server errors, or validation on the server. Its `message` is shown in the row and stored as `file.error`.

```tsx
import type { UploadHandler } from "dropkit-react";

interface UploadedDocument {
  id: string;
  url: string;
}

const uploadToMyApi: UploadHandler<UploadedDocument> = async (file, context) => {
  const body = new FormData();
  body.append("document", file);
  body.append("folder", "contracts");

  const response = await fetch("/api/documents", {
    method: "POST",
    headers: { "X-Request-Id": context.fileId },
    body,
    signal: context.signal
  });

  if (!response.ok) {
    throw new Error(`The server rejected the upload (${response.status}).`);
  }

  return (await response.json()) as UploadedDocument;
};
```

### `createXhrUpload`

```ts
import { createXhrUpload } from "dropkit-react";

const upload = createXhrUpload<{ id: string; url: string }>({
  url: "https://api.example.com/uploads",
  method: "POST",                    // "POST" | "PUT" | "PATCH"
  fieldName: "file",
  headers: async () => ({
    Authorization: `Bearer ${await getAccessToken()}`,
    "X-Workspace": "acme"
  }),
  fields: { folder: "contracts", visibility: "private" },
  withCredentials: false,
  timeout: 60_000,                   // milliseconds
  // responseType: "json",
  // formData: (file, { fileId }) => yourOwnFormData,
  // parseResponse: (xhr) => yourParser(xhr)
});
```

`createXhrUpload` uses `XMLHttpRequest.upload.onprogress` and only reports when the browser says the event is length-computable and `total > 0`. It aborts the request when the Dropkit signal aborts. Non-2xx responses reject with `UploadHttpError` (`status` and `response` properties). Network failures, timeouts, and cancellation use readable messages.

By default the adapter sends a `FormData` with the file under `fieldName` (`"file"`) plus any `fields`. Do not set `Content-Type` manually for multipart requests; the browser needs to add the boundary. `formData` replaces the multipart body builder entirely, while `parseResponse` controls the value stored as `file.response`.

### Lower-level `UploadEngine`

For non-React use, or when you want direct control over jobs, use the engine the store is built on:

```ts
import { UploadEngine } from "dropkit-react";

const engine = new UploadEngine<MyResponse>({
  concurrency: 2,
  events: {
    onProgress: (id, value) => console.log(id, value),
    onSuccess: (id, response) => console.log("done", id, response),
    onError: (id, error) => console.error("failed", id, error.message),
    onCancel: (id) => console.log("cancelled", id)
  }
});

const promise = engine.enqueue("file-id", file, uploadHandler);
// engine.cancel("file-id"); engine.cancelAll(); engine.dispose(); engine.setConcurrency(3);
await promise;
```

Enqueuing an id that is already queued or uploading returns the existing promise and never starts a second request. `dispose()` cancels all current jobs; the engine can still be reused.

## Upload progress

Dropkit does not invent progress for real uploads. `file.progress` changes only when:

1. an upload handler calls `context.onProgress(value)`;
2. the upload completes successfully, which sets it to `100`;
3. a retry starts, which resets it to `0`.

`createXhrUpload` provides those calls from actual XHR upload events. Custom handlers can call `onProgress` from their own transport.

```tsx
import {
  FileUploader,
  UploadProgress,
  useDropkit
} from "dropkit-react";

function OverallProgress() {
  const { files } = useDropkit();
  return <UploadProgress files={files} label="Uploading files" />;
}

export function UploaderWithProgress() {
  return <FileUploader multiple onUpload={createXhrUpload({ url: "/api/upload" })} />;
}
```

`UploadProgress` accepts a numeric `value` or a `files` array. Queue progress is **byte-weighted**: a 10 MB file contributes more than a 1 KB file. Failed and cancelled files contribute the progress they had reached. `FileUploader` shows an overall bar automatically when more than one file is queued (`showProgress={false}` hides it).

## Retry and cancellation

Built-in rows expose **Retry** for failed or cancelled files, **Cancel** for pending or uploading files, and **Remove** for every file. After failures, `FileUploader` also shows **Retry failed**. Once files are completed, **Clear completed** removes them and revokes their preview URLs.

- **Cancel** aborts the `AbortSignal` and keeps the row in the queue as `cancelled`.
- **Retry** on a failed or cancelled row starts a fresh attempt with a fresh `AbortSignal` and resets progress to `0`.
- **Retry failed** starts every file currently in `failed`; deliberately cancelled files stay cancelled unless retried individually.
- **Remove** cancels an active request first, then deletes the row and revokes its preview URL.
- **Clear completed** leaves pending, uploading, failed, and cancelled rows untouched.

Cancellation is cooperative: Dropkit calls `signal.abort()` and ignores any late result. A custom handler must respect `signal` to stop its underlying network request. `createXhrUpload` already does this.

```ts
const {
  retryFile,
  retryFailed,
  cancelFile,
  removeFile,
  clearCompleted
} = useDropkit();

retryFile("queue-id");
cancelFile("queue-id");
removeFile("queue-id");
await retryFailed();
clearCompleted();
```

## Using `useDropkit`

`DropkitProvider` owns one queue and engine for its subtree. It lets sibling components and routed views share the same files and actions. Put the provider above your routes/layout so uploads continue while the user navigates; unmounting the provider cancels active uploads and revokes previews.

```tsx
import {
  DropkitProvider,
  Dropzone,
  FileList,
  UploadButton,
  createXhrUpload,
  useDropkit
} from "dropkit-react";

const upload = createXhrUpload({ url: "/api/uploads" });

function UploadToolbar() {
  const { files, uploadAll, retryFailed, clearCompleted } = useDropkit();
  const pending = files.filter((file) => file.status === "pending").length;
  const uploading = files.filter((file) => file.status === "uploading").length;

  return (
    <div>
      <UploadButton
        pendingCount={pending}
        uploadingCount={uploading}
        onUpload={() => uploadAll()}
      />
      <button onClick={() => void retryFailed()}>Retry failed</button>
      <button onClick={clearCompleted}>Clear completed</button>
    </div>
  );
}

function UploadPage() {
  const { addFiles, files } = useDropkit();

  return (
    <>
      <Dropzone multiple maxFiles={5} maxSize={10 * 1024 * 1024} onDrop={addFiles} />
      <UploadToolbar />
      {files.length > 0 && <FileList />}
    </>
  );
}

export function App() {
  return (
    <DropkitProvider upload={upload} concurrency={2}>
      <UploadPage />
    </DropkitProvider>
  );
}
```

### Returned state and actions

| Member | Description |
| --- | --- |
| `files` | `UploadFile<TResponse>[]` in insertion order. Each entry has `id`, `file`, `name`, `size`, `type`, `status`, `progress`, `error`, `response`, `previewUrl`, `addedAt`, `startedAt`, and `completedAt`. |
| `acceptedFiles` | Raw `File[]` for every file currently in the queue, including cancelled and failed entries. |
| `rejectedFiles` | Latest `RejectedFile[]` returned by `addFiles`, each with `file` and `errors[]`. |
| `addFiles(files, options?)` | Validates against provider defaults plus `options`, adds accepted files, replaces rejected feedback, and returns `{ accepted, rejected }`. |
| `uploadFile(id, handler?)` | Starts one `pending` file. |
| `uploadAll(handler?)` | Starts every `pending` file. A handler argument overrides the provider/app handler for this run. |
| `retryFile(id, handler?)` | Restarts one `failed` or `cancelled` file. |
| `retryFailed(handler?)` | Restarts every `failed` file. |
| `cancelFile(id)` | Cancels a `pending` or `uploading` file. |
| `removeFile(id)` | Cancels if needed, removes the entry, and revokes its preview URL. |
| `clearCompleted()` | Removes completed entries and revokes their preview URLs. |
| `clearRejected()` / `removeRejected(index)` | Clears validation feedback. |
| `reset()` / `dispose()` | Cancels active uploads, clears the queue and rejected feedback, and revokes all previews. The store remains usable. |
| `setUploadHandler(handler)` | Replaces the default handler. `DropkitProvider` does this when its `upload` prop changes. |
| `setConcurrency(value)` / `setValidation(options)` | Updates engine concurrency or provider-level validation defaults. |

`useDropkit<TResponse>()` is generic, so `files[0]?.response` is typed as `TResponse | null`. Calling it outside a `DropkitProvider` throws an explanatory error. `FileUploader` creates and provides its own private store when no provider exists, so standalone use never needs a provider.

### State lifetime

Queue state lives in memory in the Zustand store. It survives component unmounts and client-side route changes **as long as `DropkitProvider` stays mounted**. It is not persisted across a full page refresh or browser restart in this version.

## Using the file-selection hook

`useDropzone` is the low-level selection primitive used by `Dropzone` and `FileUploader`. It handles the native file picker, click/keyboard activation, drag-enter/leave counting, `isDragActive`, and file extraction. It does not validate or upload — pass the selected files to `addFiles` (or your own logic).

```tsx
import { useDropzone, useDropkit } from "dropkit-react";

export function MinimalPicker() {
  const { addFiles, files } = useDropkit();
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: { "image/*": [".png", ".jpg", ".webp"] },
    multiple: true,
    onDrop: (incoming) => addFiles(incoming)
  });

  return (
    <section>
      <div
        {...getRootProps()}
        className="rounded-xl border border-dashed p-8 text-center"
      >
        <input {...getInputProps()} />
        {isDragActive ? "Drop images here" : "Drag images here, or click to browse"}
      </div>
      <button type="button" onClick={open}>
        Open the picker from another control
      </button>
      <p>{files.length} file(s) queued</p>
    </section>
  );
}
```

`getRootProps()` returns `ref`, `role="button"`, `tabIndex`, `aria-disabled`, `aria-label`, `aria-describedby` (when supplied), click/Enter/Space handling, and drag handlers. `getInputProps()` returns a hidden native file input with `type="file"`, `accept`, `multiple`, `disabled`, and a change handler that resets the input so the same file can be selected again. Spread each set onto the element once and do not override their handlers or refs.

| `useDropzone` option | Type | Default | Description |
| --- | --- | --- | --- |
| `onDrop` | `(files: File[]) => void` | required | Receives raw selected/dropped files. |
| `accept` | `AcceptOption` | any | Value for the input's `accept` attribute. Validation still belongs in `addFiles`. |
| `multiple` | `boolean` | `true` | Allows more than one file in the native picker. |
| `disabled` | `boolean` | `false` | Disables click, keyboard, drag/drop, and the input. |
| `noClick` | `boolean` | `false` | Do not open the picker when the root is clicked. Useful when the root contains your own buttons. |
| `noKeyboard` | `boolean` | `false` | Do not handle Enter/Space on the root. |
| `ariaLabel` | `string` | `"Upload files"` / `"Upload a file"` | Accessible name for the root. |
| `ariaDescribedBy` | `string` | — | ID(s) for hint/error text associated with the root. |

The result also includes `rootRef`, `inputRef`, `isDragActive`, and `open()`. `open()` must be called synchronously from a user gesture. Nested interactive controls inside a `role="button"` root need `noClick` so a click does not open the picker twice.

## Components and props

All components are exported from the package root. Prebuilt UI primitives are exported too, so custom interfaces can share Dropkit's visual language.

### `DropkitProvider`

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | required | Components that consume the shared queue. |
| `upload` | `UploadHandler<TResponse> \| null` | `null` | Default handler for uploads started without an explicit handler. |
| `concurrency` | `number` | `2` | Maximum simultaneous uploads. Values are clamped to at least `1`. |
| `validation` | `ValidationOptions` | `{}` | Default rules merged under options passed to `addFiles`. |

### `FileUploader`

`FileUploader` renders `Dropzone`, validation feedback, an optional overall progress bar, `FileList`, and the bulk action row.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `multiple` | `boolean` | `true` (inherits provider validation when omitted) | Single-file or multiple-file mode. An explicit value overrides the provider's `validation.multiple`. |
| `accept` | `AcceptOption` | any | Accepted MIME types and/or extensions. |
| `maxSize`, `minSize` | `number` | — | Per-file byte limits. |
| `maxFiles` | `number` | — | Maximum files in this queue. |
| `preventDuplicates` | `boolean` | `true` | Reject duplicates using file metadata. |
| `allowEmpty` | `boolean` | `true` | Set `false` to reject zero-byte files. |
| `onUpload` | `UploadHandler<TResponse>` | provider's `upload` | Upload handler for this uploader. Overrides the provider handler for uploads it starts. |
| `concurrency` | `number` | `2` | Engine concurrency for a standalone uploader. Ignored when nested in `DropkitProvider`; use the provider prop there. |
| `autoUpload` | `boolean` | `false` | Start accepted files immediately. |
| `disabled` | `boolean` | `false` | Disables selection, upload buttons, retry, cancel, and remove controls. |
| `error` | `string \| null` | — | Controlled drop-area error, rendered as `role="alert"`. |
| `title`, `browseText` | `ReactNode` | built-in copy | Customize the drop-area text. |
| `showUploadButton` | `boolean` | `true` | Hide the primary upload button while keeping bulk retry/clear actions. |
| `showProgress` | `boolean` | `true` | Show the overall progress bar when more than one file is queued. |
| `showQueue` | `boolean` | `true` | Render the queue list. |
| `onFilesAdded` | `(result: AddFilesResult) => void` | — | Receives accepted and rejected files after each selection/drop. |
| `onUploadSuccess` | `(file: File, response: TResponse) => void` | — | Called as the effective handler for uploads started by this uploader resolves. This also works when the handler comes from `DropkitProvider`. It runs just before the terminal queue status is committed to the store. A thrown callback error does not change the upload result. |
| `onUploadError` | `(file: File, error: Error) => void` | — | Called as that handler rejects, just before the queue commits the failed status. Non-`Error` rejections are normalized to an `Error`. A thrown callback error does not replace the original failure. |
| `className`, `dropzoneClassName`, `listClassName` | `string` | — | Style hooks for the root, drop area wrapper, and queue list. |

The component contains a polite, atomic `role="status"` region for screen-reader announcements. It announces additions, rejections, upload start/completion/failure, and cancellation.

### `Dropzone`

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `onDrop` | `(files: File[]) => void` | required | Raw files from drop or picker. |
| `accept`, `multiple`, `disabled`, `noClick`, `noKeyboard` | same as hook | — | Selection behavior forwarded to `useDropzone`. |
| `maxSize`, `minSize`, `maxFiles` | `number` | — | Used for the visible constraint hint (validation still happens in `addFiles`). |
| `error` | `string \| null` | — | Controlled error state and alert text. |
| `title`, `browseText` | `ReactNode` | built-in copy | Replace the heading or browse prompt. |
| `children` | `ReactNode` | — | Extra hint content below the constraints. |
| `className` | `string` | — | Wrapper class. |

### `FileList`

Connected to the nearest provider (including the private provider inside `FileUploader`).

| Prop | Type | Description |
| --- | --- | --- |
| `files` | `UploadFile<TResponse>[]` | Render a custom list instead of the provider's queue. Actions still use the provider by default. |
| `onUpload` | `UploadHandler<TResponse> \| null` | Handler override used by the default retry behavior. |
| `onRetry`, `onCancel`, `onRemove` | `(file: UploadFile<TResponse>) => void` | Override individual actions. |
| `disabled` | `boolean` | Disable row actions. |
| `emptyText` | `ReactNode` | Content shown when there are no files; renders nothing by default. |
| `className`, `listClassName` | `string` | Wrapper/list classes. |

The list is a `<ul aria-label="Upload queue">`.

### `FileItem`

| Prop | Type | Description |
| --- | --- | --- |
| `file` | `UploadFile<TResponse>` | Entry to display. |
| `onRetry`, `onCancel`, `onRemove` | `(file: UploadFile<TResponse>) => void` | Show and handle the matching action. Retry appears for `failed`/`cancelled`; Cancel appears for `pending`/`uploading`; Remove appears whenever supplied. |
| `disabled` | `boolean` | Disable actions. |
| `className` | `string` | Card class. |

`FileItem` is presentational and can be used without a provider. It displays the file name, type badge, size, status badge, progress bar, error, preview thumbnail, and an image preview dialog. Actions are icon buttons with tooltips and explicit `aria-label`s.

### `UploadProgress`

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | `0` | Explicit percentage, clamped to `0–100`. |
| `files` | `UploadFile<unknown>[]` | — | When supplied, byte-weighted queue progress is calculated instead of `value`. |
| `label` | `string` | `"Upload progress"` | Visible label and progress bar accessible name. |
| `showLabel` | `boolean` | `true` | Hide the label row while keeping the accessible name. |
| `className`, `indicatorClassName` | `string` | — | Style overrides. |

### `UploadButton`

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `pendingCount` | `number` | required | Number of pending files; the button is disabled when it is `0`. |
| `uploadingCount` | `number` | `0` | Used for the busy state/label. |
| `onUpload` | `() => void \| Promise<void>` | required | Called on click. |
| `label` | `string` | `"Upload files"` | Base label when no count suffix is shown. |
| `showCount` | `boolean` | `true` | Show “Upload N file(s)” / “Uploading N file(s)…”. |
| `variant`, `size`, `disabled`, `className`, … | button props | — | Forwarded to the underlying `Button`. |

### Exported UI primitives

These are the Dropkit versions of the shadcn/ui-style primitives the package uses. They are built in, so consumers do not install shadcn/ui separately:

`Button`, `buttonVariants`, `Badge`, `badgeVariants`, `Progress`, `Tooltip`, `TooltipTrigger`, `TooltipProvider`, `TooltipContent`, `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose`, and `cn`.

They use Radix primitives for behavior, `class-variance-authority` for variants, and the `--dk-*` CSS tokens for theming. Importing `dropkit-react/styles.css` styles all of them.

## TypeScript support

Dropkit is written in strict TypeScript and ships a bundled declaration entry with conditional ESM (`.d.ts`) and CommonJS (`.d.cts`) types. It has been type-checked from consumer apps using `Bundler`, `NodeNext` ESM, and `NodeNext` CommonJS resolution; no relative extensionless imports leak into the published declarations.

```tsx
import {
  DropkitProvider,
  FileUploader,
  useDropkit,
  type UploadFile,
  type UploadHandler,
  type UploadStoreState
} from "dropkit-react";

interface ScanResult {
  scanId: string;
  expiresAt: string;
}

const upload: UploadHandler<ScanResult> = async (file) => {
  // ...return a ScanResult
};

export function TypedUploader() {
  return (
    <>
      <FileUploader<ScanResult>
        onUpload={upload}
        onUploadSuccess={(file, result) => {
          result.scanId; // string
        }}
      />

      <DropkitProvider<ScanResult> upload={upload}>
        <TypedQueue />
      </DropkitProvider>
    </>
  );
}

function TypedQueue() {
  const { files }: UploadStoreState<ScanResult> = useDropkit<ScanResult>();
  const first: UploadFile<ScanResult> | undefined = files[0];
  return <span>{first?.response?.scanId ?? "No scan yet"}</span>;
}
```

Key exported types include `UploadHandler`, `UploadRequestContext`, `UploadFile`, `UploadStatus`, `UploadStoreState`, `UploadStoreApi`, `AddFilesResult`, `RejectedFile`, `FileValidationError`, `FileValidationErrorCode`, `ValidationOptions`, `AcceptOption`, `CreateUploadStoreOptions`, `UseDropzoneOptions`, `UseDropzoneResult`, `DropzoneRootProps`, `DropzoneInputProps`, `XHRUploadOptions`, `UploadEngineOptions`, and all component prop types.

## Accessibility

- The drop area is keyboard focusable, has `role="button"`, opens the native picker with **Enter** or **Space**, and exposes `aria-disabled`. Focus-visible outlines use the ring token.
- The root's `aria-describedby` includes the type/size hint and any error message. Rejected-file feedback, upload errors, and controlled drop-area errors are labelled `role="alert"` regions.
- `FileUploader` includes a polite live region announcing additions, rejections, upload start, completion, failure, and cancellation.
- Upload buttons, progress bars, and file actions have explicit accessible names. Destination state is also present as text (“Uploading · 42%”, status badges), not color alone.
- Images have a labelled thumbnail button that opens a Radix Dialog with a title, description, and close control. Radix handles focus trapping and Escape to close.
- Icon-only action buttons have tooltips from Radix. Each `aria-label` includes the file name (for example, “Retry upload for report.pdf”) so controls are unambiguous in a screen-reader button list.
- Components use `motion-reduce` variants and the stylesheet disables transitions/animations under `prefers-reduced-motion: reduce`.
- Drag/drop is an enhancement: every drop surface is also a clickable and keyboard-operable file picker.

Custom interfaces built with `useDropkit` and `useDropzone` own their semantic markup; the hooks expose the ARIA and keyboard props needed to keep it accessible.

## Playground

The repository includes a full docs-style playground under `playground/` with ten live examples:

1. Single-file upload
2. Multiple-file upload with concurrency
3. Image-only upload with previews
4. PDF upload
5. Minimum and maximum size validation
6. Maximum file count
7. Upload progress and cancellation
8. Failed uploads with retry and retry-all
9. A custom queue built with `useDropkit`
10. A custom drop surface built with `useDropzone`

Every demo is labelled **“Demo upload · simulated”**. The `createDemoUpload` handler advances progress with timers and never makes a network request; nothing is uploaded to cloud storage. The playground has light and dark themes, responsive navigation, local Inter and JetBrains Mono fonts, and no external runtime assets.

```bash
npm install
npm run dev
```

Vite prints the local URL (normally `http://localhost:5173`).
- Website: https://droopkit.anikdocs99.workers.dev/
- GitHub: https://github.com/anikdocs99-tech/Droopkit
- npm: https://www.npmjs.com/package/dropkit-react

## Package development

```bash
npm ci

npm run dev              # Start the playground with Vite
npm run typecheck        # Strict TypeScript check for library, playground, and tests
npm test                 # Vitest + React Testing Library, single run
npm run test:watch       # Watch mode
npm run build            # Clean, build ESM/CJS/CSS, emit .d.ts files
npm run build:playground # Production build of the playground into playground-dist/
npm run build:all        # Both builds
npm run preview:dist     # Serve the built playground on 127.0.0.1:4173
npm pack --dry-run       # Inspect exactly what would be published
```

The test suite covers validation, accept aliases, size/count/duplicate/empty rules, engine concurrency, progress, failure, retry, cancellation, disposal, the XHR adapter (with a fake XHR), Zustand state, picker/drag-drop behavior, both hooks, every prebuilt component, dialogs, provider sharing/navigation lifetime, error announcements, and the simulated playground handler.

`npm pack --dry-run` runs the `prepack` script, so the package is rebuilt before its contents are listed. Only `dist/`, `README.md`, `INSTALL.md`, and `LICENSE` are included in the npm tarball (npm also always includes `package.json`). No publish automation is configured; release is a manual, deliberate step:

```bash
npm publish --access public   # not run by this project's setup
```

### Consumer smoke app

`examples/consumer-smoke/` is a separate Vite + React + TypeScript application that installs Dropkit from the packed tarball instead of the source tree. It verifies that the published JavaScript, declarations, and CSS export work outside the library project.

```bash
npm pack
cd examples/consumer-smoke
npm install
npm run smoke   # ESM + CommonJS imports, CSS export, SSR render, validation
npm run build   # strict Bundler, NodeNext ESM + CJS declaration checks, then the Vite bundle
```

The smoke script renders `DropkitProvider` and `FileUploader` on the server, checks the compiled stylesheet export, requires the CommonJS entry, and calls `validateFiles` from the installed package.

## Limitations

- **No persistence in v1.** Queue state and uploads live in memory while the provider stays mounted. A refresh, browser restart, or provider unmount loses the queue and aborts active uploads.
- **No resumable or chunked uploads.** Retry starts the file again from the beginning with a fresh request. Resumable protocols can be layered into a custom `UploadHandler`.
- **Progress depends on the transport.** `createXhrUpload` reports real XHR upload progress. A `fetch` handler that does not call `onProgress` stays at `0%` until it completes.
- **Cancellation is cooperative.** Dropkit aborts the signal and ignores late settlement; a custom handler that ignores `AbortSignal` may continue work after Dropkit has marked the file cancelled.
- **Duplicate detection is metadata-based.** Name, size, MIME type, and `lastModified` are compared. Identical content with different metadata is not detected without hashing, which Dropkit does not do.
- **No folder selection.** Only individual files from drops and the file picker are supported.
- **No built-in retry backoff.** Retry is user- or caller-triggered. A handler can implement its own backoff before rejecting.
- **The stylesheet includes a Tailwind base/preflight reset.** It is intended to make prebuilt components work on their own. Apps with strict global reset policies should review or override it.
- **Playground uploads are simulated.** The playground is a UI demonstration with no backend, authentication, or cloud storage.

## Design notes

Dropkit's drag-and-drop, file-picker, validation, queue, and upload code is original. [React Dropzone](https://react-dropzone.js.org/) was used as the primary ergonomics reference for the drop surface and `getRootProps` / `getInputProps`-style hook API. Dropkit does not depend on React Dropzone and contains none of its source or branding.

## License

[MIT](./LICENSE) © Dropkit contributors
