import { LoaderCircle, Upload } from "lucide-react";
import { Button, type ButtonProps } from "./ui/button";

export interface UploadButtonProps
  extends Omit<ButtonProps, "onClick" | "children"> {
  /** Number of pending files. The button is disabled when this is zero. */
  pendingCount: number;
  /** Number currently uploading; used for the label and busy spinner. */
  uploadingCount?: number;
  onUpload: () => void | Promise<void>;
  /** Base label used when there are no pending or uploading files. */
  label?: string;
  showCount?: boolean;
}

/**
 * A button that starts pending uploads. The label reflects queue counts, and a
 * spinner appears while files are uploading and nothing else can be started.
 */
export function UploadButton({
  pendingCount,
  uploadingCount = 0,
  onUpload,
  label = "Upload files",
  showCount = true,
  disabled,
  variant = "default",
  size = "default",
  ...props
}: UploadButtonProps) {
  const isUploadingOnly = pendingCount === 0 && uploadingCount > 0;
  const plural = (count: number) => (count === 1 ? "" : "s");

  let text = label;
  if (showCount) {
    if (pendingCount > 0) {
      text = `Upload ${pendingCount} file${plural(pendingCount)}`;
    } else if (isUploadingOnly) {
      text = `Uploading ${uploadingCount} file${plural(uploadingCount)}…`;
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={disabled || pendingCount === 0}
      aria-busy={isUploadingOnly || undefined}
      onClick={() => {
        void onUpload();
      }}
      {...props}
    >
      {isUploadingOnly ? (
        <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <Upload aria-hidden="true" />
      )}
      {text}
    </Button>
  );
}
