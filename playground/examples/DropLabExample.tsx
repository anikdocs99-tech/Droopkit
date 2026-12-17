import { useId, useMemo, useState } from "react";
import type { DragEvent } from "react";
import {
  CircleAlert,
  CloudUpload,
  MousePointerClick,
  Trash2,
  X
} from "lucide-react";
import {
  Button,
  DropkitProvider,
  FileList,
  UploadButton,
  cn,
  useDropkit,
  useDropzone
} from "dropkit-react";
import { createDemoUpload, type DemoUploadResult } from "./demo-upload";

const MB = 1024 * 1024;
const DROP_ACCEPT = {
  "image/*": [".png", ".jpg", ".jpeg", ".webp"],
  "application/pdf": [".pdf"],
  "text/plain": [".txt", ".md"]
};

function hasFilePayload(event: DragEvent<HTMLElement>): boolean {
  const transfer = event.dataTransfer;
  if (!transfer) return false;
  return (
    Array.from(transfer.types ?? []).includes("Files") ||
    (transfer.files?.length ?? 0) > 0
  );
}

function DropLab() {
  const store = useDropkit<DemoUploadResult>();
  const {
    files,
    rejectedFiles,
    addFiles,
    clearRejected,
    reset
  } = store;
  const hintId = useId();
  const [dragEnters, setDragEnters] = useState(0);
  const [drops, setDrops] = useState(0);
  const [lastEvent, setLastEvent] = useState("Waiting for a file drag or drop");
  const [lastDropped, setLastDropped] = useState("");

  function handleDrop(incoming: File[]) {
    const result = addFiles(incoming);
    setDrops((count) => count + 1);
    setLastDropped(
      result.accepted.length > 0
        ? result.accepted.map((file) => file.name).join(", ")
        : "No new files were accepted"
    );
    setLastEvent(
      `Drop received: ${incoming.length} file${incoming.length === 1 ? "" : "s"} inspected`
    );
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleDrop,
    accept: DROP_ACCEPT,
    multiple: true,
    ariaLabel: "Drop lab: drag files here or browse",
    ariaDescribedBy: hintId
  });
  const baseRootProps = getRootProps();
  const rootProps = {
    ...baseRootProps,
    onDragEnter: (event: DragEvent<HTMLElement>) => {
      if (hasFilePayload(event)) {
        setDragEnters((count) => count + 1);
        setLastEvent("Files entered the drop target");
      }
      baseRootProps.onDragEnter(event);
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      baseRootProps.onDrop(event);
    }
  };

  const pendingCount = files.filter((file) => file.status === "pending").length;
  const uploadingCount = files.filter((file) => file.status === "uploading").length;

  const stats = [
    { label: "Drag enters", value: dragEnters },
    { label: "Drops", value: drops },
    { label: "In queue", value: files.length }
  ];

  return (
    <div>
      <div className="grid grid-cols-3 gap-2.5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-border bg-muted/25 px-3 py-2.5"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {stat.label}
            </p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums tracking-tight text-foreground">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div
        {...rootProps}
        data-drag-active={isDragActive ? "true" : "false"}
        className={cn(
          "mt-3 flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 px-5 py-7 text-center transition-colors duration-200 hover:border-foreground/25 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none",
          isDragActive &&
            "border-[hsl(var(--brand))] bg-[hsl(var(--brand-soft))] shadow-[inset_0_0_0_1px_hsl(var(--brand))] hover:border-[hsl(var(--brand))] hover:bg-[hsl(var(--brand-soft))]"
        )}
      >
        <input {...getInputProps()} />
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground shadow-sm transition-transform duration-200 motion-reduce:transition-none",
            isDragActive && "-translate-y-1 text-[hsl(var(--brand))]"
          )}
          aria-hidden="true"
        >
          {isDragActive ? (
            <CloudUpload className="h-5 w-5" />
          ) : (
            <MousePointerClick className="h-5 w-5" />
          )}
        </div>
        <p className="mt-3 text-[15px] font-medium text-foreground">
          {isDragActive
            ? "Release to drop your files"
            : "Drag files anywhere in this area"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          or{" "}
          <span className="font-medium text-foreground underline decoration-border underline-offset-4">
            browse files
          </span>{" "}
          with the keyboard
        </p>
        <p id={hintId} className="mt-3 text-xs leading-5 text-muted-foreground">
          Images, PDF, TXT, MD · Up to 8 MB · Max 6 files
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-muted-foreground">
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            isDragActive ? "bg-[hsl(var(--brand))]" : "bg-muted-foreground/40"
          )}
          aria-hidden="true"
        />
        <span>{lastEvent}</span>
        {lastDropped && (
          <>
            <span aria-hidden="true" className="text-border">
              /
            </span>
            <span className="break-all">
              Latest: <span className="font-medium text-foreground">{lastDropped}</span>
            </span>
          </>
        )}
      </div>

      {rejectedFiles.length > 0 && (
        <div
          role="alert"
          aria-label="Rejected files in drop lab"
          className="mt-3 rounded-lg border border-destructive/25 bg-destructive/[0.035] px-3 py-2.5 text-xs text-destructive"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <ul className="min-w-0 space-y-1">
                {rejectedFiles.map((rejected, index) => (
                  <li key={`${rejected.file.name}-${index}`} className="break-words leading-5">
                    {rejected.errors.map((error) => error.message).join(" ")}
                  </li>
                ))}
              </ul>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label="Dismiss drop lab errors"
              onClick={clearRejected}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <UploadButton
              pendingCount={pendingCount}
              uploadingCount={uploadingCount}
              onUpload={() => store.uploadAll()}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={reset}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear queue
            </Button>
          </div>
          <FileList />
        </div>
      )}
    </div>
  );
}

export function DropLabExample() {
  const upload = useMemo(
    () => createDemoUpload({ minDurationMs: 1200, maxDurationMs: 2300 }),
    []
  );

  return (
    <DropkitProvider
      upload={upload}
      concurrency={2}
      validation={{ accept: DROP_ACCEPT, maxFiles: 6, maxSize: 8 * MB }}
    >
      <DropLab />
    </DropkitProvider>
  );
}
