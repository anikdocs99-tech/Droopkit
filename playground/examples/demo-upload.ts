import type { UploadHandler } from "dropkit-react";

export interface DemoUploadResult {
  id: string;
  name: string;
  size: number;
  uploadedAt: string;
  demo: true;
}

export interface DemoUploadOptions {
  /** Reject the first simulated attempt for each file, then succeed. */
  failFirstAttempt?: boolean;
  minDurationMs?: number;
  maxDurationMs?: number;
}

let demoId = 0;

/**
 * Playground-only upload handler. It never opens a network connection: it
 * advances progress with timers so the queue, retry, and cancel interactions
 * can be explored locally. Real apps should use createXhrUpload or their own
 * handler.
 */
export function createDemoUpload({
  failFirstAttempt = false,
  minDurationMs = 1300,
  maxDurationMs = 2600
}: DemoUploadOptions = {}): UploadHandler<DemoUploadResult> {
  const attempts = new Map<string, number>();

  return (file, { signal, onProgress }) =>
    new Promise<DemoUploadResult>((resolve, reject) => {
      const key = `${file.name}:${file.size}:${file.type}:${file.lastModified}`;
      const attempt = (attempts.get(key) ?? 0) + 1;
      attempts.set(key, attempt);

      const duration = Math.min(
        maxDurationMs,
        Math.max(minDurationMs, minDurationMs + file.size / 40_000)
      );
      const startedAt = performance.now();
      let timer: ReturnType<typeof setTimeout> | undefined;
      let settled = false;

      const cleanup = () => {
        if (timer !== undefined) clearTimeout(timer);
        signal.removeEventListener("abort", handleAbort);
      };

      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      };

      const handleAbort = () => fail(new Error("Upload cancelled."));

      const tick = () => {
        if (settled) return;
        const ratio = Math.min(1, (performance.now() - startedAt) / duration);

        if (ratio >= 1) {
          if (failFirstAttempt && attempt === 1) {
            fail(
              new Error(
                "Simulated network interruption. Retry to finish the demo upload."
              )
            );
            return;
          }
          settled = true;
          cleanup();
          onProgress(100);
          demoId += 1;
          resolve({
            id: `demo-upload-${demoId}`,
            name: file.name,
            size: file.size,
            uploadedAt: new Date().toISOString(),
            demo: true
          });
          return;
        }

        // This is a simulated transfer for the playground only. Dropkit's
        // built-in XHR adapter reports progress from real xhr.upload events.
        onProgress(Math.min(92, Math.max(1, ratio * 92)));
        timer = setTimeout(tick, 70);
      };

      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener("abort", handleAbort, { once: true });
      tick();
    });
}
