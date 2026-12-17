import type {
  UploadHandler,
  UploadRequestContext
} from "../types";
import { clampProgress } from "./file-utils";

export const UPLOAD_CANCELLED_CODE = "UPLOAD_CANCELLED";

/** Rejection reason used when an upload is cancelled before it finishes. */
export class UploadCancelledError extends Error {
  readonly code = UPLOAD_CANCELLED_CODE;

  constructor(message = "Upload cancelled.") {
    super(message);
    this.name = "UploadCancelledError";
  }
}

/** An HTTP response outside the 2xx range returned by the XHR adapter. */
export class UploadHttpError extends Error {
  readonly status: number;
  readonly response: unknown;

  constructor(status: number, statusText: string, response: unknown) {
    super(
      `Upload failed with status ${status}${statusText ? ` ${statusText}` : ""}.`
    );
    this.name = "UploadHttpError";
    this.status = status;
    this.response = response;
  }
}

/** Produces a useful, non-empty message from any thrown value. */
export function getUploadErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return "Upload failed. Please try again.";
}

export interface UploadEngineEvents<TResponse = unknown> {
  onStart?: (id: string) => void;
  onProgress?: (id: string, progress: number) => void;
  onSuccess?: (id: string, response: TResponse) => void;
  onError?: (id: string, error: Error) => void;
  onCancel?: (id: string) => void;
}

export interface UploadEngineOptions<TResponse = unknown> {
  /** Maximum number of uploads running at once. Defaults to 2. */
  concurrency?: number;
  events?: UploadEngineEvents<TResponse>;
}

interface EngineJob<TResponse> {
  id: string;
  file: File;
  handler: UploadHandler<TResponse>;
  controller: AbortController;
  status: "queued" | "uploading";
  settled: boolean;
  promise: Promise<TResponse>;
  resolve: (value: TResponse | PromiseLike<TResponse>) => void;
  reject: (reason?: unknown) => void;
}

function normalizeConcurrency(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 2;
  return Math.max(1, Math.floor(value));
}

/**
 * A backend-independent upload queue. It knows nothing about React, HTTP, or
 * Zustand: it simply runs developer-provided handlers with bounded concurrency,
 * forwards progress, prevents duplicate jobs per id, and supports cooperative
 * cancellation through AbortSignal.
 */
export class UploadEngine<TResponse = unknown> {
  private readonly jobs = new Map<string, EngineJob<TResponse>>();
  private queue: EngineJob<TResponse>[] = [];
  private active = 0;
  private concurrency: number;
  private readonly events: UploadEngineEvents<TResponse>;

  constructor(options: UploadEngineOptions<TResponse> = {}) {
    this.concurrency = normalizeConcurrency(options.concurrency);
    this.events = options.events ?? {};
  }

  get activeCount(): number {
    return this.active;
  }

  get pendingCount(): number {
    return this.queue.filter((job) => !job.settled).length;
  }

  get jobCount(): number {
    return this.jobs.size;
  }

  has(id: string): boolean {
    return this.jobs.has(id);
  }

  setConcurrency(concurrency: number): void {
    this.concurrency = normalizeConcurrency(concurrency);
    this.pump();
  }

  /**
   * Adds a job. Enqueuing an id that is already queued or uploading returns the
   * existing promise instead of starting a second upload.
   */
  enqueue(
    id: string,
    file: File,
    handler: UploadHandler<TResponse>
  ): Promise<TResponse> {
    const existing = this.jobs.get(id);
    if (existing) return existing.promise;

    let resolveJob!: (value: TResponse | PromiseLike<TResponse>) => void;
    let rejectJob!: (reason?: unknown) => void;
    const promise = new Promise<TResponse>((resolve, reject) => {
      resolveJob = resolve;
      rejectJob = reject;
    });
    // The returned promise still rejects for awaiting callers; this also marks
    // it as handled when a caller intentionally fires and forgets the upload.
    void promise.catch(() => undefined);

    const job: EngineJob<TResponse> = {
      id,
      file,
      handler,
      controller: new AbortController(),
      status: "queued",
      settled: false,
      promise,
      resolve: resolveJob,
      reject: rejectJob
    };

    this.jobs.set(id, job);
    this.queue.push(job);
    this.pump();
    return promise;
  }

