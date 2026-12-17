export const DEFAULT_LAST_MODIFIED = 1_700_000_000_000;

export interface TestFileOptions {
  type?: string;
  size?: number;
  lastModified?: number;
  content?: string;
}

export function createTestFile(
  name: string,
  { type = "", size, lastModified = DEFAULT_LAST_MODIFIED, content }: TestFileOptions = {}
): File {
  const parts: BlobPart[] = [];
  if (size !== undefined && size > 0) parts.push(new Uint8Array(size));
  else if (content !== undefined) parts.push(content);
  return new File(parts, name, { type, lastModified });
}

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function dataTransferFor(files: File[]): DataTransfer {
  return {
    files,
    items: files.map((file) => ({
      kind: "file",
      type: file.type,
      getAsFile: () => file
    })),
    types: ["Files"],
    dropEffect: "none",
    effectAllowed: "all"
  } as unknown as DataTransfer;
}

export async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/** Reads a variable that is assigned inside a callback, avoiding stale control-flow narrowing. */
export function readLater<T>(getter: () => T): T {
  return getter();
}
