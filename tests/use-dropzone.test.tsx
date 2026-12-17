import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useDropzone, type UseDropzoneOptions } from "../src";
import { createTestFile, dataTransferFor } from "./helpers";

function Harness({
  options
}: {
  options: Omit<UseDropzoneOptions, "onDrop"> & { onDrop: UseDropzoneOptions["onDrop"] };
}) {
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone(options);
  return (
    <div>
      <div data-testid="root" {...getRootProps()}>
        <input data-testid="input" {...getInputProps()} />
        <span data-testid="child">Inside</span>
      </div>
      <output data-testid="active">{String(isDragActive)}</output>
      <button type="button" onClick={open}>
        Open programmatically
      </button>
    </div>
  );
}

function setInputFiles(input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(input, "files", { configurable: true, value: files });
  fireEvent.change(input);
}

describe("useDropzone", () => {
  it("exposes accessible root and input props with accept and multiple", () => {
    const onDrop = vi.fn();
    render(
      <Harness
        options={{
          onDrop,
          accept: { "image/*": [".png", ".jpg"] },
          multiple: false,
          ariaLabel: "Add an image"
        }}
      />
    );
    const root = screen.getByRole("button", { name: "Add an image" });
    const input = screen.getByTestId("input") as HTMLInputElement;
    expect(root).toHaveAttribute("tabindex", "0");
    expect(root).toHaveAttribute("aria-disabled", "false");
    expect(input).toHaveAttribute("type", "file");
    expect(input).toHaveAttribute("accept", "image/*,.png,.jpg");
    expect(input.multiple).toBe(false);
    expect(input.tabIndex).toBe(-1);
    expect(input.style.display).toBe("none");
  });

  it("opens the native picker on click, Enter, and Space", () => {
    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<Harness options={{ onDrop: vi.fn() }} />);
    const root = screen.getByRole("button", { name: "Upload files" });
    fireEvent.click(root);
    fireEvent.keyDown(root, { key: "Enter" });
    fireEvent.keyDown(root, { key: " " });
    fireEvent.keyDown(root, { key: "ArrowDown" });
    expect(clickSpy).toHaveBeenCalledTimes(3);

    fireEvent.click(screen.getByRole("button", { name: "Open programmatically" }));
    expect(clickSpy).toHaveBeenCalledTimes(4);
  });

  it("ignores keyboard activation from nested children", () => {
    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<Harness options={{ onDrop: vi.fn() }} />);
    fireEvent.keyDown(screen.getByTestId("child"), { key: "Enter" });
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it("delivers picked files, resets the input, and allows selecting again", () => {
    const onDrop = vi.fn();
    render(<Harness options={{ onDrop, multiple: true }} />);
    const input = screen.getByTestId("input") as HTMLInputElement;
    const first = createTestFile("first.txt", { content: "first" });
    const second = createTestFile("second.txt", { content: "second" });
    setInputFiles(input, [first]);
    expect(onDrop).toHaveBeenCalledWith([first]);
    expect(input.value).toBe("");
    setInputFiles(input, [first, second]);
    expect(onDrop).toHaveBeenLastCalledWith([first, second]);
    expect(onDrop).toHaveBeenCalledTimes(2);
  });

  it("tracks drag state across nested enter/leave events and delivers dropped files", () => {
    const onDrop = vi.fn();
    render(<Harness options={{ onDrop }} />);
    const root = screen.getByTestId("root");
    const file = createTestFile("drop.pdf", { type: "application/pdf", content: "pdf" });
    const dataTransfer = dataTransferFor([file]);

    fireEvent.dragEnter(root, { dataTransfer });
    fireEvent.dragEnter(root, { dataTransfer });
    expect(screen.getByTestId("active")).toHaveTextContent("true");
    fireEvent.dragLeave(root, { dataTransfer });
    expect(screen.getByTestId("active")).toHaveTextContent("true");
    fireEvent.dragLeave(root, { dataTransfer });
    expect(screen.getByTestId("active")).toHaveTextContent("false");

    fireEvent.dragEnter(root, { dataTransfer });
    fireEvent.dragOver(root, { dataTransfer });
    expect(screen.getByTestId("active")).toHaveTextContent("true");
    fireEvent.drop(root, { dataTransfer });
    expect(onDrop).toHaveBeenCalledWith([file]);
    expect(screen.getByTestId("active")).toHaveTextContent("false");
  });

  it("ignores non-file drags and empty drops", () => {
    const onDrop = vi.fn();
    render(<Harness options={{ onDrop }} />);
    const root = screen.getByTestId("root");
    const textTransfer = {
      files: [],
      items: [],
      types: ["text/plain"],
      dropEffect: "none"
    } as unknown as DataTransfer;
    fireEvent.dragEnter(root, { dataTransfer: textTransfer });
    expect(screen.getByTestId("active")).toHaveTextContent("false");
    fireEvent.drop(root, { dataTransfer: textTransfer });
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("supports noClick and noKeyboard", () => {
    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<Harness options={{ onDrop: vi.fn(), noClick: true, noKeyboard: true }} />);
    const root = screen.getByTestId("root");
    fireEvent.click(root);
    fireEvent.keyDown(root, { key: "Enter" });
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it("fully disables the root, keyboard, click, drop, and input", () => {
    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => undefined);
    const onDrop = vi.fn();
    render(<Harness options={{ onDrop, disabled: true }} />);
    const root = screen.getByTestId("root");
    const input = screen.getByTestId("input") as HTMLInputElement;
    expect(root).toHaveAttribute("aria-disabled", "true");
    expect(root).toHaveAttribute("tabindex", "-1");
    expect(input).toBeDisabled();
    fireEvent.click(root);
    fireEvent.keyDown(root, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Open programmatically" }));
    expect(clickSpy).not.toHaveBeenCalled();

    const file = createTestFile("blocked.txt", { content: "x" });
    fireEvent.drop(root, { dataTransfer: dataTransferFor([file]) });
    setInputFiles(input, [file]);
    expect(onDrop).not.toHaveBeenCalled();
    expect(screen.getByTestId("active")).toHaveTextContent("false");
  });
});
