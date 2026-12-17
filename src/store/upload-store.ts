import { createStore } from "zustand/vanilla";
import {
  createPreviewUrl,
  revokePreviewUrl
} from "../core/file-utils";
import {
  UploadEngine,
  getUploadErrorMessage
} from "../core/upload-engine";
import {
  mergeValidationOptions,
  validateFiles
} from "../core/validation";
import type {
  AddFilesResult,
  CreateUploadStoreOptions,
  UploadFile,
  UploadHandler,
  UploadStatus,
  UploadStoreApi,
  UploadStoreState,
  ValidationOptions
} from "../types";

export const NO_UPLOAD_HANDLER_MESSAGE =
  "No upload handler is configured. Pass onUpload to FileUploader or upload to DropkitProvider.";

let fallbackIdCounter = 0;

function defaultGenerateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  fallbackIdCounter += 1;
  return `dk-${Date.now().toString(36)}-${fallbackIdCounter.toString(36)}`;
}

function normalizeConcurrency(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 2;
  return Math.max(1, Math.floor(value));
}

function revokeFiles(files: readonly UploadFile<unknown>[]): void {
  for (const file of files) revokePreviewUrl(file.previewUrl);
}

/**
 * Creates an isolated Dropkit store. Most applications use DropkitProvider,
 * which calls this for you; tests and advanced integrations can call it
 * directly.
 */
