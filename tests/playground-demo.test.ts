import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDemoUpload } from "../playground/examples/demo-upload";
import { createTestFile } from "./helpers";

describe("playground demo handler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("simulates progress and succeeds with a clearly marked demo result", async () => {
    const handler = createDemoUpload({ minDurationMs: 300, maxDurationMs: 300 });
    const progress: number[] = [];
    const file = createTestFile("sample.pdf", { type: "application/pdf", content: "pdf" });
    const promise = handler(file, {
      fileId: "demo-1",
      signal: new AbortController().signal,
      onProgress: (value) => progress.push(value)
    });

    await vi.advanceTimersByTimeAsync(150);
    expect(progress.length).toBeGreaterThan(0);
    expect(progress.every((value) => value > 0 && value <= 92)).toBe(true);

    await vi.advanceTimersByTimeAsync(400);
    await expect(promise).resolves.toMatchObject({
      name: "sample.pdf",
      size: file.size,
      demo: true
    });
    expect(progress.at(-1)).toBe(100);
  });

  it("fails the first attempt per file and succeeds on retry", async () => {
    const handler = createDemoUpload({
      failFirstAttempt: true,
      minDurationMs: 200,
      maxDurationMs: 200
    });
    const file = createTestFile("retry.pdf", { type: "application/pdf", content: "pdf" });
    const context = {
      fileId: "retry-1",
      signal: new AbortController().signal,
      onProgress: () => undefined
    };

    const first = handler(file, context);
    const firstAssertion = expect(first).rejects.toThrow("Simulated network interruption");
    await vi.advanceTimersByTimeAsync(300);
    await firstAssertion;

    const second = handler(file, context);
    await vi.advanceTimersByTimeAsync(300);
    await expect(second).resolves.toMatchObject({ name: "retry.pdf", demo: true });
  });

  it("rejects immediately when already aborted and clears timers when aborted", async () => {
    const handler = createDemoUpload({ minDurationMs: 500, maxDurationMs: 500 });
    const file = createTestFile("cancel.pdf", { type: "application/pdf", content: "pdf" });
    const aborted = new AbortController();
    aborted.abort();
    await expect(
      handler(file, {
        fileId: "cancel-1",
        signal: aborted.signal,
        onProgress: () => undefined
      })
    ).rejects.toThrow("Upload cancelled.");

    const controller = new AbortController();
    const progress = vi.fn();
    const pending = handler(file, {
      fileId: "cancel-2",
      signal: controller.signal,
      onProgress: progress
    });
    const assertion = expect(pending).rejects.toThrow("Upload cancelled.");
    await vi.advanceTimersByTimeAsync(100);
    const callsAtAbort = progress.mock.calls.length;
    controller.abort();
    await assertion;
    await vi.advanceTimersByTimeAsync(1000);
    expect(progress).toHaveBeenCalledTimes(callsAtAbort);
  });
});
