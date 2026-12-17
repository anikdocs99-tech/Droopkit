import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import {
  DropkitProvider,
  FileItem,
  FileList,
  FileUploader,
  UploadButton,
  UploadProgress,
  useDropkit,
  type UploadFile,
  type UploadHandler
} from "../src";
import { createTestFile, dataTransferFor, deferred, readLater } from "./helpers";

const pdf = createTestFile("report.pdf", {
  type: "application/pdf",
  size: 2048,
  content: "pdf"
});
const text = createTestFile("notes.txt", {
  type: "text/plain",
  size: 128,
  content: "notes"
});
const image = createTestFile("photo.png", {
  type: "image/png",
  size: 512,
  content: "image"
});

function chooseFiles(input: Element, files: File[]): void {
  Object.defineProperty(input, "files", { configurable: true, value: files });
  fireEvent.change(input);
}

function getFileInput(): HTMLInputElement {
  return screen.getByLabelText("Choose files", { selector: "input" }) as HTMLInputElement;
}

function makeEntry(overrides: Partial<UploadFile<string>> = {}): UploadFile<string> {
  return {
    id: "entry-1",
    file: pdf,
    name: pdf.name,
    size: pdf.size,
    type: pdf.type,
    status: "pending",
    progress: 0,
    error: null,
    response: null,
    previewUrl: null,
    addedAt: 1,
    startedAt: null,
    completedAt: null,
    ...overrides
  };
}