  /** Cancels a queued or active job. Returns false when the id is not running. */
  cancel(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job || job.settled) return false;

    const wasUploading = job.status === "uploading";
    job.settled = true;
    this.jobs.delete(id);

    if (wasUploading) {
      this.active = Math.max(0, this.active - 1);
      job.controller.abort();
    } else {
      this.queue = this.queue.filter((queuedJob) => queuedJob !== job);
    }

    this.events.onCancel?.(id);
    job.reject(new UploadCancelledError());
    this.pump();
    return true;
  }

  cancelAll(): void {
    for (const id of [...this.jobs.keys()]) {
      this.cancel(id);
    }
  }

  /** Cancels all jobs. The engine can be reused afterwards. */
  dispose(): void {
    this.cancelAll();
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift();
      if (!job || job.settled) continue;
      job.status = "uploading";
      this.active += 1;
      this.start(job);
    }
  }

  private start(job: EngineJob<TResponse>): void {
    this.events.onStart?.(job.id);

    const context: UploadRequestContext = {
      fileId: job.id,
      signal: job.controller.signal,
      onProgress: (progress) => {
        if (job.settled) return;
        this.events.onProgress?.(job.id, clampProgress(progress));
      }
    };

    let result: Promise<TResponse> | TResponse;
    try {
      result = job.handler(job.file, context);
    } catch (error) {
      this.fail(job, error);
      return;
    }
    Promise.resolve(result).then(
      (response) => this.succeed(job, response),
      (error: unknown) => this.fail(job, error)
    );
  }

  private release(job: EngineJob<TResponse>): void {
    job.settled = true;
    this.jobs.delete(job.id);
    if (job.status === "uploading") {
      this.active = Math.max(0, this.active - 1);
    }
  }

  private succeed(job: EngineJob<TResponse>, response: TResponse): void {
    if (job.settled) return;
    this.release(job);
    this.events.onSuccess?.(job.id, response);
    job.resolve(response);
    this.pump();
  }

  private fail(job: EngineJob<TResponse>, error: unknown): void {
    if (job.settled) return;
    this.release(job);
    const normalized =
      error instanceof Error ? error : new Error(getUploadErrorMessage(error));
    this.events.onError?.(job.id, normalized);
    job.reject(error);
    this.pump();
  }
}

export interface XHRUploadFieldsContext {
  fileId: string;
}

export interface XHRUploadOptions<TResponse = unknown> {
  /** Endpoint URL that accepts multipart/form-data. */
  url: string;
  method?: "POST" | "PUT" | "PATCH";
  /** Multipart field that contains the file. Defaults to "file". */
  fieldName?: string;
  /** Static or lazily resolved request headers. */
  headers?:
    | HeadersInit
    | (() => HeadersInit | Promise<HeadersInit>);
  /** Extra text fields appended to the multipart body. */
  fields?:
    | Readonly<Record<string, string>>
    | ((context: XHRUploadFieldsContext) => Readonly<Record<string, string>>);
  /** Replace the entire multipart body builder. */
  formData?: (
    file: File,
    context: XHRUploadFieldsContext
  ) => FormData;
  withCredentials?: boolean;
  /** Request timeout in milliseconds. Omit for no timeout. */
  timeout?: number;
  /** XMLHttpRequest responseType. Defaults to "text". */
  responseType?: XMLHttpRequestResponseType;
  /** Parse a successful response. Defaults to JSON when possible, then text. */
  parseResponse?: (xhr: XMLHttpRequest) => TResponse;
}

