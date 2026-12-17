import { describe, expect, it, vi } from "vitest";
import {
  UploadCancelledError,
  UploadEngine,
  type UploadHandler
} from "../src";
import { createTestFile, deferred, flushMicrotasks, readLater } from "./helpers";

const fileA = createTestFile("a.txt", { content: "a" });
const fileB = createTestFile("b.txt", { content: "b" });
const fileC = createTestFile("c.txt", { content: "c" });

describe("UploadEngine queue", () => {
  it("respects concurrency and starts queued work as slots become free", async () => {
    const started: string[] = [];
    const gates = new Map([
      ["a", deferred<string>()],
      ["b", deferred<string>()],
      ["c", deferred<string>()]
    ]);
    const engine = new UploadEngine<string>({ concurrency: 2 });
    const handler: UploadHandler<string> = (file) => {
      started.push(file.name);
      return gates.get(file.name.charAt(0))!.promise;
    };

    const promiseA = engine.enqueue("a", fileA, handler);
    const promiseB = engine.enqueue("b", fileB, handler);
    const promiseC = engine.enqueue("c", fileC, handler);

    expect(started).toEqual(["a.txt", "b.txt"]);
    expect(engine.activeCount).toBe(2);
    expect(engine.pendingCount).toBe(1);

    gates.get("a")!.resolve("response-a");
    await expect(promiseA).resolves.toBe("response-a");
    expect(started).toEqual(["a.txt", "b.txt", "c.txt"]);
    expect(engine.activeCount).toBe(2);
    expect(engine.pendingCount).toBe(0);

    gates.get("b")!.resolve("response-b");
    gates.get("c")!.resolve("response-c");
    await expect(Promise.all([promiseB, promiseC])).resolves.toEqual([
      "response-b",
      "response-c"
    ]);
    expect(engine.jobCount).toBe(0);
    expect(engine.activeCount).toBe(0);
  });

  it("does not start a duplicate upload for an id that is already queued or uploading", async () => {
    const gate = deferred<string>();
    const handler = vi.fn(() => gate.promise);
    const engine = new UploadEngine<string>({ concurrency: 1 });
    const first = engine.enqueue("same", fileA, handler);
    const second = engine.enqueue("same", fileA, handler);
    const third = engine.enqueue("same", fileB, handler);

    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(handler).toHaveBeenCalledTimes(1);
    gate.resolve("once");
    await expect(first).resolves.toBe("once");

    // Once a job has settled, its id can be reused for a retry.
    const retryHandler = vi.fn(async () => "again");
    await expect(engine.enqueue("same", fileA, retryHandler)).resolves.toBe("again");
    expect(retryHandler).toHaveBeenCalledTimes(1);
  });
});

describe("UploadEngine results and progress", () => {
  it("forwards progress, success, and return values to events and the caller", async () => {
    const events = {
      onStart: vi.fn(),
      onProgress: vi.fn(),
      onSuccess: vi.fn(),
      onError: vi.fn(),
      onCancel: vi.fn()
    };
    const engine = new UploadEngine<{ id: number }>({ events });
    const promise = engine.enqueue("a", fileA, async (_file, context) => {
      context.onProgress(25);
      context.onProgress(150);
      context.onProgress(-4);
      context.onProgress(Number.NaN);
      return { id: 7 };
    });

    await expect(promise).resolves.toEqual({ id: 7 });
    expect(events.onStart).toHaveBeenCalledWith("a");
    expect(events.onProgress.mock.calls).toEqual([
      ["a", 25],
      ["a", 100],
      ["a", 0],
      ["a", 0]
    ]);
    expect(events.onSuccess).toHaveBeenCalledWith("a", { id: 7 });
    expect(events.onError).not.toHaveBeenCalled();
  });

  it("turns thrown errors and rejections into failed jobs and keeps the queue moving", async () => {
    const events = { onError: vi.fn(), onSuccess: vi.fn() };
    const engine = new UploadEngine({ concurrency: 1, events });
    const first = engine.enqueue("a", fileA, async () => {
      throw new Error("Network down");
    });
    const second = engine.enqueue("b", fileB, async () => "ok");

    await expect(first).rejects.toThrow("Network down");
    await expect(second).resolves.toBe("ok");
    expect(events.onError).toHaveBeenCalledWith("a", expect.any(Error));
    expect(events.onError.mock.calls[0]?.[1].message).toBe("Network down");
    expect(events.onSuccess).toHaveBeenCalledWith("b", "ok");
    expect(engine.jobCount).toBe(0);
    expect(engine.activeCount).toBe(0);
  });

  it("handles synchronous throws and non-Error rejections", async () => {
    const engine = new UploadEngine();
    const syncFailure = engine.enqueue("a", fileA, () => {
      throw new Error("Synchronous failure");
    });
    await expect(syncFailure).rejects.toThrow("Synchronous failure");

    const stringFailure = engine.enqueue("b", fileB, () => Promise.reject("plain failure"));
    await expect(stringFailure).rejects.toBe("plain failure");
  });
});

