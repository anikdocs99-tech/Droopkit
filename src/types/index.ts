import type { StoreApi } from "zustand/vanilla";
import type {
  ChangeEvent,
  DragEvent,
  KeyboardEvent,
  MouseEvent,
  RefObject
} from "react";

export type UploadStatus =
  | "pending"
  | "uploading"
  | "completed"
  | "failed"
  | "cancelled";

/**
 * Accepts the same shapes as an `<input accept>` attribute: a comma-separated
 * string, a list of MIME types and/or extensions, or a MIME-to-extensions map.
 */
export type AcceptOption =
  | string
  | readonly string[]
  | Readonly<Record<string, readonly string[]>>;

export interface FileValidationConfig {
  /** MIME types, wildcards, extensions, or a `{ mime: extensions }` map. */
  accept?: AcceptOption;
  /** Maximum size of a single file in bytes. */
  maxSize?: number;
  /** Minimum size of a single file in bytes. */
  minSize?: number;
  /** Maximum number of files allowed in the queue. */
  maxFiles?: number;
  /** When false, only one file can be accepted at a time. Defaults to true. */
  multiple?: boolean;
  /** Reject files already queued with the same name, size, type, and modified time. Defaults to true. */
  preventDuplicates?: boolean;
  /** When false, zero-byte files are rejected. Defaults to true. */
  allowEmpty?: boolean;
}

export type ValidationOptions = FileValidationConfig;

export type FileValidationErrorCode =
  | "invalid-type"
  | "file-too-large"
  | "file-too-small"
  | "too-many-files"
  | "duplicate-file"
  | "empty-file";

export interface FileValidationError {
  code: FileValidationErrorCode;
  message: string;
}

export interface RejectedFile {
  file: File;
  errors: FileValidationError[];
}

export interface AddFilesResult {
  accepted: File[];
  rejected: RejectedFile[];
}

export interface UploadFile<TResponse = unknown> {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  status: UploadStatus;
  /** A number from 0 to 100. Advances only when the upload handler reports progress. */
  progress: number;
  error: string | null;
  response: TResponse | null;
  /** Object URL for image files, created when the file enters the queue. */
  previewUrl: string | null;
  addedAt: number;
  startedAt: number | null;
  completedAt: number | null;
}

export interface UploadRequestContext {
  /** The queue id of the file being uploaded. */
  fileId: string;
  /** Aborted when the upload is cancelled, removed, reset, or the provider unmounts. */
  signal: AbortSignal;
  /** Report real upload progress as a number from 0 to 100. */
  onProgress: (progress: number) => void;
}

export type UploadHandler<TResponse = unknown> = (
  file: File,
  context: UploadRequestContext
) => Promise<TResponse> | TResponse;

export interface CreateUploadStoreOptions<TResponse = unknown> {
  /** Default handler used by `uploadAll` and friends when no handler override is supplied. */
  upload?: UploadHandler<TResponse> | null;
  /** Maximum number of simultaneous uploads. Defaults to 2. */
  concurrency?: number;
  /** Default validation rules, merged under options passed to `addFiles`. */
  validation?: ValidationOptions;
  /** Primarily useful for deterministic tests. */
  generateId?: () => string;
}

export interface UploadStoreState<TResponse = unknown> {
  files: UploadFile<TResponse>[];
  rejectedFiles: RejectedFile[];
  /** Raw files in the queue, in insertion order (including cancelled and failed files). */
  acceptedFiles: File[];
  concurrency: number;
  validation: ValidationOptions;
  uploadHandler: UploadHandler<TResponse> | null;
  addFiles: (
    files: FileList | readonly File[],
    options?: ValidationOptions
  ) => AddFilesResult;
  uploadFile: (id: string, handler?: UploadHandler<TResponse> | null) => Promise<void>;
  uploadAll: (handler?: UploadHandler<TResponse> | null) => Promise<void>;
  retryFile: (id: string, handler?: UploadHandler<TResponse> | null) => Promise<void>;
  retryFailed: (handler?: UploadHandler<TResponse> | null) => Promise<void>;
  cancelFile: (id: string) => void;
  removeFile: (id: string) => void;
  clearCompleted: () => void;
  clearRejected: () => void;
  removeRejected: (index: number) => void;
  reset: () => void;
  /** Cancels active uploads, revokes preview URLs, and clears the queue. The store remains reusable. */
  dispose: () => void;
  setUploadHandler: (handler: UploadHandler<TResponse> | null) => void;
  setConcurrency: (concurrency: number) => void;
  setValidation: (options: ValidationOptions) => void;
}

export type UploadStoreApi<TResponse = unknown> = StoreApi<
  UploadStoreState<TResponse>
>;

export interface DropzoneRootProps {
  ref: (node: HTMLElement | null) => void;
  role: "button";
  tabIndex: number;
  "aria-disabled": boolean;
  "aria-label": string;
  "aria-describedby"?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
  onDragEnter: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
}

export interface DropzoneInputProps {
  ref: (node: HTMLInputElement | null) => void;
  type: "file";
  accept?: string;
  multiple: boolean;
  disabled: boolean;
  tabIndex: -1;
  "aria-label": string;
  style: { display: "none" };
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onClick: (event: MouseEvent<HTMLInputElement>) => void;
}

export interface UseDropzoneOptions {
  /** Called with the raw files from a drop or the native file picker. */
  onDrop: (files: File[]) => void;
  accept?: AcceptOption;
  multiple?: boolean;
  disabled?: boolean;
  /** Disable opening the picker when the root is clicked. */
  noClick?: boolean;
  /** Disable opening the picker with Enter or Space on the root. */
  noKeyboard?: boolean;
  ariaLabel?: string;
  ariaDescribedBy?: string;
}

export interface UseDropzoneResult {
  getRootProps: () => DropzoneRootProps;
  getInputProps: () => DropzoneInputProps;
  rootRef: RefObject<HTMLElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  isDragActive: boolean;
  /** Opens the native picker. Call from a user gesture. */
  open: () => void;
}
