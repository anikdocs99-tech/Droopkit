import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type { ReactNode } from "react";
import { useStore } from "zustand";
import { CircleAlert, RefreshCw, X } from "lucide-react";
import { formatBytes } from "../core/file-utils";
import { getUploadErrorMessage } from "../core/upload-engine";
import { mergeValidationOptions } from "../core/validation";
import { DropkitStoreContext } from "../store/context";
import { createUploadStore } from "../store/upload-store";
import { cn } from "../lib/utils";
import type {
  AddFilesResult,
  UploadHandler,
  UploadStatus,
  UploadStoreApi,
  ValidationOptions
} from "../types";
import { Dropzone } from "./Dropzone";
import { FileList } from "./FileList";
import { UploadButton } from "./UploadButton";
import { UploadProgress } from "./UploadProgress";
import { Button } from "./ui/button";

export interface FileUploaderProps<TResponse = unknown>
  extends ValidationOptions {
  /**
   * Upload handler. Receives the file, an AbortSignal, and an onProgress
   * callback. When omitted, a DropkitProvider's `upload` handler is used.
   */
  onUpload?: UploadHandler<TResponse>;
  /** Maximum simultaneous uploads for a standalone uploader. Provider concurrency applies when nested in DropkitProvider. */
  concurrency?: number;
  /** Start uploading accepted files immediately after they are added. */
  autoUpload?: boolean;
  disabled?: boolean;
  /** Controlled error state for the drop area. */
  error?: string | null;
  title?: ReactNode;
  browseText?: ReactNode;
  showUploadButton?: boolean;
  showProgress?: boolean;
  showQueue?: boolean;
  onFilesAdded?: (result: AddFilesResult) => void;
  onUploadSuccess?: (file: File, response: TResponse) => void;
  onUploadError?: (file: File, error: Error) => void;
  className?: string;
  dropzoneClassName?: string;
  listClassName?: string;
}

const EMPTY_FILES: never[] = [];

/**
 * Batteries-included upload interface: drop area, validation feedback, queue,
 * real progress, retry, cancellation, removal, and bulk actions. It works on
 * its own or shares a DropkitProvider with other components.
 */
