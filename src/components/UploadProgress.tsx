import { clampProgress } from "../core/file-utils";
import { cn } from "../lib/utils";
import type { UploadFile } from "../types";
import { Progress } from "./ui/progress";

export interface UploadProgressProps {
  /** Explicit progress from 0 to 100. Ignored when `files` is supplied. */
  value?: number;
  /** Compute byte-weighted overall progress across this queue. */
  files?: readonly UploadFile<unknown>[];
  label?: string;
  showLabel?: boolean;
  className?: string;
  indicatorClassName?: string;
}

function overallProgress(files: readonly UploadFile<unknown>[]): number {
  if (files.length === 0) return 0;
  let weightedProgress = 0;
  let totalWeight = 0;
  for (const file of files) {
    // Zero-byte files still get a small weight so their completed state counts.
    const weight = Math.max(file.size, 1);
    weightedProgress += clampProgress(file.progress) * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? weightedProgress / totalWeight : 0;
}

/**
 * A labelled progress bar for one value or an entire queue. Queue progress is
 * weighted by file size and reflects only progress reported by upload handlers.
 */
export function UploadProgress({
  value,
  files,
  label = "Upload progress",
  showLabel = true,
  className,
  indicatorClassName
}: UploadProgressProps) {
  const progress = files ? overallProgress(files) : clampProgress(value ?? 0);
  const rounded = Math.round(progress);
  const completed = files
    ? files.filter((file) => file.status === "completed").length
    : 0;
  const valueText = files
    ? `${rounded}% complete, ${completed} of ${files.length} files finished`
    : `${rounded}% complete`;

  return (
    <div className={cn("w-full space-y-1.5", className)}>
      {showLabel && (
        <div className="flex items-center justify-between gap-3 text-xs leading-4">
          <span className="font-medium text-foreground">{label}</span>
          <span className="tabular-nums text-muted-foreground">
            {files ? `${completed}/${files.length} · ${rounded}%` : `${rounded}%`}
          </span>
        </div>
      )}
      <Progress
        value={progress}
        aria-label={label}
        aria-valuetext={valueText}
        indicatorClassName={cn("bg-info", indicatorClassName)}
      />
    </div>
  );
}
