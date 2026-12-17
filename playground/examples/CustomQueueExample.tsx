import { useMemo } from "react";
import {
  Ban,
  CircleAlert,
  File as FileIcon,
  FileImage,
  FileText,
  Inbox,
  LoaderCircle,
  RefreshCw,
  Trash2,
  Upload,
  X
} from "lucide-react";
import {
  Badge,
  Button,
  DropkitProvider,
  Dropzone,
  Progress,
  UploadProgress,
  formatBytes,
  getFileTypeLabel,
  useDropkit,
  type UploadFile,
  type UploadStatus
} from "dropkit-react";
import { createDemoUpload, type DemoUploadResult } from "./demo-upload";

const MB = 1024 * 1024;
const INBOX_ACCEPT = {
  "image/*": [".png", ".jpg", ".jpeg", ".webp"],
  "application/pdf": [".pdf"],
  "text/plain": [".txt", ".md"]
};

const STATUS_LABEL: Record<UploadStatus, string> = {
  pending: "Pending",
  uploading: "Uploading",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled"
};

function statusVariant(status: UploadStatus) {
  if (status === "completed") return "success" as const;
  if (status === "failed") return "destructive" as const;
  if (status === "uploading") return "info" as const;
  if (status === "cancelled") return "outline" as const;
  return "secondary" as const;
}

function barColor(status: UploadStatus): string {
  if (status === "completed") return "bg-success";
  if (status === "failed") return "bg-destructive";
  if (status === "uploading") return "bg-info";
  if (status === "cancelled") return "bg-muted-foreground/50";
  return "bg-primary/35";
}

function EntryIcon({ file }: { file: UploadFile<DemoUploadResult> }) {
  if (file.previewUrl) {
    return (
      <img
        src={file.previewUrl}
        alt=""
        className="h-11 w-11 rounded-lg border border-border object-cover"
        draggable={false}
      />
    );
  }
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    return (
      <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-muted/60">
        <FileText className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      </span>
    );
  }
  if (file.type.startsWith("image/")) {
    return (
      <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-muted/60">
        <FileImage className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-muted/60">
      <FileIcon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
    </span>
  );
}

function InboxQueue() {
  const {
    files,
    rejectedFiles,
    addFiles,
    uploadAll,
    retryFile,
    cancelFile,
    removeFile,
    clearCompleted,
    clearRejected
  } = useDropkit<DemoUploadResult>();

  const pendingCount = files.filter((file) => file.status === "pending").length;
  const uploadingCount = files.filter((file) => file.status === "uploading").length;
  const completedCount = files.filter((file) => file.status === "completed").length;
  const isUploadingOnly = pendingCount === 0 && uploadingCount > 0;
  const uploadLabel =
    pendingCount > 0
      ? `Upload ${pendingCount}`
      : isUploadingOnly
        ? `Uploading ${uploadingCount}…`
        : "Upload";

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgb(15_23_42/0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/25 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Inbox className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-5 text-foreground">
              Project assets
            </p>
            <p className="text-xs leading-5 text-muted-foreground">
              {files.length === 0
                ? "A custom inbox built with useDropkit"
                : `${completedCount} of ${files.length} uploaded`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {files.length > 1 && (
            <UploadProgress
              files={files}
              label="Inbox progress"
              showLabel={false}
              className="hidden w-32 sm:block"
            />
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              void uploadAll();
            }}
            disabled={pendingCount === 0}
            aria-busy={isUploadingOnly || undefined}
          >
            {isUploadingOnly ? (
              <LoaderCircle
                className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {uploadLabel}
          </Button>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <Dropzone
          onDrop={(incoming) => {
            addFiles(incoming);
          }}
          accept={INBOX_ACCEPT}
          maxFiles={4}
          maxSize={5 * MB}
          title="Drop files into the inbox"
          browseText="or browse from your computer"
        />

        {rejectedFiles.length > 0 && (
          <div
            role="alert"
            aria-label="Rejected files in inbox"
            className="rounded-lg border border-destructive/25 bg-destructive/[0.035] px-3 py-2.5 text-xs text-destructive"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium leading-5">
                    {rejectedFiles.length} file
                    {rejectedFiles.length === 1 ? "" : "s"} skipped
                  </p>
                  <ul className="mt-1 space-y-1">
                    {rejectedFiles.map((rejected, index) => (
                      <li key={`${rejected.file.name}-${index}`} className="break-words leading-5">
                        {rejected.errors.map((error) => error.message).join(" ")}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label="Dismiss inbox errors"
                onClick={clearRejected}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Inbox className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-foreground">The inbox is empty</p>
            <p className="max-w-xs text-xs leading-5 text-muted-foreground">
              Add up to four files. Every row below this dropzone is rendered from
              your own React state.
            </p>
          </div>
        ) : (
          <ul
            aria-label="Inbox files"
            className="overflow-hidden rounded-xl border border-border"
          >
            {files.map((file) => {
              const canRetry = file.status === "failed" || file.status === "cancelled";
              const canCancel = file.status === "pending" || file.status === "uploading";
              return (
                <li
                  key={file.id}
                  className="flex flex-col gap-3 border-b border-border px-3.5 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="shrink-0">
                      <EntryIcon file={file} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p
                          className="min-w-0 max-w-full truncate text-sm font-medium text-foreground"
                          title={file.name}
                        >
                          {file.name}
                        </p>
                        <Badge variant={statusVariant(file.status)}>
                          {STATUS_LABEL[file.status]}
                        </Badge>
                      </div>
                      <p className="text-xs leading-5 text-muted-foreground">
                        {getFileTypeLabel(file)} · {formatBytes(file.size)}
                        {file.status === "uploading" ? ` · ${Math.round(file.progress)}%` : ""}
                      </p>
                      <Progress
                        value={file.progress}
                        aria-label={`${file.name} inbox progress`}
                        className="h-1 bg-muted"
                        indicatorClassName={barColor(file.status)}
                      />
                      {file.error && (
                        <p role="alert" className="text-xs leading-5 text-destructive">
                          {file.error}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1 pl-14 sm:pl-0">
                    {canRetry && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2.5 text-muted-foreground hover:text-foreground"
                        aria-label={`Retry ${file.name}`}
                        onClick={() => {
                          void retryFile(file.id);
                        }}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Retry
                      </Button>
                    )}
                    {canCancel && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2.5 text-muted-foreground hover:text-foreground"
                        aria-label={`Cancel ${file.name}`}
                        onClick={() => cancelFile(file.id)}
                      >
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => removeFile(file.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {completedCount > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
            <span>
              {completedCount} completed file{completedCount === 1 ? "" : "s"} ready
              to clear
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-muted-foreground hover:text-foreground"
              onClick={clearCompleted}
            >
              Clear completed
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function CustomQueueExample() {
  const upload = useMemo(
    () => createDemoUpload({ minDurationMs: 1100, maxDurationMs: 2200 }),
    []
  );

  return (
    <DropkitProvider
      upload={upload}
      concurrency={2}
      validation={{ accept: INBOX_ACCEPT, maxFiles: 4, maxSize: 5 * MB }}
    >
      <InboxQueue />
    </DropkitProvider>
  );
}
