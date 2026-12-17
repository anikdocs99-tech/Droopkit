import { useId } from "react";
import type { ReactNode } from "react";
import { CircleAlert, CloudUpload, Upload } from "lucide-react";
import { formatAcceptedTypes, formatBytes } from "../core/file-utils";
import { useDropzone } from "../hooks/useDropzone";
import { cn } from "../lib/utils";
import type { AcceptOption } from "../types";

export interface DropzoneProps {
  /** Receives raw files from a drop or the file picker. Validation happens in the store. */
  onDrop: (files: File[]) => void;
  accept?: AcceptOption;
  multiple?: boolean;
  disabled?: boolean;
  noClick?: boolean;
  noKeyboard?: boolean;
  maxSize?: number;
  minSize?: number;
  maxFiles?: number;
  /** Controlled error message. Shown below the drop area with `role="alert"`. */
  error?: string | null;
  /** Replaces the default "Drag and drop your files here" heading. */
  title?: ReactNode;
  /** Replaces the default "Or browse files" prompt. */
  browseText?: ReactNode;
  /** Extra hint content rendered below the supported-type line. */
  children?: ReactNode;
  className?: string;
}

function formatConstraints(
  accept: AcceptOption | undefined,
  maxSize: number | undefined,
  minSize: number | undefined,
  maxFiles: number | undefined,
  multiple: boolean
): string {
  const parts = [formatAcceptedTypes(accept)];
  if (minSize !== undefined && maxSize !== undefined) {
    parts.push(`${formatBytes(minSize)} – ${formatBytes(maxSize)}`);
  } else if (maxSize !== undefined) {
    parts.push(`Up to ${formatBytes(maxSize)}`);
  } else if (minSize !== undefined) {
    parts.push(`At least ${formatBytes(minSize)}`);
  } else {
    parts.push("Any size");
  }
  if (maxFiles !== undefined && multiple) {
    parts.push(`Max ${maxFiles} file${maxFiles === 1 ? "" : "s"}`);
  }
  return parts.join(" · ");
}

/**
 * Accessible drop area with drag-over, hover, focus, disabled, and error
 * states. It uses `useDropzone` internally and never uploads by itself.
 */
export function Dropzone({
  onDrop,
  accept,
  multiple = true,
  disabled = false,
  noClick = false,
  noKeyboard = false,
  maxSize,
  minSize,
  maxFiles,
  error,
  title,
  browseText,
  children,
  className
}: DropzoneProps) {
  const hintId = useId();
  const errorId = useId();

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    multiple,
    disabled,
    noClick,
    noKeyboard,
    ariaLabel: `${multiple ? "Upload files" : "Upload a file"}: drag and drop or browse`,
    ariaDescribedBy: error ? `${hintId} ${errorId}` : hintId
  });

  return (
    <div className={cn("w-full space-y-2", className)}>
      <div
        {...getRootProps()}
        data-drag-active={isDragActive ? "true" : "false"}
        data-disabled={disabled ? "true" : "false"}
        data-invalid={error ? "true" : "false"}
        className={cn(
          "group flex min-h-[190px] w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-border bg-muted/30 px-5 py-7 text-center transition-colors duration-200 hover:border-foreground/25 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none",
          isDragActive &&
            "border-primary bg-primary/[0.04] shadow-[inset_0_0_0_1px_hsl(var(--dk-primary))] hover:border-primary hover:bg-primary/[0.04]",
          disabled &&
            "cursor-not-allowed border-border bg-muted/20 opacity-60 hover:border-border hover:bg-muted/20",
          error &&
            "border-destructive/70 bg-destructive/[0.03] hover:border-destructive hover:bg-destructive/[0.04]"
        )}
      >
        <input {...getInputProps()} />

        <div
          className={cn(
            "mb-1 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0",
            isDragActive && "-translate-y-0.5 border-primary/30 text-foreground"
          )}
          aria-hidden="true"
        >
          {isDragActive ? (
            <CloudUpload className="h-5 w-5" />
          ) : (
            <Upload className="h-5 w-5" />
          )}
        </div>

        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground sm:text-[15px]">
            {isDragActive
              ? multiple
                ? "Drop your files to add them"
                : "Drop your file to add it"
              : (title ??
                `Drag and drop your ${multiple ? "files" : "file"} here`)}
          </p>
          <p className="text-sm text-muted-foreground">
            {browseText ?? (
              <>
                Or{" "}
                <span className="font-medium text-foreground underline decoration-border underline-offset-4">
                  browse {multiple ? "files" : "file"}
                </span>
              </>
            )}
          </p>
        </div>

        <p
          id={hintId}
          className="max-w-full text-xs leading-5 text-muted-foreground"
        >
          {formatConstraints(accept, maxSize, minSize, maxFiles, multiple)}
        </p>
        {children}
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-xs leading-5 text-destructive"
        >
          <CircleAlert
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
