import { describe, expect, it } from "vitest";
import {
  formatAcceptedTypes,
  formatBytes,
  getAcceptTokens,
  matchesAccept,
  mergeValidationOptions,
  validateFiles
} from "../src";
import { createTestFile } from "./helpers";

const pdf = createTestFile("report.pdf", { type: "application/pdf", size: 2048 });
const png = createTestFile("photo.png", { type: "image/png", size: 1024 });
const jpg = createTestFile("photo.jpg", { type: "image/jpeg", size: 1024 });
const txt = createTestFile("notes.txt", { type: "text/plain", size: 128 });

describe("accepted types", () => {
  it("accepts MIME types, wildcards, and extensions", () => {
    expect(matchesAccept(pdf, "application/pdf")).toBe(true);
    expect(matchesAccept(pdf, "image/*")).toBe(false);
    expect(matchesAccept(png, "image/*")).toBe(true);
    expect(matchesAccept(txt, ".txt")).toBe(true);
    expect(matchesAccept(createTestFile("script.exe"), [".pdf", "image/*"])).toBe(false);
    expect(matchesAccept(createTestFile("scan.PDF"), ".pdf")).toBe(true);
  });

  it("supports the MIME-to-extensions object shape", () => {
    const accept = { "image/*": [".png", ".jpg"], "application/pdf": [".pdf"] };
    expect(matchesAccept(png, accept)).toBe(true);
    expect(matchesAccept(jpg, accept)).toBe(true);
    expect(matchesAccept(pdf, accept)).toBe(true);
    expect(matchesAccept(txt, accept)).toBe(false);
    expect(getAcceptTokens(accept)).toEqual([
      "image/*",
      ".png",
      ".jpg",
      "application/pdf",
      ".pdf"
    ]);
  });

  it("treats .jpg and .jpeg as aliases and lists friendly type labels", () => {
    expect(matchesAccept(createTestFile("photo.jpeg"), ".jpg")).toBe(true);
    expect(
      formatAcceptedTypes({ "image/*": [".png", ".jpg"], "application/pdf": [".pdf"] })
    ).toBe("Image files, PNG, JPG, PDF");
    expect(formatAcceptedTypes()).toBe("Any file type");
    expect(formatAcceptedTypes(["application/pdf", "text/plain"])).toBe("PDF, TXT");
  });
});

