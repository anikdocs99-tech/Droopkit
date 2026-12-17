import {
  DropkitProvider,
  FileUploader,
  createXhrUpload,
  useDropkit,
  type UploadFile,
  type UploadHandler
} from "dropkit-react";

const upload: UploadHandler<{ id: string }> = async (file, { onProgress, signal }) => {
  onProgress(50);
  void signal;
  return { id: file.name };
};

const xhrUpload = createXhrUpload<{ id: string }>({
  url: "/api/upload",
  headers: { "X-Consumer": "cjs-nodenext" }
});

const terminalStatus: UploadFile<{ id: string }>["status"] = "completed";
const hook: typeof useDropkit = useDropkit;
const provider: typeof DropkitProvider = DropkitProvider;
const uploader: typeof FileUploader = FileUploader;

export { hook, provider, terminalStatus, upload, uploader, xhrUpload };
