import type { ReactNode } from "react";
import { useDropkit } from "../hooks/useDropkit";
import { cn } from "../lib/utils";
import type { UploadFile, UploadHandler } from "../types";
import { FileItem } from "./FileItem";

export interface FileListProps<TResponse = unknown> {
  /** Custom list to render instead of the provider's queue. Actions still use the provider by default. */
  files?: UploadFile<TResponse>[];
  /** Handler override used by the default retry actions. */
  onUpload?: UploadHandler<TResponse> | null;
  onRetry?: (file: UploadFile<TResponse>) => void;
  onCancel?: (file: UploadFile<TResponse>) => void;
  onRemove?: (file: UploadFile<TResponse>) => void;
  disabled?: boolean;
  /** Optional content shown when the queue is empty. Nothing is rendered by default. */
  emptyText?: ReactNode;
  className?: string;
  listClassName?: string;
}

/**
 * Connected queue list. Place it inside DropkitProvider (or FileUploader) and
 * override individual actions only when needed.
 */
export function FileList<TResponse = unknown>({
  files: filesProp,
  onUpload,
  onRetry,
  onCancel,
  onRemove,
  disabled,
  emptyText,
  className,
  listClassName
}: FileListProps<TResponse>) {
  const store = useDropkit<TResponse>();
  const files = filesProp ?? store.files;

  if (files.length === 0) {
    if (emptyText === undefined || emptyText === null) return null;
    return (
      <p className={cn("text-center text-sm text-muted-foreground", className)}>
        {emptyText}
      </p>
    );
  }

  return (
    <ul
      aria-label="Upload queue"
      className={cn("space-y-2.5", listClassName, className)}
    >
      {files.map((file) => (
        <li key={file.id}>
          <FileItem
            file={file}
            disabled={disabled}
            onRetry={(entry) => {
              if (onRetry) onRetry(entry);
              else void store.retryFile(entry.id, onUpload);
            }}
            onCancel={(entry) => {
              if (onCancel) onCancel(entry);
              else store.cancelFile(entry.id);
            }}
            onRemove={(entry) => {
              if (onRemove) onRemove(entry);
              else store.removeFile(entry.id);
            }}
          />
        </li>
      ))}
    </ul>
  );
}