describe("FileUploader rendering and selection", () => {
  it("renders the drop prompt, supported types, size hint, and accessible picker", () => {
    render(<FileUploader accept=".pdf" maxSize={1024} maxFiles={3} />);
    const root = screen.getByRole("button", {
      name: /Upload files: drag and drop or browse/i
    });
    expect(root).toHaveAttribute("aria-label", "Upload files: drag and drop or browse");
    expect(screen.getByText("Drag and drop your files here")).toBeInTheDocument();
    expect(screen.getByText("browse files")).toBeInTheDocument();
    const hint = document.getElementById(root.getAttribute("aria-describedby") ?? "");
    expect(hint).toHaveTextContent("PDF · Up to 1 KB · Max 3 files");
    const input = getFileInput();
    expect(input).toHaveAttribute("type", "file");
    expect(input).toHaveAttribute("accept", ".pdf");
    expect(input.multiple).toBe(true);

    // Without a handler, the queue can still be prepared but uploading is disabled.
    expect(screen.queryByRole("button", { name: /^Upload \d/ })).not.toBeInTheDocument();
  });

  it("supports single-file copy and constraints", () => {
    render(<FileUploader multiple={false} accept="image/*" minSize={100} />);
    expect(
      screen.getByRole("button", { name: /Upload a file: drag and drop or browse/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Drag and drop your file here")).toBeInTheDocument();
    expect(screen.getByText("browse file")).toBeInTheDocument();
    expect(screen.getByText(/Image files · At least 100 B/)).toBeInTheDocument();
    const input = screen.getByLabelText("Choose a file", { selector: "input" });
    expect(input).not.toBeChecked();
    expect((input as HTMLInputElement).multiple).toBe(false);
  });

  it("applies a controlled error state with an accessible alert", () => {
    render(<FileUploader error="The storage service is unavailable." />);
    const root = screen.getByRole("button", { name: /Upload files/ });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("The storage service is unavailable.");
    expect(alert.id).toBeTruthy();
    expect(root.getAttribute("aria-describedby")).toContain(alert.id);
    expect(root).toHaveAttribute("data-invalid", "true");
  });

  it("supports a disabled state across pointer, keyboard, and input", () => {
    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => undefined);
    const onFilesAdded = vi.fn();
    render(<FileUploader disabled onFilesAdded={onFilesAdded} />);
    const root = screen.getByRole("button", { name: /Upload files/ });
    expect(root).toHaveAttribute("aria-disabled", "true");
    expect(root.tabIndex).toBe(-1);
    expect(getFileInput()).toBeDisabled();
    fireEvent.click(root);
    fireEvent.keyDown(root, { key: "Enter" });
    chooseFiles(getFileInput(), [pdf]);
    expect(clickSpy).not.toHaveBeenCalled();
    expect(onFilesAdded).not.toHaveBeenCalled();
    expect(screen.queryByText("report.pdf")).not.toBeInTheDocument();
  });

  it("adds valid files to the queue and reports accepted and rejected files separately", async () => {
    const onFilesAdded = vi.fn();
    render(
      <FileUploader
        accept=".pdf"
        maxSize={4096}
        onUpload={async () => "ok"}
        onFilesAdded={onFilesAdded}
      />
    );
    chooseFiles(getFileInput(), [pdf, text]);
    expect(await screen.findByText("report.pdf")).toBeInTheDocument();
    const queue = screen.getByRole("list", { name: "Upload queue" });
    expect(within(queue).getByText("report.pdf")).toBeInTheDocument();
    expect(within(queue).queryByText("notes.txt")).not.toBeInTheDocument();
    const rejectedAlert = screen.getByRole("alert", { name: "Rejected files" });
    expect(rejectedAlert).toHaveTextContent(
      "notes.txt"
    );
    expect(rejectedAlert).toHaveTextContent(
      "unsupported file type"
    );
    expect(onFilesAdded).toHaveBeenCalledWith({
      accepted: [pdf],
      rejected: [expect.objectContaining({ file: text })]
    });
    expect(screen.getByRole("button", { name: "Upload 1 file" })).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Added 1 file to the upload queue."
    );

    fireEvent.click(screen.getByRole("button", { name: "Dismiss rejected files" }));
    expect(screen.queryByRole("alert", { name: "Rejected files" })).not.toBeInTheDocument();
  });

  it("explains an oversized file and can be restricted to a single file", async () => {
    render(<FileUploader multiple={false} maxSize={1024} onUpload={async () => "ok"} />);
    const singleInput = () =>
      screen.getByLabelText("Choose a file", { selector: "input" });
    chooseFiles(singleInput(), [pdf]);
    expect(
      await screen.findByRole("alert", { name: "Rejected files" })
    ).toHaveTextContent("maximum size is 1 KB");
    expect(screen.queryByRole("list", { name: "Upload queue" })).not.toBeInTheDocument();

    const small = createTestFile("small.pdf", { type: "application/pdf", size: 100 });
    chooseFiles(singleInput(), [small]);
    expect(await screen.findByText("small.pdf")).toBeInTheDocument();
    const secondValid = createTestFile("second.pdf", {
      type: "application/pdf",
      size: 200
    });
    chooseFiles(singleInput(), [secondValid]);
    expect(
      await screen.findByRole("alert", { name: "Rejected files" })
    ).toHaveTextContent("Only one file can be accepted");
    expect(within(screen.getByRole("list", { name: "Upload queue" })).getAllByText("small.pdf")).toHaveLength(1);
  });

  it("rejects duplicates by default but allows them when configured", async () => {
    const { unmount } = render(<FileUploader onUpload={async () => "ok"} />);
    chooseFiles(getFileInput(), [pdf]);
    chooseFiles(getFileInput(), [pdf]);
    expect(
      await screen.findByRole("alert", { name: "Rejected files" })
    ).toHaveTextContent("already in the upload queue");
    expect(
      within(screen.getByRole("list", { name: "Upload queue" })).getAllByText("report.pdf")
    ).toHaveLength(1);
    unmount();

    render(<FileUploader preventDuplicates={false} onUpload={async () => "ok"} />);
    chooseFiles(getFileInput(), [pdf]);
    chooseFiles(getFileInput(), [pdf]);
    await waitFor(() => expect(screen.getAllByText("report.pdf")).toHaveLength(2));
  });

  it("drops files onto the dropzone, shows the drag-over state, and respects limits", async () => {
    const onUpload = vi.fn(async () => "ok");
    render(<FileUploader accept=".pdf" maxFiles={2} onUpload={onUpload} />);
    const root = screen.getByRole("button", { name: /Upload files/ });
    fireEvent.dragEnter(root, { dataTransfer: dataTransferFor([pdf, text]) });
    expect(root).toHaveAttribute("data-drag-active", "true");
    expect(screen.getByText("Drop your files to add them")).toBeInTheDocument();
    fireEvent.drop(root, { dataTransfer: dataTransferFor([pdf, text]) });
    expect(root).toHaveAttribute("data-drag-active", "false");
    expect(await screen.findByText("report.pdf")).toBeInTheDocument();
    expect(screen.getByRole("alert", { name: "Rejected files" })).toHaveTextContent(
      "notes.txt"
    );
  });
});

describe("FileUploader uploads and queue actions", () => {
  it("starts an upload, shows real progress events, and completes with a response", async () => {
    let report: ((value: number) => void) | null = null;
    const gate = deferred<{ id: string }>();
    const onUpload: UploadHandler<{ id: string }> = (_file, context) => {
      report = context.onProgress;
      context.onProgress(40);
      return gate.promise;
    };
    const onUploadSuccess = vi.fn();
    render(
      <FileUploader onUpload={onUpload} onUploadSuccess={onUploadSuccess} />
    );
    chooseFiles(getFileInput(), [pdf]);
    await screen.findByText("report.pdf");
    const progress = screen.getByRole("progressbar", {
      name: "report.pdf upload progress"
    });
    expect(progress).toHaveAttribute("aria-valuenow", "0");

    fireEvent.click(screen.getByRole("button", { name: "Upload 1 file" }));
    expect(await screen.findByText("Uploading")).toBeInTheDocument();
    expect(progress).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByText("Uploading · 40%")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Upload started for report.pdf."
    );

    act(() => readLater<((value: number) => void) | null>(() => report)?.(75));
    expect(progress).toHaveAttribute("aria-valuenow", "75");
    await act(async () => {
      gate.resolve({ id: "file-1" });
      await gate.promise;
    });
    expect(await screen.findByText("Completed")).toBeInTheDocument();
    expect(progress).toHaveAttribute("aria-valuenow", "100");
    expect(onUploadSuccess).toHaveBeenCalledWith(pdf, { id: "file-1" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "report.pdf uploaded successfully."
    );
    expect(screen.getByRole("button", { name: "Clear completed (1)" })).toBeEnabled();
  });

  it("shows a failed upload, retries it, and succeeds on a later attempt", async () => {
    let attempts = 0;
    const onUploadError = vi.fn();
    const onUpload: UploadHandler<string> = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("Server unavailable");
      return "recovered";
    };
    render(<FileUploader onUpload={onUpload} onUploadError={onUploadError} />);
    chooseFiles(getFileInput(), [pdf]);
    fireEvent.click(await screen.findByRole("button", { name: "Upload 1 file" }));
    expect(await screen.findByText("Server unavailable")).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry failed (1)" })).toBeEnabled();
    expect(onUploadError).toHaveBeenCalledWith(pdf, expect.any(Error));
    expect(screen.getByRole("status")).toHaveTextContent(
      "report.pdf failed to upload. Server unavailable"
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry upload for report.pdf" }));
    expect(await screen.findByText("Completed")).toBeInTheDocument();
    expect(attempts).toBe(2);
    expect(screen.queryByText("Server unavailable")).not.toBeInTheDocument();
  });

  it("retries every failed upload with the bulk action", async () => {
    const attempts = new Map<string, number>();
    const onUpload: UploadHandler<string> = async (file) => {
      const count = (attempts.get(file.name) ?? 0) + 1;
      attempts.set(file.name, count);
      if (count === 1) throw new Error("Temporary failure");
      return "ok";
    };
    render(<FileUploader onUpload={onUpload} />);
    chooseFiles(getFileInput(), [pdf, text]);
    fireEvent.click(await screen.findByRole("button", { name: "Upload 2 files" }));
    const retryAll = await screen.findByRole("button", { name: "Retry failed (2)" });
    expect(screen.getAllByText("Failed")).toHaveLength(2);
    fireEvent.click(retryAll);
    await waitFor(() => expect(screen.getAllByText("Completed")).toHaveLength(2));
    expect(attempts.get("report.pdf")).toBe(2);
    expect(attempts.get("notes.txt")).toBe(2);
  });

  it("cancels an active upload through AbortSignal and allows a retry", async () => {
    let firstSignal: AbortSignal | null = null;
    const firstGate = deferred<string>();
    let attempt = 0;
    const onUpload: UploadHandler<string> = (_file, context) => {
      attempt += 1;
      if (attempt === 1) {
        firstSignal = context.signal;
        context.onProgress(25);
        return firstGate.promise;
      }
      return Promise.resolve("retried");
    };
    render(<FileUploader onUpload={onUpload} />);
    chooseFiles(getFileInput(), [pdf]);
    fireEvent.click(await screen.findByRole("button", { name: "Upload 1 file" }));
    await screen.findByText("Uploading");
    fireEvent.click(screen.getByRole("button", { name: "Cancel upload for report.pdf" }));
    expect(readLater<AbortSignal | null>(() => firstSignal)?.aborted).toBe(true);
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "report.pdf upload progress" })).toHaveAttribute(
      "aria-valuenow",
      "25"
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Upload cancelled for report.pdf."
    );

    // A late resolution from the cancelled handler must not change the row.
    await act(async () => {
      firstGate.resolve("too late");
      await firstGate.promise;
    });
    expect(screen.getByText("Cancelled")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry upload for report.pdf" }));
    expect(await screen.findByText("Completed")).toBeInTheDocument();
    expect(attempt).toBe(2);
  });

  it("cancels a pending file and removes files from the queue", async () => {
    const onUpload = vi.fn(async () => "ok");
    render(<FileUploader onUpload={onUpload} />);
    chooseFiles(getFileInput(), [pdf, text]);
    await screen.findByText("report.pdf");
    const queue = screen.getByRole("list", { name: "Upload queue" });
    const rows = within(queue).getAllByRole("listitem");
    fireEvent.click(
      within(rows[0]!).getByRole("button", { name: "Cancel upload for report.pdf" })
    );
    await waitFor(() => expect(within(rows[0]!).getByText("Cancelled")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Upload 1 file" })).toBeEnabled();
    expect(onUpload).not.toHaveBeenCalled();

    fireEvent.click(
      within(rows[0]!).getByRole("button", { name: "Remove file report.pdf" })
    );
    await waitFor(() => expect(screen.queryByText("report.pdf")).not.toBeInTheDocument());
    fireEvent.click(
      within(rows[1]!).getByRole("button", { name: "Remove file notes.txt" })
    );
    await waitFor(() => expect(screen.queryByText("notes.txt")).not.toBeInTheDocument());
    expect(screen.queryByRole("list", { name: "Upload queue" })).not.toBeInTheDocument();
  });

  it("clears only completed files", async () => {
    let attempts = 0;
    const onUpload: UploadHandler<string> = async (file) => {
      attempts += 1;
      if (file.name === "notes.txt") throw new Error("Nope");
      return "ok";
    };
    render(<FileUploader onUpload={onUpload} />);
    chooseFiles(getFileInput(), [pdf, text]);
    fireEvent.click(await screen.findByRole("button", { name: "Upload 2 files" }));
    const clear = await screen.findByRole("button", { name: "Clear completed (1)" });
    expect(screen.getByText("Failed")).toBeInTheDocument();
    fireEvent.click(clear);
    await waitFor(() => expect(screen.queryByText("report.pdf")).not.toBeInTheDocument());
    expect(screen.getByText("notes.txt")).toBeInTheDocument();
    expect(screen.getByText("Nope")).toBeInTheDocument();
    expect(attempts).toBe(2);
  });

  it("auto-uploads accepted files when autoUpload is enabled", async () => {
    const gate = deferred<string>();
    const onUpload = vi.fn(() => gate.promise);
    render(<FileUploader autoUpload onUpload={onUpload} />);
    chooseFiles(getFileInput(), [pdf]);
    await screen.findByText("Uploading");
    expect(onUpload).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Upload started for report.pdf."
      )
    );
    await act(async () => {
      gate.resolve("done");
      await gate.promise;
    });
    expect(await screen.findByText("Completed")).toBeInTheDocument();
  });

  it("shows byte-weighted overall progress for multi-file queues", async () => {
    const big = createTestFile("big.pdf", { type: "application/pdf", size: 300 });
    const small = createTestFile("small.pdf", { type: "application/pdf", size: 100 });
    let reportBig: ((value: number) => void) | null = null;
    const gateBig = deferred<string>();
    const gateSmall = deferred<string>();
    const onUpload: UploadHandler<string> = (file, context) => {
      if (file.name === "big.pdf") {
        reportBig = context.onProgress;
        return gateBig.promise;
      }
      return gateSmall.promise;
    };
    render(<FileUploader onUpload={onUpload} />);
    chooseFiles(getFileInput(), [big, small]);
    fireEvent.click(await screen.findByRole("button", { name: "Upload 2 files" }));
    await waitFor(() => expect(screen.getAllByText("Uploading")).toHaveLength(2));
    act(() => reportBig?.(40));
    const overall = screen.getByRole("progressbar", { name: "Overall progress" });
    expect(overall).toHaveAttribute("aria-valuenow", "30");
    expect(screen.getByText(/0\/2 · 30%/)).toBeInTheDocument();
    await act(async () => {
      gateBig.resolve("done");
      gateSmall.resolve("done");
      await Promise.all([gateBig.promise, gateSmall.promise]);
    });
    expect(await screen.findByText(/2\/2 · 100%/)).toBeInTheDocument();
  });

  it("opens an image preview dialog and uses the image as the thumbnail", async () => {
    render(<FileUploader onUpload={async () => "ok"} />);
    chooseFiles(getFileInput(), [image]);
    const previewButton = await screen.findByRole("button", { name: "Preview photo.png" });
    expect(previewButton.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringMatching(/^blob:dropkit-test-/)
    );
    fireEvent.click(previewButton);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "photo.png" })).toBeInTheDocument();
    expect(within(dialog).getByRole("img", { name: "Preview of photo.png" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("DropkitProvider and custom hooks", () => {
  it("shares one queue between independent useDropkit consumers", async () => {
    function AddButton() {
      const { addFiles } = useDropkit<string>();
      return (
        <button type="button" onClick={() => addFiles([pdf])}>
          Add from toolbar
        </button>
      );
    }
    function Counter() {
      const { files, uploadAll } = useDropkit<string>();
      return (
        <>
          <output data-testid="queue-count">{files.length}</output>
          <button
            type="button"
            onClick={() => {
              void uploadAll();
            }}
          >
            Start shared queue
          </button>
        </>
      );
    }
    const onUpload = vi.fn(async () => "shared-ok");
    render(
      <DropkitProvider upload={onUpload}>
        <AddButton />
        <Counter />
        <FileList />
      </DropkitProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Add from toolbar" }));
    await waitFor(() => expect(screen.getByTestId("queue-count")).toHaveTextContent("1"));
    expect(screen.getByText("report.pdf")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start shared queue" }));
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Completed")).toBeInTheDocument();
  });

  it("continues an upload when the initiating component unmounts during navigation", async () => {
    const gate = deferred<string>();
    const onUpload = vi.fn(() => gate.promise);
    function StartScreen({ onNavigate }: { onNavigate: () => void }) {
      const { addFiles, uploadAll, files } = useDropkit<string>();
      return (
        <>
          <button
            type="button"
            onClick={() => {
              addFiles([pdf]);
            }}
          >
            Prepare
          </button>
          <button
            type="button"
            disabled={files.length === 0}
            onClick={() => {
              void uploadAll();
              onNavigate();
            }}
          >
            Start and navigate
          </button>
        </>
      );
    }
    function ResultsScreen() {
      const { files } = useDropkit<string>();
      return (
        <div>
          <span data-testid="results-status">{files[0]?.status}</span>
          <span data-testid="results-name">{files[0]?.name}</span>
        </div>
      );
    }
    function App() {
      const [route, setRoute] = useState<"start" | "results">("start");
      return (
        <DropkitProvider upload={onUpload}>
          {route === "start" ? (
            <StartScreen onNavigate={() => setRoute("results")} />
          ) : (
            <ResultsScreen />
          )}
        </DropkitProvider>
      );
    }

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Prepare" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Start and navigate" })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole("button", { name: "Start and navigate" }));
    expect(screen.getByTestId("results-status")).toHaveTextContent("uploading");
    expect(screen.getByTestId("results-name")).toHaveTextContent("report.pdf");
    expect(onUpload).toHaveBeenCalledTimes(1);
    await act(async () => {
      gate.resolve("finished");
      await gate.promise;
    });
    expect(await screen.findByText("completed")).toBeInTheDocument();
    expect(screen.getByTestId("results-name")).toHaveTextContent("report.pdf");
  });

  it("applies provider defaults and lets FileUploader share provider state", async () => {
    const onUpload = vi.fn(async () => "ok");
    function Summary() {
      const { files, rejectedFiles } = useDropkit<string>();
      return (
        <output data-testid="provider-summary">
          {files.length}:{rejectedFiles.length}
        </output>
      );
    }
    render(
      <DropkitProvider
        upload={onUpload}
        concurrency={1}
        validation={{ accept: ".pdf", maxFiles: 2 }}
      >
        <Summary />
        <FileUploader />
      </DropkitProvider>
    );
    chooseFiles(getFileInput(), [pdf, text]);
    await waitFor(() => expect(screen.getByTestId("provider-summary")).toHaveTextContent("1:1"));
    expect(screen.getByText("PDF · Any size · Max 2 files")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Upload 1 file" }));
    await screen.findByText("Completed");
    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("provider-summary")).toHaveTextContent("1:1");
  });

  it("calls FileUploader success and error callbacks when using the provider handler", async () => {
    const onUpload = vi.fn(async (file: File) => {
      if (file.name === "notes.txt") throw new Error("Provider rejected the file");
      return "provider-ok";
    });
    const onUploadSuccess = vi.fn();
    const onUploadError = vi.fn();
    render(
      <DropkitProvider upload={onUpload}>
        <FileUploader
          onUploadSuccess={onUploadSuccess}
          onUploadError={onUploadError}
        />
      </DropkitProvider>
    );
    chooseFiles(getFileInput(), [pdf, text]);
    fireEvent.click(await screen.findByRole("button", { name: "Upload 2 files" }));
    expect(await screen.findByText("Provider rejected the file")).toBeInTheDocument();
    expect(await screen.findByText("Completed")).toBeInTheDocument();
    expect(onUpload).toHaveBeenCalledTimes(2);
    expect(onUploadSuccess).toHaveBeenCalledWith(pdf, "provider-ok");
    expect(onUploadError).toHaveBeenCalledWith(
      text,
      expect.objectContaining({ message: "Provider rejected the file" })
    );
  });

  it("keeps upload outcomes intact when a notification callback throws", async () => {
    const onUpload: UploadHandler<string> = async (file) => {
      if (file.name === "notes.txt") throw new Error("Storage quota exceeded");
      return "stored";
    };
    const onUploadSuccess = vi.fn(() => {
      throw new Error("Success callback bug");
    });
    const onUploadError = vi.fn(() => {
      throw new Error("Error callback bug");
    });
    render(
      <FileUploader
        onUpload={onUpload}
        onUploadSuccess={onUploadSuccess}
        onUploadError={onUploadError}
      />
    );
    chooseFiles(getFileInput(), [pdf, text]);
    fireEvent.click(await screen.findByRole("button", { name: "Upload 2 files" }));
    expect(await screen.findByText("Completed")).toBeInTheDocument();
    expect(await screen.findByText("Storage quota exceeded")).toBeInTheDocument();
    expect(onUploadSuccess).toHaveBeenCalledWith(pdf, "stored");
    expect(onUploadError).toHaveBeenCalledWith(
      text,
      expect.objectContaining({ message: "Storage quota exceeded" })
    );
    expect(screen.queryByText("Storage quota exceeded")).toBeInTheDocument();
    expect(screen.queryByText("Success callback bug")).not.toBeInTheDocument();
    expect(screen.queryByText("Error callback bug")).not.toBeInTheDocument();
  });

  it("inherits single-file mode from provider validation and lets the uploader override it", async () => {
    const { unmount } = render(
      <DropkitProvider upload={async () => "ok"} validation={{ multiple: false }}>
        <FileUploader />
      </DropkitProvider>
    );
    const singleRoot = screen.getByRole("button", {
      name: /Upload a file: drag and drop or browse/i
    });
    expect(singleRoot).toBeInTheDocument();
    expect(screen.getByText("Drag and drop your file here")).toBeInTheDocument();
    const singleInput = screen.getByLabelText("Choose a file", {
      selector: "input"
    }) as HTMLInputElement;
    expect(singleInput.multiple).toBe(false);
    chooseFiles(singleInput, [pdf, text]);
    expect(await screen.findByText("report.pdf")).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Upload queue" })).queryByText("notes.txt")
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("alert", { name: "Rejected files" })
    ).toHaveTextContent("Only one file can be accepted at a time.");
    unmount();

    render(
      <DropkitProvider upload={async () => "ok"} validation={{ multiple: false }}>
        <FileUploader multiple />
      </DropkitProvider>
    );
    expect(
      screen.getByRole("button", { name: /Upload files: drag and drop or browse/i })
    ).toBeInTheDocument();
    const multiInput = screen.getByLabelText("Choose files", {
      selector: "input"
    }) as HTMLInputElement;
    expect(multiInput.multiple).toBe(true);
    chooseFiles(multiInput, [pdf, text]);
    await waitFor(() =>
      expect(screen.getByRole("list", { name: "Upload queue" })).toHaveTextContent("notes.txt")
    );
  });

  it("throws a helpful error when useDropkit is used outside a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    function BadConsumer() {
      useDropkit();
      return null;
    }
    expect(() => render(<BadConsumer />)).toThrow(
      "useDropkit must be used inside a <DropkitProvider>"
    );
  });

  it("disposes a provider queue and revokes previews on unmount", async () => {
    let capturedSignal: AbortSignal | null = null;
    const gate = deferred<string>();
    function Start() {
      const { addFiles, uploadAll } = useDropkit<string>();
      return (
        <button
          type="button"
          onClick={() => {
            addFiles([image]);
            void uploadAll();
          }}
        >
          Start image upload
        </button>
      );
    }
    const { unmount } = render(
      <DropkitProvider
        upload={(_file, context) => {
          capturedSignal = context.signal;
          return gate.promise;
        }}
      >
        <Start />
      </DropkitProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Start image upload" }));
    await waitFor(() => expect(capturedSignal).not.toBeNull());
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    unmount();
    expect(readLater<AbortSignal | null>(() => capturedSignal)?.aborted).toBe(true);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it("disables the upload button when a standalone uploader has no handler", async () => {
    render(<FileUploader />);
    chooseFiles(getFileInput(), [pdf]);
    await screen.findByText("report.pdf");
    expect(screen.getByRole("button", { name: "Upload 1 file" })).toBeDisabled();
  });
});

describe("reusable presentational components", () => {
  it("FileItem renders metadata, status, progress, errors, and status-specific actions", () => {
    const onRetry = vi.fn();
    const onCancel = vi.fn();
    const onRemove = vi.fn();
    const { rerender } = render(
      <FileItem
        file={makeEntry({ status: "uploading", progress: 42, startedAt: 10 })}
        onRetry={onRetry}
        onCancel={onCancel}
        onRemove={onRemove}
      />
    );
    expect(screen.getByText("report.pdf")).toBeInTheDocument();
    expect(screen.getByText("PDF")).toHaveAttribute("title", "application/pdf");
    expect(screen.getByText("2 KB")).toBeInTheDocument();
    expect(screen.getByText("Uploading")).toBeInTheDocument();
    expect(screen.getByText("Uploading · 42%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "42");
    expect(
      screen.queryByRole("button", { name: "Retry upload for report.pdf" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cancel upload for report.pdf" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove file report.pdf" })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel upload for report.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove file report.pdf" }));
    expect(onCancel).toHaveBeenCalledWith(expect.objectContaining({ id: "entry-1" }));
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: "entry-1" }));

    rerender(
      <FileItem
        file={makeEntry({
          status: "failed",
          progress: 55,
          error: "The server rejected the upload."
        })}
        onRetry={onRetry}
        onCancel={onCancel}
        onRemove={onRemove}
      />
    );
    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The server rejected the upload."
    );
    expect(
      screen.queryByRole("button", { name: "Cancel upload for report.pdf" })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry upload for report.pdf" }));
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ status: "failed" }));
  });

  it("FileItem renders all remaining statuses without actions when callbacks are omitted", () => {
    const { rerender } = render(<FileItem file={makeEntry({ status: "pending" })} />);
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /upload|Remove file/ })).not.toBeInTheDocument();
    rerender(<FileItem file={makeEntry({ status: "completed", progress: 100 })} />);
    expect(screen.getByText("Completed")).toBeInTheDocument();
    rerender(<FileItem file={makeEntry({ status: "cancelled", progress: 30 })} />);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
  });

  it("UploadProgress handles explicit values with clamping and labels", () => {
    const { rerender } = render(
      <UploadProgress value={140} label="Files uploaded" indicatorClassName="bg-success" />
    );
    const bar = screen.getByRole("progressbar", { name: "Files uploaded" });
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("100%")).toBeInTheDocument();
    rerender(<UploadProgress value={-5} label="Files uploaded" showLabel={false} />);
    expect(screen.getByRole("progressbar", { name: "Files uploaded" })).toHaveAttribute(
      "aria-valuenow",
      "0"
    );
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("UploadButton reflects pending and uploading counts and calls onUpload", () => {
    const onUpload = vi.fn();
    const { rerender } = render(<UploadButton pendingCount={2} onUpload={onUpload} />);
    fireEvent.click(screen.getByRole("button", { name: "Upload 2 files" }));
    expect(onUpload).toHaveBeenCalledTimes(1);
    rerender(<UploadButton pendingCount={0} onUpload={onUpload} />);
    expect(screen.getByRole("button", { name: "Upload files" })).toBeDisabled();
    rerender(
      <UploadButton
        pendingCount={0}
        uploadingCount={2}
        onUpload={onUpload}
        label="Upload now"
        showCount={false}
      />
    );
    const busy = screen.getByRole("button", { name: "Upload now" });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute("aria-busy", "true");
    rerender(<UploadButton pendingCount={1} uploadingCount={1} onUpload={onUpload} />);
    expect(screen.getByRole("button", { name: "Upload 1 file" })).toBeEnabled();
  });

  it("FileList supports action overrides without mutating the shared queue", async () => {
    const onRemove = vi.fn();
    function Seed() {
      const { addFiles } = useDropkit<string>();
      return (
        <button type="button" onClick={() => addFiles([pdf])}>
          Seed list
        </button>
      );
    }
    render(
      <DropkitProvider upload={async () => "ok"}>
        <Seed />
        <FileList onRemove={onRemove} emptyText="Nothing queued yet" />
      </DropkitProvider>
    );
    expect(screen.getByText("Nothing queued yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Seed list" }));
    await screen.findByText("report.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Remove file report.pdf" }));
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ name: "report.pdf" }));
    expect(screen.getByText("report.pdf")).toBeInTheDocument();
  });
});
