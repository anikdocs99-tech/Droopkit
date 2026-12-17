import { describe, expect, it, vi } from "vitest";
import {
  NO_UPLOAD_HANDLER_MESSAGE,
  createUploadStore,
  type UploadHandler
} from "../src";
import { createTestFile, deferred, flushMicrotasks, readLater } from "./helpers";

const pdfA = createTestFile("a.pdf", { type: "application/pdf", size: 1024 });
const pdfB = createTestFile("b.pdf", { type: "application/pdf", size: 2048 });
const pdfC = createTestFile("c.pdf", { type: "application/pdf", size: 4096 });
const image = createTestFile("photo.png", { type: "image/png", size: 512 });

function idGenerator() {
  let next = 0;
  return () => `id-${++next}`;
}

describe("upload store queue", () => {
  it("adds accepted files as pending and keeps rejected files separate", () => {
    const store = createUploadStore({
      generateId: idGenerator(),
      validation: { accept: "application/pdf", maxFiles: 1 }
    });
    const first = store.getState().addFiles([pdfA, pdfB, image]);
    expect(first.accepted).toEqual([pdfA]);
    expect(first.rejected.map((item) => item.file)).toEqual([pdfB, image]);
    expect(store.getState().files).toEqual([
      expect.objectContaining({
        id: "id-1",
        name: "a.pdf",
        size: 1024,
        type: "application/pdf",
        status: "pending",
        progress: 0,
        error: null,
        response: null,
        previewUrl: null
      })
    ]);
    expect(store.getState().acceptedFiles).toEqual([pdfA]);
    expect(store.getState().rejectedFiles).toEqual(first.rejected);

    const second = store.getState().addFiles([pdfB]);
    expect(second.accepted).toEqual([]);
    expect(second.rejected[0]?.errors[0]?.code).toBe("too-many-files");
  });

  it("merges provider defaults with per-call validation options", () => {
    const store = createUploadStore({ validation: { accept: ".pdf", maxFiles: 2 } });
    expect(store.getState().addFiles([image]).accepted).toEqual([]);
    const relaxed = store.getState().addFiles([image], { accept: "image/*" });
    expect(relaxed.accepted).toEqual([image]);
  });

  it("creates object URLs only for images and revokes them on removal", () => {
    const store = createUploadStore({ generateId: idGenerator() });
    store.getState().addFiles([pdfA, image]);
    const [pdfEntry, imageEntry] = store.getState().files;
    expect(pdfEntry?.previewUrl).toBeNull();
    expect(imageEntry?.previewUrl).toMatch(/^blob:dropkit-test-\d+$/);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);

    store.getState().removeFile(imageEntry!.id);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(imageEntry?.previewUrl);
    expect(store.getState().files.map((file) => file.name)).toEqual(["a.pdf"]);
    expect(store.getState().acceptedFiles).toEqual([pdfA]);
  });

  it("revokes every preview URL on reset and dispose", () => {
    const store = createUploadStore({ generateId: idGenerator() });
    store.getState().addFiles([image, createTestFile("second.png", { type: "image/png", content: "x" })]);
    const urls = store.getState().files.map((file) => file.previewUrl);
    store.getState().dispose();
    for (const url of urls) expect(URL.revokeObjectURL).toHaveBeenCalledWith(url);
    expect(store.getState().files).toEqual([]);
    expect(store.getState().acceptedFiles).toEqual([]);
    expect(store.getState().rejectedFiles).toEqual([]);

    // A disposed store remains usable.
    expect(store.getState().addFiles([pdfA]).accepted).toEqual([pdfA]);
    store.getState().reset();
    expect(store.getState().files).toEqual([]);
  });

  it("clears rejected files individually and all at once", () => {
    const store = createUploadStore({ validation: { accept: ".pdf" } });
    store.getState().addFiles([image, pdfA, pdfB]);
    expect(store.getState().rejectedFiles).toHaveLength(1);
    const rejected = store.getState().addFiles([image, createTestFile("photo2.png", { type: "image/png" })]);
    expect(rejected.rejected).toHaveLength(2);
    store.getState().removeRejected(0);
    expect(store.getState().rejectedFiles).toHaveLength(1);
    store.getState().clearRejected();
    expect(store.getState().rejectedFiles).toEqual([]);
  });
});

