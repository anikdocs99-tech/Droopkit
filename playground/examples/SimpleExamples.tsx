import { useMemo } from "react";
import { FileUploader } from "dropkit-react";
import { createDemoUpload } from "./demo-upload";

const MB = 1024 * 1024;
const GENERAL = ".pdf,.png,.jpg,.jpeg,.txt,.csv,.zip";

export function SingleFileExample() {
  const upload = useMemo(() => createDemoUpload(), []);
  return (
    <FileUploader
      multiple={false}
      accept=".pdf,.png,.jpg,.txt,.zip"
      maxSize={10 * MB}
      onUpload={upload}
      title="Drop one file to get started"
    />
  );
}

export function MultipleFilesExample() {
  const upload = useMemo(() => createDemoUpload(), []);
  return (
    <FileUploader
      multiple
      accept={GENERAL}
      maxFiles={5}
      maxSize={10 * MB}
      concurrency={2}
      onUpload={upload}
    />
  );
}

export function ImagesExample() {
  const upload = useMemo(() => createDemoUpload(), []);
  return (
    <FileUploader
      accept={{ "image/*": [".png", ".jpg", ".jpeg", ".webp", ".gif"] }}
      maxSize={6 * MB}
      maxFiles={6}
      concurrency={2}
      onUpload={upload}
    />
  );
}

export function PdfExample() {
  const upload = useMemo(() => createDemoUpload(), []);
  return (
    <FileUploader
      accept={{ "application/pdf": [".pdf"] }}
      maxFiles={3}
      maxSize={20 * MB}
      onUpload={upload}
    />
  );
}

export function SizeRulesExample() {
  const upload = useMemo(() => createDemoUpload(), []);
  return (
    <FileUploader
      accept=".txt,.md,.pdf,.png,.jpg,.csv,.json"
      minSize={10 * 1024}
      maxSize={2 * MB}
      maxFiles={4}
      onUpload={upload}
    />
  );
}

export function MaxCountExample() {
  const upload = useMemo(() => createDemoUpload(), []);
  return (
    <FileUploader
      accept={GENERAL}
      maxFiles={3}
      maxSize={5 * MB}
      onUpload={upload}
    />
  );
}

export function ProgressExample() {
  const upload = useMemo(() => createDemoUpload(), []);
  return (
    <FileUploader
      accept={GENERAL}
      maxFiles={4}
      maxSize={25 * MB}
      concurrency={2}
      onUpload={upload}
    />
  );
}

export function RetryExample() {
  const upload = useMemo(
    () => createDemoUpload({ failFirstAttempt: true }),
    []
  );
  return (
    <FileUploader
      accept={GENERAL}
      maxFiles={3}
      maxSize={10 * MB}
      concurrency={2}
      onUpload={upload}
    />
  );
}
