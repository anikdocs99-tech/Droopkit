import {
  DropkitProvider,
  FileUploader,
  UploadProgress,
  createXhrUpload,
  useDropkit
} from "dropkit-react";
import "dropkit-react/styles.css";

interface DemoResponse {
  id: string;
  url: string;
}

const upload = createXhrUpload<DemoResponse>({
  url: "/api/uploads",
  fieldName: "file",
  headers: { "X-Consumer": "dropkit-smoke-app" },
  fields: { source: "consumer-smoke" }
});

function SharedProgress() {
  const { files } = useDropkit<DemoResponse>();
  return (
    <UploadProgress
      files={files}
      label="Shared queue progress"
      className="mt-4 max-w-sm"
    />
  );
}

export default function App() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <header>
        <p className="text-sm font-medium text-blue-600">Consumer smoke test</p>
        <h1 className="mt-1 text-2xl font-semibold">Dropkit installed from a tarball</h1>
        <p className="mt-2 text-sm text-slate-600">
          This app imports the packed JavaScript, declarations, and compiled CSS.
        </p>
      </header>

      <DropkitProvider<DemoResponse> upload={upload} concurrency={2}>
        <FileUploader<DemoResponse>
          multiple
          autoUpload
          accept=".pdf,.png,.jpg"
          maxFiles={3}
          maxSize={5 * 1024 * 1024}
          onUploadSuccess={(_file, response) => {
            console.log("Stored demo id:", response.id);
          }}
        />
        <SharedProgress />
      </DropkitProvider>
    </main>
  );
}