describe("upload store uploads", () => {
  it("tracks real progress and stores the typed response on success", async () => {
    const gate = deferred<{ url: string }>();
    let progress: ((value: number) => void) | null = null;
    const upload: UploadHandler<{ url: string }> = (_file, context) => {
      progress = context.onProgress;
      context.onProgress(32);
      return gate.promise;
    };
    const store = createUploadStore<{ url: string }>({
      upload,
      generateId: idGenerator()
    });
    store.getState().addFiles([pdfA]);
    const run = store.getState().uploadAll();

    expect(store.getState().files[0]).toMatchObject({
      status: "uploading",
      progress: 32,
      error: null
    });
    readLater<((value: number) => void) | null>(() => progress)?.(64);
    expect(store.getState().files[0]?.progress).toBe(64);

    gate.resolve({ url: "/files/a" });
    await run;
    expect(store.getState().files[0]).toMatchObject({
      status: "completed",
      progress: 100,
      response: { url: "/files/a" },
      error: null
    });
    expect(store.getState().files[0]?.completedAt).toEqual(expect.any(Number));
  });

  it("uploads only pending files and passes handler overrides through", async () => {
    const defaultHandler = vi.fn(async () => "default");
    const overrideHandler = vi.fn(async () => "override");
    const store = createUploadStore<string>({
      upload: defaultHandler,
      generateId: idGenerator()
    });
    store.getState().addFiles([pdfA, pdfB]);
    await store.getState().uploadAll(overrideHandler);
    expect(overrideHandler).toHaveBeenCalledTimes(2);
    expect(defaultHandler).not.toHaveBeenCalled();
    expect(store.getState().files.every((file) => file.response === "override")).toBe(true);

    await store.getState().uploadAll(overrideHandler);
    expect(overrideHandler).toHaveBeenCalledTimes(2);
  });

  it("honors concurrency and updates queued files when each finishes", async () => {
    const gates = new Map<string, ReturnType<typeof deferred<string>>>();
    let active = 0;
    let maxActive = 0;
    const upload: UploadHandler<string> = (file) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      const gate = deferred<string>();
      gates.set(file.name, gate);
      return gate.promise.finally(() => {
        active -= 1;
      });
    };
    const store = createUploadStore<string>({
      upload,
      concurrency: 2,
      generateId: idGenerator()
    });
    store.getState().addFiles([pdfA, pdfB, pdfC]);
    const run = store.getState().uploadAll();
    expect(store.getState().files.map((file) => file.status)).toEqual([
      "uploading",
      "uploading",
      "pending"
    ]);
    expect(maxActive).toBe(2);

    gates.get("a.pdf")!.resolve("a-done");
    await flushMicrotasks();
    expect(store.getState().files.map((file) => file.status)).toEqual([
      "completed",
      "uploading",
      "uploading"
    ]);
    expect(maxActive).toBe(2);
    gates.get("b.pdf")!.resolve("b-done");
    gates.get("c.pdf")!.resolve("c-done");
    await run;
    expect(store.getState().files.every((file) => file.status === "completed")).toBe(true);
  });

  it("marks failed uploads with a readable error and can retry one or all failures", async () => {
    let attemptsA = 0;
    let attemptsB = 0;
    const upload: UploadHandler<string> = async (file) => {
      if (file.name === "a.pdf") {
        attemptsA += 1;
        if (attemptsA === 1) throw new Error("First attempt fails");
        return "a-ok";
      }
      attemptsB += 1;
      if (attemptsB === 1) throw new Error("Second file fails");
      return "b-ok";
    };
    const store = createUploadStore<string>({
      upload,
      concurrency: 2,
      generateId: idGenerator()
    });
    store.getState().addFiles([pdfA, pdfB]);
    await store.getState().uploadAll();
    expect(store.getState().files.map((file) => file.status)).toEqual(["failed", "failed"]);
    expect(store.getState().files[0]?.error).toBe("First attempt fails");

    await store.getState().retryFile(store.getState().files[0]!.id);
    expect(store.getState().files.map((file) => file.status)).toEqual([
      "completed",
      "failed"
    ]);

    await store.getState().retryFailed();
    expect(store.getState().files.map((file) => file.status)).toEqual([
      "completed",
      "completed"
    ]);
    expect(store.getState().files.map((file) => file.response)).toEqual(["a-ok", "b-ok"]);
  });

  it("cancels active and queued uploads and lets a cancelled file retry", async () => {
    const gates = [
      deferred<string>(),
      deferred<string>(),
      deferred<string>()
    ];
    let calls = 0;
    const signals: AbortSignal[] = [];
    const upload: UploadHandler<string> = (_file, context) => {
      const gate = gates[calls++]!;
      signals.push(context.signal);
      return gate.promise.then((value) => {
        // A cooperative handler can reject when aborted; the engine must ignore it.
        if (context.signal.aborted) throw new Error("aborted after cancel");
        return value;
      });
    };
    const store = createUploadStore<string>({
      upload,
      concurrency: 1,
      generateId: idGenerator()
    });
    store.getState().addFiles([pdfA, pdfB, pdfC]);
    const run = store.getState().uploadAll();
    const [entryA, entryB, entryC] = store.getState().files;
    expect(entryA?.status).toBe("uploading");
    expect(entryB?.status).toBe("pending");

    store.getState().cancelFile(entryA!.id);
    expect(signals[0]?.aborted).toBe(true);
    expect(store.getState().files[0]?.status).toBe("cancelled");
    // Cancelling the active upload immediately starts the queued file.
    expect(store.getState().files[1]?.status).toBe("uploading");

    store.getState().cancelFile(entryB!.id);
    expect(store.getState().files[1]?.status).toBe("cancelled");
    expect(store.getState().files[2]?.status).toBe("uploading");
    gates[0]!.resolve("late a");
    gates[1]!.resolve("late b");
    gates[2]!.resolve("c-done");
    await run;
    await flushMicrotasks();

    expect(store.getState().files.map((file) => file.status)).toEqual([
      "cancelled",
      "cancelled",
      "completed"
    ]);
    expect(store.getState().files[0]?.response).toBeNull();
    expect(store.getState().files[1]?.response).toBeNull();

    const retryGate = deferred<string>();
    const retried = store.getState().retryFile(entryC!.id); // completed files are not retried
    await retried;
    expect(calls).toBe(3);

    const retryHandler: UploadHandler<string> = () => retryGate.promise;
    const retryA = store.getState().retryFile(entryA!.id, retryHandler);
    expect(store.getState().files[0]).toMatchObject({
      status: "uploading",
      progress: 0,
      error: null,
      response: null
    });
    retryGate.resolve("recovered");
    await retryA;
    expect(store.getState().files[0]).toMatchObject({
      status: "completed",
      progress: 100,
      response: "recovered"
    });
  });

  it("removes an active file, aborts it, and ignores its late completion", async () => {
    const gate = deferred<string>();
    let signal: AbortSignal | null = null;
    const store = createUploadStore<string>({
      upload: (_file, context) => {
        signal = context.signal;
        return gate.promise;
      },
      generateId: idGenerator()
    });
    store.getState().addFiles([pdfA]);
    const run = store.getState().uploadAll();
    const id = store.getState().files[0]!.id;
    store.getState().removeFile(id);
    expect(readLater<AbortSignal | null>(() => signal)?.aborted).toBe(true);
    expect(store.getState().files).toEqual([]);
    gate.resolve("late");
    await run;
    expect(store.getState().files).toEqual([]);
  });

  it("fails clearly when no upload handler is configured", async () => {
    const store = createUploadStore({ generateId: idGenerator() });
    store.getState().addFiles([pdfA]);
    await store.getState().uploadAll();
    expect(store.getState().files[0]).toMatchObject({
      status: "failed",
      error: NO_UPLOAD_HANDLER_MESSAGE
    });
  });

  it("sets and uses a new default handler, concurrency, and validation", async () => {
    const store = createUploadStore({ generateId: idGenerator() });
    store.getState().setUploadHandler(async (file) => `done:${file.name}`);
    store.getState().setConcurrency(3);
    store.getState().setValidation({ allowEmpty: false });
    expect(store.getState().concurrency).toBe(3);
    expect(store.getState().addFiles([createTestFile("empty.pdf")]).accepted).toEqual([]);
    expect(store.getState().addFiles([pdfA]).accepted).toEqual([pdfA]);
    await store.getState().uploadAll();
    expect(store.getState().files[0]?.response).toBe("done:a.pdf");
  });

  it("clears only completed files and revokes their previews", async () => {
    const upload: UploadHandler<string> = async (file) => {
      if (file.name === "fail.png") throw new Error("no");
      return "ok";
    };
    const store = createUploadStore<string>({
      upload,
      generateId: idGenerator()
    });
    const failImage = createTestFile("fail.png", { type: "image/png" });
    store.getState().addFiles([image, failImage]);
    await store.getState().uploadAll();
    const [done, failed] = store.getState().files;
    expect(done?.status).toBe("completed");
    expect(failed?.status).toBe("failed");
    store.getState().clearCompleted();
    expect(store.getState().files.map((file) => file.id)).toEqual([failed!.id]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(done?.previewUrl);
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(failed?.previewUrl);
  });
});