export function FileUploader<TResponse = unknown>({
  accept,
  multiple,
  maxSize,
  minSize,
  maxFiles,
  preventDuplicates,
  allowEmpty,
  onUpload,
  concurrency,
  autoUpload = false,
  disabled = false,
  error,
  title,
  browseText,
  showUploadButton = true,
  showProgress = true,
  showQueue = true,
  onFilesAdded,
  onUploadSuccess,
  onUploadError,
  className,
  dropzoneClassName,
  listClassName
}: FileUploaderProps<TResponse>) {
  const contextStore = useContext(
    DropkitStoreContext
  ) as UploadStoreApi<TResponse> | null;
  const localStoreRef = useRef<UploadStoreApi<TResponse> | null>(null);
  const callbacksRef = useRef({ onUploadSuccess, onUploadError });
  callbacksRef.current = { onUploadSuccess, onUploadError };
  const [announcement, setAnnouncement] = useState("");

  const validationOverride = useMemo<ValidationOptions>(
    () => ({
      ...(accept !== undefined ? { accept } : {}),
      ...(maxSize !== undefined ? { maxSize } : {}),
      ...(minSize !== undefined ? { minSize } : {}),
      ...(maxFiles !== undefined ? { maxFiles } : {}),
      ...(preventDuplicates !== undefined ? { preventDuplicates } : {}),
      ...(allowEmpty !== undefined ? { allowEmpty } : {}),
      ...(multiple !== undefined ? { multiple } : {})
    }),
    [accept, maxSize, minSize, maxFiles, preventDuplicates, allowEmpty, multiple]
  );

  if (!contextStore && localStoreRef.current === null) {
    localStoreRef.current = createUploadStore<TResponse>({
      upload: onUpload ?? null,
      concurrency,
      validation: validationOverride
    });
  }
  const store = (contextStore ?? localStoreRef.current) as UploadStoreApi<TResponse>;
  const state = useStore(store);
  const files = state.files ?? EMPTY_FILES;

  const effectiveValidation = useMemo(
    () => mergeValidationOptions(state.validation, validationOverride),
    [state.validation, validationOverride]
  );
  const resolvedMultiple = effectiveValidation.multiple !== false;

  // Wrap whichever handler is actually effective for uploads started here.
  // This includes the provider's default handler when no `onUpload` prop is set.
  // The callbacks run as the handler settles, immediately before the engine
  // writes the terminal status to the store.
  const uploadWithCallbacks = useMemo<UploadHandler<TResponse> | undefined>(() => {
    const baseHandler = onUpload ?? (contextStore ? state.uploadHandler : null);
    if (!baseHandler) return undefined;
    return async (file, context) => {
      let response: TResponse;
      try {
        response = await baseHandler(file, context);
      } catch (caught) {
        const normalized =
          caught instanceof Error ? caught : new Error(getUploadErrorMessage(caught));
        try {
          callbacksRef.current.onUploadError?.(file, normalized);
        } catch {
          // Notification callbacks must not change the upload outcome.
        }
        throw caught;
      }
      try {
        callbacksRef.current.onUploadSuccess?.(file, response);
      } catch {
        // Notification callbacks must not turn a successful upload into a failure.
      }
      return response;
    };
  }, [onUpload, contextStore, state.uploadHandler]);

  // A standalone uploader owns its store; a provider-owned store is configured
  // by DropkitProvider and must not be overwritten by individual uploaders.
  useEffect(() => {
    if (!contextStore && localStoreRef.current) {
      localStoreRef.current.getState().setUploadHandler(onUpload ?? null);
    }
  }, [contextStore, onUpload]);

  useEffect(() => {
    if (!contextStore && localStoreRef.current) {
      localStoreRef.current.getState().setValidation(validationOverride);
    }
  }, [contextStore, validationOverride]);

  useEffect(() => {
    if (!contextStore && localStoreRef.current && concurrency !== undefined) {
      localStoreRef.current.getState().setConcurrency(concurrency);
    }
  }, [contextStore, concurrency]);

  useEffect(() => {
    const localStore = localStoreRef.current;
    return () => {
      if (!contextStore && localStore) localStore.getState().dispose();
    };
  }, [contextStore]);

  const previousStatusesRef = useRef(new Map<string, UploadStatus>());
  useEffect(() => {
    const previous = previousStatusesRef.current;
    const messages: string[] = [];

    for (const file of files) {
      const before = previous.get(file.id);
      if (before === file.status) continue;
      if (file.status === "uploading") {
        messages.push(`Upload started for ${file.name}.`);
      } else if (file.status === "completed") {
        messages.push(`${file.name} uploaded successfully.`);
      } else if (file.status === "failed") {
        messages.push(`${file.name} failed to upload. ${file.error ?? ""}`.trim());
      } else if (file.status === "cancelled") {
        messages.push(`Upload cancelled for ${file.name}.`);
      }
    }

    previousStatusesRef.current = new Map(
      files.map((file) => [file.id, file.status])
    );
    if (messages.length > 0) setAnnouncement(messages.join(" "));
  }, [files]);

  const hasUploadHandler = uploadWithCallbacks !== undefined;
  const pendingCount = files.filter((file) => file.status === "pending").length;
  const uploadingCount = files.filter(
    (file) => file.status === "uploading"
  ).length;
  const failedCount = files.filter((file) => file.status === "failed").length;
  const completedCount = files.filter(
    (file) => file.status === "completed"
  ).length;

  const runUploadAll = () => store.getState().uploadAll(uploadWithCallbacks);

  const handleFiles = (incoming: File[]) => {
    if (disabled) return;
    const result = store.getState().addFiles(incoming, validationOverride);
    onFilesAdded?.(result);

    const messages: string[] = [];
    if (result.accepted.length > 0) {
      messages.push(
        `Added ${result.accepted.length} file${result.accepted.length === 1 ? "" : "s"} to the upload queue.`
      );
    }
    if (result.rejected.length > 0) {
      const firstError = result.rejected[0]?.errors[0]?.message;
      messages.push(
        `${result.rejected.length} file${result.rejected.length === 1 ? " was" : "s were"} not added.${firstError ? ` ${firstError}` : ""}`
      );
    }
    if (messages.length > 0) setAnnouncement(messages.join(" "));

    if (autoUpload && result.accepted.length > 0 && hasUploadHandler) {
      void store.getState().uploadAll(uploadWithCallbacks);
    }
  };

  const hasUploadAction = showUploadButton && (pendingCount > 0 || uploadingCount > 0);
  const hasFooter = hasUploadAction || failedCount > 0 || completedCount > 0;

  return (
    <DropkitStoreContext.Provider
      value={store as unknown as UploadStoreApi<unknown>}
    >
      <div
        className={cn("dropkit-root w-full space-y-3", className)}
        data-dropkit=""
      >
        <Dropzone
          onDrop={handleFiles}
          accept={effectiveValidation.accept}
          multiple={resolvedMultiple}
          disabled={disabled}
          maxSize={effectiveValidation.maxSize}
          minSize={effectiveValidation.minSize}
          maxFiles={effectiveValidation.maxFiles}
          error={error}
          title={title}
          browseText={browseText}
          className={dropzoneClassName}
        />

        {state.rejectedFiles.length > 0 && (
          <div
            role="alert"
            aria-label="Rejected files"
            className="rounded-xl border border-destructive/25 bg-destructive/[0.035] px-3.5 py-3 text-xs text-destructive animate-dk-slide-up motion-reduce:animate-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <CircleAlert
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium leading-5">
                    {state.rejectedFiles.length} file
                    {state.rejectedFiles.length === 1 ? "" : "s"} could not be
                    added
                  </p>
                  <ul className="mt-1 space-y-1.5">
                    {state.rejectedFiles.map((rejected, index) => (
                      <li
                        key={`${rejected.file.name}-${rejected.file.lastModified}-${index}`}
                        className="flex flex-wrap items-baseline gap-x-1.5 leading-5"
                      >
                        <span
                          className="max-w-full break-all font-medium text-foreground"
                          title={rejected.file.name}
                        >
                          {rejected.file.name}
                        </span>
                        <span className="text-muted-foreground">
                          ({formatBytes(rejected.file.size)})
                        </span>
                        <span className="basis-full text-destructive sm:basis-auto">
                          {rejected.errors.map((item) => item.message).join(" ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label="Dismiss rejected files"
                onClick={() => store.getState().clearRejected()}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {showQueue && files.length > 0 && (
          <div className="space-y-3">
            {showProgress && files.length > 1 && (
              <UploadProgress files={files} label="Overall progress" />
            )}
            <FileList onUpload={uploadWithCallbacks} disabled={disabled} listClassName={listClassName} />
          </div>
        )}

        {hasFooter && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              {hasUploadAction && (
                <UploadButton
                  pendingCount={pendingCount}
                  uploadingCount={uploadingCount}
                  onUpload={runUploadAll}
                  disabled={disabled || !hasUploadHandler}
                />
              )}
              {failedCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void store.getState().retryFailed(uploadWithCallbacks)}
                  disabled={disabled || !hasUploadHandler}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry failed ({failedCount})
                </Button>
              )}
            </div>
            {completedCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => store.getState().clearCompleted()}
                disabled={disabled}
              >
                Clear completed ({completedCount})
              </Button>
            )}
          </div>
        )}

        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {announcement}
        </div>
      </div>
    </DropkitStoreContext.Provider>
  );
}