describe("UploadEngine cancellation", () => {
  it("aborts an active upload, reports cancellation, and ignores late settlement", async () => {
    const events = {
      onCancel: vi.fn(),
      onSuccess: vi.fn(),
      onError: vi.fn(),
      onProgress: vi.fn()
    };
    const engine = new UploadEngine({ events });
    let capturedSignal: AbortSignal | null = null;
    let capturedProgress: ((value: number) => void) | null = null;
    const gate = deferred<string>();

    const promise = engine.enqueue("a", fileA, (_file, context) => {
      capturedSignal = context.signal;
      capturedProgress = context.onProgress;
      return gate.promise;
    });

    expect(engine.cancel("a")).toBe(true);
    expect(readLater<AbortSignal | null>(() => capturedSignal)?.aborted).toBe(true);
    await expect(promise).rejects.toBeInstanceOf(UploadCancelledError);
    expect(events.onCancel).toHaveBeenCalledTimes(1);
    expect(events.onCancel).toHaveBeenCalledWith("a");

    readLater<((value: number) => void) | null>(() => capturedProgress)?.(80);
    gate.resolve("late success");
    await flushMicrotasks();
    expect(events.onProgress).not.toHaveBeenCalled();
    expect(events.onSuccess).not.toHaveBeenCalled();
    expect(events.onError).not.toHaveBeenCalled();
    expect(engine.cancel("a")).toBe(false);
    expect(engine.cancel("missing")).toBe(false);
  });

  it("cancels a queued job without ever invoking its handler", async () => {
    const gate = deferred<string>();
    const engine = new UploadEngine({ concurrency: 1 });
    const first = engine.enqueue("a", fileA, () => gate.promise);
    const secondHandler = vi.fn(async () => "second");
    const second = engine.enqueue("b", fileB, secondHandler);

    expect(engine.pendingCount).toBe(1);
    expect(engine.cancel("b")).toBe(true);
    await expect(second).rejects.toBeInstanceOf(UploadCancelledError);
    expect(engine.pendingCount).toBe(0);

    gate.resolve("first");
    await expect(first).resolves.toBe("first");
    await flushMicrotasks();
    expect(secondHandler).not.toHaveBeenCalled();
    expect(engine.activeCount).toBe(0);
  });

  it("cancels everything on dispose and can still accept new jobs afterwards", async () => {
    const handlers = new Map([
      ["a", deferred<string>()],
      ["b", deferred<string>()]
    ]);
    const engine = new UploadEngine({ concurrency: 1 });
    const first = engine.enqueue("a", fileA, () => handlers.get("a")!.promise);
    const second = engine.enqueue("b", fileB, () => handlers.get("b")!.promise);
    engine.dispose();
    await expect(first).rejects.toBeInstanceOf(UploadCancelledError);
    await expect(second).rejects.toBeInstanceOf(UploadCancelledError);
    expect(engine.jobCount).toBe(0);
    expect(engine.activeCount).toBe(0);
    expect(engine.pendingCount).toBe(0);

    await expect(engine.enqueue("c", fileC, async () => "fresh")).resolves.toBe("fresh");
  });

  it("raises concurrency when the limit grows and drains immediately", async () => {
    const gates = Array.from({ length: 3 }, () => deferred<number>());
    let call = 0;
    const engine = new UploadEngine<number>({ concurrency: 1 });
    const promises = ["a", "b", "c"].map((id) =>
      engine.enqueue(id, fileA, () => gates[call++]!.promise)
    );
    expect(call).toBe(1);
    engine.setConcurrency(3);
    expect(call).toBe(3);
    gates.forEach((gate, index) => gate.resolve(index));
    await expect(Promise.all(promises)).resolves.toEqual([0, 1, 2]);
    expect(engine.activeCount).toBe(0);
  });
});

type ProgressHandler = ((event: ProgressEvent) => void) | null;

class FakeXMLHttpRequest {
  static instances: FakeXMLHttpRequest[] = [];

  upload: { onprogress: ProgressHandler } = { onprogress: null };
  onload: ProgressHandler = null;
  onerror: ProgressHandler = null;
  ontimeout: ProgressHandler = null;
  onabort: ProgressHandler = null;
  status = 0;
  statusText = "";
  response: unknown = null;
  responseText = "";
  responseType: XMLHttpRequestResponseType = "";
  timeout = 0;
  withCredentials = false;
  method = "";
  url = "";
  async = true;
  headers = new Map<string, string>();
  sentBody: unknown = null;
  aborted = false;

  constructor() {
    FakeXMLHttpRequest.instances.push(this);
  }

  open(method: string, url: string, async = true): void {
    this.method = method;
    this.url = url;
    this.async = async;
  }

  setRequestHeader(key: string, value: string): void {
    this.headers.set(key, value);
  }

  send(body: unknown): void {
    this.sentBody = body;
  }

  abort(): void {
    this.aborted = true;
    this.onabort?.(new ProgressEvent("abort"));
  }