describe("validateFiles", () => {
  it("returns accepted and rejected files separately", () => {
    const result = validateFiles([pdf, txt], { accept: { "application/pdf": [".pdf"] } });
    expect(result.accepted).toEqual([pdf]);
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0]?.file).toBe(txt);
    expect(result.rejected[0]?.errors).toEqual([
      expect.objectContaining({ code: "invalid-type" })
    ]);
    expect(result.rejected[0]?.errors[0]?.message).toContain("unsupported file type");
  });

  it("rejects files above the maximum size with a clear message", () => {
    const large = createTestFile("large.pdf", { type: "application/pdf", size: 2048 });
    const withinLimit = createTestFile("small.pdf", {
      type: "application/pdf",
      size: 512
    });
    const result = validateFiles([large, withinLimit], { maxSize: 1024 });
    expect(result.accepted).toEqual([withinLimit]);
    expect(result.rejected[0]?.errors[0]).toEqual({
      code: "file-too-large",
      message: '"large.pdf" is too large. The maximum size is 1 KB.'
    });
  });

  it("accepts a file exactly at the maximum size", () => {
    const exact = createTestFile("exact.pdf", { type: "application/pdf", size: 1024 });
    expect(validateFiles([exact], { maxSize: 1024 }).accepted).toEqual([exact]);
  });

  it("rejects files below the minimum size, including empty files when minSize is set", () => {
    const small = createTestFile("small.txt", { type: "text/plain", size: 10 });
    const result = validateFiles([small], { minSize: 100 });
    expect(result.accepted).toHaveLength(0);
    expect(result.rejected[0]?.errors[0]?.code).toBe("file-too-small");
    expect(result.rejected[0]?.errors[0]?.message).toContain("minimum size is 100 B");

    const empty = createTestFile("empty.txt", { type: "text/plain" });
    expect(
      validateFiles([empty], { minSize: 100 }).rejected[0]?.errors[0]?.code
    ).toBe("file-too-small");
  });

  it("can reject empty files when allowEmpty is false", () => {
    const empty = createTestFile("empty.txt", { type: "text/plain" });
    expect(validateFiles([empty]).accepted).toEqual([empty]);
    const result = validateFiles([empty], { allowEmpty: false, minSize: 10 });
    expect(result.accepted).toEqual([]);
    expect(result.rejected[0]?.errors).toEqual([
      expect.objectContaining({ code: "empty-file" })
    ]);
  });

  it("reports multiple validation problems for one file", () => {
    const wrong = createTestFile("script.exe", { size: 2000 });
    const errors = validateFiles([wrong], {
      accept: "image/*",
      maxSize: 1000,
      minSize: 3000
    }).rejected[0]?.errors;
    expect(errors?.map((error) => error.code)).toEqual([
      "file-too-small",
      "file-too-large",
      "invalid-type"
    ]);
  });

  it("enforces maxFiles across existing and incoming files", () => {
    const newPdf = createTestFile("new.pdf", {
      type: "application/pdf",
      size: 500
    });
    const result = validateFiles([png, jpg, newPdf], {
      existingFiles: [pdf],
      maxFiles: 3
    });
    expect(result.accepted).toEqual([png, jpg]);
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0]?.errors[0]?.code).toBe("too-many-files");
  });

  it("accepts only one file at a time when multiple is false", () => {
    const result = validateFiles([png, jpg], { multiple: false });
    expect(result.accepted).toEqual([png]);
    expect(result.rejected[0]?.errors[0]?.message).toContain("Only one file");
    const existingResult = validateFiles([png], {
      multiple: false,
      existingFiles: [jpg]
    });
    expect(existingResult.accepted).toEqual([]);
    expect(existingResult.rejected[0]?.errors[0]?.code).toBe("too-many-files");
  });

  it("rejects duplicates within one batch and against existing files by default", () => {
    const sameNameDifferentContent = createTestFile("photo.png", {
      type: "image/png",
      size: 1024
    });
    const batch = validateFiles([png, sameNameDifferentContent]);
    expect(batch.accepted).toEqual([png]);
    expect(batch.rejected[0]?.errors[0]?.code).toBe("duplicate-file");

    const existing = validateFiles([png], { existingFiles: [png] });
    expect(existing.accepted).toEqual([]);
    expect(existing.rejected[0]?.errors[0]).toEqual(
      expect.objectContaining({ code: "duplicate-file" })
    );
  });

  it("allows duplicates when preventDuplicates is false", () => {
    const result = validateFiles([png, png], {
      existingFiles: [png],
      preventDuplicates: false
    });
    expect(result.accepted).toEqual([png, png]);
    expect(result.rejected).toEqual([]);
  });

  it("does not let a rejected duplicate consume a maxFiles slot", () => {
    const result = validateFiles([png, png, jpg], {
      maxFiles: 2
    });
    expect(result.accepted).toEqual([png, jpg]);
    expect(result.rejected[0]?.errors.map((error) => error.code)).toEqual([
      "duplicate-file"
    ]);
  });

  it("accepts a FileList-shaped input", () => {
    const list = {
      0: pdf,
      1: txt,
      length: 2,
      item: (index: number) => (index === 0 ? pdf : txt),
      [Symbol.iterator]: function* () {
        yield pdf;
        yield txt;
      }
    } as unknown as FileList;
    expect(validateFiles(list, { accept: ".pdf" }).accepted).toEqual([pdf]);
  });
});

describe("utility formatting", () => {
  it("formats byte sizes and merges options without dropping false values", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(10 * 1024 * 1024)).toBe("10 MB");
    expect(
      mergeValidationOptions(
        { accept: "image/*", multiple: true, allowEmpty: false },
        { multiple: false, allowEmpty: undefined }
      )
    ).toEqual({ accept: "image/*", multiple: false, allowEmpty: false });
  });
});