function defaultParseResponse(xhr: XMLHttpRequest): unknown {
  if (xhr.responseType === "json") return xhr.response;
  if (xhr.responseType === "" || xhr.responseType === "text") {
    const text = xhr.responseText;
    if (!text) return null;
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return xhr.response;
}

/**
 * Creates a ready-to-use upload handler backed by XMLHttpRequest. It reports
 * real upload progress from `xhr.upload` and aborts the request when the
 * Dropkit signal is aborted.
 *
 * @example
 * const upload = createXhrUpload({ url: "/api/upload", headers: { Authorization: token } });
 */
export function createXhrUpload<TResponse = unknown>(
  options: XHRUploadOptions<TResponse>
): UploadHandler<TResponse> {
  return async (file, context) => {
    if (context.signal.aborted) throw new UploadCancelledError();

    const resolvedHeaders =
      typeof options.headers === "function"
        ? await options.headers()
        : options.headers;
    if (context.signal.aborted) throw new UploadCancelledError();

    const xhr = new XMLHttpRequest();
    xhr.open(options.method ?? "POST", options.url, true);
    xhr.withCredentials = options.withCredentials ?? false;
    if (options.timeout !== undefined) xhr.timeout = options.timeout;
    if (options.responseType) xhr.responseType = options.responseType;

    if (resolvedHeaders) {
      new Headers(resolvedHeaders).forEach((value, key) => {
        xhr.setRequestHeader(key, value);
      });
    }

    const body =
      options.formData?.(file, { fileId: context.fileId }) ??
      (() => {
        const form = new FormData();
        form.append(options.fieldName ?? "file", file);
        const fields =
          typeof options.fields === "function"
            ? options.fields({ fileId: context.fileId })
            : options.fields;
        for (const [key, value] of Object.entries(fields ?? {})) {
          form.append(key, value);
        }
        return form;
      })();

    return new Promise<TResponse>((resolve, reject) => {
      let settled = false;

      const cleanup = () => {
        context.signal.removeEventListener("abort", handleAbort);
        xhr.upload.onprogress = null;
        xhr.onload = null;
        xhr.onerror = null;
        xhr.ontimeout = null;
        xhr.onabort = null;
      };

      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      };

      const handleAbort = () => {
        if (settled) return;
        // Mark first so the synchronous onabort event is ignored.
        settled = true;
        cleanup();
        xhr.abort();
        reject(new UploadCancelledError());
      };

      context.signal.addEventListener("abort", handleAbort, { once: true });

      xhr.upload.onprogress = (event) => {
        if (settled || !event.lengthComputable || event.total <= 0) return;
        context.onProgress(clampProgress((event.loaded / event.total) * 100));
      };

      xhr.onload = () => {
        if (settled) return;
        if (xhr.status >= 200 && xhr.status < 300) {
          let parsed: TResponse;
          try {
            parsed = options.parseResponse
              ? options.parseResponse(xhr)
              : (defaultParseResponse(xhr) as TResponse);
          } catch (error) {
            fail(
              error instanceof Error
                ? error
                : new Error("Could not parse the upload response.")
            );
            return;
          }
          settled = true;
          cleanup();
          resolve(parsed);
          return;
        }

        let response: unknown = null;
        try {
          response = defaultParseResponse(xhr);
        } catch {
          response = null;
        }
        fail(new UploadHttpError(xhr.status, xhr.statusText, response));
      };

      xhr.onerror = () =>
        fail(new Error("A network error interrupted the upload."));
      xhr.ontimeout = () =>
        fail(
          new Error(
            `The upload timed out${options.timeout ? ` after ${options.timeout} ms` : ""}.`
          )
        );
      xhr.onabort = () => fail(new UploadCancelledError());

      try {
        xhr.send(body);
      } catch (error) {
        fail(
          error instanceof Error
            ? error
            : new Error("The upload could not be started.")
        );
      }
    });
  };
}
