import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";
import type { DragEvent, KeyboardEvent, MouseEvent } from "react";
import {
  getAcceptAttribute
} from "../core/file-utils";
import type {
  DropzoneInputProps,
  DropzoneRootProps,
  UseDropzoneOptions,
  UseDropzoneResult
} from "../types";

function dataTransferHasFiles(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  const types = Array.from(dataTransfer.types ?? []);
  if (types.includes("Files")) return true;
  const items = Array.from(dataTransfer.items ?? []);
  if (items.some((item) => item.kind === "file")) return true;
  return (dataTransfer.files?.length ?? 0) > 0;
}

function filesFromTransfer(dataTransfer: DataTransfer | null): File[] {
  if (!dataTransfer) return [];
  const files = Array.from(dataTransfer.files ?? []);
  if (files.length > 0) return files;
  return Array.from(dataTransfer.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
}

/**
 * Low-level file-selection hook. It handles the native picker, keyboard
 * activation, and drag/drop state without validation or upload concerns.
 * Pass the resulting files to `addFiles` (via `useDropkit`) for validation.
 *
 * @example
 * const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop });
 * return (
 *   <div {...getRootProps()}>
 *     <input {...getInputProps()} />
 *     {isDragActive ? "Drop here" : "Choose files"}
 *   </div>
 * );
 */
export function useDropzone(options: UseDropzoneOptions): UseDropzoneResult {
  const {
    accept,
    multiple = true,
    disabled = false,
    noClick = false,
    noKeyboard = false,
    ariaLabel,
    ariaDescribedBy
  } = options;

  const rootRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const [isDragActive, setIsDragActive] = useState(false);

  // Keep the latest callback without re-creating DOM handlers on every render.
  const onDropRef = useRef(options.onDrop);
  onDropRef.current = options.onDrop;

  useEffect(() => {
    if (disabled) {
      dragDepthRef.current = 0;
      setIsDragActive(false);
    }
  }, [disabled]);

  const open = useCallback(() => {
    if (disabled) return;
    inputRef.current?.click();
  }, [disabled]);

  const setRootRef = useCallback((node: HTMLElement | null) => {
    rootRef.current = node;
  }, []);

  const setInputRef = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
  }, []);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (disabled || noClick) return;
      // A programmatic input.click() bubbles back to the root; ignore it so the
      // picker is not opened recursively.
      if (event.target === inputRef.current) return;
      open();
    },
    [disabled, noClick, open]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (disabled || noKeyboard) return;
      if (event.target !== event.currentTarget) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      open();
    },
    [disabled, noKeyboard, open]
  );

  const handleDragEnter = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (disabled || !dataTransferHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      dragDepthRef.current += 1;
      setIsDragActive(true);
    },
    [disabled]
  );

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (disabled || !dataTransferHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      if (dragDepthRef.current === 0) dragDepthRef.current = 1;
      setIsDragActive(true);
    },
    [disabled]
  );

  const handleDragLeave = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (disabled) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        event.preventDefault();
        setIsDragActive(false);
      }
    },
    [disabled]
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      dragDepthRef.current = 0;
      setIsDragActive(false);
      if (disabled || !dataTransferHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      const files = filesFromTransfer(event.dataTransfer);
      if (files.length > 0) onDropRef.current(files);
    },
    [disabled]
  );

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const files = Array.from(input.files ?? []);
      // Reset so choosing the same file again still fires a change event.
      input.value = "";
      if (!disabled && files.length > 0) onDropRef.current(files);
    },
    [disabled]
  );

  const handleInputClick = useCallback((event: MouseEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (disabled) event.preventDefault();
  }, [disabled]);

  const getRootProps = (): DropzoneRootProps => ({
    ref: setRootRef,
    role: "button",
    tabIndex: disabled ? -1 : 0,
    "aria-disabled": disabled,
    "aria-label":
      ariaLabel ?? (multiple ? "Upload files" : "Upload a file"),
    ...(ariaDescribedBy ? { "aria-describedby": ariaDescribedBy } : {}),
    ...(noClick ? {} : { onClick: handleClick }),
    ...(noKeyboard ? {} : { onKeyDown: handleKeyDown }),
    onDragEnter: handleDragEnter,
    onDragOver: handleDragOver,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop
  });

  const getInputProps = (): DropzoneInputProps => ({
    ref: setInputRef,
    type: "file",
    ...(getAcceptAttribute(accept) ? { accept: getAcceptAttribute(accept) } : {}),
    multiple,
    disabled,
    tabIndex: -1,
    "aria-label": multiple ? "Choose files" : "Choose a file",
    style: { display: "none" },
    onChange: handleInputChange,
    onClick: handleInputClick
  });

  return {
    getRootProps,
    getInputProps,
    rootRef,
    inputRef,
    isDragActive: isDragActive && !disabled,
    open
  };
}
