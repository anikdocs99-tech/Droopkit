import type { AcceptOption } from "../types";

const MIME_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "application/json": "JSON",
  "application/zip": "ZIP",
  "application/gzip": "GZ",
  "application/msword": "DOC",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "application/vnd.ms-excel": "XLS",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "application/vnd.ms-powerpoint": "PPT",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPTX",
  "audio/mpeg": "MP3",
  "audio/wav": "WAV",
  "image/gif": "GIF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/svg+xml": "SVG",
  "image/webp": "WEBP",
  "text/csv": "CSV",
  "text/html": "HTML",
  "text/markdown": "MD",
  "text/plain": "TXT",
  "video/mp4": "MP4",
  "video/webm": "WEBM"
};

const EXTENSION_ALIASES: Record<string, string[]> = {
  ".jpg": [".jpg", ".jpeg"],
  ".jpeg": [".jpg", ".jpeg"],
  ".tif": [".tif", ".tiff"],
  ".tiff": [".tif", ".tiff"],
  ".htm": [".htm", ".html"],
  ".html": [".htm", ".html"],
  ".yaml": [".yaml", ".yml"],
  ".yml": [".yaml", ".yml"],
  ".md": [".md", ".markdown"],
  ".markdown": [".md", ".markdown"]
};

function flattenAccept(accept: AcceptOption): string[] {
  if (typeof accept === "string") {
    return accept
      .split(",")
      .map((token) => token.trim())
      .filter(Boolean);
  }

  if (Array.isArray(accept)) {
    return accept.map((token) => token.trim()).filter(Boolean);
  }

  const record = accept as Readonly<Record<string, readonly string[]>>;
  const tokens: string[] = [];
  for (const [mime, extensions] of Object.entries(record)) {
    tokens.push(mime);
    for (const extension of extensions) {
      tokens.push(extension);
    }
  }
  return tokens.map((token) => token.trim()).filter(Boolean);
}

/** Normalizes any supported `accept` shape into a flat, de-duplicated token list. */
export function getAcceptTokens(accept?: AcceptOption): string[] {
  if (!accept) return [];
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const rawToken of flattenAccept(accept)) {
    const token = rawToken.toLowerCase();
    if (!seen.has(token)) {
      seen.add(token);
      tokens.push(token);
    }
  }
  return tokens;
}

/** Builds the comma-separated value for a native file input. */
export function getAcceptAttribute(accept?: AcceptOption): string | undefined {
  const tokens = getAcceptTokens(accept);
  return tokens.length > 0 ? tokens.join(",") : undefined;
}

/** A short, human-friendly list such as "PNG, JPG, PDF". */
export function formatAcceptedTypes(accept?: AcceptOption): string {
  const tokens = getAcceptTokens(accept);
  if (tokens.length === 0) return "Any file type";

  const labels: string[] = [];
  const mimeTypesWithExtensions = new Set<string>();
  if (accept && typeof accept === "object" && !Array.isArray(accept)) {
    for (const [mime, extensions] of Object.entries(
      accept as Readonly<Record<string, readonly string[]>>
    )) {
      if (extensions.length > 0) mimeTypesWithExtensions.add(mime.toLowerCase());
    }
  }

  for (const token of tokens) {
    if (token.startsWith(".")) {
      labels.push(token.slice(1).toUpperCase());
    } else if (token.endsWith("/*")) {
      const family = token.slice(0, -2);
      labels.push(
        family.length > 0
          ? `${family.charAt(0).toUpperCase()}${family.slice(1)} files`
          : "Any file type"
      );
    } else {
      if (mimeTypesWithExtensions.has(token)) {
        // This MIME type's extensions are already displayed with friendlier labels.
        continue;
      }
      labels.push(MIME_LABELS[token] ?? token);
    }
  }

  return [...new Set(labels)].join(", ") || "Any file type";
}

export function getFileExtension(fileName: string): string {
  const baseName = fileName.split(/[\\/]/).pop() ?? fileName;
  const dotIndex = baseName.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex === baseName.length - 1) return "";
  return baseName.slice(dotIndex).toLowerCase();
}

/** True when a MIME type or file extension matches at least one accepted token. */
export function matchesAccept(file: File, accept?: AcceptOption): boolean {
  const tokens = getAcceptTokens(accept);
  if (tokens.length === 0) return true;

  const mime = file.type.toLowerCase();
  const fileName = file.name.toLowerCase();
  const extension = getFileExtension(fileName);

  return tokens.some((token) => {
    if (token.startsWith(".")) {
      const acceptedExtensions = EXTENSION_ALIASES[token] ?? [token];
      return acceptedExtensions.includes(extension);
    }
    if (token.endsWith("/*")) {
      return mime.startsWith(token.slice(0, -1));
    }
    return mime === token;
  });
}

/**
 * The metadata signature used for duplicate prevention. Identical metadata
 * means identical file for this purpose; contents are not hashed.
 */
export function getFileFingerprint(file: File): string {
  return [file.name, file.size, file.type, file.lastModified].join("::");
}

/** Creates an image preview URL when the browser supports object URLs. */
export function createPreviewUrl(file: File): string | null {
  if (!file.type.startsWith("image/")) return null;
  if (
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return null;
  }
  return URL.createObjectURL(file);
}

export function revokePreviewUrl(url: string | null | undefined): void {
  if (!url) return;
  if (
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  ) {
    URL.revokeObjectURL(url);
  }
}

/** Formats a byte count using binary units and up to two decimal places. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / 1024 ** exponent;
  const decimals = exponent === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${Number(value.toFixed(decimals))} ${units[exponent]}`;
}

/** Returns a compact type label for a file badge, such as "PDF" or "PNG". */
export function getFileTypeLabel(file: Pick<File, "name" | "type">): string {
  const extension = getFileExtension(file.name);
  if (extension) return extension.slice(1).toUpperCase();
  if (file.type && MIME_LABELS[file.type.toLowerCase()]) {
    return MIME_LABELS[file.type.toLowerCase()];
  }
  if (file.type.includes("/")) {
    return file.type.split("/")[1].toUpperCase();
  }
  return "FILE";
}

export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.min(100, Math.max(0, progress));
}

/** Converts a FileList or iterable into a real array without relying on DOM iterables. */
export function toFileArray(files: FileList | readonly File[]): File[] {
  return Array.from(files);
}