export function createUploadStore<TResponse = unknown>(
  options: CreateUploadStoreOptions<TResponse> = {}
): UploadStoreApi<TResponse> {
  const generateId = options.generateId ?? defaultGenerateId;
  const initialConcurrency = normalizeConcurrency(options.concurrency);
  const initialValidation: ValidationOptions = { ...options.validation };
  const initialHandler = options.upload ?? null;

  let engine: UploadEngine<TResponse>;

  const store = createStore<UploadStoreState<TResponse>>((set, get) => {
    const updateFiles = (
      updater: (files: UploadFile<TResponse>[]) => UploadFile<TResponse>[]
    ): void => {
      set((state) => {
        const files = updater(state.files);
        return {
          files,
          acceptedFiles: files.map((entry) => entry.file)
        };
      });
    };

    const patchFile = (
      id: string,
      patch:
        | Partial<UploadFile<TResponse>>
        | ((file: UploadFile<TResponse>) => UploadFile<TResponse>)
    ): void => {
      updateFiles((files) =>
        files.map((file) => {
          if (file.id !== id) return file;
          return typeof patch === "function"
            ? patch(file)
            : { ...file, ...patch };
        })
      );
    };

    engine = new UploadEngine<TResponse>({
      concurrency: initialConcurrency,
      events: {
        onStart: (id) => {
          patchFile(id, {
            status: "uploading",
            progress: 0,
            error: null,
            response: null,
            startedAt: Date.now(),
            completedAt: null
          });
        },
        onProgress: (id, progress) => {
          patchFile(id, (file) =>
            file.status === "uploading" ? { ...file, progress } : file
          );
        },
        onSuccess: (id, response) => {
          patchFile(id, {
            status: "completed",
            progress: 100,
            error: null,
            response,
            completedAt: Date.now()
          });
        },
        onError: (id, error) => {
          patchFile(id, {
            status: "failed",
            error: getUploadErrorMessage(error),
            completedAt: Date.now()
          });
        },
        onCancel: (id) => {
          patchFile(id, {
            status: "cancelled",
            completedAt: null
          });
        }
      }
    });

    const nextId = (reserved: Set<string>): string => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const id = generateId();
        if (!reserved.has(id)) {
          reserved.add(id);
          return id;
        }
      }
      const fallback = `${generateId()}-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      reserved.add(fallback);
      return fallback;
    };

    const enqueue = (
      id: string,
      handlerOverride: UploadHandler<TResponse> | null | undefined
    ): Promise<void> => {
      const state = get();
      const entry = state.files.find((file) => file.id === id);
      if (!entry || entry.status !== "pending") return Promise.resolve();

      const handler =
        handlerOverride === undefined ? state.uploadHandler : handlerOverride;
      if (!handler) {
        patchFile(id, {
          status: "failed",
          progress: 0,
          error: NO_UPLOAD_HANDLER_MESSAGE,
          response: null
        });
        return Promise.resolve();
      }

      // Engine callbacks drive store updates. The rejection is consumed here so
      // fire-and-forget callers never create unhandled promise rejections.
      return engine.enqueue(id, entry.file, handler).then(
        () => undefined,
        () => undefined
      );
    };

    const startIfStatus = (
      id: string,
      allowed: readonly UploadStatus[],
      handler?: UploadHandler<TResponse> | null
    ): Promise<void> => {
      const entry = get().files.find((file) => file.id === id);
      if (!entry || !allowed.includes(entry.status)) return Promise.resolve();
      if (entry.status !== "pending") {
        patchFile(id, {
          status: "pending",
          progress: 0,
          error: null,
          response: null,
          startedAt: null,
          completedAt: null
        });
      }
      return enqueue(id, handler);
    };

    return {
      files: [],
      rejectedFiles: [],
      acceptedFiles: [],
      concurrency: initialConcurrency,
      validation: initialValidation,
      uploadHandler: initialHandler,

      addFiles: (input, override): AddFilesResult => {
        const current = get();
        const validation = mergeValidationOptions(
          mergeValidationOptions(current.validation, {}),
          override
        );
        const result = validateFiles(input, {
          ...validation,
          existingFiles: current.files.map((entry) => entry.file)
        });

        const reservedIds = new Set(current.files.map((file) => file.id));
        const added: UploadFile<TResponse>[] = result.accepted.map((file) => ({
          id: nextId(reservedIds),
          file,
          name: file.name,
          size: file.size,
          type: file.type,
          status: "pending",
          progress: 0,
          error: null,
          response: null,
          previewUrl: createPreviewUrl(file),
          addedAt: Date.now(),
          startedAt: null,
          completedAt: null
        }));

        set((state) => {
          const files = [...state.files, ...added];
          return {
            files,
            acceptedFiles: files.map((entry) => entry.file),
            rejectedFiles: result.rejected
          };
        });

        return { accepted: result.accepted, rejected: result.rejected };
      },

      uploadFile: (id, handler) =>
        startIfStatus(id, ["pending"], handler),

      uploadAll: async (handler) => {
        const ids = get()
          .files.filter((file) => file.status === "pending")
          .map((file) => file.id);
        await Promise.all(ids.map((id) => enqueue(id, handler)));
      },

      retryFile: (id, handler) =>
        startIfStatus(id, ["failed", "cancelled"], handler),

      retryFailed: async (handler) => {
        const ids = get()
          .files.filter((file) => file.status === "failed")
          .map((file) => file.id);
        await Promise.all(ids.map((id) => startIfStatus(id, ["failed"], handler)));
      },

      cancelFile: (id) => {
        const entry = get().files.find((file) => file.id === id);
        if (
          !entry ||
          (entry.status !== "pending" && entry.status !== "uploading")
        ) {
          return;
        }
        if (!engine.cancel(id)) {
          patchFile(id, { status: "cancelled", completedAt: null });
        }
      },

      removeFile: (id) => {
        const target = get().files.find((file) => file.id === id);
        if (!target) return;
        if (target.status === "pending" || target.status === "uploading") {
          get().cancelFile(id);
        }
        revokePreviewUrl(target.previewUrl);
        updateFiles((files) => files.filter((file) => file.id !== id));
      },

      clearCompleted: () => {
        const completed = get().files.filter(
          (file) => file.status === "completed"
        );
        if (completed.length === 0) return;
        revokeFiles(completed);
        updateFiles((files) => files.filter((file) => file.status !== "completed"));
      },

      clearRejected: () => set({ rejectedFiles: [] }),

      removeRejected: (index) =>
        set((state) => ({
          rejectedFiles: state.rejectedFiles.filter((_, i) => i !== index)
        })),

      reset: () => {
        engine.cancelAll();
        revokeFiles(get().files);
        set({ files: [], acceptedFiles: [], rejectedFiles: [] });
      },

      dispose: () => {
        engine.cancelAll();
        revokeFiles(get().files);
        set({ files: [], acceptedFiles: [], rejectedFiles: [] });
      },

      setUploadHandler: (handler) => set({ uploadHandler: handler }),

      setConcurrency: (concurrency) => {
        const normalized = normalizeConcurrency(concurrency);
        engine.setConcurrency(normalized);
        set({ concurrency: normalized });
      },

      setValidation: (validation) => set({ validation: { ...validation } })
    };
  });

  return store;
}