  emitProgress(loaded: number, total: number, lengthComputable = true): void {
    this.upload.onprogress?.({
      lengthComputable,
      loaded,
      total
    } as ProgressEvent);
  }

  respond(status: number, body: unknown, statusText = ""): void {
    this.status = status;
    this.statusText = statusText;
    this.responseText = typeof body === "string" ? body : JSON.stringify(body);
    this.response = body;
    this.onload?.(new ProgressEvent("load"));
  }
}

describe("createXhrUpload", () => {
  it("sends multipart data, applies request options, reports real upload progress, and parses JSON", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const { createXhrUpload } = await import("../src");
    const handler = createXhrUpload<{ url: string }>({
      url: "/api/upload",
      fieldName: "document",
      headers: async () => ({ "X-Test": "dropkit" }),
      fields: { folder: "reports" },
      timeout: 5000,
      withCredentials: true
    });

    const controller = new AbortController();
    const progress: number[] = [];
    const promise = handler(fileA, {
      fileId: "file-a",
      signal: controller.signal,
      onProgress: (value) => progress.push(value)
    });

    await flushMicrotasks();
    expect(FakeXMLHttpRequest.instances).toHaveLength(1);
    const xhr = FakeXMLHttpRequest.instances[0]!;
    expect(xhr.method).toBe("POST");
    expect(xhr.url).toBe("/api/upload");
    expect(xhr.headers.get("x-test")).toBe("dropkit");
    expect(xhr.timeout).toBe(5000);
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.sentBody).toBeInstanceOf(FormData);
    const form = xhr.sentBody as FormData;
    expect(form.get("document")).toBe(fileA);
    expect(form.get("folder")).toBe("reports");

    xhr.emitProgress(50, 200);
    xhr.emitProgress(200, 200);
    xhr.emitProgress(10, 0, false);
    expect(progress).toEqual([25, 100]);

    xhr.respond(201, { url: "/cdn/file-a" }, "Created");
    await expect(promise).resolves.toEqual({ url: "/cdn/file-a" });
  });

  it("supports custom methods, form bodies, parseResponse, and text responses", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const { createXhrUpload } = await import("../src");
    const customHandler = createXhrUpload<string>({
      url: "/api/upload",
      method: "PUT",
      formData: (file) => {
        const form = new FormData();
        form.append("custom", file, "renamed.txt");
        return form;
      },
      parseResponse: (xhr) => `parsed:${xhr.responseText}:${xhr.status}`
    });
    const promise = customHandler(fileA, {
      fileId: "a",
      signal: new AbortController().signal,
      onProgress: () => undefined
    });
    await flushMicrotasks();
    const xhr = FakeXMLHttpRequest.instances[0]!;
    expect(xhr.method).toBe("PUT");
    expect((xhr.sentBody as FormData).get("custom")).toBeInstanceOf(File);
    xhr.respond(200, "plain text");
    await expect(promise).resolves.toBe("parsed:plain text:200");
  });

  it("rejects with UploadHttpError for non-2xx responses", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const { createXhrUpload, UploadHttpError } = await import("../src");
    const handler = createXhrUpload({ url: "/api/upload" });
    const promise = handler(fileA, {
      fileId: "a",
      signal: new AbortController().signal,
      onProgress: () => undefined
    });
    await flushMicrotasks();
    const xhr = FakeXMLHttpRequest.instances[0]!;
    xhr.respond(500, { error: "nope" }, "Server Error");
    await expect(promise).rejects.toBeInstanceOf(UploadHttpError);
    await expect(promise).rejects.toMatchObject({
      status: 500,
      response: { error: "nope" },
      message: "Upload failed with status 500 Server Error."
    });
  });

  it("maps network errors and timeouts to readable errors", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const { createXhrUpload } = await import("../src");
    const handler = createXhrUpload({ url: "/api/upload", timeout: 1000 });
    const network = handler(fileA, {
      fileId: "a",
      signal: new AbortController().signal,
      onProgress: () => undefined
    });
    await flushMicrotasks();
    FakeXMLHttpRequest.instances[0]!.onerror?.(new ProgressEvent("error"));
    await expect(network).rejects.toThrow("network error");

    const timedOut = handler(fileA, {
      fileId: "a",
      signal: new AbortController().signal,
      onProgress: () => undefined
    });
    await flushMicrotasks();
    FakeXMLHttpRequest.instances[1]!.ontimeout?.(new ProgressEvent("timeout"));
    await expect(timedOut).rejects.toThrow("timed out after 1000 ms");
  });

  it("aborts the XHR when the upload signal is aborted", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const { createXhrUpload, UploadCancelledError } = await import("../src");
    const handler = createXhrUpload({ url: "/api/upload" });
    const controller = new AbortController();
    const promise = handler(fileA, {
      fileId: "a",
      signal: controller.signal,
      onProgress: () => undefined
    });
    await flushMicrotasks();
    const xhr = FakeXMLHttpRequest.instances[0]!;
    controller.abort();
    await expect(promise).rejects.toBeInstanceOf(UploadCancelledError);
    expect(xhr.aborted).toBe(true);
  });
});
