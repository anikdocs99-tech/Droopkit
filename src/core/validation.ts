import type {
  FileValidationConfig,
  FileValidationError,
  RejectedFile,
  ValidationOptions
} from "../types";
import {
  formatBytes,
  getAcceptTokens,
  getFileFingerprint,
  matchesAccept,
  toFileArray
} from "./file-utils";

export interface ValidateFilesOptions extends ValidationOptions {
  /** Files already in the queue. They count toward `maxFiles` and duplicate checks. */
  existingFiles?: readonly File[];
}

export interface ValidateFilesResult {
  accepted: File[];
  rejected: RejectedFile[];
}

/**
 * Merges validation options, ignoring keys whose override is `undefined`.
 * Booleans that are explicitly `false` are preserved.
 */
export function mergeValidationOptions(
  base: FileValidationConfig = {},
  override: FileValidationConfig = {}
): FileValidationConfig {
  const merged: FileValidationConfig = { ...base };
  for (const key of Object.keys(override) as (keyof FileValidationConfig)[]) {
    if (override[key] !== undefined) {
      // The value is assigned under its own key, so each branch keeps its own type.
      (merged as Record<string, unknown>)[key] = override[key];
    }
  }
  return merged;
}

function hasValue(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function maxFileCount(options: FileValidationConfig, existingCount: number): number {
  const configured =
    options.maxFiles === undefined
      ? Number.POSITIVE_INFINITY
      : Math.max(0, Math.floor(options.maxFiles));
  const single = options.multiple === false ? 1 : Number.POSITIVE_INFINITY;
  return Math.max(0, Math.min(configured, single) - existingCount);
}

function getValidationErrors(
  file: File,
  options: FileValidationConfig,
  duplicate: boolean,
  remainingSlots: number
): FileValidationError[] {
  const errors: FileValidationError[] = [];
  const acceptTokens = getAcceptTokens(options.accept);

  const emptyRejected = options.allowEmpty === false && file.size === 0;
  if (emptyRejected) {
    errors.push({
      code: "empty-file",
      message: `"${file.name}" is empty and cannot be uploaded.`
    });
  }

  if (!emptyRejected && hasValue(options.minSize) && file.size < options.minSize) {
    errors.push({
      code: "file-too-small",
      message: `"${file.name}" is too small. The minimum size is ${formatBytes(options.minSize)}.`
    });
  }

  if (hasValue(options.maxSize) && file.size > options.maxSize) {
    errors.push({
      code: "file-too-large",
      message: `"${file.name}" is too large. The maximum size is ${formatBytes(options.maxSize)}.`
    });
  }

  if (acceptTokens.length > 0 && !matchesAccept(file, options.accept)) {
    errors.push({
      code: "invalid-type",
      message: `"${file.name}" has an unsupported file type.`
    });
  }

  if (duplicate) {
    errors.push({
      code: "duplicate-file",
      message: `"${file.name}" is already in the upload queue.`
    });
  }

  if (errors.length === 0 && remainingSlots <= 0) {
    const limitMessage =
      options.multiple === false
        ? "Only one file can be accepted at a time."
        : "The maximum number of files has been reached.";
    errors.push({
      code: "too-many-files",
      message: `"${file.name}" was not added. ${limitMessage}`
    });
  }

  return errors;
}

/**
 * Validates files without touching React or the DOM. Each file is returned in
 * exactly one of the two lists. `existingFiles` makes count and duplicate rules
 * aware of the current queue.
 */
export function validateFiles(
  input: FileList | readonly File[],
  options: ValidateFilesOptions = {}
): ValidateFilesResult {
  const files = toFileArray(input);
  const accepted: File[] = [];
  const rejected: RejectedFile[] = [];
  const preventDuplicates = options.preventDuplicates !== false;
  const fingerprints = new Set<string>(
    preventDuplicates
      ? (options.existingFiles ?? []).map((file) => getFileFingerprint(file))
      : []
  );
  let remainingSlots = maxFileCount(options, options.existingFiles?.length ?? 0);

  for (const file of files) {
    const fingerprint = getFileFingerprint(file);
    const duplicate = preventDuplicates && fingerprints.has(fingerprint);
    const errors = getValidationErrors(file, options, duplicate, remainingSlots);

    if (errors.length > 0) {
      rejected.push({ file, errors });
      continue;
    }

    accepted.push(file);
    fingerprints.add(fingerprint);
    remainingSlots -= 1;
  }

  return { accepted, rejected };
}
