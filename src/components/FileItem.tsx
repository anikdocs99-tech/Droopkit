import type { ElementType } from "react";
import {
  Ban,
  CircleAlert,
  File as FileIcon,
  FileImage,
  FileText,
  RefreshCw,
  Trash2
} from "lucide-react";
import { formatBytes, getFileTypeLabel } from "../core/file-utils";
import { cn } from "../lib/utils";
import type { UploadFile, UploadStatus } from "../types";
import { Badge, type BadgeProps } from "./ui/badge";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "./ui/dialog";
import { Progress } from "./ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "./ui/tooltip";

const STATUS_META: Record<
  UploadStatus,
  { label: string; variant: NonNullable<BadgeProps["variant"]> }
> = {
  pending: { label: "Pending", variant: "secondary" },
  uploading: { label: "Uploading", variant: "info" },
  completed: { label: "Completed", variant: "success" },
  failed: { label: "Failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" }
};

export interface FileItemProps<TResponse = unknown> {
  file: UploadFile<TResponse>;
  onRetry?: (file: UploadFile<TResponse>) => void;
  onCancel?: (file: UploadFile<TResponse>) => void;
  onRemove?: (file: UploadFile<TResponse>) => void;
  disabled?: boolean;
  className?: string;
}

interface ActionButtonProps {
  label: string;
  ariaLabel: string;
  icon: ElementType;
  onClick: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

function ActionButton({
  label,
  ariaLabel,
  icon: Icon,
  onClick,
  disabled,
  destructive
}: ActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "h-8 w-8 text-muted-foreground hover:text-foreground",
            destructive && "hover:bg-destructive/10 hover:text-destructive"
          )}
          aria-label={ariaLabel}
          onClick={onClick}
          disabled={disabled}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function FileTypeIcon({ file }: { file: UploadFile<unknown> }) {
  const className = "h-5 w-5 text-muted-foreground";
  if (file.type.startsWith("image/")) {
    return <FileImage className={className} aria-hidden="true" />;
  }
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    return <FileText className={className} aria-hidden="true" />;
  }
  return <FileIcon className={className} aria-hidden="true" />;
}

function progressIndicatorClass(status: UploadStatus): string {
  switch (status) {
    case "completed":
      return "bg-success";
    case "failed":
      return "bg-destructive";
    case "uploading":
      return "bg-info";
    case "cancelled":
      return "bg-muted-foreground/50";
    default:
      return "bg-primary/40";
  }
}

/**
 * One row in an upload queue. Purely presentational: supply action callbacks
 * to enable retry, cancel, and remove controls. Image files open an accessible
 * full-size preview dialog when they have a preview URL.
 */
export function FileItem<TResponse = unknown>({
  file,
  onRetry,
  onCancel,
  onRemove,
  disabled = false,
  className
}: FileItemProps<TResponse>) {
  const status = STATUS_META[file.status];
  const typeLabel = getFileTypeLabel(file);
  const roundedProgress = Math.round(file.progress);
  const canRetry = file.status === "failed" || file.status === "cancelled";
  const canCancel = file.status === "pending" || file.status === "uploading";

  return (
    <Dialog>
      <TooltipProvider delayDuration={350}>
        <div
          className={cn(
            "rounded-xl border bg-card p-3.5 text-card-foreground shadow-[0_1px_2px_rgb(15_23_42/0.03)] transition-colors animate-dk-slide-up motion-reduce:animate-none",
            file.status === "failed" && "border-destructive/30",
            className
          )}
          data-status={file.status}
        >
          <div className="flex items-start gap-3.5">
            {file.previewUrl ? (
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  aria-label={`Preview ${file.name}`}
                  title="Open image preview"
                >
                  <img
                    src={file.previewUrl}
                    alt=""
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                </button>
              </DialogTrigger>
            ) : (
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60"
                aria-hidden="true"
              >
                <FileTypeIcon file={file as UploadFile<unknown>} />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                <div className="min-w-0 flex-1 basis-40">
                  <p
                    className="truncate text-sm font-medium leading-5 text-foreground"
                    title={file.name}
                  >
                    {file.name}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                    <Badge
                      variant="outline"
                      className="px-1.5 py-0 text-[10px] font-semibold tracking-wide"
                      title={file.type || "Unknown MIME type"}
                    >
                      {typeLabel}
                    </Badge>
                    <span className="whitespace-nowrap">{formatBytes(file.size)}</span>
                    <span aria-hidden="true" className="text-border">
                      /
                    </span>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                </div>

                <div className="-mr-1 flex shrink-0 items-center gap-0.5">
                  {canRetry && onRetry && (
                    <ActionButton
                      label="Retry upload"
                      ariaLabel={`Retry upload for ${file.name}`}
                      icon={RefreshCw}
                      onClick={() => onRetry(file)}
                      disabled={disabled}
                    />
                  )}
                  {canCancel && onCancel && (
                    <ActionButton
                      label="Cancel upload"
                      ariaLabel={`Cancel upload for ${file.name}`}
                      icon={Ban}
                      onClick={() => onCancel(file)}
                      disabled={disabled}
                    />
                  )}
                  {onRemove && (
                    <ActionButton
                      label="Remove file"
                      ariaLabel={`Remove file ${file.name}`}
                      icon={Trash2}
                      onClick={() => onRemove(file)}
                      disabled={disabled}
                      destructive
                    />
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <Progress
                  value={file.progress}
                  aria-label={`${file.name} upload progress`}
                  aria-valuetext={`${roundedProgress}%`}
                  className="h-1.5 bg-muted"
                  indicatorClassName={progressIndicatorClass(file.status)}
                />
                {file.status === "uploading" && (
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    Uploading · {roundedProgress}%
                  </p>
                )}
              </div>

              {file.error && (
                <p
                  role="alert"
                  className="flex items-start gap-1.5 text-xs leading-5 text-destructive"
                >
                  <CircleAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="break-words">{file.error}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </TooltipProvider>

      {file.previewUrl && (
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-8">{file.name}</DialogTitle>
            <DialogDescription>
              {typeLabel} · {formatBytes(file.size)}
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[62vh] items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40 p-2">
            <img
              src={file.previewUrl}
              alt={`Preview of ${file.name}`}
              className="max-h-[58vh] w-auto max-w-full rounded-md object-contain"
            />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
